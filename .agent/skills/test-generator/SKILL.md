---
name: test-generator
description: Gera testes unitários e de integração seguindo padrões do projeto. Use quando criar testes para services, controllers, ou qualquer código que precisa de cobertura de testes.
---

# Test Generator - Omniware AI

## Quando Usar
- Criando testes para novo código
- Aumentando cobertura de código existente
- Escrevendo testes de integração
- Testando edge cases

## Stack de Testes

- **Framework**: Jest
- **Mocking**: jest.mock, jest.spyOn
- **HTTP Testing**: Supertest (E2E)
- **Coverage Target**: 80%

## Estrutura de Testes

```
src/
└── modules/
    └── feature/
        ├── feature.service.ts
        ├── feature.service.spec.ts      # Testes unitários
        └── feature.controller.spec.ts   # Testes do controller

test/
├── unit/                                # Unitários adicionais
├── integration/                         # Testes de integração
└── e2e/                                 # End-to-end
    └── feature.e2e-spec.ts
```

## Testes Unitários - Services

### Template Básico

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { FeatureService } from './feature.service';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';

describe('FeatureService', () => {
  let service: FeatureService;
  let prisma: jest.Mocked<PrismaService>;
  let config: jest.Mocked<ConfigService>;

  // Mock do Prisma
  const mockPrismaService = {
    feature: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  // Mock do ConfigService
  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config = {
        FEATURE_ENABLED: true,
        MAX_ITEMS: 100,
      };
      return config[key];
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeatureService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<FeatureService>(FeatureService);
    prisma = module.get(PrismaService);
    config = module.get(ConfigService);

    // Silenciar logs durante testes
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findOne', () => {
    it('should return feature when found', async () => {
      // Arrange
      const mockFeature = { id: '1', name: 'Test Feature' };
      mockPrismaService.feature.findUnique.mockResolvedValue(mockFeature);

      // Act
      const result = await service.findOne('1');

      // Assert
      expect(result).toEqual(mockFeature);
      expect(mockPrismaService.feature.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });

    it('should throw NotFoundException when not found', async () => {
      // Arrange
      mockPrismaService.feature.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create and return feature', async () => {
      // Arrange
      const createDto = { name: 'New Feature' };
      const createdFeature = { id: '1', ...createDto };
      mockPrismaService.feature.create.mockResolvedValue(createdFeature);

      // Act
      const result = await service.create(createDto);

      // Assert
      expect(result).toEqual(createdFeature);
      expect(mockPrismaService.feature.create).toHaveBeenCalledWith({
        data: createDto,
      });
    });

    it('should handle duplicate name error', async () => {
      // Arrange
      const createDto = { name: 'Duplicate' };
      mockPrismaService.feature.create.mockRejectedValue(
        new Error('Unique constraint failed'),
      );

      // Act & Assert
      await expect(service.create(createDto)).rejects.toThrow();
    });
  });
});
```

### Testando Multi-Tenancy

```typescript
describe('findAllForTenant', () => {
  it('should only return features for specified tenant', async () => {
    // Arrange
    const tenantId = 'tenant-123';
    const tenantFeatures = [
      { id: '1', name: 'Feature 1', tenantId },
      { id: '2', name: 'Feature 2', tenantId },
    ];
    mockPrismaService.feature.findMany.mockResolvedValue(tenantFeatures);

    // Act
    const result = await service.findAllForTenant(tenantId);

    // Assert
    expect(result).toEqual(tenantFeatures);
    expect(mockPrismaService.feature.findMany).toHaveBeenCalledWith({
      where: { tenantId },
    });
  });

  it('should not leak data from other tenants', async () => {
    // Arrange
    const tenantId = 'tenant-123';
    mockPrismaService.feature.findMany.mockResolvedValue([]);

    // Act
    const result = await service.findAllForTenant(tenantId);

    // Assert
    expect(result).toEqual([]);
    // Verificar que query inclui filtro de tenant
    expect(mockPrismaService.feature.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId }),
      }),
    );
  });
});
```

## Testes Unitários - Controllers

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { FeatureController } from './feature.controller';
import { FeatureService } from './feature.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';

describe('FeatureController', () => {
  let controller: FeatureController;
  let service: jest.Mocked<FeatureService>;

  const mockFeatureService = {
    findOne: jest.fn(),
    findAllForTenant: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FeatureController],
      providers: [
        { provide: FeatureService, useValue: mockFeatureService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<FeatureController>(FeatureController);
    service = module.get(FeatureService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /features/:id', () => {
    it('should return feature by id', async () => {
      // Arrange
      const mockFeature = { id: '1', name: 'Test' };
      mockFeatureService.findOne.mockResolvedValue(mockFeature);

      // Act
      const result = await controller.findOne('1', 'tenant-123');

      // Assert
      expect(result).toEqual(mockFeature);
      expect(mockFeatureService.findOne).toHaveBeenCalledWith('1', 'tenant-123');
    });
  });

  describe('POST /features', () => {
    it('should create feature with valid DTO', async () => {
      // Arrange
      const createDto = { name: 'New Feature', description: 'Test' };
      const createdFeature = { id: '1', ...createDto };
      mockFeatureService.create.mockResolvedValue(createdFeature);

      // Act
      const result = await controller.create(createDto, 'tenant-123');

      // Assert
      expect(result).toEqual(createdFeature);
    });
  });
});
```

## Testes de Integração

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '@/app.module';
import { PrismaService } from '@/infrastructure/database/prisma.service';

describe('Feature Integration Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Limpar dados de teste
    await prisma.feature.deleteMany({
      where: { name: { startsWith: 'TEST_' } },
    });
  });

  describe('POST /features', () => {
    it('should create feature with valid data', async () => {
      const response = await request(app.getHttpServer())
        .post('/features')
        .set('Authorization', 'Bearer valid-token')
        .send({
          name: 'TEST_Feature',
          description: 'Test description',
        })
        .expect(201);

      expect(response.body).toMatchObject({
        name: 'TEST_Feature',
        description: 'Test description',
      });
      expect(response.body.id).toBeDefined();
    });

    it('should reject invalid data', async () => {
      await request(app.getHttpServer())
        .post('/features')
        .set('Authorization', 'Bearer valid-token')
        .send({
          // name ausente
          description: 'Test',
        })
        .expect(400);
    });

    it('should reject unauthorized requests', async () => {
      await request(app.getHttpServer())
        .post('/features')
        .send({ name: 'TEST_Feature' })
        .expect(401);
    });
  });
});
```

## Testando Async/Events

```typescript
describe('QueueProcessor', () => {
  it('should process message in queue', async () => {
    // Arrange
    const mockJob = {
      data: { messageId: '123', content: 'Hello' },
      id: 'job-1',
    };

    // Act
    await processor.process(mockJob as Job);

    // Assert
    expect(mockMessageService.process).toHaveBeenCalledWith(mockJob.data);
  });

  it('should handle processing errors', async () => {
    // Arrange
    const mockJob = { data: { messageId: 'invalid' }, id: 'job-2' };
    mockMessageService.process.mockRejectedValue(new Error('Processing failed'));

    // Act & Assert
    await expect(processor.process(mockJob as Job)).rejects.toThrow('Processing failed');
  });
});
```

## Testando com Redis Mock

```typescript
import { Redis } from 'ioredis';
import RedisMock from 'ioredis-mock';

describe('CacheService', () => {
  let cacheService: CacheService;
  let redisMock: Redis;

  beforeEach(async () => {
    redisMock = new RedisMock();

    const module = await Test.createTestingModule({
      providers: [
        CacheService,
        { provide: 'REDIS_CLIENT', useValue: redisMock },
      ],
    }).compile();

    cacheService = module.get<CacheService>(CacheService);
  });

  it('should cache and retrieve value', async () => {
    // Act
    await cacheService.set('key', { data: 'value' }, 60);
    const result = await cacheService.get('key');

    // Assert
    expect(result).toEqual({ data: 'value' });
  });

  it('should return null for expired keys', async () => {
    // Arrange
    await cacheService.set('key', 'value', 1);

    // Simular expiração
    await new Promise(resolve => setTimeout(resolve, 1100));

    // Act
    const result = await cacheService.get('key');

    // Assert
    expect(result).toBeNull();
  });
});
```

## Coverage Reports

```bash
# Rodar testes com coverage
pnpm test:cov

# Coverage por arquivo
pnpm jest --coverage --collectCoverageFrom="src/**/*.ts"

# Coverage mínimo enforçado
# jest.config.js
{
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
}
```

## Patterns de Teste

### AAA Pattern (Arrange-Act-Assert)

```typescript
it('should do something', async () => {
  // Arrange - Setup
  const input = { ... };
  mockService.method.mockResolvedValue(expected);

  // Act - Execute
  const result = await service.method(input);

  // Assert - Verify
  expect(result).toEqual(expected);
});
```

### Given-When-Then (BDD Style)

```typescript
describe('when user is authenticated', () => {
  beforeEach(() => {
    // Given: user is authenticated
    mockAuthService.isAuthenticated.mockReturnValue(true);
  });

  it('should allow access to protected resource', async () => {
    // When: accessing protected resource
    const result = await service.getProtectedResource();

    // Then: should return resource
    expect(result).toBeDefined();
  });
});
```

### Test Data Builders

```typescript
// test/builders/user.builder.ts
export class UserBuilder {
  private user: Partial<User> = {
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
    tenantId: 'test-tenant',
  };

  withId(id: string): this {
    this.user.id = id;
    return this;
  }

  withEmail(email: string): this {
    this.user.email = email;
    return this;
  }

  withTenant(tenantId: string): this {
    this.user.tenantId = tenantId;
    return this;
  }

  build(): User {
    return this.user as User;
  }
}

// Uso
const user = new UserBuilder()
  .withEmail('custom@test.com')
  .withTenant('custom-tenant')
  .build();
```

## Anti-Patterns de Teste

1. **NÃO** testar implementação interna - testar comportamento
2. **NÃO** usar dados de produção em testes
3. **NÃO** ter testes que dependem de ordem de execução
4. **NÃO** ignorar testes falhos com `.skip`
5. **NÃO** fazer assertions muito genéricas (`expect(result).toBeTruthy()`)
6. **NÃO** mockar tudo - integração testa componentes reais

## Checklist de Testes

- [ ] Todos os métodos públicos têm teste?
- [ ] Happy path coberto?
- [ ] Edge cases testados?
- [ ] Error cases testados?
- [ ] Mocks estão corretos?
- [ ] Testes são independentes?
- [ ] Testes são determinísticos?
- [ ] Coverage >= 80%?
