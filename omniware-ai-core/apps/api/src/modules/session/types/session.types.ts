export interface SessionData {
    conversationId: string;
    channelId: string;
    externalId: string;
    lastMessageAt: Date;
    messageCount: number;
    context?: {
        lastIntent?: string;
        lastUserMessage?: string;
        entities?: Record<string, any>;
        variables?: Record<string, any>;
    };
}

export interface ConversationContext {
    conversationId: string;
    messageHistory: Array<{
        role: 'user' | 'assistant';
        content: string;
        timestamp: Date;
    }>;
    metadata?: Record<string, any>;
}
