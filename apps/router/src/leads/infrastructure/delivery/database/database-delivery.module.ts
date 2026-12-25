import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { DatabaseDeliveryAdapter } from './database-delivery.adapter';
import { databaseDeliveryConfig } from './database-delivery.config';
import { LeadRepository } from './lead.repository';

@Module({
  imports: [ConfigModule.forFeature(databaseDeliveryConfig)],
  providers: [LeadRepository, DatabaseDeliveryAdapter],
  exports: [DatabaseDeliveryAdapter],
})
export class DatabaseDeliveryModule {}
