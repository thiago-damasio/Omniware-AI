---
name: pr-review
description: Guia para revisão de Pull Requests seguindo padrões do projeto. Use quando revisar PRs, analisar diffs, ou preparar código para review.
---

# PR Review - Omniware AI

## Quando Usar
- Revisando Pull Requests
- Preparando código para review
- Analisando diffs e mudanças
- Dando feedback construtivo

## Checklist de Review

### 1. Estrutura e Organização

- [ ] PR tem escopo bem definido (uma feature/fix por PR)?
- [ ] Título segue Conventional Commits?
- [ ] Descrição explica o "porquê" das mudanças?
- [ ] Commits são atômicos e bem descritos?
- [ ] Não há commits de merge desnecessários?

### 2. Código

- [ ] Segue padrões NestJS do projeto?
- [ ] TypeScript strict mode respeitado?
- [ ] Sem `any` types desnecessários?
- [ ] DTOs com validação class-validator?
- [ ] Multi-tenancy respeitado em queries?
- [ ] Error handling apropriado?
- [ ] Logging útil adicionado?

### 3. Segurança

- [ ] Sem secrets ou credentials no código?
- [ ] Input validation em todos os endpoints?
- [ ] Autorização verificada (RBAC, ownership)?
- [ ] Sem vulnerabilidades OWASP óbvias?
- [ ] PII tratado adequadamente?

### 4. Performance

- [ ] Sem N+1 queries?
- [ ] Índices necessários adicionados?
- [ ] Pagination em listagens?
- [ ] Cache usado onde apropriado?
- [ ] Sem loops desnecessários?

### 5. Testes

- [ ] Testes unitários para lógica nova?
- [ ] Testes de integração se aplicável?
- [ ] Edge cases cobertos?
- [ ] Testes existentes ainda passam?
- [ ] Coverage não diminuiu?

### 6. Documentação

- [ ] JSDoc em funções públicas complexas?
- [ ] Swagger decorators nos endpoints?
- [ ] README atualizado se necessário?
- [ ] ADR criado para decisões arquiteturais?

## Categorias de Feedback

### Blocking (Requer Mudança)

Usar para problemas que **devem** ser corrigidos:

```markdown
🔴 **Blocking**: [Descrição do problema]

Motivo: [Por que isso é um problema]
Sugestão: [Como resolver]
```

Exemplos:
- Vulnerabilidades de segurança
- Bugs óbvios
- Violação de padrões críticos
- Performance issues sérios
- Falta de validação em input externo

### Suggestion (Recomendado)

Usar para melhorias que **deveriam** ser feitas:

```markdown
🟡 **Suggestion**: [Descrição da melhoria]

Motivo: [Por que isso seria melhor]
Exemplo:
\`\`\`typescript
// código sugerido
\`\`\`
```

Exemplos:
- Melhorias de legibilidade
- Otimizações não críticas
- Refatorações para melhor manutenção
- Testes adicionais

### Nitpick (Opcional)

Usar para preferências pessoais ou detalhes menores:

```markdown
💭 **Nitpick**: [Descrição]
```

Exemplos:
- Naming alternativo
- Formatação preferida
- Comentários extras
- Micro-otimizações

### Question (Esclarecimento)

Usar quando algo não está claro:

```markdown
❓ **Question**: [Sua pergunta]
```

### Praise (Elogio)

Usar para destacar código bem feito:

```markdown
✨ **Nice**: [O que está bom e por quê]
```

## Exemplos de Feedback

### Segurança

```markdown
🔴 **Blocking**: Missing tenant isolation

Este endpoint permite acesso a dados de qualquer tenant:

\`\`\`typescript
// Atual
async findAll() {
  return this.prisma.conversation.findMany();
}

// Deveria ser
async findAll(tenantId: string) {
  return this.prisma.conversation.findMany({
    where: { tenantId },
  });
}
\`\`\`
```

### Performance

```markdown
🟡 **Suggestion**: N+1 query detectado

O loop está fazendo uma query por item:

\`\`\`typescript
// Atual - N+1
for (const conv of conversations) {
  conv.messages = await this.getMessages(conv.id);
}

// Sugerido - 1 query
const conversations = await this.prisma.conversation.findMany({
  include: { messages: true },
});
\`\`\`
```

### Tipagem

```markdown
🟡 **Suggestion**: Tipo explícito ausente

Adicionar return type para melhor documentação:

\`\`\`typescript
// Atual
async findById(id: string) {
  return this.prisma.user.findUnique({ where: { id } });
}

// Sugerido
async findById(id: string): Promise<User | null> {
  return this.prisma.user.findUnique({ where: { id } });
}
\`\`\`
```

### Validação

```markdown
🔴 **Blocking**: Input não validado

Endpoint aceita qualquer payload sem validação:

\`\`\`typescript
// Atual
@Post()
create(@Body() data: any) { ... }

// Deveria usar DTO
@Post()
create(@Body() dto: CreateUserDto) { ... }
\`\`\`
```

### Logging

```markdown
💭 **Nitpick**: Log level poderia ser debug

Este log é muito frequente para info:

\`\`\`typescript
// Atual
this.logger.log(\`Processing message \${id}\`);

// Sugerido
this.logger.debug(\`Processing message \${id}\`);
\`\`\`
```

## Review Response Guidelines

### Para Autores

Ao receber feedback:

1. **Agradeça** o feedback construtivo
2. **Responda** a cada comentário (mesmo que seja "Done" ou "Fixed")
3. **Explique** decisões quando discordar
4. **Pergunte** se algo não está claro
5. **Não leve para o pessoal** - o review é sobre o código

### Para Reviewers

Ao dar feedback:

1. **Seja específico** - aponte linhas exatas
2. **Sugira soluções** - não apenas problemas
3. **Priorize** - nem tudo é blocking
4. **Seja construtivo** - foque em melhorar o código
5. **Reconheça** o bom trabalho

## Comandos Úteis para Review

```bash
# Ver diff do PR
git diff main...feature-branch

# Checkout PR localmente
gh pr checkout <pr-number>

# Ver arquivos alterados
git diff --name-only main...HEAD

# Ver estatísticas
git diff --stat main...HEAD

# Testar PR localmente
pnpm install && pnpm test && pnpm build
```

## Templates de Aprovação

### Approved

```markdown
✅ **Approved**

LGTM! Código está limpo e bem estruturado.

Pontos positivos:
- Boa cobertura de testes
- Error handling adequado
- Documentação clara
```

### Approved com Sugestões

```markdown
✅ **Approved** (com sugestões opcionais)

O código está bom para merge. Deixei algumas sugestões
que podem ser endereçadas neste PR ou em um follow-up.
```

### Request Changes

```markdown
🔄 **Changes Requested**

Há alguns pontos que precisam ser endereçados antes do merge:

1. [Blocking issue 1]
2. [Blocking issue 2]

Por favor, atualize e me avise para re-review.
```
