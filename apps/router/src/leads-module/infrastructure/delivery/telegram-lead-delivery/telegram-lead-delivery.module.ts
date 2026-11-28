import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { TelegramClient } from './telegram-client/telegram.client';
import { telegramClientConfig } from './telegram-client/telegram-client.config';
import { TelegramLeadDeliveryAdapter } from './telegram-lead-delivery.adapter';
import { telegramLeadDeliveryConfig } from './telegram-lead-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(telegramLeadDeliveryConfig), ConfigModule.forFeature(telegramClientConfig)],
  providers: [TelegramClient, TelegramLeadDeliveryAdapter],
  exports: [TelegramLeadDeliveryAdapter],
})
export class TelegramLeadDeliveryModule {}
