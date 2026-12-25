import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { ConsoleDeliveryAdapter } from './console-delivery.adapter';
import { consoleDeliveryConfig } from './console-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(consoleDeliveryConfig)],
  providers: [ConsoleDeliveryAdapter],
  exports: [ConsoleDeliveryAdapter],
})
export class ConsoleDeliveryModule {}
