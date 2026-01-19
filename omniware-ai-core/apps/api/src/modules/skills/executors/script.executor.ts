import { Injectable, Logger } from '@nestjs/common';
import * as vm from 'vm';
import { Skill } from '@prisma/client';

@Injectable()
export class ScriptExecutor {
    private readonly logger = new Logger(ScriptExecutor.name);

    async execute(skill: Skill, params: any): Promise<any> {
        const config = skill.config as any;
        const { code } = config;

        if (!code) {
            throw new Error('No code provided in script skill configuration');
        }

        this.logger.debug(`Executing script code`);

        try {
            const sandbox = {
                params,
                result: null,
                console: {
                    log: (...args: any[]) => this.logger.log(`[SkillScript]: ${args.join(' ')}`),
                },
            };

            const context = vm.createContext(sandbox);
            const script = new vm.Script(code);

            // Execute with timeout to prevent infinite loops
            script.runInContext(context, { timeout: 1000 });

            return sandbox.result;
        } catch (error: any) {
            this.logger.error(`Script skill execution failed: ${error.message}`);
            return { error: true, message: error.message };
        }
    }
}
