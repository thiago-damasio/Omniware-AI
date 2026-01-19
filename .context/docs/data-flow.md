# Omniware AI - Fluxo de Dados

## Visão Geral

Este documento descreve como os dados fluem através do sistema Omniware AI, desde a entrada de uma mensagem em um canal até a resposta final.

## Fluxo Principal de Conversação

```
┌────────────────────────────────────────────────────────────────────────┐
│                        1. ENTRADA DE MENSAGEM                          │
└────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  WEBHOOK/GATEWAY                                                         │
│  ──────────────────────────────────────────────────────────────────────  │
│  • WhatsApp: POST /webhooks/whatsapp                                     │
│  • WebChat:  WebSocket /ws/chat                                          │
│  • Voice:    POST /webhooks/voice (ASR → texto)                          │
│                                                                          │
│  Validações:                                                             │
│  ├── Verificar assinatura do webhook                                     │
│  ├── Rate limiting por IP                                                │
│  └── Tenant identification                                               │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  CHANNEL NORMALIZER                                                      │
│  ──────────────────────────────────────────────────────────────────────  │
│  Input (WhatsApp):                     Output (Normalizado):             │
│  {                                     {                                 │
│    "object": "whatsapp_business",        "channel": "whatsapp",          │
│    "entry": [{                           "senderId": "5511999999999",    │
│      "changes": [{                       "message": "Olá, preciso...",   │
│        "value": {                        "type": "text",                 │
│          "messages": [{                  "timestamp": 1737122633000,     │
│            "from": "5511999999999",      "metadata": {                   │
│            "text": { "body": "..." }       "tenantId": "uuid-xxx"        │
│          }]                              }                               │
│        }                               }                                 │
│      }]                                                                  │
│    }]                                                                    │
│  }                                                                       │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  QUEUE: channel:inbound                                                  │
│  ──────────────────────────────────────────────────────────────────────  │
│  • BullMQ job com mensagem normalizada                                   │
│  • Prioridade baseada em tenant/plano                                    │
│  • TTL: 5 minutos                                                        │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        2. PROCESSAMENTO                                │
└────────────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  SESSION MANAGER                                                         │
│  ──────────────────────────────────────────────────────────────────────  │
│  Redis Key: session:{channel}:{senderId}                                 │
│                                                                          │
│  Session Data:                                                           │
│  {                                                                       │
│    "conversationId": "uuid-xxx",                                         │
│    "messages": [/* últimas N mensagens */],                              │
│    "language": "pt-BR",                                                  │
│    "context": { /* dados de contexto */ },                               │
│    "state": "ACTIVE" | "WAITING_HUMAN" | "HUMAN_TAKEOVER",              │
│    "lastActivity": 1737122633000,                                        │
│    "skills": { /* estado de skills em execução */ }                      │
│  }                                                                       │
│                                                                          │
│  TTL: 24 horas (configurável por tenant)                                 │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  ORCHESTRATOR                                                            │
│  ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│  1. Verificar se existe flow determinístico ativo                        │
│     └── Se sim: Deterministic Orchestrator                               │
│     └── Se não: Generative Orchestrator                                  │
│                                                                          │
│  2. Deterministic Orchestrator:                                          │
│     ├── Executa nó atual do flow                                         │
│     ├── Avalia condições de transição                                    │
│     └── Pode "escapar" para generativo se necessário                     │
│                                                                          │
│  3. Generative Orchestrator:                                             │
│     ├── Consulta Knowledge Engine (RAG)                                  │
│     ├── Monta contexto via Prompt Engine                                 │
│     ├── Decide se precisa chamar Skills                                  │
│     └── Chama LLM Hub                                                    │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                        ┌──────┴──────┐
                        │             │
            ┌───────────▼───┐   ┌─────▼─────────┐
            │ KNOWLEDGE     │   │ PROMPT        │
            │ ENGINE        │   │ ENGINE        │
            │               │   │               │
            │ Vector search │   │ system_prompt │
            │ on pgvector   │   │ + persona     │
            │               │   │ + history     │
            │ Top K chunks  │   │ + context     │
            │ relevantes    │   │ + constraints │
            └───────┬───────┘   └───────┬───────┘
                    │                   │
                    └─────────┬─────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  GUARDRAILS (PRE-LLM)                                                    │
│  ──────────────────────────────────────────────────────────────────────  │
│  • PII Detection: Mascara CPF, cartões, telefones no prompt              │
│  • Policy Check: Verifica políticas do tenant                            │
│  • Input Sanitization: Remove payloads maliciosos                        │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  LLM HUB                                                                 │
│  ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│  Routing Logic:                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐     │
│  │ if (hasImage || hasAudio) → Gemini 2.0 Flash (multimodal)       │     │
│  │ else if (complexReasoning) → Claude 3.5 Sonnet                  │     │
│  │ else if (needsSpeed) → Gemini 2.0 Flash                         │     │
│  │ else → GPT-4o (default)                                         │     │
│  │                                                                 │     │
│  │ Fallback Chain: OpenAI → Anthropic → Google                     │     │
│  └─────────────────────────────────────────────────────────────────┘     │
│                                                                          │
│  Request:                              Response:                         │
│  {                                     {                                 │
│    "model": "gpt-4o",                    "content": "Resposta...",       │
│    "messages": [...],                    "toolCalls": [...],             │
│    "tools": [...],                       "usage": {                      │
│    "temperature": 0.7                      "inputTokens": 150,           │
│  }                                         "outputTokens": 80            │
│                                          }                               │
│                                        }                                 │
│                                                                          │
│  Telemetria: latência, tokens, provider, model                           │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                        ┌──────┴──────┐
                        │ Tool Calls? │
                        └──────┬──────┘
                               │
              ┌────────────────┴────────────────┐
              │ SIM                              │ NÃO
              ▼                                  ▼
┌─────────────────────────────────┐   ┌─────────────────────┐
│  SKILLS ENGINE                  │   │  Continua para      │
│  ─────────────────────────────  │   │  Guardrails POST    │
│  • Executa tool calls           │   └─────────────────────┘
│  • REST APIs, MCP, internal     │
│  • Retorna resultados ao LLM    │
│  • Loop até resposta final      │
└─────────────────┬───────────────┘
                  │
                  └────────────────────────────────────────┐
                                                           │
                               ┌───────────────────────────┘
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  GUARDRAILS (POST-LLM)                                                   │
│  ──────────────────────────────────────────────────────────────────────  │
│  • Safety Filter: Bloqueia respostas inadequadas                         │
│  • PII Removal: Remove PIIs que escaparam                                │
│  • Compliance Check: Verifica regulamentações                            │
│  • Fallback Response: Se bloqueado, usa resposta segura                  │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌────────────────────────────────────────────────────────────────────────┐
│                           3. SAÍDA                                     │
└────────────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  QUEUE: channel:outbound                                                 │
│  ──────────────────────────────────────────────────────────────────────  │
│  • BullMQ job com resposta formatada para o canal                        │
│  • Retry policy: 3 tentativas, exponential backoff                       │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  CHANNEL SENDER                                                          │
│  ──────────────────────────────────────────────────────────────────────  │
│  • WhatsApp: POST https://graph.facebook.com/v18.0/{phone_id}/messages   │
│  • WebChat: WebSocket emit                                               │
│  • Voice: TTS → audio stream                                             │
│                                                                          │
│  Formata resposta para API específica do canal                           │
└──────────────────────────────┬───────────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  PERSISTENCE                                                             │
│  ──────────────────────────────────────────────────────────────────────  │
│  PostgreSQL:                                                             │
│  • Conversation: Cria/atualiza conversa                                  │
│  • Message: Salva mensagem (inbound + outbound)                          │
│                                                                          │
│  Redis:                                                                  │
│  • Atualiza session com nova mensagem no histórico                       │
│                                                                          │
│  Observability:                                                          │
│  • Log estruturado do turno completo                                     │
│  • Métricas: latência, tokens, erros                                     │
│  • Trace: span IDs para debugging                                        │
└──────────────────────────────────────────────────────────────────────────┘
```

## Modelos de Dados

### Conversation

```typescript
interface Conversation {
  id: string;          // UUID
  tenantId: string;    // FK para Tenant
  channelId: string;   // 'whatsapp', 'webchat', etc.
  externalId: string;  // ID do contato no canal
  status: 'ACTIVE' | 'WAITING_HUMAN' | 'HUMAN_TAKEOVER' | 'CLOSED';
  language: string;    // 'pt-BR', 'en-US', etc.
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}
```

### Message

```typescript
interface Message {
  id: string;          // UUID
  conversationId: string;
  direction: 'INBOUND' | 'OUTBOUND';
  contentType: 'TEXT' | 'AUDIO' | 'IMAGE' | 'DOCUMENT' | 'LOCATION' | 'TEMPLATE';
  content: string;
  rawPayload?: unknown;
  llmTokensIn?: number;
  llmTokensOut?: number;
  latencyMs?: number;
  createdAt: Date;
}
```

## APIs Principais

### Endpoints REST

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/auth/login` | Autenticação |
| POST | `/auth/refresh` | Refresh token |
| GET | `/conversations` | Listar conversas do tenant |
| GET | `/conversations/:id` | Detalhes da conversa |
| POST | `/llm/completion` | Chamada direta ao LLM |
| POST | `/guardrails/check` | Verificação de guardrails |
| GET | `/tenants/:id` | Detalhes do tenant |

### Webhooks (Entrada)

| Canal | Endpoint | Verificação |
|-------|----------|-------------|
| WhatsApp | `POST /webhooks/whatsapp` | Header `X-Hub-Signature-256` |
| Voice | `POST /webhooks/voice` | API Key |

### WebSocket

| Evento | Direção | Payload |
|--------|---------|---------|
| `connection` | Client → Server | `{ token, tenantId }` |
| `message` | Client → Server | `{ content, type }` |
| `response` | Server → Client | `{ content, metadata }` |
| `typing` | Server → Client | `{ isTyping: boolean }` |

## Filas (BullMQ)

| Fila | Descrição | Concorrência |
|------|-----------|--------------|
| `channel:inbound` | Mensagens recebidas | 10 workers |
| `channel:outbound` | Mensagens a enviar | 5 workers |
| `llm:completion` | Requisições LLM | 20 workers |
| `skill:execution` | Execução de skills | 5 workers |
| `webhook:delivery` | Webhooks de integração | 3 workers |

## Integrações Externas

### LLM Providers

| Provider | API Base | Autenticação |
|----------|----------|--------------|
| OpenAI | `https://api.openai.com/v1` | Bearer Token |
| Anthropic | `https://api.anthropic.com/v1` | X-API-Key |
| Google AI | `https://generativelanguage.googleapis.com` | API Key |

### Observabilidade

| Sistema | Endpoint | Protocolo |
|---------|----------|-----------|
| Loki | `http://loki:3100/loki/api/v1/push` | HTTP |
| Prometheus | `http://prometheus:9090` | HTTP |
| Jaeger | `http://jaeger:14268/api/traces` | HTTP |

## Cache Strategy

### Redis Keys

```
session:{channel}:{senderId}     → Hash (session data)
conversation:{id}:messages       → List (last N messages)
rate_limit:{tenant}:{endpoint}   → Counter (requests)
cache:llm:{promptHash}           → String (cached response)
cache:embedding:{docId}          → String (cached embedding)
```

### TTLs

| Key Pattern | TTL | Justificativa |
|-------------|-----|---------------|
| `session:*` | 24h | Sessão ativa do usuário |
| `rate_limit:*` | 1min | Janela de rate limiting |
| `cache:llm:*` | 1h | Cache de respostas idempotentes |

---
*Última atualização: Janeiro 2026*
