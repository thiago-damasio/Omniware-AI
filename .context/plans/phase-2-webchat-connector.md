# Plano de Implementação - WebChat Connector (Fase 2)

> **Objetivo**: Implementar conector WebChat bidirecional com UI embutível  
> **Timeline**: 5-7 dias  
> **Entrega**: Widget de chat funcionando em páginas web + backend integrado ao Orchestrator

---

## 🎯 Meta do WebChat Connector

Criar um **widget de chat web** que pode ser embutido em qualquer site, com:
- ✅ Widget JavaScript embutível (SDK)
- ✅ Backend WebSocket para comunicação em tempo real
- ✅ Integração com Orchestrator existente
- ✅ UI customizável (tema, cores, avatar)
- ✅ Suporte a typing indicators e presença
- ✅ Histórico de conversação persistido

**NÃO FAZER nesta fase**:
- ❌ Co-browsing
- ❌ Transferência de arquivos (v2)
- ❌ Videochamada
- ❌ Chatbots visuais complexos

---

## 📋 Pré-requisitos

Antes de começar, certifique-se de ter:

### Infraestrutura
- [x] Fase 1 concluída (WhatsApp + Orchestrator funcionando)
- [ ] Socket.io instalado (`pnpm add @nestjs/platform-socket.io socket.io`)
- [ ] CORS configurado para aceitar origens web
- [ ] Redis rodando (para pub/sub entre instâncias)

### Conhecimento
- [ ] Familiaridade com WebSockets e Socket.io
- [ ] Conhecimento de Vue.js ou React (para widget)
- [ ] Entendimento de CORS e CSP (Content Security Policy)

---

## 🗓 Cronograma Detalhado

### **Dia 1-2: Backend WebSocket** 🔌

**Objetivo**: Criar gateway WebSocket e integrar com Orchestrator

**Tarefas**:

1. [ ] **Criar módulo `channels/webchat`**
   ```
   src/modules/channels/webchat/
   ├── webchat.module.ts
   ├── webchat.gateway.ts           # WebSocket gateway
   ├── webchat.service.ts
   ├── dto/
   │   ├── webchat-message.dto.ts
   │   └── session-init.dto.ts
   └── types/
       └── webchat.types.ts
   ```

2. [ ] **Implementar WebChatGateway com Socket.io**
   ```typescript
   @WebSocketGateway({
     namespace: 'webchat',
     cors: { origin: '*' } // Configurar adequadamente em produção
   })
   export class WebChatGateway {
     @SubscribeMessage('message')
     async handleMessage(client: Socket, payload: WebChatMessageDto) {
       // 1. Normalizar mensagem
       // 2. Enviar para Orchestrator
       // 3. Retornar resposta via emit
     }
   }
   ```

3. [ ] **Criar WebChatService**
   - Método `initializeSession(clientId, metadata)`
   - Método `sendMessage(sessionId, message)`
   - Método `getHistory(sessionId, limit)`

4. [ ] **Integrar com Orchestrator**
   - Reutilizar `OrchestratorService.processInboundMessage()`
   - Adicionar normalização para canal "webchat"
   - Emitir resposta via WebSocket

5. [ ] **Implementar typing indicators**
   - Evento `typing_start` / `typing_stop`
   - Broadcast para sessão específica

**Critério de sucesso Dia 1-2**:
- ✅ WebSocket gateway respondendo em `ws://localhost:3000/webchat`
- ✅ Mensagens sendo enviadas e respostas recebidas
- ✅ Integração com Orchestrator funcionando

---

### **Dia 3-4: Widget Frontend** 💬

**Objetivo**: Criar widget JavaScript embutível

**Tarefas**:

1. [ ] **Criar projeto do widget**
   ```bash
   mkdir -p packages/webchat-widget
   cd packages/webchat-widget
   npm init -y
   pnpm add vite vue socket.io-client
   ```

2. [ ] **Estrutura do widget**
   ```
   packages/webchat-widget/
   ├── src/
   │   ├── main.ts                  # Entry point
   │   ├── OmniwareChat.vue         # Componente principal
   │   ├── components/
   │   │   ├── ChatWindow.vue       # Janela de chat
   │   │   ├── ChatBubble.vue       # Balão minimizado
   │   │   ├── MessageList.vue
   │   │   ├── MessageInput.vue
   │   │   └── TypingIndicator.vue
   │   ├── services/
   │   │   └── socket.service.ts    # Wrapper Socket.io
   │   ├── types/
   │   └── styles/
   │       └── main.css
   ├── vite.config.ts
   └── package.json
   ```

3. [ ] **Implementar OmniwareChat.vue**
   ```vue
   <template>
     <div id="omniware-chat" :class="{ 'minimized': isMinimized }">
       <ChatBubble v-if="isMinimized" @click="toggleChat" />
       <ChatWindow v-else @minimize="toggleChat" />
     </div>
   </template>
   ```

4. [ ] **Criar SocketService**
   ```typescript
   class SocketService {
     private socket: Socket;
     
     connect(apiUrl: string, sessionId: string) {
       this.socket = io(`${apiUrl}/webchat`, {
         query: { sessionId }
       });
     }
     
     sendMessage(message: string) {
       this.socket.emit('message', { text: message });
     }
     
     onMessage(callback: (msg: any) => void) {
       this.socket.on('message', callback);
     }
   }
   ```

5. [ ] **Build e distribuição**
   ```typescript
   // vite.config.ts
   export default defineConfig({
     build: {
       lib: {
         entry: 'src/main.ts',
         name: 'OmniwareChat',
         fileName: 'omniware-chat',
         formats: ['umd', 'es']
       }
     }
   });
   ```

6. [ ] **Criar snippet de incorporação**
   ```html
   <script src="https://cdn.omniware.ai/chat/v1/omniware-chat.js"></script>
   <script>
     OmniwareChat.init({
       apiUrl: 'https://api.omniware.ai',
       tenantId: 'your-tenant-id',
       theme: {
         primaryColor: '#007bff',
         botAvatar: 'https://...'
       }
     });
   </script>
   ```

**Critério de sucesso Dia 3-4**:
- ✅ Widget renderizando em página HTML
- ✅ Conexão WebSocket estabelecida
- ✅ Mensagens sendo enviadas/recebidas
- ✅ UI responsiva (desktop e mobile)

---

### **Dia 5: Customização e Temas** 🎨

**Objetivo**: Permitir customização visual do widget

**Tarefas**:

1. [ ] **Criar sistema de temas**
   ```typescript
   interface ChatTheme {
     primaryColor: string;
     backgroundColor: string;
     textColor: string;
     botAvatar?: string;
     userAvatar?: string;
     borderRadius?: string;
     fontFamily?: string;
   }
   ```

2. [ ] **Implementar CSS Variables**
   ```css
   :root {
     --omniware-primary: #007bff;
     --omniware-bg: #ffffff;
     --omniware-text: #333333;
   }
   ```

3. [ ] **Criar preset de temas**
   - Light mode (default)
   - Dark mode
   - Corporate blue
   - Minimalist

4. [ ] **Widget de configuração visual (opcional)**
   - Página de preview e configuração
   - Gerador de snippet personalizado

**Critério de sucesso Dia 5**:
- ✅ Temas aplicáveis via configuração
- ✅ Dark mode funcional
- ✅ Avatar e cores customizáveis

---

### **Dia 6: Persistência e Sessões** 💾

**Objetivo**: Manter histórico e sessões entre recarregamentos

**Tarefas**:

1. [ ] **Adicionar tabela `WebChatSession` no Prisma**
   ```prisma
   model WebChatSession {
     id          String    @id @default(uuid())
     conversationId String
     conversation   Conversation @relation(fields: [conversationId], references: [id])
     clientId    String    @unique // Gerado no frontend
     metadata    Json?     // User-agent, referrer, etc.
     ipAddress   String?
     isActive    Boolean   @default(true)
     lastSeenAt  DateTime  @default(now())
     createdAt   DateTime  @default(now())
     
     @@index([clientId])
   }
   ```

2. [ ] **Implementar persistência de sessão no frontend**
   ```typescript
   // Usar localStorage para armazenar sessionId
   const sessionId = localStorage.getItem('omniware-session-id') 
     || generateUUID();
   localStorage.setItem('omniware-session-id', sessionId);
   ```

3. [ ] **Recuperar histórico ao conectar**
   ```typescript
   socket.on('connect', async () => {
     const history = await fetch(`/api/webchat/history/${sessionId}`);
     displayHistory(history);
   });
   ```

4. [ ] **Implementar detecção de inatividade**
   - Marcar sessão como inativa após 30min
   - Enviar evento de disconnect

**Critério de sucesso Dia 6**:
- ✅ Sessões persistindo entre recarregamentos
- ✅ Histórico sendo recuperado
- ✅ Detecção de inatividade funcionando

---

### **Dia 7: Testes e Polimento** 🧪

**Objetivo**: Garantir qualidade e documentação

**Tarefas**:

1. [ ] **Testes E2E do WebSocket**
   ```typescript
   describe('WebChat Gateway (E2E)', () => {
     it('should connect and exchange messages', async () => {
       const client = io('http://localhost:3000/webchat');
       client.emit('message', { text: 'Hello' });
       // Assert response
     });
   });
   ```

2. [ ] **Testes do widget**
   - Renderização do componente
   - Envio de mensagens
   - Reconexão automática

3. [ ] **Documentação**
   - README do widget
   - Guia de integração
   - Exemplos de uso
   - API reference

4. [ ] **Performance testing**
   - Medir latência WebSocket
   - Target: < 100ms para mensagens
   - Testar 50+ conexões simultâneas

5. [ ] **Demo page**
   ```html
   <!-- packages/webchat-widget/demo/index.html -->
   <!DOCTYPE html>
   <html>
   <head>
     <title>Omniware Chat Demo</title>
   </head>
   <body>
     <h1>Demo Page</h1>
     <script src="../dist/omniware-chat.js"></script>
     <script>
       OmniwareChat.init({ apiUrl: 'http://localhost:3000' });
     </script>
   </body>
   </html>
   ```

**Critério de sucesso Dia 7**:
- ✅ Testes E2E passando
- ✅ Documentação completa
- ✅ Demo page funcional
- ✅ Performance dentro do target

---

## 📦 Estrutura de Código Final

```
omniware-ai-core/
├── apps/
│   └── api/
│       └── src/
│           └── modules/
│               └── channels/
│                   └── webchat/
│                       ├── webchat.module.ts
│                       ├── webchat.gateway.ts
│                       ├── webchat.service.ts
│                       ├── dto/
│                       └── types/
│
├── packages/
│   └── webchat-widget/
│       ├── src/
│       │   ├── main.ts
│       │   ├── OmniwareChat.vue
│       │   ├── components/
│       │   ├── services/
│       │   └── styles/
│       ├── demo/
│       │   └── index.html
│       ├── dist/                    # Build output
│       │   ├── omniware-chat.umd.js
│       │   └── omniware-chat.es.js
│       ├── vite.config.ts
│       └── package.json
│
└── infrastructure/
    └── nginx/
        └── webchat-cdn.conf        # Servir widget via CDN
```

---

## ✅ Checklist de Prontidão

### Antes de Começar
- [x] Fase 1 (WhatsApp + Orchestrator) concluída
- [ ] Socket.io instalado
- [ ] CORS configurado
- [ ] Redis pub/sub ativo

### Ao Final
- [ ] WebSocket gateway funcionando
- [ ] Widget renderizando corretamente
- [ ] Mensagens bidirecionais fluindo
- [ ] Histórico sendo persistido
- [ ] Temas customizáveis
- [ ] Typing indicators funcionando
- [ ] Testes E2E passando
- [ ] Documentação completa
- [ ] Demo page disponível

### Métricas de Sucesso
- [ ] Latência WebSocket: < 100ms
- [ ] Taxa de conexão: > 99%
- [ ] Suporte a 100+ sessões simultâneas
- [ ] Cobertura de testes: > 70%

---

## 🚀 Próximos Passos (Após WebChat)

1. **Instagram DM Connector**
2. **SMS Connector**
3. **Cross-Channel Engine** (transbordo entre canais)
4. **Transferência de arquivos no WebChat**

---

## 📚 Referências

- [Socket.io Documentation](https://socket.io/docs/v4/)
- [NestJS WebSockets](https://docs.nestjs.com/websockets/gateways)
- [Vite Library Mode](https://vitejs.dev/guide/build.html#library-mode)

---

**Última atualização**: 2026-01-17  
**Status**: Pronto para execução
