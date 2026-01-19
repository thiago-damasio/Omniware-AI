import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { Tenant } from './entities/tenant.entity';
import { CreateTenantDto } from './dto/create-tenant.dto';

@Injectable()
export class TenantService {
  private readonly tenants = new Map<string, Tenant>();

  list(): Tenant[] {
    return Array.from(this.tenants.values());
  }

  getById(id: string): Tenant | undefined {
    return this.tenants.get(id);
  }

  create(payload: CreateTenantDto): Tenant {
    const tenant: Tenant = {
      id: uuidv4(),
      name: payload.name,
      slug: payload.slug,
      createdAt: new Date(),
    };

    this.tenants.set(tenant.id, tenant);
    return tenant;
  }
}
