import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { WhatsAppModule } from './modules/channels/whatsapp/whatsapp.module';
import { PrismaModule } from './infrastructure/database/prisma.module';
import { RedisModule } from './infrastructure/cache/redis.module';
import { SessionModule } from './modules/session/session.module';

// Configuration
import configuration from './config/configuration';

import { LLMModule } from './modules/llm/llm.module';
import { OrchestratorModule } from './modules/conversation/orchestrator/orchestrator.module';
import { GuardrailsModule } from './modules/guardrails/guardrails.module';
import { WebChatModule } from './modules/channels/webchat/webchat.module';
import { ObservabilityModule } from './modules/observability/observability.module';

@Module({
  imports: [
    // Global Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env.local', '.env'],
    }),

    // Infrastructure (Global)
    PrismaModule,
    RedisModule,
    ObservabilityModule,

    // Core Modules
    SessionModule,
    LLMModule,
    OrchestratorModule,
    GuardrailsModule,

    // Channels
    WhatsAppModule,
    WebChatModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule { }
