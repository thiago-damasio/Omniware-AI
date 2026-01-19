import { Controller, Post, Body, Get, Query, Delete, Param, UseGuards } from '@nestjs/common';
import { KnowledgeService } from './knowledge.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('knowledge')
@UseGuards(RolesGuard)
export class KnowledgeController {
    constructor(private readonly knowledgeService: KnowledgeService) { }

    @Post('ingest')
    @Roles(Role.ADMIN, Role.DEVELOPER)
    async ingest(
        @Body() body: { tenantId: string; content: string; sourceId: string; sourceType: string; metadata?: any },
    ) {
        return this.knowledgeService.ingestText(body);
    }

    @Get('search')
    @Roles(Role.ADMIN, Role.DEVELOPER, Role.OPERATOR)
    async search(
        @Query('tenantId') tenantId: string,
        @Query('query') query: string,
        @Query('limit') limit?: number,
    ) {
        return this.knowledgeService.search({
            tenantId,
            query,
            limit: limit ? Number(limit) : undefined,
        });
    }

    @Delete('source/:tenantId/:sourceId')
    @Roles(Role.ADMIN, Role.DEVELOPER)
    async deleteSource(@Param('tenantId') tenantId: string, @Param('sourceId') sourceId: string) {
        return this.knowledgeService.deleteBySource(tenantId, sourceId);
    }
}
