import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { SkillRegistryService } from './skill-registry.service';
import { Prisma, Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('skills')
@UseGuards(RolesGuard)
export class SkillsController {
    constructor(private readonly skillRegistryService: SkillRegistryService) { }

    @Post()
    @Roles(Role.ADMIN, Role.DEVELOPER)
    create(@Body() createSkillDto: Prisma.SkillCreateInput) {
        return this.skillRegistryService.create(createSkillDto);
    }

    @Get(':tenantId')
    @Roles(Role.ADMIN, Role.DEVELOPER, Role.OPERATOR)
    findAll(@Param('tenantId') tenantId: string) {
        return this.skillRegistryService.findAll(tenantId);
    }

    @Get('detail/:id')
    @Roles(Role.ADMIN, Role.DEVELOPER, Role.OPERATOR)
    findOne(@Param('id') id: string) {
        return this.skillRegistryService.findOne(id);
    }

    @Patch(':id')
    @Roles(Role.ADMIN, Role.DEVELOPER)
    update(@Param('id') id: string, @Body() updateSkillDto: Prisma.SkillUpdateInput) {
        return this.skillRegistryService.update(id, updateSkillDto);
    }

    @Delete(':id')
    @Roles(Role.ADMIN, Role.DEVELOPER)
    remove(@Param('id') id: string) {
        return this.skillRegistryService.remove(id);
    }
}
