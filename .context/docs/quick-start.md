``` markdown
# OMNIWARE AI — PLANO DE ARRANQUE (KICKSTART PLAN)

## 1. Regra número 1 para começar

**Você não está criando a plataforma final agora.**
Você está criando **a fundação mínima**, a **primeira pedra**, o “Kernel Conversacional” que permitirá evoluir.

Se tentar construir tudo de uma vez, você nunca sai do chão.

## 2. O que você vai construir nas próximas 2 semanas
**O MVP inicial (versão 0.1) deve ter apenas:**

**(1) Conector WhatsApp funcional (evento in -> evento out)**
*   Receber mensagem → normalizar → armazenar → processar → responder.
*   Sem cockpit.
*   Sem multicanal.
*   Sem troca de canal.
*   Sem vetor store.
*   Sem flows complexos.

Apenas:
**WhatsApp → Orquestrador básico → LLM → Resposta → WhatsApp**

**(2) Session Manager muito simples**
*   ID da conversa
*   Histórico recente (últimas 5 mensagens)
*   Idioma detectado
*   Canal: WhatsApp
*   Timestamp

**(3) Prompt Base configurável**
*   Tom & Voz do assistente
*   Regras de segurança mínimas
*   Peças de instrução inicial

**(4) Orquestrador Regular (regra simples)**
*   Recebe evento
*   Monta o prompt
*   Chama o LLM
*   Envia resposta

Sem plugin, sem skills neste momento.

**(5) Logging e Observabilidade básica**
*   logs estruturados (json)
*   status code das requisições
*   latência das chamadas
*   fallback em caso de erro

## 3. Prova de valor da semana 1

Se você entregar isso, você já tem:
*   Um assistente vivo no WhatsApp
*   Conversa fluindo
*   Logs reais
*   Ambiente minimamente funcional
*   Base para testar flows e guardrails

Isso tira o produto da cabeça e coloca no mundo.

## 4. Macro Arquitetura recomendada para começar (sem complicar!)

```

omniware/
├── core/
│     ├── orchestrator.js
│     ├── sessionManager.js
│     ├── promptManager.js
│     ├── llmClient.js
│     └── logger.js
├── channels/
│     └── whatsapp/
│           ├── webhook.js
│           └── sender.js
├── config/
│     ├── prompts/
│     ├── environment.yaml
│     └── models.json
├── tests/
└── index.js

``` 

Não crie 10 pastas.
Não crie módulos antecipados.
Não crie abstrações infinitas.

Você só precisa **dessas 6 peças**:
1.  Webhook WhatsApp
2.  Sender WhatsApp
3.  Orchestrator básico
4.  LLM Client
5.  Session Manager simples
6.  Logger

## 5. Sequência de execução prática (Roadmap das próximas 48 horas)

### Dia 1 – Setup
1.  Criar repositório “omniware-ai-core”
2.  Criar pasta `/channels/whatsapp`
3.  Criar webhook para receber mensagens
4.  Criar sender para enviar mensagens
5.  Criar `.env` com:
    *   `OPENAI_KEY`
    *   `WHATSAPP_TOKEN`
    *   `HOST_URL`
6.  Criar servidor Express com 1 endpoint:
    *   `POST /webhook/whatsapp`

Resultado do Dia 1:
**Receber e responder “Eco” no WhatsApp**.

### Dia 2 – Orquestrador Base
1.  Criar `orchestrator.js`:
    *   recebe objeto `{ sender, message, channel }`
    *   carrega histórico da sessão
    *   monta prompt
    *   chama LLM
    *   retorna resposta
2.  Criar `promptManager.js` com:
    *   tom & voz configuráveis
    *   instruções fixas (sintéticas)
    *   formato do prompt final
3.  Criar `llmClient.js`:
    *   wrapper simples para Chat Completion

Resultado do Dia 2:
**Conversa simples fluindo com IA no WhatsApp**.

### Dia 3 – Session Manager
1.  Criar `sessionManager.js`
    *   em JSON local ou SQLite temporário
    *   chave: `${channel}:${senderId}`
    *   salva últimas 5 mensagens
    *   salva idioma quando detectado

Resultado:
Persistência mínima funcionando.

### Dia 4 – Logging + Observabilidade
1.  Criar `logger.js`
    *   formato JSON
    *   loga:
        *   entrada bruta
        *   prompt
        *   resposta
        *   latência
        *   erros
2.  Criar `/logs`
3.  Criar middleware de erro global

Resultado:
Você sabe tudo o que está acontecendo.

### Dia 5 – Primeiro Guardrail
Implementar guardrail simples com Regex:
*   bloquear envio de CPF completo
*   bloquear cartão de crédito
*   bloquear palavrões

Resultado:
Primeira camada de segurança operacional.

### Dia 6 – Prompt Base + Tom & Voz
Criar config:
*   `config/prompts/system_default.txt`
*   `config/prompts/persona.json`

Com opções como:
*   formal
*   amigável
*   vendedor
*   institucional
*   técnico

Resultado:
Primeira customização real.

### Dia 7 – Teste integrado e validação
*   Criar script de testes com Jest
*   Simular eventos reais
*   Validar ciclo completo:
    *   WA → webhook → orchestrator → LLM → reply → WA

Resultado:
**V0.1 pronta**.

Time to celebrate — você tem um Omniware AI vivo.

## 6. O que você vai construir na semana 2 (e só na semana 2)

Agora que o núcleo conversacional está pronto, você começa a subir os andares:

**Semana 2 – MVP v0.2**
*   Adicionar **1 skill REST** (ex: consultar pedido)
*   Adicionar **template de flows simples**
*   Adicionar **modo debug**
*   Adicionar **modo safe-response**
*   Implementar **sentiment detection**
*   Criar tela mínima de acompanhamento (console ou dashboard básico)
*   Mode “human assist” minimalista (em texto mesmo)

Agora sim Omniware começa a parecer uma plataforma.

## 7. O que NÃO fazer agora (essencial)

Não fazer na fase inicial:
*   multicanal (voz, insta, sms)
*   cross-channel (voz → WhatsApp)
*   humanos assistindo em cockpit completo
*   vector store
*   flows visuais
*   no-code builder
*   marketplace de skills
*   plug-in MCP completo
*   UI bonita
*   pricing
*   multi-tenant
*   versão mobile
*   SSO
*   billing
*   throttling por tenant

Isso é suicídio arquitetural prematuro.

## 8. Macro visão de 30 dias

**Dia 0–7**
Core WhatsApp + IA funcionando

**Dia 8–14**
Skills REST + primeiro cockpit básico

**Dia 15–21**
Adicionar vector store + flows simples

**Dia 22–30**
*   Telemetria completa
*   Guardrails avançados
*   Primeira POC com clientes reais

```
