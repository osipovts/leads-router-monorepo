import type { Channel } from '@leads-router/common';
import type { Provider, Type } from '@nestjs/common';

import type { LeadDeliveryPort } from '../../application/ports/lead-delivery.port';
import { LEAD_DELIVERY_ADAPTERS } from '../../application/ports/lead-delivery.port';
import { ConsoleDeliveryAdapter } from './console/console-delivery.adapter';
import { ConsoleDeliveryModule } from './console/console-delivery.module';
import { DatabaseDeliveryAdapter } from './database/database-delivery.adapter';
import { DatabaseDeliveryModule } from './database/database-delivery.module';
import { EmailDeliveryAdapter } from './email/email-delivery.adapter';
import { EmailDeliveryModule } from './email/email-delivery.module';
import { HttpDeliveryAdapter } from './http/http-delivery.adapter';
import { HttpDeliveryModule } from './http/http-delivery.module';
import { TelegramDeliveryAdapter } from './telegram/telegram-delivery.adapter';
import { TelegramDeliveryModule } from './telegram/telegram-delivery.module';

interface DeliveryAdapter {
  readonly module: Type<unknown>;
  readonly adapter: Type<LeadDeliveryPort>;
}

// Модули и провайдеры адаптеров собираются из одного списка.
const DELIVERY_ADAPTERS: readonly DeliveryAdapter[] = [
  { module: ConsoleDeliveryModule, adapter: ConsoleDeliveryAdapter },
  { module: DatabaseDeliveryModule, adapter: DatabaseDeliveryAdapter },
  { module: TelegramDeliveryModule, adapter: TelegramDeliveryAdapter },
  { module: HttpDeliveryModule, adapter: HttpDeliveryAdapter },
  { module: EmailDeliveryModule, adapter: EmailDeliveryAdapter },
];

export const DELIVERY_ADAPTER_MODULES: ReadonlyArray<Type<unknown>> = DELIVERY_ADAPTERS.map(({ module }) => module);

export const LEAD_DELIVERY_ADAPTERS_PROVIDER: Provider = {
  provide: LEAD_DELIVERY_ADAPTERS,
  inject: DELIVERY_ADAPTERS.map(({ adapter }) => adapter),
  useFactory: (...adapters: LeadDeliveryPort[]): ReadonlyMap<Channel, LeadDeliveryPort> =>
    new Map(adapters.map((adapter) => [adapter.channel, adapter] as const)),
};
