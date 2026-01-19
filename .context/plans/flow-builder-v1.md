# Plano de Implementação - Flow Builder v1 (No-Code)

> **Objetivo**: Implementar construtor visual de fluxos conversacionais  
> **Timeline**: 10-14 dias  
> **Entrega**: Editor drag-and-drop + engine executor de fluxos

---

## 🎯 Meta do Flow Builder V1

Criar um **editor visual de fluxos** que permite:
- ✅ Interface drag-and-drop para criar fluxos
- ✅ Nós determinísticos (mensagem, pergunta, condição)
- ✅ Nós generativos (IA livre, IA com template)
- ✅ Branches condicionais
- ✅ Variáveis e slots (captura de dados)
- ✅ Versionamento de fluxos
- ✅ Executor de fluxos integrado ao Orchestrator
- ✅ Preview e teste de fluxos

**NÃO FAZER nesta fase**:
- ❌ Nós avançados (API calls, webhooks) - v2
- ❌ Sub-fluxos reutilizáveis - v2
- ❌ A/B testing - v2
- ❌ Analytics por nó - v2

---

## 📋 Pré-requisitos

### Infraestrutura
- [x] Backend NestJS funcionando
- [ ] Frontend framework escolhido (React/Vue)
- [ ] Biblioteca de diagramas instalada (ReactFlow ou Vue Flow)
- [ ] JSON Schema validator

### Conhecimento
- [ ] Conceitos de state machines
- [ ] Graph traversal algorithms
- [ ] Familiaridade com drag-and-drop UIs

---

## 🗓 Cronograma Detalhado

### **Semana 1: Backend - Schema e Engine** (Dias 1-7)

#### **Dia 1-2: Schema e Estrutura** 🗄️

**Objetivo**: Definir schema de fluxos e estrutura de dados

**Tarefas**:

1. [ ] **Criar schema Prisma para fluxos**
   ```prisma
   model Flow {
     id          String    @id @default(uuid())
     tenantId    String
     tenant      Tenant    @relation(fields: [tenantId], references: [id])
     name        String
     description String?
     status      String    @default("DRAFT") // DRAFT, PUBLISHED, ARCHIVED
     version     Int       @default(1)
     definition  Json      // Estrutura do fluxo
     variables   Json      @default("{}") // Variáveis globais
     createdAt   DateTime  @default(now())
     updatedAt   DateTime  @updatedAt
     publishedAt DateTime?
     executions  FlowExecution[]
     
     @@index([tenantId, status])
     @@unique([tenantId, name, version])
   }
   
   model FlowExecution {
     id            String    @id @default(uuid())
     flowId        String
     flow          Flow      @relation(fields: [flowId], references: [id])
     conversationId String
     conversation  Conversation @relation(fields: [conversationId], references: [id])
     currentNodeId String?   // Nó atual
     state         Json      @default("{}") // Estado da execução
     slots         Json      @default("{}") // Dados capturados
     status        String    @default("RUNNING") // RUNNING, COMPLETED, FAILED
     startedAt     DateTime  @default(now())
     completedAt   DateTime?
     
     @@index([conversationId])
   }
   ```

2. [ ] **Definir estrutura JSON do Flow**
   ```typescript
   interface FlowDefinition {
     nodes: FlowNode[];
     edges: FlowEdge[];
     startNodeId: string;
     variables: Record<string, any>;
   }
   
   interface FlowNode {
     id: string;
     type: 'message' | 'question' | 'condition' | 'ai_free' | 'ai_template';
     data: {
       label: string;
       content?: string;        // Para 'message'
       question?: string;       // Para 'question'
       slotName?: string;       // Para 'question'
       condition?: string;      // Para 'condition' (expressão)
       prompt?: string;         // Para 'ai_template'
     };
     position: { x: number; y: number };
   }
   
   interface FlowEdge {
     id: string;
     source: string;
     target: string;
     label?: string;            // Para branches (ex: "Sim", "Não")
     condition?: string;        // Expressão booleana
   }
   ```

3. [ ] **Criar migration**
   ```bash
   pnpm prisma migrate dev --name add-flow-builder
   ```

**Critério de sucesso Dia 1-2**:
- ✅ Schema criado e migration aplicada
- ✅ Interface TypeScript definida

---

#### **Dia 3-5: Flow Executor Engine** ⚙️

**Objetivo**: Implementar engine que executa fluxos

**Tarefas**:

1. [ ] **Criar módulo `modules/flows`**
   ```
   src/modules/flows/
   ├── flows.module.ts
   ├── flows.controller.ts
   ├── flows.service.ts
   ├── execution/
   │   ├── flow-executor.service.ts
   │   ├── node-handlers/
   │   │   ├── message.handler.ts
   │   │   ├── question.handler.ts
   │   │   ├── condition.handler.ts
   │   │   ├── ai-free.handler.ts
   │   │   └── ai-template.handler.ts
   │   └── expression-evaluator.service.ts
   ├── validation/
   │   └── flow-validator.service.ts
   └── dto/
       ├── create-flow.dto.ts
       ├── execute-flow.dto.ts
       └── flow-definition.dto.ts
   ```

2. [ ] **Implementar FlowExecutorService**
   ```typescript
   export class FlowExecutorService {
     async executeFlow(
       conversationId: string,
       flowId: string
     ): Promise<FlowExecution> {
       const flow = await this.flowsService.getPublishedFlow(flowId);
       const execution = await this.createExecution(conversationId, flowId);
       
       // Começar do nó inicial
       await this.executeNode(
         execution.id,
         flow.definition.startNodeId,
         flow.definition
       );
       
       return execution;
     }
     
     async processUserInput(
       executionId: string,
       userInput: string
     ): Promise<{ response: string; isCompleted: boolean }> {
       const execution = await this.getExecution(executionId);
       const flow = await this.flowsService.getFlow(execution.flowId);
       
       // Processar input e avançar para próximo nó
       return this.continueExecution(execution, userInput, flow.definition);
     }
   }
   ```

3. [ ] **Implementar Node Handlers**
   
   **MessageHandler:**
   ```typescript
   export class MessageHandler {
     async execute(node: FlowNode, context: ExecutionContext) {
       return {
         response: this.interpolate(node.data.content, context.slots),
         nextNodeId: this.getNextNode(node, context.definition)
       };
     }
   }
   ```
   
   **QuestionHandler:**
   ```typescript
   export class QuestionHandler {
     async execute(node: FlowNode, context: ExecutionContext) {
       // Enviar pergunta e aguardar resposta do usuário
       return {
         response: node.data.question,
         awaitingInput: true
       };
     }
     
     async handleInput(input: string, node: FlowNode, context: ExecutionContext) {
       // Salvar resposta no slot
       context.slots[node.data.slotName] = input;
       return { nextNodeId: this.getNextNode(node, context.definition) };
     }
   }
   ```
   
   **ConditionHandler:**
   ```typescript
   export class ConditionHandler {
     async execute(node: FlowNode, context: ExecutionContext) {
       const result = this.evaluator.evaluate(
         node.data.condition,
         context.slots
       );
       
       // Escolher edge baseado no resultado
       const edge = context.definition.edges.find(
         e => e.source === node.id && 
              (result ? e.label === 'true' : e.label === 'false')
       );
       
       return { nextNodeId: edge.target };
     }
   }
   ```

4. [ ] **Implementar ExpressionEvaluator**
   ```typescript
   export class ExpressionEvaluatorService {
     evaluate(expression: string, slots: Record<string, any>): boolean {
       // Usar biblioteca segura como expr-eval ou jsonata
       // Exemplo: "slots.age > 18"
       const func = new Function('slots', `return ${expression}`);
       return func(slots);
     }
   }
   ```

**Critério de sucesso Dia 3-5**:
- ✅ Executor processando nós sequencialmente
- ✅ Slots sendo capturados e armazenados
- ✅ Condições sendo avaliadas corretamente
- ✅ Integração básica com LLM para nós AI

---

#### **Dia 6-7: Validação e API** 📝

**Objetivo**: Validar fluxos e criar API CRUD

**Tarefas**:

1. [ ] **Implementar FlowValidatorService**
   ```typescript
   export class FlowValidatorService {
     validate(definition: FlowDefinition): ValidationResult {
       const errors: string[] = [];
       
       // 1. Verificar se tem nó inicial
       if (!definition.nodes.find(n => n.id === definition.startNodeId)) {
         errors.push('Missing start node');
       }
       
       // 2. Verificar nós órfãos
       const reachableNodes = this.getReachableNodes(definition);
       const orphans = definition.nodes.filter(n => !reachableNodes.has(n.id));
       if (orphans.length > 0) {
         errors.push(`Unreachable nodes: ${orphans.map(n => n.id).join(', ')}`);
       }
       
       // 3. Verificar loops infinitos
       if (this.hasInfiniteLoop(definition)) {
         errors.push('Infinite loop detected');
       }
       
       // 4. Verificar nós de question sem slotName
       const questionsWithoutSlot = definition.nodes.filter(
         n => n.type === 'question' && !n.data.slotName
       );
       if (questionsWithoutSlot.length > 0) {
         errors.push('Question nodes must have slotName');
       }
       
       return { valid: errors.length === 0, errors };
     }
   }
   ```

2. [ ] **Criar endpoints CRUD**
   ```typescript
   @Controller('flows')
   export class FlowsController {
     @Post()
     async createFlow(@Body() dto: CreateFlowDto, @TenantId() tenantId: string) {
       // Validar definição
       const validation = this.validator.validate(dto.definition);
       if (!validation.valid) {
         throw new BadRequestException(validation.errors);
       }
       
       return this.flowsService.create(tenantId, dto);
     }
     
     @Get()
     async listFlows(@TenantId() tenantId: string) {
       return this.flowsService.findAll(tenantId);
     }
     
     @Get(':id')
     async getFlow(@Param('id') id: string) {
       return this.flowsService.findOne(id);
     }
     
     @Put(':id')
     async updateFlow(@Param('id') id: string, @Body() dto: UpdateFlowDto) {
       const validation = this.validator.validate(dto.definition);
       if (!validation.valid) {
         throw new BadRequestException(validation.errors);
       }
       
       return this.flowsService.update(id, dto);
     }
     
     @Post(':id/publish')
     async publishFlow(@Param('id') id: string) {
       return this.flowsService.publish(id);
     }
     
     @Delete(':id')
     async deleteFlow(@Param('id') id: string) {
       return this.flowsService.delete(id);
     }
   }
   ```

**Critério de sucesso Dia 6-7**:
- ✅ Validação de fluxos funcionando
- ✅ API CRUD completa
- ✅ Versionamento automático ao publicar

---

### **Semana 2: Frontend - Editor Visual** (Dias 8-14)

#### **Dia 8-10: UI do Editor** 🎨

**Objetivo**: Criar interface drag-and-drop

**Tarefas**:

1. [ ] **Setup do projeto frontend**
   ```bash
   cd packages
   pnpm create vite flow-builder-ui --template react-ts
   cd flow-builder-ui
   pnpm add reactflow zustand
   ```

2. [ ] **Criar componente FlowEditor**
   ```tsx
   import ReactFlow, { 
     Node, 
     Edge, 
     Controls, 
     Background 
   } from 'reactflow';
   import 'reactflow/dist/style.css';
   
   export const FlowEditor = () => {
     const [nodes, setNodes] = useState<Node[]>([]);
     const [edges, setEdges] = useState<Edge[]>([]);
     
     const onNodesChange = useCallback(
       (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
       []
     );
     
     const onEdgesChange = useCallback(
       (changes) => setEdges((eds) => applyEdgeChanges(changes, eds)),
       []
     );
     
     return (
       <ReactFlow
         nodes={nodes}
         edges={edges}
         onNodesChange={onNodesChange}
         onEdgesChange={onEdgesChange}
         nodeTypes={nodeTypes}
       >
         <Controls />
         <Background />
       </ReactFlow>
     );
   };
   ```

3. [ ] **Criar Node Types customizados**
   ```tsx
   const MessageNode = ({ data }: NodeProps) => (
     <div className="message-node">
       <div className="node-header">💬 Mensagem</div>
       <Handle type="target" position={Position.Top} />
       <div className="node-content">
         <textarea
           value={data.content}
           onChange={(e) => data.onChange(e.target.value)}
           placeholder="Digite a mensagem..."
         />
       </div>
       <Handle type="source" position={Position.Bottom} />
     </div>
   );
   
   const QuestionNode = ({ data }: NodeProps) => (
     <div className="question-node">
       <div className="node-header">❓ Pergunta</div>
       <Handle type="target" position={Position.Top} />
       <div className="node-content">
         <input
           value={data.question}
           onChange={(e) => data.onQuestionChange(e.target.value)}
           placeholder="Pergunta..."
         />
         <input
           value={data.slotName}
           onChange={(e) => data.onSlotChange(e.target.value)}
           placeholder="Nome do slot (ex: nome)"
         />
       </div>
       <Handle type="source" position={Position.Bottom} />
     </div>
   );
   ```

4. [ ] **Criar Sidebar com paleta de nós**
   ```tsx
   const NodePalette = () => {
     const onDragStart = (event: DragEvent, nodeType: string) => {
       event.dataTransfer.setData('application/reactflow', nodeType);
       event.dataTransfer.effectAllowed = 'move';
     };
     
     return (
       <div className="node-palette">
         <h3>Nós</h3>
         <div
           draggable
           onDragStart={(e) => onDragStart(e, 'message')}
           className="palette-item"
         >
           💬 Mensagem
         </div>
         <div
           draggable
           onDragStart={(e) => onDragStart(e, 'question')}
           className="palette-item"
         >
           ❓ Pergunta
         </div>
         <div
           draggable
           onDragStart={(e) => onDragStart(e, 'condition')}
           className="palette-item"
         >
           🔀 Condição
         </div>
         <div
           draggable
           onDragStart((e) => onDragStart(e, 'ai_free')}
           className="palette-item"
         >
           🤖 IA Livre
         </div>
       </div>
     );
   };
   ```

**Critério de sucesso Dia 8-10**:
- ✅ Editor renderizando
- ✅ Drag-and-drop funcionando
- ✅ Nós customizados sendo criados
- ✅ Conexões entre nós funcionais

---

#### **Dia 11-12: Persistência e Preview** 💾

**Objetivo**: Salvar fluxos e testar execução

**Tarefas**:

1. [ ] **Implementar save/load**
   ```tsx
   const saveFlow = async () => {
     const flowDefinition = {
       nodes: nodes.map(n => ({
         id: n.id,
         type: n.type,
         data: n.data,
         position: n.position
       })),
       edges: edges.map(e => ({
         id: e.id,
         source: e.source,
         target: e.target,
         label: e.label
       })),
       startNodeId: nodes[0]?.id
     };
     
     await api.post('/flows', {
       name: flowName,
       definition: flowDefinition
     });
   };
   ```

2. [ ] **Criar modal de preview**
   ```tsx
   const FlowPreview = ({ flowId }: { flowId: string }) => {
     const [messages, setMessages] = useState<Message[]>([]);
     const [executionId, setExecutionId] = useState<string>();
     
     const startPreview = async () => {
       const execution = await api.post(`/flows/${flowId}/execute`);
       setExecutionId(execution.id);
       setMessages([{ role: 'bot', text: execution.initialMessage }]);
     };
     
     const sendMessage = async (text: string) => {
       const response = await api.post(
         `/flows/executions/${executionId}/input`,
         { input: text }
       );
       setMessages([
         ...messages,
         { role: 'user', text },
         { role: 'bot', text: response.message }
       ]);
     };
     
     return (
       <div className="preview-modal">
         <ChatWindow messages={messages} onSend={sendMessage} />
       </div>
     );
   };
   ```

**Critério de sucesso Dia 11-12**:
- ✅ Fluxos sendo salvos no backend
- ✅ Preview testando execução em tempo real

---

#### **Dia 13-14: Polimento e Testes** ✨

**Objetivo**: Refinar UX e garantir qualidade

**Tarefas**:

1. [ ] **Validação client-side**
   - Alertar nós órfãos
   - Validar antes de salvar
   - Mostrar erros visualmente

2. [ ] **Melhorias de UX**
   - Undo/Redo
   - Zoom e pan
   - Minimap
   - Atalhos de teclado

3. [ ] **Testes**
   ```typescript
   describe('FlowExecutorService', () => {
     it('should execute simple message flow', async () => {
       const flow = {
         nodes: [
           { id: '1', type: 'message', data: { content: 'Olá!' } }
         ],
         edges: [],
         startNodeId: '1'
       };
       
       const execution = await executor.executeFlow('conv-1', flow);
       expect(execution.status).toBe('COMPLETED');
     });
   });
   ```

4. [ ] **Documentação**
   - Guia de uso do editor
   - Referência de tipos de nó
   - Exemplos de fluxos

**Critério de sucesso Dia 13-14**:
- ✅ UX polida
- ✅ Testes passando
- ✅ Documentação completa

---

## ✅ Checklist de Prontidão

### Antes de Começar
- [ ] Backend NestJS rodando
- [ ] Frontend framework configurado
- [ ] ReactFlow instalado

### Ao Final
- [ ] Editor visual funcionando
- [ ] Nós criados via drag-and-drop
- [ ] Executor processando fluxos
- [ ] Preview testando em tempo real
- [ ] Versionamento funcionando
- [ ] Validação de fluxos OK
- [ ] Testes passando

---

## 🚀 Próximos Passos (Flow Builder v2)

1. **Nós avançados**: API calls, webhooks
2. **Sub-fluxos**: Fluxos reutilizáveis
3. **A/B testing**: Testar variações
4. **Analytics**: Métricas por nó

---

**Última atualização**: 2026-01-17  
**Status**: Pronto para execução
