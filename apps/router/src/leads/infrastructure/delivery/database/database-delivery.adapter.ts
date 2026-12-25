import { Channel, type LeadEntity } from '@leads-router/common';
import { Inject, Injectable, Logger } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../../application/ports/lead-delivery.port';
import { type DatabaseDeliveryConfig, databaseDeliveryConfig } from './database-delivery.config';
import { DatabaseDeliveryException } from './database-delivery.exception';
import { LeadRepository } from './lead.repository';

@Injectable()
export class DatabaseDeliveryAdapter implements LeadDeliveryPort {
  readonly channel = Channel.DATABASE;
  private readonly logger = new Logger(DatabaseDeliveryAdapter.name);

  constructor(
    @Inject(databaseDeliveryConfig.KEY) private readonly config: DatabaseDeliveryConfig,
    private readonly repository: LeadRepository,
  ) {}

  get enabled(): boolean {
    return this.config.enabled;
  }

  async send(lead: LeadEntity): Promise<void> {
    this.logger.log(`Saving lead ${lead.id} to postgres`);

    try {
      await this.repository.saveLead(lead);
    } catch (error: unknown) {
      throw new DatabaseDeliveryException(error);
    }
  }
}
