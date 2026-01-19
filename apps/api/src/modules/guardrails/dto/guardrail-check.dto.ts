import { IsString, MinLength } from 'class-validator';

export class GuardrailCheckDto {
  @IsString()
  @MinLength(1)
  text: string;
}
