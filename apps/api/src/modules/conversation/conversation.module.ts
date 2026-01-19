import { Module } from '@nestjs/common';
import { LlmModule } from '@modules/llm/llm.module';
import { ConversationController } from './conversation.controller';
import { ConversationService } from './conversation.service';

@Module({
  imports: [LlmModule],
  controllers: [ConversationController],
  providers: [ConversationService],
})
export class ConversationModule {}
