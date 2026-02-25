# Plano de Implementacao - Isolamento Multitenant (P0)

> **Objetivo**: Implementar isolamento completo de dados por tenant em 3 camadas (Guard, Prisma Middleware, RLS)
> **Timeline**: 7-10 dias
> **Entrega**: Nenhuma query do Agente A do Cliente 1 acessa dados do Cliente 2, mesmo em caso de bug na aplicacao

---

## Meta do Isolamento Multitenant

Criar um **sistema de isolamento em 3 camadas** que garante:
- Extracao automatica de `tenantId` do JWT em todo request
- Injecao automatica de filtro `tenant_id` em todas as queries Prisma
- Row-Level Security (RLS) no PostgreSQL como defesa em profundidade
- Namespace por tenant no Redis (sessoes, cache, filas)
- Segregacao de storage por tenant no S3

**NAO FAZER nesta fase**:
- Banco de dados separado por tenant (shared-db e suficiente ate ~100 tenants)
- Schema-per-tenant no PostgreSQL
- Migrar para Qdrant ou outro vector store dedicado
- Billing/metering por tenant (EPIC 12)

---

## Pre-requisitos

### Infraestrutura
- [x] PostgreSQL 16 com pgvector instalado
- [x] Redis 7.x rodando
- [x] Schema Prisma com `tenantId` nas entidades principais
- [ ] Role separada no PostgreSQL para a aplicacao (nao usar superuser)
- [ ] Pelo menos 1 tenant e 1 user cadastrados para teste

### Banco de Dados
- [ ] Verificar que todas as tabelas com dados de tenant possuem coluna `tenant_id`
- [ ] Verificar que a tabela `messages` **recebe** coluna `tenant_id` (nao possui hoje)

### Conhecimento
- [ ] Familiaridade com NestJS Guards, Interceptors e Middleware
- [ ] Entendimento de Prisma Client Extensions / Middleware
- [ ] Conceito de Row-Level Security no PostgreSQL
- [ ] Entendimento de JWT payload (campo `tenantId`)

---

## Cronograma Detalhado

### **Dia 1-2: Schema + Migration + Role PostgreSQL**

**Objetivo**: Preparar o banco de dados para isolamento real

**Tarefas**:

1. [ ] **Adicionar `tenantId` na tabela `messages`**
   ```prisma
   model Message {
     id              String       @id @default(uuid())
     conversationId  String       @map("conversation_id")
     conversation    Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
     tenantId        String       @map("tenant_id")
     tenant          Tenant       @relation(fields: [tenantId], references: [id])
     direction       Direction
     contentType     ContentType  @default(TEXT)
     content         String       @db.Text
     rawPayload      Json?        @map("raw_payload")
     llmModel        String?      @map("llm_model")
     llmTokensIn     Int?         @map("llm_tokens_in")
     llmTokensOut    Int?         @map("llm_tokens_out")
     latencyMs       Int?         @map("latency_ms")
     createdAt       DateTime     @default(now()) @map("created_at")

     skillExecutions SkillExecution[]

     @@index([conversationId, createdAt])
     @@index([tenantId, createdAt])
     @@map("messages")
   }
   ```

2. [ ] **Criar migration para popular `tenant_id` em messages existentes**
   ```sql
   -- Migration: add_tenant_id_to_messages.sql

   -- 1. Adicionar coluna (nullable primeiro)
   ALTER TABLE messages ADD COLUMN tenant_id UUID;

   -- 2. Popular a partir da conversation
   UPDATE messages m
   SET tenant_id = c.tenant_id
   FROM conversations c
   WHERE m.conversation_id = c.id;

   -- 3. Tornar NOT NULL
   ALTER TABLE messages ALTER COLUMN tenant_id SET NOT NULL;

   -- 4. Adicionar FK
   ALTER TABLE messages
     ADD CONSTRAINT messages_tenant_id_fkey
     FOREIGN KEY (tenant_id) REFERENCES tenants(id);

   -- 5. Criar indice
   CREATE INDEX messages_tenant_id_created_at_idx
     ON messages (tenant_id, created_at);
   ```

3. [ ] **Criar role dedicada para a aplicacao**
   ```sql
   -- init-scripts/02-create-app-role.sql

   -- Role para a aplicacao (NAO e superuser)
   CREATE ROLE omniware_app LOGIN PASSWORD 'CHANGE_ME_IN_SECRETS_MANAGER';

   -- Permissoes basicas
   GRANT CONNECT ON DATABASE omniware TO omniware_app;
   GRANT USAGE ON SCHEMA public TO omniware_app;
   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO omniware_app;
   GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO omniware_app;

   -- Permissoes futuras
   ALTER DEFAULT PRIVILEGES IN SCHEMA public
     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO omniware_app;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public
     GRANT USAGE, SELECT ON SEQUENCES TO omniware_app;
   ```

4. [ ] **Habilitar RLS em todas as tabelas com tenant_id**
   ```sql
   -- Migration: enable_rls.sql

   -- Habilitar RLS
   ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
   ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
   ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
   ALTER TABLE skill_executions ENABLE ROW LEVEL SECURITY;
   ALTER TABLE knowledge_chunks ENABLE ROW LEVEL SECURITY;
   ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

   -- Policies de isolamento
   CREATE POLICY tenant_isolation_conversations ON conversations
     FOR ALL TO omniware_app
     USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

   CREATE POLICY tenant_isolation_messages ON messages
     FOR ALL TO omniware_app
     USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

   CREATE POLICY tenant_isolation_skills ON skills
     FOR ALL TO omniware_app
     USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

   CREATE POLICY tenant_isolation_skill_executions ON skill_executions
     FOR ALL TO omniware_app
     USING (
       skill_id IN (
         SELECT id FROM skills
         WHERE tenant_id = current_setting('app.current_tenant_id', true)::uuid
       )
     );

   CREATE POLICY tenant_isolation_knowledge ON knowledge_chunks
     FOR ALL TO omniware_app
     USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

   CREATE POLICY tenant_isolation_audit ON audit_logs
     FOR ALL TO omniware_app
     USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

   -- IMPORTANTE: tabelas SEM tenant_id (tenants, users, system_settings)
   -- nao recebem RLS - isolamento e feito na camada de aplicacao
   ```

**Criterio de sucesso Dia 1-2**:
- Migration aplicada com sucesso
- Tabela `messages` com coluna `tenant_id` populada
- RLS habilitado em todas as tabelas com `tenant_id`
- Role `omniware_app` criada e testada

---

### **Dia 3-4: TenantContext + Guard + Decorator (NestJS)**

**Objetivo**: Extrair tenantId do JWT e propagar por todo o request lifecycle

**Tarefas**:

1. [ ] **Criar modulo `tenant`**
   ```
   src/modules/tenant/
   ├── tenant.module.ts
   ├── tenant.guard.ts
   ├── tenant.decorator.ts
   ├── tenant-context.service.ts
   ├── tenant-context.middleware.ts
   └── dto/
       └── tenant-context.dto.ts
   ```

2. [ ] **Implementar TenantContextService (REQUEST-scoped)**
   ```typescript
   // src/modules/tenant/tenant-context.service.ts
   import { Injectable, Scope } from '@nestjs/common';

   @Injectable({ scope: Scope.REQUEST })
   export class TenantContextService {
     private _tenantId: string;

     get tenantId(): string {
       if (!this._tenantId) {
         throw new Error('TenantContext not initialized. Ensure TenantGuard is applied.');
       }
       return this._tenantId;
     }

     setTenantId(tenantId: string): void {
       this._tenantId = tenantId;
     }
   }
   ```

3. [ ] **Implementar TenantGuard**
   ```typescript
   // src/modules/tenant/tenant.guard.ts
   import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
   import { TenantContextService } from './tenant-context.service';

   @Injectable()
   export class TenantGuard implements CanActivate {
     constructor(private tenantContext: TenantContextService) {}

     canActivate(context: ExecutionContext): boolean {
       const request = context.switchToHttp().getRequest();

       // 1. Extrair do JWT (autenticado)
       const tenantId = request.user?.tenantId;

       // 2. Fallback: header X-Tenant-ID (para webhooks autenticados por assinatura)
       const headerTenantId = request.headers['x-tenant-id'];

       const resolvedTenantId = tenantId || headerTenantId;

       if (!resolvedTenantId) {
         throw new ForbiddenException('Tenant context required. Provide JWT or X-Tenant-ID header.');
       }

       // Validar formato UUID
       const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
       if (!uuidRegex.test(resolvedTenantId)) {
         throw new ForbiddenException('Invalid tenant ID format.');
       }

       this.tenantContext.setTenantId(resolvedTenantId);
       return true;
     }
   }
   ```

4. [ ] **Criar decorator @TenantId()**
   ```typescript
   // src/modules/tenant/tenant.decorator.ts
   import { createParamDecorator, ExecutionContext } from '@nestjs/common';

   export const TenantId = createParamDecorator(
     (data: unknown, ctx: ExecutionContext): string => {
       const request = ctx.switchToHttp().getRequest();
       return request.user?.tenantId || request.headers['x-tenant-id'];
     },
   );
   ```

5. [ ] **Criar TenantModule global**
   ```typescript
   // src/modules/tenant/tenant.module.ts
   import { Global, Module } from '@nestjs/common';
   import { TenantContextService } from './tenant-context.service';
   import { TenantGuard } from './tenant.guard';

   @Global()
   @Module({
     providers: [TenantContextService, TenantGuard],
     exports: [TenantContextService, TenantGuard],
   })
   export class TenantModule {}
   ```

6. [ ] **Aplicar TenantGuard globalmente no AppModule**
   ```typescript
   // src/app.module.ts
   import { APP_GUARD } from '@nestjs/core';
   import { TenantGuard } from './modules/tenant/tenant.guard';

   @Module({
     providers: [
       {
         provide: APP_GUARD,
         useClass: TenantGuard,
       },
     ],
   })
   export class AppModule {}
   ```

7. [ ] **Criar decorator @PublicRoute() para rotas sem tenant**
   ```typescript
   // src/common/decorators/public-route.decorator.ts
   import { SetMetadata } from '@nestjs/common';
   export const IS_PUBLIC_KEY = 'isPublic';
   export const PublicRoute = () => SetMetadata(IS_PUBLIC_KEY, true);
   ```

   ```typescript
   // Atualizar TenantGuard para respeitar @PublicRoute()
   canActivate(context: ExecutionContext): boolean {
     const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
       context.getHandler(),
       context.getClass(),
     ]);
     if (isPublic) return true;

     // ... logica de tenant
   }
   ```

8. [ ] **Marcar rotas publicas existentes**
   ```typescript
   // No WhatsAppController (webhook recebe sem JWT)
   @PublicRoute()
   @Get('whatsapp')
   async verifyWebhook() { /* ... */ }

   @PublicRoute()
   @Post('whatsapp')
   async handleWebhook() { /* ... */ }

   // No HealthController
   @PublicRoute()
   @Get('health')
   async check() { /* ... */ }
   ```

**Criterio de sucesso Dia 3-4**:
- TenantGuard bloqueando requests sem `tenantId`
- Decorator `@TenantId()` funcionando nos controllers
- Rotas publicas (webhooks, health) acessiveis sem tenant
- TenantContextService propagando tenantId para services

---

### **Dia 5-6: Prisma Tenant Middleware + RLS Integration**

**Objetivo**: Injecao automatica de filtro tenant em todas as queries

**Tarefas**:

1. [ ] **Criar PrismaTenantService (substitui PrismaService)**
   ```typescript
   // src/infrastructure/database/prisma-tenant.service.ts
   import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
   import { PrismaClient, Prisma } from '@prisma/client';
   import { TenantContextService } from '../../modules/tenant/tenant-context.service';

   @Injectable()
   export class PrismaTenantService extends PrismaClient
     implements OnModuleInit, OnModuleDestroy
   {
     constructor(private tenantContext: TenantContextService) {
       super();
     }

     async onModuleInit() {
       await this.$connect();

       // Middleware: injetar tenant_id automaticamente
       this.$use(this.createTenantMiddleware());
     }

     async onModuleDestroy() {
       await this.$disconnect();
     }

     private createTenantMiddleware(): Prisma.Middleware {
       const TENANT_MODELS = [
         'Conversation',
         'Message',
         'Skill',
         'KnowledgeChunk',
         'AuditLog',
       ];

       return async (params, next) => {
         // Pular se nao e um modelo com tenant
         if (!params.model || !TENANT_MODELS.includes(params.model)) {
           return next(params);
         }

         let tenantId: string;
         try {
           tenantId = this.tenantContext.tenantId;
         } catch {
           // Contexto sem tenant (job de background, migration, etc.)
           return next(params);
         }

         // SET LOCAL para RLS (defense-in-depth)
         await this.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;

         // READS: injetar tenantId no WHERE
         const readActions = ['findMany', 'findFirst', 'findUnique', 'count', 'aggregate', 'groupBy'];
         if (readActions.includes(params.action)) {
           if (!params.args) params.args = {};
           if (!params.args.where) params.args.where = {};
           params.args.where.tenantId = tenantId;
         }

         // WRITES: injetar tenantId no data
         if (params.action === 'create') {
           if (!params.args) params.args = {};
           if (!params.args.data) params.args.data = {};
           params.args.data.tenantId = tenantId;
         }

         if (params.action === 'createMany') {
           if (params.args?.data && Array.isArray(params.args.data)) {
             params.args.data = params.args.data.map((item: any) => ({
               ...item,
               tenantId,
             }));
           }
         }

         // UPDATES / DELETES: injetar tenantId no WHERE
         const writeActions = ['update', 'updateMany', 'delete', 'deleteMany'];
         if (writeActions.includes(params.action)) {
           if (!params.args) params.args = {};
           if (!params.args.where) params.args.where = {};
           params.args.where.tenantId = tenantId;
         }

         return next(params);
       };
     }
   }
   ```

2. [ ] **Atualizar DatabaseModule para usar PrismaTenantService**
   ```typescript
   // src/infrastructure/database/database.module.ts
   import { Global, Module } from '@nestjs/common';
   import { PrismaTenantService } from './prisma-tenant.service';

   @Global()
   @Module({
     providers: [
       {
         provide: 'PrismaService',
         useClass: PrismaTenantService,
       },
     ],
     exports: ['PrismaService'],
   })
   export class DatabaseModule {}
   ```

3. [ ] **Criar funcao SQL helper para set_config**
   ```sql
   -- Migration: create_set_tenant_function.sql
   CREATE OR REPLACE FUNCTION set_tenant_context(p_tenant_id uuid)
   RETURNS void AS $$
   BEGIN
     PERFORM set_config('app.current_tenant_id', p_tenant_id::text, true);
   END;
   $$ LANGUAGE plpgsql;
   ```

4. [ ] **Atualizar SessionService para propagar tenantId**
   ```typescript
   // Atualizar session.service.ts
   async findOrCreateConversation(
     channelId: string,
     externalId: string,
   ) {
     // tenantId agora e injetado automaticamente pelo Prisma middleware
     // NAO precisa mais do defaultTenantId
     const existing = await this.prisma.conversation.findFirst({
       where: { channelId, externalId },
     });

     if (existing) return existing;

     return this.prisma.conversation.create({
       data: {
         channelId,
         externalId,
         status: 'ACTIVE',
       },
     });
   }
   ```

5. [ ] **Atualizar OrchestratorService para incluir tenantId**
   ```typescript
   // Atualizar NormalizedMessage
   export interface NormalizedMessage {
     tenantId: string;
     channelId: string;
     externalId: string;
     content: string;
     contentType: 'TEXT' | 'IMAGE' | 'AUDIO' | 'DOCUMENT' | 'LOCATION';
     messageId?: string;
     timestamp?: Date;
   }
   ```

**Criterio de sucesso Dia 5-6**:
- Todas as queries Prisma incluem filtro `tenant_id` automaticamente
- Nenhum service precisa passar `tenantId` manualmente para queries
- SET LOCAL `app.current_tenant_id` sendo chamado antes de cada query
- `SessionService` nao usa mais `defaultTenantId`

---

### **Dia 7: Redis Namespace + WhatsApp Tenant Mapping**

**Objetivo**: Isolar cache/sessoes por tenant e mapear numeros WhatsApp para tenants

**Tarefas**:

1. [ ] **Atualizar RedisService com prefixo por tenant**
   ```typescript
   // src/infrastructure/cache/redis-tenant.service.ts
   import { Injectable } from '@nestjs/common';
   import { RedisService } from './redis.service';
   import { TenantContextService } from '../../modules/tenant/tenant-context.service';

   @Injectable()
   export class RedisTenantService {
     constructor(
       private redis: RedisService,
       private tenantContext: TenantContextService,
     ) {}

     private prefixKey(key: string): string {
       return `t:${this.tenantContext.tenantId}:${key}`;
     }

     async get(key: string): Promise<string | null> {
       return this.redis.get(this.prefixKey(key));
     }

     async set(key: string, value: string, ttl?: number): Promise<void> {
       if (ttl) {
         await this.redis.set(this.prefixKey(key), value, 'EX', ttl);
       } else {
         await this.redis.set(this.prefixKey(key), value);
       }
     }

     async del(key: string): Promise<void> {
       await this.redis.del(this.prefixKey(key));
     }

     async hset(key: string, field: string, value: string): Promise<void> {
       await this.redis.hset(this.prefixKey(key), field, value);
     }

     async hgetall(key: string): Promise<Record<string, string>> {
       return this.redis.hgetall(this.prefixKey(key));
     }
   }
   ```

2. [ ] **Atualizar SessionService para usar RedisTenantService**
   ```typescript
   // Cache key muda de:
   //   session:{conversationId}
   // Para (via RedisTenantService):
   //   t:{tenantId}:session:{conversationId}

   async cacheSession(conversationId: string, data: any) {
     // RedisTenantService adiciona prefixo automaticamente
     await this.redisTenant.set(
       `session:${conversationId}`,
       JSON.stringify(data),
       this.SESSION_TTL,
     );
   }
   ```

3. [ ] **Criar tabela de mapeamento WhatsApp -> Tenant**
   ```prisma
   model ChannelConfig {
     id              String   @id @default(uuid())
     tenantId        String   @map("tenant_id")
     tenant          Tenant   @relation(fields: [tenantId], references: [id])
     channel         String   // "whatsapp", "webchat", "instagram"
     externalId      String   @map("external_id") // phoneNumberId para WhatsApp
     accessToken     String?  @map("access_token") // token encriptado
     webhookSecret   String?  @map("webhook_secret")
     settings        Json     @default("{}")
     isActive        Boolean  @default(true) @map("is_active")
     createdAt       DateTime @default(now()) @map("created_at")
     updatedAt       DateTime @updatedAt @map("updated_at")

     @@unique([channel, externalId])
     @@index([tenantId, channel])
     @@map("channel_configs")
   }
   ```

4. [ ] **Criar ChannelConfigService para resolver tenant**
   ```typescript
   // src/modules/channels/channel-config.service.ts
   @Injectable()
   export class ChannelConfigService {
     constructor(private prisma: PrismaService) {}

     // Cache em Redis por 5 minutos (lookup frequente)
     async resolveTenant(channel: string, externalId: string): Promise<string | null> {
       const cacheKey = `channel-config:${channel}:${externalId}`;
       const cached = await this.redis.get(cacheKey);
       if (cached) return cached;

       const config = await this.prisma.channelConfig.findUnique({
         where: {
           channel_externalId: { channel, externalId },
         },
         select: { tenantId: true },
       });

       if (config) {
         await this.redis.set(cacheKey, config.tenantId, 'EX', 300);
       }

       return config?.tenantId ?? null;
     }
   }
   ```

5. [ ] **Atualizar WhatsAppController para resolver tenant via webhook**
   ```typescript
   // O webhook nao tem JWT, entao precisa resolver tenant pelo phoneNumberId
   @PublicRoute()
   @Post('whatsapp')
   async handleWebhook(@Body() payload: any, @Req() req: Request) {
     // 1. Validar assinatura (ja existente)
     this.whatsappService.validateSignature(req);

     // 2. Extrair phoneNumberId do payload
     const phoneNumberId = payload.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id;
     if (!phoneNumberId) return;

     // 3. Resolver tenant pelo phoneNumberId
     const tenantId = await this.channelConfigService.resolveTenant('whatsapp', phoneNumberId);
     if (!tenantId) {
       this.logger.warn(`No tenant found for phoneNumberId: ${phoneNumberId}`);
       return;
     }

     // 4. Setar contexto de tenant manualmente (webhook nao passa pelo TenantGuard)
     this.tenantContext.setTenantId(tenantId);

     // 5. Normalizar e processar
     const normalized = this.whatsappService.normalizeWebhook(payload);
     if (!normalized) return;

     normalized.tenantId = tenantId;

     const response = await this.orchestrator.processInboundMessage(normalized);
     await this.whatsappService.sendTextMessage(normalized.externalId, response);
   }
   ```

**Criterio de sucesso Dia 7**:
- Redis keys com prefixo `t:{tenantId}:`
- WhatsApp webhook resolvendo tenant pelo `phoneNumberId`
- Tabela `channel_configs` criada e funcional
- Cache de lookup `channel -> tenant` funcionando

---

### **Dia 8: WebChat Tenant Isolation**

**Objetivo**: Isolar sessoes WebChat por tenant

**Tarefas**:

1. [ ] **Atualizar WebChatGateway para exigir tenantId na conexao**
   ```typescript
   // src/modules/channels/webchat/webchat.gateway.ts
   @WebSocketGateway({ namespace: 'webchat' })
   export class WebChatGateway {

     async handleConnection(client: Socket) {
       const tenantId = client.handshake.query.tenantId as string;

       if (!tenantId) {
         client.emit('error', { message: 'tenantId required' });
         client.disconnect();
         return;
       }

       // Validar que tenant existe
       const tenant = await this.prisma.tenant.findUnique({
         where: { id: tenantId },
       });

       if (!tenant) {
         client.emit('error', { message: 'Invalid tenant' });
         client.disconnect();
         return;
       }

       // Armazenar tenantId no socket data
       client.data.tenantId = tenantId;

       // Entrar em room do tenant (para broadcasts isolados)
       client.join(`tenant:${tenantId}`);
     }
   }
   ```

2. [ ] **Atualizar Widget snippet para incluir tenantId**
   ```html
   <script>
     OmniwareChat.init({
       apiUrl: 'https://api.omniware.ai',
       tenantId: 'uuid-do-tenant',  // Obrigatorio
       theme: { primaryColor: '#007bff' }
     });
   </script>
   ```

**Criterio de sucesso Dia 8**:
- WebSocket rejeita conexoes sem `tenantId`
- Cada socket entra em room isolada do tenant
- Widget requer `tenantId` na inicializacao

---

### **Dia 9-10: Testes de Isolamento + Documentacao**

**Objetivo**: Validar que o isolamento funciona em todos os cenarios

**Tarefas**:

1. [ ] **Testes de isolamento Prisma Middleware**
   ```typescript
   describe('Tenant Isolation (Integration)', () => {
     const TENANT_A = 'tenant-a-uuid';
     const TENANT_B = 'tenant-b-uuid';

     beforeAll(async () => {
       // Criar 2 tenants com conversas e mensagens
       await seedTenant(TENANT_A, { conversations: 5, messagesPerConv: 10 });
       await seedTenant(TENANT_B, { conversations: 3, messagesPerConv: 8 });
     });

     it('should only return conversations for current tenant', async () => {
       tenantContext.setTenantId(TENANT_A);
       const conversations = await prisma.conversation.findMany();
       expect(conversations).toHaveLength(5);
       expect(conversations.every(c => c.tenantId === TENANT_A)).toBe(true);
     });

     it('should not allow cross-tenant access', async () => {
       tenantContext.setTenantId(TENANT_A);
       const tenantBConv = await prisma.conversation.findFirst({
         where: { tenantId: TENANT_B },
       });
       // Middleware sobrescreve o where com TENANT_A
       expect(tenantBConv).toBeNull();
     });

     it('should auto-inject tenantId on create', async () => {
       tenantContext.setTenantId(TENANT_A);
       const conv = await prisma.conversation.create({
         data: {
           channelId: 'whatsapp',
           externalId: '5511999990000',
           status: 'ACTIVE',
         },
       });
       expect(conv.tenantId).toBe(TENANT_A);
     });
   });
   ```

2. [ ] **Testes de isolamento RLS (raw SQL)**
   ```typescript
   describe('RLS Isolation (Database Level)', () => {
     it('should block access without tenant context set', async () => {
       // Conectar como omniware_app (sem SET LOCAL)
       await expect(
         prisma.$queryRaw`SELECT * FROM conversations`
       ).resolves.toHaveLength(0); // RLS bloqueia tudo
     });

     it('should return only tenant data with context set', async () => {
       await prisma.$executeRaw`
         SELECT set_config('app.current_tenant_id', ${TENANT_A}, true)
       `;
       const results = await prisma.$queryRaw`SELECT * FROM conversations`;
       expect(results.every((r: any) => r.tenant_id === TENANT_A)).toBe(true);
     });
   });
   ```

3. [ ] **Testes de isolamento Redis**
   ```typescript
   describe('Redis Tenant Isolation', () => {
     it('should namespace keys by tenant', async () => {
       tenantContext.setTenantId(TENANT_A);
       await redisTenant.set('session:123', 'data-a');

       tenantContext.setTenantId(TENANT_B);
       await redisTenant.set('session:123', 'data-b');

       // Verificar que sao chaves diferentes
       tenantContext.setTenantId(TENANT_A);
       const dataA = await redisTenant.get('session:123');
       expect(dataA).toBe('data-a');

       tenantContext.setTenantId(TENANT_B);
       const dataB = await redisTenant.get('session:123');
       expect(dataB).toBe('data-b');
     });
   });
   ```

4. [ ] **Teste E2E de isolamento WhatsApp**
   ```typescript
   describe('WhatsApp Tenant Isolation (E2E)', () => {
     it('should route message to correct tenant', async () => {
       // Tenant A tem phoneNumberId "111"
       // Tenant B tem phoneNumberId "222"

       const webhookA = createWhatsAppWebhook({
         phoneNumberId: '111',
         from: '5511999990001',
         text: 'Ola tenant A',
       });

       await request(app.getHttpServer())
         .post('/webhooks/whatsapp')
         .send(webhookA)
         .expect(200);

       // Verificar que mensagem foi salva no tenant correto
       const msgA = await prismaRaw.message.findFirst({
         where: { content: 'Ola tenant A' },
       });
       expect(msgA.tenantId).toBe(TENANT_A_ID);
     });
   });
   ```

5. [ ] **Documentar guia de seguranca multitenant**
   - Como funciona o isolamento em 3 camadas
   - Como adicionar um novo modelo com tenant
   - Como testar isolamento
   - Troubleshooting

**Criterio de sucesso Dia 9-10**:
- Todos os testes de isolamento passando
- Cobertura de testes > 80% nos modulos de tenant
- Documentacao de seguranca atualizada
- Zero vazamento de dados entre tenants nos testes

---

## Estrutura de Codigo Final

```
omniware-ai-core/apps/api/src/
├── modules/
│   └── tenant/
│       ├── tenant.module.ts
│       ├── tenant.guard.ts
│       ├── tenant.decorator.ts
│       ├── tenant-context.service.ts
│       └── dto/
│           └── tenant-context.dto.ts
│
│   └── channels/
│       ├── channel-config.service.ts        (NOVO)
│       ├── whatsapp/
│       │   └── whatsapp.controller.ts       (ATUALIZAR: resolver tenant)
│       └── webchat/
│           └── webchat.gateway.ts           (ATUALIZAR: exigir tenantId)
│
├── infrastructure/
│   ├── database/
│   │   ├── prisma-tenant.service.ts         (NOVO: substitui prisma.service.ts)
│   │   └── migrations/
│   │       ├── add_tenant_id_to_messages/
│   │       ├── enable_rls/
│   │       └── create_channel_configs/
│   └── cache/
│       └── redis-tenant.service.ts          (NOVO)
│
├── common/
│   └── decorators/
│       └── public-route.decorator.ts        (NOVO)
│
└── test/
    ├── integration/
    │   ├── tenant-isolation.spec.ts          (NOVO)
    │   └── rls-isolation.spec.ts             (NOVO)
    └── e2e/
        └── whatsapp-tenant.e2e-spec.ts       (NOVO)
```

---

## Checklist de Prontidao

### Antes de Comecar
- [x] PostgreSQL com tabelas e `tenant_id` existente
- [x] Redis rodando
- [ ] Role `omniware_app` criada
- [ ] Pelo menos 2 tenants de teste cadastrados
- [ ] Backup do banco antes de habilitar RLS

### Ao Final
- [ ] `tenant_id` adicionado em `messages`
- [ ] RLS habilitado e policies criadas
- [ ] TenantGuard aplicado globalmente
- [ ] Prisma middleware injetando tenant automaticamente
- [ ] Redis com namespace por tenant
- [ ] WhatsApp resolvendo tenant por `phoneNumberId`
- [ ] WebChat exigindo `tenantId` na conexao
- [ ] Testes de isolamento passando (100%)
- [ ] Documentacao de seguranca atualizada

### Metricas de Sucesso
- [ ] Zero vazamento de dados entre tenants (testes automatizados)
- [ ] Overhead de performance < 5ms por query (SET LOCAL + middleware)
- [ ] 100% das tabelas com tenant_id cobertas por RLS
- [ ] Cobertura de testes de isolamento > 80%

---

## Proximos Passos (Pos Isolamento)

1. **Billing/Metering** - Contabilizar uso por tenant (EPIC 12)
2. **Quotas por plano** - Limitar mensagens/tokens/uploads por tier
3. **Audit trail por tenant** - Segregar logs de auditoria
4. **Tenant onboarding API** - Provisionar novo tenant automaticamente
5. **Tenant settings API** - Configuracoes por tenant (LLM, prompts, canais)

---

## Referencias

- [PostgreSQL Row-Level Security](https://www.postgresql.org/docs/16/ddl-rowsecurity.html)
- [NestJS Guards](https://docs.nestjs.com/guards)
- [Prisma Middleware](https://www.prisma.io/docs/concepts/components/prisma-client/middleware)
- [Multi-Tenant SaaS Patterns](https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/pool-isolation.html)
- [Security](../docs/security.md) - Documento de seguranca do projeto
- [Architecture](../docs/architecture.md) - Arquitetura do sistema

---

**Ultima atualizacao**: 2026-02-25
**Status**: Pronto para execucao
**Prioridade**: P0 (Critico)
