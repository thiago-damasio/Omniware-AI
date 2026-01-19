# PRD — EPIC 1: Kernel Conversacional

## 1. Objetivo
Criar o núcleo responsável por interpretar mensagens, manter contexto, gerar prompts e controlar a decisão entre fluxo determinístico e IA generativa.

## 2. Funcionalidades
- Session Manager
- Prompt Engine
- Orchestrator determinístico
- Orchestrator generativo
- Memória curta e longa
- Fallback seguro

## 3. Requisitos
RF-01: carregar sessão por channelId  
RF-02: armazenar últimas N mensagens  
RF-03: detectar idioma automaticamente  
RF-04: montar prompt estruturado  
RF-05: decidir quando usar IA  
RF-06: fallback para mensagem segura  

## 4. Requisitos Não-Funcionais
- latência < 1.2seg  
- histórico seguro  
- audit log completo  

## 5. Fluxo
1. Recebe evento  
2. Carrega sessão  
3. Monta prompt  
4. IA responde  
5. Aplica guardrails (EPIC 4)  
6. Armazena sessão  

## 6. Fora de escopo
- flows visuais  
- trocas de canal  
