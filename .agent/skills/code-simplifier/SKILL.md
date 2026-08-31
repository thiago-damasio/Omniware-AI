---
name: code-simplifier
description: Simplifica e refatora código para maior legibilidade e manutenibilidade. Use quando código está complexo demais, há duplicação, ou precisa de cleanup após implementação inicial.
---

# Code Simplifier - Omniware AI

## Quando Usar
- Código difícil de entender
- Funções muito longas
- Duplicação detectada
- Após implementação inicial (cleanup)
- Refatoração de legacy code

## Princípios de Simplificação

### 1. Single Responsibility

```typescript
// ❌ ANTES: Função faz muitas coisas
async processMessage(message: Message) {
  // Validação
  if (!message.content) throw new Error('Empty');
  if (message.content.length > 4000) throw new Error('Too long');

  // Sanitização
  const sanitized = message.content
    .replace(/<script>/g, '')
    .replace(/javascript:/g, '');

  // Processamento LLM
  const response = await this.llm.complete(sanitized);

  // Salvamento
  await this.prisma.message.create({
    data: { content: response, conversationId: message.conversationId },
  });

  // Notificação
  await this.notification.send(message.userId, response);

  // Logging
  this.logger.log(`Processed message ${message.id}`);

  return response;
}

// ✅ DEPOIS: Responsabilidades separadas
async processMessage(message: Message) {
  this.validateMessage(message);
  const sanitized = this.sanitizeContent(message.content);
  const response = await this.generateResponse(sanitized);
  await this.saveResponse(message.conversationId, response);
  await this.notifyUser(message.userId, response);
  return response;
}

private validateMessage(message: Message): void {
  if (!message.content) throw new BadRequestException('Empty message');
  if (message.content.length > MAX_LENGTH) throw new BadRequestException('Message too long');
}

private sanitizeContent(content: string): string {
  return this.guardrailsService.sanitize(content);
}

private async generateResponse(content: string): Promise<string> {
  return this.llmService.complete(content);
}

private async saveResponse(conversationId: string, response: string): Promise<void> {
  await this.messageService.create(conversationId, response);
}
```

### 2. Early Returns

```typescript
// ❌ ANTES: Nested conditions
async findUser(id: string): Promise<User> {
  if (id) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (user) {
      if (user.isActive) {
        return user;
      } else {
        throw new ForbiddenException('User inactive');
      }
    } else {
      throw new NotFoundException('User not found');
    }
  } else {
    throw new BadRequestException('ID required');
  }
}

// ✅ DEPOIS: Early returns
async findUser(id: string): Promise<User> {
  if (!id) {
    throw new BadRequestException('ID required');
  }

  const user = await this.prisma.user.findUnique({ where: { id } });

  if (!user) {
    throw new NotFoundException('User not found');
  }

  if (!user.isActive) {
    throw new ForbiddenException('User inactive');
  }

  return user;
}
```

### 3. Remove Duplication (DRY)

```typescript
// ❌ ANTES: Código duplicado
async createUser(dto: CreateUserDto) {
  const existing = await this.prisma.user.findUnique({
    where: { email: dto.email },
  });
  if (existing) throw new ConflictException('Email exists');

  return this.prisma.user.create({ data: dto });
}

async updateUser(id: string, dto: UpdateUserDto) {
  if (dto.email) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing && existing.id !== id) {
      throw new ConflictException('Email exists');
    }
  }

  return this.prisma.user.update({ where: { id }, data: dto });
}

// ✅ DEPOIS: Extrair função comum
async createUser(dto: CreateUserDto) {
  await this.ensureEmailUnique(dto.email);
  return this.prisma.user.create({ data: dto });
}

async updateUser(id: string, dto: UpdateUserDto) {
  if (dto.email) {
    await this.ensureEmailUnique(dto.email, id);
  }
  return this.prisma.user.update({ where: { id }, data: dto });
}

private async ensureEmailUnique(email: string, excludeId?: string): Promise<void> {
  const existing = await this.prisma.user.findUnique({ where: { email } });

  if (existing && existing.id !== excludeId) {
    throw new ConflictException('Email already in use');
  }
}
```

### 4. Simplify Conditionals

```typescript
// ❌ ANTES: Condicionais complexas
function getDiscount(user: User, order: Order): number {
  if (user.isPremium) {
    if (order.total > 1000) {
      return 0.2;
    } else if (order.total > 500) {
      return 0.15;
    } else {
      return 0.1;
    }
  } else {
    if (order.total > 1000) {
      return 0.1;
    } else if (order.total > 500) {
      return 0.05;
    } else {
      return 0;
    }
  }
}

// ✅ DEPOIS: Lookup table
const DISCOUNT_TABLE = {
  premium: { 1000: 0.2, 500: 0.15, 0: 0.1 },
  regular: { 1000: 0.1, 500: 0.05, 0: 0 },
};

function getDiscount(user: User, order: Order): number {
  const tier = user.isPremium ? 'premium' : 'regular';
  const thresholds = DISCOUNT_TABLE[tier];

  for (const [threshold, discount] of Object.entries(thresholds).sort(
    ([a], [b]) => Number(b) - Number(a),
  )) {
    if (order.total >= Number(threshold)) {
      return discount;
    }
  }

  return 0;
}
```

### 5. Use Descriptive Names

```typescript
// ❌ ANTES: Nomes obscuros
const d = new Date();
const t = d.getTime() - u.ct.getTime();
if (t > 86400000) {
  // ...
}

// ✅ DEPOIS: Nomes descritivos
const now = new Date();
const accountAgeMs = now.getTime() - user.createdAt.getTime();
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

if (accountAgeMs > ONE_DAY_MS) {
  // ...
}
```

### 6. Extract Magic Numbers/Strings

```typescript
// ❌ ANTES: Magic numbers
if (retries > 3) { }
if (status === 'active') { }
setTimeout(fn, 5000);

// ✅ DEPOIS: Constantes nomeadas
const MAX_RETRIES = 3;
const USER_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  PENDING: 'pending',
} as const;
const RETRY_DELAY_MS = 5000;

if (retries > MAX_RETRIES) { }
if (status === USER_STATUS.ACTIVE) { }
setTimeout(fn, RETRY_DELAY_MS);
```

### 7. Simplify Async Code

```typescript
// ❌ ANTES: Promise chain complexa
function processUsers(ids: string[]) {
  return Promise.all(ids.map(id => {
    return fetchUser(id).then(user => {
      return validateUser(user).then(valid => {
        if (valid) {
          return processUser(user).then(result => {
            return saveResult(result);
          });
        }
        return null;
      });
    });
  })).then(results => results.filter(Boolean));
}

// ✅ DEPOIS: Async/await limpo
async function processUsers(ids: string[]): Promise<Result[]> {
  const results: Result[] = [];

  for (const id of ids) {
    const user = await fetchUser(id);
    const isValid = await validateUser(user);

    if (isValid) {
      const result = await processUser(user);
      await saveResult(result);
      results.push(result);
    }
  }

  return results;
}

// Ou com Promise.all se paralelismo é desejado
async function processUsersParallel(ids: string[]): Promise<Result[]> {
  const results = await Promise.all(
    ids.map(async (id) => {
      const user = await fetchUser(id);
      if (await validateUser(user)) {
        const result = await processUser(user);
        await saveResult(result);
        return result;
      }
      return null;
    }),
  );

  return results.filter((r): r is Result => r !== null);
}
```

### 8. Use Modern JavaScript/TypeScript

```typescript
// ❌ ANTES: Código verbose
const name = user.name ? user.name : 'Anonymous';
const email = user && user.profile && user.profile.email;
const items = [].concat(existingItems).concat(newItems);
function merge(a, b) {
  return Object.assign({}, a, b);
}

// ✅ DEPOIS: Código moderno
const name = user.name ?? 'Anonymous';
const email = user?.profile?.email;
const items = [...existingItems, ...newItems];
const merge = <T, U>(a: T, b: U) => ({ ...a, ...b });
```

## Refactoring Patterns

### Extract Method

```typescript
// Identificar: bloco de código com comentário explicativo
// Ação: extrair para método com nome do comentário

// ANTES
async process(data: Data) {
  // Validate input
  if (!data.field1) throw new Error();
  if (!data.field2) throw new Error();
  if (data.field3 < 0) throw new Error();

  // ... resto do código
}

// DEPOIS
async process(data: Data) {
  this.validateInput(data);
  // ... resto do código
}

private validateInput(data: Data): void {
  if (!data.field1) throw new BadRequestException('field1 required');
  if (!data.field2) throw new BadRequestException('field2 required');
  if (data.field3 < 0) throw new BadRequestException('field3 must be positive');
}
```

### Replace Conditional with Polymorphism

```typescript
// ANTES
function calculateShipping(order: Order): number {
  switch (order.shippingType) {
    case 'standard':
      return order.weight * 0.5;
    case 'express':
      return order.weight * 1.5 + 10;
    case 'overnight':
      return order.weight * 3 + 25;
    default:
      throw new Error('Unknown shipping type');
  }
}

// DEPOIS
interface ShippingStrategy {
  calculate(order: Order): number;
}

class StandardShipping implements ShippingStrategy {
  calculate(order: Order): number {
    return order.weight * 0.5;
  }
}

class ExpressShipping implements ShippingStrategy {
  calculate(order: Order): number {
    return order.weight * 1.5 + 10;
  }
}

const shippingStrategies: Record<string, ShippingStrategy> = {
  standard: new StandardShipping(),
  express: new ExpressShipping(),
  overnight: new OvernightShipping(),
};

function calculateShipping(order: Order): number {
  const strategy = shippingStrategies[order.shippingType];
  if (!strategy) throw new Error('Unknown shipping type');
  return strategy.calculate(order);
}
```

### Introduce Parameter Object

```typescript
// ANTES: Muitos parâmetros
function searchUsers(
  query: string,
  page: number,
  limit: number,
  sortBy: string,
  sortOrder: 'asc' | 'desc',
  filters: Record<string, unknown>,
  includeInactive: boolean,
): Promise<User[]> { }

// DEPOIS: Objeto de parâmetros
interface SearchUsersOptions {
  query: string;
  pagination: {
    page: number;
    limit: number;
  };
  sort?: {
    field: string;
    order: 'asc' | 'desc';
  };
  filters?: Record<string, unknown>;
  includeInactive?: boolean;
}

function searchUsers(options: SearchUsersOptions): Promise<User[]> { }
```

## Checklist de Simplificação

- [ ] Funções têm menos de 30 linhas?
- [ ] Máximo 3 níveis de indentação?
- [ ] Nomes descrevem propósito?
- [ ] Sem código duplicado?
- [ ] Sem magic numbers/strings?
- [ ] Early returns usados?
- [ ] Condicionais são simples?
- [ ] Async/await consistente?
- [ ] Sem código comentado (morto)?
- [ ] Sem TODO antigos?

## Métricas de Complexidade

```bash
# Analisar complexidade ciclomática
npx ts-complexity src/

# ESLint pode verificar complexidade
# .eslintrc.js
{
  rules: {
    'complexity': ['warn', 10],  // Máximo 10 caminhos
    'max-depth': ['warn', 3],    // Máximo 3 níveis
    'max-lines-per-function': ['warn', 50],
  }
}
```

## Anti-Patterns a Evitar

1. **Over-engineering**: Não abstrair prematuramente
2. **Premature optimization**: Simplicidade primeiro
3. **God objects**: Dividir classes grandes
4. **Feature envy**: Mover lógica para onde os dados estão
5. **Shotgun surgery**: Mudanças devem ser localizadas
