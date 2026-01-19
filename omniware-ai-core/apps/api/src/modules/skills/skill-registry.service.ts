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
     * Get all skills for a tenant (CRUD)
     */
    async findAll(tenantId: string): Promise<Skill[]> {
        return this.prisma.skill.findMany({
            where: { tenantId },
        });
    }

    /**
     * Get a specific skill by ID (CRUD)
     */
    async findOne(id: string): Promise<Skill | null> {
        return this.prisma.skill.findUnique({
            where: { id },
        });
    }

    /**
     * Create a new skill (CRUD)
     */
    async create(data: any): Promise<Skill> {
        return this.prisma.skill.create({
            data,
        });
    }

    /**
     * Update a skill (CRUD)
     */
    async update(id: string, data: any): Promise<Skill> {
        return this.prisma.skill.update({
            where: { id },
            data,
        });
    }

    /**
     * Remove a skill (CRUD)
     */
    async remove(id: string): Promise<Skill> {
        return this.prisma.skill.delete({
            where: { id },
        });
    }
}
