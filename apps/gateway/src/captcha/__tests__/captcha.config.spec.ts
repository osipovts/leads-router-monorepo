import { captchaConfig } from '../captcha.config';

describe('captchaConfig', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.CAPTCHA_PROVIDER;
    delete process.env.CAPTCHA_SECRET_KEY;
    delete process.env.CAPTCHA_TIMEOUT_MS;
    delete process.env.CAPTCHA_GOOGLE_MIN_SCORE;
    delete process.env.CAPTCHA_VERIFY_URL;
    delete process.env.NODE_ENV;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('defaults to provider=none and timeoutMs=3000 when env is unset', () => {
    expect(captchaConfig()).toEqual({
      provider: 'none',
      timeoutMs: 3000,
    });
  });

  it('treats empty CAPTCHA_PROVIDER as none', () => {
    process.env.CAPTCHA_PROVIDER = '';
    expect(captchaConfig()).toEqual({
      provider: 'none',
      timeoutMs: 3000,
    });
  });

  it('rejects an unknown CAPTCHA_PROVIDER', () => {
    process.env.CAPTCHA_PROVIDER = 'hcaptcha';
    expect(() => captchaConfig()).toThrow();
  });

  it('requires CAPTCHA_SECRET_KEY for google', () => {
    process.env.CAPTCHA_PROVIDER = 'google';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_SECRET_KEY = '   ';
    expect(() => captchaConfig()).toThrow();
  });

  it('parses valid google configuration with defaults', () => {
    process.env.CAPTCHA_PROVIDER = 'google';
    process.env.CAPTCHA_SECRET_KEY = 'google-secret';

    expect(captchaConfig()).toEqual({
      provider: 'google',
      secretKey: 'google-secret',
      timeoutMs: 3000,
      googleMinScore: 0.5,
      verifyUrl: undefined,
    });
  });

  it('validates googleMinScore bounds (0..1)', () => {
    process.env.CAPTCHA_PROVIDER = 'google';
    process.env.CAPTCHA_SECRET_KEY = 'google-secret';

    process.env.CAPTCHA_GOOGLE_MIN_SCORE = '-0.1';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_GOOGLE_MIN_SCORE = '1.1';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_GOOGLE_MIN_SCORE = '0.7';
    expect(captchaConfig()).toMatchObject({ googleMinScore: 0.7 });

    process.env.CAPTCHA_GOOGLE_MIN_SCORE = '';
    process.env.CAPTCHA_TIMEOUT_MS = '';
    expect(captchaConfig()).toMatchObject({ googleMinScore: 0.5, timeoutMs: 3000 });
  });

  it('requires CAPTCHA_SECRET_KEY for yandex', () => {
    process.env.CAPTCHA_PROVIDER = 'yandex';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_SECRET_KEY = 'yandex-secret';
    expect(captchaConfig()).toEqual({
      provider: 'yandex',
      secretKey: 'yandex-secret',
      timeoutMs: 3000,
      verifyUrl: undefined,
    });
  });

  it('validates CAPTCHA_TIMEOUT_MS bounds (500..15000)', () => {
    process.env.CAPTCHA_TIMEOUT_MS = '499';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_TIMEOUT_MS = '15001';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_TIMEOUT_MS = '5000';
    expect(captchaConfig()).toMatchObject({ timeoutMs: 5000 });
  });

  it('validates CAPTCHA_VERIFY_URL and requires https in production', () => {
    process.env.CAPTCHA_PROVIDER = 'yandex';
    process.env.CAPTCHA_SECRET_KEY = 'yandex-secret';

    process.env.CAPTCHA_VERIFY_URL = 'not-a-url';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_VERIFY_URL = 'http://127.0.0.1:9999/validate';
    expect(captchaConfig()).toMatchObject({ verifyUrl: 'http://127.0.0.1:9999/validate' });

    process.env.NODE_ENV = 'production';
    expect(() => captchaConfig()).toThrow();

    process.env.CAPTCHA_VERIFY_URL = 'https://smartcaptcha.example.com/validate';
    expect(captchaConfig()).toMatchObject({ verifyUrl: 'https://smartcaptcha.example.com/validate' });
  });
});
