# AGENTS.md

## Dev environment tips
- Install dependencies with `npm install` before running scaffolds.
- Use `npm run dev` for the interactive TypeScript session that powers local experimentation.
- Run `npm run build` to refresh the CommonJS bundle in `dist/` before shipping changes.
- Store generated artefacts in `.context/` so reruns stay deterministic.

## Testing instructions
- Execute `npm run test` to run the Jest suite.
- Append `-- --watch` while iterating on a failing spec.
- Trigger `npm run build && npm run test` before opening a PR to mimic CI.
- Add or update tests alongside any generator or CLI changes.

## PR instructions
- Follow Conventional Commits (for example, `feat(scaffolding): add doc links`).
- Cross-link new scaffolds in `docs/README.md` and `agents/README.md` so future agents can find them.
- Attach sample CLI output or generated markdown when behaviour shifts.
- Confirm the built artefacts in `dist/` match the new source changes.

## Repository map

### 📁 .context/docs/ — Documentação Consolidada

**Quando consultar**: Sempre que precisar entender o projeto, tomar decisões técnicas ou implementar features.

| Documento | Quando consultar | O que contém |
|-----------|------------------|--------------|
| `project-overview.md` | Início de qualquer tarefa | Visão geral do produto, problema que resolve, solução proposta, stack tecnológica |
| `prd-master.md` | Planejamento de features | PRD consolidado com requisitos funcionais, não-funcionais, métricas de sucesso |
| `quick-start.md` | Implementação inicial | **CRÍTICO**: Guia sequencial de arranque (Dia 1-7, Semana 2, etc.). Siga rigorosamente ao iniciar |
| `architecture.md` | Design de módulos/integrações | Arquitetura detalhada, componentes, padrões arquiteturais (DDD-lite, Event-Driven, Multi-tenant) |
| `tech-decisions-adr.md` | Antes de escolhas técnicas | **CONSULTE SEMPRE**: ADRs com decisões registradas (stack, providers, segurança). Evita refazer decisões |
| `backlog.md` | Priorização de trabalho | Backlog completo organizado por EPIC (1-12) com user stories |
| `roadmap.md` | Alinhamento de prazos | Timeline simplificado do projeto com fases de entrega |
| `estimated-epics.md` | Planejamento de esforço | Estimativas de tempo/complexidade por EPIC |
| `project-structure.md` | Criação de arquivos/pastas | Estrutura detalhada de diretórios, dependências, comandos úteis |
| `data-flow.md` | Integrações e fluxos | Fluxo de dados entre componentes, APIs externas, filas |
| `security.md` | Features de segurança | Auth, RBAC, criptografia, PII, compliance |
| `development-workflow.md` | Setup e contribuição | Git workflow, CI/CD, comandos de dev, code review guidelines |
| `testing-strategy.md` | Criação de testes | Estratégia de testes (unitários, integração, E2E), cobertura mínima |
| `tooling.md` | Configuração de ambiente | Ferramentas, IDE configs, scripts de automação |
| `glossary.md` | Termos de negócio/técnicos | Definições de termos do domínio conversacional |

### 📁 PRDs/ — Product Requirements detalhados

**Quando editar**: Ao planejar ou expandir features de um EPIC específico.

- `EPIC 1 - Kernel Conversacional/` — Core conversacional, Session Manager, Prompt Engine, Orchestrator
- `EPIC 2 - Multicanalidade/` — Conectores de canais (WhatsApp, WebChat, Voice, Instagram, SMS)
- `EPIC 3 - Cross Channel Engine/` — Troca de canal, transferência de sessão
- *(EPICs 4-12 a serem criados)*

**Regra**: Sempre consulte o PRD do EPIC antes de implementar features relacionadas.

## AI Context References
- Documentation index: `.context/docs/README.md`
- Agent playbooks: `.context/agents/README.md`
- Contributor guide: `CONTRIBUTING.md`
