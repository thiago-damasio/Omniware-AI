# Omniware AI - Development Workflow

## Visão Geral

Este documento descreve o fluxo de trabalho de desenvolvimento para o projeto Omniware AI.

## Pré-requisitos

### Ferramentas Necessárias

| Ferramenta | Versão | Instalação |
|------------|--------|------------|
| Node.js | 20.x LTS | https://nodejs.org/ |
| pnpm | 8.x | `npm install -g pnpm` |
| Docker | 24.x | https://docker.com/ |
| Git | 2.40+ | https://git-scm.com/ |

### Extensões VS Code Recomendadas

```json
{
  "recommendations": [
    "esbenp.prettier-vscode",
    "dbaeumer.vscode-eslint",
    "prisma.prisma",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-typescript-next"
  ]
}
```

## Setup Inicial

### 1. Clone e Instalação

```bash
# Clone o repositório
git clone <repo-url>
cd omniware-ai

# Instale dependências
pnpm install
```

### 2. Configuração de Ambiente

```bash
# Copie o arquivo de exemplo
cp .env.example .env

# Edite com suas credenciais locais
# (LLM keys podem ser de desenvolvimento)
```

### 3. Infraestrutura Local

```bash
# Suba PostgreSQL, Redis, Grafana, Loki
docker compose -f infrastructure/docker/docker-compose.dev.yml up -d

# Aguarde os serviços subirem
docker compose -f infrastructure/docker/docker-compose.dev.yml ps
```

### 4. Database Setup

```bash
# Gere o client Prisma
pnpm prisma generate

# Execute migrations
pnpm prisma migrate dev

# (Opcional) Seed de dados
pnpm prisma db seed
```

### 5. Inicie o Desenvolvimento

```bash
# Inicia todos os apps em watch mode
pnpm dev

# Ou apenas o backend
pnpm dev --filter=api
```

## Git Workflow

### Branches

| Branch | Propósito | Merge para |
|--------|-----------|------------|
| `main` | Produção | - |
| `develop` | Integração | `main` |
| `feature/*` | Novas features | `develop` |
| `fix/*` | Bug fixes | `develop` |
| `hotfix/*` | Fixes urgentes | `main` + `develop` |
| `release/*` | Preparação release | `main` + `develop` |

### Convenção de Commits

Seguimos [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

**Types:**

| Type | Descrição |
|------|-----------|
| `feat` | Nova feature |
| `fix` | Bug fix |
| `docs` | Documentação |
| `style` | Formatação (sem mudança de lógica) |
| `refactor` | Refatoração |
| `test` | Adição/correção de testes |
| `chore` | Tarefas de manutenção |
| `perf` | Melhorias de performance |

**Exemplos:**
```bash
feat(channels): add Instagram DM connector
fix(llm): handle timeout in OpenAI provider
docs(readme): update setup instructions
refactor(orchestrator): extract common logic to base class
```

### Workflow de Feature

```bash
# 1. Crie branch a partir de develop
git checkout develop
git pull origin develop
git checkout -b feature/new-skill-engine

# 2. Desenvolva com commits frequentes
git add .
git commit -m "feat(skills): implement skill registry"

# 3. Push e abra PR
git push origin feature/new-skill-engine

# 4. Após aprovação, merge via GitHub
```

## Comandos Úteis

### Desenvolvimento

```bash
pnpm dev                    # Inicia todos os apps em watch mode
pnpm dev --filter=api       # Apenas o backend
pnpm build                  # Build de produção
pnpm lint                   # ESLint
pnpm format                 # Prettier
pnpm typecheck              # Verificação de tipos
```

### Database

```bash
pnpm prisma studio          # UI do Prisma (http://localhost:5555)
pnpm prisma migrate dev     # Cria nova migration
pnpm prisma migrate reset   # Reset completo do DB
pnpm prisma db seed         # Seed de dados
pnpm prisma generate        # Regenera client
```

### Testes

```bash
pnpm test                   # Todos os testes
pnpm test:unit              # Apenas unitários
pnpm test:integration       # Integração (precisa de Docker)
pnpm test:e2e               # End-to-end
pnpm test:cov               # Com cobertura
pnpm test:watch             # Watch mode
```

### Docker

```bash
# Infraestrutura local
docker compose -f infrastructure/docker/docker-compose.dev.yml up -d
docker compose -f infrastructure/docker/docker-compose.dev.yml down
docker compose -f infrastructure/docker/docker-compose.dev.yml logs -f

# Build da aplicação
docker build -t omniware-api -f apps/api/Dockerfile .
```

## Code Review Guidelines

### Para o Autor

- [ ] PR tem título descritivo seguindo conventional commits
- [ ] Descrição explica o "porquê", não apenas o "o quê"
- [ ] Testes adicionados/atualizados
- [ ] Documentação atualizada se necessário
- [ ] Lint passa sem erros
- [ ] Não há console.log ou TODO esquecidos

### Para o Revisor

- [ ] Lógica de negócio está correta
- [ ] Código segue padrões do projeto
- [ ] Sem vulnerabilidades de segurança óbvias
- [ ] Performance não foi degradada
- [ ] Testes cobrem casos importantes
- [ ] Nomenclatura clara e consistente

## CI/CD Pipeline

### GitHub Actions

```yaml
# Trigger em PR para main/develop
on:
  pull_request:
    branches: [main, develop]
  push:
    branches: [main, develop]

jobs:
  lint-and-test:
    - Checkout
    - Install dependencies (pnpm)
    - Lint (ESLint)
    - Type check (TypeScript)
    - Unit tests (Jest)
    - Build
    
  security-scan:
    - Trivy vulnerability scan
    
  deploy-staging: # (apenas para main)
    - Build Docker image
    - Push to ECR
    - ArgoCD sync
```

### Ambientes

| Ambiente | Branch | URL | Deploy |
|----------|--------|-----|--------|
| Development | `feature/*` | localhost:3000 | Manual |
| Staging | `develop` | staging.omniware.ai | Automático |
| Production | `main` | api.omniware.ai | Aprovação manual |

## Debugging

### Logs Locais

```bash
# Logs do app
pnpm dev 2>&1 | pino-pretty

# Logs do Docker
docker compose logs -f api
```

### Grafana Local

Acesse http://localhost:3030 (admin/admin) para:
- Dashboards de métricas
- Exploração de logs (Loki)

### Prisma Studio

```bash
pnpm prisma studio
```

Abre UI em http://localhost:5555 para explorar o banco.

### Debug no VS Code

```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "attach",
      "name": "Attach to NestJS",
      "port": 9229,
      "restart": true
    }
  ]
}
```

## Troubleshooting

### Erro: "Cannot find module"

```bash
# Limpe e reinstale
rm -rf node_modules
pnpm install
pnpm prisma generate
```

### Erro: "Database connection failed"

```bash
# Verifique se Docker está rodando
docker compose -f infrastructure/docker/docker-compose.dev.yml ps

# Verifique a URL no .env
echo $DATABASE_URL
```

### Erro: "Redis connection refused"

```bash
# Reinicie o container Redis
docker compose -f infrastructure/docker/docker-compose.dev.yml restart redis
```

### Prisma migrations conflitando

```bash
# Reset completo (⚠️ perde dados locais)
pnpm prisma migrate reset
```

---
*Última atualização: Janeiro 2026*
