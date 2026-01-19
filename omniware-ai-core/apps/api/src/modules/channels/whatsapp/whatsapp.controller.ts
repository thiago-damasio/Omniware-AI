import {
    Controller,
    Get,
    Post,
    Query,
    Body,
    HttpCode,
    HttpStatus,
    Logger,
    UnauthorizedException,
    Headers,
    RawBodyRequest,
    Req,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { SessionService } from '../../session/session.service';
import { WhatsAppService } from './whatsapp.service';
import { MetaWebhookPayload } from './types/whatsapp.types';
import { OrchestratorService } from '../../conversation/orchestrator/orchestrator.service';

@ApiTags('webhooks')
@Controller('webhooks/whatsapp')
export class WhatsAppController {
    private readonly logger = new Logger(WhatsAppController.name);
    private readonly verifyToken: string;

    constructor(
        private readonly whatsAppService: WhatsAppService,
        private readonly sessionService: SessionService,
        private readonly configService: ConfigService,
        private readonly orchestrator: OrchestratorService,
    ) {
        this.verifyToken = this.configService.get<string>('whatsapp.webhookVerifyToken') || '';
    }

    /**
     * Webhook Verification Endpoint (GET)
     * Meta calls this endpoint to verify the webhook URL
     */
    @Get()
    @ApiOperation({ summary: 'Verify WhatsApp webhook' })
    @ApiQuery({ name: 'hub.mode', description: 'Should be "subscribe"' })
    @ApiQuery({ name: 'hub.challenge', description: 'Challenge string to return' })
    @ApiQuery({ name: 'hub.verify_token', description: 'Verification token' })
    @ApiResponse({ status: 200, description: 'Returns challenge if token is valid' })
    @ApiResponse({ status: 401, description: 'Invalid verification token' })
    verifyWebhook(
        @Query('hub.mode') mode: string,
        @Query('hub.challenge') challenge: string,
        @Query('hub.verify_token') verifyToken: string,
    ): string {
        this.logger.log(`Webhook verification attempt: mode=${mode}, token=${verifyToken}`);

        // Validate the verification token
        if (mode === 'subscribe' && verifyToken === this.verifyToken) {
            this.logger.log('Webhook verified successfully');
            return challenge;
        }

        this.logger.warn('Invalid verification token');
        throw new UnauthorizedException('Invalid verification token');
    }

    /**
     * Webhook Message Reception Endpoint (POST)
     * Meta sends messages and status updates to this endpoint
     */
    @Post()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Receive WhatsApp webhook events' })
    @ApiResponse({ status: 200, description: 'Event processed successfully' })
    async handleWebhook(
        @Headers('X-Hub-Signature-256') signature: string,
        @Body() payload: MetaWebhookPayload,
        @Req() req: RawBodyRequest<Request>,
    ): Promise<{ status: string }> {
        this.logger.log('Webhook received');
        this.logger.debug(`Payload: ${JSON.stringify(payload)}`);

        // Validate signature (optional for MVP, but recommended for production)
        if (signature && req.rawBody) {
            const isValid = this.whatsAppService.validateSignature(
                req.rawBody.toString(),
                signature,
            );

            if (!isValid) {
                this.logger.warn('Invalid webhook signature, but processing anyway (dev mode)');
                // In production, you might want to reject the request here
                // throw new UnauthorizedException('Invalid signature');
            }
        }

        // Normalize the message
        const normalizedMessage = this.whatsAppService.normalizeMessage(payload);

        if (!normalizedMessage) {
            this.logger.debug('No valid message to process (might be a status update)');
            return { status: 'ok' };
        }

        // Log the normalized message
        this.logger.log(
            `Received message from ${normalizedMessage.externalId}: "${normalizedMessage.content}"`,
        );

        // 1. Process message through Orchestrator
        const responseText = await this.orchestrator.processInboundMessage({
            channelId: normalizedMessage.channelId,
            externalId: normalizedMessage.externalId,
            content: normalizedMessage.content,
            contentType: 'TEXT',
        });

        // 2. Send response back
        try {
            await this.whatsAppService.sendTextMessage(
                normalizedMessage.externalId,
                responseText,
            );
            this.logger.log('Response sent successfully');
        } catch (error: any) {
            this.logger.error(`Error sending response: ${error?.message || 'Unknown error'}`, error?.stack);
        }

        // 3. Update session cache (optional, since orchestrator handles persistence)
        await this.sessionService.cacheSession(normalizedMessage.externalId, { // externalId as proxy if id not handy
            channelId: normalizedMessage.channelId,
            externalId: normalizedMessage.externalId,
            lastMessageAt: new Date(),
            context: {
                lastUserMessage: normalizedMessage.content,
            },
        });

        // Always return 200 OK to acknowledge receipt
        return { status: 'ok' };
    }
}
