import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SkillRegistryService } from './skill-registry.service';
import { SkillExecutorService } from './skill-executor.service';

@Module({
    imports: [HttpModule],
    providers: [SkillRegistryService, SkillExecutorService],
    exports: [SkillRegistryService, SkillExecutorService],
})
export class SkillsModule { }
