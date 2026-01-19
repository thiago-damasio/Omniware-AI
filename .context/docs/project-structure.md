# Omniware AI — Estrutura do Projeto

> Estrutura de diretórios e arquivos para o monorepo Omniware AI

---

## Estrutura Raiz

```
omniware-ai/
├── apps/
│   ├── api/                    # Backend NestJS principal
│   └── cockpit/                # Frontend do cockpit (futuro)
├── packages/
│   ├── shared/                 # Tipos e utilitários compartilhados
│   ├── channels/               # Abstrações de canais
│   └── llm/                    # Abstrações de LLM
├── infrastructure/
│   ├── terraform/              # IaC para AWS
│   ├── kubernetes/             # Manifests K8s
│   └── docker/                 # Dockerfiles e compose
├── docs/                       # Documentação técnica
├── scripts/                    # Scripts de automação
├── .github/
│   └── workflows/              # GitHub Actions
├── package.json                # Root package.json (pnpm workspace)
├── pnpm-workspace.yaml
├── turbo.json                  # Turborepo config
├── tsconfig.base.json
├── .env.example
├── .gitignore
└── README.md
```

---

## Estrutura do Backend (apps/api)

```
apps/api/
├── src/
│   ├── main.ts                          # Entry point
│   ├── app.module.ts                    # Root module
│   │
│   ├── config/                          # Configuração
│   │   ├── config.module.ts
│   │   ├── configuration.ts             # Tipagem de config
│   │   └── validation.ts                # Validação de env vars
│   │
│   ├── common/                          # Shared resources
│   │   ├── decorators/
│   │   │   ├── tenant.decorator.ts      # @CurrentTenant()
│   │   │   ├── user.decorator.ts        # @CurrentUser()
│   │   │   └── public.decorator.ts      # @Public()
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   └── roles.guard.ts
│   │   ├── interceptors/
│   │   │   ├── logging.interceptor.ts
│   │   │   └── transform.interceptor.ts
│   │   ├── pipes/
│   │   │   └── validation.pipe.ts
│   │   └── utils/
│   │       ├── crypto.util.ts
│   │       └── pii-sanitizer.util.ts
│   │
│   ├── modules/
│   │   │
│   │   ├── auth/                        # Autenticação
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── strategies/
│   │   │   │   └── jwt.strategy.ts
│   │   │   └── dto/
│   │   │       ├── login.dto.ts
│   │   │       └── token-response.dto.ts
│   │   │
│   │   ├── tenant/                      # Multi-tenant
│   │   │   ├── tenant.module.ts
│   │   │   ├── tenant.service.ts
│   │   │   ├── tenant.controller.ts
│   │   │   └── entities/
│   │   │       └── tenant.entity.ts
│   │   │
│   │   ├── channels/                    # Conectores de canal
│   │   │   ├── channels.module.ts
│   │   │   ├── channel.interface.ts     # Interface base
│   │   │   ├── channel-registry.service.ts
│   │   │   │
│   │   │   ├── whatsapp/
│   │   │   │   ├── whatsapp.module.ts
│   │   │   │   ├── whatsapp.controller.ts  # Webhook endpoint
│   │   │   │   ├── whatsapp.service.ts     # Sender + normalizer
│   │   │   │   └── whatsapp.types.ts
│   │   │   │
│   │   │   ├── webchat/
│   │   │   │   ├── webchat.module.ts
│   │   │   │   ├── webchat.gateway.ts      # WebSocket
│   │   │   │   └── webchat.service.ts
│   │   │   │
│   │   │   └── dto/
│   │   │       ├── normalized-message.dto.ts
│   │   │       └── outbound-message.dto.ts
│   │   │
│   │   ├── conversation/                # Core conversacional
│   │   │   ├── conversation.module.ts
│   │   │   │
│   │   │   ├── session/
│   │   │   │   ├── session.service.ts
│   │   │   │   └── session.types.ts
│   │   │   │
│   │   │   ├── orchestrator/
│   │   │   │   ├── orchestrator.service.ts
│   │   │   │   ├── deterministic.orchestrator.ts
│   │   │   │   └── generative.orchestrator.ts
│   │   │   │
│   │   │   ├── entities/
│   │   │   │   ├── conversation.entity.ts
│   │   │   │   └── message.entity.ts
│   │   │   │
│   │   │   └── dto/
│   │   │       └── conversation.dto.ts
│   │   │
│   │   ├── llm/                         # LLM Hub
│   │   │   ├── llm.module.ts
│   │   │   ├── llm.interface.ts         # Interface base
│   │   │   ├── llm-router.service.ts    # Roteador de providers
│   │   │   │
│   │   │   ├── providers/
│   │   │   │   ├── openai.provider.ts
│   │   │   │   └── anthropic.provider.ts
│   │   │   │
│   │   │   ├── prompt/
│   │   │   │   ├── prompt-engine.service.ts
│   │   │   │   └── templates/
│   │   │   │       ├── system.template.ts
│   │   │   │       └── persona.template.ts
│   │   │   │
│   │   │   └── dto/
│   │   │       ├── completion-request.dto.ts
│   │   │       └── completion-response.dto.ts
│   │   │
│   │   ├── guardrails/                  # Segurança
│   │   │   ├── guardrails.module.ts
│   │   │   ├── pii-detector.service.ts
│   │   │   ├── policy-engine.service.ts
│   │   │   └── safety-filter.service.ts
│   │   │
│   │   ├── skills/                      # Skills Engine
│   │   │   ├── skills.module.ts
│   │   │   ├── skill-executor.service.ts
│   │   │   ├── skill-registry.service.ts
│   │   │   └── entities/
│   │   │       └── skill.entity.ts
│   │   │
│   │   ├── knowledge/                   # Knowledge Engine
│   │   │   ├── knowledge.module.ts
│   │   │   ├── vector-store.service.ts
│   │   │   ├── document-processor.service.ts
│   │   │   └── entities/
│   │   │       └── knowledge-chunk.entity.ts
│   │   │
│   │   └── observability/               # Logs e métricas
│   │       ├── observability.module.ts
│   │       ├── logger.service.ts
│   │       └── metrics.service.ts
│   │
│   ├── infrastructure/                  # Adaptadores externos
│   │   ├── database/
│   │   │   ├── prisma.module.ts
│   │   │   └── prisma.service.ts
│   │   ├── cache/
│   │   │   ├── redis.module.ts
│   │   │   └── redis.service.ts
│   │   └── queue/
│   │       ├── queue.module.ts
│   │       └── processors/
│   │           ├── inbound.processor.ts
│   │           └── outbound.processor.ts
│   │
│   └── health/                          # Health checks
│       ├── health.module.ts
│       └── health.controller.ts
│
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│
├── test/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── nest-cli.json
├── tsconfig.json
├── tsconfig.build.json
├── package.json
└── .env.example
```

---

## Configuração do Workspace (pnpm)

### pnpm-workspace.yaml

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

### package.json (root)

```json
{
  "name": "omniware-ai",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "test": "turbo run test",
    "lint": "turbo run lint",
    "format": "prettier --write \"**/*.{ts,tsx,md}\""
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "prettier": "^3.1.0",
    "turbo": "^1.11.0",
    "typescript": "^5.3.0"
  },
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=8.0.0"
  },
  "packageManager": "pnpm@8.12.0"
}
```

---

## Docker Compose (Desenvolvimento)

### infrastructure/docker/docker-compose.dev.yml

```yaml
version: '3.8'

services:
  postgres:
    image: pgvector/pgvector:pg16
    container_name: omniware-postgres
    environment:
      POSTGRES_USER: omniware
      POSTGRES_PASSWORD: omniware_dev
      POSTGRES_DB: omniware
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U omniware"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: omniware-redis
    command: redis-server --appendonly yes
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

  # Observabilidade local (opcional)
  grafana:
    image: grafana/grafana:latest
    container_name: omniware-grafana
    ports:
      - "3030:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    volumes:
      - grafana_data:/var/lib/grafana

  loki:
    image: grafana/loki:latest
    container_name: omniware-loki
    ports:
      - "3100:3100"
    command: -config.file=/etc/loki/local-config.yaml

volumes:
  postgres_data:
  redis_data:
  grafana_data:
```

---

## GitHub Actions (CI)

### .github/workflows/ci.yml

```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  lint-and-test:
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
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v2
        with:
          version: 8

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Lint
        run: pnpm lint

      - name: Type check
        run: pnpm turbo run typecheck

      - name: Run tests
        run: pnpm test
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/omniware_test
          REDIS_URL: redis://localhost:6379

      - name: Build
        run: pnpm build

  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Run Trivy vulnerability scanner
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
          severity: 'CRITICAL,HIGH'
```

---

## Comandos de Desenvolvimento

```bash
# Setup inicial
pnpm install
docker compose -f infrastructure/docker/docker-compose.dev.yml up -d
pnpm prisma migrate dev

# Desenvolvimento
pnpm dev                    # Inicia todos os apps em modo watch
pnpm dev --filter=api       # Apenas o backend

# Testes
pnpm test                   # Todos os testes
pnpm test:unit              # Apenas unitários
pnpm test:e2e               # Apenas E2E
pnpm test:cov               # Com cobertura

# Build
pnpm build                  # Build de produção

# Database
pnpm prisma studio          # UI do Prisma
pnpm prisma migrate dev     # Nova migration
pnpm prisma db seed         # Seed de dados

# Lint & Format
pnpm lint                   # ESLint
pnpm format                 # Prettier
```

---

## Dependências Principais (apps/api/package.json)

```json
{
  "dependencies": {
    // NestJS Core
    "@nestjs/common": "^10.3.0",
    "@nestjs/core": "^10.3.0",
    "@nestjs/platform-express": "^10.3.0",
    "@nestjs/swagger": "^7.2.0",
    "@nestjs/jwt": "^10.2.0",
    "@nestjs/passport": "^10.0.3",
    "@nestjs/config": "^3.1.0",
    "@nestjs/terminus": "^10.2.0",
    "@nestjs/bullmq": "^10.0.1",

    // Database & Cache
    "@prisma/client": "^5.8.0",
    "ioredis": "^5.3.2",
    "bullmq": "^5.1.0",

    // Auth
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "@casl/ability": "^6.5.0",

    // LLM Providers (Multi-Provider)
    "openai": "^4.24.0",
    "@anthropic-ai/sdk": "^0.12.0",
    "@google/generative-ai": "^0.21.0",
    "ai": "^3.0.0",  // Vercel AI SDK - abstração unificada

    // Validation & Utils
    "class-validator": "^0.14.0",
    "class-transformer": "^0.5.1",
    "zod": "^3.22.0",

    // Logging & Security
    "pino": "^8.17.0",
    "pino-http": "^9.0.0",
    "helmet": "^7.1.0",

    // Core
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.3.0",
    "@nestjs/testing": "^10.3.0",
    "@types/jest": "^29.5.11",
    "@types/node": "^20.10.0",
    "@types/passport-jwt": "^4.0.0",
    "jest": "^29.7.0",
    "prisma": "^5.8.0",
    "supertest": "^6.3.3",
    "ts-jest": "^29.1.1",
    "typescript": "^5.3.0"
  }
}
```

**Nota sobre LLM SDKs:**
- `openai`: SDK oficial da OpenAI
- `@anthropic-ai/sdk`: SDK oficial da Anthropic
- `@google/generative-ai`: SDK oficial do Google AI (Gemini)
- `ai` (Vercel AI SDK): Abstração que unifica todos os providers com interface consistente
