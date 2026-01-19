import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CompletionRequestDto } from './dto/completion-request.dto';
import { CompletionResponseDto } from './dto/completion-response.dto';

@Injectable()
export class LlmService {
  constructor(private readonly configService: ConfigService) {}

  async complete(payload: CompletionRequestDto): Promise<CompletionResponseDto> {
    const provider = payload.provider || this.configService.get<string>('llm.default.provider', 'openai');
    const model = payload.model || this.configService.get<string>('llm.default.model', 'gpt-4o');
    const output = `Echo: ${payload.prompt}`;

    return {
      provider,
      model,
      output,
      tokenUsage: this.estimateUsage(payload.prompt, output),
    };
  }

  private estimateUsage(input: string, output: string) {
    const inputTokens = this.approximateTokens(input);
    const outputTokens = this.approximateTokens(output);
    return { input: inputTokens, output: outputTokens };
  }

  private approximateTokens(text: string): number {
    if (!text) return 0;
    return Math.max(1, Math.ceil(text.trim().length / 4));
  }
}
