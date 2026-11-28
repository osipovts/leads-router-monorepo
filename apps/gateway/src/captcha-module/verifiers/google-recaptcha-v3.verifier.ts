import z from 'zod';

import type { CaptchaVerifier, CaptchaVerifyResult } from '../captcha-verifier.interface';
import { postFormJson } from './post-form-json';

const DEFAULT_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

const googleVerifyResponseSchema = z.object({
  success: z.unknown().optional(),
  score: z.unknown().optional(),
  'error-codes': z.unknown().optional(),
});

export class GoogleRecaptchaV3Verifier implements CaptchaVerifier {
  private readonly verifyUrl: string;

  constructor(
    private readonly secretKey: string,
    private readonly minScore: number,
    verifyUrl?: string,
  ) {
    this.verifyUrl = verifyUrl ?? DEFAULT_VERIFY_URL;
  }

  async verify(token: string, clientIp: string | undefined, signal: AbortSignal): Promise<CaptchaVerifyResult> {
    const params = new URLSearchParams({
      secret: this.secretKey,
      response: token,
    });

    if (clientIp !== undefined) {
      params.set('remoteip', clientIp);
    }

    const res = await postFormJson(this.verifyUrl, params, signal);
    if (!res.ok) {
      return res.result;
    }

    const parsed = googleVerifyResponseSchema.safeParse(res.data);
    if (!parsed.success) {
      return { status: 'provider_error', reason: 'invalid_json' };
    }

    const data = parsed.data;
    const errorCodes = Array.isArray(data['error-codes'])
      ? data['error-codes'].filter((code): code is string => typeof code === 'string')
      : undefined;

    if (data.success !== true) {
      return { status: 'reject', reason: 'verification_failed', errorCodes };
    }

    if (typeof data.score !== 'number') {
      return { status: 'reject', reason: 'missing_score', errorCodes };
    }

    if (data.score < this.minScore) {
      return { status: 'reject', reason: 'low_score', score: data.score, errorCodes };
    }

    return { status: 'pass' };
  }
}
