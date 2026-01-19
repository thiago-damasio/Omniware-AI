import { Controller, Get } from '@nestjs/common';
import { ObservabilityService } from './observability.service';

@Controller('observability')
export class ObservabilityController {
  constructor(private readonly observabilityService: ObservabilityService) {}

  @Get('status')
  status() {
    return this.observabilityService.getStatus();
  }
}
