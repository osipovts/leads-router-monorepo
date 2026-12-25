import { isDeliveryEnabled } from '@leads-router/common';
import type { ConfigType } from '@nestjs/config';
import { registerAs } from '@nestjs/config';

const DATABASE_DELIVERY_CONFIG = 'DATABASE_DELIVERY_CONFIG';

export const databaseDeliveryConfig = registerAs(DATABASE_DELIVERY_CONFIG, () => ({
  enabled: isDeliveryEnabled(process.env.DATABASE_LEAD_DELIVERY_ENABLED),
}));

export type DatabaseDeliveryConfig = ConfigType<typeof databaseDeliveryConfig>;
