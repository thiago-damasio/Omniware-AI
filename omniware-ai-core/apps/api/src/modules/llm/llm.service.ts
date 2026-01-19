import { Injectable, Logger } from '@nestjs/common';
import { OpenAIProvider } from './providers/openai.provider';
import { PromptEngineService } from './prompt/prompt-engine.service';
import { Message } from '@prisma/client';
import { LLMResponse } from './types/llm.types';
import { TracingService } from '../observability/tracing.service';

@Injectable()
export class LLMService {
    private readonly logger = new Logger(LLMService.name);

    constructor(
        private openai: OpenAIProvider,
        private promptEngine: PromptEngineService,
        private tracing: TracingService,
    ) { }

    async generateResponse(history: Message[], userMessage: string, tools?: any[]): Promise<LLMResponse> {
        try {
            const messages = this.promptEngine.buildPrompt(history, userMessage);

            this.logger.log(`Calling OpenAI with ${messages.length} messages context and ${tools?.length || 0} tools`);

            const response = await this.openai.chat(messages, tools);

            this.logger.log(`OpenAI response received: ${response.model} (${response.tokensIn + response.tokensOut} total tokens) ${response.toolCalls ? 'with tool calls' : ''}`);

            // Trace to Langfuse
            await this.tracing.traceLLMCall({
                name: 'generateResponse',
                model: response.model,
                input: messages,
                output: response.content,
                usage: {
                    promptTokens: response.tokensIn,
                    completionTokens: response.tokensOut,
                },
            });

            return response;
        } catch (error: any) {
            this.logger.error('LLM error during response generation', error.stack);
            throw error;
        }
    }

    async generateEmbedding(text: string): Promise<number[]> {
        return this.openai.generateEmbedding(text);
    }
}

