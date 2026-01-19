# Plano de Implementação - Knowledge Engine v1 (RAG)

> **Objetivo**: Implementar sistema de Retrieval-Augmented Generation (RAG) com pgvector  
> **Timeline**: 7-10 dias  
> **Entrega**: IA respondendo com base em documentos carregados pelo tenant

---

## 🎯 Meta do Knowledge Engine V1

Criar um **sistema de conhecimento baseado em RAG** que permite:
- ✅ Upload de documentos (PDF, DOCX, TXT, MD)
- ✅ Chunking inteligente de documentos
- ✅ Geração de embeddings (OpenAI text-embedding-3-small)
- ✅ Armazenamento vetorial (pgvector)
- ✅ Busca semântica eficiente
- ✅ Integração com Orchestrator (contexto enriquecido)
- ✅ API para gerenciamento de documentos

**NÃO FAZER nesta fase**:
- ❌ Scraping automático de sites
- ❌ OCR de imagens
- ❌ Atualização automática de documentos
- ❌ Múltiplos fornecedores de embeddings

---

## 📋 Pré-requisitos

### Infraestrutura
- [x] PostgreSQL 16 com pgvector instalado
- [x] OpenAI API Key (para embeddings)
- [ ] Biblioteca de parsing instalada (`pnpm add pdf-parse docx mammoth`)
- [ ] Langchain instalado (`pnpm add langchain @langchain/openai`)

### Banco de Dados
- [ ] Extensão pgvector habilitada:
  ```sql
  CREATE EXTENSION IF NOT EXISTS vector;
  ```

### Conhecimento
- [ ] Entendimento de embeddings e similaridade vetorial
- [ ] Conhecimento de chunking strategies
- [ ] Familiaridade com RAG pattern

---

## 🗓 Cronograma Detalhado

### **Dia 1-2: Schema e Infraestrutura** 🗄️

**Objetivo**: Preparar banco de dados e estrutura base

**Tarefas**:

1. [ ] **Atualizar schema Prisma com entidades de Knowledge**
   ```prisma
   model KnowledgeSource {
     id          String    @id @default(uuid())
     tenantId    String
     tenant      Tenant    @relation(fields: [tenantId], references: [id])
     name        String
     description String?
     type        String    // "PDF", "DOCX", "TXT", "WEB"
     fileUrl     String?   // S3 ou local path
     metadata    Json      @default("{}")
     status      String    @default("PROCESSING") // PROCESSING, ACTIVE, FAILED
     createdAt   DateTime  @default(now())
     updatedAt   DateTime  @updatedAt
     chunks      KnowledgeChunk[]
     
     @@index([tenantId, status])
   }
   
   model KnowledgeChunk {
     id            String          @id @default(uuid())
     sourceId      String
     source        KnowledgeSource @relation(fields: [sourceId], references: [id], onDelete: Cascade)
     content       String          @db.Text
     embedding     Unsupported("vector(1536)")?
     metadata      Json            @default("{}")  // página, seção, etc.
     tokenCount    Int?
     chunkIndex    Int
     createdAt     DateTime        @default(now())
     
     @@index([sourceId])
   }
   ```

2. [ ] **Criar migration**
   ```bash
   pnpm prisma migrate dev --name add-knowledge-engine
   ```

3. [ ] **Criar índice HNSW para busca vetorial**
   ```sql
   -- Adicionar na migration gerada
   CREATE INDEX IF NOT EXISTS knowledge_chunk_embedding_idx 
   ON "KnowledgeChunk" 
   USING hnsw (embedding vector_cosine_ops);
   ```

4. [ ] **Criar módulo `modules/knowledge`**
   ```
   src/modules/knowledge/
   ├── knowledge.module.ts
   ├── knowledge.controller.ts
   ├── knowledge.service.ts
   ├── embedding/
   │   ├── embedding.service.ts
   │   └── providers/
   │       ├── embedding-provider.interface.ts
   │       └── openai-embedding.provider.ts
   ├── chunking/
   │   └── text-chunker.service.ts
   ├── parsing/
   │   ├── document-parser.service.ts
   │   └── parsers/
   │       ├── pdf.parser.ts
   │       ├── docx.parser.ts
   │       └── text.parser.ts
   ├── retrieval/
   │   └── vector-search.service.ts
   └── dto/
       ├── upload-document.dto.ts
       ├── search-query.dto.ts
       └── knowledge-chunk.dto.ts
   ```

**Critério de sucesso Dia 1-2**:
- ✅ Migrations aplicadas
- ✅ Tabelas criadas com índice vetorial
- ✅ Estrutura de módulos criada

---

### **Dia 3-4: Document Parsing e Chunking** 📄

**Objetivo**: Processar documentos e dividir em chunks

**Tarefas**:

1. [ ] **Implementar parsers para cada tipo de documento**
   
   **PDF Parser:**
   ```typescript
   import pdfParse from 'pdf-parse';
   
   export class PdfParser {
     async parse(fileBuffer: Buffer): Promise<string> {
       const pdfData = await pdfParse(fileBuffer);
       return pdfData.text;
     }
     
     async parseWithMetadata(fileBuffer: Buffer) {
       const pdfData = await pdfParse(fileBuffer);
       return {
         text: pdfData.text,
         numPages: pdfData.numpages,
         metadata: pdfData.metadata
       };
     }
   }
   ```
   
   **DOCX Parser:**
   ```typescript
   import mammoth from 'mammoth';
   
   export class DocxParser {
     async parse(fileBuffer: Buffer): Promise<string> {
       const result = await mammoth.extractRawText({ buffer: fileBuffer });
       return result.value;
     }
   }
   ```

2. [ ] **Criar TextChunkerService**
   ```typescript
   interface ChunkingOptions {
     maxTokens: number;      // Default: 512
     overlap: number;        // Default: 50
     separators: string[];   // ['\n\n', '\n', '. ', ' ']
   }
   
   export class TextChunkerService {
     chunk(text: string, options: ChunkingOptions): string[] {
       // Implementar recursive character text splitter
       // Similar ao LangChain RecursiveCharacterTextSplitter
     }
   }
   ```

3. [ ] **Implementar DocumentParserService**
   ```typescript
   export class DocumentParserService {
     async parseDocument(
       file: Express.Multer.File
     ): Promise<ParsedDocument> {
       const parser = this.getParser(file.mimetype);
       const text = await parser.parse(file.buffer);
       const chunks = this.chunker.chunk(text, {
         maxTokens: 512,
         overlap: 50
       });
       
       return { text, chunks, metadata: {} };
     }
   }
   ```

**Critério de sucesso Dia 3-4**:
- ✅ PDF sendo parseado corretamente
- ✅ DOCX sendo parseado
- ✅ Texto dividido em chunks com overlap
- ✅ Chunks com tamanho adequado (< 512 tokens)

---

### **Dia 5-6: Embeddings e Armazenamento** 🧠

**Objetivo**: Gerar embeddings e salvar no banco vetorial

**Tarefas**:

1. [ ] **Implementar OpenAIEmbeddingProvider**
   ```typescript
   import { OpenAIEmbeddings } from '@langchain/openai';
   
   export class OpenAIEmbeddingProvider {
     private embeddings = new OpenAIEmbeddings({
       modelName: 'text-embedding-3-small',
       dimensions: 1536
     });
     
     async embed(text: string): Promise<number[]> {
       return this.embeddings.embedQuery(text);
     }
     
     async embedBatch(texts: string[]): Promise<number[][]> {
       return this.embeddings.embedDocuments(texts);
     }
   }
   ```

2. [ ] **Criar EmbeddingService**
   ```typescript
   export class EmbeddingService {
     async generateEmbedding(text: string): Promise<number[]> {
       // Truncar se > 8192 tokens
       const truncated = this.truncateText(text, 8000);
       return this.provider.embed(truncated);
     }
     
     async generateBatchEmbeddings(
       chunks: string[]
     ): Promise<number[][]> {
       // Processar em batches de 100
       return this.provider.embedBatch(chunks);
     }
   }
   ```

3. [ ] **Implementar KnowledgeService.uploadDocument()**
   ```typescript
   async uploadDocument(
     tenantId: string,
     file: Express.Multer.File,
     metadata: Record<string, any>
   ) {
     // 1. Criar KnowledgeSource
     const source = await this.prisma.knowledgeSource.create({
       data: {
         tenantId,
         name: file.originalname,
         type: this.detectType(file.mimetype),
         status: 'PROCESSING'
       }
     });
     
     try {
       // 2. Parse document
       const { chunks } = await this.parser.parseDocument(file);
       
       // 3. Generate embeddings
       const embeddings = await this.embedding.generateBatchEmbeddings(chunks);
       
       // 4. Save chunks
       await this.prisma.knowledgeChunk.createMany({
         data: chunks.map((content, i) => ({
           sourceId: source.id,
           content,
           embedding: embeddings[i],
           chunkIndex: i,
           metadata
         }))
       });
       
       // 5. Mark as ACTIVE
       await this.prisma.knowledgeSource.update({
         where: { id: source.id },
         data: { status: 'ACTIVE' }
       });
       
     } catch (error) {
       await this.prisma.knowledgeSource.update({
         where: { id: source.id },
         data: { status: 'FAILED' }
       });
       throw error;
     }
   }
   ```

4. [ ] **Criar endpoint de upload**
   ```typescript
   @Post('upload')
   @UseInterceptors(FileInterceptor('file'))
   async uploadDocument(
     @UploadedFile() file: Express.Multer.File,
     @Body() metadata: any,
     @TenantId() tenantId: string
   ) {
     return this.knowledgeService.uploadDocument(tenantId, file, metadata);
   }
   ```

**Critério de sucesso Dia 5-6**:
- ✅ Upload de documento funcionando
- ✅ Embeddings sendo gerados
- ✅ Chunks salvos no PostgreSQL
- ✅ Embeddings armazenados como vetores

---

### **Dia 7-8: Retrieval e Busca Semântica** 🔍

**Objetivo**: Implementar busca vetorial eficiente

**Tarefas**:

1. [ ] **Criar VectorSearchService**
   ```typescript
   export class VectorSearchService {
     async searchSimilar(
       tenantId: string,
       query: string,
       limit: number = 5
     ): Promise<KnowledgeChunk[]> {
       // 1. Generate query embedding
       const queryEmbedding = await this.embedding.generateEmbedding(query);
       
       // 2. Vector similarity search
       const results = await this.prisma.$queryRaw<KnowledgeChunk[]>`
         SELECT 
           kc.id,
           kc."sourceId",
           kc.content,
           kc.metadata,
           kc."chunkIndex",
           (1 - (kc.embedding <=> ${queryEmbedding}::vector)) as similarity
         FROM "KnowledgeChunk" kc
         INNER JOIN "KnowledgeSource" ks ON ks.id = kc."sourceId"
         WHERE ks."tenantId" = ${tenantId}
           AND ks.status = 'ACTIVE'
         ORDER BY kc.embedding <=> ${queryEmbedding}::vector
         LIMIT ${limit}
       `;
       
       return results;
     }
   }
   ```

2. [ ] **Criar endpoint de busca**
   ```typescript
   @Get('search')
   async search(
     @Query('query') query: string,
     @Query('limit') limit: number = 5,
     @TenantId() tenantId: string
   ) {
     return this.vectorSearch.searchSimilar(tenantId, query, limit);
   }
   ```

3. [ ] **Implementar filtros avançados (opcional)**
   - Filtrar por fonte específica
   - Filtrar por data
   - Filtrar por metadata

**Critério de sucesso Dia 7-8**:
- ✅ Busca semântica retornando resultados relevantes
- ✅ Performance < 200ms para queries
- ✅ Resultados ordenados por similaridade

---

### **Dia 9: Integração com Orchestrator** 🎼

**Objetivo**: Enriquecer respostas da IA com conhecimento da base

**Tarefas**:

1. [ ] **Atualizar PromptEngineService**
   ```typescript
   async buildPromptWithContext(
     sessionHistory: Message[],
     userMessage: string,
     tenantId: string
   ): Promise<ChatMessage[]> {
     // 1. Buscar contexto relevante
     const relevantChunks = await this.vectorSearch.searchSimilar(
       tenantId,
       userMessage,
       3 // Top 3 chunks
     );
     
     // 2. Construir contexto
     const contextBlock = relevantChunks.length > 0
       ? `\n\nCONTEXTO DA BASE DE CONHECIMENTO:\n${
           relevantChunks.map(c => c.content).join('\n---\n')
         }\n\n`
       : '';
     
     // 3. Montar prompt
     return [
       {
         role: 'system',
         content: `${this.systemPrompt}${contextBlock}Use o contexto fornecido para responder quando relevante.`
       },
       ...sessionHistory,
       { role: 'user', content: userMessage }
     ];
   }
   ```

2. [ ] **Adicionar flag de uso de RAG**
   ```typescript
   interface OrchestrationOptions {
     useRAG: boolean;
     ragChunkLimit?: number;
   }
   ```

3. [ ] **Registrar chunks usados**
   ```typescript
   // Salvar metadata na Message
   await this.prisma.message.create({
     data: {
       // ...
       metadata: {
         ragChunksUsed: relevantChunks.map(c => c.id)
       }
     }
   });
   ```

**Critério de sucesso Dia 9**:
- ✅ IA respondendo com base em documentos carregados
- ✅ Contexto sendo injetado no prompt
- ✅ Metadata de chunks usados sendo salva

---

### **Dia 10: Testes, Otimização e Documentação** 🧪

**Objetivo**: Garantir qualidade e performance

**Tarefas**:

1. [ ] **Testes de parsing**
   ```typescript
   describe('DocumentParserService', () => {
     it('should parse PDF correctly', async () => {
       const file = readFileSync('./test/fixtures/sample.pdf');
       const result = await parser.parseDocument(file);
       expect(result.chunks.length).toBeGreaterThan(0);
     });
   });
   ```

2. [ ] **Testes de embeddings**
   - Mock de OpenAI API
   - Validar dimensões (1536)
   - Testar batch processing

3. [ ] **Testes de busca vetorial**
   ```typescript
   it('should return similar chunks', async () => {
     const results = await vectorSearch.searchSimilar(
       'tenant-1',
       'What is machine learning?',
       5
     );
     expect(results.length).toBeLessThanOrEqual(5);
     expect(results[0].similarity).toBeGreaterThan(0.5);
   });
   ```

4. [ ] **Otimizações de performance**
   - Cache de embeddings de queries frequentes
   - Processar chunks em background (Bull queue)
   - Compressão de vetores (se necessário)

5. [ ] **Documentação**
   - API reference
   - Guia de upload de documentos
   - Best practices de chunking
   - Troubleshooting

**Critério de sucesso Dia 10**:
- ✅ Testes unitários e E2E passando
- ✅ Cobertura > 70%
- ✅ Performance otimizada
- ✅ Documentação completa

---

## 📦 Estrutura de Código Final

```
omniware-ai-core/
└── apps/
    └── api/
        └── src/
            └── modules/
                └── knowledge/
                    ├── knowledge.module.ts
                    ├── knowledge.controller.ts
                    ├── knowledge.service.ts
                    ├── embedding/
                    │   ├── embedding.service.ts
                    │   └── providers/
                    │       ├── embedding-provider.interface.ts
                    │       └── openai-embedding.provider.ts
                    ├── chunking/
                    │   └── text-chunker.service.ts
                    ├── parsing/
                    │   ├── document-parser.service.ts
                    │   └── parsers/
                    │       ├── pdf.parser.ts
                    │       ├── docx.parser.ts
                    │       └── text.parser.ts
                    ├── retrieval/
                    │   └── vector-search.service.ts
                    └── dto/
```

---

## ✅ Checklist de Prontidão

### Antes de Começar
- [x] PostgreSQL com pgvector instalado
- [ ] Libraries de parsing instaladas
- [ ] Langchain instalado
- [ ] OpenAI API Key configurada

### Ao Final
- [ ] Upload de documentos funcionando
- [ ] Embeddings sendo gerados
- [ ] Busca vetorial retornando resultados relevantes
- [ ] Integração com Orchestrator completa
- [ ] IA respondendo com contexto dos documentos
- [ ] Testes passando
- [ ] Documentação completa

### Métricas de Sucesso
- [ ] Performance de busca: < 200ms
- [ ] Taxa de sucesso de upload: > 95%
- [ ] Relevância de resultados: > 70% (avaliação manual)
- [ ] Cobertura de testes: > 70%

---

## 🚀 Próximos Passos (Knowledge V2)

1. **Scraping automático** de sites
2. **OCR** para documentos escaneados
3. **Atualização automática** de fontes
4. **Múltiplos fornecedores** de embeddings
5. **Reranking** de resultados
6. **Hybrid search** (vetorial + keyword)

---

## 📚 Referências

- [pgvector Documentation](https://github.com/pgvector/pgvector)
- [OpenAI Embeddings](https://platform.openai.com/docs/guides/embeddings)
- [LangChain Text Splitters](https://js.langchain.com/docs/modules/data_connection/document_transformers/)
- [RAG Best Practices](https://www.pinecone.io/learn/retrieval-augmented-generation/)

---

**Última atualização**: 2026-01-17  
**Status**: Pronto para execução
