export const CAPTCHA_TOKEN_HEADER = 'x-captcha-token';

export const CAPTCHA_VERIFIER = Symbol('CAPTCHA_VERIFIER');

export type CaptchaVerifyResult =
  | { status: 'pass' }
  | { status: 'reject'; reason: string; score?: number; errorCodes?: string[] }
  | { status: 'provider_error'; reason: string; httpStatus?: number };

export interface CaptchaVerifier {
  verify(token: string, clientIp: string | undefined, signal: AbortSignal): Promise<CaptchaVerifyResult>;
}
