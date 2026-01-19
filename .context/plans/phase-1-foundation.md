# Plano de Implementação - Fase 1: Fundação (MVP 0.1)

> **Objetivo**: Implementar o kernel conversacional mínimo viável  
> **Timeline**: 2 semanas (14 dias)  
> **Entrega**: WhatsApp → Orchestrator → LLM → Resposta funcionando

---

## 🎯 Meta da Fase 1

Criar a **fundação mínima** do Omniware AI:
- ✅ Conector WhatsApp funcional (bidirecional)
- ✅ Session Manager básico (Redis)
- ✅ Prompt Engine configurável
- ✅ Orchestrator simples (sem skills ainda)
- ✅ Integração com LLM (OpenAI como primário)
- ✅ Logging estruturado (Pino)

**NÃO FAZER nesta fase**:
- ❌ Multicanal (só WhatsApp)
- ❌ Cross-channel
- ❌ Skills Engine
- ❌ Knowledge Engine (RAG)
- ❌ Cockpit visual
- ❌ Multi-tenant (apenas single tenant)

---

## 📋 Pré-requisitos

Antes de começar, certifique-se de ter:

### Ferramentas
- [ ] Node.js 20 LTS instalado
- [ ] pnpm 8.x instalado (`npm install -g pnpm`)
- [ ] Docker 24.x instalado e rodando
- [ ] Git configurado
- [ ] VS Code com extensões recomendadas

### Contas e Credenciais
- [ ] Conta Meta Business (WhatsApp Cloud API)
- [ ] Número de telefone verificado para WhatsApp
- [ ] API Key OpenAI (ou outra LLM)
- [ ] Ngrok ou CloudFlare Tunnel para webhooks locais

### Conhecimento
- [ ] Familiaridade com TypeScript e NestJS
- [ ] Conhecimento básico de Docker e Redis
- [ ] Entendimento de webhooks

---

## 🗓 Cronograma Detalhado

### **Semana 1: Core Conversacional** (Dias 1-7)

#### **Dia 1-2: Setup Inicial** ⚙️

**Objetivo**: Preparar infraestrutura e estrutura base do projeto

**Tarefas**:
1. [ ] **Setup do Monorepo**
   ```bash
   cd omniware-ai-core
   pnpm init
   # Configurar workspace
   ```

2. [ ] **Criar estrutura NestJS em `apps/api`**
   ```bash
   cd apps
   npx @nestjs/cli new api
   # Selecionar pnpm como package manager
   ```

3. [ ] **Configurar Prisma**
   ```bash
   cd api
   pnpm add -D prisma
   pnpm add @prisma/client
   npx prisma init
   ```

4. [ ] **Setup Docker Compose para desenvolvimento**
   - Criar `infrastructure/docker/docker-compose.dev.yml`
   - Serviços: PostgreSQL 16 + pgvector, Redis 7
   
5. [ ] **Subir infraestrutura local**
   ```bash
   docker compose -f infrastructure/docker/docker-compose.dev.yml up -d
   ```

6. [ ] **Configurar variáveis de ambiente**
   - Copiar `.env.example` para `.env`
   - Preencher:
     - `DATABASE_URL`
     - `REDIS_URL`
     - `OPENAI_API_KEY`
     - `WHATSAPP_TOKEN`
     - `WHATSAPP_VERIFY_TOKEN`
     - `WEBHOOK_URL`

7. [ ] **Executar primeira migration**
   ```bash
   npx prisma migrate dev --name init
   ```

**Critério de sucesso Dia 1-2**:
- ✅ NestJS rodando em `localhost:3000`
- ✅ PostgreSQL acessível
- ✅ Redis acessível
- ✅ Prisma Client gerado

---

#### **Dia 3-4: WhatsApp Connector** 📱

**Objetivo**: Implementar webhook para receber/enviar mensagens WhatsApp

**Tarefas**:

1. [ ] **Criar módulo `channels/whatsapp`**
   ```
   src/modules/channels/whatsapp/
   ├── whatsapp.module.ts
   ├── whatsapp.controller.ts
   ├── whatsapp.service.ts
   ├── dto/
   │   ├── whatsapp-webhook.dto.ts
   │   └── normalized-message.dto.ts
   └── types/
       └── whatsapp.types.ts
   ```

2. [ ] **Implementar endpoint de verificação (GET /webhooks/whatsapp)**
   - Validar token de verificação da Meta
   - Responder com challenge

3. [ ] **Implementar endpoint de webhook (POST /webhooks/whatsapp)**
   - Receber mensagens
   - Validar assinatura
   - Normalizar payload

4. [ ] **Criar WhatsAppService para envio de mensagens**
   - Método `sendTextMessage(to: string, text: string)`
   - Integração com Meta Cloud API

5. [ ] **Testar bidirecionalidade**
   - Enviar mensagem para o número → receber webhook
   - Responder "Echo" de volta

6. [ ] **Configurar webhook na Meta**
   - URL: `https://your-ngrok-url.ngrok.io/webhooks/whatsapp`
   - Eventos: `messages`

**Critério de sucesso Dia 3-4**:
- ✅ Webhook recebendo mensagens do WhatsApp
- ✅ Capaz de enviar mensagem de volta
- ✅ "Eco" funcionando (recebe X, responde X)

---

#### **Dia 5: Session Manager** 💾

**Objetivo**: Persistir contexto de conversação

**Tarefas**:

1. [ ] **Criar schema Prisma para conversações**
   ```prisma
   model Conversation {
     id          String    @id @default(uuid())
     tenantId    String    @default("default")
     channelId   String    // "whatsapp"
     externalId  String    // Número do WhatsApp
     status      String    @default("ACTIVE")
     language    String?
     metadata    Json      @default("{}")
     createdAt   DateTime  @default(now())
     updatedAt   DateTime  @updatedAt
     messages    Message[]
     
     @@unique([tenantId, channelId, externalId])
   }
   
   model Message {
     id              String       @id @default(uuid())
     conversationId  String
     conversation    Conversation @relation(fields: [conversationId], references: [id])
     direction       String       // "INBOUND" | "OUTBOUND"
     contentType     String       @default("TEXT")
     content         String
     rawPayload      Json?
     llmTokensIn     Int?
     llmTokensOut    Int?
     latencyMs       Int?
     createdAt       DateTime     @default(now())
     
     @@index([conversationId, createdAt])
   }
   ```

2. [ ] **Criar módulo `conversation/session`**
   ```
   src/modules/conversation/session/
   ├── session.service.ts
   ├── session.repository.ts
   └── dto/
       └── session.dto.ts
   ```

3. [ ] **Implementar SessionService**
   - `getOrCreateSession(channelId, externalId)`
   - `getRecentMessages(conversationId, limit = 10)`
   - `saveMessage(conversationId, direction, content)`

4. [ ] **Integrar Redis para cache de sessões**
   - Chave: `session:{channelId}:{externalId}`
   - TTL: 30 minutos
   - Conteúdo: últimas 10 mensagens

5. [ ] **Atualizar WhatsAppController para usar SessionService**

**Critério de sucesso Dia 5**:
- ✅ Mensagens sendo salvas no PostgreSQL
- ✅ Sessões com cache em Redis
- ✅ Histórico de conversação acessível

---

#### **Dia 6: Prompt Engine & LLM Integration** 🤖

**Objetivo**: Construir prompts e integrar com OpenAI

**Tarefas**:

1. [ ] **Criar módulo `llm`**
   ```
   src/modules/llm/
   ├── llm.module.ts
   ├── llm.service.ts
   ├── prompt/
   │   ├── prompt-engine.service.ts
   │   └── templates/
   │       ├── system.template.ts
   │       └── persona.ts
   ├── providers/
   │   ├── llm-provider.interface.ts
   │   └── openai.provider.ts
   └── dto/
       ├── completion-request.dto.ts
       └── completion-response.dto.ts
   ```

2. [ ] **Implementar OpenAI Provider**
   ```typescript
   interface LLMProvider {
     chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse>;
   }
   ```

3. [ ] **Criar PromptEngineService**
   - Método: `buildPrompt(sessionHistory, userMessage)`
   - System prompt configurável
   - Injetar últimas N mensagens como contexto

4. [ ] **Configurar personas básicas**
   ```typescript
   export const PERSONAS = {
     friendly: "Você é um assistente amigável...",
     formal: "Você é um assistente profissional...",
     technical: "Você é um assistente técnico..."
   };
   ```

5. [ ] **Criar LLMService para orquestrar chamadas**
   - Fallback automático se OpenAI falhar
   - Logging de tokens consumidos

**Critério de sucesso Dia 6**:
- ✅ Integração com OpenAI funcionando
- ✅ Prompt sendo construído com contexto
- ✅ Resposta do LLM sendo recebida

---

#### **Dia 7: Orchestrator & Integração Final** 🎼

**Objetivo**: Conectar todos os componentes

**Tarefas**:

1. [ ] **Criar módulo `conversation/orchestrator`**
   ```
   src/modules/conversation/orchestrator/
   ├── orchestrator.service.ts
   └── dto/
       └── orchestrate-request.dto.ts
   ```

2. [ ] **Implementar OrchestratorService**
   ```typescript
   async processInboundMessage(message: NormalizedMessage): Promise<string> {
     // 1. Get or create session
     // 2. Save inbound message
     // 3. Get recent history
     // 4. Build prompt
     // 5. Call LLM
     // 6. Save outbound message
     // 7. Return response
   }
   ```

3. [ ] **Integrar Orchestrator no WhatsAppController**
   ```typescript
   @Post('/webhooks/whatsapp')
   async handleWebhook(@Body() payload) {
     const normalized = this.whatsappService.normalize(payload);
     const response = await this.orchestrator.processInboundMessage(normalized);
     await this.whatsappService.sendTextMessage(normalized.from, response);
   }
   ```

4. [ ] **Adicionar tratamento de erros global**
   - Exception filter para logging
   - Resposta de fallback se LLM falhar

5. [ ] **Configurar logging estruturado com Pino**
   ```typescript
   logger.info({
     event: 'message_processed',
     conversationId,
     latencyMs,
     tokensUsed
   });
   ```

**Critério de sucesso Dia 7**:
- ✅ **Fluxo completo funcionando**: WhatsApp → Orchestrator → LLM → Resposta
- ✅ Conversação mantendo contexto
- ✅ Logs estruturados sendo gerados
- ✅ Tratamento de erros básico

---

### **Semana 2: Melhorias e Guardrails** (Dias 8-14)

#### **Dia 8-9: Primeira Skill REST** 🔧

**Objetivo**: Adicionar capacidade de chamar APIs externas

**Tarefas**:

1. [ ] **Criar módulo `skills`**
   ```
   src/modules/skills/
   ├── skills.module.ts
   ├── skill-executor.service.ts
   ├── skill-registry.service.ts
   └── dto/
       ├── skill-definition.dto.ts
       └── skill-execution-result.dto.ts
   ```

2. [ ] **Implementar skill de exemplo: consulta de CEP**
   ```typescript
   {
     name: "consultarCep",
     description: "Consulta informações de um CEP brasileiro",
     parameters: { cep: "string" },
     endpoint: "https://viacep.com.br/ws/{cep}/json/"
   }
   ```

3. [ ] **Atualizar Orchestrator para detectar skills needed**
   - Usar function calling do OpenAI
   - Executar skill
   - Retornar resultado ao LLM

**Critério de sucesso Dia 8-9**:
- ✅ Skill de CEP funcionando
- ✅ LLM capaz de chamar skill quando necessário

---

#### **Dia 10-11: Guardrails Básicos** 🛡️

**Objetivo**: Implementar filtros de segurança

**Tarefas**:

1. [ ] **Criar módulo `guardrails`**
   ```
   src/modules/guardrails/
   ├── guardrails.module.ts
   ├── pii-detector.service.ts
   ├── safety-filter.service.ts
   └── patterns/
       └── pii.patterns.ts
   ```

2. [ ] **Implementar PII Detector com Regex**
   - CPF: `\d{3}\.\d{3}\.\d{3}-\d{2}`
   - Cartão: `\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}`
   - Email: `[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}`

3. [ ] **Aplicar filtros no Orchestrator**
   - Antes de salvar mensagem
   - Antes de logar
   - Mascarar dados sensíveis

4. [ ] **Criar lista de palavras bloqueadas**

**Critério de sucesso Dia 10-11**:
- ✅ PII sendo detectada e mascarada em logs
- ✅ Conteúdo inadequado sendo filtrado

---

#### **Dia 12-13: Testes E2E** 🧪

**Objetivo**: Garantir qualidade com testes automatizados

**Tarefas**:

1. [ ] **Configurar Jest para E2E**
   ```bash
   pnpm add -D @nestjs/testing supertest
   ```

2. [ ] **Criar testes E2E para fluxo completo**
   ```typescript
   describe('WhatsApp to LLM Flow (E2E)', () => {
     it('should receive message and respond', async () => {
       // Mock WhatsApp webhook
       // Assert response is sent
     });
   });
   ```

3. [ ] **Testes de SessionService**
4. [ ] **Testes de PromptEngine**
5. [ ] **Testes de Guardrails**

**Critério de sucesso Dia 12-13**:
- ✅ Cobertura de testes > 60%
- ✅ Testes E2E passando
- ✅ CI rodando testes automaticamente

---

#### **Dia 14: Polimento e Documentação** ✨

**Objetivo**: Deixar o MVP pronto para uso

**Tarefas**:

1. [ ] **Criar README.md do projeto**
   - Setup instructions
   - Variáveis de ambiente
   - Como rodar localmente

2. [ ] **Documentar APIs com Swagger**
   ```typescript
   @ApiTags('webhooks')
   @ApiOperation({ summary: 'WhatsApp webhook endpoint' })
   ```

3. [ ] **Criar script de seed para dados de teste**
4. [ ] **Performance testing básico**
   - Medir latência média
   - Target: < 2s por turno

5. [ ] **Dashboard básico (opcional)**
   - Número de conversas
   - Tokens consumidos
   - Latência média

**Critério de sucesso Dia 14**:
- ✅ README completo
- ✅ Swagger docs acessível
- ✅ Performance dentro do target
- ✅ **MVP 0.1 pronto para demonstração**

---

## 📦 Estrutura de Código Final (Fase 1)

```
omniware-ai-core/
├── apps/
│   └── api/
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── config/
│       │   │   ├── config.module.ts
│       │   │   └── configuration.ts
│       │   ├── common/
│       │   │   ├── filters/
│       │   │   │   └── http-exception.filter.ts
│       │   │   ├── interceptors/
│       │   │   │   └── logging.interceptor.ts
│       │   │   └── utils/
│       │   │       └── logger.util.ts
│       │   ├── modules/
│       │   │   ├── channels/
│       │   │   │   └── whatsapp/
│       │   │   │       ├── whatsapp.module.ts
│       │   │   │       ├── whatsapp.controller.ts
│       │   │   │       ├── whatsapp.service.ts
│       │   │   │       ├── dto/
│       │   │   │       └── types/
│       │   │   │
│       │   │   ├── conversation/
│       │   │   │   ├── conversation.module.ts
│       │   │   │   ├── orchestrator/
│       │   │   │   │   └── orchestrator.service.ts
│       │   │   │   └── session/
│       │   │   │       ├── session.service.ts
│       │   │   │       └── session.repository.ts
│       │   │   │
│       │   │   ├── llm/
│       │   │   │   ├── llm.module.ts
│       │   │   │   ├── llm.service.ts
│       │   │   │   ├── prompt/
│       │   │   │   │   ├── prompt-engine.service.ts
│       │   │   │   │   └── templates/
│       │   │   │   └── providers/
│       │   │   │       ├── llm-provider.interface.ts
│       │   │   │       └── openai.provider.ts
│       │   │   │
│       │   │   ├── skills/
│       │   │   │   ├── skills.module.ts
│       │   │   │   ├── skill-executor.service.ts
│       │   │   │   └── skill-registry.service.ts
│       │   │   │
│       │   │   └── guardrails/
│       │   │       ├── guardrails.module.ts
│       │   │       ├── pii-detector.service.ts
│       │   │       └── safety-filter.service.ts
│       │   │
│       │   └── infrastructure/
│       │       ├── database/
│       │       │   ├── prisma.module.ts
│       │       │   └── prisma.service.ts
│       │       └── cache/
│       │           ├── redis.module.ts
│       │           └── redis.service.ts
│       │
│       ├── prisma/
│       │   ├── schema.prisma
│       │   └── migrations/
│       │
│       ├── test/
│       │   ├── e2e/
│       │   └── unit/
│       │
│       ├── .env.example
│       ├── nest-cli.json
│       ├── package.json
│       ├── tsconfig.json
│       └── README.md
│
├── infrastructure/
│   └── docker/
│       └── docker-compose.dev.yml
│
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

---

## ✅ Checklist de Prontidão

### Antes de Começar
- [ ] Node.js 20 instalado
- [ ] pnpm instalado
- [ ] Docker instalado
- [ ] Conta WhatsApp Business criada
- [ ] API Key OpenAI obtida
- [ ] Ngrok ou CloudFlare Tunnel configurado

### Ao Final da Fase 1
- [ ] WhatsApp webhook funcionando
- [ ] Conversação com IA fluindo
- [ ] Contexto sendo mantido (histórico)
- [ ] Mensagens sendo salvas no PostgreSQL
- [ ] Logs estruturados sendo gerados
- [ ] Primeira skill funcionando
- [ ] PII sendo detectada e mascarada
- [ ] Testes E2E passando
- [ ] Latência < 2s
- [ ] README documentado
- [ ] Swagger docs disponível

### Métricas de Sucesso
- [ ] Taxa de resposta: > 95%
- [ ] Latência P95: < 2s
- [ ] Uptime: > 99%
- [ ] Cobertura de testes: > 60%

---

## 🚀 Próximos Passos (Fase 2)

Após completar a Fase 1, você estará pronto para:

1. **Multicanal**: Adicionar WebChat, Instagram DM
2. **Knowledge Engine**: Implementar RAG com pgvector
3. **Flow Builder**: Criar fluxos determinísticos
4. **Cockpit Humano**: Interface de monitoramento
5. **Multi-tenant**: Isolamento por tenant

---

## 📚 Referências Importantes

- [Quick Start Guide](./../docs/quick-start.md) - Guia original de arranque
- [Architecture](./../docs/architecture.md) - Arquitetura detalhada
- [Tech Decisions ADR](./../docs/tech-decisions-adr.md) - Decisões técnicas
- [Development Workflow](./../docs/development-workflow.md) - Git workflow e CI/CD

---

**Última atualização**: 2026-01-17  
**Status**: Pronto para execução
