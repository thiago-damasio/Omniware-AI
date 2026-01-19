# Plano de Implementação - Fase 1: Conclusão (MVP Completo)

> **Objetivo**: Completar os últimos 30% da Fase 1 Foundation para ter um MVP funcional end-to-end  
> **Timeline**: 3-5 dias úteis  
> **Entrega**: WhatsApp → Orchestrator → LLM → Skill → Guardrails → Resposta funcionando completamente

---

## 🎯 Meta da Conclusão

Implementar os **4 componentes críticos faltantes** da Fase 1:

- ✅ **LLM Integration** - Prompt Engine + OpenAI Provider
- ✅ **Orchestrator Service** - Orquestração do fluxo completo
- ✅ **Skills Engine** - Primeira skill REST (consulta CEP)
- ✅ **Guardrails Básicos** - PII detection e safety filters

**Resultado Final**: Sistema conversacional completo funcionando de ponta a ponta.

---

## 📋 Status Atual (O Que Já Existe)

### ✅ Implementado
- [x] Schema Prisma completo (Conversation, Message, Skill, etc.)
- [x] WhatsApp Connector (webhook + envio)
- [x] Session Service (persistência no PostgreSQL + cache Redis)
- [x] Infraestrutura Docker (PostgreSQL + Redis)
- [x] Estrutura de módulos NestJS

### ⚠️ Criado mas Vazio
- [ ] `/modules/llm/` - estrutura existe, providers vazios
- [ ] `/modules/conversation/orchestrator/` - estrutura existe, service vazio
- [ ] `/modules/skills/` - pasta vazia
- [ ] `/modules/guardrails/` - pasta vazia

---

## 🗓 Cronograma Detalhado (3-5 dias)

### **Dia 1: LLM Integration** 🤖

**Objetivo**: Integrar OpenAI e criar Prompt Engine funcional

#### **Tarefas**:

1. **Instalar dependências**
   ```bash
   cd omniware-ai-core/apps/api
   pnpm add openai @langchain/openai
   pnpm add -D @types/node
   ```

2. **Criar OpenAI Provider** (`src/modules/llm/providers/openai.provider.ts`)
   ```typescript
   import { Injectable } from '@nestjs/common';
   import { ConfigService } from '@nestjs/config';
   import OpenAI from 'openai';
   
   export interface ChatMessage {
     role: 'system' | 'user' | 'assistant';
     content: string;
   }
   
   export interface ChatResponse {
     content: string;
     tokensIn: number;
     tokensOut: number;
     model: string;
   }
   
   @Injectable()
   export class OpenAIProvider {
     private client: OpenAI;
   
     constructor(private config: ConfigService) {
       this.client = new OpenAI({
         apiKey: this.config.get('OPENAI_API_KEY'),
       });
     }
   
     async chat(messages: ChatMessage[]): Promise<ChatResponse> {
       const completion = await this.client.chat.completions.create({
         model: 'gpt-4o-mini',
         messages,
         temperature: 0.7,
       });
   
       return {
         content: completion.choices[0].message.content,
         tokensIn: completion.usage.prompt_tokens,
         tokensOut: completion.usage.completion_tokens,
         model: completion.model,
       };
     }
   }
   ```

3. **Criar Prompt Engine** (`src/modules/llm/prompt/prompt-engine.service.ts`)
   ```typescript
   import { Injectable } from '@nestjs/common';
   import { Message } from '@prisma/client';
   
   @Injectable()
   export class PromptEngineService {
     private readonly SYSTEM_PROMPT = `Você é um assistente virtual inteligente e prestativo.
   Seu objetivo é ajudar usuários de forma clara, amigável e eficiente.
   
   Regras:
   - Seja conciso e direto
   - Use linguagem natural e amigável
   - Se não souber algo, admita honestamente
   - Evite respostas longas demais para WhatsApp
   - Limite suas respostas a 2-3 parágrafos quando possível`;
   
     buildPrompt(history: Message[], newMessage: string) {
       const messages = [
         { role: 'system' as const, content: this.SYSTEM_PROMPT },
       ];
   
       // Adicionar últimas 5 mensagens como contexto
       const recentHistory = history.slice(-5);
       for (const msg of recentHistory) {
         messages.push({
           role: msg.direction === 'INBOUND' ? ('user' as const) : ('assistant' as const),
           content: msg.content,
         });
       }
   
       // Adicionar nova mensagem
       messages.push({
         role: 'user' as const,
         content: newMessage,
       });
   
       return messages;
     }
   }
   ```

4. **Criar LLM Service** (`src/modules/llm/llm.service.ts`)
   ```typescript
   import { Injectable, Logger } from '@nestjs/common';
   import { OpenAIProvider } from './providers/openai.provider';
   import { PromptEngineService } from './prompt/prompt-engine.service';
   import { Message } from '@prisma/client';
   
   @Injectable()
   export class LLMService {
     private readonly logger = new Logger(LLMService.name);
   
     constructor(
       private openai: OpenAIProvider,
       private promptEngine: PromptEngineService,
     ) {}
   
     async generateResponse(history: Message[], userMessage: string) {
       try {
         const messages = this.promptEngine.buildPrompt(history, userMessage);
         
         this.logger.log('Calling OpenAI...', {
           messagesCount: messages.length,
         });
   
         const response = await this.openai.chat(messages);
         
         this.logger.log('OpenAI response received', {
           tokensIn: response.tokensIn,
           tokensOut: response.tokensOut,
           model: response.model,
         });
   
         return response;
       } catch (error) {
         this.logger.error('LLM error', error);
         throw error;
       }
     }
   }
   ```

5. **Criar LLM Module** (`src/modules/llm/llm.module.ts`)
   ```typescript
   import { Module } from '@nestjs/common';
   import { ConfigModule } from '@nestjs/config';
   import { LLMService } from './llm.service';
   import { OpenAIProvider } from './providers/openai.provider';
   import { PromptEngineService } from './prompt/prompt-engine.service';
   
   @Module({
     imports: [ConfigModule],
     providers: [LLMService, OpenAIProvider, PromptEngineService],
     exports: [LLMService],
   })
   export class LLMModule {}
   ```

#### **Critérios de Sucesso Dia 1**:
- ✅ OpenAI Provider conectando com API
- ✅ Prompt Engine construindo prompts com contexto
- ✅ LLM Service retornando respostas
- ✅ Teste manual: chamar `llmService.generateResponse([], "Olá")` e receber resposta

---

### **Dia 2: Orchestrator Service** 🎼

**Objetivo**: Conectar todos os componentes (WhatsApp → Session → LLM → Resposta)

#### **Tarefas**:

1. **Criar Orchestrator Service** (`src/modules/conversation/orchestrator/orchestrator.service.ts`)
   ```typescript
   import { Injectable, Logger } from '@nestjs/common';
   import { SessionService } from '../session/session.service';
   import { LLMService } from '../../llm/llm.service';
   
   export interface NormalizedMessage {
     channelId: string;
     externalId: string; // phone number
     content: string;
     contentType: 'TEXT';
   }
   
   @Injectable()
   export class OrchestratorService {
     private readonly logger = new Logger(OrchestratorService.name);
   
     constructor(
       private sessionService: SessionService,
       private llmService: LLMService,
     ) {}
   
     async processInboundMessage(message: NormalizedMessage): Promise<string> {
       const startTime = Date.now();
       
       try {
         // 1. Get or create session
         const session = await this.sessionService.getOrCreateSession(
           message.channelId,
           message.externalId,
         );
   
         this.logger.log(`Session found/created: ${session.id}`);
   
         // 2. Save inbound message
         await this.sessionService.saveMessage(
           session.id,
           'INBOUND',
           message.content,
         );
   
         // 3. Get conversation history
         const history = await this.sessionService.getRecentMessages(session.id, 5);
   
         // 4. Generate AI response
         const llmResponse = await this.llmService.generateResponse(
           history,
           message.content,
         );
   
         // 5. Save outbound message
         await this.sessionService.saveMessage(
           session.id,
           'OUTBOUND',
           llmResponse.content,
           {
             llmTokensIn: llmResponse.tokensIn,
             llmTokensOut: llmResponse.tokensOut,
             llmModel: llmResponse.model,
           },
         );
   
         const latency = Date.now() - startTime;
         this.logger.log(`Message processed in ${latency}ms`);
   
         return llmResponse.content;
       } catch (error) {
         this.logger.error('Orchestrator error', error);
         
         // Fallback response
         return 'Desculpe, estou com dificuldades técnicas no momento. Por favor, tente novamente.';
       }
     }
   }
   ```

2. **Atualizar SessionService** para aceitar metadados
   ```typescript
   // Adicionar ao session.service.ts
   async saveMessage(
     conversationId: string,
     direction: 'INBOUND' | 'OUTBOUND',
     content: string,
     metadata?: {
       llmTokensIn?: number;
       llmTokensOut?: number;
       llmModel?: string;
     },
   ) {
     return this.prisma.message.create({
       data: {
         conversationId,
         direction,
         content,
         contentType: 'TEXT',
         ...metadata,
       },
     });
   }
   ```

3. **Criar Orchestrator Module** (`src/modules/conversation/orchestrator/orchestrator.module.ts`)
   ```typescript
   import { Module } from '@nestjs/common';
   import { OrchestratorService } from './orchestrator.service';
   import { SessionModule } from '../session/session.module';
   import { LLMModule } from '../../llm/llm.module';
   
   @Module({
     imports: [SessionModule, LLMModule],
     providers: [OrchestratorService],
     exports: [OrchestratorService],
   })
   export class OrchestratorModule {}
   ```

4. **Integrar no WhatsApp Controller** (`src/modules/channels/whatsapp/whatsapp.controller.ts`)
   ```typescript
   import { OrchestratorService } from '../../conversation/orchestrator/orchestrator.service';
   
   @Controller('webhooks')
   export class WhatsAppController {
     constructor(
       private whatsappService: WhatsAppService,
       private orchestrator: OrchestratorService,
     ) {}
   
     @Post('whatsapp')
     async handleWebhook(@Body() payload: any) {
       const normalized = this.whatsappService.normalizeWebhook(payload);
       
       if (!normalized) return;
   
       // Process message
       const response = await this.orchestrator.processInboundMessage(normalized);
       
       // Send response back
       await this.whatsappService.sendTextMessage(
         normalized.externalId,
         response,
       );
     }
   }
   ```

#### **Critérios de Sucesso Dia 2**:
- ✅ Orchestrator conectando Session + LLM
- ✅ Fluxo completo funcionando: WhatsApp → Orchestrator → LLM → Resposta
- ✅ Mensagens sendo salvas com metadados (tokens, model)
- ✅ **Teste E2E**: Enviar mensagem no WhatsApp e receber resposta da IA

---

### **Dia 3: Skills Engine (REST)** 🔧

**Objetivo**: Implementar primeira skill funcional (consulta CEP)

#### **Tarefas**:

1. **Criar Skill Executor** (`src/modules/skills/skill-executor.service.ts`)
   ```typescript
   import { Injectable, Logger } from '@nestjs/common';
   import { HttpService } from '@nestjs/axios';
   import { firstValueFrom } from 'rxjs';
   
   export interface SkillDefinition {
     name: string;
     description: string;
     endpoint: string;
     method: 'GET' | 'POST';
     parameters: Record<string, string>;
   }
   
   @Injectable()
   export class SkillExecutorService {
     private readonly logger = new Logger(SkillExecutorService.name);
   
     constructor(private http: HttpService) {}
   
     async execute(skill: SkillDefinition, params: Record<string, any>) {
       const startTime = Date.now();
       
       try {
         let url = skill.endpoint;
         
         // Replace path parameters
         for (const [key, value] of Object.entries(params)) {
           url = url.replace(`{${key}}`, value);
         }
   
         this.logger.log(`Executing skill: ${skill.name}`, { url });
   
         const response = await firstValueFrom(
           this.http.get(url, { timeout: 5000 }),
         );
   
         const latency = Date.now() - startTime;
         
         this.logger.log(`Skill executed successfully in ${latency}ms`);
   
         return {
           status: 'success',
           data: response.data,
           latencyMs: latency,
         };
       } catch (error) {
         this.logger.error(`Skill execution failed: ${skill.name}`, error);
         
         return {
           status: 'error',
           errorMessage: error.message,
           latencyMs: Date.now() - startTime,
         };
       }
     }
   }
   ```

2. **Criar Skill Registry** (`src/modules/skills/skill-registry.service.ts`)
   ```typescript
   import { Injectable } from '@nestjs/common';
   import { SkillDefinition } from './skill-executor.service';
   
   @Injectable()
   export class SkillRegistryService {
     private skills: Map<string, SkillDefinition> = new Map();
   
     constructor() {
       // Register built-in skills
       this.registerSkill({
         name: 'consultarCep',
         description: 'Consulta informações de endereço a partir de um CEP brasileiro',
         endpoint: 'https://viacep.com.br/ws/{cep}/json/',
         method: 'GET',
         parameters: {
           cep: 'string', // 8 dígitos numéricos
         },
       });
     }
   
     registerSkill(skill: SkillDefinition) {
       this.skills.set(skill.name, skill);
     }
   
     getSkill(name: string): SkillDefinition | undefined {
       return this.skills.get(name);
     }
   
     getAllSkills(): SkillDefinition[] {
       return Array.from(this.skills.values());
     }
   
     getSkillsForLLM() {
       return this.getAllSkills().map(s => ({
         name: s.name,
         description: s.description,
         parameters: s.parameters,
       }));
     }
   }
   ```

3. **Atualizar OpenAI Provider para Function Calling**
   ```typescript
   async chatWithTools(messages: ChatMessage[], tools: any[]) {
     const completion = await this.client.chat.completions.create({
       model: 'gpt-4o-mini',
       messages,
       tools,
       tool_choice: 'auto',
     });
   
     const message = completion.choices[0].message;
   
     return {
       content: message.content,
       toolCalls: message.tool_calls,
       tokensIn: completion.usage.prompt_tokens,
       tokensOut: completion.usage.completion_tokens,
       model: completion.model,
     };
   }
   ```

4. **Atualizar Orchestrator para usar Skills**
   ```typescript
   // Adicionar ao orchestrator.service.ts
   async processInboundMessage(message: NormalizedMessage): Promise<string> {
     // ... código existente até gerar resposta LLM
     
     // Check if LLM wants to use a skill
     if (llmResponse.toolCalls && llmResponse.toolCalls.length > 0) {
       const toolCall = llmResponse.toolCalls[0];
       const skill = this.skillRegistry.getSkill(toolCall.function.name);
       
       if (skill) {
         const params = JSON.parse(toolCall.function.arguments);
         const result = await this.skillExecutor.execute(skill, params);
         
         // Call LLM again with skill result
         const finalResponse = await this.llmService.generateResponseWithSkillResult(
           history,
           message.content,
           result,
         );
         
         return finalResponse.content;
       }
     }
     
     return llmResponse.content;
   }
   ```

5. **Criar Skills Module** (`src/modules/skills/skills.module.ts`)
   ```typescript
   import { Module } from '@nestjs/common';
   import { HttpModule } from '@nestjs/axios';
   import { SkillExecutorService } from './skill-executor.service';
   import { SkillRegistryService } from './skill-registry.service';
   
   @Module({
     imports: [HttpModule],
     providers: [SkillExecutorService, SkillRegistryService],
     exports: [SkillExecutorService, SkillRegistryService],
   })
   export class SkillsModule {}
   ```

#### **Critérios de Sucesso Dia 3**:
- ✅ Skill de CEP registrada
- ✅ LLM capaz de detectar quando usar skill
- ✅ Skill sendo executada e retornando dados
- ✅ **Teste E2E**: Perguntar "Qual o endereço do CEP 01310-100?" no WhatsApp e receber resposta com dados da API

---

### **Dia 4: Guardrails Básicos** 🛡️

**Objetivo**: Implementar detecção de PII e filtros de segurança

#### **Tarefas**:

1. **Criar PII Patterns** (`src/modules/guardrails/patterns/pii.patterns.ts`)
   ```typescript
   export const PII_PATTERNS = {
     CPF: {
       regex: /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g,
       replacement: '***.***.***-**',
       description: 'Cadastro de Pessoa Física',
     },
     CREDIT_CARD: {
       regex: /\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}/g,
       replacement: '****-****-****-****',
       description: 'Cartão de Crédito',
     },
     EMAIL: {
       regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
       replacement: '***@***.***',
       description: 'E-mail',
     },
     PHONE: {
       regex: /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}-?\d{4}/g,
       replacement: '(**) ****-****',
       description: 'Telefone',
     },
   };
   ```

2. **Criar PII Detector** (`src/modules/guardrails/pii-detector.service.ts`)
   ```typescript
   import { Injectable, Logger } from '@nestjs/common';
   import { PII_PATTERNS } from './patterns/pii.patterns';
   
   export interface PIIDetectionResult {
     hasPII: boolean;
     maskedText: string;
     detectedTypes: string[];
   }
   
   @Injectable()
   export class PIIDetectorService {
     private readonly logger = new Logger(PIIDetectorService.name);
   
     detect(text: string): PIIDetectionResult {
       let maskedText = text;
       const detectedTypes: string[] = [];
   
       for (const [type, pattern] of Object.entries(PII_PATTERNS)) {
         if (pattern.regex.test(text)) {
           detectedTypes.push(type);
           maskedText = maskedText.replace(pattern.regex, pattern.replacement);
         }
       }
   
       if (detectedTypes.length > 0) {
         this.logger.warn(`PII detected: ${detectedTypes.join(', ')}`);
       }
   
       return {
         hasPII: detectedTypes.length > 0,
         maskedText,
         detectedTypes,
       };
     }
   }
   ```

3. **Criar Safety Filter** (`src/modules/guardrails/safety-filter.service.ts`)
   ```typescript
   import { Injectable, Logger } from '@nestjs/common';
   
   @Injectable()
   export class SafetyFilterService {
     private readonly logger = new Logger(SafetyFilterService.name);
     
     private readonly BLOCKED_KEYWORDS = [
       // Lista básica de palavras bloqueadas
       'sexo',
       'drogas',
       'violência',
       // Adicionar mais conforme necessário
     ];
   
     containsBlockedContent(text: string): boolean {
       const lowerText = text.toLowerCase();
       
       for (const keyword of this.BLOCKED_KEYWORDS) {
         if (lowerText.includes(keyword)) {
           this.logger.warn(`Blocked content detected: ${keyword}`);
           return true;
         }
       }
       
       return false;
     }
   }
   ```

4. **Integrar Guardrails no Orchestrator**
   ```typescript
   // Adicionar ao orchestrator.service.ts
   async processInboundMessage(message: NormalizedMessage): Promise<string> {
     // 1. Detect PII before saving
     const piiCheck = this.piiDetector.detect(message.content);
     
     if (piiCheck.hasPII) {
       this.logger.warn('PII detected in message', {
         types: piiCheck.detectedTypes,
       });
     }
     
     // 2. Check for blocked content
     if (this.safetyFilter.containsBlockedContent(message.content)) {
       return 'Desculpe, não posso processar mensagens com esse tipo de conteúdo.';
     }
     
     // ... resto do código
     
     // 3. Save with masked content for logs
     await this.sessionService.saveMessage(
       session.id,
       'INBOUND',
       piiCheck.maskedText,
     );
     
     // Continue processing...
   }
   ```

5. **Criar Guardrails Module** (`src/modules/guardrails/guardrails.module.ts`)
   ```typescript
   import { Module } from '@nestjs/common';
   import { PIIDetectorService } from './pii-detector.service';
   import { SafetyFilterService } from './safety-filter.service';
   
   @Module({
     providers: [PIIDetectorService, SafetyFilterService],
     exports: [PIIDetectorService, SafetyFilterService],
   })
   export class GuardrailsModule {}
   ```

#### **Critérios de Sucesso Dia 4**:
- ✅ PII sendo detectada em mensagens
- ✅ Dados sensíveis sendo mascarados em logs
- ✅ Conteúdo bloqueado sendo filtrado
- ✅ **Teste**: Enviar CPF/e-mail no WhatsApp, verificar que foi mascarado nos logs

---

### **Dia 5: Testes E2E e Polimento** 🧪

**Objetivo**: Garantir qualidade e preparar para produção

#### **Tarefas**:

1. **Criar teste E2E do fluxo completo**
   ```typescript
   // test/e2e/conversation-flow.e2e-spec.ts
   describe('Complete Conversation Flow (E2E)', () => {
     it('should process WhatsApp message and respond', async () => {
       // Mock WhatsApp webhook
       const webhook = {
         entry: [{
           changes: [{
             value: {
               messages: [{
                 from: '5511999999999',
                 text: { body: 'Olá' },
               }],
             },
           }],
         }],
       };
   
       // Send webhook
       const response = await request(app.getHttpServer())
         .post('/webhooks/whatsapp')
         .send(webhook)
         .expect(200);
   
       // Verify message was saved
       const conversation = await prisma.conversation.findFirst({
         where: { externalId: '5511999999999' },
       });
       
       expect(conversation).toBeDefined();
       
       // Verify messages exist
       const messages = await prisma.message.findMany({
         where: { conversationId: conversation.id },
       });
       
       expect(messages).toHaveLength(2); // Inbound + Outbound
     });
   
     it('should use skill when asked about CEP', async () => {
       const webhook = createWebhook('Qual o endereço do CEP 01310-100?');
       
       await request(app.getHttpServer())
         .post('/webhooks/whatsapp')
         .send(webhook);
       
       // Verify skill was executed
       const execution = await prisma.skillExecution.findFirst({
         where: {
           skill: { name: 'consultarCep' },
         },
       });
       
       expect(execution).toBeDefined();
       expect(execution.status).toBe('success');
     });
   });
   ```

2. **Criar teste de Guardrails**
   ```typescript
   describe('Guardrails', () => {
     it('should detect and mask CPF', () => {
       const result = piiDetector.detect('Meu CPF é 123.456.789-00');
       
       expect(result.hasPII).toBe(true);
       expect(result.detectedTypes).toContain('CPF');
       expect(result.maskedText).toContain('***.***.***-**');
     });
   });
   ```

3. **Atualizar README.md com instruções de setup**

4. **Criar script de healthcheck**
   ```bash
   # scripts/healthcheck.sh
   #!/bin/bash
   
   echo "Checking API health..."
   curl -f http://localhost:3000/health || exit 1
   
   echo "Checking PostgreSQL..."
   docker exec postgres pg_isready || exit 1
   
   echo "Checking Redis..."
   docker exec redis redis-cli ping || exit 1
   
   echo "✅ All services healthy"
   ```

5. **Documentar APIs com Swagger**

#### **Critérios de Sucesso Dia 5**:
- ✅ Testes E2E passando
- ✅ Cobertura de testes > 60%
- ✅ Healthcheck funcionando
- ✅ README atualizado
- ✅ **MVP funcionando de ponta a ponta**

---

## 📦 Estrutura Final de Código

```
omniware-ai-core/apps/api/src/modules/
├── channels/whatsapp/
│   ├── whatsapp.controller.ts ✅ (atualizar com orchestrator)
│   └── whatsapp.service.ts ✅
│
├── conversation/
│   ├── orchestrator/
│   │   ├── orchestrator.module.ts ✨ NOVO
│   │   └── orchestrator.service.ts ✨ NOVO
│   └── session/
│       └── session.service.ts ✅ (atualizar para metadados)
│
├── llm/
│   ├── llm.module.ts ✨ NOVO
│   ├── llm.service.ts ✨ NOVO
│   ├── prompt/
│   │   └── prompt-engine.service.ts ✨ NOVO
│   └── providers/
│       └── openai.provider.ts ✨ NOVO
│
├── skills/
│   ├── skills.module.ts ✨ NOVO
│   ├── skill-executor.service.ts ✨ NOVO
│   └── skill-registry.service.ts ✨ NOVO
│
└── guardrails/
    ├── guardrails.module.ts ✨ NOVO
    ├── pii-detector.service.ts ✨ NOVO
    ├── safety-filter.service.ts ✨ NOVO
    └── patterns/
        └── pii.patterns.ts ✨ NOVO
```

**Legenda**:
- ✅ = Já existe, atualizar
- ✨ = Criar do zero

---

## ✅ Checklist de Prontidão

### Antes de Começar
- [ ] Node.js 20+ instalado
- [ ] pnpm instalado
- [ ] Docker rodando (PostgreSQL + Redis)
- [ ] OpenAI API Key configurada em `.env`
- [ ] WhatsApp webhook configurado
- [ ] Ngrok ou CloudFlare Tunnel ativo

### Ao Final desta Fase
- [ ] LLM Integration funcionando
- [ ] Orchestrator orquestrando o fluxo completo
- [ ] Skill de CEP funcionando
- [ ] PII sendo detectada e mascarada
- [ ] Testes E2E passando
- [ ] **Fluxo completo WhatsApp → IA → Skill → Resposta funcionando**

### Métricas de Sucesso
- [ ] Latência P95 < 2s
- [ ] Taxa de resposta > 95%
- [ ] Cobertura de testes > 60%
- [ ] Zero vazamento de PII em logs

---

## 🧪 Plano de Verificação

### Testes Automatizados

1. **Testes Unitários**
   ```bash
   pnpm test
   ```
   - `llm.service.spec.ts` - Testar geração de respostas
   - `pii-detector.service.spec.ts` - Testar detecção de PII
   - `skill-executor.service.spec.ts` - Testar execução de skills

2. **Testes E2E**
   ```bash
   pnpm test:e2e
   ```
   - `conversation-flow.e2e-spec.ts` - Fluxo completo
   - `skills.e2e-spec.ts` - Function calling com skills

### Testes Manuais

1. **Teste de Conversação Básica**
   - Enviar "Olá" no WhatsApp
   - Verificar resposta amigável da IA
   - Conferir no PostgreSQL que 2 mensagens foram salvas

2. **Teste de Skill (CEP)**
   - Enviar "Qual o endereço do CEP 01310-100?"
   - Verificar que a IA usa a skill e retorna dados corretos
   - Conferir nos logs que skill foi executada

3. **Teste de Guardrails**
   - Enviar mensagem com CPF (ex: "Meu CPF é 123.456.789-00")
   - Verificar resposta normal
   - Conferir nos logs que CPF foi mascarado

4. **Teste de Contexto**
   - Enviar: "Meu nome é João"
   - Enviar: "Qual é meu nome?"
   - Verificar que a IA lembra o nome (contexto mantido)

### Comandos de Verificação

```bash
# 1. Verificar serviços rodando
docker compose -f infrastructure/docker/docker-compose.dev.yml ps

# 2. Verificar logs da API
docker logs -f omniware-api

# 3. Verificar banco de dados
docker exec -it postgres psql -U postgres -d omniware -c "SELECT COUNT(*) FROM conversations;"

# 4. Verificar cache Redis
docker exec -it redis redis-cli KEYS "session:*"

# 5. Rodar healthcheck
./scripts/healthcheck.sh
```

---

## 🚀 Próximos Passos (Pós-Conclusão)

Após completar este plano, você terá um **MVP funcional completo** e estará pronto para:

1. **Observability Stack** (`observability-monitoring.md`)
   - Métricas, dashboards, alertas

2. **WebChat Connector** (`phase-2-webchat-connector.md`)
   - Segundo canal de comunicação

3. **Knowledge Engine v1** (`phase-2-knowledge-engine-v1.md`)
   - RAG com pgvector

4. **Flow Builder v1** (`flow-builder-v1.md`)
   - Editor visual de fluxos

---

## 📚 Referências

- [Phase 1 Foundation](./phase-1-foundation.md) - Plano original completo
- [Architecture](../docs/architecture.md) - Arquitetura do sistema
- [OpenAI Function Calling](https://platform.openai.com/docs/guides/function-calling) - Documentação de tools
- [NestJS Modules](https://docs.nestjs.com/modules) - Organização de módulos

---

**Última atualização**: 2026-01-19  
**Status**: Pronto para execução  
**Autor**: AI Assistant (Antigravity)
