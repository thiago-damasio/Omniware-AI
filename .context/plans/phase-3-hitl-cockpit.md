# Plano de Implementacao - Cockpit Humano HITL com Handoff Inteligente (P2)

> **Objetivo**: Implementar transicao IA-Humano com triggers inteligentes (sentimento, confianca, explicito) e cockpit real-time para operadores
> **Timeline**: 10-14 dias
> **Entrega**: Agente detecta frustacao/incerteza e escala para humano automaticamente, com cockpit WebSocket para operadores

---

## Meta do Cockpit HITL

Criar um **sistema completo de handoff IA <-> Humano** que permite:
- Deteccao automatica de necessidade de humano (3 gatilhos)
- Fila de espera com prioridade para conversas escaladas
- Cockpit real-time via WebSocket para operadores
- IA sugerindo respostas para o operador
- Transicao bidirecional (IA -> Humano -> IA) com resumo automatico
- Metricas de SLA (tempo de espera, tempo de resolucao)

**NAO FAZER nesta fase**:
- App mobile para operadores (apenas web)
- Video/audio call com o cliente
- Roteamento por skill do operador (todos sao generalistas)
- Treinamento supervisionado a partir de correcoes humanas (V2)
- Dashboard administrativo completo (apenas cockpit operacional)

---

## Pre-requisitos

### Infraestrutura
- [x] NestJS com WebSocket gateway funcionando (WebChat ja usa Socket.io)
- [x] BullMQ configurado (Fase 3 P1 concluida)
- [x] Multitenant isolamento concluido (Fase 3 P0)
- [x] Redis para pub/sub entre instancias
- [ ] Frontend framework configurado (React ou Vue)

### Banco de Dados
- [ ] Enum `ConversationStatus` ja possui `WAITING_HUMAN` e `HUMAN_TAKEOVER`
- [ ] Tabela `users` com role `OPERATOR` existe

### Conhecimento
- [ ] Familiaridade com Socket.io rooms e namespaces
- [ ] Conceito de sentiment analysis
- [ ] Entendimento de SLA e filas de atendimento

---

## Cronograma Detalhado

### **Dia 1-2: Schema + HandoffService (Backend)**

**Objetivo**: Criar a infraestrutura de dados e servico core de handoff

**Tarefas**:

1. [ ] **Atualizar schema Prisma com entidades de handoff**
   ```prisma
   model HandoffRequest {
     id              String    @id @default(uuid())
     tenantId        String    @map("tenant_id")
     tenant          Tenant    @relation(fields: [tenantId], references: [id])
     conversationId  String    @map("conversation_id")
     conversation    Conversation @relation(fields: [conversationId], references: [id])
     trigger         HandoffTrigger
     priority        Int       @default(5)  // 1 = urgente, 10 = baixa
     sentimentScore  Float?    @map("sentiment_score")    // -1.0 a 1.0
     confidenceScore Float?    @map("confidence_score")   // 0.0 a 1.0
     reason          String?   // Motivo legivel
     assignedTo      String?   @map("assigned_to")        // userId do operador
     assignedAt      DateTime? @map("assigned_at")
     resolvedAt      DateTime? @map("resolved_at")
     resolution      String?   // Resumo da resolucao
     status          HandoffStatus @default(PENDING)
     metadata        Json      @default("{}")
     createdAt       DateTime  @default(now()) @map("created_at")
     updatedAt       DateTime  @updatedAt @map("updated_at")

     @@index([tenantId, status])
     @@index([tenantId, assignedTo])
     @@index([status, priority, createdAt])
     @@map("handoff_requests")
   }

   enum HandoffTrigger {
     EXPLICIT_REQUEST    // Usuario pediu humano
     LOW_SENTIMENT       // Frustacao detectada
     LOW_CONFIDENCE      // IA incerta
     REPETITION_LOOP     // Mesmo topico repetido 3x+
     CONSECUTIVE_FALLBACK // Fallbacks consecutivos
     MANUAL_ESCALATION   // Operador/admin escalou manualmente
   }

   enum HandoffStatus {
     PENDING     // Aguardando operador
     ASSIGNED    // Operador aceitou
     IN_PROGRESS // Operador atendendo
     RESOLVED    // Resolvido pelo operador
     RETURNED    // Devolvido para IA
     EXPIRED     // Ninguem atendeu no SLA
   }
   ```

2. [ ] **Criar migration**
   ```bash
   pnpm prisma migrate dev --name add-handoff-system
   ```

3. [ ] **Criar modulo `handoff`**
   ```
   src/modules/handoff/
   ├── handoff.module.ts
   ├── handoff.service.ts
   ├── handoff.controller.ts
   ├── handoff.gateway.ts          # WebSocket para cockpit
   ├── triggers/
   │   ├── trigger-evaluator.service.ts
   │   ├── sentiment-analyzer.service.ts
   │   ├── confidence-scorer.service.ts
   │   └── explicit-detector.service.ts
   ├── queue/
   │   └── handoff-queue.service.ts
   └── dto/
       ├── handoff-request.dto.ts
       ├── handoff-assign.dto.ts
       └── handoff-resolve.dto.ts
   ```

4. [ ] **Implementar HandoffService**
   ```typescript
   // src/modules/handoff/handoff.service.ts
   import { Injectable, Logger } from '@nestjs/common';
   import { InjectQueue } from '@nestjs/bullmq';
   import { Queue } from 'bullmq';

   @Injectable()
   export class HandoffService {
     private readonly logger = new Logger(HandoffService.name);

     constructor(
       private prisma: PrismaService,
       private handoffGateway: HandoffGateway,
       @InjectQueue('handoff') private handoffQueue: Queue,
     ) {}

     /**
      * Escalar conversa para atendimento humano
      */
     async escalate(params: {
       tenantId: string;
       conversationId: string;
       trigger: HandoffTrigger;
       sentimentScore?: number;
       confidenceScore?: number;
       reason?: string;
     }): Promise<HandoffRequest> {
       const { tenantId, conversationId, trigger } = params;

       // 1. Verificar se ja existe handoff ativo para esta conversa
       const existing = await this.prisma.handoffRequest.findFirst({
         where: {
           conversationId,
           status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS'] },
         },
       });

       if (existing) {
         this.logger.warn(`Handoff already active for conversation ${conversationId}`);
         return existing;
       }

       // 2. Calcular prioridade
       const priority = this.calculatePriority(params);

       // 3. Criar handoff request
       const handoff = await this.prisma.handoffRequest.create({
         data: {
           tenantId,
           conversationId,
           trigger,
           priority,
           sentimentScore: params.sentimentScore,
           confidenceScore: params.confidenceScore,
           reason: params.reason || this.generateReason(trigger, params),
           status: 'PENDING',
         },
         include: {
           conversation: {
             include: {
               messages: {
                 orderBy: { createdAt: 'desc' },
                 take: 10,
               },
             },
           },
         },
       });

       // 4. Atualizar status da conversa
       await this.prisma.conversation.update({
         where: { id: conversationId },
         data: { status: 'WAITING_HUMAN' },
       });

       // 5. Notificar operadores via WebSocket
       this.handoffGateway.notifyNewHandoff(tenantId, handoff);

       // 6. Enfileirar timer de SLA
       await this.handoffQueue.add(
         'sla-check',
         { handoffId: handoff.id, tenantId },
         {
           delay: 5 * 60 * 1000, // Verificar em 5 minutos
           jobId: `sla:${handoff.id}`,
         },
       );

       // 7. Enviar mensagem ao usuario
       await this.sendUserNotification(conversationId,
         'Estou transferindo voce para um de nossos atendentes. Aguarde um momento, por favor.'
       );

       this.logger.log({
         event: 'handoff_created',
         handoffId: handoff.id,
         tenantId,
         conversationId,
         trigger,
         priority,
       });

       return handoff;
     }

     /**
      * Operador aceita/assume uma conversa
      */
     async assign(handoffId: string, operatorId: string): Promise<HandoffRequest> {
       const handoff = await this.prisma.handoffRequest.update({
         where: { id: handoffId },
         data: {
           assignedTo: operatorId,
           assignedAt: new Date(),
           status: 'ASSIGNED',
         },
       });

       await this.prisma.conversation.update({
         where: { id: handoff.conversationId },
         data: { status: 'HUMAN_TAKEOVER' },
       });

       // Notificar outros operadores que ja foi pego
       this.handoffGateway.notifyHandoffAssigned(handoff.tenantId, handoff);

       // Cancelar timer de SLA
       await this.handoffQueue.remove(`sla:${handoffId}`);

       return handoff;
     }

     /**
      * Operador resolve e (opcionalmente) devolve para IA
      */
     async resolve(params: {
       handoffId: string;
       operatorId: string;
       resolution: string;
       returnToBot: boolean;
     }): Promise<HandoffRequest> {
       const handoff = await this.prisma.handoffRequest.update({
         where: { id: params.handoffId },
         data: {
           resolvedAt: new Date(),
           resolution: params.resolution,
           status: params.returnToBot ? 'RETURNED' : 'RESOLVED',
         },
       });

       if (params.returnToBot) {
         await this.returnToBot(handoff);
       } else {
         await this.prisma.conversation.update({
           where: { id: handoff.conversationId },
           data: { status: 'CLOSED' },
         });
       }

       this.handoffGateway.notifyHandoffResolved(handoff.tenantId, handoff);

       return handoff;
     }

     /**
      * Devolver conversa para a IA com contexto da intervencao humana
      */
     private async returnToBot(handoff: HandoffRequest): Promise<void> {
       // 1. Buscar mensagens da intervencao humana
       const humanMessages = await this.prisma.message.findMany({
         where: {
           conversationId: handoff.conversationId,
           createdAt: { gte: handoff.assignedAt },
         },
         orderBy: { createdAt: 'asc' },
       });

       // 2. Gerar resumo da intervencao (via LLM, modelo barato)
       const summary = await this.llmService.summarize(
         humanMessages.map(m => `${m.direction}: ${m.content}`).join('\n'),
       );

       // 3. Injetar contexto na sessao para o bot saber o que aconteceu
       await this.sessionService.updateSessionContext(handoff.conversationId, {
         humanInterventionSummary: summary,
         resolvedBy: handoff.assignedTo,
         resolvedAt: handoff.resolvedAt,
         resolution: handoff.resolution,
       });

       // 4. Atualizar status
       await this.prisma.conversation.update({
         where: { id: handoff.conversationId },
         data: { status: 'ACTIVE' },
       });

       // 5. Mensagem de transicao
       await this.sendUserNotification(handoff.conversationId,
         'Obrigado pela paciencia! Estou de volta para continuar te ajudando. Se precisar de mais alguma coisa, e so falar.'
       );
     }

     private calculatePriority(params: {
       trigger: HandoffTrigger;
       sentimentScore?: number;
     }): number {
       // Prioridade: 1 (maxima) a 10 (minima)
       switch (params.trigger) {
         case 'EXPLICIT_REQUEST':
           return 3;
         case 'LOW_SENTIMENT':
           // Quanto mais negativo o sentimento, maior a prioridade
           const sentiment = params.sentimentScore ?? 0;
           return sentiment < -0.8 ? 1 : sentiment < -0.5 ? 2 : 4;
         case 'LOW_CONFIDENCE':
           return 5;
         case 'REPETITION_LOOP':
           return 4;
         case 'CONSECUTIVE_FALLBACK':
           return 6;
         case 'MANUAL_ESCALATION':
           return 2;
         default:
           return 5;
       }
     }

     private generateReason(trigger: HandoffTrigger, params: any): string {
       const reasons = {
         EXPLICIT_REQUEST: 'Cliente solicitou atendimento humano',
         LOW_SENTIMENT: `Frustacao detectada (score: ${params.sentimentScore?.toFixed(2)})`,
         LOW_CONFIDENCE: `IA com baixa confianca na resposta (score: ${params.confidenceScore?.toFixed(2)})`,
         REPETITION_LOOP: 'Cliente repetindo o mesmo topico varias vezes',
         CONSECUTIVE_FALLBACK: 'IA acionou fallback consecutivamente',
         MANUAL_ESCALATION: 'Escalado manualmente por operador',
       };
       return reasons[trigger] || 'Motivo nao especificado';
     }
   }
   ```

**Criterio de sucesso Dia 1-2**:
- Migration aplicada
- HandoffService criando requests com prioridade
- Status da conversa sendo atualizado
- Timer de SLA enfileirado

---

### **Dia 3-4: Triggers Inteligentes (Sentimento + Confianca + Explicito)**

**Objetivo**: Implementar os 3 gatilhos de deteccao automatica de handoff

**Tarefas**:

1. [ ] **Implementar ExplicitDetectorService (custo zero - regex)**
   ```typescript
   // src/modules/handoff/triggers/explicit-detector.service.ts
   @Injectable()
   export class ExplicitDetectorService {
     private readonly patterns: RegExp[] = [
       /falar com (um |uma )?(humano|atendente|pessoa|gerente|supervisor)/i,
       /quero (um |uma )?(atendente|humano|pessoa)/i,
       /preciso de (um |uma )?(atendente|humano|pessoa)/i,
       /transfir(a|ir|e)|escalar/i,
       /n[aã]o (est[aá]|t[aá]) (me )?ajudando/i,
       /chame? (um |uma )?(humano|atendente)/i,
       /atendimento humano/i,
       /fale? com (algu[eé]m|uma pessoa)/i,
       /quero reclamar/i,
       /ouvidoria/i,
     ];

     detect(message: string): boolean {
       return this.patterns.some(pattern => pattern.test(message));
     }
   }
   ```

2. [ ] **Implementar SentimentAnalyzerService**
   ```typescript
   // src/modules/handoff/triggers/sentiment-analyzer.service.ts
   @Injectable()
   export class SentimentAnalyzerService {
     private readonly logger = new Logger(SentimentAnalyzerService.name);

     constructor(private llmService: LLMService) {}

     /**
      * Analisa sentimento usando function calling do LLM.
      * Piggybacks na mesma chamada de geracao de resposta
      * para nao adicionar custo extra.
      *
      * Retorna score de -1.0 (furioso) a 1.0 (satisfeito)
      */
     getSentimentTool(): object {
       return {
         type: 'function',
         function: {
           name: '_internal_sentiment_analysis',
           description: 'Avalie o sentimento do usuario na conversa atual. Chame esta funcao SEMPRE junto com sua resposta.',
           parameters: {
             type: 'object',
             properties: {
               sentiment_score: {
                 type: 'number',
                 description: 'Score de -1.0 (muito frustrado/irritado) a 1.0 (muito satisfeito). Use 0.0 para neutro.',
               },
               confidence_in_response: {
                 type: 'number',
                 description: 'Quao confiante voce esta que sua resposta resolve o problema do usuario. 0.0 = nao sei, 1.0 = certeza absoluta.',
               },
               needs_human: {
                 type: 'boolean',
                 description: 'Se voce acha que o caso e complexo demais para IA resolver e precisa de um humano.',
               },
             },
             required: ['sentiment_score', 'confidence_in_response', 'needs_human'],
           },
         },
       };
     }

     /**
      * Fallback: analise rapida via regex para casos obvios
      * Sem custo de LLM, executado em < 1ms
      */
     quickSentimentCheck(message: string): number | null {
       const negativePatterns = [
         { pattern: /merda|porcaria|lixo|porra/i, score: -0.9 },
         { pattern: /ridiculo|absurdo|inaceit[aá]vel/i, score: -0.8 },
         { pattern: /frustra|irritad|raiva|nervos/i, score: -0.7 },
         { pattern: /n[aã]o funciona|n[aã]o resolve|n[aã]o ajud/i, score: -0.6 },
         { pattern: /desist|cancel|vou embora|tchau/i, score: -0.5 },
       ];

       for (const { pattern, score } of negativePatterns) {
         if (pattern.test(message)) return score;
       }

       return null; // Sem indicacao forte — delegar para LLM
     }
   }
   ```

3. [ ] **Implementar ConfidenceScorerService**
   ```typescript
   // src/modules/handoff/triggers/confidence-scorer.service.ts
   @Injectable()
   export class ConfidenceScorerService {
     /**
      * Calcula confianca baseada em sinais heuristicos
      * (sem custo de LLM - complementa o score do function calling)
      */
     calculateConfidence(params: {
       ragSimilarityScore?: number;  // Top chunk similarity
       ragChunksFound: number;       // Quantos chunks relevantes
       llmConfidence?: number;       // Do function calling
       history: Message[];
     }): number {
       let score = params.llmConfidence ?? 0.5;

       // Ajustar baseado em RAG
       if (params.ragSimilarityScore !== undefined) {
         if (params.ragSimilarityScore < 0.5) {
           score -= 0.2; // Nenhum chunk muito relevante
         }
         if (params.ragChunksFound === 0) {
           score -= 0.3; // Sem contexto algum
         }
       }

       // Ajustar baseado em repeticao
       const repetitionCount = this.detectRepetition(params.history);
       if (repetitionCount >= 3) score -= 0.3;
       if (repetitionCount >= 2) score -= 0.1;

       return Math.max(0, Math.min(1, score));
     }

     /**
      * Detectar se o usuario esta repetindo o mesmo topico
      * (indicador de que a IA nao esta resolvendo)
      */
     detectRepetition(history: Message[]): number {
       const userMessages = history
         .filter(m => m.direction === 'INBOUND')
         .slice(-6)
         .map(m => m.content.toLowerCase().trim());

       if (userMessages.length < 2) return 0;

       // Contar mensagens muito similares (Jaccard simplificado)
       let repetitions = 0;
       const recent = userMessages[userMessages.length - 1];
       const recentWords = new Set(recent.split(/\s+/));

       for (let i = 0; i < userMessages.length - 1; i++) {
         const words = new Set(userMessages[i].split(/\s+/));
         const intersection = new Set([...recentWords].filter(w => words.has(w)));
         const union = new Set([...recentWords, ...words]);
         const similarity = intersection.size / union.size;

         if (similarity > 0.6) repetitions++;
       }

       return repetitions;
     }
   }
   ```

4. [ ] **Implementar TriggerEvaluatorService (orquestrador de triggers)**
   ```typescript
   // src/modules/handoff/triggers/trigger-evaluator.service.ts
   @Injectable()
   export class TriggerEvaluatorService {
     private readonly logger = new Logger(TriggerEvaluatorService.name);

     constructor(
       private explicitDetector: ExplicitDetectorService,
       private sentimentAnalyzer: SentimentAnalyzerService,
       private confidenceScorer: ConfidenceScorerService,
     ) {}

     /**
      * Avalia se a conversa deve ser escalada para humano.
      * Chamado pelo Orchestrator apos cada turno.
      */
     evaluate(params: {
       message: string;
       history: Message[];
       llmSentimentScore?: number;   // Do function calling
       llmConfidenceScore?: number;  // Do function calling
       llmNeedsHuman?: boolean;      // Do function calling
       ragSimilarityScore?: number;
       ragChunksFound?: number;
     }): HandoffEvaluation {
       // 1. TRIGGER EXPLICITO (custo zero, prioridade maxima)
       if (this.explicitDetector.detect(params.message)) {
         return {
           shouldHandoff: true,
           trigger: 'EXPLICIT_REQUEST',
           sentimentScore: params.llmSentimentScore,
           confidenceScore: params.llmConfidenceScore,
           reason: 'Cliente solicitou atendimento humano explicitamente',
         };
       }

       // 2. LLM disse que precisa de humano
       if (params.llmNeedsHuman) {
         return {
           shouldHandoff: true,
           trigger: 'LOW_CONFIDENCE',
           sentimentScore: params.llmSentimentScore,
           confidenceScore: params.llmConfidenceScore,
           reason: 'IA identificou caso complexo demais para resolver sozinha',
         };
       }

       // 3. SENTIMENTO (usa score do LLM + regex fallback)
       const sentimentScore = params.llmSentimentScore
         ?? this.sentimentAnalyzer.quickSentimentCheck(params.message)
         ?? 0;

       if (sentimentScore < -0.6) {
         return {
           shouldHandoff: true,
           trigger: 'LOW_SENTIMENT',
           sentimentScore,
           confidenceScore: params.llmConfidenceScore,
           reason: `Frustacao detectada (score: ${sentimentScore.toFixed(2)})`,
         };
       }

       // 4. CONFIANCA
       const confidenceScore = this.confidenceScorer.calculateConfidence({
         ragSimilarityScore: params.ragSimilarityScore,
         ragChunksFound: params.ragChunksFound ?? 0,
         llmConfidence: params.llmConfidenceScore,
         history: params.history,
       });

       if (confidenceScore < 0.35) {
         return {
           shouldHandoff: true,
           trigger: 'LOW_CONFIDENCE',
           sentimentScore,
           confidenceScore,
           reason: `Confianca muito baixa (score: ${confidenceScore.toFixed(2)})`,
         };
       }

       // 5. REPETICAO
       const repetitionCount = this.confidenceScorer.detectRepetition(params.history);
       if (repetitionCount >= 3) {
         return {
           shouldHandoff: true,
           trigger: 'REPETITION_LOOP',
           sentimentScore,
           confidenceScore,
           reason: `Usuario repetindo mesmo topico ${repetitionCount}x`,
         };
       }

       // 6. COMBINACAO: levemente frustrado + levemente incerto
       if (sentimentScore < -0.3 && confidenceScore < 0.5) {
         return {
           shouldHandoff: true,
           trigger: 'LOW_SENTIMENT',
           sentimentScore,
           confidenceScore,
           reason: 'Combinacao de frustacao moderada com confianca baixa',
         };
       }

       // Tudo OK — nao escalar
       return {
         shouldHandoff: false,
         sentimentScore,
         confidenceScore,
       };
     }
   }

   interface HandoffEvaluation {
     shouldHandoff: boolean;
     trigger?: HandoffTrigger;
     sentimentScore?: number;
     confidenceScore?: number;
     reason?: string;
   }
   ```

5. [ ] **Integrar triggers no OrchestratorService**
   ```typescript
   // Atualizar orchestrator.service.ts
   async processInboundMessage(message: NormalizedMessage): Promise<string> {
     // ... codigo existente ate gerar resposta LLM ...

     // NOVO: Extrair sinais de sentimento/confianca do function calling
     const sentimentData = this.extractSentimentFromToolCalls(llmResponse.toolCalls);

     // NOVO: Avaliar necessidade de handoff
     const evaluation = this.triggerEvaluator.evaluate({
       message: message.content,
       history,
       llmSentimentScore: sentimentData?.sentiment_score,
       llmConfidenceScore: sentimentData?.confidence_in_response,
       llmNeedsHuman: sentimentData?.needs_human,
       ragSimilarityScore: ragResults?.topScore,
       ragChunksFound: ragResults?.chunks?.length ?? 0,
     });

     if (evaluation.shouldHandoff) {
       // Escalar para humano
       await this.handoffService.escalate({
         tenantId: message.tenantId,
         conversationId: session.id,
         trigger: evaluation.trigger,
         sentimentScore: evaluation.sentimentScore,
         confidenceScore: evaluation.confidenceScore,
         reason: evaluation.reason,
       });

       // Retornar a resposta do LLM + notificacao de handoff
       // (a notificacao ja e enviada pelo HandoffService)
       return llmResponse.content;
     }

     return llmResponse.content;
   }
   ```

**Criterio de sucesso Dia 3-4**:
- Deteccao explicita bloqueando regex patterns
- Sentimento sendo avaliado via function calling
- Confianca calculada com heuristicas (RAG + repeticao)
- OrchestratorService chamando TriggerEvaluator apos cada turno

---

### **Dia 5-7: Cockpit WebSocket (Backend + Frontend)**

**Objetivo**: Criar interface real-time para operadores gerenciarem handoffs

**Tarefas**:

1. [ ] **Implementar HandoffGateway (WebSocket)**
   ```typescript
   // src/modules/handoff/handoff.gateway.ts
   import {
     WebSocketGateway,
     WebSocketServer,
     SubscribeMessage,
     ConnectedSocket,
     MessageBody,
   } from '@nestjs/websockets';
   import { Server, Socket } from 'socket.io';

   @WebSocketGateway({
     namespace: 'cockpit',
     cors: { origin: '*' }, // Configurar adequadamente em producao
   })
   export class HandoffGateway {
     @WebSocketServer()
     server: Server;

     /**
      * Operador conecta ao cockpit
      */
     async handleConnection(client: Socket) {
       const token = client.handshake.auth?.token;
       if (!token) {
         client.disconnect();
         return;
       }

       // Validar JWT e extrair tenantId + userId + role
       const user = await this.authService.validateToken(token);
       if (!user || !['OPERATOR', 'ADMIN', 'OWNER'].includes(user.role)) {
         client.emit('error', { message: 'Unauthorized: operator role required' });
         client.disconnect();
         return;
       }

       // Armazenar dados no socket
       client.data.tenantId = user.tenantId;
       client.data.userId = user.id;
       client.data.userName = user.name;

       // Entrar em rooms do tenant
       client.join(`tenant:${user.tenantId}:cockpit`);
       client.join(`operator:${user.id}`);

       // Enviar fila atual de handoffs pendentes
       const pendingHandoffs = await this.handoffService.getPending(user.tenantId);
       client.emit('handoff:queue', pendingHandoffs);

       // Notificar outros operadores que alguem entrou
       this.server
         .to(`tenant:${user.tenantId}:cockpit`)
         .emit('operator:online', { userId: user.id, name: user.name });

       this.logger.log({
         event: 'operator_connected',
         userId: user.id,
         tenantId: user.tenantId,
       });
     }

     /**
      * Operador aceita um handoff
      */
     @SubscribeMessage('handoff:accept')
     async handleAccept(
       @ConnectedSocket() client: Socket,
       @MessageBody() data: { handoffId: string },
     ) {
       const handoff = await this.handoffService.assign(
         data.handoffId,
         client.data.userId,
       );

       // Enviar historico completo da conversa para o operador
       const history = await this.sessionService.getRecentMessages(
         handoff.conversationId,
         50,
       );

       client.emit('handoff:assigned', {
         handoff,
         history,
       });
     }

     /**
      * Operador envia mensagem ao usuario
      */
     @SubscribeMessage('handoff:message')
     async handleOperatorMessage(
       @ConnectedSocket() client: Socket,
       @MessageBody() data: { conversationId: string; content: string },
     ) {
       // 1. Salvar mensagem como OUTBOUND
       await this.sessionService.saveMessage(
         data.conversationId,
         'OUTBOUND',
         data.content,
         { llmModel: 'human' },
       );

       // 2. Enviar via canal original (WhatsApp, WebChat, etc.)
       const conversation = await this.prisma.conversation.findUnique({
         where: { id: data.conversationId },
       });

       const channelService = this.channelRegistry.getService(conversation.channelId);
       await channelService.sendMessage(conversation.externalId, data.content);

       // 3. Confirmar envio para o operador
       client.emit('handoff:message_sent', {
         conversationId: data.conversationId,
         content: data.content,
         timestamp: new Date(),
       });
     }

     /**
      * Operador pede sugestao da IA
      */
     @SubscribeMessage('handoff:suggest')
     async handleSuggestionRequest(
       @ConnectedSocket() client: Socket,
       @MessageBody() data: { conversationId: string },
     ) {
       const history = await this.sessionService.getRecentMessages(
         data.conversationId,
         10,
       );

       const suggestion = await this.llmService.generateResponse(
         history,
         '[INTERNAL] Sugira uma resposta para o operador humano baseada no contexto da conversa.',
       );

       client.emit('handoff:suggestion', {
         conversationId: data.conversationId,
         suggestion: suggestion.content,
       });
     }

     /**
      * Operador resolve o handoff
      */
     @SubscribeMessage('handoff:resolve')
     async handleResolve(
       @ConnectedSocket() client: Socket,
       @MessageBody() data: {
         handoffId: string;
         resolution: string;
         returnToBot: boolean;
       },
     ) {
       const handoff = await this.handoffService.resolve({
         handoffId: data.handoffId,
         operatorId: client.data.userId,
         resolution: data.resolution,
         returnToBot: data.returnToBot,
       });

       client.emit('handoff:resolved', handoff);
     }

     /**
      * Notificar operadores de novo handoff
      */
     notifyNewHandoff(tenantId: string, handoff: any): void {
       this.server
         .to(`tenant:${tenantId}:cockpit`)
         .emit('handoff:new', handoff);
     }

     notifyHandoffAssigned(tenantId: string, handoff: any): void {
       this.server
         .to(`tenant:${tenantId}:cockpit`)
         .emit('handoff:taken', handoff);
     }

     notifyHandoffResolved(tenantId: string, handoff: any): void {
       this.server
         .to(`tenant:${tenantId}:cockpit`)
         .emit('handoff:completed', handoff);
     }
   }
   ```

2. [ ] **Criar REST API para o cockpit**
   ```typescript
   // src/modules/handoff/handoff.controller.ts
   @Controller('handoff')
   export class HandoffController {
     @Get('queue')
     async getQueue(@TenantId() tenantId: string) {
       return this.handoffService.getPending(tenantId);
     }

     @Get('active')
     async getActive(
       @TenantId() tenantId: string,
       @Query('operatorId') operatorId?: string,
     ) {
       return this.handoffService.getActive(tenantId, operatorId);
     }

     @Get('stats')
     async getStats(@TenantId() tenantId: string) {
       return this.handoffService.getStats(tenantId);
     }

     @Post(':id/assign')
     async assign(
       @Param('id') handoffId: string,
       @Body('operatorId') operatorId: string,
     ) {
       return this.handoffService.assign(handoffId, operatorId);
     }

     @Post(':id/resolve')
     async resolve(
       @Param('id') handoffId: string,
       @Body() dto: ResolveHandoffDto,
     ) {
       return this.handoffService.resolve({
         handoffId,
         operatorId: dto.operatorId,
         resolution: dto.resolution,
         returnToBot: dto.returnToBot,
       });
     }

     @Post('escalate')
     async manualEscalate(@Body() dto: ManualEscalateDto) {
       return this.handoffService.escalate({
         tenantId: dto.tenantId,
         conversationId: dto.conversationId,
         trigger: 'MANUAL_ESCALATION',
         reason: dto.reason,
       });
     }
   }
   ```

3. [ ] **Frontend: Cockpit UI (React)**
   ```
   packages/cockpit-ui/
   ├── src/
   │   ├── App.tsx
   │   ├── pages/
   │   │   └── CockpitPage.tsx
   │   ├── components/
   │   │   ├── HandoffQueue.tsx          # Lista de handoffs pendentes
   │   │   ├── ConversationPanel.tsx     # Chat com o usuario
   │   │   ├── HandoffCard.tsx           # Card individual de handoff
   │   │   ├── OperatorMessageInput.tsx  # Input do operador
   │   │   ├── AISuggestion.tsx          # Sugestao da IA
   │   │   ├── HandoffStats.tsx          # Metricas em tempo real
   │   │   └── SentimentBadge.tsx        # Badge visual de sentimento
   │   ├── hooks/
   │   │   ├── useSocket.ts             # Hook para WebSocket
   │   │   └── useHandoff.ts            # Hook para estado de handoffs
   │   └── services/
   │       └── socket.service.ts
   ├── package.json
   └── vite.config.ts
   ```

4. [ ] **Implementar HandoffQueue component**
   ```tsx
   // packages/cockpit-ui/src/components/HandoffQueue.tsx
   const HandoffQueue = () => {
     const { handoffs, acceptHandoff } = useHandoff();

     return (
       <div className="handoff-queue">
         <h2>Fila de Atendimento ({handoffs.length})</h2>
         {handoffs
           .sort((a, b) => a.priority - b.priority)
           .map(handoff => (
             <HandoffCard
               key={handoff.id}
               handoff={handoff}
               onAccept={() => acceptHandoff(handoff.id)}
             />
           ))}
       </div>
     );
   };
   ```

5. [ ] **Implementar ConversationPanel**
   ```tsx
   // packages/cockpit-ui/src/components/ConversationPanel.tsx
   const ConversationPanel = ({ handoff }: { handoff: HandoffRequest }) => {
     const { messages, sendMessage, requestSuggestion, suggestion } = useHandoff();

     return (
       <div className="conversation-panel">
         <div className="panel-header">
           <SentimentBadge score={handoff.sentimentScore} />
           <span>Trigger: {handoff.trigger}</span>
           <span>Prioridade: {handoff.priority}</span>
         </div>

         <div className="messages-list">
           {messages.map(msg => (
             <div key={msg.id} className={`message ${msg.direction}`}>
               <span className="sender">
                 {msg.direction === 'INBOUND' ? 'Cliente' : msg.llmModel === 'human' ? 'Operador' : 'IA'}
               </span>
               <p>{msg.content}</p>
               <time>{formatTime(msg.createdAt)}</time>
             </div>
           ))}
         </div>

         {suggestion && (
           <AISuggestion
             text={suggestion}
             onUse={(text) => sendMessage(text)}
             onDismiss={() => {}}
           />
         )}

         <OperatorMessageInput
           onSend={sendMessage}
           onRequestSuggestion={requestSuggestion}
         />

         <div className="panel-actions">
           <button onClick={() => resolveHandoff(false)}>
             Encerrar Conversa
           </button>
           <button onClick={() => resolveHandoff(true)}>
             Devolver para IA
           </button>
         </div>
       </div>
     );
   };
   ```

**Criterio de sucesso Dia 5-7**:
- WebSocket Gateway autenticado e funcionando
- Operadores recebendo notificacao de novos handoffs
- Operador consegue aceitar, conversar e resolver handoffs
- Sugestao de IA funcionando
- UI do cockpit renderizando fila e painel de conversa

---

### **Dia 8-9: SLA Timer + Mensagens Recebidas Durante Handoff**

**Objetivo**: Gerenciar tempo de espera e roteamento de mensagens durante handoff

**Tarefas**:

1. [ ] **Implementar HandoffQueueWorker (SLA)**
   ```typescript
   // src/modules/handoff/queue/handoff-queue.worker.ts
   @Processor('handoff')
   export class HandoffQueueWorker extends WorkerHost {
     async process(job: Job): Promise<void> {
       if (job.name === 'sla-check') {
         await this.handleSLACheck(job.data);
       }
     }

     private async handleSLACheck(data: { handoffId: string; tenantId: string }) {
       const handoff = await this.prisma.handoffRequest.findUnique({
         where: { id: data.handoffId },
       });

       if (!handoff || handoff.status !== 'PENDING') return;

       // SLA expirado — ninguem aceitou em 5 minutos
       const waitTimeMs = Date.now() - handoff.createdAt.getTime();
       const waitTimeMin = Math.round(waitTimeMs / 60000);

       this.logger.warn({
         event: 'handoff_sla_warning',
         handoffId: handoff.id,
         waitTimeMin,
       });

       // Opcao 1: Re-priorizar (subir prioridade)
       if (handoff.priority > 1) {
         await this.prisma.handoffRequest.update({
           where: { id: handoff.id },
           data: { priority: 1 }, // Maxima prioridade
         });

         // Notificar operadores novamente
         this.handoffGateway.notifyNewHandoff(data.tenantId, {
           ...handoff,
           priority: 1,
           slaWarning: true,
         });
       }

       // Opcao 2: Se > 15min, marcar como expired
       if (waitTimeMin >= 15) {
         await this.prisma.handoffRequest.update({
           where: { id: handoff.id },
           data: { status: 'EXPIRED' },
         });

         await this.prisma.conversation.update({
           where: { id: handoff.conversationId },
           data: { status: 'ACTIVE' }, // Devolver para IA
         });

         // Mensagem de desculpas
         await this.sendUserNotification(handoff.conversationId,
           'Desculpe pela espera. Nossos atendentes estao ocupados no momento. Vou continuar te ajudando. Se precisar de um humano novamente, e so pedir.'
         );
       } else {
         // Re-agendar verificacao para daqui 5 minutos
         await this.handoffQueue.add(
           'sla-check',
           data,
           {
             delay: 5 * 60 * 1000,
             jobId: `sla:${handoff.id}:${Date.now()}`,
           },
         );
       }
     }
   }
   ```

2. [ ] **Atualizar OrchestratorService para rotear mensagens durante handoff**
   ```typescript
   // No inicio do processInboundMessage():
   async processInboundMessage(message: NormalizedMessage): Promise<string> {
     const session = await this.sessionService.getOrCreateSession(
       message.channelId,
       message.externalId,
     );

     // NOVO: Verificar se conversa esta em handoff
     if (['WAITING_HUMAN', 'HUMAN_TAKEOVER'].includes(session.status)) {
       // Salvar mensagem normalmente (operador ve no cockpit)
       await this.sessionService.saveMessage(session.id, 'INBOUND', message.content);

       // Notificar operador via WebSocket
       this.handoffGateway.notifyNewMessage(session.tenantId, {
         conversationId: session.id,
         message: message.content,
         timestamp: new Date(),
       });

       if (session.status === 'WAITING_HUMAN') {
         return 'Sua mensagem foi recebida. Um atendente ira responder em breve.';
       }

       // Se HUMAN_TAKEOVER, nao responder (operador responde)
       return null; // Sinaliza para nao enviar resposta automatica
     }

     // ... fluxo normal de processamento IA ...
   }
   ```

**Criterio de sucesso Dia 8-9**:
- SLA timer re-priorizando handoffs nao atendidos
- Handoff expirado devolvendo conversa para IA apos 15min
- Mensagens durante handoff chegando ao cockpit em real-time
- IA nao respondendo quando operador esta atendendo

---

### **Dia 10-11: Metricas + Dashboard de Handoff**

**Objetivo**: Expor metricas de handoff e criar dashboard operacional

**Tarefas**:

1. [ ] **Implementar HandoffStatsService**
   ```typescript
   // src/modules/handoff/handoff-stats.service.ts
   @Injectable()
   export class HandoffStatsService {
     async getStats(tenantId: string, period: string = '24h'): Promise<HandoffStats> {
       const since = this.parsePeriod(period);

       const [total, byTrigger, avgWaitTime, avgResolutionTime, slaBreaches] =
         await Promise.all([
           this.prisma.handoffRequest.count({
             where: { tenantId, createdAt: { gte: since } },
           }),
           this.prisma.handoffRequest.groupBy({
             by: ['trigger'],
             where: { tenantId, createdAt: { gte: since } },
             _count: true,
           }),
           this.calculateAvgWaitTime(tenantId, since),
           this.calculateAvgResolutionTime(tenantId, since),
           this.prisma.handoffRequest.count({
             where: { tenantId, status: 'EXPIRED', createdAt: { gte: since } },
           }),
         ]);

       return {
         total,
         byTrigger: Object.fromEntries(byTrigger.map(t => [t.trigger, t._count])),
         avgWaitTimeSeconds: avgWaitTime,
         avgResolutionTimeSeconds: avgResolutionTime,
         slaBreaches,
         currentPending: await this.prisma.handoffRequest.count({
           where: { tenantId, status: 'PENDING' },
         }),
         currentActive: await this.prisma.handoffRequest.count({
           where: { tenantId, status: { in: ['ASSIGNED', 'IN_PROGRESS'] } },
         }),
       };
     }
   }
   ```

2. [ ] **Expor metricas Prometheus**
   ```typescript
   // Adicionar ao MetricsService existente
   public readonly handoffsTotal = new promClient.Counter({
     name: 'handoffs_total',
     help: 'Total handoff requests',
     labelNames: ['tenant', 'trigger', 'status'],
   });

   public readonly handoffWaitTime = new promClient.Histogram({
     name: 'handoff_wait_time_seconds',
     help: 'Time from handoff creation to operator assignment',
     labelNames: ['tenant'],
     buckets: [30, 60, 120, 300, 600, 900],
   });

   public readonly handoffResolutionTime = new promClient.Histogram({
     name: 'handoff_resolution_time_seconds',
     help: 'Time from operator assignment to resolution',
     labelNames: ['tenant'],
     buckets: [60, 120, 300, 600, 1200, 1800],
   });
   ```

**Criterio de sucesso Dia 10-11**:
- Endpoint `/handoff/stats` retornando metricas
- Prometheus coletando metricas de handoff
- Dashboard Grafana com painel de handoff

---

### **Dia 12-14: Testes + Documentacao**

**Objetivo**: Testes completos do sistema HITL

**Tarefas**:

1. [ ] **Testes de triggers**
   ```typescript
   describe('TriggerEvaluatorService', () => {
     it('should detect explicit request', () => {
       const result = evaluator.evaluate({
         message: 'Quero falar com um atendente',
         history: [],
       });
       expect(result.shouldHandoff).toBe(true);
       expect(result.trigger).toBe('EXPLICIT_REQUEST');
     });

     it('should detect low sentiment', () => {
       const result = evaluator.evaluate({
         message: 'Isso e ridiculo, nao funciona',
         history: [],
         llmSentimentScore: -0.8,
       });
       expect(result.shouldHandoff).toBe(true);
       expect(result.trigger).toBe('LOW_SENTIMENT');
     });

     it('should detect repetition loop', () => {
       const history = Array(4).fill(null).map(() => ({
         direction: 'INBOUND',
         content: 'como faco para cancelar meu plano',
       }));
       const result = evaluator.evaluate({
         message: 'como faco para cancelar meu plano',
         history,
       });
       expect(result.shouldHandoff).toBe(true);
       expect(result.trigger).toBe('REPETITION_LOOP');
     });

     it('should not handoff for normal conversation', () => {
       const result = evaluator.evaluate({
         message: 'Qual o horario de funcionamento?',
         history: [],
         llmSentimentScore: 0.3,
         llmConfidenceScore: 0.9,
       });
       expect(result.shouldHandoff).toBe(false);
     });
   });
   ```

2. [ ] **Testes E2E do fluxo completo**
   ```typescript
   describe('HITL Flow (E2E)', () => {
     it('should escalate frustrated user and allow operator takeover', async () => {
       // 1. Usuario envia mensagem frustrada
       await sendWebhook('Isso nao funciona! Quero falar com um humano!');

       // 2. Verificar handoff criado
       const handoff = await prisma.handoffRequest.findFirst({
         where: { trigger: 'EXPLICIT_REQUEST' },
       });
       expect(handoff).toBeDefined();
       expect(handoff.status).toBe('PENDING');

       // 3. Operador aceita
       await handoffService.assign(handoff.id, operatorId);

       // 4. Operador envia mensagem
       // ... (via WebSocket)

       // 5. Operador resolve e devolve para IA
       await handoffService.resolve({
         handoffId: handoff.id,
         operatorId,
         resolution: 'Problema resolvido',
         returnToBot: true,
       });

       // 6. Verificar que conversa voltou para ACTIVE
       const conversation = await prisma.conversation.findUnique({
         where: { id: handoff.conversationId },
       });
       expect(conversation.status).toBe('ACTIVE');
     });
   });
   ```

3. [ ] **Documentar sistema de handoff**
   - Guia do operador (como usar o cockpit)
   - Guia tecnico (como os triggers funcionam)
   - Configuracao de thresholds por tenant
   - Runbook de SLA e incidentes

**Criterio de sucesso Dia 12-14**:
- Testes de triggers passando (100%)
- Testes E2E do fluxo completo passando
- Documentacao completa
- Cobertura > 75%

---

## Estrutura de Codigo Final

```
omniware-ai-core/
├── apps/api/src/modules/
│   └── handoff/
│       ├── handoff.module.ts              (NOVO)
│       ├── handoff.service.ts             (NOVO)
│       ├── handoff.controller.ts          (NOVO)
│       ├── handoff.gateway.ts             (NOVO: WebSocket cockpit)
│       ├── handoff-stats.service.ts       (NOVO)
│       ├── triggers/
│       │   ├── trigger-evaluator.service.ts  (NOVO)
│       │   ├── sentiment-analyzer.service.ts (NOVO)
│       │   ├── confidence-scorer.service.ts  (NOVO)
│       │   └── explicit-detector.service.ts  (NOVO)
│       ├── queue/
│       │   └── handoff-queue.worker.ts    (NOVO: SLA timer)
│       └── dto/
│           ├── handoff-request.dto.ts     (NOVO)
│           ├── handoff-assign.dto.ts      (NOVO)
│           └── handoff-resolve.dto.ts     (NOVO)
│
├── packages/
│   └── cockpit-ui/                        (NOVO)
│       ├── src/
│       │   ├── App.tsx
│       │   ├── pages/
│       │   │   └── CockpitPage.tsx
│       │   ├── components/
│       │   │   ├── HandoffQueue.tsx
│       │   │   ├── ConversationPanel.tsx
│       │   │   ├── HandoffCard.tsx
│       │   │   ├── OperatorMessageInput.tsx
│       │   │   ├── AISuggestion.tsx
│       │   │   ├── HandoffStats.tsx
│       │   │   └── SentimentBadge.tsx
│       │   ├── hooks/
│       │   │   ├── useSocket.ts
│       │   │   └── useHandoff.ts
│       │   └── services/
│       │       └── socket.service.ts
│       └── package.json
│
└── test/
    ├── unit/
    │   ├── trigger-evaluator.spec.ts      (NOVO)
    │   ├── sentiment-analyzer.spec.ts     (NOVO)
    │   └── confidence-scorer.spec.ts      (NOVO)
    └── e2e/
        └── hitl-flow.e2e-spec.ts          (NOVO)
```

---

## Checklist de Prontidao

### Antes de Comecar
- [x] WebSocket gateway funcionando (Socket.io)
- [x] BullMQ configurado
- [x] Multitenant isolamento concluido
- [ ] Frontend framework instalado (React)
- [ ] Pelo menos 1 usuario com role OPERATOR cadastrado

### Ao Final
- [ ] 3 triggers de handoff funcionando (explicito, sentimento, confianca)
- [ ] HandoffService criando/gerenciando requests
- [ ] WebSocket cockpit autenticado e funcional
- [ ] Operador aceita, conversa e resolve handoffs
- [ ] IA sugere respostas para o operador
- [ ] Transicao bidirecional (IA -> Humano -> IA) com resumo
- [ ] SLA timer re-priorizando e expirando handoffs
- [ ] Mensagens durante handoff roteadas para cockpit
- [ ] Metricas de handoff expostas
- [ ] Cockpit UI funcional
- [ ] Testes passando
- [ ] Documentacao completa

### Metricas de Sucesso
- [ ] Deteccao de pedido explicito: > 95% recall
- [ ] Deteccao de frustacao: > 80% recall (com function calling)
- [ ] Tempo medio de aceite: < 2 minutos
- [ ] Tempo medio de resolucao: < 10 minutos
- [ ] SLA breaches: < 5%
- [ ] Cobertura de testes: > 75%

---

## Proximos Passos (HITL V2)

1. **Roteamento por skill** - Encaminhar para operador especializado no tema
2. **Treinamento supervisionado** - Correcoes humanas melhoram as respostas da IA
3. **App mobile** - Cockpit mobile para operadores
4. **Co-browsing** - Operador navega junto com o usuario
5. **Whisper mode** - IA sussurra sugestoes em tempo real para o operador
6. **Quality scoring** - Avaliar qualidade do atendimento humano

---

## Referencias

- [Socket.io Rooms](https://socket.io/docs/v4/rooms/)
- [NestJS WebSockets](https://docs.nestjs.com/websockets/gateways)
- [Sentiment Analysis Patterns](https://arxiv.org/abs/2305.14938)
- [HITL Best Practices](https://www.anthropic.com/research/human-in-the-loop)
- [Architecture](../docs/architecture.md) - Arquitetura do sistema
- [Backlog EPIC 8](../docs/backlog.md) - Cockpit Humano HITL
- [Security](../docs/security.md) - Autenticacao e RBAC

---

**Ultima atualizacao**: 2026-02-25
**Status**: Pronto para execucao
**Prioridade**: P2 (Medio-Alto)
**Dependencias**: Fase 3 Multitenant (P0) + Fase 3 Messaging (P1) concluidas
