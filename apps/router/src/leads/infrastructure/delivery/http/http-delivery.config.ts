import { isDeliveryEnabled } from '@leads-router/common';
import type { ConfigType } from '@nestjs/config';
import { registerAs } from '@nestjs/config';
import z from 'zod';

const httpDeliveryConfigSchema = z.object({
  HTTP_LEAD_DELIVERY_ENABLED: z.stringbool(),
  HTTP_LEAD_DELIVERY_ENDPOINTS: z
    .string()
    .transform((value) => value.split(',').map((item) => item.trim()))
    .pipe(z.array(z.url({ protocol: /^https?$/ })).min(1)),
});

const HTTP_DELIVERY_CONFIG = 'HTTP_DELIVERY_CONFIG';

export const httpDeliveryConfig = registerAs(HTTP_DELIVERY_CONFIG, () => {
  if (!isDeliveryEnabled(process.env.HTTP_LEAD_DELIVERY_ENABLED)) {
    return { enabled: false, endpoints: [] };
  }

  const env = httpDeliveryConfigSchema.parse(process.env);

  return {
    enabled: env.HTTP_LEAD_DELIVERY_ENABLED,
    endpoints: env.HTTP_LEAD_DELIVERY_ENDPOINTS,
  };
});

export type HttpDeliveryConfig = ConfigType<typeof httpDeliveryConfig>;
