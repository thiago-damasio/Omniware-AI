# 📚 Omniware AI - Documentation Index

> Bem-vindo à base de conhecimento do repositório Omniware AI.
> Comece pela visão geral do projeto, depois explore guias específicos conforme necessário.

## 🎯 Quick Links

| Documento | Descrição |
|-----------|-----------|
| [Project Overview](./project-overview.md) | Visão geral, problema, solução e stack |
| [Architecture](./architecture.md) | Arquitetura, componentes e padrões |
| [PRD Master](./prd-master.md) | PRD consolidado com visão de produto |
| [Quick Start](./quick-start.md) | Guia de arranque em etapas (0-30 dias) |
| [Readiness Checklist](./readiness-checklist.md) | ✅ Checklist de prontidão para implementação |
| [Phase 1 Plan](../plans/phase-1-foundation.md) | 📋 Plano detalhado Fase 1 (MVP 0.1) |
| [Tech Decisions ADR](./tech-decisions-adr.md) | Decisões arquiteturais registradas |
| [Data Flow](./data-flow.md) | Fluxo de dados e integrações |
| [Security](./security.md) | Modelo de segurança e compliance |
| [Backlog](./backlog.md) | Backlog completo por EPIC |
| [Roadmap](./roadmap.md) | Timeline simplificado do projeto |
| [Estimated Epics](./estimated-epics.md) | Estimativas de esforço por EPIC |

## 📖 Guias Principais

### Core Guides

| Guia | Arquivo | Inputs Primários |
|------|---------|------------------|
| **Project Overview** | `project-overview.md` | PRD Master, Roadmap |
| **PRD Master** | `prd-master.md` | Backlog, Epics, Métricas |
| **Quick Start** | `quick-start.md` | Guia de arranque sequencial |
| **Architecture Notes** | `architecture.md` | ADRs, diagramas, dependências |
| **Tech Decisions ADR** | `tech-decisions-adr.md` | Decisões técnicas, justificativas |
| **Development Workflow** | `development-workflow.md` | Git workflow, CI config |
| **Testing Strategy** | `testing-strategy.md` | Jest config, coverage gates |
| **Glossary** | `glossary.md` | Terminologia de negócio, domínio |
| **Data Flow** | `data-flow.md` | Integrações, APIs, filas |
| **Security** | `security.md` | Auth, secrets, PII, compliance |
| **Tooling** | `tooling.md` | CLI, IDE configs, automation |
| **Backlog** | `backlog.md` | EPICs, User Stories |
| **Roadmap** | `roadmap.md` | Timeline, entregas |
| **Estimated Epics** | `estimated-epics.md` | Estimativas de esforço |
| **Project Structure** | `project-structure.md` | Estrutura de pastas, dependências |

## 🗂 Estrutura do Repositório

```
omniware-ai/
├── 📁 apps/                          # Aplicações
│   ├── api/                          # Backend NestJS (40+ arquivos)
│   └── cockpit/                      # Frontend (futuro)
│
├── 📁 omniware-ai-core/              # Core do monorepo
│   ├── apps/api/src/                 # Código fonte principal
│   │   ├── modules/                  # Módulos NestJS
│   │   ├── infrastructure/           # Adapters (DB, Cache, Queue)
│   │   └── config/                   # Configuration
│   ├── turbo.json                    # Turborepo config
│   └── pnpm-workspace.yaml           # Workspace config
│
├── 📁 PRDs/                          # Product Requirements
│   ├── EPIC 1 - Kernel Conversacional/
│   ├── EPIC 2 - Multicanalidade/
│   └── EPIC 3 - Cross Channel Engine/
│
├── 📁 .context/                      # Documentação consolidada
│   ├── docs/                         # Documentação técnica
│   ├── agents/                       # Playbooks de agentes
│   └── plans/                        # Planos de implementação
│
└── 📄 AGENTS.md                      # Contexto para AI agents
```

## 🧩 Módulos do Sistema

### Backend (apps/api)

| Módulo | Responsabilidade | Arquivos Chave |
|--------|------------------|----------------|
| `auth` | Autenticação JWT, RBAC | `auth.controller.ts`, `auth.service.ts` |
| `tenant` | Multi-tenancy | `tenant.service.ts`, `tenant.entity.ts` |
| `channels` | Conectores de canal | `channel-registry.service.ts` |
| `conversation` | Orquestração | `conversation.service.ts` |
| `llm` | LLM Hub | `llm.service.ts`, `completion-*.dto.ts` |
| `guardrails` | Segurança IA | `guardrails.service.ts` |
| `observability` | Logs & métricas | `observability.module.ts` |

### Símbolos Públicos Principais

```typescript
// Exported modules
AppModule, AuthModule, TenantModule, ConversationModule, LLMModule

// Controllers
AuthController, TenantController, LLMController, ConversationController

// Services
AuthService, TenantService, ConversationService, ChannelRegistryService

// DTOs
LoginDto, CreateTenantDto, CompletionRequestDto, ConversationRequestDto
```

## 🔗 Documentação Externa

- [NestJS Documentation](https://docs.nestjs.com/)
- [Prisma Documentation](https://www.prisma.io/docs)
- [OpenAI API Reference](https://platform.openai.com/docs/api-reference)
- [Anthropic Documentation](https://docs.anthropic.com/)
- [Google AI Documentation](https://ai.google.dev/docs)

## 🤖 Para AI Agents

Este diretório `.context/` contém informações estruturadas para AI agents:

- **`/docs/`** — Documentação técnica e de produto
- **`/agents/`** — Playbooks de agentes especializados
- **`/plans/`** — Planos de implementação

### Como usar

1. Leia `project-overview.md` para contexto geral
2. Consulte `architecture.md` para decisões técnicas
3. Use playbooks em `/agents/` para tarefas específicas
4. Siga `development-workflow.md` para contribuição

---

*Gerado automaticamente por [ai-context](https://github.com/ai-context) MCP Server*  
*Última atualização: Janeiro 2026*
