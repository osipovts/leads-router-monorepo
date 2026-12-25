import { Channel, type LeadEntity } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../../application/ports/lead-delivery.port';
import { TelegramClient } from './telegram-client/telegram.client';
import { type TelegramLeadDeliveryConfig, telegramLeadDeliveryConfig } from './telegram-lead-delivery.config';
import { TelegramLeadDeliveryException } from './telegram-lead-delivery.exception';

@Injectable()
export class TelegramLeadDeliveryAdapter implements LeadDeliveryPort {
  readonly channel = Channel.TELEGRAM;
  private readonly logger = new Logger(TelegramLeadDeliveryAdapter.name);

  constructor(
    @Inject(telegramLeadDeliveryConfig.KEY) private readonly config: TelegramLeadDeliveryConfig,
    private readonly client: TelegramClient,
  ) {}

  get enabled(): boolean {
    return this.config.enabled;
  }

  async send(lead: LeadEntity): Promise<void> {
    try {
      await this.client.sendMessage(this.config.chatId, lead.toString());
    } catch (error: unknown) {
      throw new TelegramLeadDeliveryException(error);
    }

    this.logger.log(`Lead ${lead.id} sent to telegram chat ${this.config.chatId}`);
  }
}
