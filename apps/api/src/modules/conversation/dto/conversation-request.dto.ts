import { IsOptional, IsString, MinLength } from 'class-validator';

export class ConversationRequestDto {
  @IsString()
  @MinLength(1)
  message: string;

  @IsString()
  @MinLength(1)
  channel: string;

  @IsString()
  @MinLength(1)
  tenantId: string;

  @IsString()
  @IsOptional()
  conversationId?: string;
}
