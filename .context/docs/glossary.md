# Omniware AI - Glossário

## Termos de Negócio

### A

**Agent / Agente**
: Assistente de IA configurado para um propósito específico. Cada tenant pode ter múltiplos agentes com personas e skills diferentes.

**ASR (Automatic Speech Recognition)**
: Tecnologia de reconhecimento automático de fala. Converte áudio em texto. Usamos OpenAI Whisper como provider primário.

### C

**Channel / Canal**
: Meio de comunicação com o usuário final. Ex: WhatsApp, WebChat, Voice, Instagram DM, SMS.

**Containment Rate**
: Percentual de conversas resolvidas sem escalonamento para humano. Meta: > 70%.

**Cockpit**
: Interface web para operadores humanos. Permite monitoramento em tempo real, takeover de conversas e visualização de sugestões da IA.

**Cross-Channel**
: Capacidade de transferir uma conversa entre canais diferentes. Ex: Iniciar por voz e continuar por WhatsApp.

### D

**Deterministic Flow / Fluxo Determinístico**
: Sequência de passos pré-definidos que não dependem de IA generativa. Ideal para processos estruturados como coleta de dados.

### E

**Embedding**
: Representação vetorial de texto. Usado para busca semântica no Knowledge Engine.

### F

**FCR (First Contact Resolution)**
: Percentual de issues resolvidas no primeiro contato. Meta IA: > 55%.

**Flow / Fluxo**
: Sequência de passos conversacionais. Pode ser determinístico ou incluir nós generativos.

### G

**Generative Orchestrator**
: Componente que usa IA generativa para decidir próximos passos quando não há fluxo determinístico aplicável.

**Guardrails**
: Conjunto de proteções que filtram conteúdo de entrada e saída. Inclui PII detection, policy engine e safety filters.

### H

**HITL (Human-in-the-Loop)**
: Modelo onde humanos supervisionam e podem intervir nas interações da IA.

### K

**Knowledge Engine**
: Sistema de RAG (Retrieval Augmented Generation) que permite à IA consultar documentos carregados pelo tenant.

### L

**LLM (Large Language Model)**
: Modelo de linguagem de grande escala. Ex: GPT-4, Claude, Gemini.

**LLM Hub**
: Camada de abstração que gerencia múltiplos providers de LLM com fallback e routing inteligente.

### M

**MCP (Model Context Protocol)**
: Protocolo para comunicação entre IA e ferramentas externas. Alternativa a function calling tradicional.

**Multi-Tenant**
: Arquitetura onde múltiplos clientes (tenants) compartilham infraestrutura com isolamento completo de dados.

### N

**Normalizer**
: Componente que converte payloads específicos de cada canal em um formato interno padronizado.

### O

**Orchestrator / Orquestrador**
: Coração do sistema conversacional. Decide o fluxo da conversa, quando usar IA, quando acionar skills.

### P

**PII (Personally Identifiable Information)**
: Dados que identificam uma pessoa. Ex: CPF, telefone, email. Devem ser detectados e mascarados.

**Persona**
: Configuração de tom, voz e personalidade do assistente. Ex: formal, amigável, técnico.

**Prompt Engine**
: Componente que monta o contexto completo para chamadas ao LLM (system prompt, histórico, instruções).

### R

**RAG (Retrieval Augmented Generation)**
: Técnica que combina busca em base de conhecimento com geração de texto por LLM.

**RBAC (Role-Based Access Control)**
: Controle de acesso baseado em papéis (roles) como admin, operator, viewer.

**RLS (Row-Level Security)**
: Política de segurança no banco de dados que isola dados por tenant automaticamente.

### S

**Session / Sessão**
: Estado de uma conversa em andamento. Inclui histórico, contexto, idioma detectado.

**Skill**
: Capacidade plugável que a IA pode usar. Pode ser REST API, MCP agent ou função interna.

### T

**Takeover**
: Ação do operador humano de assumir uma conversa que estava sendo conduzida pela IA.

**Tenant**
: Cliente/empresa que usa a plataforma. Cada tenant tem dados isolados.

**TTS (Text-to-Speech)**
: Tecnologia que converte texto em áudio. Usamos OpenAI TTS ou Google Cloud TTS.

**Turn / Turno**
: Uma interação completa (mensagem do usuário + resposta do sistema).

### V

**Vector Store**
: Banco de dados otimizado para busca por similaridade vetorial. Usamos pgvector.

---

## Termos Técnicos

### Backend

| Termo | Definição |
|-------|-----------|
| **NestJS** | Framework Node.js enterprise-grade usado no backend |
| **Prisma** | ORM type-safe para acesso ao banco de dados |
| **BullMQ** | Sistema de filas baseado em Redis |
| **ioredis** | Client Redis para Node.js |

### Frontend (Futuro)

| Termo | Definição |
|-------|-----------|
| **React** | Biblioteca para interfaces de usuário |
| **Vite** | Bundler e dev server moderno |

### Infraestrutura

| Termo | Definição |
|-------|-----------|
| **EKS** | Elastic Kubernetes Service (AWS) |
| **RDS** | Relational Database Service (AWS) |
| **ElastiCache** | Redis gerenciado (AWS) |
| **pgvector** | Extensão PostgreSQL para vetores |

### Observabilidade

| Termo | Definição |
|-------|-----------|
| **Pino** | Logger JSON de alta performance para Node.js |
| **Loki** | Sistema de agregação de logs (Grafana) |
| **Prometheus** | Sistema de métricas time-series |
| **OpenTelemetry** | Padrão de instrumentação para traces |
| **Jaeger** | Sistema de distributed tracing |

### LLM Providers

| Provider | Modelos Principais |
|----------|-------------------|
| **OpenAI** | GPT-4o, GPT-4o-mini, text-embedding-3-small |
| **Anthropic** | Claude 3.5 Sonnet, Claude 3.5 Haiku |
| **Google** | Gemini 2.0 Flash, Gemini 1.5 Pro |
| **Azure OpenAI** | Mesmos modelos OpenAI, hospedagem Azure |
| **Ollama** | Llama 3, Mistral (self-hosted) |

---

## Acrônimos

| Acrônimo | Significado |
|----------|-------------|
| **ADR** | Architecture Decision Record |
| **API** | Application Programming Interface |
| **ASR** | Automatic Speech Recognition |
| **CI/CD** | Continuous Integration / Continuous Deployment |
| **CQRS** | Command Query Responsibility Segregation |
| **DDD** | Domain-Driven Design |
| **DI** | Dependency Injection |
| **DTO** | Data Transfer Object |
| **FCR** | First Contact Resolution |
| **GDPR** | General Data Protection Regulation |
| **HITL** | Human-in-the-Loop |
| **HNSW** | Hierarchical Navigable Small World (índice vetorial) |
| **IaC** | Infrastructure as Code |
| **JWT** | JSON Web Token |
| **LLM** | Large Language Model |
| **LGPD** | Lei Geral de Proteção de Dados |
| **MCP** | Model Context Protocol |
| **NPS** | Net Promoter Score |
| **OIDC** | OpenID Connect |
| **ORM** | Object-Relational Mapping |
| **PII** | Personally Identifiable Information |
| **PRD** | Product Requirements Document |
| **RAG** | Retrieval Augmented Generation |
| **RBAC** | Role-Based Access Control |
| **REST** | Representational State Transfer |
| **RLS** | Row-Level Security |
| **SAML** | Security Assertion Markup Language |
| **SDK** | Software Development Kit |
| **SLA** | Service Level Agreement |
| **SSO** | Single Sign-On |
| **TLS** | Transport Layer Security |
| **TTL** | Time To Live |
| **TTS** | Text-to-Speech |
| **UUID** | Universally Unique Identifier |

---
*Última atualização: Janeiro 2026*
