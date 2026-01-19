import { Injectable } from '@nestjs/common';
import { ChannelDefinition } from './channel.interface';

@Injectable()
export class ChannelRegistryService {
  private readonly channels: ChannelDefinition[] = [
    { id: 'whatsapp', displayName: 'WhatsApp', enabled: false },
    { id: 'webchat', displayName: 'Webchat', enabled: false },
  ];

  list(): ChannelDefinition[] {
    return this.channels;
  }
}
