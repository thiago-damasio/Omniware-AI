import { Module } from '@nestjs/common';
import { ChannelRegistryService } from './channel-registry.service';
import { ChannelsController } from './channels.controller';

@Module({
  controllers: [ChannelsController],
  providers: [ChannelRegistryService],
  exports: [ChannelRegistryService],
})
export class ChannelsModule {}
