import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ObservabilityService {
  constructor(private readonly configService: ConfigService) {}

  getStatus() {
    return {
      logLevel: this.configService.get<string>('observability.logLevel', 'info'),
      logFormat: this.configService.get<string>('observability.logFormat', 'pretty'),
      otelEnabled: this.configService.get<boolean>('observability.otel.enabled', false),
    };
  }
}
