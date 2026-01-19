import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class GuardrailsService {
    private readonly logger = new Logger(GuardrailsService.name);

    constructor() {
        this.logger.log('GuardrailsService initialized');
    }
    // Simple profanity list for MVP
    private readonly profanityList = ['palavrao1', 'palavrao2', 'badword'];

    /**
     * Process inbound text through safety filters
     */
    async processInbound(content: string): Promise<{ safe: boolean; reason?: string }> {
        // 1. Check for profanity
        const hasProfanity = this.profanityList.some(word =>
            content.toLowerCase().includes(word.toLowerCase())
        );

        if (hasProfanity) {
            return { safe: false, reason: 'PROFANITY' };
        }

        return { safe: true };
    }

    /**
     * Process outbound text (PII masking)
     */
    async processOutbound(content: string): Promise<string> {
        let maskedContent = content;

        // Mask CPF (simple regex)
        maskedContent = maskedContent.replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, '***.***.***-**');

        // Mask Email
        maskedContent = maskedContent.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '****@****.***');

        // Mask Phone
        maskedContent = maskedContent.replace(/\(\d{2}\)\s\d{4,5}-\d{4}/g, '(**) *****-****');

        return maskedContent;
    }
}
