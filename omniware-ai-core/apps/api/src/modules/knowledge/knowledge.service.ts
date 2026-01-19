import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { LLMService } from '../llm/llm.service';
import { KnowledgeChunk } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class KnowledgeService {
    private readonly logger = new Logger(KnowledgeService.name);

    constructor(
        private prisma: PrismaService,
        private llm: LLMService,
    ) { }

    /**
     * Ingest a piece of text into the knowledge base
     */
    async ingestText(params: {
        tenantId: string;
        content: string;
        sourceId: string;
        sourceType: string;
        metadata?: any;
    }): Promise<KnowledgeChunk> {
        this.logger.log(`Ingesting text for tenant ${params.tenantId} from ${params.sourceId}`);

        // Generate embedding
        const embedding = await this.llm.generateEmbedding(params.content);

        // Store in DB using raw query because of Unsupported("vector")
        // Note: Prisma 5.x supports Unsupported types but we need raw SQL to insert the vector array
        const results = await this.prisma.$queryRawUnsafe<KnowledgeChunk[]>(
            `INSERT INTO knowledge_chunks (id, tenant_id, source_id, source_type, content, embedding, metadata, created_at)
       VALUES ($1, $2, $3, $4, $5, $6::vector, $7, NOW())
       RETURNING id, tenant_id as "tenantId", source_id as "sourceId", source_type as "sourceType", content, metadata, created_at as "createdAt"`,
            uuidv4(),
            params.tenantId,
            params.sourceId,
            params.sourceType,
            params.content,
            `[${embedding.join(',')}]`,
            params.metadata || {}
        );

        return results[0];
    }


    /**
     * Search for relevant knowledge chunks using vector similarity
     */
    async search(params: {
        tenantId: string;
        query: string;
        limit?: number;
        minSimilarity?: number;
    }): Promise<any[]> {
        const { tenantId, query, limit = 5, minSimilarity = 0.7 } = params;

        // Generate query embedding
        const embedding = await this.llm.generateEmbedding(query);
        const vectorString = `[${embedding.join(',')}]`;

        // Perform vector search using pgvector cosine similarity
        // 1 - (embedding <=> $1) is cosine similarity (higher is better)
        const results = await this.prisma.$queryRawUnsafe<any[]>(
            `SELECT id, content, metadata, 1 - (embedding <=> $1::vector) as similarity
       FROM knowledge_chunks
       WHERE tenant_id = $2
       AND 1 - (embedding <=> $1::vector) > $3
       ORDER BY embedding <=> $1::vector
       LIMIT $4`,
            vectorString,
            tenantId,
            minSimilarity,
            limit
        );

        return results;
    }

    /**
     * Remove knowledge chunks for a source
     */
    async deleteBySource(tenantId: string, sourceId: string): Promise<void> {
        await this.prisma.knowledgeChunk.deleteMany({
            where: {
                tenantId,
                sourceId,
            },
        });
    }
}
