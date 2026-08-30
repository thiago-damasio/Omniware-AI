---
name: test-coverage
description: Analisa cobertura de testes e identifica gaps críticos. Use quando verificar cobertura, identificar código não testado, ou priorizar quais testes escrever.
---

# Test Coverage Analysis - Omniware AI

## Quando Usar
- Analisando relatórios de coverage
- Identificando código não testado
- Priorizando testes a escrever
- Revisando PRs sem testes adequados

## Comandos de Coverage

```bash
# Coverage completo
pnpm test:cov

# Coverage de arquivo específico
pnpm jest --coverage --collectCoverageFrom="src/modules/auth/**/*.ts"

# Coverage com detalhes de linhas
pnpm jest --coverage --coverageReporters="text" "text-summary"

# Gerar relatório HTML
pnpm jest --coverage --coverageReporters="html"
# Abrir: coverage/lcov-report/index.html
```

## Interpretando Coverage

### Métricas

| Métrica | Descrição | Target |
|---------|-----------|--------|
| **Statements** | % de statements executados | >= 80% |
| **Branches** | % de branches (if/else) testados | >= 80% |
| **Functions** | % de funções chamadas | >= 80% |
| **Lines** | % de linhas executadas | >= 80% |

### Leitura do Relatório

```
----------------------|---------|----------|---------|---------|
File                  | % Stmts | % Branch | % Funcs | % Lines |
----------------------|---------|----------|---------|---------|
All files             |   75.5  |   68.2   |   80.1  |   76.3  |
 src/modules/auth     |   92.3  |   88.5   |   95.0  |   93.1  |  ✅
 src/modules/llm      |   45.2  |   32.1   |   50.0  |   46.8  |  ❌
 src/modules/session  |   85.7  |   78.9   |   90.0  |   86.2  |  ⚠️
----------------------|---------|----------|---------|---------|
```

### Cores no Relatório HTML

- 🟢 **Verde** (>= 80%): Boa cobertura
- 🟡 **Amarelo** (50-79%): Precisa atenção
- 🔴 **Vermelho** (< 50%): Crítico

## Priorização de Testes

### Alta Prioridade (Testar Primeiro)

1. **Código de Segurança**
   - Autenticação/Autorização
   - Validação de input
   - Sanitização de dados
   - Guardrails

2. **Lógica de Negócio Core**
   - Session management
   - Orchestrator
   - Skill execution
   - Message processing

3. **Integrações Externas**
   - WhatsApp webhook
   - LLM providers
   - Database operations

### Média Prioridade

4. **Controllers**
   - Validação de DTOs
   - Response formatting
   - Error handling

5. **Utils e Helpers**
   - Funções de transformação
   - Validadores customizados

### Baixa Prioridade

6. **Código Boilerplate**
   - Modules simples
   - DTOs sem lógica
   - Configurações

## Identificando Gaps Críticos

### Script de Análise

```bash
# Arquivos com menor coverage
pnpm jest --coverage --json --outputFile=coverage.json

# Parse para encontrar arquivos críticos
node -e "
const coverage = require('./coverage/coverage-summary.json');
Object.entries(coverage)
  .filter(([k]) => k !== 'total')
  .map(([file, data]) => ({
    file: file.replace(process.cwd(), ''),
    lines: data.lines.pct,
    branches: data.branches.pct,
  }))
  .filter(f => f.lines < 80 || f.branches < 80)
  .sort((a, b) => a.lines - b.lines)
  .forEach(f => console.log(\`\${f.lines}% | \${f.branches}% | \${f.file}\`));
"
```

### Checklist de Gaps

```markdown
## Análise de Coverage - [Data]

### Arquivos Críticos (< 50%)
- [ ] `src/modules/llm/llm.service.ts` - 45% lines
- [ ] `src/modules/skills/executor.service.ts` - 38% lines

### Arquivos Atenção (50-79%)
- [ ] `src/modules/session/session.service.ts` - 72% lines
- [ ] `src/modules/guardrails/guardrails.service.ts` - 65% lines

### Branches Não Cobertos
- [ ] `auth.service.ts:45` - else branch para token expirado
- [ ] `orchestrator.service.ts:112` - catch block para LLM error

### Próximas Ações
1. Priorizar testes para código de segurança
2. Adicionar testes de error handling em llm.service
3. Cobrir edge cases em session management
```

## Estratégias para Aumentar Coverage

### 1. Testar Error Paths

```typescript
describe('error handling', () => {
  it('should handle database errors', async () => {
    mockPrisma.user.findUnique.mockRejectedValue(new Error('DB Error'));

    await expect(service.findUser('1')).rejects.toThrow('DB Error');
  });

  it('should handle external API timeout', async () => {
    mockAxios.get.mockRejectedValue(new Error('Timeout'));

    await expect(service.fetchExternal()).rejects.toThrow();
  });
});
```

### 2. Testar Branches

```typescript
// Código
function getStatus(user: User): string {
  if (user.isActive && user.isVerified) {
    return 'active';
  } else if (user.isActive) {
    return 'pending_verification';
  } else {
    return 'inactive';
  }
}

// Testes para cada branch
describe('getStatus', () => {
  it('returns active when active and verified', () => {
    expect(getStatus({ isActive: true, isVerified: true })).toBe('active');
  });

  it('returns pending when active but not verified', () => {
    expect(getStatus({ isActive: true, isVerified: false })).toBe('pending_verification');
  });

  it('returns inactive when not active', () => {
    expect(getStatus({ isActive: false, isVerified: true })).toBe('inactive');
    expect(getStatus({ isActive: false, isVerified: false })).toBe('inactive');
  });
});
```

### 3. Testar Edge Cases

```typescript
describe('edge cases', () => {
  it('handles empty input', async () => {
    const result = await service.process('');
    expect(result).toEqual({ processed: true, data: null });
  });

  it('handles null values', async () => {
    const result = await service.process(null);
    expect(result).toBeNull();
  });

  it('handles very long input', async () => {
    const longInput = 'a'.repeat(10000);
    await expect(service.process(longInput)).rejects.toThrow('Input too long');
  });

  it('handles special characters', async () => {
    const result = await service.process('<script>alert("xss")</script>');
    expect(result.data).not.toContain('<script>');
  });
});
```

### 4. Testar Guards e Interceptors

```typescript
describe('JwtAuthGuard', () => {
  it('allows valid token', async () => {
    const context = createMockExecutionContext({
      headers: { authorization: 'Bearer valid-token' },
    });

    mockJwtService.verify.mockReturnValue({ userId: '1' });

    expect(await guard.canActivate(context)).toBe(true);
  });

  it('rejects missing token', async () => {
    const context = createMockExecutionContext({
      headers: {},
    });

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects expired token', async () => {
    const context = createMockExecutionContext({
      headers: { authorization: 'Bearer expired-token' },
    });

    mockJwtService.verify.mockImplementation(() => {
      throw new Error('Token expired');
    });

    await expect(guard.canActivate(context)).rejects.toThrow();
  });
});
```

## Configuração de Thresholds

```javascript
// jest.config.js
module.exports = {
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
    // Thresholds específicos por módulo
    './src/modules/auth/**/*.ts': {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90,
    },
    './src/modules/guardrails/**/*.ts': {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90,
    },
  },
};
```

## Excluindo Código de Coverage

```typescript
// Excluir arquivo inteiro
/* istanbul ignore file */

// Excluir função
/* istanbul ignore next */
function debugOnly() {
  // código de debug
}

// Excluir branch
if (process.env.DEBUG /* istanbul ignore next */ || forceDebug) {
  // ...
}
```

### O que Excluir (com parcimônia)

- Código de debug/development only
- Imports de tipos
- Código gerado automaticamente
- Branches impossíveis de alcançar

### O que NÃO Excluir

- Error handling
- Validações
- Lógica de negócio
- Código de segurança

## CI Integration

```yaml
# .github/workflows/test.yml
- name: Run tests with coverage
  run: pnpm test:cov

- name: Check coverage thresholds
  run: |
    COVERAGE=$(cat coverage/coverage-summary.json | jq '.total.lines.pct')
    if (( $(echo "$COVERAGE < 80" | bc -l) )); then
      echo "Coverage is below 80%: $COVERAGE"
      exit 1
    fi

- name: Upload coverage to Codecov
  uses: codecov/codecov-action@v3
  with:
    file: ./coverage/lcov.info
```

## Relatório de Coverage Template

```markdown
# Coverage Report - Sprint X

## Summary
| Metric | Current | Target | Status |
|--------|---------|--------|--------|
| Lines | 78.5% | 80% | ⚠️ |
| Branches | 72.3% | 80% | ❌ |
| Functions | 85.2% | 80% | ✅ |
| Statements | 79.1% | 80% | ⚠️ |

## Critical Gaps
1. **llm.service.ts** - 45% (missing error handling tests)
2. **orchestrator.service.ts** - 52% (missing flow tests)

## Actions
- [ ] Add error path tests for LLM service
- [ ] Cover all orchestrator branches
- [ ] Add integration tests for session flow

## Trend
- Sprint N-1: 72%
- Sprint N: 78.5% (+6.5%)
```
