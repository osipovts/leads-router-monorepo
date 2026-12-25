import { isDeliveryEnabled } from '@leads-router/common';
import type { ConfigType } from '@nestjs/config';
import { registerAs } from '@nestjs/config';

const CONSOLE_DELIVERY_CONFIG = 'CONSOLE_DELIVERY_CONFIG';

export const consoleDeliveryConfig = registerAs(CONSOLE_DELIVERY_CONFIG, () => ({
  enabled: isDeliveryEnabled(process.env.CONSOLE_LEAD_DELIVERY_ENABLED),
}));

export type ConsoleDeliveryConfig = ConfigType<typeof consoleDeliveryConfig>;
