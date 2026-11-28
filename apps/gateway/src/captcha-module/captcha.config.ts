import type { ConfigType } from '@nestjs/config';
import { registerAs } from '@nestjs/config';
import z from 'zod';

const CAPTCHA_CONFIG = 'CAPTCHA_CONFIG';

const timeoutSchema = z.coerce.number().int().min(500).max(15_000).default(3_000);

const verifyUrlSchema = z
  .url()
  .refine(
    (url) => process.env.NODE_ENV !== 'production' || url.startsWith('https://'),
    'CAPTCHA_VERIFY_URL must use https: in production',
  )
  .optional();

const noneSchema = z.object({
  CAPTCHA_PROVIDER: z.literal('none'),
  CAPTCHA_TIMEOUT_MS: timeoutSchema,
});

const googleSchema = z.object({
  CAPTCHA_PROVIDER: z.literal('google'),
  CAPTCHA_SECRET_KEY: z.string().trim().min(1),
  CAPTCHA_TIMEOUT_MS: timeoutSchema,
  CAPTCHA_GOOGLE_MIN_SCORE: z.coerce.number().min(0).max(1).default(0.5),
  CAPTCHA_VERIFY_URL: verifyUrlSchema,
});

const yandexSchema = z.object({
  CAPTCHA_PROVIDER: z.literal('yandex'),
  CAPTCHA_SECRET_KEY: z.string().trim().min(1),
  CAPTCHA_TIMEOUT_MS: timeoutSchema,
  CAPTCHA_VERIFY_URL: verifyUrlSchema,
});

const captchaConfigSchema = z.discriminatedUnion('CAPTCHA_PROVIDER', [noneSchema, googleSchema, yandexSchema]);

const nonEmpty = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed !== undefined && trimmed.length > 0 ? trimmed : undefined;
};

export const captchaConfig = registerAs(CAPTCHA_CONFIG, () => {
  const env = captchaConfigSchema.parse({
    ...process.env,
    CAPTCHA_PROVIDER: nonEmpty(process.env.CAPTCHA_PROVIDER) ?? 'none',
    CAPTCHA_VERIFY_URL: nonEmpty(process.env.CAPTCHA_VERIFY_URL),
    CAPTCHA_TIMEOUT_MS: nonEmpty(process.env.CAPTCHA_TIMEOUT_MS),
    CAPTCHA_GOOGLE_MIN_SCORE: nonEmpty(process.env.CAPTCHA_GOOGLE_MIN_SCORE),
  });

  switch (env.CAPTCHA_PROVIDER) {
    case 'none':
      return {
        provider: 'none' as const,
        timeoutMs: env.CAPTCHA_TIMEOUT_MS,
      };
    case 'google':
      return {
        provider: 'google' as const,
        secretKey: env.CAPTCHA_SECRET_KEY,
        timeoutMs: env.CAPTCHA_TIMEOUT_MS,
        googleMinScore: env.CAPTCHA_GOOGLE_MIN_SCORE,
        verifyUrl: env.CAPTCHA_VERIFY_URL,
      };
    case 'yandex':
      return {
        provider: 'yandex' as const,
        secretKey: env.CAPTCHA_SECRET_KEY,
        timeoutMs: env.CAPTCHA_TIMEOUT_MS,
        verifyUrl: env.CAPTCHA_VERIFY_URL,
      };
  }
});

export type CaptchaConfigType = ConfigType<typeof captchaConfig>;
