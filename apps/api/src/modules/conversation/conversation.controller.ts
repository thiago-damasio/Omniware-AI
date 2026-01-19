import { Body, Controller, Post } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { ConversationRequestDto } from './dto/conversation-request.dto';
import { ConversationResponseDto } from './dto/conversation-response.dto';

@Controller('conversations')
export class ConversationController {
  constructor(private readonly conversationService: ConversationService) {}

  @Post('send')
  send(@Body() payload: ConversationRequestDto): Promise<ConversationResponseDto> {
    return this.conversationService.sendMessage(payload);
  }
}
