import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { TelegramClient } from './telegram.client';
import { telegramClientConfig } from './telegram-client.config';
import { TelegramDeliveryAdapter } from './telegram-delivery.adapter';
import { telegramDeliveryConfig } from './telegram-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(telegramDeliveryConfig), ConfigModule.forFeature(telegramClientConfig)],
  providers: [TelegramClient, TelegramDeliveryAdapter],
  exports: [TelegramDeliveryAdapter],
})
export class TelegramDeliveryModule {}
