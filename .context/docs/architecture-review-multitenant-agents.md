# Revisão Arquitetural: Plataforma Multitenant de Agentes de IA

**Data**: Fevereiro 2026
**Escopo**: Validação dos 4 pilares arquiteturais + Blind Spots identificados
**Stack Analisado**: NestJS + Prisma + PostgreSQL/pgvector + Redis + BullMQ

---

## Resumo Executivo

A arquitetura do Omniware AI tem uma base sólida (NestJS modular, Prisma com pgvector, BullMQ para filas), mas apresenta **lacunas críticas** nos 4 pilares analisados. Este documento detalha cada gap com recomendações concretas e código de referência.

### Status por Pilar

| Pilar | Status Atual | Risco | Prioridade |
|-------|-------------|-------|------------|
| Isolamento Multitenant | Parcial - apenas `tenantId` em tabelas | **CRÍTICO** | P0 |
| Abstração de Tarefas (Upload→Learn) | Não implementado | **ALTO** | P1 |
| Escalabilidade de Mensageria | Estrutura base existe (BullMQ) | **MÉDIO** | P1 |
| Handoff Humano Inteligente | Apenas status enum existe | **ALTO** | P2 |

---

## Pilar 1: Isolamento Multitenant

### Estado Atual

O schema Prisma tem `tenantId` em todas as entidades principais (`Conversation`, `Skill`, `KnowledgeChunk`, `AuditLog`), e a documentação menciona RLS. Porém:

**Blind Spots Identificados:**

#### 1.1 RLS NÃO está implementado — apenas documentado

O `PrismaService` (`omniware-ai-core/apps/api/src/infrastructure/database/prisma.service.ts`) conecta via `PrismaClient` puro sem nenhum middleware de tenant. As policies RLS mencionadas em `architecture.md` e `security.md` são **aspiracionais**, não reais.

**Risco**: Uma query como `prisma.knowledgeChunk.findMany()` sem filtro de tenant retorna dados de TODOS os clientes.

#### 1.2 Vector Search sem filtro de tenant

O modelo `KnowledgeChunk` tem `tenantId`, mas não existe nenhum serviço de Knowledge Engine implementado. Quando for implementado, a busca vetorial precisa de filtro tenant **antes** da similaridade coseno, não depois.

#### 1.3 Redis sem namespace por tenant

O `RedisService` usa chaves como `session:{conversationId}` sem prefixo de tenant. Uma colisão de IDs (improvável com UUIDs, mas possível em cenários de migração) é um vetor de vazamento.

#### 1.4 SessionService usa `defaultTenantId` hardcoded

Em `session.service.ts:32`, quando `tenantId` não é fornecido, usa um default. O `OrchestratorService` (`orchestrator.service.ts:41`) chama `findOrCreateConversation` sem passar `tenantId` — todas as conversas caem no mesmo tenant.

### Recomendação: Implementação em 3 Camadas

```
┌─────────────────────────────────────────────────────┐
│  Camada 1: Middleware de Contexto (Request-Scoped)  │
│  Extrai tenantId do JWT e injeta no request context │
├─────────────────────────────────────────────────────┤
│  Camada 2: Prisma Middleware (Application-Level)    │
│  Injeta WHERE tenant_id automaticamente em queries  │
├─────────────────────────────────────────────────────┤
│  Camada 3: RLS no PostgreSQL (Database-Level)       │
│  Defense-in-depth: bloqueia mesmo se app falhar     │
└─────────────────────────────────────────────────────┘
```

**Camada 1 — TenantContext Guard (NestJS):**

```typescript
// src/common/guards/tenant.guard.ts
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const tenantId = request.user?.tenantId; // do JWT

    if (!tenantId) throw new ForbiddenException('Tenant not identified');

    // Injeta no request para uso downstream
    request.tenantId = tenantId;
    return true;
  }
}
```

**Camada 2 — Prisma Middleware com tenant automático:**

```typescript
// src/infrastructure/database/prisma-tenant.middleware.ts
export function tenantMiddleware(tenantId: string): Prisma.Middleware {
  return async (params, next) => {
    const TENANT_MODELS = [
      'Conversation', 'Message', 'Skill', 'KnowledgeChunk', 'AuditLog'
    ];

    if (TENANT_MODELS.includes(params.model ?? '')) {
      // Inject tenantId in WHERE for reads
      if (['findMany', 'findFirst', 'findUnique', 'count', 'aggregate'].includes(params.action)) {
        params.args.where = { ...params.args.where, tenantId };
      }
      // Inject tenantId in data for writes
      if (['create', 'createMany'].includes(params.action)) {
        if (params.args.data) {
          if (Array.isArray(params.args.data)) {
            params.args.data = params.args.data.map(d => ({ ...d, tenantId }));
          } else {
            params.args.data.tenantId = tenantId;
          }
        }
      }
    }
    return next(params);
  };
}
```

**Camada 3 — RLS real no PostgreSQL (migration SQL):**

```sql
-- Migration: enable_rls_tenant_isolation.sql

-- Habilitar RLS em todas as tabelas com tenant_id
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE skill_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Role para a aplicação (não superuser)
CREATE ROLE omniware_app LOGIN PASSWORD 'xxx';

-- Policy: cada request só vê dados do seu tenant
CREATE POLICY tenant_isolation_conversations ON conversations
  FOR ALL TO omniware_app
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);

CREATE POLICY tenant_isolation_knowledge ON knowledge_chunks
  FOR ALL TO omniware_app
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);

-- Importante: Messages não tem tenant_id direto, precisa de join
-- Opção A: Adicionar tenant_id na tabela messages (desnormalização)
-- Opção B: Policy via subquery (mais lento)
-- RECOMENDAÇÃO: Opção A - adicionar tenant_id em messages
```

**Blind Spot Crítico em `messages`**: A tabela `messages` NÃO tem `tenant_id`. O isolamento depende de o `conversationId` pertencer ao tenant correto. Isso é um **vetor de ataque**: se alguém adivinha um `conversationId` de outro tenant, acessa as mensagens. **Recomendação**: adicionar `tenant_id` na tabela `messages`.

#### 1.5 Isolamento Vetorial (Knowledge Engine)

Para a busca vetorial com pgvector, o filtro de tenant precisa ser **pré-filtro**, não pós-filtro:

```sql
-- CORRETO: Pre-filter por tenant, depois similarity
SELECT id, content, 1 - (embedding <=> $1::vector) AS similarity
FROM knowledge_chunks
WHERE tenant_id = $2  -- Pre-filter!
ORDER BY embedding <=> $1::vector
LIMIT 10;

-- ERRADO: Buscar top-K global e depois filtrar por tenant
-- Isso vaza informação sobre a existência de vetores de outros tenants
```

Para escala, considerar **índice HNSW particionado por tenant**:

```sql
-- Partial index por tenant (para tenants grandes)
CREATE INDEX knowledge_chunks_embedding_tenant_idx
  ON knowledge_chunks
  USING hnsw (embedding vector_cosine_ops)
  WHERE tenant_id = 'specific-tenant-uuid';
```

---

## Pilar 2: Abstração de Tarefas (Upload → "Agente Aprende")

### Estado Atual

O modelo `KnowledgeChunk` existe no schema Prisma, mas **nenhum serviço de processamento de documentos está implementado**. Não há:
- Módulo `knowledge/` no código fonte
- Pipeline de upload
- Serviço de chunking
- Serviço de embedding

### Blind Spots Identificados:

#### 2.1 Ausência completa do pipeline de ingestão

Para um usuário leigo "apenas fazer upload", o sistema precisa de:

```
Upload → Validação → Extração → Chunking → Embedding → Indexação → Feedback
```

Cada etapa tem complexidade oculta que precisa ser abstraída.

#### 2.2 Falta de feedback assíncrono para o usuário

O chunking + embedding de um PDF de 50 páginas leva 30-90 segundos. O usuário leigo precisa ver progresso.

### Recomendação: Pipeline de Ingestão Completo

```
┌──────────────────────────────────────────────────────┐
│  Frontend (Widget/Dashboard)                          │
│  [Drag & Drop] → Upload com barra de progresso       │
└─────────────────────┬────────────────────────────────┘
                      │ POST /knowledge/upload
                      ▼
┌──────────────────────────────────────────────────────┐
│  KnowledgeController                                  │
│  • Valida tipo de arquivo (PDF, MD, XLSX, CSV, TXT)  │
│  • Limite de tamanho por plano (FREE: 5MB, PRO: 50MB)│
│  • Salva no S3: s3://bucket/{tenantId}/docs/{uuid}   │
│  • Cria job na fila: knowledge:ingest                 │
│  • Retorna: { jobId, status: "processing" }          │
└─────────────────────┬────────────────────────────────┘
                      │ BullMQ Job
                      ▼
┌──────────────────────────────────────────────────────┐
│  DocumentProcessorService (Worker)                    │
│                                                       │
│  1. EXTRAÇÃO (por tipo):                             │
│     PDF  → pdf-parse / pdfjs-dist                    │
│     XLSX → xlsx / exceljs                            │
│     MD   → leitura direta                            │
│     CSV  → csv-parser → tabela → texto descritivo    │
│                                                       │
│  2. CHUNKING INTELIGENTE:                            │
│     • Semantic chunking (preferir LangChain splitter)│
│     • Chunk size: 512 tokens (overlap: 50 tokens)    │
│     • Preservar metadata: {page, section, title}     │
│     • Para tabelas: chunk por bloco de linhas        │
│                                                       │
│  3. EMBEDDING:                                       │
│     • Batch de chunks (max 100 por request)          │
│     • text-embedding-3-small (1536 dim, $0.02/1M)    │
│     • Retry com exponential backoff                  │
│                                                       │
│  4. INDEXAÇÃO:                                       │
│     • INSERT em knowledge_chunks com tenant_id       │
│     • HNSW index update (automático via pgvector)    │
│                                                       │
│  5. NOTIFICAÇÃO:                                     │
│     • WebSocket: { jobId, status: "ready", chunks: N}│
│     • Ou polling: GET /knowledge/jobs/{jobId}        │
└──────────────────────────────────────────────────────┘
```

**Modelo de dados expandido sugerido:**

```prisma
model KnowledgeSource {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  fileName    String   @map("file_name")
  fileType    String   @map("file_type")    // "PDF", "XLSX", "MD", "CSV"
  fileSize    Int      @map("file_size")    // bytes
  s3Key       String   @map("s3_key")
  status      KnowledgeSourceStatus @default(PROCESSING)
  chunkCount  Int?     @map("chunk_count")
  errorMessage String? @map("error_message")
  metadata    Json     @default("{}")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  chunks KnowledgeChunk[]

  @@index([tenantId, status])
  @@map("knowledge_sources")
}

enum KnowledgeSourceStatus {
  PROCESSING
  READY
  ERROR
  ARCHIVED
}
```

#### 2.3 Blind Spot: Qualidade do Chunking para Planilhas

Planilhas são o tipo de documento mais problemático para RAG. Um chunk de "célula A1: João, B1: 35" perde todo o contexto. Recomendação:

```typescript
// Chunking especial para planilhas
function chunkSpreadsheet(rows: any[], headers: string[]): string[] {
  const chunks: string[] = [];
  const ROWS_PER_CHUNK = 20;

  for (let i = 0; i < rows.length; i += ROWS_PER_CHUNK) {
    const slice = rows.slice(i, i + ROWS_PER_CHUNK);
    // Converter para texto descritivo, não tabular
    const text = slice.map(row =>
      headers.map((h, idx) => `${h}: ${row[idx]}`).join(', ')
    ).join('\n');

    chunks.push(`Dados da planilha (linhas ${i+1}-${i+slice.length}):\n${text}`);
  }

  return chunks;
}
```

#### 2.4 Blind Spot: Custo de Re-embedding

Se o usuário edita um documento, todo o pipeline roda de novo. Considerar:
- **Incremental embedding**: hash por chunk, só re-embeda o que mudou
- **Deduplicação**: chunks idênticos entre documentos do mesmo tenant não precisam de embedding duplicado

---

## Pilar 3: Escalabilidade de Mensageria

### Estado Atual

O projeto usa BullMQ com filas definidas na documentação (`channel:inbound`, `channel:outbound`, `llm:completion`, `skill:execution`), mas o código atual do `OrchestratorService` processa **sincronamente** — não usa filas.

O `WhatsAppController` recebe o webhook e chama o orchestrator diretamente, sem enfileirar.

### Blind Spots Identificados:

#### 3.1 Processamento síncrono no webhook

```
Webhook → Controller → Orchestrator → LLM (2-5s) → Resposta
```

O WhatsApp Cloud API tem **timeout de 20 segundos** no webhook. Se o LLM demora, o webhook retorna timeout e o Meta reenvia — causando mensagens duplicadas.

#### 3.2 Sem deduplicação de mensagens

O webhook do WhatsApp pode ser reenviado até 7 vezes. Sem controle de idempotência, a mesma mensagem gera múltiplas respostas.

#### 3.3 Concorrência de workers não configurada

As filas existem na documentação, mas não há configuração de concorrência, prioridade ou circuit breaker.

#### 3.4 Sem backpressure para proteção de LLM providers

Com 1000 agentes ativos, a taxa de requests ao OpenAI pode exceder rate limits (10K RPM no tier padrão).

### Recomendação: Arquitetura de Filas Completa

```
┌────────────────────────────────────────────────┐
│  Webhook Controller (< 200ms response time)    │
│  1. Validar assinatura                          │
│  2. Deduplicar (Redis SETNX com messageId)      │
│  3. Enfileirar job em channel:inbound           │
│  4. Retornar 200 OK imediatamente              │
└─────────────────────┬──────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────┐
│  channel:inbound Queue                          │
│  ├── Concurrency: 10-50 workers                │
│  ├── Rate limit: por tenant (baseado no plano) │
│  ├── Priority: ENTERPRISE > PRO > FREE         │
│  ├── Max attempts: 3                           │
│  ├── Backoff: exponential (1s, 2s, 4s)         │
│  └── TTL: 5 minutos (mensagem velha = descarte)│
└─────────────────────┬──────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────┐
│  OrchestratorWorker                             │
│  • Processa mensagem normalizada               │
│  • Enfileira sub-jobs:                         │
│    - llm:completion (com rate limiter global)   │
│    - skill:execution (com timeout 30s)          │
│  • Resultado → channel:outbound                │
└─────────────────────┬──────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────┐
│  channel:outbound Queue                         │
│  ├── Concurrency: 5 workers por canal          │
│  ├── Rate limit: WhatsApp API = 80 msg/s       │
│  ├── Retry: 3 tentativas, backoff exponencial  │
│  └── Dead Letter Queue: outbound:failed        │
└────────────────────────────────────────────────┘
```

**Implementação de deduplicação:**

```typescript
// No WhatsAppController.handleWebhook()
async handleWebhook(payload: MetaWebhookPayload) {
  const messageId = payload.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.id;
  if (!messageId) return; // status update, ignore

  // Deduplicação via Redis SETNX (atomic)
  const dedupeKey = `dedup:wa:${messageId}`;
  const isNew = await this.redis.set(dedupeKey, '1', 'EX', 300, 'NX');

  if (!isNew) {
    this.logger.debug(`Duplicate webhook ignored: ${messageId}`);
    return;
  }

  // Enfileirar (não processar aqui)
  await this.inboundQueue.add('whatsapp-message', {
    payload,
    receivedAt: Date.now(),
  }, {
    priority: await this.getTenantPriority(payload),
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: true,
    removeOnFail: 100,
  });
}
```

**Rate Limiter para LLM providers:**

```typescript
// src/modules/llm/llm-rate-limiter.service.ts
@Injectable()
export class LLMRateLimiterService {
  private readonly limiters: Map<string, RateLimiter> = new Map();

  constructor(private redis: RedisService) {
    // Limites por provider (requests por minuto)
    this.limiters.set('openai', new SlidingWindowRateLimiter(redis, 'rl:openai', 8000, 60));
    this.limiters.set('anthropic', new SlidingWindowRateLimiter(redis, 'rl:anthropic', 4000, 60));
    this.limiters.set('google', new SlidingWindowRateLimiter(redis, 'rl:google', 1500, 60));
  }

  async acquire(provider: string): Promise<boolean> {
    const limiter = this.limiters.get(provider);
    if (!limiter) return true;
    return limiter.tryAcquire();
  }

  // Se rate limited, tenta próximo provider na cadeia de fallback
  async acquireWithFallback(providers: string[]): Promise<string | null> {
    for (const provider of providers) {
      if (await this.acquire(provider)) return provider;
    }
    return null; // Todos rate-limited — enfileirar para retry
  }
}
```

#### 3.5 Blind Spot: Scaling Horizontal dos Workers

Com Kubernetes (EKS), cada pod deve rodar N workers. O BullMQ nativamente distribui jobs entre pods. Mas precisa de:

```yaml
# kubernetes/deployments/worker-inbound.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: worker-inbound
spec:
  replicas: 3  # Scale based on queue depth
  template:
    spec:
      containers:
      - name: worker
        resources:
          requests:
            cpu: "500m"
            memory: "512Mi"
          limits:
            cpu: "1000m"
            memory: "1Gi"
---
# HPA baseado no tamanho da fila
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: worker-inbound-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: worker-inbound
  minReplicas: 2
  maxReplicas: 20
  metrics:
  - type: External
    external:
      metric:
        name: bullmq_queue_waiting
        selector:
          matchLabels:
            queue: "channel-inbound"
      target:
        type: AverageValue
        averageValue: "100"  # Scale up se >100 jobs esperando
```

---

## Pilar 4: Handoff Humano Inteligente

### Estado Atual

O schema tem o enum `ConversationStatus` com estados `WAITING_HUMAN` e `HUMAN_TAKEOVER`, mas **nenhuma lógica de transição está implementada**. O `OrchestratorService` não avalia sentimento nem confiança.

### Blind Spots Identificados:

#### 4.1 Sem análise de sentimento

O orchestrator não avalia se o usuário está frustrado. Sem isso, o handoff só acontece por trigger manual.

#### 4.2 Sem métrica de confiança da IA

O LLM retorna uma resposta, mas não há avaliação de se a resposta é confiável.

#### 4.3 Sem canal de notificação para operadores humanos

Quando o handoff é acionado, como o operador humano é notificado? Não há WebSocket para o cockpit.

#### 4.4 Sem lógica de "fila de espera humana"

Se 50 conversas escalam simultaneamente e há 3 operadores, quem atende primeiro?

### Recomendação: Sistema de Handoff em 3 Gatilhos

```
┌──────────────────────────────────────────────┐
│  GATILHOS DE HANDOFF                          │
│                                               │
│  1. Explícito: Usuário pede humano            │
│     "Quero falar com atendente"               │
│     "Preciso de um humano"                    │
│                                               │
│  2. Sentimento: Frustração detectada          │
│     Análise via LLM no próprio turno          │
│     Score < threshold → escalar               │
│                                               │
│  3. Confiança: IA incerta                     │
│     - RAG similarity < 0.65                   │
│     - LLM "não sei" / resposta genérica       │
│     - Mesmo tópico repetido 3x                │
│     - Fallback acionado 2x consecutivas       │
└──────────────────────────┬───────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────┐
│  HandoffService                               │
│                                               │
│  1. Atualiza status → WAITING_HUMAN          │
│  2. Calcula prioridade (sentimento + SLA)    │
│  3. Enfileira em handoff:queue (BullMQ)      │
│  4. Notifica operadores via WebSocket        │
│  5. Envia mensagem ao usuário:               │
│     "Estou transferindo para um atendente"   │
│  6. Timer de SLA (se ninguém aceitar em Xmin) │
└──────────────────────────────────────────────┘
```

**Análise de sentimento integrada ao Orchestrator:**

```typescript
// Adicionar ao OrchestratorService.processInboundMessage()

interface HandoffSignals {
  explicitRequest: boolean;
  sentimentScore: number;      // -1.0 (furioso) a 1.0 (satisfeito)
  confidenceScore: number;     // 0.0 a 1.0
  repetitionCount: number;     // Mesmo tópico repetido
  consecutiveFailures: number; // Fallbacks consecutivos
}

async evaluateHandoffNeed(
  message: string,
  history: Message[],
  ragScore: number
): Promise<HandoffSignals> {
  // 1. Detecção explícita (regex rápido — sem custo de LLM)
  const humanRequestPatterns = [
    /falar com (um |uma )?(humano|atendente|pessoa|gerente)/i,
    /quero (um |uma )?(atendente|humano|pessoa)/i,
    /transfira|transferir|escalar/i,
    /não (está|tá) ajudando/i,
  ];
  const explicitRequest = humanRequestPatterns.some(p => p.test(message));

  // 2. Análise de sentimento (LLM call leve — usar modelo barato)
  // ALTERNATIVA: usar classificador local (mais rápido, sem custo)
  const sentimentScore = await this.analyzeSentiment(message, history);

  // 3. Confiança baseada em RAG score + padrões de resposta
  const confidenceScore = this.calculateConfidence(ragScore, history);

  // 4. Repetição de tópico
  const repetitionCount = this.detectRepetition(history);

  return {
    explicitRequest,
    sentimentScore,
    confidenceScore,
    repetitionCount,
    consecutiveFailures: 0, // tracked in session
  };
}

shouldHandoff(signals: HandoffSignals): boolean {
  // Handoff imediato
  if (signals.explicitRequest) return true;

  // Handoff por frustração
  if (signals.sentimentScore < -0.6) return true;

  // Handoff por incerteza
  if (signals.confidenceScore < 0.4) return true;

  // Handoff por repetição (está em loop)
  if (signals.repetitionCount >= 3) return true;

  // Combinação: ligeiramente frustrado + ligeiramente incerto
  if (signals.sentimentScore < -0.3 && signals.confidenceScore < 0.6) return true;

  return false;
}
```

**Análise de sentimento low-cost:**

```typescript
// Opção A: Via function calling do LLM (aproveita a mesma chamada)
// Adicionar ao system prompt do agente:
const SENTIMENT_TOOL = {
  type: 'function',
  function: {
    name: '_internal_sentiment_check',
    description: 'Avalie o sentimento do usuário na conversa atual',
    parameters: {
      type: 'object',
      properties: {
        sentiment: {
          type: 'number',
          description: 'Score de -1.0 (furioso) a 1.0 (satisfeito)'
        },
        confidence: {
          type: 'number',
          description: 'Quão confiante você está na sua resposta (0-1)'
        },
        needs_human: {
          type: 'boolean',
          description: 'Se o caso é complexo demais para IA resolver'
        }
      },
      required: ['sentiment', 'confidence', 'needs_human']
    }
  }
};

// Opção B: Classificador local leve (sem custo de API)
// Usar biblioteca como 'sentiment' ou 'wink-sentiment' para PT-BR
// Mais rápido (~1ms) mas menos preciso
```

#### 4.5 Blind Spot: Transição bidirecional (Humano → IA)

Quando o operador humano resolve e quer devolver ao bot, precisa:

```typescript
// Operador clica "Devolver ao Bot" no cockpit
async returnToBot(conversationId: string, operatorId: string) {
  // 1. Resumo automático da intervenção humana
  const humanMessages = await this.getHumanInterventionMessages(conversationId);
  const summary = await this.llm.summarize(humanMessages);

  // 2. Injetar contexto no session para o bot continuar informado
  await this.sessionService.cacheSession(conversationId, {
    context: {
      humanInterventionSummary: summary,
      resolvedBy: operatorId,
      resolvedAt: new Date(),
    }
  });

  // 3. Atualizar status
  await this.sessionService.updateConversationStatus(conversationId, 'ACTIVE');

  // 4. Mensagem de transição
  await this.sendToUser(conversationId,
    'Obrigado pela paciência! Estou de volta para continuar te ajudando.');
}
```

---

## Blind Spots Adicionais (Fora dos 4 Pilares)

### 5.1 Ausência de tenant_id no NormalizedMessage

O `OrchestratorService` define `NormalizedMessage` sem `tenantId`:

```typescript
// orchestrator.service.ts:8-13 — ATUAL
export interface NormalizedMessage {
  channelId: string;
  externalId: string;
  content: string;
  contentType: 'TEXT';
}
```

**Precisa ser:**

```typescript
export interface NormalizedMessage {
  tenantId: string;     // OBRIGATÓRIO
  channelId: string;
  externalId: string;
  content: string;
  contentType: 'TEXT' | 'IMAGE' | 'AUDIO' | 'DOCUMENT' | 'LOCATION';
  messageId?: string;   // Para deduplicação
  timestamp?: Date;
}
```

### 5.2 WhatsApp: Um phoneNumberId por tenant?

O `WhatsAppService` lê `phoneNumberId` de uma variável de ambiente global. Em multitenant, cada tenant terá seu próprio número WhatsApp. Precisa de:

```typescript
// Ao invés de:
this.phoneNumberId = this.configService.get('whatsapp.phoneNumberId');

// Precisa de:
async getPhoneNumberId(tenantId: string): Promise<string> {
  const tenant = await this.prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  return (tenant.settings as any).whatsapp?.phoneNumberId;
}
```

O mapeamento webhook → tenant precisa funcionar assim:

```
POST /webhooks/whatsapp/{phoneNumberId}
                         └── Lookup para identificar o tenant
```

Ou via WABA (WhatsApp Business Account) → tenant mapping table.

### 5.3 Sem Circuit Breaker para LLM Providers

Se o OpenAI fica fora por 5 minutos, todas as conversas falham. Precisa:

```typescript
// Circuit breaker states: CLOSED → OPEN → HALF_OPEN
// Quando OPEN: pula direto para próximo provider no fallback chain
// Depois de cooldown: HALF_OPEN, testa 1 request
// Se sucesso: volta para CLOSED
```

### 5.4 Sem Mecanismo de Billing/Metering

O campo `Tenant.plan` existe mas não há:
- Contagem de mensagens por período
- Limite de tokens LLM por plano
- Medição de uso do Knowledge Engine (chunks armazenados)

```typescript
// Sugestão: MeteringService
interface UsageRecord {
  tenantId: string;
  metric: 'messages' | 'llm_tokens' | 'knowledge_chunks' | 'api_calls';
  value: number;
  timestamp: Date;
}

// Incrementar atomicamente via Redis
// HINCRBY metering:{tenantId}:{YYYY-MM} messages 1
// Flush para PostgreSQL periodicamente (batch insert)
```

### 5.5 Sem GraphRAG

O PRD menciona "GraphRAG" mas não há nenhuma implementação ou schema para grafo de conhecimento. Para MVP, RAG simples com pgvector é suficiente. GraphRAG pode ser adicionado como camada opcional depois, via:
- Neo4j para grafo de entidades
- Ou pgvector + tabela de relações no próprio PostgreSQL

---

## Priorização Recomendada

### Sprint 1 (Semana 1-2) — Fundação Multitenant

| # | Tarefa | Impacto |
|---|--------|---------|
| 1 | Adicionar `tenant_id` em `messages` | Corrige gap de isolamento |
| 2 | Implementar Prisma tenant middleware | Isolamento application-level |
| 3 | Implementar TenantGuard no NestJS | Extração de tenant do JWT |
| 4 | Configurar RLS no PostgreSQL | Defense-in-depth |
| 5 | Adicionar `tenantId` ao `NormalizedMessage` | Propagação correta |
| 6 | Namespace Redis por tenant | Isolamento de cache |

### Sprint 2 (Semana 3-4) — Knowledge Pipeline

| # | Tarefa | Impacto |
|---|--------|---------|
| 7 | Implementar `KnowledgeSource` model | Tracking de uploads |
| 8 | Criar DocumentProcessorService | Pipeline de ingestão |
| 9 | Chunking strategy por tipo de arquivo | Qualidade do RAG |
| 10 | Embedding service com batch + retry | Resiliência |
| 11 | Vector search com pre-filter por tenant | Isolamento no RAG |
| 12 | API de upload com feedback assíncrono | UX para leigos |

### Sprint 3 (Semana 5-6) — Mensageria + Handoff

| # | Tarefa | Impacto |
|---|--------|---------|
| 13 | Migrar processamento para BullMQ workers | Escalabilidade |
| 14 | Deduplicação de webhooks | Evitar respostas duplicadas |
| 15 | Rate limiter para LLM providers | Proteção de custos |
| 16 | Implementar HandoffService | Transição para humano |
| 17 | Análise de sentimento (regex + LLM) | Handoff inteligente |
| 18 | WebSocket para cockpit de operadores | Notificação real-time |

---

## Conclusão

A arquitetura conceitual é sólida. O gap principal está entre **o que está documentado** e **o que está implementado**. Os riscos mais imediatos são:

1. **Isolamento de tenant** — é o mais urgente. Sem ele, não há SaaS multitenant viável.
2. **Processamento síncrono de webhooks** — vai causar problemas de escala e duplicação muito cedo.
3. **Knowledge Engine inexistente** — é o diferencial competitivo ("upload e o agente aprende").

A boa notícia: a estrutura modular NestJS facilita a implementação incremental de cada pilar sem refatoração drástica.
