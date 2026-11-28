import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Request } from 'express';

import { captchaConfig, type CaptchaConfigType } from './captcha.config';
import { CAPTCHA_TOKEN_HEADER } from './captcha-verifier.interface';
import { ResilientCaptchaService } from './resilient-captcha.service';

const MAX_TOKEN_BYTES = 4096;
const PRINTABLE_ASCII_REGEX = /^[\x20-\x7E]+$/;

@Injectable()
export class CaptchaGuard implements CanActivate {
  private readonly logger = new Logger(CaptchaGuard.name);

  constructor(
    @Inject(captchaConfig.KEY) private readonly config: CaptchaConfigType,
    private readonly resilientCaptchaService: ResilientCaptchaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.config.provider === 'none') {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const rawHeader = request.headers[CAPTCHA_TOKEN_HEADER];
    const headerValue = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const token = typeof headerValue === 'string' ? headerValue.trim() : '';

    if (token.length === 0) {
      this.logger.warn(
        JSON.stringify({
          event: 'captcha_rejected',
          provider: this.config.provider,
          reason: 'missing_token',
        }),
      );
      throw new BadRequestException('Captcha token is required');
    }

    if (Buffer.byteLength(token, 'utf8') > MAX_TOKEN_BYTES || !PRINTABLE_ASCII_REGEX.test(token)) {
      this.logger.warn(
        JSON.stringify({
          event: 'captcha_rejected',
          provider: this.config.provider,
          reason: 'invalid_token_format',
        }),
      );
      throw new BadRequestException('Invalid captcha token format');
    }

    const { allowed } = await this.resilientCaptchaService.verify(token, request.ip);
    if (!allowed) {
      throw new ForbiddenException('Captcha verification failed');
    }

    return true;
  }
}
