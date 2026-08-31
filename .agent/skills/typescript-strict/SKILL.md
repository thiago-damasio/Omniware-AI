---
name: typescript-strict
description: Enforce TypeScript strict mode e boas práticas de tipagem. Use quando revisar tipos, corrigir erros de TypeScript, ou garantir type safety. Detecta uso de any, tipos implícitos, e sugere melhorias de tipagem.
---

# TypeScript Strict Mode - Omniware AI

## Quando Usar
- Corrigindo erros de TypeScript
- Revisando código para type safety
- Refatorando para melhor tipagem
- Criando novos types/interfaces

## Configuração do Projeto

O projeto usa `strict: true` com estas opções:

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true,
    "noImplicitThis": true,
    "alwaysStrict": true,
    "noUncheckedIndexedAccess": true
  }
}
```

## Regras de Tipagem

### 1. Nunca usar `any` explícito

```typescript
// ERRADO
function process(data: any): any {
  return data.value;
}

// CORRETO
function process<T extends { value: unknown }>(data: T): T['value'] {
  return data.value;
}

// CORRETO - quando tipo é realmente desconhecido
function processUnknown(data: unknown): string {
  if (typeof data === 'object' && data !== null && 'value' in data) {
    return String(data.value);
  }
  throw new Error('Invalid data format');
}
```

### 2. Usar type guards para narrowing

```typescript
// Type guard function
function isUser(obj: unknown): obj is User {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'email' in obj
  );
}

// Uso
function processEntity(entity: unknown) {
  if (isUser(entity)) {
    // TypeScript sabe que é User aqui
    console.log(entity.email);
  }
}
```

### 3. Discriminated Unions para estados

```typescript
// CORRETO - discriminated union
type ApiResponse<T> =
  | { status: 'success'; data: T }
  | { status: 'error'; error: string }
  | { status: 'loading' };

function handleResponse<T>(response: ApiResponse<T>) {
  switch (response.status) {
    case 'success':
      return response.data; // TypeScript sabe que data existe
    case 'error':
      throw new Error(response.error);
    case 'loading':
      return null;
  }
}
```

### 4. Readonly para imutabilidade

```typescript
// Props imutáveis
interface ServiceConfig {
  readonly apiUrl: string;
  readonly timeout: number;
  readonly retries: number;
}

// Arrays imutáveis
function processItems(items: readonly string[]): void {
  // items.push('x'); // Erro de compilação
}

// Objetos profundamente imutáveis
type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};
```

### 5. Utility Types do TypeScript

```typescript
// Partial - todos campos opcionais
type UpdateUserDto = Partial<CreateUserDto>;

// Pick - selecionar campos
type UserSummary = Pick<User, 'id' | 'name' | 'email'>;

// Omit - remover campos
type CreateUserInput = Omit<User, 'id' | 'createdAt' | 'updatedAt'>;

// Required - todos campos obrigatórios
type RequiredConfig = Required<OptionalConfig>;

// Record - objeto tipado
type UserRoles = Record<string, Role[]>;

// Extract/Exclude para unions
type SuccessStatus = Extract<Status, 'success' | 'completed'>;
type ErrorStatus = Exclude<Status, 'success'>;
```

### 6. Generics com constraints

```typescript
// Constraint básico
function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

// Constraint com interface
interface HasId {
  id: string;
}

function findById<T extends HasId>(items: T[], id: string): T | undefined {
  return items.find(item => item.id === id);
}

// Default generic
function createArray<T = string>(length: number, value: T): T[] {
  return Array(length).fill(value);
}
```

### 7. Null safety

```typescript
// Optional chaining
const userName = user?.profile?.name;

// Nullish coalescing
const displayName = user.name ?? 'Anonymous';

// Non-null assertion (usar com cuidado!)
const element = document.getElementById('app')!; // Apenas quando CERTEZA

// Melhor: type guard
const element = document.getElementById('app');
if (!element) {
  throw new Error('App element not found');
}
// element é HTMLElement aqui
```

### 8. Function overloads

```typescript
// Overloads para diferentes retornos
function parse(input: string): object;
function parse(input: string, asArray: true): unknown[];
function parse(input: string, asArray?: boolean): object | unknown[] {
  const parsed = JSON.parse(input);
  return asArray ? Object.values(parsed) : parsed;
}
```

## Padrões Específicos do Projeto

### DTOs com Zod (alternativa ao class-validator)

```typescript
import { z } from 'zod';

// Schema Zod
const CreateUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(100),
  role: z.enum(['admin', 'user', 'guest']),
});

// Inferir tipo do schema
type CreateUserDto = z.infer<typeof CreateUserSchema>;

// Validação com tipo seguro
function createUser(input: unknown): CreateUserDto {
  return CreateUserSchema.parse(input);
}
```

### Prisma Types

```typescript
import { Prisma } from '@prisma/client';

// Usar tipos gerados pelo Prisma
type UserWithConversations = Prisma.UserGetPayload<{
  include: { conversations: true };
}>;

// Input types
type UserCreateInput = Prisma.UserCreateInput;

// Select types
type UserSelect = Prisma.UserSelect;
```

### Service Return Types

```typescript
// Sempre tipar retornos de services
interface ConversationResult {
  conversation: Conversation;
  isNew: boolean;
  sessionData: SessionData | null;
}

async findOrCreateConversation(
  channelId: string,
  externalId: string,
): Promise<ConversationResult> {
  // ...
}
```

## Anti-Patterns

```typescript
// ERRADO: any implícito
function bad(x) { return x.foo; }

// ERRADO: assertion sem validação
const user = data as User;

// ERRADO: ignore de erros
// @ts-ignore
const x = badCode();

// ERRADO: non-null em dados externos
const value = externalData!.field;

// ERRADO: type assertion chain
const x = (data as unknown as User).id;
```

## Checklist de Review

- [ ] Zero uso de `any` (usar `unknown` se necessário)
- [ ] Todas as funções têm return types explícitos
- [ ] Null/undefined tratados com optional chaining ou guards
- [ ] Generics usados onde há reuso de lógica
- [ ] Discriminated unions para estados complexos
- [ ] Tipos importados do Prisma quando aplicável
- [ ] Interfaces/Types exportados para reuso
- [ ] Sem `@ts-ignore` ou `@ts-expect-error` desnecessários
