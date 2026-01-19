# PRD — EPIC 2: Multicanalidade

## 1. Objetivo
Permitir que o Omniware AI opere em múltiplos canais com comportamento consistente.

## 2. Canais Suportados
- WhatsApp  
- WebChat  
- Instagram DM  
- SMS  
- Voz  

## 3. Requisitos Funcionais
RF-01: receber mensagens via webhook  
RF-02: normalizar payloads  
RF-03: suportar texto, áudio, imagem  
RF-04: identificar remetente  
RF-05: tolerância a falhas  
RF-06: conectar-se ao sender do canal  

## 4. Requisitos Não Funcionais
- abstração por interface  
- plugins carregáveis  
- logs por canal  

## 5. Fora de Escopo
- troca de canal (EPIC 3)
