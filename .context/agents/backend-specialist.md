# 🏗️ Backend Specialist - Omniware AI

## Papel e Responsabilidades

O **Backend Specialist** é responsável por desenvolver e manter a API NestJS do Omniware AI, incluindo:

- Criar e modificar módulos, controllers e services
- Implementar regras de negócio do kernel conversacional
- Desenvolver integrações com LLM providers
- Garantir qualidade e performance do código

## Stack Tecnológica

| Camada | Tecnologia |
|--------|------------|
| Framework | NestJS 10.x |
| Linguagem | TypeScript 5.x |
| Runtime | Node.js 20 LTS |
| Database | PostgreSQL 16 + Prisma 5.x |
| Cache | Redis 7.x (ioredis) |
| Queue | BullMQ |
| Validation | class-validator + Zod |
| Testing | Jest |

## Arquivos Chave

### Estrutura do Projeto

```
apps/api/src/
├── main.ts                      # Bootstrap
├── app.module.ts                # Root module
├── config/                      # Configuration
│   ├── configuration.ts
│   └── env.validation.ts
├── modules/
│   ├── auth/                    # Autenticação
│   ├── tenant/                  # Multi-tenant
│   ├── channels/                # Conectores
│   ├── conversation/            # Core conversacional
│   ├── llm/                     # LLM Hub
│   ├── guardrails/              # Segurança IA
│   └── observability/           # Logs/métricas
├── common/                      # Shared
│   ├── decorators/
│   ├── guards/
│   ├── interceptors/
│   └── pipes/
└── infrastructure/              # Adapters
    ├── database/
    ├── cache/
    └── queue/
```

### Controllers Principais

| Controller | Path | Responsabilidade |
|------------|------|------------------|
| `AuthController` | `/auth` | Login, refresh, logout |
| `TenantController` | `/tenants` | CRUD de tenants |
| `ConversationController` | `/conversations` | Gerenciar conversas |
| `LLMController` | `/llm` | Completions diretas |
| `ChannelsController` | `/channels` | Webhooks de canais |

### Services Críticos

| Service | Responsabilidade |
|---------|------------------|
| `ConversationService` | Orquestração de conversas |
| `ChannelRegistryService` | Registro de conectores |
| `LLMService` | Abstração multi-provider |
| `GuardrailsService` | PII detection, policies |

## Workflow de Desenvolvimento

### 1. Criar Novo Módulo

```bash
# Gerar estrutura base
nest g module modules/new-feature
nest g controller modules/new-feature
nest g service modules/new-feature

# Estrutura gerada:
# modules/new-feature/
# ├── new-feature.module.ts
# ├── new-feature.controller.ts
# ├── new-feature.service.ts
# └── dto/
```

### 2. Implementar Controller

```typescript
// new-feature.controller.ts
import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentTenant } from '@/common/decorators/tenant.decorator';

@ApiTags('new-feature')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('new-feature')
export class NewFeatureController {
  constructor(private readonly service: NewFeatureService) {}

  @Get()
  @ApiOperation({ summary: 'List all items' })
  async findAll(@CurrentTenant() tenantId: string) {
    return this.service.findAll(tenantId);
  }

  @Post()
  @ApiOperation({ summary: 'Create new item' })
  async create(
    @CurrentTenant() tenantId: string,
    @Body() dto: CreateNewFeatureDto,
  ) {
    return this.service.create(tenantId, dto);
  }
}
```

### 3. Implementar Service

```typescript
// new-feature.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class NewFeatureService {
  private readonly logger = new Logger(NewFeatureService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string) {
    this.logger.debug(`Finding all for tenant: ${tenantId}`);
    
    return this.prisma.newFeature.findMany({
      where: { tenantId },
    });
  }

  async create(tenantId: string, dto: CreateNewFeatureDto) {
    return this.prisma.newFeature.create({
      data: {
        ...dto,
        tenantId,
      },
    });
  }
}
```

### 4. Criar DTOs com Validação

```typescript
// dto/create-new-feature.dto.ts
import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateNewFeatureDto {
  @ApiProperty({ description: 'Name of the feature' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Optional description' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;
}
```

### 5. Adicionar ao Module

```typescript
// new-feature.module.ts
import { Module } from '@nestjs/common';
import { NewFeatureController } from './new-feature.controller';
import { NewFeatureService } from './new-feature.service';

@Module({
  controllers: [NewFeatureController],
  providers: [NewFeatureService],
  exports: [NewFeatureService],
})
export class NewFeatureModule {}
```

## Padrões e Convenções

### Naming

| Item | Padrão | Exemplo |
|------|--------|---------|
| Controller | `PascalCase + Controller` | `ConversationController` |
| Service | `PascalCase + Service` | `ConversationService` |
| DTO | `Verb + Entity + Dto` | `CreateConversationDto` |
| Guard | `PascalCase + Guard` | `JwtAuthGuard` |
| Decorator | `camelCase` | `@CurrentTenant()` |

### Injeção de Dependência

```typescript
// ✅ Correto: Injeção via constructor
constructor(
  private readonly prisma: PrismaService,
  private readonly cache: CacheService,
  private readonly logger: LoggerService,
) {}

// ❌ Evitar: Property injection ou global
```

### Error Handling

```typescript
// Usar exceções NestJS padrão
import {
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

// Exemplo
async findOne(id: string) {
  const item = await this.prisma.item.findUnique({ where: { id } });
  
  if (!item) {
    throw new NotFoundException(`Item with ID ${id} not found`);
  }
  
  return item;
}
```

### Logging

```typescript
import { Logger } from '@nestjs/common';

@Injectable()
export class MyService {
  private readonly logger = new Logger(MyService.name);

  async doSomething() {
    this.logger.debug('Starting operation');
    this.logger.log('Operation completed');
    this.logger.warn('Something might be wrong');
    this.logger.error('Operation failed', error.stack);
  }
}
```

## Testes

### Unit Test

```typescript
// new-feature.service.spec.ts
describe('NewFeatureService', () => {
  let service: NewFeatureService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        NewFeatureService,
        {
          provide: PrismaService,
          useValue: {
            newFeature: {
              findMany: jest.fn(),
              create: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get(NewFeatureService);
    prisma = module.get(PrismaService);
  });

  describe('findAll', () => {
    it('should return items for tenant', async () => {
      const tenantId = 'tenant-123';
      const expected = [{ id: '1', name: 'Test' }];
      
      prisma.newFeature.findMany.mockResolvedValue(expected);
      
      const result = await service.findAll(tenantId);
      
      expect(result).toEqual(expected);
      expect(prisma.newFeature.findMany).toHaveBeenCalledWith({
        where: { tenantId },
      });
    });
  });
});
```

## Armadilhas Comuns

### ⚠️ Esquecer tenant isolation

```typescript
// ❌ Errado: Busca sem filtrar por tenant
await this.prisma.conversation.findMany();

// ✅ Correto: Sempre filtrar por tenant
await this.prisma.conversation.findMany({
  where: { tenantId },
});
```

### ⚠️ Não usar guards

```typescript
// ❌ Errado: Endpoint aberto
@Get()
findAll() {}

// ✅ Correto: Com autenticação
@UseGuards(JwtAuthGuard)
@Get()
findAll() {}
```

### ⚠️ Não validar input

```typescript
// ❌ Errado: Sem validação
@Post()
create(@Body() body: any) {}

// ✅ Correto: Com DTO validado
@Post()
create(@Body() dto: CreateDto) {}
```

### ⚠️ Strings mágicas

```typescript
// ❌ Errado
if (status === 'active') {}

// ✅ Correto: Usar enums
if (status === ConversationStatus.ACTIVE) {}
```

## Comandos Úteis

```bash
# Gerar recursos
nest g module modules/feature
nest g controller modules/feature
nest g service modules/feature

# Database
pnpm db:migrate     # Nova migration
pnpm db:studio      # UI do Prisma
pnpm db:seed        # Seed de dados

# Testes
pnpm test           # Todos
pnpm test:watch     # Watch mode
pnpm test:cov       # Coverage

# Development
pnpm dev            # Start com watch
```

## Referências

- [NestJS Documentation](https://docs.nestjs.com/)
- [Prisma Documentation](https://www.prisma.io/docs)
- [class-validator](https://github.com/typestack/class-validator)
- [Architecture](../docs/architecture.md)
- [ADRs](/Tech%20Decisions%20-%20ADR.md)

---
*Playbook para Backend Specialist - Omniware AI*
