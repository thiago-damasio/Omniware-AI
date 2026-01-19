import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { Tenant, Prisma } from '@prisma/client';

@Injectable()
export class TenantService {
    constructor(private prisma: PrismaService) { }

    async create(data: Prisma.TenantCreateInput): Promise<Tenant> {
        return this.prisma.tenant.create({
            data,
        });
    }

    async findAll(): Promise<Tenant[]> {
        return this.prisma.tenant.findMany();
    }

    async findOne(id: String): Promise<Tenant | null> {
        const tenant = await this.prisma.tenant.findUnique({
            where: { id: id as string },
        });
        if (!tenant) {
            throw new NotFoundException(`Tenant with ID ${id} not found`);
        }
        return tenant;
    }

    async update(id: string, data: Prisma.TenantUpdateInput): Promise<Tenant> {
        return this.prisma.tenant.update({
            where: { id },
            data,
        });
    }

    async remove(id: string): Promise<Tenant> {
        return this.prisma.tenant.delete({
            where: { id },
        });
    }
}
