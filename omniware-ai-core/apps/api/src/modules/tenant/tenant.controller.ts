import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { TenantService } from './tenant.service';
import { Prisma, Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('tenants')
@UseGuards(RolesGuard)
export class TenantController {
    constructor(private readonly tenantService: TenantService) { }

    @Post()
    @Roles(Role.ADMIN)
    create(@Body() createTenantDto: Prisma.TenantCreateInput) {
        return this.tenantService.create(createTenantDto);
    }

    @Get()
    @Roles(Role.ADMIN)
    findAll() {
        return this.tenantService.findAll();
    }

    @Get(':id')
    @Roles(Role.ADMIN)
    findOne(@Param('id') id: string) {
        return this.tenantService.findOne(id);
    }

    @Patch(':id')
    @Roles(Role.ADMIN)
    update(@Param('id') id: string, @Body() updateTenantDto: Prisma.TenantUpdateInput) {
        return this.tenantService.update(id, updateTenantDto);
    }

    @Delete(':id')
    @Roles(Role.ADMIN)
    remove(@Param('id') id: string) {
        return this.tenantService.remove(id);
    }
}
