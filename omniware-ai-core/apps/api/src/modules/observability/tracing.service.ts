import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Langfuse } from 'langfuse';

@Injectable()
export class TracingService implements OnModuleInit {
    private readonly logger = new Logger(TracingService.name);
    private langfuse: Langfuse | null = null;

    constructor(private config: ConfigService) { }

    onModuleInit() {
        const publicKey = this.config.get<string>('LANGFUSE_PUBLIC_KEY');
        const secretKey = this.config.get<string>('LANGFUSE_SECRET_KEY');
        const baseUrl = this.config.get<string>('LANGFUSE_BASE_URL') || 'https://cloud.langfuse.com';

        if (publicKey && secretKey) {
            this.langfuse = new Langfuse({
                publicKey,
                secretKey,
                baseUrl,
            });
            this.logger.log('✅ Langfuse initialized');
        } else {
            this.logger.warn('⚠️ Langfuse credentials not found. Tracing disabled.');
        }
    }

    async traceLLMCall(params: {
        name: string;
        model: string;
        input: any;
        output: any;
        usage?: { promptTokens: number; completionTokens: number };
        metadata?: any;
    }) {
        if (!this.langfuse) return;

        try {
            this.langfuse.generation({
                name: params.name,
                model: params.model,
                input: params.input,
                output: params.output,
                usage: params.usage,
                metadata: params.metadata,
            });

            // Flush is usually handled automatically, but we can call it if needed
            // await this.langfuse.flush(); 
        } catch (error: any) {
            this.logger.error(`Error tracing to Langfuse: ${error.message}`);
        }
    }
}
