import { IsString, IsNotEmpty, IsIn, IsOptional } from 'class-validator';

// Webhook Verification DTO (GET request)
export class WebhookVerificationDto {
    @IsString()
    @IsNotEmpty()
    @IsIn(['subscribe'])
    'hub.mode': string;

    @IsString()
    @IsNotEmpty()
    'hub.challenge': string;

    @IsString()
    @IsNotEmpty()
    'hub.verify_token': string;
}

// Normalized Message DTO (internal representation)
export class NormalizedMessageDto {
    @IsString()
    @IsNotEmpty()
    channelId: string; // 'whatsapp'

    @IsString()
    @IsNotEmpty()
    externalId: string; // Phone number (e.g., '5511999999999')

    @IsString()
    @IsIn(['INBOUND', 'OUTBOUND'])
    direction: 'INBOUND' | 'OUTBOUND';

    @IsString()
    @IsIn(['TEXT', 'IMAGE', 'AUDIO', 'DOCUMENT', 'LOCATION'])
    contentType: 'TEXT' | 'IMAGE' | 'AUDIO' | 'DOCUMENT' | 'LOCATION';

    @IsString()
    @IsNotEmpty()
    content: string; // Text content or description

    @IsOptional()
    rawPayload?: any; // Original Meta payload

    @IsOptional()
    timestamp?: Date;

    @IsOptional()
    messageId?: string; // WhatsApp message ID

    @IsOptional()
    senderName?: string; // Contact name if available
}

// Send Message DTO
export class SendTextMessageDto {
    @IsString()
    @IsNotEmpty()
    to: string; // Phone number

    @IsString()
    @IsNotEmpty()
    text: string; // Message text
}
