# Omniware AI - Segurança

## Visão Geral

A segurança no Omniware AI é um **princípio arquitetural**, não uma feature. O sistema foi projetado para atender requisitos enterprise de segurança e compliance.

## Modelo de Autenticação

### JWT (JSON Web Tokens)

| Aspecto | Configuração |
|---------|--------------|
| Algoritmo | RS256 (assimétrico) |
| Access Token TTL | 15 minutos |
| Refresh Token TTL | 7 dias |
| Rotação | Refresh token rotation ativa |

**Estrutura do Token:**
```typescript
interface JWTPayload {
  sub: string;          // User ID
  tenantId: string;     // Tenant ID
  roles: string[];      // ['admin', 'operator', 'viewer']
  permissions: string[]; // ['conversations:read', 'skills:manage']
  iat: number;          // Issued at
  exp: number;          // Expiration
}
```

### SSO Enterprise

- **SAML 2.0**: Para integrações enterprise
- **OIDC**: Compatível com Auth0, Okta, Azure AD

### Provider Options

| Opção | Uso | Justificativa |
|-------|-----|---------------|
| Auth0 | SaaS | Gerenciado, rápido onboarding |
| Keycloak | On-premise | Self-hosted para compliance |

## Autorização (RBAC)

### Roles Padrão

| Role | Descrição | Permissões Principais |
|------|-----------|----------------------|
| `owner` | Dono do tenant | Acesso total, incluindo billing |
| `admin` | Administrador | Gerencia usuários, configurações |
| `operator` | Operador cockpit | Takeover conversas, monitoramento |
| `viewer` | Visualização | Dashboards, relatórios (read-only) |
| `developer` | Desenvolvedor | Skills, flows, APIs |

### Implementação com CASL.js

```typescript
// Exemplo de definição de abilities
const ability = defineAbility((can, cannot) => {
  if (user.role === 'admin') {
    can('manage', 'all');
    cannot('delete', 'Tenant'); // Apenas owner pode deletar tenant
  }
  
  if (user.role === 'operator') {
    can('read', 'Conversation');
    can('update', 'Conversation', { status: 'HUMAN_TAKEOVER' });
    cannot('delete', 'Conversation');
  }
});
```

## Criptografia

### Em Trânsito

| Protocolo | Configuração |
|-----------|--------------|
| TLS | 1.3 (obrigatório) |
| Ciphers | TLS_AES_256_GCM_SHA384 preferencial |
| HSTS | Enabled, max-age=31536000 |

### Em Repouso

| Camada | Método | Gerenciamento |
|--------|--------|---------------|
| Database (RDS) | AES-256 | AWS KMS |
| S3 Buckets | AES-256 | AWS KMS |
| Redis (ElastiCache) | AES-256 | AWS KMS |

### Campos Sensíveis

Criptografia em nível de campo para:
- Números de telefone
- Conteúdo de mensagens (opcional por tenant)
- Tokens de integração
- Dados de pagamento

**Implementação:**
```typescript
// Usando AES-256-GCM
const encryptField = (plaintext: string, key: Buffer): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  // ...
};
```

## Gestão de Secrets

### AWS Secrets Manager

```bash
# Estrutura de secrets
/omniware/prod/
├── database/
│   └── credentials     # DB user/password
├── llm/
│   ├── openai          # OPENAI_API_KEY
│   ├── anthropic       # ANTHROPIC_API_KEY
│   └── google          # GOOGLE_AI_API_KEY
├── channels/
│   └── whatsapp        # Meta API tokens
└── auth/
    └── jwt-keys        # RSA key pair
```

### Rotação Automática

| Secret | Intervalo | Método |
|--------|-----------|--------|
| DB Credentials | 30 dias | Secrets Manager rotation |
| JWT Keys | 90 dias | Key rotation com overlap |
| API Keys | Sob demanda | Manual via console |

## Guardrails de Segurança

### PII Detection

Detecção automática de dados sensíveis:

| Padrão | Regex/Método | Ação |
|--------|--------------|------|
| CPF | `/\d{3}\.\d{3}\.\d{3}-\d{2}/` | Mascara: `***.***.***-**` |
| Cartão de crédito | `/\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}/` | Mascara: `****-****-****-1234` |
| E-mail | `/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/` | Mascara: `u***@***.com` |
| Telefone | `/\(\d{2}\)\s?\d{4,5}-\d{4}/` | Mascara: `(**) *****-1234` |

**Implementação adicional:**
- Microsoft Presidio para detecção avançada
- Detecção de contexto (ex: "meu CPF é...")

### Policy Engine

Políticas declarativas por tenant:

```yaml
# Exemplo de política
policies:
  - name: no_competitor_mentions
    type: content_filter
    action: block
    patterns:
      - "concorrente X"
      - "usar produto Y"
    response: "Desculpe, não posso ajudar com isso."
    
  - name: business_hours_only
    type: time_restriction
    hours: "08:00-18:00"
    timezone: "America/Sao_Paulo"
    fallback: "Nosso horário de atendimento é das 8h às 18h."
```

### Safety Filter

Filtragem de conteúdo em respostas LLM:
- Toxicidade
- Conteúdo adulto
- Incitação a violência
- Discriminação

## Rate Limiting

### Implementação

Token Bucket algorithm via Redis:

```typescript
interface RateLimitConfig {
  global: { requestsPerMinute: 10000 };
  perTenant: {
    FREE: { requestsPerMinute: 100 };
    PRO: { requestsPerMinute: 1000 };
    ENTERPRISE: { requestsPerMinute: 10000 }; // ou custom
  };
  perIP: { requestsPerMinute: 20 }; // não autenticado
}
```

### Headers de Resposta

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 950
X-RateLimit-Reset: 1737123456
Retry-After: 60  # (quando limitado)
```

## Multi-Tenant Security

### Isolamento

**Row-Level Security (RLS)** no PostgreSQL:
```sql
-- Política de isolamento por tenant
CREATE POLICY tenant_isolation ON conversations
  FOR ALL
  TO authenticated_role
  USING (tenant_id = current_setting('app.tenant_id')::uuid);

-- Set no início de cada request
SET LOCAL app.tenant_id = 'uuid-do-tenant';
```

### Separação de Dados

| Camada | Isolamento |
|--------|------------|
| Database | RLS por tenant_id |
| Redis | Prefixo de key por tenant |
| S3 | Path segregation: `s3://bucket/{tenant_id}/` |
| Logs | Field `tenantId` em todos os logs |

## Auditoria

### Eventos Auditados

| Categoria | Eventos |
|-----------|---------|
| Auth | login, logout, token_refresh, login_failed |
| Access | conversation_view, conversation_takeover |
| Config | settings_change, skill_create, flow_publish |
| Admin | user_create, user_delete, role_change |
| Data | export_request, data_delete |

### Formato de Audit Log

```json
{
  "timestamp": "2026-01-17T14:00:00Z",
  "eventType": "conversation_takeover",
  "actor": {
    "userId": "user-uuid",
    "email": "operator@company.com",
    "role": "operator"
  },
  "target": {
    "type": "conversation",
    "id": "conv-uuid"
  },
  "context": {
    "tenantId": "tenant-uuid",
    "ipAddress": "200.xxx.xxx.xxx",
    "userAgent": "Mozilla/5.0..."
  },
  "result": "success"
}
```

### Retenção

| Tipo de Log | Retenção | Storage |
|-------------|----------|---------|
| Audit logs | 7 anos | S3 Glacier |
| Application logs | 90 dias | Loki |
| Access logs | 30 dias | CloudWatch |

## Compliance

### Frameworks Suportados

| Framework | Status | Notas |
|-----------|--------|-------|
| LGPD | ✅ Em conformidade | PII detection, data export, deletion |
| GDPR | ✅ Em conformidade | Subset de LGPD |
| SOC 2 Type II | 🎯 Roadmap | Q3 2026 |
| ISO 27001 | 🎯 Roadmap | Q4 2026 |

### Direitos do Titular (LGPD)

| Direito | Implementação |
|---------|---------------|
| Acesso | API `/data/export` com dados em JSON |
| Retificação | Endpoints de update com audit trail |
| Eliminação | Soft delete + hard delete após período |
| Portabilidade | Export em formato interoperável |

## Incident Response

### Classificação

| Severidade | Descrição | SLA Response |
|------------|-----------|--------------|
| P1 (Critical) | Breach confirmado | 15 min |
| P2 (High) | Vulnerabilidade explorada | 1 hora |
| P3 (Medium) | Tentativa detectada | 4 horas |
| P4 (Low) | Anomalia identificada | 24 horas |

### Runbook Básico

1. **Detecção** → Alert via Grafana/PagerDuty
2. **Contenção** → Isolar sistemas afetados
3. **Investigação** → Análise de logs e traces
4. **Remediação** → Patch e rotação de credentials
5. **Comunicação** → Notificar stakeholders
6. **Post-mortem** → Documentar e melhorar

## Variáveis de Ambiente Sensíveis

```bash
# ⚠️ NUNCA commitar em repositório

# Auth
JWT_PRIVATE_KEY=          # RSA private key (via Secrets Manager)
JWT_PUBLIC_KEY=           # RSA public key

# LLM Providers  
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_AI_API_KEY=AI...

# Database
DATABASE_URL=postgresql://user:pass@host:5432/db

# Channels
WHATSAPP_TOKEN=...
WHATSAPP_VERIFY_TOKEN=...
WHATSAPP_APP_SECRET=...   # Para verificar webhooks

# AWS
AWS_ACCESS_KEY_ID=        # Ou usar IAM roles (preferencial)
AWS_SECRET_ACCESS_KEY=
```

---
*Última atualização: Janeiro 2026*
