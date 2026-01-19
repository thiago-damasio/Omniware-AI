export class CompletionResponseDto {
  provider: string;
  model: string;
  output: string;
  tokenUsage?: { input: number; output: number };
}
