import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { Skill } from '@prisma/client';

@Injectable()
export class DatabaseExecutor {
    private readonly logger = new Logger(DatabaseExecutor.name);

    constructor(private prisma: PrismaService) { }

    async execute(skill: Skill, params: any): Promise<any> {
        const config = skill.config as any;
        const { query } = config;

        if (!query) {
            throw new Error('No query provided in database skill configuration');
        }

        this.logger.debug(`Executing DB query: ${query}`);

        try {
            // Very basic parameter substitution (e.g., :id)
            let finalQuery = query;
            if (params) {
                Object.keys(params).forEach((key) => {
                    finalQuery = finalQuery.replace(`:${key}`, `'${params[key]}'`);
                });
            }

            // WARNING: Direct raw queries are dangerous. 
            // In a production environment, this should use a restricted read-only user.
            const result = await this.prisma.$queryRawUnsafe(finalQuery);
            return result;
        } catch (error: any) {
            this.logger.error(`Database skill execution failed: ${error.message}`);
            return { error: true, message: error.message };
        }
    }
}
