import { Module } from '@nestjs/common';
import { WebChatGateway } from './webchat.gateway';
import { OrchestratorModule } from '../../conversation/orchestrator/orchestrator.module';

@Module({
    imports: [OrchestratorModule],
    providers: [WebChatGateway],
    exports: [WebChatGateway],
})
export class WebChatModule { }
