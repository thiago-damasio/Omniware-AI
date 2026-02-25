# Plano de Implementacao - Mensageria Assincrona e Escalabilidade (P1)

> **Objetivo**: Migrar processamento sincrono de webhooks para BullMQ workers com deduplicacao, rate limiting e backpressure
> **Timeline**: 7-10 dias
> **Entrega**: 1000 agentes ativos simultaneamente sem gargalo, zero mensagens duplicadas, fallback entre LLM providers

---

## Meta da Mensageria Assincrona

Criar um **pipeline de mensageria totalmente assincrono** que garante:
- Webhook retorna 200 OK em < 200ms (sem processar)
- Deduplicacao atomica de webhooks (WhatsApp reenvia ate 7x)
- Filas com prioridade por plano (ENTERPRISE > PRO > FREE)
- Rate limiting por tenant e por LLM provider
- Circuit breaker com fallback entre providers (OpenAI -> Anthropic -> Google)
- Dead Letter Queue para mensagens que falharam apos retentativas
- Metricas de fila expostas para autoscaling

**NAO FAZER nesta fase**:
- Kubernetes HPA (infraestrutura - sera feito em DevOps)
- Event sourcing completo (Kafka)
- Streaming de respostas LLM (SSE/WebSocket)
- Retry infinito (max 3 tentativas com backoff)

---

## Pre-requisitos

### Infraestrutura
- [x] Redis 7.x rodando (backend do BullMQ)
- [x] BullMQ instalado (`@nestjs/bullmq`, `bullmq`)
- [x] Fase 3 Multitenant concluida (tenant context disponivel)
- [ ] Bull Board instalado (`@bull-board/nestjs`, `@bull-board/api`) para monitoramento

### Conhecimento
- [ ] Familiaridade com BullMQ (jobs, workers, queues, events)
- [ ] Conceito de circuit breaker pattern
- [ ] Entendimento de rate limiting (sliding window / token bucket)
- [ ] Conceito de idempotencia e deduplicacao

---

## Cronograma Detalhado

### **Dia 1-2: Infraestrutura de Filas + Deduplicacao**

**Objetivo**: Criar filas base e migrar webhook para processamento assincrono

**Tarefas**:

1. [ ] **Instalar dependencias**
   ```bash
   cd omniware-ai-core/apps/api
   pnpm add @nestjs/bullmq bullmq
   pnpm add @bull-board/nestjs @bull-board/api @bull-board/express
   ```

2. [ ] **Criar modulo de filas**
   ```
   src/infrastructure/queue/
   ├── queue.module.ts
   ├── queues/
   │   ├── inbound.queue.ts
   │   ├── outbound.queue.ts
   │   ├── llm-completion.queue.ts
   │   └── skill-execution.queue.ts
   ├── workers/
   │   ├── inbound.worker.ts
   │   ├── outbound.worker.ts
   │   ├── llm-completion.worker.ts
   │   └── skill-execution.worker.ts
   ├── dedup/
   │   └── dedup.service.ts
   └── monitoring/
       └── bull-board.module.ts
   ```

3. [ ] **Configurar QueueModule**
   ```typescript
   // src/infrastructure/queue/queue.module.ts
   import { BullModule } from '@nestjs/bullmq';
   import { Module } from '@nestjs/common';

   @Module({
     imports: [
       BullModule.forRoot({
         connection: {
           host: process.env.REDIS_HOST || 'localhost',
           port: parseInt(process.env.REDIS_PORT || '6379'),
           password: process.env.REDIS_PASSWORD,
         },
         defaultJobOptions: {
           removeOnComplete: { count: 1000 },
           removeOnFail: { count: 5000 },
         },
       }),

       // Filas
       BullModule.registerQueue(
         {
           name: 'channel:inbound',
           defaultJobOptions: {
             attempts: 3,
             backoff: { type: 'exponential', delay: 1000 },
           },
         },
         {
           name: 'channel:outbound',
           defaultJobOptions: {
             attempts: 3,
             backoff: { type: 'exponential', delay: 2000 },
           },
         },
         {
           name: 'llm:completion',
           defaultJobOptions: {
             attempts: 2,
             backoff: { type: 'exponential', delay: 3000 },
             timeout: 30000, // 30s timeout para LLM
           },
         },
         {
           name: 'skill:execution',
           defaultJobOptions: {
             attempts: 2,
             timeout: 15000, // 15s timeout para skills
           },
         },
       ),
     ],
     exports: [BullModule],
   })
   export class QueueModule {}
   ```

4. [ ] **Implementar DeduplicationService**
   ```typescript
   // src/infrastructure/queue/dedup/dedup.service.ts
   import { Injectable, Logger } from '@nestjs/common';
   import { RedisService } from '../../cache/redis.service';

   @Injectable()
   export class DeduplicationService {
     private readonly logger = new Logger(DeduplicationService.name);
     private readonly DEFAULT_TTL = 300; // 5 minutos

     constructor(private redis: RedisService) {}

     /**
      * Tenta marcar um messageId como processado.
      * Retorna true se e a primeira vez (deve processar).
      * Retorna false se ja foi visto (duplicata).
      *
      * Usa SETNX (SET if Not eXists) - operacao atomica no Redis.
      */
     async isFirstOccurrence(
       channel: string,
       messageId: string,
       ttlSeconds: number = this.DEFAULT_TTL,
     ): Promise<boolean> {
       const key = `dedup:${channel}:${messageId}`;
       const result = await this.redis.set(key, '1', 'EX', ttlSeconds, 'NX');

       if (!result) {
         this.logger.debug(`Duplicate message ignored: ${channel}:${messageId}`);
         return false;
       }

       return true;
     }
   }
   ```

5. [ ] **Migrar WhatsAppController para enfileirar (nao processar)**
   ```typescript
   // src/modules/channels/whatsapp/whatsapp.controller.ts
   import { InjectQueue } from '@nestjs/bullmq';
   import { Queue } from 'bullmq';

   @Controller('webhooks')
   export class WhatsAppController {
     constructor(
       private whatsappService: WhatsAppService,
       private channelConfigService: ChannelConfigService,
       private dedupService: DeduplicationService,
       @InjectQueue('channel:inbound') private inboundQueue: Queue,
     ) {}

     @PublicRoute()
     @Post('whatsapp')
     async handleWebhook(@Body() payload: any, @Req() req: Request) {
       // 1. Validar assinatura (rapido, < 1ms)
       this.whatsappService.validateSignature(req);

       // 2. Extrair messageId para deduplicacao
       const message = payload.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
       if (!message) return; // Status update, ignorar

       // 3. Deduplicar (atomico, < 1ms)
       const isNew = await this.dedupService.isFirstOccurrence('whatsapp', message.id);
       if (!isNew) return;

       // 4. Resolver tenant (cache hit, < 1ms)
       const phoneNumberId = payload.entry[0].changes[0].value.metadata.phone_number_id;
       const tenantId = await this.channelConfigService.resolveTenant('whatsapp', phoneNumberId);
       if (!tenantId) {
         this.logger.warn(`No tenant for phoneNumberId: ${phoneNumberId}`);
         return;
       }

       // 5. Determinar prioridade pelo plano do tenant
       const priority = await this.getTenantPriority(tenantId);

       // 6. Enfileirar (< 1ms)
       await this.inboundQueue.add(
         'whatsapp-message',
         {
           tenantId,
           payload,
           channel: 'whatsapp',
           receivedAt: Date.now(),
         },
         {
           priority,
           jobId: `wa:${message.id}`, // Deduplicacao extra no BullMQ
         },
       );

       // 7. Retornar 200 OK imediatamente (< 200ms total)
     }

     private async getTenantPriority(tenantId: string): Promise<number> {
       // Menor numero = maior prioridade no BullMQ
       const cacheKey = `tenant-plan:${tenantId}`;
       let plan = await this.redis.get(cacheKey);

       if (!plan) {
         const tenant = await this.prisma.tenant.findUnique({
           where: { id: tenantId },
           select: { plan: true },
         });
         plan = tenant?.plan || 'FREE';
         await this.redis.set(cacheKey, plan, 'EX', 600); // Cache 10min
       }

       const priorities = { ENTERPRISE: 1, PRO: 5, FREE: 10 };
       return priorities[plan] || 10;
     }
   }
   ```

**Criterio de sucesso Dia 1-2**:
- Webhook retornando 200 em < 200ms
- Mensagens sendo enfileiradas no BullMQ
- Deduplicacao bloqueando reenvios do WhatsApp
- Prioridade baseada no plano do tenant

---

### **Dia 3-4: Workers de Processamento (Inbound + Outbound)**

**Objetivo**: Criar workers que processam mensagens das filas

**Tarefas**:

1. [ ] **Implementar InboundWorker**
   ```typescript
   // src/infrastructure/queue/workers/inbound.worker.ts
   import { Processor, WorkerHost } from '@nestjs/bullmq';
   import { Job } from 'bullmq';
   import { Logger } from '@nestjs/common';

   interface InboundJobData {
     tenantId: string;
     payload: any;
     channel: string;
     receivedAt: number;
   }

   @Processor('channel:inbound', {
     concurrency: 10, // 10 jobs simultaneos por worker
     limiter: {
       max: 100,    // Max 100 jobs
       duration: 60000, // por minuto (global)
     },
   })
   export class InboundWorker extends WorkerHost {
     private readonly logger = new Logger(InboundWorker.name);

     constructor(
       private orchestratorService: OrchestratorService,
       private channelRegistry: ChannelRegistryService,
       private tenantContext: TenantContextService,
     ) {
       super();
     }

     async process(job: Job<InboundJobData>): Promise<void> {
       const { tenantId, payload, channel, receivedAt } = job.data;
       const startTime = Date.now();
       const queueLatency = startTime - receivedAt;

       this.logger.log({
         event: 'inbound_job_start',
         jobId: job.id,
         tenantId,
         channel,
         queueLatencyMs: queueLatency,
       });

       // Setar contexto de tenant para este job
       this.tenantContext.setTenantId(tenantId);

       try {
         // 1. Normalizar mensagem via channel service
         const channelService = this.channelRegistry.getService(channel);
         const normalized = channelService.normalizeWebhook(payload);
         if (!normalized) return;

         normalized.tenantId = tenantId;

         // 2. Verificar TTL (descartar mensagens muito antigas)
         const messageAge = Date.now() - receivedAt;
         if (messageAge > 5 * 60 * 1000) { // 5 minutos
           this.logger.warn({
             event: 'inbound_job_expired',
             jobId: job.id,
             ageMs: messageAge,
           });
           return; // Descartar silenciosamente
         }

         // 3. Processar via Orchestrator
         const response = await this.orchestratorService.processInboundMessage(normalized);

         // 4. Enfileirar resposta no outbound
         await this.outboundQueue.add(
           `${channel}-response`,
           {
             tenantId,
             channel,
             to: normalized.externalId,
             content: response,
             inReplyTo: job.id,
           },
           {
             priority: job.opts.priority,
           },
         );

         const totalLatency = Date.now() - startTime;
         this.logger.log({
           event: 'inbound_job_complete',
           jobId: job.id,
           tenantId,
           totalLatencyMs: totalLatency,
         });
       } catch (error) {
         this.logger.error({
           event: 'inbound_job_error',
           jobId: job.id,
           tenantId,
           error: error.message,
           attempt: job.attemptsMade + 1,
         });
         throw error; // BullMQ faz retry automatico
       }
     }
   }
   ```

2. [ ] **Implementar OutboundWorker**
   ```typescript
   // src/infrastructure/queue/workers/outbound.worker.ts
   interface OutboundJobData {
     tenantId: string;
     channel: string;
     to: string;
     content: string;
     inReplyTo?: string;
   }

   @Processor('channel:outbound', {
     concurrency: 5,
     limiter: {
       max: 80,       // WhatsApp Cloud API: ~80 msg/s
       duration: 1000,
     },
   })
   export class OutboundWorker extends WorkerHost {
     async process(job: Job<OutboundJobData>): Promise<void> {
       const { tenantId, channel, to, content } = job.data;

       this.tenantContext.setTenantId(tenantId);

       try {
         const channelService = this.channelRegistry.getService(channel);

         // Buscar credenciais do canal para este tenant
         const config = await this.channelConfigService.getConfig(tenantId, channel);

         await channelService.sendMessage(to, content, config);

         this.logger.log({
           event: 'outbound_sent',
           jobId: job.id,
           tenantId,
           channel,
           to,
         });
       } catch (error) {
         this.logger.error({
           event: 'outbound_error',
           jobId: job.id,
           tenantId,
           channel,
           error: error.message,
           attempt: job.attemptsMade + 1,
         });

         // Se esgotou retentativas, mover para DLQ
         if (job.attemptsMade >= (job.opts.attempts ?? 3) - 1) {
           await this.deadLetterQueue.add('failed-outbound', {
             ...job.data,
             error: error.message,
             failedAt: new Date().toISOString(),
           });
         }

         throw error;
       }
     }
   }
   ```

3. [ ] **Criar ChannelRegistryService**
   ```typescript
   // src/modules/channels/channel-registry.service.ts
   @Injectable()
   export class ChannelRegistryService {
     private channels: Map<string, ChannelService> = new Map();

     constructor(
       private whatsappService: WhatsAppService,
       private webchatService: WebChatService,
     ) {
       this.channels.set('whatsapp', whatsappService);
       this.channels.set('webchat', webchatService);
     }

     getService(channel: string): ChannelService {
       const service = this.channels.get(channel);
       if (!service) {
         throw new Error(`Channel not registered: ${channel}`);
       }
       return service;
     }
   }
   ```

4. [ ] **Registrar Dead Letter Queue**
   ```typescript
   // Adicionar ao QueueModule
   BullModule.registerQueue({
     name: 'dead-letter',
     defaultJobOptions: {
       removeOnComplete: false, // Manter para analise
       removeOnFail: false,
     },
   }),
   ```

**Criterio de sucesso Dia 3-4**:
- InboundWorker processando mensagens da fila
- OutboundWorker enviando respostas
- Dead Letter Queue recebendo jobs que falharam
- Concorrencia configurada por worker

---

### **Dia 5-6: Rate Limiter + Circuit Breaker para LLM Providers**

**Objetivo**: Proteger contra rate limits de providers e falhas cascata

**Tarefas**:

1. [ ] **Criar modulo de resiliencia**
   ```
   src/modules/llm/resilience/
   ├── rate-limiter.service.ts
   ├── circuit-breaker.service.ts
   └── provider-health.service.ts
   ```

2. [ ] **Implementar LLMRateLimiterService**
   ```typescript
   // src/modules/llm/resilience/rate-limiter.service.ts
   import { Injectable, Logger } from '@nestjs/common';
   import { RedisService } from '../../../infrastructure/cache/redis.service';

   interface RateLimitConfig {
     provider: string;
     maxRequests: number;
     windowMs: number;
   }

   @Injectable()
   export class LLMRateLimiterService {
     private readonly logger = new Logger(LLMRateLimiterService.name);

     // Limites por provider (requests por janela)
     private readonly limits: RateLimitConfig[] = [
       { provider: 'openai', maxRequests: 8000, windowMs: 60000 },
       { provider: 'anthropic', maxRequests: 4000, windowMs: 60000 },
       { provider: 'google', maxRequests: 1500, windowMs: 60000 },
     ];

     constructor(private redis: RedisService) {}

     /**
      * Sliding window rate limiter usando Redis ZSET.
      * Retorna true se o request pode prosseguir.
      */
     async tryAcquire(provider: string): Promise<boolean> {
       const config = this.limits.find(l => l.provider === provider);
       if (!config) return true;

       const key = `rl:llm:${provider}`;
       const now = Date.now();
       const windowStart = now - config.windowMs;

       // Atomic: remover expirados + contar + adicionar
       const pipeline = this.redis.pipeline();
       pipeline.zremrangebyscore(key, 0, windowStart);
       pipeline.zcard(key);
       pipeline.zadd(key, now, `${now}:${Math.random()}`);
       pipeline.expire(key, Math.ceil(config.windowMs / 1000));

       const results = await pipeline.exec();
       const currentCount = results[1][1] as number;

       if (currentCount >= config.maxRequests) {
         this.logger.warn({
           event: 'llm_rate_limited',
           provider,
           currentCount,
           maxRequests: config.maxRequests,
         });
         return false;
       }

       return true;
     }

     /**
      * Tenta adquirir um slot no primeiro provider disponivel
      * da cadeia de fallback.
      */
     async acquireWithFallback(providers: string[]): Promise<string | null> {
       for (const provider of providers) {
         if (await this.tryAcquire(provider)) {
           return provider;
         }
       }
       return null;
     }
   }
   ```

3. [ ] **Implementar CircuitBreakerService**
   ```typescript
   // src/modules/llm/resilience/circuit-breaker.service.ts
   import { Injectable, Logger } from '@nestjs/common';
   import { RedisService } from '../../../infrastructure/cache/redis.service';

   /**
    * Estados do Circuit Breaker:
    * CLOSED   -> Funcionando normalmente, contando falhas
    * OPEN     -> Provider considerado indisponivel, pula direto para fallback
    * HALF_OPEN -> Testando se provider voltou (permite 1 request)
    */
   type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

   interface CircuitConfig {
     failureThreshold: number;  // Falhas para abrir o circuito
     recoveryTimeMs: number;    // Tempo em OPEN antes de testar HALF_OPEN
     successThreshold: number;  // Sucessos em HALF_OPEN para fechar
   }

   @Injectable()
   export class CircuitBreakerService {
     private readonly logger = new Logger(CircuitBreakerService.name);

     private readonly defaultConfig: CircuitConfig = {
       failureThreshold: 5,
       recoveryTimeMs: 30000,  // 30 segundos
       successThreshold: 2,
     };

     constructor(private redis: RedisService) {}

     async getState(provider: string): Promise<CircuitState> {
       const key = `cb:${provider}`;
       const data = await this.redis.hgetall(key);

       if (!data || !data.state) return 'CLOSED';

       // Se esta OPEN, verificar se ja passou o tempo de recovery
       if (data.state === 'OPEN') {
         const openedAt = parseInt(data.openedAt || '0');
         if (Date.now() - openedAt > this.defaultConfig.recoveryTimeMs) {
           await this.redis.hset(key, 'state', 'HALF_OPEN');
           return 'HALF_OPEN';
         }
       }

       return data.state as CircuitState;
     }

     async recordSuccess(provider: string): Promise<void> {
       const key = `cb:${provider}`;
       const state = await this.getState(provider);

       if (state === 'HALF_OPEN') {
         const successes = await this.redis.hincrby(key, 'halfOpenSuccesses', 1);
         if (successes >= this.defaultConfig.successThreshold) {
           // Recuperou! Fechar o circuito
           await this.redis.hmset(key, {
             state: 'CLOSED',
             failures: '0',
             halfOpenSuccesses: '0',
           });
           this.logger.log({
             event: 'circuit_closed',
             provider,
             message: 'Provider recovered',
           });
         }
       } else if (state === 'CLOSED') {
         // Resetar contador de falhas em sucesso
         await this.redis.hset(key, 'failures', '0');
       }
     }

     async recordFailure(provider: string): Promise<void> {
       const key = `cb:${provider}`;
       const state = await this.getState(provider);

       if (state === 'HALF_OPEN') {
         // Falhou no teste, voltar para OPEN
         await this.redis.hmset(key, {
           state: 'OPEN',
           openedAt: Date.now().toString(),
           halfOpenSuccesses: '0',
         });
         this.logger.warn({
           event: 'circuit_reopened',
           provider,
         });
         return;
       }

       if (state === 'CLOSED') {
         const failures = await this.redis.hincrby(key, 'failures', 1);
         if (failures >= this.defaultConfig.failureThreshold) {
           await this.redis.hmset(key, {
             state: 'OPEN',
             openedAt: Date.now().toString(),
           });
           this.logger.error({
             event: 'circuit_opened',
             provider,
             failures,
             message: `Provider marked as unavailable after ${failures} failures`,
           });
         }
       }
     }

     async isAvailable(provider: string): Promise<boolean> {
       const state = await this.getState(provider);
       return state !== 'OPEN';
     }
   }
   ```

4. [ ] **Integrar resiliencia no LLMService**
   ```typescript
   // Atualizar src/modules/llm/llm.service.ts
   @Injectable()
   export class LLMService {
     // Cadeia de fallback definida na configuracao do tenant
     private readonly defaultFallbackChain = ['openai', 'anthropic', 'google'];

     constructor(
       private providers: Map<string, LLMProvider>,
       private rateLimiter: LLMRateLimiterService,
       private circuitBreaker: CircuitBreakerService,
     ) {}

     async generateResponse(
       history: Message[],
       userMessage: string,
       options?: { preferredProvider?: string },
     ) {
       const chain = options?.preferredProvider
         ? [options.preferredProvider, ...this.defaultFallbackChain.filter(p => p !== options.preferredProvider)]
         : this.defaultFallbackChain;

       for (const providerName of chain) {
         // 1. Verificar circuit breaker
         if (!(await this.circuitBreaker.isAvailable(providerName))) {
           this.logger.warn(`Skipping ${providerName}: circuit OPEN`);
           continue;
         }

         // 2. Verificar rate limit
         if (!(await this.rateLimiter.tryAcquire(providerName))) {
           this.logger.warn(`Skipping ${providerName}: rate limited`);
           continue;
         }

         // 3. Tentar chamar o provider
         try {
           const provider = this.providers.get(providerName);
           if (!provider) continue;

           const response = await provider.chat(
             this.promptEngine.buildPrompt(history, userMessage),
           );

           await this.circuitBreaker.recordSuccess(providerName);

           return {
             ...response,
             provider: providerName,
           };
         } catch (error) {
           await this.circuitBreaker.recordFailure(providerName);
           this.logger.error({
             event: 'llm_provider_error',
             provider: providerName,
             error: error.message,
           });
           continue; // Tentar proximo provider
         }
       }

       // Todos os providers falharam
       throw new Error('All LLM providers unavailable');
     }
   }
   ```

5. [ ] **Implementar ProviderHealthService (monitoramento)**
   ```typescript
   // src/modules/llm/resilience/provider-health.service.ts
   @Injectable()
   export class ProviderHealthService {
     constructor(
       private circuitBreaker: CircuitBreakerService,
       private rateLimiter: LLMRateLimiterService,
     ) {}

     async getHealthStatus(): Promise<ProviderHealth[]> {
       const providers = ['openai', 'anthropic', 'google'];
       return Promise.all(
         providers.map(async (provider) => ({
           provider,
           circuitState: await this.circuitBreaker.getState(provider),
           isAvailable: await this.circuitBreaker.isAvailable(provider),
         })),
       );
     }
   }
   ```

**Criterio de sucesso Dia 5-6**:
- Rate limiter bloqueando requests acima do limite por provider
- Circuit breaker abrindo apos N falhas consecutivas
- Fallback chain funcionando (OpenAI cai -> usa Anthropic)
- Circuit breaker em HALF_OPEN testando recuperacao
- Health endpoint mostrando estado dos providers

---

### **Dia 7-8: Rate Limiting por Tenant + Metricas de Fila**

**Objetivo**: Limitar uso por plano e expor metricas para observabilidade

**Tarefas**:

1. [ ] **Implementar TenantRateLimiterService**
   ```typescript
   // src/modules/tenant/tenant-rate-limiter.service.ts
   @Injectable()
   export class TenantRateLimiterService {
     private readonly LIMITS = {
       FREE: { messagesPerMinute: 20, messagesPerDay: 500 },
       PRO: { messagesPerMinute: 100, messagesPerDay: 10000 },
       ENTERPRISE: { messagesPerMinute: 1000, messagesPerDay: 100000 },
     };

     constructor(private redis: RedisService) {}

     async checkLimit(tenantId: string, plan: string): Promise<{ allowed: boolean; remaining: number }> {
       const limits = this.LIMITS[plan] || this.LIMITS.FREE;
       const key = `rl:tenant:${tenantId}:min`;

       const current = await this.redis.incr(key);
       if (current === 1) {
         await this.redis.expire(key, 60);
       }

       const allowed = current <= limits.messagesPerMinute;
       return {
         allowed,
         remaining: Math.max(0, limits.messagesPerMinute - current),
       };
     }
   }
   ```

2. [ ] **Integrar rate limit no InboundWorker**
   ```typescript
   // Antes de processar, verificar limite do tenant
   const { allowed, remaining } = await this.tenantRateLimiter.checkLimit(
     tenantId,
     tenant.plan,
   );

   if (!allowed) {
     this.logger.warn({
       event: 'tenant_rate_limited',
       tenantId,
       plan: tenant.plan,
     });
     // Nao fazer retry - apenas dropar
     return;
   }
   ```

3. [ ] **Expor metricas de fila via Prometheus**
   ```typescript
   // src/infrastructure/queue/monitoring/queue-metrics.service.ts
   import { Injectable } from '@nestjs/common';
   import { InjectQueue } from '@nestjs/bullmq';
   import { Queue } from 'bullmq';
   import * as promClient from 'prom-client';

   @Injectable()
   export class QueueMetricsService {
     private readonly queueWaiting: promClient.Gauge;
     private readonly queueActive: promClient.Gauge;
     private readonly queueCompleted: promClient.Counter;
     private readonly queueFailed: promClient.Counter;
     private readonly jobDuration: promClient.Histogram;

     constructor(
       @InjectQueue('channel:inbound') private inboundQueue: Queue,
       @InjectQueue('channel:outbound') private outboundQueue: Queue,
       @InjectQueue('llm:completion') private llmQueue: Queue,
     ) {
       this.queueWaiting = new promClient.Gauge({
         name: 'bullmq_queue_waiting',
         help: 'Number of waiting jobs in queue',
         labelNames: ['queue'],
       });

       this.queueActive = new promClient.Gauge({
         name: 'bullmq_queue_active',
         help: 'Number of active jobs in queue',
         labelNames: ['queue'],
       });

       this.queueCompleted = new promClient.Counter({
         name: 'bullmq_jobs_completed_total',
         help: 'Total completed jobs',
         labelNames: ['queue'],
       });

       this.queueFailed = new promClient.Counter({
         name: 'bullmq_jobs_failed_total',
         help: 'Total failed jobs',
         labelNames: ['queue'],
       });

       this.jobDuration = new promClient.Histogram({
         name: 'bullmq_job_duration_ms',
         help: 'Job processing duration in ms',
         labelNames: ['queue'],
         buckets: [50, 100, 500, 1000, 2000, 5000, 10000, 30000],
       });

       // Coletar metricas a cada 15s
       setInterval(() => this.collectMetrics(), 15000);
     }

     private async collectMetrics() {
       const queues = [
         { name: 'channel:inbound', queue: this.inboundQueue },
         { name: 'channel:outbound', queue: this.outboundQueue },
         { name: 'llm:completion', queue: this.llmQueue },
       ];

       for (const { name, queue } of queues) {
         const waiting = await queue.getWaitingCount();
         const active = await queue.getActiveCount();
         this.queueWaiting.set({ queue: name }, waiting);
         this.queueActive.set({ queue: name }, active);
       }
     }
   }
   ```

4. [ ] **Configurar Bull Board para monitoramento visual**
   ```typescript
   // src/infrastructure/queue/monitoring/bull-board.module.ts
   import { BullBoardModule } from '@bull-board/nestjs';
   import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';

   @Module({
     imports: [
       BullBoardModule.forRoot({
         route: '/admin/queues',
         adapter: ExpressAdapter,
       }),
       BullBoardModule.forFeature({
         name: 'channel:inbound',
         adapter: BullMQAdapter,
       }),
       BullBoardModule.forFeature({
         name: 'channel:outbound',
         adapter: BullMQAdapter,
       }),
       BullBoardModule.forFeature({
         name: 'llm:completion',
         adapter: BullMQAdapter,
       }),
       BullBoardModule.forFeature({
         name: 'dead-letter',
         adapter: BullMQAdapter,
       }),
     ],
   })
   export class BullBoardConfigModule {}
   ```

**Criterio de sucesso Dia 7-8**:
- Rate limit por tenant funcionando (FREE: 20/min, PRO: 100/min)
- Metricas Prometheus expostas (`bullmq_queue_waiting`, etc.)
- Bull Board acessivel em `/admin/queues`
- Dashboard Grafana com metricas de fila

---

### **Dia 9-10: Testes + Documentacao**

**Objetivo**: Validar toda a pipeline assincrona com testes de carga

**Tarefas**:

1. [ ] **Testes de deduplicacao**
   ```typescript
   describe('DeduplicationService', () => {
     it('should accept first occurrence', async () => {
       const result = await dedupService.isFirstOccurrence('whatsapp', 'msg-123');
       expect(result).toBe(true);
     });

     it('should reject duplicate', async () => {
       await dedupService.isFirstOccurrence('whatsapp', 'msg-456');
       const result = await dedupService.isFirstOccurrence('whatsapp', 'msg-456');
       expect(result).toBe(false);
     });

     it('should accept after TTL expires', async () => {
       await dedupService.isFirstOccurrence('whatsapp', 'msg-789', 1); // 1s TTL
       await new Promise(resolve => setTimeout(resolve, 1100));
       const result = await dedupService.isFirstOccurrence('whatsapp', 'msg-789', 1);
       expect(result).toBe(true);
     });
   });
   ```

2. [ ] **Testes de circuit breaker**
   ```typescript
   describe('CircuitBreakerService', () => {
     it('should open after threshold failures', async () => {
       for (let i = 0; i < 5; i++) {
         await circuitBreaker.recordFailure('openai');
       }
       const state = await circuitBreaker.getState('openai');
       expect(state).toBe('OPEN');
     });

     it('should transition to HALF_OPEN after recovery time', async () => {
       // Simular passage de tempo no Redis
       const state = await circuitBreaker.getState('openai');
       expect(state).toBe('HALF_OPEN');
     });

     it('should close after success threshold in HALF_OPEN', async () => {
       await circuitBreaker.recordSuccess('openai');
       await circuitBreaker.recordSuccess('openai');
       const state = await circuitBreaker.getState('openai');
       expect(state).toBe('CLOSED');
     });
   });
   ```

3. [ ] **Teste de carga com k6 (simulando 1000 agentes)**
   ```javascript
   // tests/load/messaging-load.k6.js
   import http from 'k6/http';
   import { check, sleep } from 'k6';

   export const options = {
     stages: [
       { duration: '30s', target: 100 },   // Ramp up
       { duration: '2m', target: 1000 },    // Pico: 1000 VUs
       { duration: '30s', target: 0 },      // Ramp down
     ],
     thresholds: {
       http_req_duration: ['p(95)<500'],    // Webhook < 500ms P95
       http_req_failed: ['rate<0.01'],       // < 1% erros
     },
   };

   export default function () {
     const payload = JSON.stringify({
       entry: [{
         changes: [{
           value: {
             messages: [{
               id: `msg-${__VU}-${__ITER}-${Date.now()}`,
               from: `5511${String(__VU).padStart(9, '0')}`,
               text: { body: 'Teste de carga' },
             }],
             metadata: { phone_number_id: '111' },
           },
         }],
       }],
     });

     const res = http.post('http://localhost:3000/webhooks/whatsapp', payload, {
       headers: { 'Content-Type': 'application/json' },
     });

     check(res, {
       'status is 200': (r) => r.status === 200,
       'response time < 500ms': (r) => r.timings.duration < 500,
     });

     sleep(0.1);
   }
   ```

4. [ ] **Teste E2E do fluxo completo assincrono**
   ```typescript
   describe('Async Messaging Pipeline (E2E)', () => {
     it('should process message through full pipeline', async () => {
       // 1. Enviar webhook
       await request(app.getHttpServer())
         .post('/webhooks/whatsapp')
         .send(createWebhook({ text: 'Ola' }))
         .expect(200);

       // 2. Aguardar job ser processado (polling)
       await waitForJobCompletion('channel:inbound', 5000);

       // 3. Verificar que mensagem foi salva
       const messages = await prisma.message.findMany({
         where: { content: 'Ola' },
       });
       expect(messages.length).toBeGreaterThanOrEqual(1);

       // 4. Verificar que resposta foi enfileirada no outbound
       const outboundJobs = await outboundQueue.getCompleted();
       expect(outboundJobs.length).toBeGreaterThanOrEqual(1);
     });
   });
   ```

5. [ ] **Documentar arquitetura de filas**
   - Diagrama de fluxo atualizado
   - Configuracao de concorrencia por fila
   - Rate limits por plano
   - Procedimento de DLQ (como reprocessar jobs falhados)
   - Runbook de incidentes de fila

**Criterio de sucesso Dia 9-10**:
- Testes de deduplicacao passando
- Testes de circuit breaker passando
- Teste de carga k6 com 1000 VUs sem erros
- Webhook P95 < 500ms
- Documentacao completa

---

## Estrutura de Codigo Final

```
omniware-ai-core/apps/api/src/
├── infrastructure/
│   └── queue/
│       ├── queue.module.ts                  (NOVO)
│       ├── queues/
│       │   ├── inbound.queue.ts             (NOVO)
│       │   ├── outbound.queue.ts            (NOVO)
│       │   ├── llm-completion.queue.ts      (NOVO)
│       │   └── skill-execution.queue.ts     (NOVO)
│       ├── workers/
│       │   ├── inbound.worker.ts            (NOVO)
│       │   ├── outbound.worker.ts           (NOVO)
│       │   ├── llm-completion.worker.ts     (NOVO)
│       │   └── skill-execution.worker.ts    (NOVO)
│       ├── dedup/
│       │   └── dedup.service.ts             (NOVO)
│       └── monitoring/
│           ├── queue-metrics.service.ts     (NOVO)
│           └── bull-board.module.ts          (NOVO)
│
├── modules/
│   ├── llm/
│   │   ├── llm.service.ts                   (ATUALIZAR: fallback chain)
│   │   └── resilience/
│   │       ├── rate-limiter.service.ts      (NOVO)
│   │       ├── circuit-breaker.service.ts   (NOVO)
│   │       └── provider-health.service.ts   (NOVO)
│   │
│   ├── channels/
│   │   ├── channel-registry.service.ts      (NOVO)
│   │   └── whatsapp/
│   │       └── whatsapp.controller.ts       (ATUALIZAR: enfileirar)
│   │
│   └── tenant/
│       └── tenant-rate-limiter.service.ts   (NOVO)
│
└── test/
    ├── unit/
    │   ├── dedup.service.spec.ts            (NOVO)
    │   ├── circuit-breaker.spec.ts          (NOVO)
    │   └── rate-limiter.spec.ts             (NOVO)
    ├── e2e/
    │   └── async-pipeline.e2e-spec.ts       (NOVO)
    └── load/
        └── messaging-load.k6.js             (NOVO)
```

---

## Checklist de Prontidao

### Antes de Comecar
- [x] Redis 7.x rodando
- [x] BullMQ instalado
- [x] Multitenant isolamento concluido (Fase 3 P0)
- [ ] Bull Board instalado
- [ ] k6 instalado para testes de carga

### Ao Final
- [ ] Webhook retornando 200 em < 200ms
- [ ] Deduplicacao de mensagens funcionando
- [ ] Workers processando filas com concorrencia configurada
- [ ] Rate limit por tenant ativo
- [ ] Rate limit por LLM provider ativo
- [ ] Circuit breaker com fallback entre providers
- [ ] Dead Letter Queue recebendo jobs falhados
- [ ] Metricas Prometheus expostas
- [ ] Bull Board acessivel
- [ ] Teste de carga com 1000 VUs passando
- [ ] Documentacao completa

### Metricas de Sucesso
- [ ] Webhook P95: < 500ms
- [ ] Job processing P95: < 5s (incluindo LLM)
- [ ] Taxa de duplicatas processadas: 0%
- [ ] Taxa de jobs no DLQ: < 0.1%
- [ ] Fallback entre providers: funcionando em < 100ms
- [ ] Cobertura de testes: > 75%

---

## Proximos Passos (Pos Mensageria Assincrona)

1. **Kubernetes HPA** - Autoscaling baseado em queue depth (DevOps)
2. **Streaming LLM** - SSE para WebChat com respostas incrementais
3. **Event sourcing leve** - Publicar eventos de conversacao para analytics
4. **Graceful shutdown** - Workers terminam jobs em andamento antes de parar
5. **Job scheduling** - Mensagens agendadas (templates WhatsApp)

---

## Referencias

- [BullMQ Documentation](https://docs.bullmq.io/)
- [NestJS BullMQ](https://docs.nestjs.com/techniques/queues)
- [Circuit Breaker Pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)
- [Rate Limiting with Redis](https://redis.io/glossary/rate-limiting/)
- [k6 Load Testing](https://k6.io/docs/)
- [Data Flow](../docs/data-flow.md) - Fluxo de dados do sistema
- [Tech Decisions ADR](../docs/tech-decisions-adr.md) - Decisoes tecnicas

---

**Ultima atualizacao**: 2026-02-25
**Status**: Pronto para execucao
**Prioridade**: P1 (Alto)
**Dependencia**: Fase 3 Multitenant Isolation (P0) concluida
