import { Body, Controller, Post } from '@nestjs/common';
import { LlmService } from './llm.service';
import { CompletionRequestDto } from './dto/completion-request.dto';
import { CompletionResponseDto } from './dto/completion-response.dto';

@Controller('llm')
export class LlmController {
  constructor(private readonly llmService: LlmService) {}

  @Post('complete')
  complete(@Body() payload: CompletionRequestDto): Promise<CompletionResponseDto> {
    return this.llmService.complete(payload);
  }
}
