---
name: git-workflow
description: Gerencia workflow Git incluindo commits convencionais, branches, e boas práticas. Use quando criar commits, branches, fazer merges, ou qualquer operação Git.
---

# Git Workflow - Omniware AI

## Quando Usar
- Criando commits
- Gerenciando branches
- Fazendo merge/rebase
- Revisando histórico
- Resolvendo conflitos

## Conventional Commits

### Formato

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

### Types

| Type | Descrição | Exemplo |
|------|-----------|---------|
| `feat` | Nova funcionalidade | `feat(auth): add JWT refresh token rotation` |
| `fix` | Correção de bug | `fix(whatsapp): handle webhook signature validation` |
| `docs` | Documentação | `docs(readme): update installation instructions` |
| `style` | Formatação (não altera lógica) | `style(api): fix eslint warnings` |
| `refactor` | Refatoração (sem mudança de comportamento) | `refactor(session): extract cache logic to service` |
| `perf` | Melhoria de performance | `perf(db): add index on conversation.tenantId` |
| `test` | Testes | `test(auth): add unit tests for login flow` |
| `build` | Build/deps | `build(deps): upgrade prisma to 5.8.1` |
| `ci` | CI/CD | `ci(github): add security scan workflow` |
| `chore` | Tarefas gerais | `chore: update .gitignore` |
| `revert` | Reverter commit | `revert: feat(auth): add OAuth support` |

### Scopes Comuns do Projeto

```
auth, tenant, channels, whatsapp, webchat, conversation,
session, llm, guardrails, skills, knowledge, observability,
prisma, redis, queue, config, common, api, infra
```

### Exemplos de Commits

```bash
# Feature
feat(llm): add Anthropic Claude provider support

Add new provider for Anthropic Claude API with:
- Claude 3.5 Sonnet model support
- Streaming responses
- Token counting

Closes #123

# Bug fix
fix(session): prevent duplicate conversation creation

Race condition was causing duplicate conversations when
multiple messages arrived simultaneously. Added Redis
lock to ensure atomicity.

Fixes #456

# Breaking change
feat(api)!: change authentication to RS256

BREAKING CHANGE: JWT tokens now use RS256 algorithm.
All existing tokens will be invalidated.

Migration: Users need to re-authenticate after deploy.
```

## Branch Strategy

### Naming Convention

```
<type>/<ticket-id>-<short-description>
```

| Type | Uso | Exemplo |
|------|-----|---------|
| `feature/` | Nova funcionalidade | `feature/OW-123-add-instagram-channel` |
| `fix/` | Bug fix | `fix/OW-456-webhook-timeout` |
| `hotfix/` | Fix urgente em prod | `hotfix/OW-789-auth-crash` |
| `refactor/` | Refatoração | `refactor/OW-101-session-cleanup` |
| `docs/` | Documentação | `docs/OW-102-api-swagger` |
| `test/` | Testes | `test/OW-103-auth-e2e` |
| `chore/` | Manutenção | `chore/OW-104-deps-update` |

### Branch Flow

```
main (produção)
  │
  ├── develop (integração)
  │     │
  │     ├── feature/OW-123-new-feature
  │     │
  │     ├── fix/OW-456-bug-fix
  │     │
  │     └── refactor/OW-789-cleanup
  │
  └── hotfix/OW-999-critical-fix (merge direto em main)
```

## Comandos Úteis

### Commits

```bash
# Commit com mensagem estruturada
git commit -m "feat(scope): description"

# Commit interativo (escolher hunks)
git add -p

# Amend último commit (antes de push)
git commit --amend

# Fixup commit (para squash depois)
git commit --fixup=<commit-hash>
```

### Branches

```bash
# Criar e mudar para branch
git checkout -b feature/OW-123-description

# Listar branches
git branch -a

# Deletar branch local
git branch -d feature/OW-123-description

# Deletar branch remota
git push origin --delete feature/OW-123-description

# Atualizar lista de branches remotas
git fetch --prune
```

### Rebase e Merge

```bash
# Rebase interativo (limpar histórico)
git rebase -i HEAD~5

# Rebase em cima de develop
git rebase develop

# Merge com commit explícito
git merge --no-ff feature/OW-123

# Abort rebase/merge
git rebase --abort
git merge --abort
```

### Stash

```bash
# Guardar mudanças
git stash push -m "WIP: description"

# Listar stashes
git stash list

# Aplicar último stash
git stash pop

# Aplicar stash específico
git stash apply stash@{2}
```

### Histórico

```bash
# Log compacto
git log --oneline -20

# Log com graph
git log --graph --oneline --all

# Buscar commit por mensagem
git log --grep="OW-123"

# Mudanças em arquivo
git log -p -- path/to/file

# Quem modificou linha
git blame path/to/file
```

## Pre-commit Hooks

O projeto usa Husky + lint-staged:

```json
// package.json
{
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix",
      "prettier --write"
    ],
    "*.{json,md}": [
      "prettier --write"
    ]
  }
}
```

### Hooks Configurados

```bash
# .husky/pre-commit
pnpm lint-staged

# .husky/commit-msg
pnpm commitlint --edit $1
```

## Pull Request Guidelines

### Título

Seguir Conventional Commits:
```
feat(auth): add OAuth2 support for Google login
```

### Descrição Template

```markdown
## Summary
Brief description of what this PR does.

## Changes
- Change 1
- Change 2
- Change 3

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing performed

## Screenshots (if applicable)

## Related Issues
Closes #123
Related to #456

## Checklist
- [ ] Code follows project style guidelines
- [ ] Self-reviewed the code
- [ ] Added necessary documentation
- [ ] No new warnings introduced
```

### Review Checklist

- [ ] Commits seguem Conventional Commits?
- [ ] Branch name segue convenção?
- [ ] Código passa no lint/typecheck?
- [ ] Testes adicionados para novas funcionalidades?
- [ ] Sem secrets ou dados sensíveis?
- [ ] Documentação atualizada se necessário?

## Troubleshooting

### Desfazer Commits

```bash
# Desfazer último commit, manter mudanças staged
git reset --soft HEAD~1

# Desfazer último commit, manter mudanças unstaged
git reset HEAD~1

# Desfazer completamente (PERDA DE DADOS)
git reset --hard HEAD~1

# Reverter commit público (cria novo commit)
git revert <commit-hash>
```

### Conflitos

```bash
# Ver arquivos em conflito
git status

# Após resolver conflitos
git add <resolved-files>
git rebase --continue
# ou
git merge --continue

# Usar versão deles/nossa
git checkout --theirs <file>
git checkout --ours <file>
```

### Recuperar Trabalho

```bash
# Ver commits "perdidos"
git reflog

# Recuperar commit
git checkout <commit-hash>
git cherry-pick <commit-hash>
```

## Anti-Patterns

1. **NÃO** fazer commit de `.env` ou secrets
2. **NÃO** fazer force push em branches compartilhadas
3. **NÃO** commitar código comentado
4. **NÃO** fazer commits gigantes - dividir em commits lógicos
5. **NÃO** usar mensagens genéricas ("fix", "update", "wip")
6. **NÃO** misturar refactoring com features no mesmo commit
