import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { DatabaseClient } from './database.client';
import { DatabaseDeliveryAdapter } from './database-delivery.adapter';
import { databaseDeliveryConfig } from './database-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(databaseDeliveryConfig)],
  providers: [DatabaseClient, DatabaseDeliveryAdapter],
  exports: [DatabaseDeliveryAdapter],
})
export class DatabaseDeliveryModule {}
