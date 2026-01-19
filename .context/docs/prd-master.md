# PRD MASTER — OMNIWARE AI (Versão Completa)

## 1. Visão Geral
Omniware AI é uma plataforma multicanal de inteligência conversacional generativa com governança, observabilidade, segurança, skills plugáveis e cockpit humano integrado.

Objetivo: permitir que empresas criem e operem assistentes avançados em todos os canais (voz, WhatsApp, Instagram, web, SMS, etc.) com controle total, sem depender de equipes técnicas.

---

## 2. Problema
Empresas têm:
- diversos canais isolados
- experiência inconsistente
- sistemas antigos com integrações ruins
- bots incapazes de raciocínio
- dependência de TI
- ausência de governança

---

## 3. Solução Proposta
Omniware AI fornece:
- IA generativa multi-LLM
- Orquestração híbrida
- Multicanalidade real
- Troca de canal (voz ↔ WhatsApp)
- Skills (REST + MCP)
- Flow Builder no-code
- Observabilidade corporativa
- Segurança e auditoria
- Cockpit humano HITL

---

## 4. Escopo Funcional

### 4.1 Multicanalidade
Canais suportados: WhatsApp, WebChat, Instagram DM, SMS, Voz, E-mail, API interna.

### 4.2 Kernel Conversacional
- Prompt Engine
- Memória curta e longa
- Contexto por channelId
- Modelo LLM plugável

### 4.3 Skills Engine
- Tools REST
- Tools MCP
- Catálogo configurável por tenant

### 4.4 Flow Builder
- Editor visual
- Nós determinísticos
- Nós generativos
- Versionamento

### 4.5 Knowledge Engine
- Upload de documentos
- Vector Store
- Crawler de URLs

### 4.6 Cockpit Humano
- Monitoramento em tempo real
- Takeover humano
- IA sugerindo respostas
- Reversão de IA

### 4.7 Observabilidade
- logs por turno de conversa
- dashboards
- alertas
- custos por modelo

### 4.8 Segurança & Governança
- sanitização de PII
- politicas declarativas
- audit trail
- rate limit

### 4.9 Multi-Tenant
- isolamento
- billing
- RBAC

---

## 5. Requisitos Não Funcionais
- Alta disponibilidade (99.9%)
- Escalabilidade horizontal
- Auditoria imutável
- Criptografia at-rest e in-transit
- Latência < 1.2 seg por turno

---

## 6. Métricas de Sucesso
- Containment Rate > 70%
- FCR IA > 55%
- Takeover < 8%
- NPS > 45
- Custo médio por conversa < benchmark
- 30% menos carga de atendimento humano

---

## 7. Riscos
- dependência de LLM externo
- integradores de telefonia instáveis
- custo elevado sem otimização
- multicanalidade com diferentes SLAs

---

## 8. Roadmap de Entrega
Descrito no item 3 desta resposta.

---

## 9. Anexos
- Glossário
- Arquitetura
- Backlog completo
