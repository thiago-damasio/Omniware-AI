---
name: nestjs-patterns
description: Aplica padrões NestJS específicos do projeto Omniware AI. Use quando criar ou modificar modules, services, controllers, guards, interceptors, DTOs, ou qualquer código NestJS. Garante consistência arquitetural com DDD-lite e convenções estabelecidas.
---

# NestJS Patterns - Omniware AI

## Quando Usar
- Criando novos modules, services, controllers
- Adicionando DTOs, guards, interceptors, pipes
- Refatorando código NestJS existente
- Revisando PRs com código NestJS

## Estrutura de Módulo Padrão

```
feature/
├── feature.module.ts          # Module definition
├── feature.controller.ts      # HTTP endpoints
├── feature.service.ts         # Business logic
├── dto/
│   ├── create-feature.dto.ts  # Input validation
│   └── feature-response.dto.ts # Output shape
├── entities/                  # Se não usar Prisma direto
│   └── feature.entity.ts
├── types/
│   └── feature.types.ts       # Interfaces e types
├── guards/                    # Se necessário
│   └── feature.guard.ts
└── feature.spec.ts            # Testes unitários
```

## Convenções de Naming

| Tipo | Padrão | Exemplo |
|------|--------|---------|
| Module | `{Feature}Module` | `ConversationModule` |
| Service | `{Feature}Service` | `SessionService` |
| Controller | `{Feature}Controller` | `ChannelsController` |
| DTO Input | `Create{Feature}Dto` / `Update{Feature}Dto` | `CreateTenantDto` |
| DTO Output | `{Feature}ResponseDto` | `TokenResponseDto` |
| Guard | `{Name}Guard` | `JwtAuthGuard` |
| Interceptor | `{Name}Interceptor` | `LoggingInterceptor` |
| Pipe | `{Name}Pipe` | `ValidationPipe` |

## Service Pattern

```typescript
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class FeatureService {
  private readonly logger = new Logger(FeatureService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async findOne(id: string): Promise<Feature> {
    this.logger.debug(`Finding feature: ${id}`);

    const feature = await this.prisma.feature.findUnique({
      where: { id },
    });

    if (!feature) {
      throw new NotFoundException(`Feature ${id} not found`);
    }

    return feature;
  }

  async create(dto: CreateFeatureDto): Promise<Feature> {
    this.logger.log(`Creating feature: ${dto.name}`);

    return this.prisma.feature.create({
      data: dto,
    });
  }
}
```

## Controller Pattern

```typescript
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentTenant } from '@/common/decorators/current-tenant.decorator';

@ApiTags('features')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('features')
export class FeatureController {
  constructor(private readonly featureService: FeatureService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get feature by ID' })
  @ApiResponse({ status: HttpStatus.OK, type: FeatureResponseDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND })
  async findOne(
    @Param('id') id: string,
    @CurrentTenant() tenantId: string,
  ): Promise<FeatureResponseDto> {
    return this.featureService.findOne(id, tenantId);
  }

  @Post()
  @ApiOperation({ summary: 'Create new feature' })
  @ApiResponse({ status: HttpStatus.CREATED, type: FeatureResponseDto })
  async create(
    @Body() dto: CreateFeatureDto,
    @CurrentTenant() tenantId: string,
  ): Promise<FeatureResponseDto> {
    return this.featureService.create(dto, tenantId);
  }
}
```

## DTO Pattern com class-validator

```typescript
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  MaxLength,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFeatureDto {
  @ApiProperty({ description: 'Feature name', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Feature description' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ enum: FeatureStatus, default: FeatureStatus.ACTIVE })
  @IsEnum(FeatureStatus)
  status: FeatureStatus;
}

export class FeatureResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  createdAt: Date;
}
```

## Module Pattern

```typescript
import { Module } from '@nestjs/common';
import { FeatureController } from './feature.controller';
import { FeatureService } from './feature.service';
import { PrismaModule } from '@/infrastructure/database/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [FeatureController],
  providers: [FeatureService],
  exports: [FeatureService], // Apenas se outros módulos precisarem
})
export class FeatureModule {}
```

## Guard Pattern

```typescript
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!requiredRoles.some((role) => user.roles?.includes(role))) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
```

## Multi-Tenancy Pattern

SEMPRE incluir `tenantId` em:
- Queries ao banco de dados
- Criação de registros
- Validações de ownership

```typescript
// Decorator para extrair tenant
@CurrentTenant() tenantId: string

// Query com tenant isolation
await this.prisma.feature.findMany({
  where: {
    tenantId,
    // ... other filters
  },
});
```

## Anti-Patterns a Evitar

1. **NÃO** usar `any` em tipos - usar `unknown` se necessário
2. **NÃO** fazer lógica de negócio no controller - mover para service
3. **NÃO** expor entidades Prisma diretamente - usar DTOs de response
4. **NÃO** fazer queries sem tenantId em recursos multi-tenant
5. **NÃO** capturar exceptions genéricas sem re-throw
6. **NÃO** usar imports relativos profundos - usar aliases `@/`
7. **NÃO** criar módulos circulares - usar forwardRef() com parcimônia

## Checklist de Review

- [ ] Segue estrutura de diretórios padrão?
- [ ] Naming conventions corretas?
- [ ] DTOs com validação class-validator?
- [ ] Documentação Swagger nos endpoints?
- [ ] Logger configurado no service?
- [ ] Multi-tenancy respeitado?
- [ ] Testes unitários criados?
- [ ] Imports usando aliases `@/`?
