import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { EmailClient } from './email-client/email.client';
import { emailClientConfig } from './email-client/email-client.config';
import { EmailLeadDeliveryAdapter } from './email-lead-delivery.adapter';
import { emailLeadDeliveryConfig } from './email-lead-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(emailLeadDeliveryConfig), ConfigModule.forFeature(emailClientConfig)],
  providers: [EmailClient, EmailLeadDeliveryAdapter],
  exports: [EmailLeadDeliveryAdapter],
})
export class EmailLeadDeliveryModule {}
