# BACKLOG — OMNIWARE AI (FULL VERSION)

## EPIC 1 — Kernel Conversacional (Conversational Core)
### Features
- Session Manager v1
- Context Manager (curto/longo prazo)
- Prompt Engine v1
- Orchestrator híbrido (determinístico + IA)
- Mecanismo de fallback
- Suporte multi-idioma

### User Stories
1. Como Orchestrator, preciso carregar a sessão do usuário para manter o contexto da conversa.
2. Como Prompt Engine, quero montar prompts com tom e voz configuráveis para garantir consistência.
3. Como Session Manager, quero armazenar automaticamente as últimas N mensagens.
4. Como Orchestrator, devo decidir entre fluxo determinístico ou resposta generativa.
5. Como sistema, devo reverter para mensagem segura se o LLM falhar.

---

## EPIC 2 — Multicanalidade Total
### Features
- Conector WhatsApp
- Conector WebChat
- Conector Instagram DM
- Conector SMS
- Conector Voz (ASR/TTS)
- Canal Interno Omniware

### User Stories
1. Como cliente, desejo enviar mensagens no WhatsApp e receber respostas consistentes.
2. Como sistema, devo normalizar eventos independentemente do canal de origem.
3. Como motor de canal, preciso detectar mídias (áudio, imagem, PDF).
4. Como usuário, posso mudar de canal mantendo o contexto.

---

## EPIC 3 — Cross-Channel Engine
### Features
- Troca de canal configurável
- Regras de transbordo (voz → WhatsApp etc.)
- Transferência de sessão entre canais
- Mensagens de convite para canal secundário

### User Stories
1. Como Orchestrator, devo sugerir migração para WhatsApp quando for necessário enviar fotos.
2. Como sistema, quero preservar o contexto após mudar de canal.
3. Como cliente, quero aceitar a sugestão de migração com um clique.
4. Como administrador, desejo configurar regras de transbordo por fluxo.

---

## EPIC 4 — Guardrails Engine
### Features
- PII Detector
- Redação automática
- Policy-as-Code
- Safety Filter
- Logs de decisão
- bloqueio de tools

### User Stories
1. Como sistema, devo detectar CPF e mascarar automaticamente.
2. Como administrador, quero criar políticas de bloqueio por tenant.
3. Como IA, só posso chamar tools permitidas pelo fluxo.

---

## EPIC 5 — Skills Engine
### Features
- Tools REST
- Tools MCP
- Catálogo de Skills
- Teste local de Skills
- Observabilidade de Tools

### User Stories
1. Como admin, desejo adicionar uma API externa como Skill.
2. Como IA, desejo chamar uma Tool para consultar dados.
3. Como sistema, devo registrar tempo de execução e erros da Tool.

---

## EPIC 6 — Flow Builder (No-Code)
### Features
- Editor visual
- Nós determinísticos
- Nós generativos
- Branches condicionais
- Versionamento
- Publish / rollback

### User Stories
1. Como admin, quero arrastar blocos para montar fluxos.
2. Como sistema, devo validar se o fluxo pode ser publicado.
3. Como admin, quero reverter para versão anterior.

---

## EPIC 7 — Knowledge Engine
### Features
- Upload de PDFs
- Scraping automático
- Parser inteligente
- Vector Store
- Relevância configurável

### User Stories
1. Como admin, desejo enviar um PDF e torná-lo fonte de conhecimento.
2. Como IA, quero buscar informações relevantes da base.
3. Como sistema, devo atualizar automaticamente fontes com crawler.

---

## EPIC 8 — Cockpit Humano HITL
### Features
- Monitoramento em tempo real
- Takeover humano
- IA sugerindo respostas
- Controle reverso (humano → IA)
- Destaques (mensagens críticas)

### User Stories
1. Como agente, quero assumir uma conversa em andamento.
2. Como IA, devo sugerir respostas para o humano.
3. Como admin, desejo ver todas as conversas ativas.

---

## EPIC 9 — Observabilidade
### Features
- Logs estruturados
- Dashboards
- Sentimento
- Custo por modelo
- Erros e alertas

### User Stories
1. Como admin, quero saber se o modelo está degradando.
2. Como sistema, devo gerar alertas de falha via WhatsApp.
3. Como gestor, quero ver custo por tenant.

---

## EPIC 10 — Multi-Tenant + RBAC
### Features
- Isolamento de tenant
- Papéis e permissões
- Billing por uso
- Limites e quotas

### User Stories
1. Como admin, posso criar usuários com permissões específicas.
2. Como tenant, tenho meus dados completamente segregados.

---

## EPIC 11 — DevOps Automation
### Features
- CI/CD automatizado
- Testes automáticos
- Mocking de canais
- Deploy blue-green

### User Stories
1. Como desenvolvedor, quero que o CI gere testes automáticos.
2. Como sistema, devo garantir rollback seguro.

---

## EPIC 12 — Comercialização & Apps
### Features
- Landing page
- Onboarding guiado
- Billing integrado
- Plano Pro / Enterprise

### User Stories
1. Como usuário, quero iniciar um trial gratuito.
2. Como empresa, desejo contratar mais canais.
