import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto';
import {
    MetaWebhookPayload,
    MetaSendMessageRequest,
    MetaSendMessageResponse,
} from './types/whatsapp.types';
import { NormalizedMessageDto } from './dto/whatsapp-webhook.dto';

@Injectable()
export class WhatsAppService {
    private readonly logger = new Logger(WhatsAppService.name);
    private readonly accessToken: string;
    private readonly phoneNumberId: string;
    private readonly appSecret: string;
    private readonly apiVersion: string;

    constructor(
        private readonly configService: ConfigService,
        private readonly httpService: HttpService,
    ) {
        this.accessToken = this.configService.get<string>('whatsapp.accessToken') || '';
        this.phoneNumberId = this.configService.get<string>('whatsapp.phoneNumberId') || '';
        this.appSecret = this.configService.get<string>('whatsapp.appSecret') || '';
        this.apiVersion = this.configService.get<string>('whatsapp.apiVersion') || 'v18.0';
    }

    /**
     * Normalize Meta webhook payload to internal message format
     */
    normalizeMessage(payload: MetaWebhookPayload): NormalizedMessageDto | null {
        try {
            // Extract the first message from the payload
            const entry = payload.entry?.[0];
            if (!entry) {
                this.logger.warn('No entry found in webhook payload');
                return null;
            }

            const change = entry.changes?.[0];
            if (!change) {
                this.logger.warn('No changes found in webhook entry');
                return null;
            }

            const value = change.value;
            const messages = value.messages;

            if (!messages || messages.length === 0) {
                this.logger.debug('No messages in webhook (might be a status update)');
                return null;
            }

            const message = messages[0];
            const contacts = value.contacts?.[0];

            // Determine content based on message type
            let content = '';
            let contentType: 'TEXT' | 'IMAGE' | 'AUDIO' | 'DOCUMENT' | 'LOCATION' = 'TEXT';

            switch (message.type) {
                case 'text':
                    content = message.text?.body || '';
                    contentType = 'TEXT';
                    break;
                case 'image':
                    content = `Image received: ${message.image?.id}`;
                    contentType = 'IMAGE';
                    break;
                case 'audio':
                    content = `Audio received: ${message.audio?.id}`;
                    contentType = 'AUDIO';
                    break;
                case 'document':
                    content = `Document received: ${message.document?.filename || message.document?.id}`;
                    contentType = 'DOCUMENT';
                    break;
                case 'location':
                    content = `Location: ${message.location?.latitude},${message.location?.longitude}`;
                    contentType = 'LOCATION';
                    break;
                default:
                    content = `Unsupported message type: ${message.type}`;
            }

            const normalized: NormalizedMessageDto = {
                channelId: 'whatsapp',
                externalId: message.from,
                direction: 'INBOUND',
                contentType,
                content,
                rawPayload: payload,
                timestamp: new Date(parseInt(message.timestamp) * 1000),
                messageId: message.id,
                senderName: contacts?.profile?.name,
            };

            this.logger.log(`Message normalized: from=${message.from}, type=${contentType}`);
            return normalized;
        } catch (error: any) {
            this.logger.error(`Error normalizing message: ${error?.message || 'Unknown error'}`, error?.stack);
            return null;
        }
    }

    /**
     * Send a text message via Meta Cloud API
     */
    async sendTextMessage(to: string, text: string): Promise<MetaSendMessageResponse> {
        const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;

        const payload: MetaSendMessageRequest = {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to,
            type: 'text',
            text: {
                preview_url: false,
                body: text,
            },
        };

        try {
            this.logger.log(`Sending message to ${to}: "${text.substring(0, 50)}..."`);

            const response = await firstValueFrom(
                this.httpService.post<MetaSendMessageResponse>(url, payload, {
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json',
                    },
                }),
            );

            this.logger.log(`Message sent successfully: messageId=${response.data.messages[0].id}`);
            return response.data;
        } catch (error: any) {
            this.logger.error(`Error sending message: ${error?.message || 'Unknown error'}`, error?.stack);

            if (error?.response) {
                this.logger.error(`Meta API error: ${JSON.stringify(error.response.data)}`);
            }

            throw error;
        }
    }

    /**
     * Validate webhook signature (X-Hub-Signature-256)
     * @param payload - Raw body string
     * @param signature - Signature from X-Hub-Signature-256 header
     */
    validateSignature(payload: string, signature: string): boolean {
        if (!this.appSecret) {
            this.logger.warn('App secret not configured, skipping signature validation');
            return true; // Allow in development
        }

        try {
            const expectedSignature = crypto
                .createHmac('sha256', this.appSecret)
                .update(payload)
                .digest('hex');

            const isValid = `sha256=${expectedSignature}` === signature;

            if (!isValid) {
                this.logger.warn('Invalid webhook signature');
            }

            return isValid;
        } catch (error: any) {
            this.logger.error(`Error validating signature: ${error?.message || 'Unknown error'}`);
            return false;
        }
    }

    /**
     * Process echo - responds with the same message
     * This is for testing purposes
     */
    async processEcho(normalizedMessage: NormalizedMessageDto): Promise<void> {
        if (normalizedMessage.contentType === 'TEXT') {
            const echoText = `Echo: ${normalizedMessage.content}`;
            await this.sendTextMessage(normalizedMessage.externalId, echoText);
        } else {
            const acknowledgment = `Received your ${normalizedMessage.contentType.toLowerCase()} message!`;
            await this.sendTextMessage(normalizedMessage.externalId, acknowledgment);
        }
    }
}
