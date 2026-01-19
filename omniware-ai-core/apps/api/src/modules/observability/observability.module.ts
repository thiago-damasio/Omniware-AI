import { Module } from '@nestjs/common';
import { TracingService } from './tracing.service';
import { HealthController } from './health.controller';

@Module({
    controllers: [HealthController],
    providers: [TracingService],
    exports: [TracingService],
})
export class ObservabilityModule { }
