import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { EmailClient } from './email.client';
import { emailClientConfig } from './email-client.config';
import { EmailDeliveryAdapter } from './email-delivery.adapter';
import { emailDeliveryConfig } from './email-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(emailDeliveryConfig), ConfigModule.forFeature(emailClientConfig)],
  providers: [EmailClient, EmailDeliveryAdapter],
  exports: [EmailDeliveryAdapter],
})
export class EmailDeliveryModule {}
