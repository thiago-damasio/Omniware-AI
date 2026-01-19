import { Body, Controller, Post } from '@nestjs/common';
import { GuardrailsService } from './guardrails.service';
import { GuardrailCheckDto } from './dto/guardrail-check.dto';
import { GuardrailResponseDto } from './dto/guardrail-response.dto';

@Controller('guardrails')
export class GuardrailsController {
  constructor(private readonly guardrailsService: GuardrailsService) {}

  @Post('check')
  check(@Body() payload: GuardrailCheckDto): GuardrailResponseDto {
    return this.guardrailsService.check(payload);
  }
}
