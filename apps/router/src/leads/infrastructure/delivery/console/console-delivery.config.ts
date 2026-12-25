import { isDeliveryEnabled } from '@leads-router/common';
import type { ConfigType } from '@nestjs/config';
import { registerAs } from '@nestjs/config';
import z from 'zod';

const consoleDeliveryConfigSchema = z.object({
  CONSOLE_LEAD_DELIVERY_ENABLED: z.stringbool(),
});

const CONSOLE_DELIVERY_CONFIG = 'CONSOLE_DELIVERY_CONFIG';

export const consoleDeliveryConfig = registerAs(CONSOLE_DELIVERY_CONFIG, () => {
  if (!isDeliveryEnabled(process.env.CONSOLE_LEAD_DELIVERY_ENABLED)) {
    return { enabled: false };
  }

  const env = consoleDeliveryConfigSchema.parse(process.env);

  return {
    enabled: env.CONSOLE_LEAD_DELIVERY_ENABLED,
  };
});

export type ConsoleDeliveryConfig = ConfigType<typeof consoleDeliveryConfig>;
