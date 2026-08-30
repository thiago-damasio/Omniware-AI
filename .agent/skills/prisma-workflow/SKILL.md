---
name: prisma-workflow
description: Gerencia workflow Prisma incluindo migrations, seeds, queries otimizadas e schema design. Use quando trabalhar com banco de dados, criar migrations, otimizar queries, ou modificar o schema Prisma.
---

# Prisma Workflow - Omniware AI

## Quando Usar
- Modificando schema.prisma
- Criando migrations
- Escrevendo queries complexas
- Otimizando performance de banco
- Criando seeds de dados

## Comandos Essenciais

```bash
# Development
pnpm db:migrate          # Criar migration após mudança no schema
pnpm db:migrate:prod     # Deploy migrations em produção
pnpm db:push             # Push schema sem migration (dev only)
pnpm db:studio           # Abrir Prisma Studio (porta 5555)
pnpm db:seed             # Rodar seeds
pnpm db:reset            # Reset completo (CUIDADO!)

# Geração
pnpm prisma generate     # Regenerar client após mudança no schema
pnpm prisma format       # Formatar schema.prisma
```

## Schema Design Patterns

### Multi-Tenancy

TODA entidade principal deve ter `tenantId`:

```prisma
model Conversation {
  id        String   @id @default(uuid())
  tenantId  String
  tenant    Tenant   @relation(fields: [tenantId], references: [id])

  // ... outros campos

  @@index([tenantId])
  @@index([tenantId, status])
}
```

### Timestamps Padrão

```prisma
model Entity {
  id        String   @id @default(uuid())
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime? // Soft delete

  // ... outros campos
}
```

### Enums

```prisma
enum ConversationStatus {
  ACTIVE
  CLOSED
  ARCHIVED
}

enum MessageRole {
  USER
  ASSISTANT
  SYSTEM
}

enum ChannelType {
  WHATSAPP
  WEBCHAT
  INSTAGRAM
  VOICE
}
```

### Relacionamentos

```prisma
// One-to-Many
model Conversation {
  id       String    @id @default(uuid())
  messages Message[]
}

model Message {
  id             String       @id @default(uuid())
  conversationId String
  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId])
}

// Many-to-Many implícito
model Skill {
  id      String   @id @default(uuid())
  tenants Tenant[]
}

model Tenant {
  id     String  @id @default(uuid())
  skills Skill[]
}

// Many-to-Many explícito (com campos extras)
model TenantSkill {
  tenantId  String
  skillId   String
  tenant    Tenant   @relation(fields: [tenantId], references: [id])
  skill     Skill    @relation(fields: [skillId], references: [id])
  enabledAt DateTime @default(now())
  config    Json?

  @@id([tenantId, skillId])
}
```

### JSON Fields

```prisma
model SkillExecution {
  id       String @id @default(uuid())
  input    Json   // Dados de entrada
  output   Json?  // Resultado
  metadata Json   @default("{}")
}
```

### Vectors (pgvector)

```prisma
model KnowledgeChunk {
  id        String                    @id @default(uuid())
  content   String
  embedding Unsupported("vector(1536)")?

  @@index([embedding], type: "hnsw", opclass: "vector_cosine_ops")
}
```

## Migration Safety

### Checklist Antes de Migrar

1. **Backup**: Sempre ter backup antes de migrations em produção
2. **Review**: Verificar SQL gerado antes de aplicar
3. **Breaking Changes**: Identificar mudanças que quebram dados existentes

### Migrations Seguras

```prisma
// SEGURO: Adicionar campo opcional
model User {
  // ... campos existentes
  newField String?  // Novo campo opcional
}

// SEGURO: Adicionar campo com default
model User {
  isActive Boolean @default(true)  // Default para registros existentes
}

// PERIGOSO: Remover campo
// Fazer em 2 etapas:
// 1. Marcar como deprecated, remover uso no código
// 2. Remover do schema após deploy do código
```

### Breaking Changes - Como Lidar

```sql
-- Renomear coluna (migration manual)
-- Passo 1: Adicionar nova coluna
ALTER TABLE "User" ADD COLUMN "newName" TEXT;

-- Passo 2: Copiar dados
UPDATE "User" SET "newName" = "oldName";

-- Passo 3: Remover coluna antiga (após deploy do código)
ALTER TABLE "User" DROP COLUMN "oldName";
```

## Query Patterns

### Queries Básicas

```typescript
// Find único
const user = await this.prisma.user.findUnique({
  where: { id },
});

// Find com filtros
const conversations = await this.prisma.conversation.findMany({
  where: {
    tenantId,
    status: 'ACTIVE',
    createdAt: {
      gte: startDate,
    },
  },
  orderBy: { updatedAt: 'desc' },
  take: 20,
});
```

### Includes e Selects

```typescript
// Include relacionamentos
const conversation = await this.prisma.conversation.findUnique({
  where: { id },
  include: {
    messages: {
      orderBy: { createdAt: 'asc' },
      take: 50,
    },
    tenant: {
      select: { name: true },
    },
  },
});

// Select específico (melhor performance)
const users = await this.prisma.user.findMany({
  where: { tenantId },
  select: {
    id: true,
    email: true,
    name: true,
    // NÃO incluir campos sensíveis
  },
});
```

### Transactions

```typescript
// Transaction implícita
const [conversation, message] = await this.prisma.$transaction([
  this.prisma.conversation.create({ data: conversationData }),
  this.prisma.message.create({ data: messageData }),
]);

// Transaction interativa
const result = await this.prisma.$transaction(async (tx) => {
  const conversation = await tx.conversation.findUnique({
    where: { id },
  });

  if (!conversation) {
    throw new Error('Conversation not found');
  }

  return tx.message.create({
    data: {
      conversationId: conversation.id,
      content,
    },
  });
});
```

### Aggregations

```typescript
// Count
const count = await this.prisma.message.count({
  where: { conversationId },
});

// Group by
const stats = await this.prisma.message.groupBy({
  by: ['role'],
  where: { conversationId },
  _count: true,
});

// Aggregate
const tokenUsage = await this.prisma.message.aggregate({
  where: { conversationId },
  _sum: { tokenCount: true },
  _avg: { tokenCount: true },
});
```

### Raw Queries (quando necessário)

```typescript
// Query raw para casos especiais (pgvector)
const similar = await this.prisma.$queryRaw<KnowledgeChunk[]>`
  SELECT id, content, 1 - (embedding <=> ${embedding}::vector) as similarity
  FROM "KnowledgeChunk"
  WHERE "tenantId" = ${tenantId}
  ORDER BY embedding <=> ${embedding}::vector
  LIMIT ${limit}
`;
```

## Performance Optimization

### Índices

```prisma
model Message {
  id             String   @id @default(uuid())
  conversationId String
  role           String
  createdAt      DateTime @default(now())

  // Índices compostos para queries frequentes
  @@index([conversationId, createdAt])
  @@index([conversationId, role])
}
```

### N+1 Problem

```typescript
// ERRADO: N+1 queries
const conversations = await this.prisma.conversation.findMany();
for (const conv of conversations) {
  const messages = await this.prisma.message.findMany({
    where: { conversationId: conv.id },
  });
}

// CORRETO: Include
const conversations = await this.prisma.conversation.findMany({
  include: {
    messages: true,
  },
});
```

### Pagination

```typescript
// Cursor-based (recomendado para grandes datasets)
const messages = await this.prisma.message.findMany({
  where: { conversationId },
  take: 20,
  cursor: lastMessageId ? { id: lastMessageId } : undefined,
  skip: lastMessageId ? 1 : 0,
  orderBy: { createdAt: 'desc' },
});

// Offset-based (ok para datasets pequenos)
const users = await this.prisma.user.findMany({
  where: { tenantId },
  skip: (page - 1) * pageSize,
  take: pageSize,
});
```

## Seeds

```typescript
// prisma/seed.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Tenant padrão
  const tenant = await prisma.tenant.upsert({
    where: { id: 'default-tenant' },
    update: {},
    create: {
      id: 'default-tenant',
      name: 'Default Tenant',
      slug: 'default',
    },
  });

  // Usuário admin
  await prisma.user.upsert({
    where: { email: 'admin@omniware.ai' },
    update: {},
    create: {
      email: 'admin@omniware.ai',
      name: 'Admin',
      tenantId: tenant.id,
      role: 'ADMIN',
    },
  });

  console.log('Seed completed');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

## Anti-Patterns

1. **NÃO** fazer queries sem índices em campos filtrados frequentemente
2. **NÃO** usar `findMany` sem `take` em tabelas grandes
3. **NÃO** esquecer `tenantId` em queries multi-tenant
4. **NÃO** expor campos sensíveis sem `select` explícito
5. **NÃO** fazer migrations destrutivas sem plano de rollback

## Checklist de Review

- [ ] Multi-tenancy respeitado em todas as queries?
- [ ] Índices criados para campos de filtro frequentes?
- [ ] Transactions usadas para operações atômicas?
- [ ] N+1 evitado com includes apropriados?
- [ ] Pagination implementada para listagens?
- [ ] Campos sensíveis protegidos com select?
- [ ] Migration é reversível ou tem plano de rollback?
