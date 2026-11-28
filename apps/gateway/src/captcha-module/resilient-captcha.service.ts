import { Inject, Injectable, Logger } from '@nestjs/common';

import { captchaConfig, type CaptchaConfigType } from './captcha.config';
import { CAPTCHA_VERIFIER, type CaptchaVerifier } from './captcha-verifier.interface';

export const CAPTCHA_FAILURE_THRESHOLD = 5;
export const CAPTCHA_CIRCUIT_COOLDOWN_MS = 30_000;

@Injectable()
export class ResilientCaptchaService {
  private readonly logger = new Logger(ResilientCaptchaService.name);
  private failures = 0;
  private openUntil = 0;

  constructor(
    @Inject(captchaConfig.KEY) private readonly config: CaptchaConfigType,
    @Inject(CAPTCHA_VERIFIER) private readonly verifier: CaptchaVerifier | null,
  ) {}

  async verify(token: string, clientIp: string | undefined): Promise<{ allowed: boolean }> {
    if (this.verifier === null) {
      return { allowed: true };
    }

    if (Date.now() < this.openUntil) {
      this.logger.warn(
        JSON.stringify({
          event: 'captcha_fail_open',
          provider: this.config.provider,
          reason: 'circuit_open',
        }),
      );
      return { allowed: true };
    }

    const startedAt = Date.now();
    const result = await this.verifier.verify(token, clientIp, AbortSignal.timeout(this.config.timeoutMs));
    const durationMs = Date.now() - startedAt;

    if (result.status === 'pass') {
      this.failures = 0;
      this.openUntil = 0;
      return { allowed: true };
    }

    if (result.status === 'reject') {
      if (result.reason !== 'http_400' && result.reason !== 'http_413') {
        this.failures = 0;
        this.openUntil = 0;
      }

      this.logger.warn(
        JSON.stringify({
          event: 'captcha_rejected',
          provider: this.config.provider,
          reason: result.reason,
          score: result.score,
          errorCodes: result.errorCodes,
          durationMs,
        }),
      );
      return { allowed: false };
    }

    this.failures += 1;
    if (this.failures >= CAPTCHA_FAILURE_THRESHOLD) {
      this.openUntil = Date.now() + CAPTCHA_CIRCUIT_COOLDOWN_MS;
      this.logger.warn(
        JSON.stringify({
          event: 'captcha_circuit_opened',
          provider: this.config.provider,
          failures: this.failures,
          cooldownMs: CAPTCHA_CIRCUIT_COOLDOWN_MS,
        }),
      );
    }

    const logPayload = JSON.stringify({
      event: 'captcha_fail_open',
      provider: this.config.provider,
      reason: result.reason,
      httpStatus: result.httpStatus,
      durationMs,
    });

    if (result.httpStatus === 401 || result.httpStatus === 403) {
      this.logger.error(logPayload);
    } else {
      this.logger.warn(logPayload);
    }

    return { allowed: true };
  }
}
