import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { Tenant } from './entities/tenant.entity';

@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Get()
  list(): Tenant[] {
    return this.tenantService.list();
  }

  @Get(':id')
  get(@Param('id') id: string): Tenant {
    const tenant = this.tenantService.getById(id);
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return tenant;
  }

  @Post()
  create(@Body() payload: CreateTenantDto): Tenant {
    return this.tenantService.create(payload);
  }
}
