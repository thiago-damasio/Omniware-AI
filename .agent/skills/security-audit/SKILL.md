---
name: security-audit
description: Realiza auditoria de segurança seguindo OWASP Top 10 e boas práticas. Use quando revisar código para vulnerabilidades, implementar autenticação, validação de input, ou qualquer funcionalidade sensível à segurança.
---

# Security Audit - Omniware AI

## Quando Usar
- Revisando código para vulnerabilidades
- Implementando autenticação/autorização
- Validando inputs de usuários
- Trabalhando com dados sensíveis
- Configurando APIs externas

## OWASP Top 10 - Checklist

### 1. Broken Access Control (A01)

```typescript
// VULNERÁVEL: Sem verificação de ownership
async getConversation(id: string) {
  return this.prisma.conversation.findUnique({ where: { id } });
}

// SEGURO: Verificar tenant ownership
async getConversation(id: string, tenantId: string) {
  const conversation = await this.prisma.conversation.findUnique({
    where: { id },
  });

  if (!conversation || conversation.tenantId !== tenantId) {
    throw new ForbiddenException();
  }

  return conversation;
}
```

**Checklist:**
- [ ] Todas as queries filtram por `tenantId`?
- [ ] RBAC implementado para ações sensíveis?
- [ ] Endpoints admin protegidos por roles?
- [ ] IDs não são previsíveis (usar UUID)?

### 2. Cryptographic Failures (A02)

```typescript
// VULNERÁVEL: Dados sensíveis em plain text
const apiKey = config.get('OPENAI_API_KEY');
logger.log(`Using key: ${apiKey}`); // NUNCA LOGAR!

// SEGURO: Mascarar dados sensíveis
logger.log(`Using key: ${apiKey.slice(0, 8)}...`);
```

**Checklist:**
- [ ] Senhas hasheadas com bcrypt (cost >= 12)?
- [ ] API keys nunca logadas?
- [ ] JWT usa RS256 (não HS256 com secret fraco)?
- [ ] Dados sensíveis criptografados em repouso?
- [ ] HTTPS forçado em produção?

### 3. Injection (A03)

```typescript
// VULNERÁVEL: SQL Injection via raw query
const result = await prisma.$queryRawUnsafe(
  `SELECT * FROM users WHERE email = '${email}'`
);

// SEGURO: Parameterized query
const result = await prisma.$queryRaw`
  SELECT * FROM users WHERE email = ${email}
`;

// SEGURO: Usar Prisma ORM
const result = await prisma.user.findUnique({
  where: { email },
});
```

**Checklist:**
- [ ] Zero uso de `$queryRawUnsafe`?
- [ ] Inputs sempre validados com class-validator/Zod?
- [ ] Comandos shell com inputs sanitizados?
- [ ] NoSQL injection prevenido (se aplicável)?

### 4. Insecure Design (A04)

```typescript
// VULNERÁVEL: Rate limit ausente
@Post('login')
async login(@Body() dto: LoginDto) {
  return this.authService.login(dto);
}

// SEGURO: Rate limiting
@Post('login')
@Throttle(5, 60) // 5 tentativas por minuto
async login(@Body() dto: LoginDto) {
  return this.authService.login(dto);
}
```

**Checklist:**
- [ ] Rate limiting em endpoints sensíveis?
- [ ] Fail-secure por padrão (negar acesso em erro)?
- [ ] Secrets nunca em código (usar env vars)?
- [ ] Feature flags para funcionalidades experimentais?

### 5. Security Misconfiguration (A05)

```typescript
// Configuração Helmet (já implementado)
app.use(helmet({
  contentSecurityPolicy: true,
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: true,
  dnsPrefetchControl: true,
  frameguard: true,
  hidePoweredBy: true,
  hsts: true,
  ieNoOpen: true,
  noSniff: true,
  originAgentCluster: true,
  permittedCrossDomainPolicies: true,
  referrerPolicy: true,
  xssFilter: true,
}));

// CORS restritivo
app.enableCors({
  origin: config.get('CORS_ORIGINS').split(','),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
});
```

**Checklist:**
- [ ] Helmet configurado?
- [ ] CORS restrito a domínios específicos?
- [ ] Headers de segurança presentes?
- [ ] Stack traces não expostos em produção?
- [ ] Debug mode desabilitado em produção?

### 6. Vulnerable Components (A06)

```bash
# Verificar vulnerabilidades
pnpm audit

# Verificar com Snyk
npx snyk test

# Atualizar deps com vulnerabilidades
pnpm update --latest
```

**Checklist:**
- [ ] `pnpm audit` sem critical/high?
- [ ] Dependências atualizadas regularmente?
- [ ] Lockfile commitado (pnpm-lock.yaml)?
- [ ] CI verifica vulnerabilidades?

### 7. Authentication Failures (A07)

```typescript
// Configuração JWT segura
JwtModule.registerAsync({
  useFactory: (config: ConfigService) => ({
    privateKey: config.get('JWT_PRIVATE_KEY'),
    publicKey: config.get('JWT_PUBLIC_KEY'),
    signOptions: {
      algorithm: 'RS256',
      expiresIn: '15m', // Access token curto
    },
  }),
});

// Refresh token com rotação
async refreshToken(token: string) {
  const payload = this.verifyRefreshToken(token);

  // Invalidar token antigo
  await this.invalidateRefreshToken(token);

  // Emitir novos tokens
  return this.generateTokenPair(payload.userId);
}
```

**Checklist:**
- [ ] JWT RS256 (não HS256)?
- [ ] Access tokens curtos (15min)?
- [ ] Refresh tokens com rotação?
- [ ] Logout invalida tokens?
- [ ] Senha com requisitos mínimos?
- [ ] Brute force protegido?

### 8. Data Integrity Failures (A08)

```typescript
// Validar webhooks externos
async handleWhatsAppWebhook(req: Request) {
  const signature = req.headers['x-hub-signature-256'];
  const isValid = this.verifyWebhookSignature(
    req.rawBody,
    signature,
    config.get('WHATSAPP_APP_SECRET'),
  );

  if (!isValid) {
    throw new UnauthorizedException('Invalid webhook signature');
  }
}

// Verificar integridade de dados críticos
function verifyDataIntegrity(data: string, hash: string): boolean {
  const computed = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(computed),
    Buffer.from(hash),
  );
}
```

**Checklist:**
- [ ] Webhooks validados com signature?
- [ ] Downloads verificados com checksum?
- [ ] CI/CD pipeline protegido?
- [ ] Dependências de sources confiáveis?

### 9. Logging & Monitoring Failures (A09)

```typescript
// Logger estruturado (Pino)
private readonly logger = new Logger(MyService.name);

// CORRETO: Logar eventos de segurança
async login(dto: LoginDto) {
  try {
    const user = await this.validateCredentials(dto);
    this.logger.log({
      event: 'LOGIN_SUCCESS',
      userId: user.id,
      ip: request.ip,
    });
    return this.generateTokens(user);
  } catch (error) {
    this.logger.warn({
      event: 'LOGIN_FAILURE',
      email: dto.email, // NÃO logar senha!
      ip: request.ip,
      reason: error.message,
    });
    throw error;
  }
}

// ERRADO: Logar dados sensíveis
this.logger.log(`Login attempt: ${email}:${password}`); // NUNCA!
```

**Checklist:**
- [ ] Eventos de segurança logados?
- [ ] Dados sensíveis nunca em logs?
- [ ] Logs centralizados (Grafana/ELK)?
- [ ] Alertas para eventos suspeitos?
- [ ] Audit trail para ações críticas?

### 10. Server-Side Request Forgery (A10)

```typescript
// VULNERÁVEL: SSRF via URL do usuário
async fetchUrl(url: string) {
  return axios.get(url); // Pode acessar rede interna!
}

// SEGURO: Validar e restringir URLs
async fetchUrl(url: string) {
  const parsed = new URL(url);

  // Bloquear IPs internos
  const blockedPatterns = [
    /^localhost$/i,
    /^127\./,
    /^10\./,
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
    /^192\.168\./,
    /^169\.254\./,
  ];

  if (blockedPatterns.some(p => p.test(parsed.hostname))) {
    throw new BadRequestException('Invalid URL');
  }

  // Permitir apenas HTTPS
  if (parsed.protocol !== 'https:') {
    throw new BadRequestException('Only HTTPS allowed');
  }

  return axios.get(url, { timeout: 5000 });
}
```

**Checklist:**
- [ ] URLs externas validadas?
- [ ] IPs internos bloqueados?
- [ ] Timeouts configurados?
- [ ] Redirects limitados?

## Dados Sensíveis - PII

```typescript
// Sanitização de PII (já implementado em guardrails)
const patterns = {
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  phone: /\b(\+?55)?[\s.-]?\(?\d{2}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}\b/g,
  cpf: /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,
  creditCard: /\b\d{4}[\s.-]?\d{4}[\s.-]?\d{4}[\s.-]?\d{4}\b/g,
};

function sanitizePII(text: string): string {
  let sanitized = text;
  for (const [type, pattern] of Object.entries(patterns)) {
    sanitized = sanitized.replace(pattern, `[${type.toUpperCase()}_REDACTED]`);
  }
  return sanitized;
}
```

## Checklist Final de Security Review

### Input Validation
- [ ] Todos os inputs validados com DTOs?
- [ ] Tamanhos máximos definidos?
- [ ] Tipos corretos enforçados?
- [ ] Caracteres especiais escapados?

### Authentication
- [ ] JWT configurado corretamente?
- [ ] Tokens expiram apropriadamente?
- [ ] Refresh token rotation?
- [ ] Logout funciona?

### Authorization
- [ ] Multi-tenancy enforçado?
- [ ] RBAC implementado?
- [ ] Ownership verificado?

### Data Protection
- [ ] PII identificado e protegido?
- [ ] Encryption em rest e transit?
- [ ] Logs sanitizados?

### Infrastructure
- [ ] Secrets em env vars?
- [ ] HTTPS forçado?
- [ ] Headers de segurança?
- [ ] Rate limiting?

### Monitoring
- [ ] Eventos de segurança logados?
- [ ] Alertas configurados?
- [ ] Audit trail?
