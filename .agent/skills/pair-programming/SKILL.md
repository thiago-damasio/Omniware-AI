---
name: pair-programming
description: Guia de boas práticas para pair programming com IA. Use quando iniciar sessão de desenvolvimento, planejar tarefas, ou otimizar colaboração com assistente de código.
---

# Pair Programming com IA - Omniware AI

## Quando Usar
- Iniciando nova tarefa de desenvolvimento
- Planejando implementação
- Debugging complexo
- Code review colaborativo
- Aprendizado de novas tecnologias

## Princípios de Colaboração Efetiva

### 1. Comunicação Clara

```markdown
✅ BOM: Contexto específico
"Preciso implementar rate limiting no endpoint /api/conversations.
Já temos Redis configurado. Quero limitar a 100 requests/minuto por tenant."

❌ RUIM: Contexto vago
"Adiciona rate limiting no projeto"
```

### 2. Iteração Incremental

```markdown
✅ BOM: Passos pequenos
1. "Primeiro, vamos criar o guard de rate limit"
2. "Agora, vamos adicionar o decorator"
3. "Por fim, vamos escrever os testes"

❌ RUIM: Tudo de uma vez
"Implementa rate limiting completo com testes, documentação e deploy"
```

### 3. Validação Contínua

```markdown
✅ BOM: Verificar a cada passo
- "O código compila?"
- "Os testes passam?"
- "A funcionalidade funciona como esperado?"

❌ RUIM: Esperar até o final
- Escrever centenas de linhas antes de testar
```

## Workflow Recomendado

### Fase 1: Planejamento

```markdown
1. **Definir objetivo**
   "Quero adicionar autenticação OAuth com Google"

2. **Explorar contexto**
   "Quais módulos de auth já existem?"
   "Como está estruturada a autenticação atual?"

3. **Criar plano**
   - [ ] Configurar Google OAuth credentials
   - [ ] Criar endpoint de callback
   - [ ] Integrar com sistema JWT existente
   - [ ] Adicionar testes
   - [ ] Documentar no Swagger

4. **Validar plano**
   "Esse plano faz sentido? Esqueci algo?"
```

### Fase 2: Implementação

```markdown
1. **Um item por vez**
   "Vamos começar pelo primeiro item: configurar credentials"

2. **Mostrar código existente**
   "Aqui está o auth.service.ts atual: [código]"

3. **Revisar mudanças**
   "Essa implementação está correta?"

4. **Testar**
   "Vamos rodar os testes antes de continuar"
```

### Fase 3: Finalização

```markdown
1. **Code review**
   "Revise o código completo para problemas"

2. **Testes**
   "Temos cobertura adequada?"

3. **Documentação**
   "Swagger está atualizado?"

4. **Commit**
   "Gere uma mensagem de commit seguindo conventional commits"
```

## Técnicas de Prompt Efetivas

### Para Implementação

```markdown
# Contexto + Objetivo + Restrições

"Contexto: Projeto NestJS com Prisma, multi-tenant.
Objetivo: Criar endpoint para listar conversations com pagination.
Restrições:
- Filtrar por tenantId do usuário autenticado
- Máximo 100 items por página
- Ordenar por updatedAt desc"
```

### Para Debugging

```markdown
# Erro + Código + O que já tentou

"Erro: 'Cannot read property id of undefined' na linha 45
Código: [cole o código relevante]
Já tentei:
- Verificar se user existe antes de acessar
- Adicionar log para ver o valor
Stack trace: [cole o stack trace]"
```

### Para Code Review

```markdown
# Código + Aspectos para revisar

"Revise este código focando em:
1. Segurança (SQL injection, XSS)
2. Performance (N+1 queries)
3. Tipagem TypeScript
4. Padrões NestJS

[cole o código]"
```

### Para Refatoração

```markdown
# Código atual + Problema + Objetivo

"Código atual: [código]
Problema: Função muito longa (80 linhas), difícil de testar
Objetivo: Quebrar em funções menores, manter comportamento"
```

## Anti-Patterns a Evitar

### 1. Cargo Cult Programming

```markdown
❌ RUIM: Copiar sem entender
"Funciona, não sei por quê, não vou mexer"

✅ BOM: Entender antes de usar
"Pode explicar por que usamos essa abordagem?"
```

### 2. Over-Reliance

```markdown
❌ RUIM: Aceitar tudo sem questionar
[Aceita código gerado sem revisar]

✅ BOM: Validar criticamente
"Esse código lida com edge cases como input vazio?"
```

### 3. Context Switching Excessivo

```markdown
❌ RUIM: Pular entre tarefas
"Faz feature A... não, espera, faz B... volte para A"

✅ BOM: Completar uma tarefa
"Vamos terminar A completamente antes de começar B"
```

### 4. Escopo Infinito

```markdown
❌ RUIM: Expandir indefinidamente
"Já que estamos aqui, vamos também refatorar todo o módulo"

✅ BOM: Manter escopo
"Vou anotar essa melhoria para depois, agora foco no objetivo"
```

## Comandos Úteis para Sessão

### Início de Sessão

```markdown
"Vou trabalhar em [feature/bug].
Aqui está o contexto:
- Issue: [link ou descrição]
- Arquivos relevantes: [lista]
- O que já foi feito: [contexto]"
```

### Durante Desenvolvimento

```markdown
"Mostra o código atual de [arquivo]"
"Executa os testes do módulo [nome]"
"Qual o status do build?"
"Commita com mensagem: [tipo]: [descrição]"
```

### Fim de Sessão

```markdown
"Resume o que fizemos hoje"
"Quais são os próximos passos?"
"Cria PR com as mudanças"
```

## Checklist de Sessão

### Antes de Começar

- [ ] Objetivo claro definido?
- [ ] Contexto necessário fornecido?
- [ ] Branch criada?
- [ ] Ambiente funcionando?

### Durante

- [ ] Testando incrementalmente?
- [ ] Commitando frequentemente?
- [ ] Documentando decisões?
- [ ] Mantendo escopo?

### Ao Finalizar

- [ ] Testes passam?
- [ ] Code review feito?
- [ ] Documentação atualizada?
- [ ] PR criado?
- [ ] Próximos passos documentados?

## Integração com Outras Skills

Este skill funciona bem em conjunto com:

| Skill | Uso |
|-------|-----|
| `git-workflow` | Commits e branches |
| `test-generator` | Criar testes |
| `pr-review` | Revisar código |
| `code-simplifier` | Refatorar |
| `nestjs-patterns` | Padrões do projeto |

## Feedback Loop

### Dar Feedback para Melhorar Respostas

```markdown
✅ "Isso está bom, mas poderia ser mais conciso"
✅ "Prefiro usar arrow functions"
✅ "No projeto usamos X ao invés de Y"
✅ "Mostra exemplo com tipos mais específicos"
```

### Pedir Feedback sobre Seu Código

```markdown
"O que poderia melhorar nesse código?"
"Estou seguindo as boas práticas?"
"Tem algum edge case que não considerei?"
"A arquitetura está adequada?"
```

## Quando Escalar

### Pedir Ajuda Humana Quando

- Decisão de arquitetura impacta todo o sistema
- Mudança requer aprovação de negócio
- Bug crítico em produção
- Incerteza sobre requisitos
- Trade-offs precisam de discussão em equipe

### Continuar com IA Quando

- Implementação técnica clara
- Refatoração com comportamento definido
- Escrita de testes
- Documentação técnica
- Code review inicial
