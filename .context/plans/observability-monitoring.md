# Plano de Implementação - Observabilidade e Monitoramento Completo

> **Objetivo**: Implementar stack completa de observabilidade  
> **Timeline**: 6-8 dias  
> **Entrega**: Logs, métricas, traces e dashboards operacionais

---

## 🎯 Meta do Sistema de Observabilidade

Criar infraestrutura de **observabilidade completa** com:
- ✅ Logging estruturado (Pino + Loki)
- ✅ Métricas (Prometheus + Grafana)
- ✅ Distributed tracing (OpenTelemetry)
- ✅ Dashboards operacionais
- ✅ Alertas automatizados
- ✅ Health checks robustos

**Pilares de Observabilidade**:
1. **Logs**: O que aconteceu
2. **Metrics**: Como está performando
3. **Traces**: Por onde passou

---

## 📋 Pré-requisitos

### Infraestrutura
- [x] Grafana, Loki, Prometheus no docker-compose
- [ ] OpenTelemetry instalado (`pnpm add @opentelemetry/sdk-node`)
- [ ] Prom-client instalado (`pnpm add prom-client`)

### Conhecimento
- [ ] Conceitos de observabilidade
- [ ] PromQL básico
- [ ] LogQL básico

---

## 🗓 Cronograma Detalhado

### **Dia 1-2: Logging Estruturado** 📝

**Objetivo**: Implementar logs estruturados com correlação

**Tarefas**:

1. [ ] **Configurar Pino Logger**
   ```typescript
   // src/common/logger/logger.config.ts
   import pino from 'pino';
   
   export const logger = pino({
     level: process.env.LOG_LEVEL || 'info',
     formatters: {
       level: (label) => ({ level: label.toUpperCase() })
     },
     timestamp: pino.stdTimeFunctions.isoTime,
     base: {
       service: 'omniware-api',
       env: process.env.NODE_ENV
     },
     serializers: {
       req: pino.stdSerializers.req,
       res: pino.stdSerializers.res,
       err: pino.stdSerializers.err
     }
   });
   ```

2. [ ] **Criar LoggerModule custom**
   ```typescript
   @Module({})
   export class LoggerModule {
     static forRoot(): DynamicModule {
       return {
         module: LoggerModule,
         providers: [
           {
             provide: 'LOGGER',
             useValue: logger
           }
         ],
         exports: ['LOGGER']
       };
     }
   }
   ```

3. [ ] **Implementar Request ID middleware**
   ```typescript
   export class RequestIdMiddleware implements NestMiddleware {
     use(req: Request, res: Response, next: NextFunction) {
       const requestId = req.headers['x-request-id'] || uuidv4();
       req['requestId'] = requestId;
       res.setHeader('X-Request-ID', requestId);
       next();
     }
   }
   ```

4. [ ] **Criar Logging Interceptor**
   ```typescript
   @Injectable()
   export class LoggingInterceptor implements NestInterceptor {
     constructor(@Inject('LOGGER') private logger: pino.Logger) {}
     
     intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
       const req = context.switchToHttp().getRequest();
       const { method, url, body, requestId } = req;
       const startTime = Date.now();
       
       this.logger.info({
         event: 'request_start',
         requestId,
         method,
         url,
         body
       });
       
       return next.handle().pipe(
         tap({
           next: (data) => {
             const latency = Date.now() - startTime;
             this.logger.info({
               event: 'request_complete',
               requestId,
               method,
               url,
               latency,
               statusCode: 200
             });
           },
           error: (error) => {
             const latency = Date.now() - startTime;
             this.logger.error({
               event: 'request_error',
               requestId,
               method,
               url,
               latency,
               error: error.message,
               stack: error.stack
             });
           }
         })
       );
     }
   }
   ```

5. [ ] **Configurar Loki para agregação**
   ```yaml
   # infrastructure/docker/docker-compose.dev.yml
   loki:
     image: grafana/loki:latest
     ports:
       - "3100:3100"
     command: -config.file=/etc/loki/local-config.yaml
     volumes:
       - ./loki:/etc/loki
   ```

**Critério de sucesso Dia 1-2**:
- ✅ Logs estruturados sendo gerados
- ✅ Request ID correlacionando logs
- ✅ Loki agregando logs

---

### **Dia 3-4: Métricas com Prometheus** 📊

**Objetivo**: Expor métricas operacionais

**Tarefas**:

1. [ ] **Criar MetricsService**
   ```typescript
   import * as promClient from 'prom-client';
   
   @Injectable()
   export class MetricsService {
     private readonly register: promClient.Registry;
     
     // Contadores
     public readonly httpRequestsTotal: promClient.Counter;
     public readonly llmTokensTotal: promClient.Counter;
     public readonly messagesProcessedTotal: promClient.Counter;
     
     // Histogramas
     public readonly httpRequestDuration: promClient.Histogram;
     public readonly llmLatency: promClient.Histogram;
     
     // Gauges
     public readonly activeSessions: promClient.Gauge;
     public readonly activeWebsockets: promClient.Gauge;
     
     constructor() {
       this.register = new promClient.Registry();
       
       // Métricas default (CPU, memory, etc.)
       promClient.collectDefaultMetrics({ register: this.register });
       
       // HTTP Requests
       this.httpRequestsTotal = new promClient.Counter({
         name: 'http_requests_total',
         help: 'Total HTTP requests',
         labelNames: ['method', 'route', 'status'],
         registers: [this.register]
       });
       
       this.httpRequestDuration = new promClient.Histogram({
         name: 'http_request_duration_ms',
         help: 'HTTP request duration in ms',
         labelNames: ['method', 'route'],
         buckets: [10, 50, 100, 200, 500, 1000, 2000, 5000],
         registers: [this.register]
       });
       
       // LLM Metrics
       this.llmTokensTotal = new promClient.Counter({
         name: 'llm_tokens_total',
         help: 'Total LLM tokens consumed',
         labelNames: ['provider', 'model', 'type'], // type: input/output
         registers: [this.register]
       });
       
       this.llmLatency = new promClient.Histogram({
         name: 'llm_latency_ms',
         help: 'LLM request latency',
         labelNames: ['provider', 'model'],
         buckets: [100, 500, 1000, 2000, 5000, 10000],
         registers: [this.register]
       });
       
       // Messages
       this.messagesProcessedTotal = new promClient.Counter({
         name: 'messages_processed_total',
         help: 'Total messages processed',
         labelNames: ['channel', 'direction'], // direction: inbound/outbound
         registers: [this.register]
       });
       
       // Sessions
       this.activeSessions = new promClient.Gauge({
         name: 'active_sessions',
         help: 'Number of active sessions',
         registers: [this.register]
       });
     }
     
     getMetrics(): string {
       return this.register.metrics();
     }
   }
   ```

2. [ ] **Criar endpoint /metrics**
   ```typescript
   @Controller('metrics')
   export class MetricsController {
     constructor(private metricsService: MetricsService) {}
     
     @Get()
     getMetrics(): string {
       return this.metricsService.getMetrics();
     }
   }
   ```

3. [ ] **Instrumentar código**
   ```typescript
   // Exemplo no Orchestrator
   async processInboundMessage(message: NormalizedMessage): Promise<string> {
     const startTime = Date.now();
     
     this.metrics.messagesProcessedTotal.inc({
       channel: message.channel,
       direction: 'inbound'
     });
     
     try {
       const response = await this.llmService.chat(/* ... */);
       
       // Métricas LLM
       this.metrics.llmTokensTotal.inc({
         provider: 'openai',
         model: 'gpt-4',
         type: 'input'
       }, response.usage.promptTokens);
       
       this.metrics.llmTokensTotal.inc({
         provider: 'openai',
         model: 'gpt-4',
         type: 'output'
       }, response.usage.completionTokens);
       
       this.metrics.llmLatency.observe(
         { provider: 'openai', model: 'gpt-4' },
         Date.now() - startTime
       );
       
       return response.content;
     } catch (error) {
       // Log error
       throw error;
     }
   }
   ```

4. [ ] **Configurar Prometheus scraping**
   ```yaml
   # infrastructure/docker/prometheus/prometheus.yml
   scrape_configs:
     - job_name: 'omniware-api'
       scrape_interval: 15s
       static_configs:
         - targets: ['host.docker.internal:3000']
       metrics_path: '/metrics'
   ```

**Critério de sucesso Dia 3-4**:
- ✅ Endpoint /metrics exposto
- ✅ Prometheus coletando métricas
- ✅ Métricas de negócio sendo registradas

---

### **Dia 5-6: Distributed Tracing** 🔍

**Objetivo**: Rastrear requests através de múltiplos serviços

**Tarefas**:

1. [ ] **Configurar OpenTelemetry**
   ```typescript
   // src/common/tracing/tracing.config.ts
   import { NodeSDK } from '@opentelemetry/sdk-node';
   import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
   import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
   
   export const initTracing = () => {
     const sdk = new NodeSDK({
       serviceName: 'omniware-api',
       traceExporter: new JaegerExporter({
         endpoint: process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces'
       }),
       instrumentations: [
         getNodeAutoInstrumentations({
           '@opentelemetry/instrumentation-http': {},
           '@opentelemetry/instrumentation-express': {},
           '@opentelemetry/instrumentation-pg': {}
         })
       ]
     });
     
     sdk.start();
   };
   ```

2. [ ] **Instrumentar código manualmente**
   ```typescript
   import { trace, context } from '@opentelemetry/api';
   
   const tracer = trace.getTracer('omniware-orchestrator');
   
   async processInboundMessage(message: NormalizedMessage): Promise<string> {
     const span = tracer.startSpan('orchestrator.processInboundMessage');
     
     try {
       span.setAttribute('channel', message.channel);
       span.setAttribute('conversationId', message.conversationId);
       
       const session = await context.with(
         trace.setSpan(context.active(), span),
         () => this.sessionService.getOrCreateSession(/* ... */)
       );
       
       // ...
       
       span.setStatus({ code: SpanStatusCode.OK });
       return response;
     } catch (error) {
       span.recordException(error);
       span.setStatus({
         code: SpanStatusCode.ERROR,
         message: error.message
       });
       throw error;
     } finally {
       span.end();
     }
   }
   ```

3. [ ] **Adicionar Jaeger ao docker-compose**
   ```yaml
   jaeger:
     image: jaegertracing/all-in-one:latest
     ports:
       - "16686:16686"  # UI
       - "14268:14268"  # Collector
     environment:
       - COLLECTOR_ZIPKIN_HOST_PORT=:9411
   ```

**Critério de sucesso Dia 5-6**:
- ✅ Traces sendo coletados
- ✅ Jaeger UI mostrando traces
- ✅ Correlação entre requests

---

### **Dia 7: Dashboards Grafana** 📈

**Objetivo**: Criar dashboards operacionais

**Tarefas**:

1. [ ] **Criar dashboard de overview**
   - Requests por segundo
   - Latência P50, P95, P99
   - Taxa de erro
   - Sessões ativas

2. [ ] **Dashboard de LLM**
   - Tokens consumidos por modelo
   - Latência por provider
   - Custo estimado
   - Taxa de erro LLM

3. [ ] **Dashboard por canal**
   - Mensagens por canal
   - Latência por canal
   - Taxa de sucesso

4. [ ] **Exportar dashboards como JSON**
   ```bash
   # Salvar em infrastructure/grafana/dashboards/
   ```

**Critério de sucesso Dia 7**:
- ✅ Dashboards criados e funcionais
- ✅ Visualizações úteis
- ✅ Dashboards versionados

---

### **Dia 8: Alertas e Health Checks** 🚨

**Objetivo**: Configurar alertas e health checks

**Tarefas**:

1. [ ] **Implementar health check endpoint**
   ```typescript
   @Controller('health')
   export class HealthController {
     constructor(
       private prisma: PrismaService,
       private redis: RedisService
     ) {}
     
     @Get()
     async check(): Promise<HealthCheck> {
       const checks = await Promise.allSettled([
         this.checkDatabase(),
         this.checkRedis(),
         this.checkOpenAI()
       ]);
       
       return {
         status: checks.every(c => c.status === 'fulfilled') ? 'healthy' : 'unhealthy',
         timestamp: new Date(),
         checks: {
           database: checks[0].status === 'fulfilled',
           redis: checks[1].status === 'fulfilled',
           openai: checks[2].status === 'fulfilled'
         }
       };
     }
     
     private async checkDatabase(): Promise<boolean> {
       try {
         await this.prisma.$queryRaw`SELECT 1`;
         return true;
       } catch {
         return false;
       }
     }
   }
   ```

2. [ ] **Configurar alertas no Prometheus**
   ```yaml
   # infrastructure/prometheus/alerts.yml
   groups:
     - name: omniware
       rules:
         - alert: HighErrorRate
           expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
           for: 5m
           labels:
             severity: critical
           annotations:
             summary: "High error rate detected"
             
         - alert: HighLatency
           expr: histogram_quantile(0.95, http_request_duration_ms_bucket) > 2000
           for: 5m
           labels:
             severity: warning
           annotations:
             summary: "P95 latency above 2s"
   ```

3. [ ] **Documentar runbooks**
   ```markdown
   # Runbooks
   
   ## High Error Rate
   1. Check logs in Loki
   2. Investigate error patterns
   3. Check external dependencies
   
   ## High Latency
   1. Check database performance
   2. Check LLM provider status
   3. Investigate slow queries
   ```

**Critério de sucesso Dia 8**:
- ✅ Health check respondendo
- ✅ Alertas configurados
- ✅ Runbooks documentados

---

## ✅ Checklist de Prontidão

### Antes de Começar
- [x] Grafana, Loki, Prometheus rodando
- [ ] OpenTelemetry instalado
- [ ] Pino configurado

### Ao Final
- [ ] Logs estruturados funcionando
- [ ] Métricas sendo coletadas
- [ ] Traces visíveis no Jaeger
- [ ] Dashboards criados
- [ ] Alertas configurados
- [ ] Health checks OK

---

## 🚀 Próximos Passos

1. **Profiling**: Performance profiling contínuo
2. **Cost tracking**: Rastreamento de custos LLM
3. **User analytics**: Métricas de uso por tenant
4. **SLA monitoring**: Monitoramento de SLAs

---

**Última atualização**: 2026-01-17  
**Status**: Pronto para execução
