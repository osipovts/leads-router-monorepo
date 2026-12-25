import { ZodError } from 'zod';

import { databaseDeliveryConfig } from './database-delivery.config';

// Пока флаг адаптера не включён явно, фабрика конфигурации возвращает конфигурацию отключённого адаптера без проверки схемы
// (см. libs/common delivery-enabled.ts)
describe('databaseDeliveryConfig', () => {
  const ENV_KEYS = ['DATABASE_LEAD_DELIVERY_ENABLED'] as const;

  let savedEnv: Record<string, string | undefined>;

  beforeAll(() => {
    savedEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  });

  afterAll(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) {
        Reflect.deleteProperty(process.env, key);
      } else {
        process.env[key] = value;
      }
    }
  });

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      Reflect.deleteProperty(process.env, key);
    }
  });

  it('returns a disabled stub when the flag is not set', () => {
    expect(databaseDeliveryConfig()).toEqual({ enabled: false });
  });

  it('returns a disabled stub when the flag is false', () => {
    process.env.DATABASE_LEAD_DELIVERY_ENABLED = 'false';

    expect(databaseDeliveryConfig()).toEqual({ enabled: false });
  });

  it('parses the flag when the adapter is enabled', () => {
    process.env.DATABASE_LEAD_DELIVERY_ENABLED = 'true';

    expect(databaseDeliveryConfig()).toEqual({ enabled: true });
  });

  it('fails fast on a malformed flag', () => {
    process.env.DATABASE_LEAD_DELIVERY_ENABLED = 'maybe';

    expect(() => databaseDeliveryConfig()).toThrow(ZodError);
  });
});
