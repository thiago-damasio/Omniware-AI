import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CompletionRequestDto {
  @IsString()
  prompt: string;

  @IsString()
  @IsOptional()
  systemPrompt?: string;

  @IsString()
  @IsOptional()
  provider?: string;

  @IsString()
  @IsOptional()
  model?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  temperature?: number;
}
