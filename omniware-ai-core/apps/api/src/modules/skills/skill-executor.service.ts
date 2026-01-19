import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Skill } from '@prisma/client';

import { DatabaseExecutor } from './executors/database.executor';
import { ScriptExecutor } from './executors/script.executor';
import { McpExecutor } from './executors/mcp.executor';

@Injectable()
export class SkillExecutorService {
    private readonly logger = new Logger(SkillExecutorService.name);

    constructor(
        private httpService: HttpService,
        private dbExecutor: DatabaseExecutor,
        private scriptExecutor: ScriptExecutor,
        private mcpExecutor: McpExecutor,
    ) { }

    /**
     * Execute a skill with given parameters
     */
    async executeSkill(skill: Skill, params: any): Promise<any> {
        this.logger.log(`Executing skill: ${skill.name} with params: ${JSON.stringify(params)}`);

        if (skill.type === 'REST') {
            return this.executeRestSkill(skill, params);
        }

        if ((skill.type as string) === 'DATABASE') {
            return this.dbExecutor.execute(skill, params);
        }

        if ((skill.type as string) === 'SCRIPT') {
            return this.scriptExecutor.execute(skill, params);
        }

        if (skill.type === 'MCP') {
            return this.mcpExecutor.execute(skill, params);
        }


        throw new Error(`Skill type ${skill.type} not supported yet`);
    }

    private async executeRestSkill(skill: Skill, params: any): Promise<any> {
        const config = skill.config as any;
        const method = config.method || 'GET';
        const url = config.endpoint;
        const headers = config.headers || {};

        try {
            this.logger.debug(`Calling REST API: ${method} ${url}`);

            const response = await firstValueFrom(
                this.httpService.request({
                    method,
                    url,
                    params: method === 'GET' ? params : undefined,
                    data: method !== 'GET' ? params : undefined,
                    headers,
                })
            );

            this.logger.debug(`Skill response received successfully`);
            return response.data;
        } catch (error: any) {
            this.logger.error(`Error executing REST skill ${skill.name}: ${error.message}`, error.stack);
            return {
                error: true,
                message: `Failed to execute skill: ${error.message}`,
            };
        }
    }
}
