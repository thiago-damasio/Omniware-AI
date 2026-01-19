import { Injectable } from '@nestjs/common';
import { GuardrailCheckDto } from './dto/guardrail-check.dto';
import { GuardrailResponseDto } from './dto/guardrail-response.dto';

@Injectable()
export class GuardrailsService {
  private readonly flaggedTerms = ['password', 'credit card', 'ssn'];

  check(payload: GuardrailCheckDto): GuardrailResponseDto {
    const text = payload.text.toLowerCase();
    const matches = this.flaggedTerms.filter(term => text.includes(term));

    return {
      allowed: matches.length === 0,
      flaggedTerms: matches,
    };
  }
}
