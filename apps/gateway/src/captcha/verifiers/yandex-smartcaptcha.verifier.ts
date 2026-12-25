import z from 'zod';

import type { CaptchaVerifier, CaptchaVerifyResult } from '../captcha-verifier.interface';
import { postFormJson } from './post-form-json';

const DEFAULT_VERIFY_URL = 'https://smartcaptcha.yandexcloud.net/validate';

const yandexVerifyResponseSchema = z.object({
  status: z.unknown().optional(),
});

export class YandexSmartCaptchaVerifier implements CaptchaVerifier {
  private readonly verifyUrl: string;

  constructor(
    private readonly secretKey: string,
    verifyUrl?: string,
  ) {
    this.verifyUrl = verifyUrl ?? DEFAULT_VERIFY_URL;
  }

  async verify(token: string, clientIp: string | undefined, signal: AbortSignal): Promise<CaptchaVerifyResult> {
    const params = new URLSearchParams({
      secret: this.secretKey,
      token,
    });

    if (clientIp !== undefined) {
      params.set('ip', clientIp);
    }

    const res = await postFormJson(this.verifyUrl, params, signal);
    if (!res.ok) {
      return res.result;
    }

    const parsed = yandexVerifyResponseSchema.safeParse(res.data);
    if (!parsed.success) {
      return { status: 'provider_error', reason: 'invalid_json' };
    }

    if (parsed.data.status === 'ok') {
      return { status: 'pass' };
    }

    return { status: 'reject', reason: 'verification_failed' };
  }
}
