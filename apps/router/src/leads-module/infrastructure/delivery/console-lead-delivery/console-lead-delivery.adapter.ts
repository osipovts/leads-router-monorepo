import type { LeadEntity } from '@leads-router/common';
import { Channel } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../../application/ports/lead-delivery.port';
import { type ConsoleLeadDeliveryConfig, consoleLeadDeliveryConfig } from './console-lead-delivery.config';

@Injectable()
export class ConsoleLeadDeliveryAdapter implements LeadDeliveryPort {
  readonly channel = Channel.CONSOLE;
  private readonly logger = new Logger(ConsoleLeadDeliveryAdapter.name);

  constructor(@Inject(consoleLeadDeliveryConfig.KEY) private readonly config: ConsoleLeadDeliveryConfig) {}

  get enabled(): boolean {
    return this.config.enabled;
  }

  async send(lead: LeadEntity): Promise<void> {
    this.logger.log(`Incoming lead: ${lead.toString()}`);
    return Promise.resolve();
  }
}
