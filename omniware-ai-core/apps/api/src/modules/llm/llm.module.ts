import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LLMService } from './llm.service';
import { OpenAIProvider } from './providers/openai.provider';
import { PromptEngineService } from './prompt/prompt-engine.service';
import { ObservabilityModule } from '../observability/observability.module';

@Module({
    imports: [ConfigModule, ObservabilityModule],
    providers: [LLMService, OpenAIProvider, PromptEngineService],
    exports: [LLMService],
})
export class LLMModule { }
