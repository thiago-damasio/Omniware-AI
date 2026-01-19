import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Conversation, Message, ConversationStatus, Direction, ContentType } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RedisService } from '../../infrastructure/cache/redis.service';
import { SessionData } from './types/session.types';

@Injectable()
export class SessionService {
    private readonly logger = new Logger(SessionService.name);
    private readonly defaultTenantId: string;
    private readonly sessionTTL = 3600; // 1 hour in seconds

    constructor(
        private readonly prisma: PrismaService,
        private readonly redis: RedisService,
        private readonly configService: ConfigService,
    ) {
        this.defaultTenantId = this.configService.get<string>('tenant.defaultId') || 'default-tenant';
        this.logger.log(`SessionService initialized with defaultTenantId: ${this.defaultTenantId}`);
        this.logger.log(`Config value for 'tenant.defaultId': ${this.configService.get<string>('tenant.defaultId')}`);
    }

    /**
     * Find existing conversation or create new one
     */
    async findOrCreateConversation(
        channelId: string,
        externalId: string,
        tenantId?: string,
    ): Promise<Conversation> {
        const tid = tenantId || this.defaultTenantId;

        this.logger.log(`[findOrCreateConversation] Input: channelId=${channelId}, externalId=${externalId}, tenantId=${tenantId}`);
        this.logger.log(`[findOrCreateConversation] Using tenant ID: ${tid}`);
        this.logger.log(`[findOrCreateConversation] defaultTenantId from constructor: ${this.defaultTenantId}`);

        try {
            // Try to find existing conversation
            let conversation = await this.prisma.conversation.findUnique({
                where: {
                    tenantId_channelId_externalId: {
                        tenantId: tid,
                        channelId,
                        externalId,
                    },
                },
            });

            if (!conversation) {
                // Create new conversation
                conversation = await this.prisma.conversation.create({
                    data: {
                        tenantId: tid,
                        channelId,
                        externalId,
                        status: 'ACTIVE',
                    },
                });

                this.logger.log(
                    `New conversation created: ${conversation.id} (${channelId}:${externalId})`,
                );
            } else {
                this.logger.debug(
                    `Existing conversation found: ${conversation.id}`,
                );
            }

            return conversation;
        } catch (error: any) {
            this.logger.error(
                `Error in findOrCreateConversation: ${error?.message}`,
                error?.stack,
            );
            throw error;
        }
    }

    /**
     * Get conversation by ID
     */
    async getConversation(conversationId: string): Promise<Conversation> {
        const conversation = await this.prisma.conversation.findUnique({
            where: { id: conversationId },
        });

        if (!conversation) {
            throw new NotFoundException(`Conversation ${conversationId} not found`);
        }

        return conversation;
    }

    /**
     * Update conversation status
     */
    async updateConversationStatus(
        conversationId: string,
        status: ConversationStatus,
    ): Promise<Conversation> {
        return this.prisma.conversation.update({
            where: { id: conversationId },
            data: { status },
        });
    }

    /**
     * Save a message to the database
     */
    async saveMessage(params: {
        conversationId: string;
        direction: Direction;
        content: string;
        contentType?: ContentType;
        rawPayload?: any;
        metadata?: {
            model?: string;
            tokensIn?: number;
            tokensOut?: number;
            latencyMs?: number;
        };
    }): Promise<Message> {
        const {
            conversationId,
            direction,
            content,
            contentType = 'TEXT',
            rawPayload,
            metadata,
        } = params;

        try {
            const message = await this.prisma.message.create({
                data: {
                    conversationId,
                    direction,
                    contentType,
                    content,
                    rawPayload,
                    llmModel: metadata?.model,
                    llmTokensIn: metadata?.tokensIn,
                    llmTokensOut: metadata?.tokensOut,
                    latencyMs: metadata?.latencyMs,
                },
            });

            // Update conversation timestamp
            await this.prisma.conversation.update({
                where: { id: conversationId },
                data: { updatedAt: new Date() },
            });

            this.logger.debug(
                `Message saved: ${message.id} (${direction}) in conversation ${conversationId}`,
            );

            return message;
        } catch (error: any) {
            this.logger.error(`Error saving message: ${error?.message}`, error?.stack);
            throw error;
        }
    }

    /**
     * Get message history with pagination
     */
    async getMessageHistory(
        conversationId: string,
        limit = 50,
        cursor?: string,
    ): Promise<{ messages: Message[]; nextCursor?: string; hasMore: boolean }> {
        const messages = await this.prisma.message.findMany({
            where: { conversationId },
            orderBy: { createdAt: 'desc' },
            take: limit + 1,
            cursor: cursor ? { id: cursor } : undefined,
        });

        const hasMore = messages.length > limit;
        const data = hasMore ? messages.slice(0, -1) : messages;
        const nextCursor = hasMore ? messages[limit].id : undefined;

        // Return in chronological order (oldest first)
        return {
            messages: data.reverse(),
            nextCursor,
            hasMore,
        };
    }

    /**
     * Get recent messages (for LLM context)
     */
    async getRecentMessages(
        conversationId: string,
        count = 10,
    ): Promise<Message[]> {
        const messages = await this.prisma.message.findMany({
            where: { conversationId },
            orderBy: { createdAt: 'desc' },
            take: count,
        });

        return messages.reverse(); // Return oldest first
    }

    /**
     * Cache session data in Redis
     */
    async cacheSession(conversationId: string, data: Partial<SessionData>): Promise<void> {
        const key = `session:${conversationId}`;

        try {
            // Get existing session or create new
            const existing = await this.getSession(conversationId);
            const sessionData: SessionData = {
                conversationId,
                channelId: data.channelId || existing?.channelId || '',
                externalId: data.externalId || existing?.externalId || '',
                lastMessageAt: data.lastMessageAt || new Date(),
                messageCount: (existing?.messageCount || 0) + 1,
                context: {
                    ...existing?.context,
                    ...data.context,
                },
            };

            await this.redis.setex(key, this.sessionTTL, JSON.stringify(sessionData));
            this.logger.debug(`Session cached: ${conversationId}`);
        } catch (error: any) {
            this.logger.error(`Error caching session: ${error?.message}`);
            // Don't throw - caching is not critical
        }
    }

    /**
     * Get session from Redis cache
     */
    async getSession(conversationId: string): Promise<SessionData | null> {
        const key = `session:${conversationId}`;

        try {
            const data = await this.redis.get(key);
            if (!data) {
                return null;
            }

            const session = JSON.parse(data) as SessionData;
            // Convert date string back to Date object
            session.lastMessageAt = new Date(session.lastMessageAt);
            return session;
        } catch (error: any) {
            this.logger.error(`Error getting session: ${error?.message}`);
            return null;
        }
    }

    /**
     * Clear session cache
     */
    async clearSession(conversationId: string): Promise<void> {
        const key = `session:${conversationId}`;
        await this.redis.del(key);
        this.logger.debug(`Session cleared: ${conversationId}`);
    }

    /**
     * Get conversation statistics
     */
    async getConversationStats(conversationId: string): Promise<{
        messageCount: number;
        lastMessageAt: Date | null;
        inboundCount: number;
        outboundCount: number;
    }> {
        const [total, inbound, outbound, lastMessage] = await Promise.all([
            this.prisma.message.count({
                where: { conversationId },
            }),
            this.prisma.message.count({
                where: { conversationId, direction: 'INBOUND' },
            }),
            this.prisma.message.count({
                where: { conversationId, direction: 'OUTBOUND' },
            }),
            this.prisma.message.findFirst({
                where: { conversationId },
                orderBy: { createdAt: 'desc' },
                select: { createdAt: true },
            }),
        ]);

        return {
            messageCount: total,
            inboundCount: inbound,
            outboundCount: outbound,
            lastMessageAt: lastMessage?.createdAt || null,
        };
    }
}
