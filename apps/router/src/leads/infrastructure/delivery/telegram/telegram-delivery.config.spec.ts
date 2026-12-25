import { ZodError } from 'zod';

import { telegramClientConfig } from './telegram-client.config';
import { telegramDeliveryConfig } from './telegram-delivery.config';

// Пока TELEGRAM_LEAD_DELIVERY_ENABLED выключен, фабрики конфигурации адаптера и клиента возвращают конфигурацию отключённого адаптера
// и не парсят схемы — CHAT_ID и токен могут отсутствовать в env
describe('telegram lead delivery config', () => {
  const ENV_KEYS = [
    'TELEGRAM_LEAD_DELIVERY_ENABLED',
    'TELEGRAM_LEAD_DELIVERY_CHAT_ID',
    'TELEGRAM_CLIENT_TOKEN',
  ] as const;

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

  describe('telegramDeliveryConfig', () => {
    it('returns a disabled stub when the flag is not set', () => {
      expect(telegramDeliveryConfig()).toEqual({ enabled: false, chatId: '' });
    });

    it('returns a disabled stub when the flag is false, ignoring an empty chat id', () => {
      process.env.TELEGRAM_LEAD_DELIVERY_ENABLED = 'false';
      process.env.TELEGRAM_LEAD_DELIVERY_CHAT_ID = '';

      expect(telegramDeliveryConfig()).toEqual({ enabled: false, chatId: '' });
    });

    it('parses the chat id when the adapter is enabled', () => {
      process.env.TELEGRAM_LEAD_DELIVERY_ENABLED = 'true';
      process.env.TELEGRAM_LEAD_DELIVERY_CHAT_ID = ' 193166758 ';

      expect(telegramDeliveryConfig()).toEqual({ enabled: true, chatId: '193166758' });
    });

    it('fails fast when the adapter is enabled but the chat id is missing', () => {
      process.env.TELEGRAM_LEAD_DELIVERY_ENABLED = 'true';

      expect(() => telegramDeliveryConfig()).toThrow(ZodError);
    });
  });

  describe('telegramClientConfig', () => {
    it('returns a token stub when the flag is not set', () => {
      expect(telegramClientConfig()).toEqual({ token: '' });
    });

    it('ignores the token entirely while the adapter is disabled', () => {
      process.env.TELEGRAM_LEAD_DELIVERY_ENABLED = 'false';
      process.env.TELEGRAM_CLIENT_TOKEN = 'garbage';

      expect(telegramClientConfig()).toEqual({ token: '' });
    });

    it('parses the token when the adapter is enabled', () => {
      process.env.TELEGRAM_LEAD_DELIVERY_ENABLED = 'true';
      process.env.TELEGRAM_CLIENT_TOKEN = '1234567890:token';

      expect(telegramClientConfig()).toEqual({ token: '1234567890:token' });
    });

    it('fails fast when the adapter is enabled but the token is missing', () => {
      process.env.TELEGRAM_LEAD_DELIVERY_ENABLED = 'true';

      expect(() => telegramClientConfig()).toThrow(ZodError);
    });
  });
});
