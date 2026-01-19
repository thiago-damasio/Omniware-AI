# Omniware AI - Arquitetura

## Visão de Alto Nível

O Omniware AI segue uma arquitetura **orientada a eventos** com uma abordagem **modular DDD-lite** (Domain-Driven Design leve). O sistema é projetado para ser:

- **Multi-tenant**: Isolamento completo entre clientes
- **Multi-provider**: Suporte a múltiplos LLMs com fallback
- **Multi-channel**: Canais unificados via normalização
- **Observável**: Logs, métricas e traces em todas as camadas

## Diagrama de Fluxo Principal

```
┌──────────────────────────────────────────────────────────────────────────┐
│                              ENTRADA                                      │
│                                                                          │
│   WhatsApp    Voice/ASR    Instagram    WebChat    SMS    E-mail    API  │
│      │           │            │           │        │        │        │   │
│      └───────────┴────────────┴───────────┴────────┴────────┴────────┘   │
│                                    │                                      │
│                          ┌─────────▼─────────┐                           │
│                          │ CHANNEL NORMALIZER │                           │
│                          │   (Payload único)  │                           │
│                          └─────────┬─────────┘                           │
└────────────────────────────────────┼────────────────────────────────────┘
                                     │
                    ┌────────────────▼────────────────┐
                    │           ORCHESTRATOR          │
                    │  ┌─────────────────────────┐   │
                    │  │ Deterministic Orch.     │   │
                    │  │ (Fluxos pré-definidos)  │   │
                    │  └───────────┬─────────────┘   │
                    │              │                  │
                    │  ┌───────────▼─────────────┐   │
                    │  │ Generative Orchestrator │   │
                    │  │ (IA quando necessário)  │   │
                    │  └───────────┬─────────────┘   │
                    └──────────────┼──────────────────┘
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         │                         │                         │
┌────────▼────────┐   ┌───────────▼───────────┐   ┌────────▼────────┐
│  PROMPT ENGINE  │   │       LLM HUB         │   │  SKILLS ENGINE  │
│                 │   │                       │   │                 │
│ • system prompt │   │ • OpenAI GPT-4o       │   │ • REST APIs     │
│ • instructions  │   │ • Anthropic Claude    │   │ • MCP Agents    │
│ • context window│   │ • Google Gemini       │   │ • Internal fns  │
│ • memory        │   │ • Azure OpenAI        │   │ • Tool Registry │
│ • constraints   │   │ • Ollama (self-host)  │   │                 │
└─────────────────┘   └───────────────────────┘   └─────────────────┘
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         │                         │                         │
┌────────▼────────┐   ┌───────────▼───────────┐   ┌────────▼────────┐
│ KNOWLEDGE ENGINE│   │    GUARDRAILS         │   │  OBSERVABILITY  │
│                 │   │                       │   │                 │
│ • Vector Store  │   │ • PII Detector        │   │ • Pino (logs)   │
│ • Embeddings    │   │ • Policy Engine       │   │ • Prometheus    │
│ • Chunking      │   │ • Safety Filter       │   │ • OpenTelemetry │
│ • Metadata      │   │ • Rate Limiter        │   │ • Grafana       │
└─────────────────┘   └───────────────────────┘   └─────────────────┘
                                   │
                    ┌──────────────▼──────────────┐
                    │       COCKPIT HUMANO        │
                    │  • Live monitoring          │
                    │  • Takeover                 │
                    │  • Sugestões IA             │
                    └──────────────┬──────────────┘
                                   │
                          ┌────────▼────────┐
                          │    RESPOSTA     │
                          │  (Canal origem) │
                          └─────────────────┘
```

## Componentes Principais

### 1. Channels Layer

**Responsabilidade**: Receber mensagens de múltiplos canais e fornecer payload padronizado.

**Canais suportados**:
- WhatsApp (Meta Cloud API)
- Voice/ASR (Whisper + TTS)
- Instagram DM
- WebChat (WebSocket)
- SMS
- E-mail
- API interna

**Payload normalizado**:
```typescript
interface NormalizedMessage {
  channel: 'whatsapp' | 'webchat' | 'voice' | 'instagram' | 'sms';
  senderId: string;
  message: string;
  type: 'text' | 'audio' | 'image' | 'document' | 'location';
  timestamp: number;
  metadata?: Record<string, unknown>;
}
```

### 2. Channel Normalizer

Unifica os diferentes formatos de payload de cada canal em um formato padrão interno. Permite que o resto do sistema seja agnóstico ao canal de origem.

### 3. Orchestrator

**Coração do sistema** — decide o fluxo da conversa:

| Componente | Função |
|------------|--------|
| **Deterministic Orchestrator** | Executa fluxos pré-definidos (flows) |
| **Generative Orchestrator** | Usa IA quando fluxo determinístico não é suficiente |

**Decisões do Orchestrator**:
- Quando acionar Skills
- Quando escalar para humano
- Quando trocar de canal
- Qual LLM usar para a tarefa

### 4. Prompt Engine

Constrói o contexto completo para chamadas LLM:

```typescript
interface PromptContext {
  systemPrompt: string;      // Instruções base
  persona: PersonaConfig;    // Tom & voz
  memory: Message[];         // Histórico recente
  context: ContextData;      // Dados da sessão
  constraints: string[];     // Guardrails ativos
}
```

### 5. LLM Hub

Camada de abstração multi-provider com:
- **Fallback chain**: Se OpenAI falhar, tenta Anthropic, depois Google
- **Smart routing**: Usa Gemini para multimodal, Claude para raciocínio
- **Cost optimization**: Roteia para modelos mais baratos quando possível

**Providers suportados**:
| Tier | Providers |
|------|-----------|
| Tier 1 (Primários) | OpenAI GPT-4o, Anthropic Claude 3.5, Google Gemini 2.0 |
| Tier 2 (Enterprise) | Azure OpenAI, Google Vertex AI, AWS Bedrock |
| Tier 3 (Self-hosted) | Ollama (Llama 3, Mistral) |

### 6. Skills Engine

Executa ferramentas externas:
- **REST APIs**: Integrações HTTP padrão
- **MCP Agents**: Model Context Protocol
- **Funções internas**: Lógica de negócio custom

### 7. Knowledge Engine

RAG (Retrieval Augmented Generation) com:
- **Vector Store**: pgvector (PostgreSQL)
- **Embeddings**: OpenAI text-embedding-3-small
- **Chunking**: Split inteligente de documentos
- **Metadata filtering**: Busca contextualizada por tenant

### 8. Guardrails (Segurança)

| Componente | Função |
|------------|--------|
| PII Detector | Detecta e mascara dados sensíveis |
| Policy Engine | Aplica regras de negócio |
| Safety Filter | Bloqueia conteúdo inadequado |
| Rate Limiter | Controla uso por tenant/endpoint |

### 9. Observability Layer

**Stack completa**:
```
Pino (logs JSON) → Loki → Grafana
Prometheus (métricas) → Grafana
OpenTelemetry (traces) → Jaeger/Tempo
```

**Estrutura de log**:
```json
{
  "timestamp": "2026-01-17T14:00:00Z",
  "level": "info",
  "service": "conversation-orchestrator",
  "traceId": "abc123",
  "tenantId": "tenant-uuid",
  "conversationId": "conv-uuid",
  "channel": "whatsapp",
  "event": "llm_response_received",
  "latencyMs": 450,
  "tokenUsage": { "input": 150, "output": 80 }
}
```

### 10. Cockpit Humano

Interface Web para operadores:
- Monitoramento em tempo real
- Takeover de conversas
- Sugestões da IA em tempo real
- Histórico e auditoria

## Padrões Arquiteturais

### Multi-Tenancy

Isolamento via Row-Level Security (RLS) no PostgreSQL:
```sql
CREATE POLICY tenant_isolation ON conversations
  USING (tenant_id = current_setting('app.tenant_id')::uuid);
```

### Event-Driven

Filas BullMQ para processamento assíncrono:
- `channel:inbound` — Mensagens recebidas
- `channel:outbound` — Mensagens a enviar
- `llm:completion` — Requisições ao LLM
- `skill:execution` — Execução de skills

### CQRS-lite

Separação de comandos e queries onde faz sentido:
- **Commands**: Mutations no banco (NestJS Controllers)
- **Queries**: Leitura otimizada (Prisma + Redis cache)

## Estrutura de Módulos NestJS

```
src/
├── modules/
│   ├── auth/              # AuthModule, AuthController, AuthService
│   ├── tenant/            # Multi-tenant core
│   ├── channels/          # ChannelRegistryService, conectores
│   ├── conversation/      # Orchestrators, SessionService
│   ├── llm/               # LLMService, providers
│   ├── guardrails/        # GuardrailsService
│   ├── skills/            # SkillExecutor, SkillRegistry
│   ├── knowledge/         # VectorStore, DocumentProcessor
│   └── observability/     # LoggerService, MetricsService
├── common/                # Decorators, Guards, Interceptors
├── config/                # Configuration, env validation
└── infrastructure/        # Database, Cache, Queue adapters
```

## Decisões Técnicas (ADRs)

| ID | Decisão | Justificativa |
|----|---------|---------------|
| ADR-001 | TypeScript + Node.js 20 | Type safety, ecossistema maduro |
| ADR-002 | NestJS | Framework enterprise-grade, DI nativa |
| ADR-004 | PostgreSQL + Prisma | ACID, RLS para multi-tenant, pgvector |
| ADR-005 | Redis | Cache sub-ms, sessões, rate limiting |
| ADR-009 | Multi-LLM Strategy | Sem vendor lock-in, otimização por caso |
| ADR-015 | Grafana Stack | Observabilidade unificada, open source |

---
*Veja [Tech Decisions - ADR.md](/Tech%20Decisions%20-%20ADR.md) para lista completa de ADRs.*
