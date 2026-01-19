# ✅ Checklist de Prontidão para Implementação

> **Objetivo**: Garantir que todos os requisitos estão atendidos antes de iniciar a implementação do Omniware AI

---

## 📚 1. Documentação

### Completo ✅
- [x] Arquitetura definida (`.context/docs/architecture.md`)
- [x] Stack tecnológica escolhida (`.context/docs/tech-decisions-adr.md`)
- [x] ADRs documentadas (25+ decisões técnicas)
- [x] PRD Master consolidado (`.context/docs/prd-master.md`)
- [x] Backlog organizado por EPIC (`.context/docs/backlog.md`)
- [x] Quick Start Guide (`.context/docs/quick-start.md`)
- [x] Plano de implementação Fase 1 (`.context/plans/phase-1-foundation.md`)

### Parcial ⚠️
- [x] Documentação consolidada (sem duplicação)
- [x] AGENTS.md completo com descrições
- [ ] PRDs detalhados dos EPICs 4-12 faltando

### Pendente ❌
- [ ] Diagramas de fluxo visual (opcional, mas recomendado)
- [ ] Video walkthrough para onboarding (opcional)

**Ação requerida**: Nenhuma crítica. Pode prosseguir.

---

## 🛠 2. Infraestrutura Local

### Ferramentas Obrigatórias
- [ ] **Node.js 20 LTS** instalado
  ```bash
  node --version  # Deve ser v20.x.x
  ```

- [ ] **pnpm 8.x** instalado
  ```bash
  pnpm --version  # Deve ser >=8.0.0
  npm install -g pnpm
  ```

- [ ] **Docker 24.x** instalado e rodando
  ```bash
  docker --version
  docker compose version
  docker ps  # Deve rodar sem erros
  ```

- [ ] **Git 2.40+** configurado
  ```bash
  git --version
  git config user.name
  git config user.email
  ```

### Serviços Docker
- [ ] **PostgreSQL 16** acessível
  ```bash
  docker compose -f infrastructure/docker/docker-compose.dev.yml up -d postgres
  docker compose ps | grep postgres  # Deve estar "Up"
  # Testar conexão
  docker exec -it omniware-postgres psql -U omniware -d omniware -c "SELECT version();"
  ```

- [ ] **Redis 7** acessível
  ```bash
  docker compose -f infrastructure/docker/docker-compose.dev.yml up -d redis
  docker compose ps | grep redis  # Deve estar "Up"
  # Testar conexão
  docker exec -it omniware-redis redis-cli ping  # Deve retornar "PONG"
  ```

- [ ] **Grafana + Loki** (opcional para Fase 1, mas recomendado)
  ```bash
  docker compose -f infrastructure/docker/docker-compose.dev.yml up -d grafana loki
  # Acessar http://localhost:3030 (admin/admin)
  ```

**Ação requerida**: 
1. Criar `infrastructure/docker/docker-compose.dev.yml`
2. Subir serviços
3. Validar conectividade

---

## 🔐 3. Contas e Credenciais

### WhatsApp Business Platform
- [ ] **Conta Meta Business** criada (https://business.facebook.com/)
- [ ] **App Meta** criado com produto WhatsApp
- [ ] **Número de telefone** verificado e configurado
- [ ] **WhatsApp Token** gerado (`WHATSAPP_TOKEN`)
- [ ] **Verify Token** definido (`WHATSAPP_VERIFY_TOKEN`) - qualquer string aleatória
- [ ] **Webhook** configurado na Meta (fazer após setup local)

### LLM Providers
- [ ] **OpenAI API Key** obtida (`OPENAI_API_KEY`)
  - Criar em: https://platform.openai.com/api-keys
  - Recomendado: Adicionar créditos mínimos ($5-10)
  
- [ ] *(Opcional)* Anthropic API Key (`ANTHROPIC_API_KEY`)
- [ ] *(Opcional)* Google AI API Key (`GOOGLE_AI_API_KEY`)

### Túnel para Webhooks Locais
- [ ] **Ngrok** OU **CloudFlare Tunnel** instalado
  
  **Opção A - Ngrok**:
  ```bash
  # Instalar
  brew install ngrok  # macOS
  # ou baixar de https://ngrok.com/download
  
  # Autenticar (criar conta em ngrok.com)
  ngrok config add-authtoken <seu-token>
  
  # Testar
  ngrok http 3000
  ```
  
  **Opção B - CloudFlare Tunnel**:
  ```bash
  # Instalar cloudflared
  brew install cloudflare/cloudflare/cloudflared  # macOS
  
  # Autenticar
  cloudflared tunnel login
  
  # Criar túnel
  cloudflared tunnel create omniware-dev
  
  # Rodar
  cloudflared tunnel --url http://localhost:3000
  ```

**Ação requerida**: 
1. Criar contas necessárias
2. Gerar e guardar API keys de forma segura
3. Configurar túnel para webhooks

---

## 💻 4. Código Base

### Estrutura do Monorepo
- [ ] Diretório `omniware-ai-core/` existe
- [ ] `pnpm-workspace.yaml` configurado
- [ ] `turbo.json` configurado para build/dev
- [ ] `package.json` root com scripts principais

### NestJS API
- [ ] Aplicação NestJS inicializada em `apps/api/`
- [ ] Estrutura de pastas criada:
  ```
  apps/api/src/
  ├── main.ts
  ├── app.module.ts
  ├── config/
  ├── common/
  ├── modules/
  └── infrastructure/
  ```

### Prisma ORM
- [ ] Prisma instalado (`@prisma/client`, `prisma`)
- [ ] `prisma/schema.prisma` criado
- [ ] Schema com modelos: `Conversation`, `Message`
- [ ] Migrations rodando sem erros
- [ ] Prisma Client gerado

### Variáveis de Ambiente
- [ ] Arquivo `.env` criado (baseado em `.env.example`)
- [ ] Variáveis essenciais configuradas:
  ```bash
  # Application
  NODE_ENV=development
  PORT=3000
  
  # Database
  DATABASE_URL=postgresql://omniware:omniware_dev@localhost:5432/omniware
  
  # Redis
  REDIS_URL=redis://localhost:6379
  
  # OpenAI
  OPENAI_API_KEY=sk-...
  
  # WhatsApp
  WHATSAPP_TOKEN=EAA...
  WHATSAPP_VERIFY_TOKEN=random_secret_string
  WHATSAPP_PHONE_NUMBER_ID=123456789
  
  # Webhook
  WEBHOOK_URL=https://seu-ngrok.ngrok.io
  ```

**Ação requerida**:
1. Inicializar estrutura NestJS
2. Configurar Prisma
3. Criar e preencher `.env`
4. Executar primeira migration

---

## 🧪 5. Validação Inicial

### Healthcheck do Ambiente
Execute os seguintes testes para validar setup:

```bash
# 1. Dependências instaladas
cd omniware-ai-core/apps/api
pnpm install
pnpm list  # Sem erros

# 2. TypeScript compila
pnpm build  # Deve compilar sem erros

# 3. Prisma conecta ao banco
pnpm prisma db push
pnpm prisma studio  # Abre UI do Prisma

# 4. Redis conecta
# (Testar via código ou redis-cli)

# 5. App NestJS sobe
pnpm start:dev
# Acessar http://localhost:3000
# Deve responder (mesmo que 404)

# 6. Teste de integração OpenAI (opcional)
node -e "
const { OpenAI } = require('openai');
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
client.chat.completions.create({
  model: 'gpt-4o-mini',
  messages: [{ role: 'user', content: 'Test' }]
}).then(r => console.log('✅ OpenAI OK:', r.choices[0].message.content));
"
```

### Checklist de Validação
- [ ] App NestJS sobe sem erros
- [ ] Prisma conecta ao PostgreSQL
- [ ] Redis acessível
- [ ] OpenAI API responde
- [ ] Túnel expõe localhost externamente
- [ ] Hot reload funcionando (editar arquivo, app recarrega)

**Ação requerida**:
1. Executar cada comando de validação
2. Corrigir erros encontrados
3. Só prosseguir quando tudo estiver verde ✅

---

## 🎓 6. Conhecimento da Equipe

Certifique-se que a equipe tem conhecimento em:

### Essencial
- [ ] **TypeScript** intermediário
- [ ] **NestJS** básico (DI, Modules, Controllers, Services)
- [ ] **Prisma** básico (schema, migrations, queries)
- [ ] **Git** e GitHub (branches, PRs, merge)
- [ ] **Docker** básico (docker compose, comandos básicos)

### Desejável
- [ ] **Redis** (tipos de dados, TTL)
- [ ] **Webhooks** (validation, asynchronous processing)
- [ ] **LLMs** (prompts, tokens, streaming)
- [ ] **Jest** (testes unitários e E2E)

### Recursos de Aprendizado
Se algum conhecimento estiver faltando:

- **NestJS**: https://docs.nestjs.com/ (oficial)
- **Prisma**: https://www.prisma.io/docs (oficial)
- **TypeScript**: https://www.typescriptlang.org/docs/
- **WhatsApp Cloud API**: https://developers.facebook.com/docs/whatsapp/cloud-api

**Ação requerida**: Identificar gaps e providenciar treinamento se necessário

---

## 📊 7. Métricas e Observabilidade (Setup Inicial)

### Logging Estruturado
- [ ] Biblioteca de logging configurada (Pino recomendado)
- [ ] Logs em formato JSON
- [ ] Campos obrigatórios: timestamp, level, service, traceId

### Monitoramento (Básico)
- [ ] Grafana acessível (http://localhost:3030)
- [ ] Loki configurado para receber logs
- [ ] Dashboard básico criado (opcional para Fase 1)

### Alertas (Opcional para Fase 1)
- [ ] Alertas configurados para erros críticos
- [ ] Notificação via Slack/Discord/Email

**Ação requerida**: Configuração mínima de logging

---

## 🚦 Status Geral

### Verde ✅ - Pronto para Começar
- Documentação completa
- Infraestrutura local rodando
- Credenciais configuradas
- Código base inicializado
- Testes de validação passando

### Amarelo ⚠️ - Pode Começar com Ressalvas
- Documentação parcialmente completa
- Alguns serviços indisponíveis (usar mocks temporários)
- Credenciais de dev (não produção)
- Testes faltando

### Vermelho ❌ - NÃO Começar Ainda
- Zero infraestrutura configurada
- Sem credenciais de LLM
- NestJS não sobe
- Erros críticos não resolvidos

---

## 📋 Checklist Resumido (Copy/Paste)

```markdown
## 🎯 Pré-Implementação - Checklist Executivo

### Ferramentas
- [ ] Node.js 20 instalado
- [ ] pnpm 8 instalado
- [ ] Docker rodando
- [ ] Git configurado

### Infraestrutura
- [ ] PostgreSQL 16 acessível
- [ ] Redis 7 acessível
- [ ] Ngrok/CloudFlare Tunnel configurado

### Credenciais
- [ ] WhatsApp Business configurado
- [ ] OpenAI API Key obtida
- [ ] .env preenchido

### Código
- [ ] Estrutura NestJS criada
- [ ] Prisma schema definido
- [ ] Migration executada
- [ ] App NestJS sobe sem erros

### Validação
- [ ] Health check passa
- [ ] Testes de integração OK
- [ ] Hot reload funcionando

✅ **PRONTO PARA FASE 1**
```

---

## 🚀 Próximo Passo

Se todos os itens críticos estiverem marcados:

**👉 Vá para**: [`.context/plans/phase-1-foundation.md`](./phase-1-foundation.md)

Comece pelo **Dia 1** e siga o cronograma sequencial.

---

**Última atualização**: 2026-01-17  
**Status**: Documento de validação pronto
