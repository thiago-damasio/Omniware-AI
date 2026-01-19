import { Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { LlmService } from '@modules/llm/llm.service';
import { ConversationRequestDto } from './dto/conversation-request.dto';
import { ConversationResponseDto } from './dto/conversation-response.dto';

type ConversationMessage = {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
};

@Injectable()
export class ConversationService {
  private readonly conversations = new Map<string, ConversationMessage[]>();

  constructor(private readonly llmService: LlmService) {}

  async sendMessage(payload: ConversationRequestDto): Promise<ConversationResponseDto> {
    const conversationId = payload.conversationId || uuidv4();
    const messages = this.conversations.get(conversationId) || [];

    messages.push({
      role: 'user',
      content: payload.message,
      timestamp: new Date(),
    });

    const completion = await this.llmService.complete({
      prompt: payload.message,
    });

    messages.push({
      role: 'assistant',
      content: completion.output,
      timestamp: new Date(),
    });

    this.conversations.set(conversationId, messages);

    return {
      conversationId,
      reply: completion.output,
    };
  }
}
