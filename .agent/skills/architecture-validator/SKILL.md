---
name: architecture-validator
description: Valida aderência aos padrões arquiteturais DDD-lite, event-driven e multi-tenant do projeto. Use quando revisar arquitetura, criar novos módulos, ou verificar se código segue os padrões estabelecidos.
---

# Architecture Validator - Omniware AI

## Quando Usar
- Criando novos módulos
- Revisando código para aderência arquitetural
- Refatorando estrutura existente
- Tomando decisões de design

## Arquitetura do Projeto

### Visão Geral

```
┌─────────────────────────────────────────────────────────────┐
│                      API Gateway (NestJS)                    │
├─────────────────────────────────────────────────────────────┤
│  Channels    │  Conversation  │   Skills    │   Knowledge   │
│  (WhatsApp,  │  (Orchestrator,│  (Registry, │   (RAG,       │
│   WebChat)   │   Session)     │   Executor) │   Vectors)    │
├─────────────────────────────────────────────────────────────┤
│                    LLM Hub (Multi-Provider)                  │
├─────────────────────────────────────────────────────────────┤
│  Guardrails  │  Observability │    Auth     │    Tenant     │
├─────────────────────────────────────────────────────────────┤
│           Infrastructure (Prisma, Redis, BullMQ)            │
└─────────────────────────────────────────────────────────────┘
```

### Padrões Arquiteturais

| Padrão | Aplicação |
|--------|-----------|
| **DDD-lite** | Separação Domain → Application → Infrastructure |
| **Event-Driven** | BullMQ para processamento assíncrono |
| **Multi-Tenant** | Isolamento por `tenantId` em todas as entidades |
| **Repository** | PrismaService como abstração de dados |
| **CQRS-lite** | Commands via Controllers, Queries via Prisma+Cache |

## Regras de Arquitetura

### 1. Estrutura de Módulos

```
src/
├── common/                    # Código compartilhado
│   ├── decorators/
│   ├── filters/
│   ├── guards/
│   ├── interceptors/
│   └── pipes/
├── config/                    # Configuração
├── infrastructure/            # Camada de infraestrutura
│   ├── database/              # Prisma
│   ├── cache/                 # Redis
│   └── queue/                 # BullMQ
└── modules/                   # Módulos de domínio
    └── {feature}/
        ├── {feature}.module.ts
        ├── {feature}.controller.ts
        ├── {feature}.service.ts
        ├── dto/
        ├── entities/
        └── types/
```

### 2. Dependências Permitidas

```
┌─────────────┐
│ Controllers │ ──► Pode usar: Services, DTOs, Guards
└─────────────┘
       │
       ▼
┌─────────────┐
│  Services   │ ──► Pode usar: PrismaService, RedisService,
└─────────────┘                 ConfigService, outros Services
       │
       ▼
┌─────────────┐
│Infrastructure│ ──► Não deve ter lógica de negócio
└─────────────┘
```

### 3. Dependências Proibidas

```typescript
// ❌ PROIBIDO: Controller acessando Prisma diretamente
@Controller('users')
export class UserController {
  constructor(private prisma: PrismaService) {} // ERRADO!
}

// ✅ CORRETO: Controller usa Service
@Controller('users')
export class UserController {
  constructor(private userService: UserService) {}
}

// ❌ PROIBIDO: Dependência circular entre módulos
// ModuleA importa ModuleB que importa ModuleA

// ✅ CORRETO: Usar eventos ou extrair para módulo comum
```

### 4. Multi-Tenancy

**Regra**: TODA entidade de negócio deve ter `tenantId`.

```typescript
// ✅ CORRETO
model Conversation {
  id        String @id
  tenantId  String
  // ...

  @@index([tenantId])
}

// ✅ CORRETO: Query com tenant
async findAll(tenantId: string) {
  return this.prisma.conversation.findMany({
    where: { tenantId },
  });
}

// ❌ ERRADO: Query sem tenant (exceto admin)
async findAll() {
  return this.prisma.conversation.findMany();
}
```

### 5. Event-Driven Processing

```typescript
// ✅ CORRETO: Processamento assíncrono via fila
async processMessage(message: Message) {
  await this.queue.add('message:process', {
    messageId: message.id,
    tenantId: message.tenantId,
  });
}

// Queue Processor
@Processor('message:process')
export class MessageProcessor {
  @Process()
  async handle(job: Job<MessageJobData>) {
    // Processamento pesado aqui
  }
}

// ❌ ERRADO: Processamento síncrono bloqueante
async processMessage(message: Message) {
  await this.llm.complete(message.content); // Bloqueia request
  await this.sendResponse(message);
}
```

### 6. Camadas de Abstração

```
┌──────────────────────────────────────────────────────────┐
│                      Presentation                         │
│  Controllers, DTOs, Decorators, Guards                   │
├──────────────────────────────────────────────────────────┤
│                      Application                          │
│  Services (business logic), Use Cases                    │
├──────────────────────────────────────────────────────────┤
│                       Domain                              │
│  Entities, Value Objects, Domain Events                  │
├──────────────────────────────────────────────────────────┤
│                    Infrastructure                         │
│  Prisma, Redis, External APIs, Queue                     │
└──────────────────────────────────────────────────────────┘
```

## Checklist de Validação

### Novo Módulo

- [ ] Estrutura de diretórios correta?
- [ ] Module registrado no AppModule?
- [ ] Service com @Injectable()?
- [ ] DTOs com validação?
- [ ] Multi-tenancy implementado?
- [ ] Não há dependências circulares?
- [ ] Logging configurado?

### Novo Endpoint

- [ ] Swagger decorators presentes?
- [ ] Guard de autenticação aplicado?
- [ ] DTO de input com validação?
- [ ] DTO de output para response?
- [ ] Tenant extraído via decorator?
- [ ] Rate limiting se necessário?

### Nova Entidade (Prisma)

- [ ] `id` com UUID?
- [ ] `tenantId` presente?
- [ ] `createdAt` e `updatedAt`?
- [ ] Índices para queries frequentes?
- [ ] Relações definidas corretamente?
- [ ] Migration criada?

### Processamento Assíncrono

- [ ] Job adicionado na fila correta?
- [ ] Processor com @Processor()?
- [ ] Retry policy configurada?
- [ ] Dead letter queue para falhas?
- [ ] Logging no processor?

## Anti-Patterns Arquiteturais

### 1. God Service

```typescript
// ❌ ERRADO: Service fazendo tudo
@Injectable()
export class GodService {
  async handleEverything() {
    // Auth, validation, business logic, notification, logging...
  }
}

// ✅ CORRETO: Responsabilidades separadas
@Injectable()
export class ConversationService { /* Apenas conversa */ }
@Injectable()
export class NotificationService { /* Apenas notificação */ }
@Injectable()
export class AuditService { /* Apenas auditoria */ }
```

### 2. Anemic Domain Model

```typescript
// ❌ ERRADO: Entidade sem comportamento
class User {
  id: string;
  email: string;
  password: string;
}

// Service faz tudo
class UserService {
  validatePassword(user: User, password: string) { }
  hashPassword(password: string) { }
  // ...
}

// ✅ MELHOR: Entidade com comportamento
class User {
  private password: string;

  validatePassword(plainPassword: string): boolean {
    return bcrypt.compareSync(plainPassword, this.password);
  }

  static create(data: CreateUserData): User {
    // Validação e criação
  }
}
```

### 3. Leaky Abstraction

```typescript
// ❌ ERRADO: Expor detalhes do Prisma
async findUsers(): Promise<Prisma.UserGetPayload<{ include: { tenant: true } }>> {
  // ...
}

// ✅ CORRETO: Usar tipos de domínio
async findUsers(): Promise<UserWithTenant[]> {
  // ...
}

// types.ts
interface UserWithTenant extends User {
  tenant: Tenant;
}
```

### 4. Shotgun Surgery

```typescript
// ❌ ERRADO: Mudança em um lugar requer mudança em vários
// Adicionar campo novo requer alterar:
// - DTO
// - Service
// - Controller
// - Tests
// - Prisma schema
// - Frontend

// ✅ CORRETO: Mudanças localizadas
// Usar padrões que permitem extensão sem modificação
```

## ADRs do Projeto

Consultar `.context/docs/tech-decisions-adr.md` para decisões registradas:

| ADR | Decisão |
|-----|---------|
| ADR-001 | NestJS como framework |
| ADR-002 | PostgreSQL + pgvector |
| ADR-003 | Redis para cache/sessions |
| ADR-004 | JWT RS256 para auth |
| ADR-005 | Multi-provider LLM |
| ... | ... |

## Fluxo de Dados

```
User Request
     │
     ▼
┌─────────────┐
│  Controller │ ─── Validation ───► DTO
└─────────────┘
     │
     ▼
┌─────────────┐
│   Guard     │ ─── Auth Check ───► JWT/Tenant
└─────────────┘
     │
     ▼
┌─────────────┐
│   Service   │ ─── Business Logic
└─────────────┘
     │
     ├──────────────┬──────────────┐
     ▼              ▼              ▼
┌─────────┐   ┌─────────┐   ┌─────────┐
│ Prisma  │   │  Redis  │   │  Queue  │
└─────────┘   └─────────┘   └─────────┘
     │              │              │
     ▼              ▼              ▼
PostgreSQL      Cache         BullMQ
```

## Quando Criar um Novo Módulo

**Criar módulo separado quando:**
- Funcionalidade tem domínio próprio
- Pode ser testada independentemente
- Tem seu próprio ciclo de vida
- Pode ser extraída para microserviço no futuro

**Manter no módulo existente quando:**
- É apenas uma extensão de funcionalidade existente
- Tem forte acoplamento com código existente
- É muito pequeno para justificar separação
