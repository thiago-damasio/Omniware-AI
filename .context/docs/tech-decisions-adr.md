# Omniware AI — Decisões Técnicas (ADR)

> Architecture Decision Records para o projeto Omniware AI
> Data: Janeiro 2026
> Versão: 1.0

---

## Sumário Executivo

Este documento consolida as decisões técnicas fundamentais para o desenvolvimento do Omniware AI, priorizando:

- **Stack profissional** com tecnologias maduras e battle-tested
- **Foco B2B** com recursos enterprise (multi-tenant, RBAC, auditoria)
- **Segurança** como princípio arquitetural (não como feature)
- **Recursos consolidados** com ampla documentação e comunidade

---

## 1. Stack Principal

### ADR-001: Linguagem e Runtime

| Aspecto | Decisão |
|---------|---------|
| **Linguagem** | TypeScript 5.x |
| **Runtime** | Node.js 20 LTS |
| **Package Manager** | pnpm |

**Justificativa:**
- TypeScript oferece type safety crítico para sistemas B2B (reduz bugs em produção)
- Node.js 20 LTS tem suporte até abril/2026, performance otimizada
- Ecossistema maduro para integrações (WhatsApp, LLMs, bancos de dados)
- Facilidade de contratação (pool de desenvolvedores amplo)
- pnpm: mais rápido, disk-efficient, suporte a workspaces para monorepo

**Alternativas consideradas:**
- Python: Excelente para ML, mas menos performante para APIs de alta concorrência
- Go: Performance superior, mas ecossistema menor para integrações de mensageria
- Java/Kotlin: Robusto, mas overhead de desenvolvimento maior para MVP

---

### ADR-002: Framework Backend

| Aspecto | Decisão |
|---------|---------|
| **Framework** | NestJS 10.x |
| **Padrão** | Modular + Domain-Driven Design (DDD) leve |

**Justificativa:**
- Framework enterprise-grade mais popular para Node.js
- Injeção de dependência nativa (testabilidade)
- Módulos isolados (facilita multi-tenant e evolução)
- Suporte nativo a: WebSockets, Microservices, GraphQL, OpenAPI
- Decorators para validação, guards, interceptors (segurança declarativa)
- Documentação extensa e comunidade ativa

**Estrutura de módulos recomendada:**
```
src/
├── modules/
│   ├── channels/          # Conectores (WhatsApp, WebChat, etc.)
│   ├── conversation/      # Session Manager, Orchestrator
│   ├── llm/               # LLM Hub, Prompt Engine
│   ├── skills/            # Skills Engine
│   ├── knowledge/         # Vector Store, RAG
│   ├── guardrails/        # PII, Policies, Safety
│   ├── observability/     # Logs, Metrics, Traces
│   ├── auth/              # Autenticação, RBAC
│   └── tenant/            # Multi-tenant core
├── common/                # Shared utilities, decorators
├── config/                # Configuration management
└── infrastructure/        # Database, Cache, Queue adapters
```

---

### ADR-003: Validação e Serialização

| Aspecto | Decisão |
|---------|---------|
| **Validação** | class-validator + class-transformer |
| **Schema** | Zod (para runtime validation adicional) |
| **API Docs** | OpenAPI 3.0 via @nestjs/swagger |

**Justificativa:**
- class-validator integra nativamente com NestJS
- Zod para validações complexas e type inference
- OpenAPI automático a partir dos DTOs (documentação sempre atualizada)

---

## 2. Persistência de Dados

### ADR-004: Banco de Dados Principal

| Aspecto | Decisão |
|---------|---------|
| **SGBD** | PostgreSQL 16 |
| **ORM** | Prisma 5.x |
| **Migrations** | Prisma Migrate |

**Justificativa:**
- PostgreSQL: Banco relacional mais robusto, ACID compliant
- Suporte nativo a JSON/JSONB (flexibilidade para metadados)
- Row-Level Security (RLS) para isolamento multi-tenant
- Extensão pgvector para embeddings (elimina dependência externa)
- Prisma: Type-safe, migrations declarativas, excelente DX

**Estrutura multi-tenant:**
```sql
-- Isolamento por tenant_id em todas as tabelas
CREATE POLICY tenant_isolation ON conversations
  USING (tenant_id = current_setting('app.tenant_id')::uuid);
```

---

### ADR-005: Cache e Sessões

| Aspecto | Decisão |
|---------|---------|
| **Cache/Session Store** | Redis 7.x (Cluster mode para produção) |
| **Client** | ioredis |

**Justificativa:**
- Redis: Padrão de mercado para sessões e cache
- Latência sub-milissegundo (crítico para conversação)
- Estruturas de dados ricas (Hashes para sessões, Streams para eventos)
- Suporte a TTL nativo (expiração automática de sessões)
- Cluster mode para alta disponibilidade

**Uso planejado:**
- `session:{channelId}:{senderId}` → Hash com dados da sessão
- `conversation:{id}:messages` → List com últimas N mensagens
- `rate_limit:{tenant}:{endpoint}` → Counter para rate limiting
- `cache:llm:{hash}` → Cache de respostas LLM (quando aplicável)

---

### ADR-006: Vector Store

| Aspecto | Decisão |
|---------|---------|
| **Vector Store** | pgvector (extensão PostgreSQL) |
| **Alternativa para escala** | Qdrant (self-hosted) |

**Justificativa:**
- pgvector: Mantém dados no mesmo banco (simplicidade operacional)
- Suporte a índices HNSW e IVFFlat
- Sufficient para até ~1M vetores por tenant
- Qdrant como fallback se escala exigir (melhor performance para bilhões de vetores)

**Schema exemplo:**
```sql
CREATE TABLE knowledge_chunks (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536),  -- OpenAI ada-002 dimension
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ON knowledge_chunks
  USING hnsw (embedding vector_cosine_ops);
```

---

### ADR-007: Fila de Mensagens

| Aspecto | Decisão |
|---------|---------|
| **Queue** | BullMQ (Redis-based) |
| **Alternativa para escala** | Apache Kafka |

**Justificativa:**
- BullMQ: Baseado em Redis (já na stack), simples, robusto
- Suporte a jobs atrasados, retentativas, prioridades
- Dashboard integrado (Bull Board)
- Suficiente para milhares de mensagens/segundo
- Kafka apenas se necessitar de event sourcing completo ou escala massiva

**Filas planejadas:**
- `channel:inbound` → Mensagens recebidas dos canais
- `channel:outbound` → Mensagens a enviar
- `llm:completion` → Requisições ao LLM
- `skill:execution` → Execução de skills/tools
- `webhook:delivery` → Webhooks para integrações

---

## 3. Providers Externos

### ADR-008: Provider WhatsApp

| Aspecto | Decisão |
|---------|---------|
| **Primário** | Meta Cloud API (WhatsApp Business Platform) |
| **Alternativa Enterprise** | Twilio ou 360dialog |

**Justificativa:**
- Meta Cloud API: Oficial, sem intermediários, custo por conversa
- Suporte completo: texto, imagem, áudio, documento, template messages
- Webhooks confiáveis com verificação de assinatura
- Para clientes enterprise que já têm conta Twilio: suportar como alternativa

**Abstração necessária:**
```typescript
interface ChannelProvider {
  sendMessage(to: string, message: OutboundMessage): Promise<MessageResult>;
  verifyWebhook(payload: unknown, signature: string): boolean;
  normalizeInbound(payload: unknown): NormalizedMessage;
}
```

---

### ADR-009: Providers LLM (Multi-Provider Strategy)

| Aspecto | Decisão |
|---------|---------|
| **Tier 1 - Primários** | OpenAI (GPT-4o), Anthropic (Claude 3.5 Sonnet), Google (Gemini 2.0 Flash) |
| **Tier 2 - Enterprise** | Azure OpenAI, Google Vertex AI, AWS Bedrock |
| **Tier 3 - Self-hosted** | Ollama (Llama 3, Mistral) para casos específicos |
| **Abstração** | Vercel AI SDK (recomendado) ou LangChain.js |

**Justificativa:**
- **OpenAI GPT-4o**: Melhor custo-benefício geral, function calling robusto, baixa latência
- **Anthropic Claude 3.5 Sonnet**: Excelente para tarefas de raciocínio, contexto longo (200K tokens)
- **Google Gemini 2.0 Flash**: Alta velocidade, multimodal nativo, custo competitivo
- Estratégia multi-provider reduz risco de vendor lock-in e permite otimização por caso de uso
- Enterprise tiers para clientes que exigem dados em região específica ou compliance

**Matriz de Seleção por Caso de Uso:**

| Caso de Uso | Provider Recomendado | Motivo |
|-------------|---------------------|--------|
| Chat geral | GPT-4o | Equilíbrio custo/qualidade |
| Raciocínio complexo | Claude 3.5 Sonnet | Melhor em análise |
| Alta velocidade | Gemini 2.0 Flash | Menor latência |
| Multimodal (imagem/áudio) | Gemini 2.0 Flash | Nativo multimodal |
| Contexto muito longo | Claude 3.5 Sonnet | 200K tokens |
| Compliance enterprise | Azure OpenAI / Vertex | Dados em região |
| Custo mínimo | Gemini 1.5 Flash | Mais barato |

**Configuração por tenant:**
```typescript
type LLMProvider =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'azure-openai'
  | 'vertex-ai'
  | 'bedrock'
  | 'ollama';

interface LLMConfig {
  provider: LLMProvider;
  model: string;
  temperature: number;
  maxTokens: number;
  fallbackChain?: LLMConfig[];  // Cadeia de fallback ordenada
  routing?: {
    multimodal?: LLMProvider;   // Provider para requests com mídia
    highSpeed?: LLMProvider;    // Provider para baixa latência
    reasoning?: LLMProvider;    // Provider para tarefas complexas
  };
}

// Exemplo de configuração
const tenantConfig: LLMConfig = {
  provider: 'openai',
  model: 'gpt-4o',
  temperature: 0.7,
  maxTokens: 4096,
  fallbackChain: [
    { provider: 'anthropic', model: 'claude-3-5-sonnet-20241022', ... },
    { provider: 'google', model: 'gemini-2.0-flash', ... }
  ],
  routing: {
    multimodal: 'google',      // Gemini para imagens/áudio
    highSpeed: 'google',       // Gemini Flash para respostas rápidas
    reasoning: 'anthropic'     // Claude para análises complexas
  }
};
```

**Custos estimados (Jan/2026):**

| Provider | Modelo | Input | Output | Contexto |
|----------|--------|-------|--------|----------|
| OpenAI | GPT-4o | $2.50/1M | $10.00/1M | 128K |
| OpenAI | GPT-4o-mini | $0.15/1M | $0.60/1M | 128K |
| Anthropic | Claude 3.5 Sonnet | $3.00/1M | $15.00/1M | 200K |
| Anthropic | Claude 3.5 Haiku | $0.25/1M | $1.25/1M | 200K |
| Google | Gemini 2.0 Flash | $0.10/1M | $0.40/1M | 1M |
| Google | Gemini 1.5 Pro | $1.25/1M | $5.00/1M | 2M |

**Abstração de Provider:**
```typescript
// Interface unificada para todos os providers
interface LLMProvider {
  chat(messages: Message[], options: ChatOptions): Promise<ChatResponse>;
  chatStream(messages: Message[], options: ChatOptions): AsyncIterable<ChatChunk>;
  embed(texts: string[]): Promise<number[][]>;

  // Capabilities
  supportsTools(): boolean;
  supportsVision(): boolean;
  supportsAudio(): boolean;
  getMaxContextTokens(): number;
}
```

**Variáveis de ambiente:**
```bash
# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_ORG_ID=org-...

# Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Google AI (Gemini)
GOOGLE_AI_API_KEY=AI...
# ou para Vertex AI
GOOGLE_CLOUD_PROJECT=project-id
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json

# Azure OpenAI (opcional)
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_ENDPOINT=https://xxx.openai.azure.com/
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4o
```

---

### ADR-010: Embeddings (Multi-Provider)

| Aspecto | Decisão |
|---------|---------|
| **Primário** | OpenAI text-embedding-3-small (1536 dim) |
| **Alternativa Performance** | OpenAI text-embedding-3-large (3072 dim) |
| **Alternativa Google** | Gemini text-embedding-004 (768 dim) |

**Comparativo:**

| Provider | Modelo | Dimensão | Custo/1M tokens | Qualidade |
|----------|--------|----------|-----------------|-----------|
| OpenAI | text-embedding-3-small | 1536 | $0.02 | Excelente |
| OpenAI | text-embedding-3-large | 3072 | $0.13 | Superior |
| Google | text-embedding-004 | 768 | $0.025 | Muito boa |
| Voyage AI | voyage-3 | 1024 | $0.06 | Estado da arte |

**Justificativa:**
- OpenAI text-embedding-3-small como padrão: melhor custo-benefício
- Google como alternativa para quem já usa Vertex AI
- Dimensão configurável por tenant no pgvector

**Configuração:**
```typescript
interface EmbeddingConfig {
  provider: 'openai' | 'google' | 'voyage' | 'cohere';
  model: string;
  dimensions: number;
}
```

---

### ADR-011: Speech (ASR/TTS) - Multi-Provider

| Aspecto | Decisão |
|---------|---------|
| **ASR Primário** | OpenAI Whisper API |
| **ASR Alternativa** | Google Cloud Speech-to-Text |
| **TTS Primário** | OpenAI TTS |
| **TTS Alternativa** | Google Cloud Text-to-Speech / ElevenLabs |

**Comparativo ASR:**

| Provider | Modelo | Latência | Qualidade PT-BR | Custo |
|----------|--------|----------|-----------------|-------|
| OpenAI | Whisper | Médio | Excelente | $0.006/min |
| Google | Speech-to-Text | Baixo | Excelente | $0.016/min |
| AssemblyAI | Universal | Médio | Muito boa | $0.012/min |

**Comparativo TTS:**

| Provider | Modelo | Latência | Naturalidade | Custo |
|----------|--------|----------|--------------|-------|
| OpenAI | TTS | Médio | Boa | $15/1M chars |
| Google | Cloud TTS (WaveNet) | Baixo | Muito boa | $16/1M chars |
| ElevenLabs | Multilingual v2 | Médio | Excelente | $24/1M chars |

**Justificativa:**
- Whisper: Estado da arte em transcrição, excelente em português
- Google como alternativa enterprise (já integrado em muitas empresas)
- ElevenLabs para casos que exigem vozes ultra-realistas ou clonagem

**Configuração:**
```typescript
interface SpeechConfig {
  asr: {
    provider: 'openai' | 'google' | 'assemblyai';
    model?: string;
    language?: string;  // 'pt-BR' default
  };
  tts: {
    provider: 'openai' | 'google' | 'elevenlabs';
    voice: string;
    speed?: number;
  };
}
```

---

## 4. Infraestrutura

### ADR-012: Cloud Provider

| Aspecto | Decisão |
|---------|---------|
| **Cloud** | AWS (Amazon Web Services) |
| **Região primária** | sa-east-1 (São Paulo) |
| **DR Region** | us-east-1 |

**Justificativa:**
- AWS: Maior market share enterprise, mais serviços, compliance robusto
- sa-east-1: Latência mínima para Brasil (mercado primário)
- Serviços gerenciados reduzem overhead operacional

**Serviços AWS planejados:**
| Serviço | Uso |
|---------|-----|
| EKS | Kubernetes gerenciado |
| RDS PostgreSQL | Banco de dados |
| ElastiCache | Redis gerenciado |
| S3 | Storage de arquivos/mídia |
| CloudFront | CDN |
| Route53 | DNS |
| ACM | Certificados SSL |
| Secrets Manager | Credenciais |
| CloudWatch | Logs e métricas básicas |
| WAF | Firewall de aplicação |

---

### ADR-013: Containerização e Orquestração

| Aspecto | Decisão |
|---------|---------|
| **Container** | Docker |
| **Orquestração** | Kubernetes (EKS) |
| **Registry** | Amazon ECR |

**Justificativa:**
- Docker: Padrão de mercado, reproducibilidade
- Kubernetes: Escalabilidade, self-healing, rolling updates
- EKS: Kubernetes gerenciado, integração nativa AWS

**Estrutura de deployment:**
```yaml
# Namespaces por ambiente
namespaces:
  - omniware-dev
  - omniware-staging
  - omniware-prod

# Workloads principais
deployments:
  - api-gateway        # NestJS API principal
  - channel-workers    # Processadores de canal
  - llm-workers        # Workers de LLM
  - skill-workers      # Workers de skills
```

---

### ADR-014: CI/CD

| Aspecto | Decisão |
|---------|---------|
| **CI/CD** | GitHub Actions |
| **IaC** | Terraform |
| **GitOps** | ArgoCD |

**Justificativa:**
- GitHub Actions: Integrado ao repositório, YAML simples, marketplace rico
- Terraform: IaC mais popular, state management robusto
- ArgoCD: GitOps para Kubernetes, auditoria de deploys

**Pipeline:**
```
PR → Lint → Test → Build → Security Scan →
  → [merge to main] → Build Image → Push ECR →
  → ArgoCD Sync → Deploy Staging →
  → [approval] → Deploy Prod
```

---

## 5. Observabilidade

### ADR-015: Stack de Observabilidade

| Aspecto | Decisão |
|---------|---------|
| **Logs** | Pino (estruturado) → Loki → Grafana |
| **Métricas** | Prometheus → Grafana |
| **Traces** | OpenTelemetry → Jaeger ou Tempo |
| **APM** | Grafana Cloud ou Datadog (opcional) |

**Justificativa:**
- Pino: Logger mais rápido para Node.js, JSON nativo
- Stack Grafana: Open source, unificado, custo controlado
- OpenTelemetry: Padrão de mercado para instrumentação
- Datadog como opção enterprise (custo maior, menos operação)

**Estrutura de log:**
```typescript
{
  "timestamp": "2026-01-17T10:30:00Z",
  "level": "info",
  "service": "conversation-orchestrator",
  "traceId": "abc123",
  "spanId": "def456",
  "tenantId": "tenant-uuid",
  "conversationId": "conv-uuid",
  "channel": "whatsapp",
  "event": "llm_response_received",
  "latencyMs": 450,
  "tokenUsage": { "input": 150, "output": 80 }
}
```

---

### ADR-016: Alertas e Incidentes

| Aspecto | Decisão |
|---------|---------|
| **Alerting** | Grafana Alerting |
| **Incident Management** | PagerDuty ou Opsgenie |
| **Status Page** | Statuspage.io ou Instatus |

**Alertas críticos planejados:**
- Latência P95 > 2s
- Taxa de erro > 1%
- LLM provider indisponível
- Fila com backlog > 1000 mensagens
- Certificado SSL expirando em < 14 dias

---

## 6. Segurança

### ADR-017: Autenticação

| Aspecto | Decisão |
|---------|---------|
| **API Auth** | JWT (RS256) + Refresh Tokens |
| **SSO Enterprise** | SAML 2.0 + OIDC |
| **Provider** | Auth0 ou Keycloak (self-hosted) |

**Justificativa:**
- JWT RS256: Assimétrico, permite validação sem compartilhar secret
- Refresh tokens: Sessões longas sem comprometer segurança
- Auth0: Gerenciado, fácil integração, custo por MAU
- Keycloak: Self-hosted para clientes que exigem on-premise

**Estrutura do token:**
```typescript
interface JWTPayload {
  sub: string;          // User ID
  tenantId: string;     // Tenant ID
  roles: string[];      // ['admin', 'operator', 'viewer']
  permissions: string[]; // ['conversations:read', 'skills:manage']
  iat: number;
  exp: number;
}
```

---

### ADR-018: Autorização (RBAC)

| Aspecto | Decisão |
|---------|---------|
| **Modelo** | RBAC com hierarquia |
| **Implementação** | CASL.js |

**Roles padrão:**
| Role | Descrição |
|------|-----------|
| `owner` | Dono do tenant, acesso total |
| `admin` | Administrador, gerencia usuários e configs |
| `operator` | Operador de cockpit, takeover de conversas |
| `viewer` | Visualização apenas, dashboards |
| `developer` | Acesso a skills, flows, APIs |

---

### ADR-019: Criptografia

| Aspecto | Decisão |
|---------|---------|
| **Em trânsito** | TLS 1.3 obrigatório |
| **Em repouso** | AES-256 (AWS KMS) |
| **Secrets** | AWS Secrets Manager |
| **PII** | Criptografia em nível de campo |

**Campos sensíveis criptografados:**
- Números de telefone
- Conteúdo de mensagens (opcional por tenant)
- Dados de pagamento
- Tokens de integração

---

### ADR-020: Sanitização e PII

| Aspecto | Decisão |
|---------|---------|
| **PII Detection** | Regex + Microsoft Presidio |
| **Sanitização** | Mascaramento automático em logs |

**Padrões detectados:**
- CPF: `***.***.***-**`
- Cartão de crédito: `****-****-****-1234`
- Email: `u***@***.com`
- Telefone: `(**) *****-1234`

---

### ADR-021: Rate Limiting

| Aspecto | Decisão |
|---------|---------|
| **Implementação** | Redis + Token Bucket |
| **Níveis** | Global, por Tenant, por Endpoint |

**Limites padrão:**
| Nível | Limite |
|-------|--------|
| Global | 10.000 req/min |
| Por Tenant (Free) | 100 req/min |
| Por Tenant (Pro) | 1.000 req/min |
| Por Tenant (Enterprise) | Custom |
| Por IP (não autenticado) | 20 req/min |

---

## 7. Testes

### ADR-022: Estratégia de Testes

| Tipo | Framework | Cobertura Mínima |
|------|-----------|------------------|
| **Unitários** | Jest | 80% |
| **Integração** | Jest + Supertest | Fluxos críticos |
| **E2E** | Playwright | Happy paths |
| **Contrato** | Pact | APIs públicas |
| **Carga** | k6 | Antes de releases |

**Estrutura:**
```
tests/
├── unit/           # Testes unitários isolados
├── integration/    # Testes com banco/redis reais (testcontainers)
├── e2e/            # Testes end-to-end
├── contracts/      # Testes de contrato Pact
└── load/           # Scripts k6
```

---

## 8. Schemas de Dados (Core)

### ADR-023: Entidades Principais

```prisma
// schema.prisma

model Tenant {
  id            String   @id @default(uuid())
  name          String
  slug          String   @unique
  plan          Plan     @default(FREE)
  settings      Json     @default("{}")
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  users         User[]
  conversations Conversation[]
  skills        Skill[]
  flows         Flow[]
}

model User {
  id            String   @id @default(uuid())
  tenantId      String
  tenant        Tenant   @relation(fields: [tenantId], references: [id])
  email         String
  name          String
  role          Role     @default(VIEWER)
  createdAt     DateTime @default(now())

  @@unique([tenantId, email])
}

model Conversation {
  id            String   @id @default(uuid())
  tenantId      String
  tenant        Tenant   @relation(fields: [tenantId], references: [id])
  channelId     String   // whatsapp, webchat, etc.
  externalId    String   // ID do contato no canal
  status        ConversationStatus @default(ACTIVE)
  language      String?
  metadata      Json     @default("{}")
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  messages      Message[]

  @@unique([tenantId, channelId, externalId])
  @@index([tenantId, status])
}

model Message {
  id              String   @id @default(uuid())
  conversationId  String
  conversation    Conversation @relation(fields: [conversationId], references: [id])
  direction       Direction // INBOUND | OUTBOUND
  contentType     ContentType // TEXT | AUDIO | IMAGE | DOCUMENT
  content         String
  rawPayload      Json?
  llmTokensIn     Int?
  llmTokensOut    Int?
  latencyMs       Int?
  createdAt       DateTime @default(now())

  @@index([conversationId, createdAt])
}

enum Plan {
  FREE
  PRO
  ENTERPRISE
}

enum Role {
  OWNER
  ADMIN
  OPERATOR
  VIEWER
  DEVELOPER
}

enum ConversationStatus {
  ACTIVE
  WAITING_HUMAN
  HUMAN_TAKEOVER
  CLOSED
}

enum Direction {
  INBOUND
  OUTBOUND
}

enum ContentType {
  TEXT
  AUDIO
  IMAGE
  DOCUMENT
  LOCATION
  TEMPLATE
}
```

---

## 9. Variáveis de Ambiente

### ADR-024: Configuração

```bash
# .env.example

# ===================
# Application
# ===================
NODE_ENV=development
PORT=3000
API_PREFIX=/api/v1

# ===================
# Database
# ===================
DATABASE_URL=postgresql://user:pass@localhost:5432/omniware?schema=public

# ===================
# Redis
# ===================
REDIS_URL=redis://localhost:6379

# ===================
# Authentication
# ===================
JWT_PUBLIC_KEY_PATH=./keys/public.pem
JWT_PRIVATE_KEY_PATH=./keys/private.pem
JWT_ACCESS_TOKEN_TTL=15m
JWT_REFRESH_TOKEN_TTL=7d

# ===================
# WhatsApp (Meta Cloud API)
# ===================
WHATSAPP_API_VERSION=v18.0
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_BUSINESS_ACCOUNT_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=

# ===================
# LLM Providers
# ===================
OPENAI_API_KEY=
OPENAI_ORG_ID=
ANTHROPIC_API_KEY=
GOOGLE_AI_API_KEY=
# Para Vertex AI (alternativa enterprise)
# GOOGLE_CLOUD_PROJECT=
# GOOGLE_APPLICATION_CREDENTIALS=

# ===================
# Observability
# ===================
LOG_LEVEL=info
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318

# ===================
# Security
# ===================
ENCRYPTION_KEY=  # 32 bytes, base64 encoded
CORS_ORIGINS=http://localhost:3001

# ===================
# Feature Flags
# ===================
FEATURE_VOICE_ENABLED=false
FEATURE_MULTICHANNEL_ENABLED=false
```

---

## 10. Resumo das Decisões

| Categoria | Tecnologia | Versão/Observação |
|-----------|------------|-------------------|
| Linguagem | TypeScript | 5.x |
| Runtime | Node.js | 20 LTS |
| Framework | NestJS | 10.x |
| ORM | Prisma | 5.x |
| Banco Principal | PostgreSQL | 16 |
| Cache/Session | Redis | 7.x (Cluster) |
| Vector Store | pgvector | 0.5+ |
| Filas | BullMQ | 5.x |
| WhatsApp | Meta Cloud API | v18.0 |
| **LLM Tier 1** | OpenAI GPT-4o | Chat geral, function calling |
| **LLM Tier 1** | Anthropic Claude 3.5 | Raciocínio, contexto longo |
| **LLM Tier 1** | Google Gemini 2.0 Flash | Alta velocidade, multimodal |
| LLM Tier 2 | Azure OpenAI / Vertex AI | Enterprise compliance |
| Embeddings | OpenAI / Google | text-embedding-3-small |
| ASR | OpenAI Whisper / Google STT | Multi-provider |
| TTS | OpenAI TTS / Google TTS | Multi-provider |
| Cloud | AWS | sa-east-1 (São Paulo) |
| Container | Docker | 24+ |
| Orquestração | Kubernetes (EKS) | 1.28+ |
| CI/CD | GitHub Actions | - |
| IaC | Terraform | 1.6+ |
| Logs | Pino + Loki | - |
| Métricas | Prometheus + Grafana | - |
| Auth | JWT + Auth0/Keycloak | SAML/OIDC |
| Testes | Jest + Playwright + k6 | Unit, E2E, Load |

---

## 11. Próximos Passos

1. **Criar repositório** com estrutura base NestJS
2. **Configurar ambiente** de desenvolvimento (Docker Compose)
3. **Implementar módulo auth** (JWT + RBAC básico)
4. **Implementar conector WhatsApp** (webhook + sender)
5. **Implementar Session Manager** básico
6. **Implementar LLM Client** com abstração
7. **Criar pipeline CI/CD** básico

---

## Histórico de Revisões

| Versão | Data | Autor | Mudanças |
|--------|------|-------|----------|
| 1.0 | 2026-01-17 | Claude AI | Versão inicial |
| 1.1 | 2026-01-17 | Claude AI | Adicionado Google Gemini como LLM Tier 1, estratégia multi-provider expandida |
