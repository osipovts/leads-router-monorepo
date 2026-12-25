import type { LeadEntity } from '@leads-router/common';
import { Channel } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../../application/ports/lead-delivery.port';
import { type ConsoleDeliveryConfig, consoleDeliveryConfig } from './console-delivery.config';

@Injectable()
export class ConsoleDeliveryAdapter implements LeadDeliveryPort {
  readonly channel = Channel.CONSOLE;
  private readonly logger = new Logger(ConsoleDeliveryAdapter.name);

  constructor(@Inject(consoleDeliveryConfig.KEY) private readonly config: ConsoleDeliveryConfig) {}

  get enabled(): boolean {
    return this.config.enabled;
  }

  async send(lead: LeadEntity): Promise<void> {
    this.logger.log(`Incoming lead: ${lead.toString()}`);
    return Promise.resolve();
  }
}
