import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { HttpClient } from './http.client';
import { httpClientConfig } from './http-client.config';
import { HttpDeliveryAdapter } from './http-delivery.adapter';
import { httpDeliveryConfig } from './http-delivery.config';

@Module({
  imports: [ConfigModule.forFeature(httpDeliveryConfig), ConfigModule.forFeature(httpClientConfig)],
  providers: [HttpClient, HttpDeliveryAdapter],
  exports: [HttpDeliveryAdapter],
})
export class HttpDeliveryModule {}
