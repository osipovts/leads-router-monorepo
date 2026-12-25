import type { Channel, LeadEntity } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import { UnsupportedLeadChannelException } from '../exceptions/unsupported-lead-channel.exception';
import { type DeliveryCheckpoint, LEAD_DELIVERY_ADAPTERS, LeadDeliveryPort } from '../ports/lead-delivery.port';

@Injectable()
export class SendLeadUseCase {
  private readonly logger = new Logger(SendLeadUseCase.name);

  constructor(
    @Inject(LEAD_DELIVERY_ADAPTERS)
    private readonly deliveryAdapters: ReadonlyMap<Channel, LeadDeliveryPort>,
  ) {}

  async execute(channel: Channel, lead: LeadEntity, checkpoint: DeliveryCheckpoint): Promise<void> {
    const adapter = this.deliveryAdapters.get(channel);

    if (adapter === undefined) {
      throw new UnsupportedLeadChannelException(channel);
    }

    if (!adapter.enabled) {
      this.logger.verbose(`Lead delivery adapter for channel '${channel}' is disabled, skipping lead`);
      return;
    }

    return adapter.send(lead, checkpoint);
  }
}
