---
name: dependency-audit
description: Audita dependências para vulnerabilidades, atualizações e melhores práticas. Use quando verificar segurança de deps, atualizar packages, ou avaliar novas dependências.
---

# Dependency Audit - Omniware AI

## Quando Usar
- Verificando vulnerabilidades em dependências
- Atualizando packages
- Avaliando novas dependências antes de instalar
- Preparando release para produção
- Revisando PRs que adicionam deps

## Comandos de Auditoria

### pnpm audit

```bash
# Auditoria básica
pnpm audit

# Apenas produção
pnpm audit --prod

# JSON output
pnpm audit --json > audit-report.json

# Fix automático (quando possível)
pnpm audit --fix
```

### npm-check-updates

```bash
# Instalar globalmente
npm i -g npm-check-updates

# Ver atualizações disponíveis
ncu

# Ver apenas major updates
ncu --target major

# Atualizar package.json (não instala)
ncu -u

# Atualizar e instalar
ncu -u && pnpm install
```

### Snyk

```bash
# Scan de vulnerabilidades
npx snyk test

# Monitorar projeto
npx snyk monitor

# Fix interativo
npx snyk wizard
```

## Análise de Vulnerabilidades

### Severidade

| Nível | Ação | SLA |
|-------|------|-----|
| **Critical** | Bloqueia deploy | Imediato |
| **High** | Bloqueia deploy | 24h |
| **Medium** | Planeja fix | 1 semana |
| **Low** | Backlog | Próxima sprint |

### Avaliação de Risco

```markdown
## Vulnerabilidade: [CVE-XXXX-XXXXX]

**Package**: lodash@4.17.15
**Severity**: High
**Type**: Prototype Pollution

### Impacto no Projeto
- [ ] Package é usado em produção?
- [ ] Funcionalidade vulnerável é utilizada?
- [ ] Dados sensíveis são processados?
- [ ] Endpoint público expõe vulnerabilidade?

### Mitigação
- [ ] Atualização disponível?
- [ ] Workaround possível?
- [ ] Pode remover dependência?

### Decisão
[Atualizar/Mitigar/Aceitar risco/Remover]
```

## Avaliação de Novas Dependências

### Checklist Antes de Instalar

```markdown
## Avaliação: [package-name]

### Métricas
- [ ] Downloads semanais: > 10k?
- [ ] Última atualização: < 6 meses?
- [ ] Issues abertas: proporção razoável?
- [ ] Licença: compatível (MIT, Apache, BSD)?
- [ ] Tamanho: bundle size aceitável?
- [ ] Dependências: não traz muitas transitive deps?

### Segurança
- [ ] Sem vulnerabilidades conhecidas?
- [ ] Maintainers confiáveis?
- [ ] Repositório verificado (não typosquatting)?

### Alternativas Consideradas
1. [alternativa 1] - motivo de rejeição
2. [alternativa 2] - motivo de rejeição

### Decisão
[Aprovado/Rejeitado] - Justificativa
```

### Ferramentas de Análise

```bash
# Tamanho do bundle
npx bundlephobia [package-name]

# Análise de licenças
npx license-checker --summary

# Dependências não utilizadas
npx depcheck

# Análise de segurança do registry
npx socket-security scan
```

## Manutenção de Dependências

### Estratégia de Atualização

| Tipo | Frequência | Automação |
|------|------------|-----------|
| **Patch** (x.x.X) | Semanal | Dependabot |
| **Minor** (x.X.0) | Quinzenal | Dependabot + Review |
| **Major** (X.0.0) | Mensal | Manual + Testes |

### Dependabot Config

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 10
    groups:
      development:
        patterns:
          - "@types/*"
          - "eslint*"
          - "prettier*"
          - "jest*"
        update-types:
          - "minor"
          - "patch"
      production:
        patterns:
          - "*"
        exclude-patterns:
          - "@types/*"
          - "eslint*"
          - "prettier*"
          - "jest*"
    ignore:
      # Major updates que requerem migração
      - dependency-name: "prisma"
        update-types: ["version-update:semver-major"]
```

## Dependências do Projeto

### Core (Críticas)

```json
{
  "@nestjs/core": "^10.x",        // Framework principal
  "@prisma/client": "^5.x",       // ORM
  "ioredis": "^5.x",              // Cache
  "bullmq": "^5.x",               // Filas
  "@nestjs/jwt": "^10.x",         // Auth
  "class-validator": "^0.14.x"    // Validação
}
```

### LLM Providers

```json
{
  "openai": "^4.x",                    // OpenAI API
  "@anthropic-ai/sdk": "^0.14.x",      // Anthropic Claude
  "@google/generative-ai": "^0.2.x"    // Google Gemini
}
```

### Observabilidade

```json
{
  "pino": "^8.x",           // Logging
  "langfuse": "^3.x"        // LLM Tracing
}
```

## Lockfile

### Importância do pnpm-lock.yaml

```markdown
⚠️ SEMPRE commit do lockfile

✅ Garante builds reproduzíveis
✅ Previne supply chain attacks
✅ Facilita debugging de regressões
✅ CI usa mesmas versões exatas
```

### Verificação de Integridade

```bash
# Verificar se lockfile está sincronizado
pnpm install --frozen-lockfile

# CI deve usar
pnpm install --frozen-lockfile --prefer-offline
```

## Supply Chain Security

### Práticas Recomendadas

1. **Verificar publishers**
   ```bash
   npm view [package] maintainers
   ```

2. **Pinagem de versões**
   ```json
   // Para deps críticas, considerar versão exata
   "openai": "4.28.0"  // Não "^4.28.0"
   ```

3. **Audit em CI**
   ```yaml
   - name: Security audit
     run: pnpm audit --audit-level=high
   ```

4. **Lock de registry**
   ```
   # .npmrc
   registry=https://registry.npmjs.org/
   ```

### Sinais de Alerta

- Package com nome similar a popular (typosquatting)
- Maintainer único com pouca história
- Muitas dependências para funcionalidade simples
- Código minificado no repository
- Post-install scripts suspeitos

## Relatório de Auditoria

### Template

```markdown
# Dependency Audit Report - [Data]

## Summary
| Metric | Count |
|--------|-------|
| Total Dependencies | 245 |
| Direct | 42 |
| Transitive | 203 |
| Vulnerabilities | 3 |
| Outdated (major) | 8 |
| Outdated (minor) | 15 |

## Critical Vulnerabilities
| Package | Severity | CVE | Fix Available | Action |
|---------|----------|-----|---------------|--------|
| lodash | High | CVE-2021-23337 | Yes (4.17.21) | Update |

## Pending Updates
| Package | Current | Latest | Type | Risk |
|---------|---------|--------|------|------|
| prisma | 5.7.0 | 5.8.1 | minor | Low |
| nestjs | 10.2.0 | 10.3.0 | minor | Low |

## Actions Required
1. [ ] Update lodash to 4.17.21 (security)
2. [ ] Review prisma migration guide
3. [ ] Schedule NestJS update

## Next Audit
Scheduled: [Data + 2 semanas]
```

## Comandos Úteis

```bash
# Lista todas as dependências diretas
pnpm list --depth=0

# Lista dependências de um package específico
pnpm why [package-name]

# Encontra duplicatas
pnpm dedupe --check

# Remove deps não utilizadas
pnpm prune

# Rebuild packages nativos
pnpm rebuild

# Limpar cache
pnpm store prune
```

## Checklist de Auditoria

- [ ] `pnpm audit` sem critical/high?
- [ ] Lockfile commitado e atualizado?
- [ ] Nenhuma dep não utilizada?
- [ ] Licenças compatíveis?
- [ ] Deps de dev não em produção?
- [ ] Versões pinadas para críticas?
- [ ] Dependabot configurado?
- [ ] CI verifica vulnerabilidades?
