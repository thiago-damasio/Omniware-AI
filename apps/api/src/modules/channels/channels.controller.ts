import { Controller, Get } from '@nestjs/common';
import { ChannelRegistryService } from './channel-registry.service';
import { ChannelDefinition } from './channel.interface';

@Controller('channels')
export class ChannelsController {
  constructor(private readonly registry: ChannelRegistryService) {}

  @Get()
  list(): ChannelDefinition[] {
    return this.registry.list();
  }
}
