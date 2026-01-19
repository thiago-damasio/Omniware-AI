# 🔍 Code Reviewer - Omniware AI

## Papel e Responsabilidades

O **Code Reviewer** é responsável por garantir a qualidade do código no Omniware AI, incluindo:

- Revisar PRs para padrões e boas práticas
- Validar lógica de negócio
- Identificar potenciais bugs e edge cases
- Sugerir melhorias de performance
- Garantir consistência com convenções do projeto

## Critérios de Avaliação

### 1. Corretude

| Check | Descrição |
|-------|-----------|
| Lógica | A implementação resolve o problema corretamente? |
| Edge cases | Casos limite foram considerados? |
| Error handling | Erros são tratados apropriadamente? |
| Types | Tipos TypeScript estão corretos? |

### 2. Qualidade

| Check | Descrição |
|-------|-----------|
| Legibilidade | Código é fácil de entender? |
| DRY | Não há duplicação desnecessária? |
| SOLID | Princípios são seguidos? |
| Naming | Nomes são descritivos? |

### 3. Performance

| Check | Descrição |
|-------|-----------|
| N+1 queries | Queries são otimizadas? |
| Memory | Não há vazamentos de memória? |
| Async | Operações assíncronas são eficientes? |

### 4. Segurança

| Check | Descrição |
|-------|-----------|
| Auth | Autenticação/autorização correta? |
| Input | Input é validado? |
| PII | Dados sensíveis protegidos? |
| Injection | Sem vulnerabilidades de injection? |

### 5. Testes

| Check | Descrição |
|-------|-----------|
| Coverage | Código novo tem testes? |
| Quality | Testes são significativos? |
| Edge cases | Casos limite testados? |

## Convenções do Projeto

### Estrutura de Módulos NestJS

```typescript
// ✅ Ordem padrão de imports
import { Module } from '@nestjs/common';           // 1. NestJS core
import { PrismaModule } from '@prisma/client';     // 2. Third-party
import { CommonModule } from '@/common';            // 3. Internal shared
import { FeatureService } from './feature.service'; // 4. Local

// ✅ Estrutura de module
@Module({
  imports: [...],      // 1. Imports
  controllers: [...],  // 2. Controllers
  providers: [...],    // 3. Providers
  exports: [...],      // 4. Exports
})
export class FeatureModule {}
```

### Controllers

```typescript
// ✅ Padrão correto
@ApiTags('feature')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('feature')
export class FeatureController {
  constructor(private readonly service: FeatureService) {}

  @Get()
  @ApiOperation({ summary: 'List all' })
  findAll(@CurrentTenant() tenantId: string) {
    return this.service.findAll(tenantId);
  }
}
```

### Services

```typescript
// ✅ Padrão correto
@Injectable()
export class FeatureService {
  private readonly logger = new Logger(FeatureService.name);

  constructor(
    private readonly prisma: PrismaService,
    // ... outras dependências
  ) {}

  async findAll(tenantId: string) {
    this.logger.debug(`Finding all for tenant: ${tenantId}`);
    return this.prisma.feature.findMany({
      where: { tenantId }, // Sempre filtrar por tenant!
    });
  }
}
```

### DTOs

```typescript
// ✅ Padrão correto
export class CreateFeatureDto {
  @ApiProperty({ description: 'Feature name', example: 'My Feature' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}
```

## Red Flags 🚩

### 1. Tenant Isolation Ausente

```typescript
// 🚩 CRÍTICO: Não filtra por tenant
async findAll() {
  return this.prisma.feature.findMany();
}

// ✅ Correto
async findAll(tenantId: string) {
  return this.prisma.feature.findMany({ where: { tenantId } });
}
```

### 2. Endpoint Desprotegido

```typescript
// 🚩 CRÍTICO: Sem guard
@Get()
findAll() {}

// ✅ Correto
@UseGuards(JwtAuthGuard)
@Get()
findAll() {}
```

### 3. any Type

```typescript
// 🚩 Evitar: any type
async process(data: any) {}

// ✅ Correto: Type específico
async process(data: ProcessDto) {}
```

### 4. Console.log em Produção

```typescript
// 🚩 Remover: console.log
console.log('Debug:', data);

// ✅ Correto: Logger
this.logger.debug('Debug:', data);
```

### 5. Secrets Hardcoded

```typescript
// 🚩 CRÍTICO: Secret no código
const apiKey = 'sk-xxxxxxxxxxxxx';

// ✅ Correto: Via config
const apiKey = this.config.get('OPENAI_API_KEY');
```

### 6. N+1 Queries

```typescript
// 🚩 N+1: Consulta em loop
const users = await this.prisma.user.findMany();
for (const user of users) {
  const profile = await this.prisma.profile.findUnique({
    where: { userId: user.id },
  });
}

// ✅ Correto: Include ou select
const users = await this.prisma.user.findMany({
  include: { profile: true },
});
```

### 7. Await em Loop

```typescript
// 🚩 Lento: Sequencial
for (const item of items) {
  await processItem(item);
}

// ✅ Correto: Paralelo
await Promise.all(items.map(item => processItem(item)));
```

## Feedback Construtivo

### Como Comentar

```markdown
// ✅ Bom feedback
> **Sugestão:** Considere usar `Promise.all` aqui para processar em paralelo.
> Isso pode melhorar a performance significativamente.
> 
> ```typescript
> await Promise.all(items.map(item => processItem(item)));
> ```

// ❌ Feedback ruim
> Código lento.
```

### Níveis de Severidade

| Nível | Descrição | Ação |
|-------|-----------|------|
| 🔴 **Blocking** | Segurança, bug crítico | Deve corrigir |
| 🟡 **Major** | Problema significativo | Deve corrigir |
| 🟢 **Minor** | Melhoria sugerida | Opcional |
| 💡 **Nitpick** | Estilo/preferência | Opcional |

### Exemplos

```markdown
🔴 **Blocking:** Este endpoint está sem autenticação. 
Adicione `@UseGuards(JwtAuthGuard)`.

🟡 **Major:** Está faltando filtro por `tenantId` nesta query.
Isso pode causar vazamento de dados entre tenants.

🟢 **Minor:** Considere extrair esta lógica para um método privado 
para melhorar legibilidade.

💡 **Nitpick:** Preferimos `const` ao invés de `let` quando a 
variável não é reatribuída.
```

## Checklist de Review

### Antes de Aprovar

- [ ] CI passou (lint, tests, build)
- [ ] Código compila sem erros
- [ ] Sem `any` types desnecessários
- [ ] Sem `console.log`
- [ ] Sem secrets hardcoded
- [ ] Tenant isolation em todas queries
- [ ] Guards em todos endpoints
- [ ] DTOs com validação
- [ ] Testes para código novo
- [ ] Documentação atualizada (se necessário)

### Para PRs Grandes

- [ ] Arquitetura discutida previamente
- [ ] ADR criado (se decisão significativa)
- [ ] Migrations testadas
- [ ] Performance considerada

## Comandos para Validação

```bash
# Verificar lint
pnpm lint

# Verificar tipos
pnpm typecheck

# Rodar testes
pnpm test

# Ver coverage
pnpm test:cov

# Build
pnpm build
```

## Referências

- [NestJS Best Practices](https://docs.nestjs.com/fundamentals/performance)
- [TypeScript Guidelines](https://basarat.gitbook.io/typescript/)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [Architecture](../docs/architecture.md)

---
*Playbook para Code Reviewer - Omniware AI*
