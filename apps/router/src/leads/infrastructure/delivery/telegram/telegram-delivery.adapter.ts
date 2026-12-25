import { Channel, type LeadEntity } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../../application/ports/lead-delivery.port';
import { TelegramClient } from './telegram.client';
import { type TelegramDeliveryConfig, telegramDeliveryConfig } from './telegram-delivery.config';
import { TelegramDeliveryException } from './telegram-delivery.exception';

@Injectable()
export class TelegramDeliveryAdapter implements LeadDeliveryPort {
  readonly channel = Channel.TELEGRAM;
  private readonly logger = new Logger(TelegramDeliveryAdapter.name);

  constructor(
    @Inject(telegramDeliveryConfig.KEY) private readonly config: TelegramDeliveryConfig,
    private readonly client: TelegramClient,
  ) {}

  get enabled(): boolean {
    return this.config.enabled;
  }

  async send(lead: LeadEntity): Promise<void> {
    try {
      await this.client.sendMessage(this.config.chatId, lead.toString());
    } catch (error: unknown) {
      throw new TelegramDeliveryException(error);
    }

    this.logger.log(`Lead ${lead.id} sent to telegram chat ${this.config.chatId}`);
  }
}
