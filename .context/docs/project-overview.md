# Omniware AI - Visão Geral do Projeto

## O que é o Omniware AI?

**Omniware AI** é uma plataforma multicanal de inteligência conversacional generativa voltada para o mercado **B2B**. Permite que empresas criem e operem assistentes avançados em diversos canais de comunicação (WhatsApp, Voz, Instagram, Web, SMS) com governança, observabilidade, segurança e controle total — sem depender de equipes técnicas.

## Problema que Resolve

Empresas enfrentam:
- **Canais isolados** com experiências inconsistentes
- **Bots limitados** incapazes de raciocínio complexo
- **Dependência de TI** para mudanças simples
- **Sistemas legados** com integrações frágeis
- **Ausência de governança** e auditoria em conversações IA

## Solução

O Omniware AI oferece:

| Capacidade | Descrição |
|------------|-----------|
| **IA Generativa Multi-LLM** | Suporte a OpenAI, Anthropic, Google Gemini com fallback automático |
| **Orquestração Híbrida** | Combina fluxos determinísticos com IA generativa |
| **Multicanalidade Real** | WhatsApp, WebChat, Instagram DM, SMS, Voz, E-mail, API |
| **Cross-Channel** | Troca de canal durante conversação (voz ↔ WhatsApp) |
| **Skills Engine** | Plugins REST + MCP para extensibilidade |
| **Knowledge Engine** | RAG com Vector Store (pgvector) |
| **Cockpit Humano (HITL)** | Monitoramento real-time e takeover |
| **Observabilidade** | Logs estruturados, métricas, traces com Grafana |
| **Multi-Tenant** | Isolamento, RBAC, billing por tenant |

## Stack Tecnológica Principal

```
Backend:     NestJS 10.x + TypeScript 5.x
Runtime:     Node.js 20 LTS
Database:    PostgreSQL 16 + pgvector
Cache:       Redis 7.x
ORM:         Prisma 5.x
Queue:       BullMQ
Monorepo:    pnpm + Turborepo
Cloud:       AWS (EKS, RDS, ElastiCache, S3)
```

## Arquitetura de Alto Nível

```
                    ┌─────────────────────────────────────────┐
                    │           CHANNELS LAYER                │
                    │  WhatsApp │ Voice │ WebChat │ Instagram │
                    └─────────────────┬───────────────────────┘
                                      │
                    ┌─────────────────▼───────────────────────┐
                    │         CHANNEL NORMALIZER               │
                    │    Unifica payloads em formato padrão    │
                    └─────────────────┬───────────────────────┘
                                      │
    ┌─────────────────────────────────▼─────────────────────────────────┐
    │                          ORCHESTRATOR                              │
    │  • Deterministic Orchestrator (fluxos)                            │
    │  • Generative Orchestrator (IA)                                   │
    │  • Decide quando acionar Skills                                    │
    │  • Decide troca de canal                                          │
    └───────────┬──────────────────┬────────────────────┬───────────────┘
                │                  │                    │
    ┌───────────▼───────┐  ┌───────▼───────┐  ┌────────▼────────┐
    │    PROMPT ENGINE   │  │   LLM HUB     │  │  SKILLS ENGINE  │
    │ system + context   │  │ OpenAI/Claude │  │  REST + MCP     │
    │ memory + constraints│  │ Gemini/Ollama │  │  APIs externas  │
    └───────────────────┘  └───────────────┘  └─────────────────┘
                                      │
    ┌─────────────────────────────────▼─────────────────────────────────┐
    │                      CROSS-CUTTING CONCERNS                        │
    │  Observability │ Security (PII, Guardrails) │ Knowledge (RAG)     │
    └───────────────────────────────────────────────────────────────────┘
```

## Estrutura do Monorepo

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
└── docs/                       # Documentação técnica
```

## Módulos Principais (apps/api)

| Módulo | Responsabilidade |
|--------|------------------|
| `auth/` | Autenticação JWT RS256, SSO, RBAC |
| `tenant/` | Multi-tenancy, isolamento, billing |
| `channels/` | Conectores (WhatsApp, WebChat, etc.) |
| `conversation/` | Session Manager, Orchestrators |
| `llm/` | LLM Hub, Prompt Engine, providers |
| `guardrails/` | PII detection, policies, safety |
| `skills/` | Skills Engine, tool execution |
| `knowledge/` | Vector Store, RAG, document processing |
| `observability/` | Logs, métricas, traces |

## Requisitos Não Funcionais

- **Disponibilidade**: 99.9% SLA
- **Latência**: < 1.2s por turno de conversa
- **Segurança**: Criptografia at-rest (AES-256) e in-transit (TLS 1.3)
- **Escalabilidade**: Horizontal via Kubernetes
- **Auditoria**: Logs imutáveis e rastreáveis

## Métricas de Sucesso

| Métrica | Target |
|---------|--------|
| Containment Rate | > 70% |
| FCR (First Contact Resolution) IA | > 55% |
| Takeover para humano | < 8% |
| NPS | > 45 |
| Redução de carga humana | 30% |

## Getting Started (Desenvolvimento)

```bash
# Clone e instale dependências
git clone <repo>
cd omniware-ai
pnpm install

# Suba infraestrutura local
docker compose -f infrastructure/docker/docker-compose.dev.yml up -d

# Execute migrations
pnpm prisma migrate dev

# Inicie em modo desenvolvimento
pnpm dev
```

## Documentação Relacionada

- [Architecture](./architecture.md) - Detalhes da arquitetura
- [Data Flow](./data-flow.md) - Fluxo de dados e integrações
- [Security](./security.md) - Modelo de segurança
- [Development Workflow](./development-workflow.md) - Guia de contribuição

---
*Última atualização: Janeiro 2026*
