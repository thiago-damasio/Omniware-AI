# Omniware AI - Testing Strategy

## Visão Geral

A estratégia de testes do Omniware AI segue a pirâmide de testes, priorizando testes unitários rápidos na base e testes E2E mais lentos no topo.

```
         ╱╲
        ╱  ╲
       ╱ E2E╲           ← Poucos, críticos (Playwright)
      ╱──────╲
     ╱Contract╲         ← APIs públicas (Pact)
    ╱──────────╲
   ╱Integration ╲       ← Fluxos críticos (Jest + Testcontainers)
  ╱──────────────╲
 ╱   Unit Tests   ╲     ← Muitos, rápidos (Jest)
╱──────────────────╲
```

## Frameworks e Ferramentas

| Tipo | Framework | Coverage Mínimo |
|------|-----------|-----------------|
| **Unitários** | Jest | 80% |
| **Integração** | Jest + Supertest + Testcontainers | Fluxos críticos |
| **E2E** | Playwright | Happy paths |
| **Contrato** | Pact | APIs públicas |
| **Carga** | k6 | Antes de releases |

## Estrutura de Diretórios

```
tests/
├── unit/                    # Testes unitários isolados
│   ├── modules/
│   │   ├── auth/
│   │   │   └── auth.service.spec.ts
│   │   ├── llm/
│   │   │   └── llm-router.service.spec.ts
│   │   └── guardrails/
│   │       └── pii-detector.service.spec.ts
│   └── common/
│       └── utils/
│           └── crypto.util.spec.ts
│
├── integration/             # Testes com banco/redis reais
│   ├── conversation.flow.spec.ts
│   ├── llm.fallback.spec.ts
│   └── tenant.isolation.spec.ts
│
├── e2e/                     # Testes end-to-end
│   ├── whatsapp.e2e.spec.ts
│   ├── auth.e2e.spec.ts
│   └── cockpit.e2e.spec.ts
│
├── contracts/               # Testes de contrato Pact
│   └── api/
│       ├── auth.contract.spec.ts
│       └── llm.contract.spec.ts
│
├── load/                    # Scripts k6
│   ├── scenarios/
│   │   ├── conversation.js
│   │   └── llm-completion.js
│   └── thresholds.json
│
└── fixtures/                # Dados de teste
    ├── messages.json
    ├── tenants.json
    └── llm-responses.json
```

## Testes Unitários

### Convenções

- Arquivos: `*.spec.ts` (mesma pasta do código) ou em `tests/unit/`
- Naming: `describe('ClassName', () => { it('should behavior', ...) })`
- Mocking: Jest mocks para dependências externas

### Exemplo

```typescript
// auth.service.spec.ts
describe('AuthService', () => {
  let service: AuthService;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(),
            verifyAsync: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    jwtService = module.get(JwtService);
  });

  describe('login', () => {
    it('should return access token for valid credentials', async () => {
      const mockToken = 'jwt.token.here';
      jwtService.signAsync.mockResolvedValue(mockToken);

      const result = await service.login({
        email: 'user@test.com',
        password: 'valid-password',
      });

      expect(result.accessToken).toBe(mockToken);
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      await expect(
        service.login({
          email: 'user@test.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
```

### Mocking Strategies

| Caso | Estratégia |
|------|------------|
| Services NestJS | `jest.Mocked<T>` com `useValue` |
| External APIs | `nock` ou `msw` |
| Database | Mock do Prisma Client |
| Redis | `ioredis-mock` |
| LLM Providers | Fixtures com respostas pré-definidas |

## Testes de Integração

### Setup com Testcontainers

```typescript
// integration/setup.ts
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';

let postgresContainer: StartedPostgreSqlContainer;
let redisContainer: StartedRedisContainer;

beforeAll(async () => {
  postgresContainer = await new PostgreSqlContainer()
    .withDatabase('omniware_test')
    .start();
    
  redisContainer = await new RedisContainer().start();

  process.env.DATABASE_URL = postgresContainer.getConnectionUri();
  process.env.REDIS_URL = redisContainer.getConnectionUrl();
  
  // Run migrations
  await execSync('pnpm prisma migrate deploy');
}, 60000);

afterAll(async () => {
  await postgresContainer.stop();
  await redisContainer.stop();
});
```

### Exemplo de Teste de Fluxo

```typescript
// integration/conversation.flow.spec.ts
describe('Conversation Flow', () => {
  it('should process message and return AI response', async () => {
    // Arrange
    const tenant = await createTestTenant();
    const session = await createTestSession(tenant.id);

    // Act
    const response = await request(app.getHttpServer())
      .post('/api/v1/conversations/message')
      .set('Authorization', `Bearer ${tenant.token}`)
      .send({
        sessionId: session.id,
        message: 'Qual o status do meu pedido?',
        channel: 'whatsapp',
      });

    // Assert
    expect(response.status).toBe(200);
    expect(response.body.response).toBeDefined();
    expect(response.body.metadata.tokensUsed).toBeGreaterThan(0);
  });
});
```

## Testes E2E

### Setup Playwright

```typescript
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
```

### Exemplo E2E

```typescript
// tests/e2e/cockpit.e2e.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Cockpit - Conversation Monitoring', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('[data-testid="email"]', 'operator@test.com');
    await page.fill('[data-testid="password"]', 'test-password');
    await page.click('[data-testid="login-button"]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('should display active conversations', async ({ page }) => {
    await page.goto('/cockpit');
    
    const conversations = page.locator('[data-testid="conversation-list"]');
    await expect(conversations).toBeVisible();
    
    const items = conversations.locator('[data-testid="conversation-item"]');
    await expect(items).toHaveCount.greaterThan(0);
  });

  test('should allow takeover of conversation', async ({ page }) => {
    await page.goto('/cockpit');
    
    await page.click('[data-testid="conversation-item"]:first-child');
    await page.click('[data-testid="takeover-button"]');
    
    await expect(page.locator('[data-testid="takeover-indicator"]')).toBeVisible();
  });
});
```

## Testes de Contrato (Pact)

### Consumer Side

```typescript
// tests/contracts/auth.contract.spec.ts
import { PactV3, MatchersV3 } from '@pact-foundation/pact';

const provider = new PactV3({
  consumer: 'CockpitFrontend',
  provider: 'OmniwareAPI',
});

describe('Auth API Contract', () => {
  it('should return token on valid login', async () => {
    await provider
      .given('user exists')
      .uponReceiving('a login request')
      .withRequest({
        method: 'POST',
        path: '/api/v1/auth/login',
        headers: { 'Content-Type': 'application/json' },
        body: {
          email: 'user@test.com',
          password: 'password123',
        },
      })
      .willRespondWith({
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        body: {
          accessToken: MatchersV3.string(),
          refreshToken: MatchersV3.string(),
          expiresIn: MatchersV3.integer(),
        },
      });

    await provider.executeTest(async (mockServer) => {
      const response = await fetch(`${mockServer.url}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@test.com',
          password: 'password123',
        }),
      });

      expect(response.status).toBe(200);
    });
  });
});
```

## Testes de Carga (k6)

### Script Básico

```javascript
// tests/load/scenarios/conversation.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 20 },   // Ramp up
    { duration: '1m', target: 20 },    // Sustain
    { duration: '10s', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% < 2s
    http_req_failed: ['rate<0.01'],    // < 1% errors
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const loginRes = http.post(`${BASE_URL}/api/v1/auth/login`, {
    email: 'load-test@test.com',
    password: 'test-password',
  });

  check(loginRes, {
    'login successful': (r) => r.status === 200,
  });

  const token = loginRes.json('accessToken');

  const messageRes = http.post(
    `${BASE_URL}/api/v1/conversations/message`,
    JSON.stringify({
      message: 'Test message',
      channel: 'webchat',
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  check(messageRes, {
    'message processed': (r) => r.status === 200,
    'response time OK': (r) => r.timings.duration < 2000,
  });

  sleep(1);
}
```

### Execução

```bash
# Local
k6 run tests/load/scenarios/conversation.js

# Com variáveis
k6 run -e BASE_URL=https://staging.omniware.ai tests/load/scenarios/conversation.js

# Com output para Grafana
k6 run --out influxdb=http://localhost:8086/k6 tests/load/scenarios/conversation.js
```

## Coverage Requirements

### Por Módulo

| Módulo | Coverage Mínimo | Justificativa |
|--------|-----------------|---------------|
| `auth/` | 90% | Crítico para segurança |
| `guardrails/` | 90% | Crítico para compliance |
| `llm/` | 85% | Core business logic |
| `conversation/` | 85% | Core business logic |
| `channels/` | 80% | Integrações testáveis |
| `common/` | 80% | Utilitários compartilhados |

### Configuração Jest

```javascript
// jest.config.js
module.exports = {
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
    './src/modules/auth/': {
      branches: 90,
      functions: 90,
      lines: 90,
    },
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.module.ts',
    '!src/**/*.dto.ts',
    '!src/**/*.entity.ts',
    '!src/main.ts',
  ],
};
```

## CI Integration

### GitHub Actions

```yaml
# .github/workflows/test.yml
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: pgvector/pgvector:pg16
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: omniware_test
        ports:
          - 5432:5432
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'pnpm'
          
      - run: pnpm install --frozen-lockfile
      - run: pnpm prisma migrate deploy
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/omniware_test
          
      - run: pnpm test:cov
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/omniware_test
          REDIS_URL: redis://localhost:6379
          
      - uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
```

## Comandos

```bash
# Todos os testes
pnpm test

# Por tipo
pnpm test:unit
pnpm test:integration
pnpm test:e2e

# Com coverage
pnpm test:cov

# Watch mode
pnpm test:watch

# Arquivo específico
pnpm test auth.service.spec.ts

# Load tests
k6 run tests/load/scenarios/conversation.js
```

---
*Última atualização: Janeiro 2026*
