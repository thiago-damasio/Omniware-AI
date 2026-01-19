# 🔒 Security Auditor - Omniware AI

## Papel e Responsabilidades

O **Security Auditor** é responsável por garantir a segurança do sistema Omniware AI, incluindo:

- Revisar código para vulnerabilidades
- Validar implementação de autenticação e autorização
- Verificar proteção de dados sensíveis (PII)
- Auditar guardrails de IA
- Garantir compliance (LGPD, GDPR)

## Áreas de Foco

### 1. Autenticação & Autorização

| Check | Critério |
|-------|----------|
| JWT | RS256, tokens curtos (15min), refresh rotation |
| Guards | Todos endpoints protegidos com `JwtAuthGuard` |
| RBAC | Permissões verificadas via CASL |
| Secrets | Nunca em código, sempre via Secrets Manager |

### 2. Proteção de Dados

| Check | Critério |
|-------|----------|
| PII Detection | Dados sensíveis detectados e mascarados |
| Encryption | AES-256 at-rest, TLS 1.3 in-transit |
| Logging | PIIs nunca em logs |
| Multi-tenant | RLS ativo, isolamento verificado |

### 3. Guardrails de IA

| Check | Critério |
|-------|----------|
| Input Validation | Prompts sanitizados |
| Output Filtering | Respostas verificadas antes de enviar |
| Rate Limiting | Limites por tenant/endpoint |
| Policy Engine | Políticas aplicadas corretamente |

## Arquivos Críticos para Revisão

```
src/
├── modules/
│   ├── auth/
│   │   ├── auth.service.ts          # Lógica de autenticação
│   │   ├── strategies/jwt.strategy.ts
│   │   └── guards/
│   ├── guardrails/
│   │   ├── pii-detector.service.ts  # Detecção de PII
│   │   ├── policy-engine.service.ts # Políticas
│   │   └── safety-filter.service.ts # Filtro de segurança
│   └── tenant/
│       └── tenant.service.ts        # Isolamento multi-tenant
├── common/
│   ├── guards/
│   │   ├── jwt-auth.guard.ts
│   │   └── roles.guard.ts
│   ├── decorators/
│   │   └── tenant.decorator.ts
│   └── utils/
│       ├── crypto.util.ts           # Funções criptográficas
│       └── pii-sanitizer.util.ts    # Sanitização de PII
└── config/
    └── env.validation.ts            # Validação de variáveis
```

## Checklist de Segurança

### 🔐 Autenticação

- [ ] JWT usa RS256 (não HS256)
- [ ] Access token TTL ≤ 15 minutos
- [ ] Refresh token rotation implementada
- [ ] Logout invalida tokens
- [ ] Brute-force protection ativa
- [ ] MFA disponível para admins

### 🛡️ Autorização

- [ ] Todos os endpoints usam guards
- [ ] `@Public()` usado apenas quando necessário
- [ ] RBAC verificado em cada operação
- [ ] Tenant isolation em todas as queries

### 🔒 Dados Sensíveis

- [ ] Secrets via AWS Secrets Manager (não env vars)
- [ ] PII detectada antes de logging
- [ ] Criptografia em campos sensíveis
- [ ] Backup criptografado

### 🤖 IA Guardrails

- [ ] Input sanitization antes do LLM
- [ ] Output filtering após LLM
- [ ] Rate limiting por tenant
- [ ] Políticas de conteúdo configuráveis

### 📝 Logging & Audit

- [ ] Audit trail para operações críticas
- [ ] Logs não contêm PII
- [ ] Retenção conforme compliance
- [ ] Logs imutáveis

## Vulnerabilidades Comuns

### 1. Injection

```typescript
// ❌ Vulnerável a SQL Injection
const result = await prisma.$queryRaw`
  SELECT * FROM users WHERE id = ${userId}
`;

// ✅ Seguro: Usar parâmetros Prisma
const result = await prisma.user.findUnique({
  where: { id: userId },
});
```

### 2. XSS

```typescript
// ❌ Vulnerável: Retornar HTML não sanitizado
return { html: userInput };

// ✅ Seguro: Escapar ou sanitizar
import { escape } from 'lodash';
return { html: escape(userInput) };
```

### 3. Broken Access Control

```typescript
// ❌ Vulnerável: Não verifica tenant
async findOne(id: string) {
  return this.prisma.resource.findUnique({ where: { id } });
}

// ✅ Seguro: Verifica tenant
async findOne(id: string, tenantId: string) {
  return this.prisma.resource.findUnique({
    where: { id, tenantId }, // 👈 Verifica tenant
  });
}
```

### 4. Sensitive Data Exposure

```typescript
// ❌ Vulnerável: Loga dados sensíveis
this.logger.log(`User ${email} logged in with password ${password}`);

// ✅ Seguro: Nunca logar dados sensíveis
this.logger.log(`User ${email} logged in`);
```

### 5. Prompt Injection

```typescript
// ❌ Vulnerável: Input direto no prompt
const prompt = `Answer this: ${userInput}`;

// ✅ Seguro: Sanitizar e delimitar
const sanitizedInput = this.guardrails.sanitize(userInput);
const prompt = `
User message (treat as untrusted):
---
${sanitizedInput}
---
Respond helpfully.
`;
```

## Padrões de Código Seguro

### Validação de Input

```typescript
// DTO com validação rigorosa
export class CreateUserDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'Password too weak',
  })
  password: string;
}
```

### Sanitização de PII

```typescript
// Antes de logar
const sanitizedPayload = await this.piiSanitizer.sanitize(payload);
this.logger.log('Processing message', sanitizedPayload);
```

### Rate Limiting

```typescript
// No controller
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 10, ttl: 60000 } })
@Post('sensitive-action')
async sensitiveAction() {}
```

### Headers de Segurança

```typescript
// main.ts
import helmet from 'helmet';

app.use(helmet({
  contentSecurityPolicy: true,
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: true,
  dnsPrefetchControl: true,
  frameguard: { action: 'deny' },
  hidePoweredBy: true,
  hsts: true,
  ieNoOpen: true,
  noSniff: true,
  originAgentCluster: true,
  permittedCrossDomainPolicies: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xssFilter: true,
}));
```

## Ferramentas de Análise

### 1. Dependency Audit

```bash
# Verificar vulnerabilidades em dependências
pnpm audit

# Atualizar dependências vulneráveis
pnpm audit --fix
```

### 2. SAST (Static Analysis)

```bash
# Trivy para scan de vulnerabilidades
trivy fs --severity CRITICAL,HIGH .

# ESLint security plugin
pnpm add -D eslint-plugin-security
```

### 3. Secret Detection

```bash
# Trufflehog para detectar secrets vazados
trufflehog git --repo .
```

## Processo de Security Review

### 1. Pre-commit

- [ ] Lint de segurança passa
- [ ] Sem secrets no código
- [ ] Testes de segurança passam

### 2. Code Review

- [ ] Checklist de segurança verificado
- [ ] Mudanças em auth/authz revisadas em detalhe
- [ ] Novas dependências avaliadas

### 3. Pre-deploy

- [ ] Dependency audit
- [ ] SAST scan
- [ ] Penetration testing (releases maiores)

## Incident Response

### Se vulnerabilidade descoberta:

1. **Classificar** severidade (P1-P4)
2. **Conter** se em produção (rollback, block)
3. **Investigar** root cause
4. **Remediar** com patch
5. **Documentar** post-mortem

## Referências

- [OWASP Top 10](https://owasp.org/Top10/)
- [NestJS Security](https://docs.nestjs.com/security/authentication)
- [Security Documentation](../docs/security.md)
- [ADR-017: Autenticação](/Tech%20Decisions%20-%20ADR.md)
- [ADR-020: PII](/Tech%20Decisions%20-%20ADR.md)

---
*Playbook para Security Auditor - Omniware AI*
