import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { Skill } from '@prisma/client';

@Injectable()
export class SkillRegistryService {
    private readonly logger = new Logger(SkillRegistryService.name);

    constructor(private prisma: PrismaService) {
        this.logger.log('SkillRegistryService initialized');
    }

    /**
     * Get all active skills for a tenant
     */
    async getActiveSkills(tenantId: string): Promise<Skill[]> {
        return this.prisma.skill.findMany({
            where: {
                tenantId,
                isActive: true,
            },
        });
    }

    /**
     * Get a specific skill by its name/slug
     */
    async getSkillByName(tenantId: string, name: string): Promise<Skill | null> {
        return this.prisma.skill.findFirst({
            where: {
                tenantId,
                name,
                isActive: true,
            },
        });
    }

    /**
     * Register a new REST skill (for MVP/Seeding)
     */
    async registerRestSkill(params: {
        tenantId: string;
        name: string;
        description: string;
        endpoint: string;
        method: string;
        headers?: any;
        parametersSchema?: any;
    }): Promise<Skill> {
        return this.prisma.skill.create({
            data: {
                tenantId: params.tenantId,
                name: params.name,
                description: params.description,
                type: 'REST',
                config: {
                    endpoint: params.endpoint,
                    method: params.method,
                    headers: params.headers,
                    parametersSchema: params.parametersSchema,
                } as any,
                isActive: true,
            },
        });
    }
}
