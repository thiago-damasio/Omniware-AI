import { Module } from '@nestjs/common';
import { OrchestratorService } from './orchestrator.service';
import { SessionModule } from '../../session/session.module';
import { LLMModule } from '../../llm/llm.module';
import { SkillsModule } from '../../skills/skills.module';
import { GuardrailsModule } from '../../guardrails/guardrails.module';

@Module({
    imports: [SessionModule, LLMModule, SkillsModule, GuardrailsModule],
    providers: [OrchestratorService],
    exports: [OrchestratorService],
})
export class OrchestratorModule { }
