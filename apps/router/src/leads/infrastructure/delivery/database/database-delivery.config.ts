import { isDeliveryEnabled } from '@leads-router/common';
import type { ConfigType } from '@nestjs/config';
import { registerAs } from '@nestjs/config';
import z from 'zod';

const databaseDeliveryConfigSchema = z.object({
  DATABASE_LEAD_DELIVERY_ENABLED: z.stringbool(),
});

const DATABASE_DELIVERY_CONFIG = 'DATABASE_DELIVERY_CONFIG';

export const databaseDeliveryConfig = registerAs(DATABASE_DELIVERY_CONFIG, () => {
  if (!isDeliveryEnabled(process.env.DATABASE_LEAD_DELIVERY_ENABLED)) {
    return { enabled: false };
  }

  const env = databaseDeliveryConfigSchema.parse(process.env);

  return {
    enabled: env.DATABASE_LEAD_DELIVERY_ENABLED,
  };
});

export type DatabaseDeliveryConfig = ConfigType<typeof databaseDeliveryConfig>;
