import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SkillRegistryService } from './skill-registry.service';
import { SkillExecutorService } from './skill-executor.service';

import { SkillsController } from './skills.controller';

import { DatabaseExecutor } from './executors/database.executor';
import { ScriptExecutor } from './executors/script.executor';
import { McpExecutor } from './executors/mcp.executor';

@Module({
    imports: [HttpModule],
    controllers: [SkillsController],
    providers: [SkillRegistryService, SkillExecutorService, DatabaseExecutor, ScriptExecutor, McpExecutor],
    exports: [SkillRegistryService, SkillExecutorService],
})
export class SkillsModule { }
