import { Channel, type LeadEntity } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../../application/ports/lead-delivery.port';
import { EmailClient } from './email-client/email.client';
import { type EmailLeadDeliveryConfig, emailLeadDeliveryConfig } from './email-lead-delivery.config';
import { EmailLeadDeliveryException } from './email-lead-delivery.exception';

@Injectable()
export class EmailLeadDeliveryAdapter implements LeadDeliveryPort {
  readonly channel = Channel.EMAIL;
  private readonly logger = new Logger(EmailLeadDeliveryAdapter.name);

  constructor(
    @Inject(emailLeadDeliveryConfig.KEY) private readonly config: EmailLeadDeliveryConfig,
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
      throw new EmailLeadDeliveryException(error);
    }

    this.logger.log(`Lead ${lead.id} sent to ${this.config.to}`);
  }
}
