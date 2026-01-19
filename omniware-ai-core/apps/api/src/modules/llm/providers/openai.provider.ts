import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { LLMResponse } from '../types/llm.types';

@Injectable()
export class OpenAIProvider {
    private readonly logger = new Logger(OpenAIProvider.name);
    private client: OpenAI;

    constructor(private config: ConfigService) {
        const apiKey = this.config.get<string>('OPENAI_API_KEY');
        if (!apiKey) {
            throw new Error('OPENAI_API_KEY is not defined in the configuration');
        }
        this.client = new OpenAI({
            apiKey,
        });
    }

    /**
     * Generate completion with optional function calling
     */
    async chat(messages: any[], tools?: any[]): Promise<LLMResponse> {
        try {
            const response = await this.client.chat.completions.create({
                model: 'gpt-4o-mini',
                messages,
                tools: tools?.length ? tools : undefined,
                temperature: 0.7,
            });

            const choice = response.choices[0];
            const usage = response.usage;

            return {
                content: choice.message.content || '',
                toolCalls: choice.message.tool_calls as any[],
                model: response.model,
                tokensIn: usage?.prompt_tokens || 0,
                tokensOut: usage?.completion_tokens || 0,
            };
        } catch (error: any) {
            this.logger.error(`OpenAI API error: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Generate embeddings for a given text
     */
    async generateEmbedding(text: string): Promise<number[]> {
        try {
            const response = await this.client.embeddings.create({
                model: 'text-embedding-3-small',
                input: text,
            });

            return response.data[0].embedding;
        } catch (error: any) {
            this.logger.error(`OpenAI Embedding error: ${error.message}`, error.stack);
            throw error;
        }
    }
}

