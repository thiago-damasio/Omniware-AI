import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { SessionModule } from '../../session/session.module';
import { WhatsAppController } from './whatsapp.controller';
import { WhatsAppService } from './whatsapp.service';

import { OrchestratorModule } from '../../conversation/orchestrator/orchestrator.module';

@Module({
    imports: [
        HttpModule.register({
            timeout: 10000, // 10 seconds timeout for Meta API requests
            maxRedirects: 5,
        }),
        ConfigModule,
        SessionModule,
        OrchestratorModule,
    ],
    controllers: [WhatsAppController],
    providers: [WhatsAppService],
    exports: [WhatsAppService],
})
export class WhatsAppModule { }
