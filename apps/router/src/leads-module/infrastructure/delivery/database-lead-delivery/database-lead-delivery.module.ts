import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { DatabaseClient } from './database-client/database.client';
import { DatabaseLeadDeliveryAdapter } from './database-lead-delivery.adapter';
import { databaseLeadDeliveryConfig } from './database-lead-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(databaseLeadDeliveryConfig)],
  providers: [DatabaseClient, DatabaseLeadDeliveryAdapter],
  exports: [DatabaseLeadDeliveryAdapter],
})
export class DatabaseLeadDeliveryModule {}
