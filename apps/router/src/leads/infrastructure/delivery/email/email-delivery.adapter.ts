import { Channel, type LeadEntity } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../../application/ports/lead-delivery.port';
import { EmailClient } from './email.client';
import { type EmailDeliveryConfig, emailDeliveryConfig } from './email-delivery.config';
import { EmailDeliveryException } from './email-delivery.exception';

@Injectable()
export class EmailDeliveryAdapter implements LeadDeliveryPort {
  readonly channel = Channel.EMAIL;
  private readonly logger = new Logger(EmailDeliveryAdapter.name);

  constructor(
    @Inject(emailDeliveryConfig.KEY) private readonly config: EmailDeliveryConfig,
    private readonly client: EmailClient,
  ) {}

  get enabled(): boolean {
    return this.config.enabled;
  }

  async send(lead: LeadEntity): Promise<void> {
    const subject = `New lead from ${lead.name}`;

    try {
      await this.client.sendMail(this.config.to, subject, lead.toString());
    } catch (error: unknown) {
      throw new EmailDeliveryException(error);
    }

    this.logger.log(`Lead ${lead.id} sent to ${this.config.to}`);
  }
}
