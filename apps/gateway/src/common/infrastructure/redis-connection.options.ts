import type { BullmqConfig } from '@leads-router/common';

// При потере Redis запросы сразу отклоняются вместо ожидания переподключения
export function redisConnectionOptions(config: BullmqConfig) {
  return {
    ...config.connection,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 5_000,
    commandTimeout: 5_000,
  };
}
