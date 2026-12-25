import {
  BadRequestException,
  Controller,
  type ExecutionContext,
  ForbiddenException,
  Logger,
  Module,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';

import type { CaptchaConfig } from './captcha.config';
import { CaptchaGuard } from './captcha.guard';
import { CaptchaModule } from './captcha.module';
import { CAPTCHA_TOKEN_HEADER, type CaptchaVerifier } from './captcha-verifier.interface';
import {
  CAPTCHA_CIRCUIT_COOLDOWN_MS,
  CAPTCHA_FAILURE_THRESHOLD,
  ResilientCaptchaService,
} from './resilient-captcha.service';

function makeContext(headers: Record<string, string | undefined>, ip = '127.0.0.1'): ExecutionContext {
  const notImplemented = (): never => {
    throw new Error('Not implemented in test context');
  };

  return {
    getClass: notImplemented,
    getHandler: notImplemented,
    getArgs: notImplemented,
    getArgByIndex: notImplemented,
    switchToRpc: notImplemented,
    switchToWs: notImplemented,
    getType: notImplemented,
    switchToHttp: () => ({
      getRequest: jest.fn().mockReturnValue({ headers, ip }),
      getResponse: notImplemented,
      getNext: notImplemented,
    }),
  };
}

describe('ResilientCaptchaService & CaptchaGuard', () => {
  const googleConfig: CaptchaConfig = {
    provider: 'google',
    secretKey: 'super-secret',
    timeoutMs: 3000,
    googleMinScore: 0.5,
    verifyUrl: undefined,
  };

  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('ResilientCaptchaService', () => {
    it('allows immediately when verifier is null', async () => {
      const service = new ResilientCaptchaService({ provider: 'none', timeoutMs: 3000 }, null);
      await expect(service.verify('tok', '127.0.0.1')).resolves.toEqual({ allowed: true });
    });

    it('returns allowed=false and logs warn without secret/token on reject', async () => {
      const verifier: CaptchaVerifier = {
        verify: jest.fn().mockResolvedValue({
          status: 'reject',
          reason: 'low_score',
          score: 0.1,
          errorCodes: ['low'],
        }),
      };
      const service = new ResilientCaptchaService(googleConfig, verifier);

      await expect(service.verify('secret-user-token', '127.0.0.1')).resolves.toEqual({ allowed: false });
      expect(warnSpy).toHaveBeenCalledWith(expect.objectContaining({ event: 'captcha_rejected' }));
      const loggedJson = JSON.stringify(warnSpy.mock.calls);
      expect(loggedJson).not.toContain('secret-user-token');
      expect(loggedJson).not.toContain('super-secret');
    });

    it('fails open on provider_error and logs error on 401/403', async () => {
      const verifier: CaptchaVerifier = {
        verify: jest.fn().mockResolvedValue({ status: 'provider_error', reason: 'http_403', httpStatus: 403 }),
      };
      const service = new ResilientCaptchaService(googleConfig, verifier);

      await expect(service.verify('tok', '127.0.0.1')).resolves.toEqual({ allowed: true });
      expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({ event: 'captcha_fail_open' }));
    });

    it('opens circuit after threshold failures and resets after cooldown', async () => {
      let now = 1_000_000;
      jest.spyOn(Date, 'now').mockImplementation(() => now);

      const verifyMock = jest.fn().mockResolvedValue({ status: 'provider_error', reason: 'timeout' });
      const service = new ResilientCaptchaService(googleConfig, { verify: verifyMock });

      for (let i = 0; i < CAPTCHA_FAILURE_THRESHOLD; i += 1) {
        await expect(service.verify('tok', '127.0.0.1')).resolves.toEqual({ allowed: true });
      }
      expect(verifyMock).toHaveBeenCalledTimes(CAPTCHA_FAILURE_THRESHOLD);
      expect(warnSpy).toHaveBeenCalledWith(expect.objectContaining({ event: 'captcha_circuit_opened' }));

      // Circuit is open: verifier must not be called
      await expect(service.verify('tok', '127.0.0.1')).resolves.toEqual({ allowed: true });
      expect(verifyMock).toHaveBeenCalledTimes(CAPTCHA_FAILURE_THRESHOLD);
      expect(warnSpy).toHaveBeenCalledWith(expect.objectContaining({ reason: 'circuit_open' }));

      // After cooldown, verifier is called again and a pass resets failures
      now += CAPTCHA_CIRCUIT_COOLDOWN_MS + 1;
      verifyMock.mockResolvedValueOnce({ status: 'pass' });
      await expect(service.verify('tok', '127.0.0.1')).resolves.toEqual({ allowed: true });
      expect(verifyMock).toHaveBeenCalledTimes(CAPTCHA_FAILURE_THRESHOLD + 1);
    });
  });

  describe('CaptchaGuard', () => {
    it('bypasses verification when provider is none', async () => {
      const noneConfig: CaptchaConfig = { provider: 'none', timeoutMs: 3000 };
      const service = new ResilientCaptchaService(noneConfig, null);
      const guard = new CaptchaGuard(noneConfig, service);

      await expect(guard.canActivate(makeContext({}))).resolves.toBe(true);
    });

    it('throws 400 when header is missing or blank', async () => {
      const service = new ResilientCaptchaService(googleConfig, { verify: jest.fn() });
      const guard = new CaptchaGuard(googleConfig, service);

      await expect(guard.canActivate(makeContext({}))).rejects.toThrow(BadRequestException);
      await expect(guard.canActivate(makeContext({ [CAPTCHA_TOKEN_HEADER]: '   ' }))).rejects.toThrow(
        BadRequestException,
      );
      expect(warnSpy).toHaveBeenCalledWith(expect.objectContaining({ reason: 'missing_token' }));
    });

    it('throws 400 when token exceeds 4096 bytes or contains non-ASCII', async () => {
      const service = new ResilientCaptchaService(googleConfig, { verify: jest.fn() });
      const guard = new CaptchaGuard(googleConfig, service);

      await expect(guard.canActivate(makeContext({ [CAPTCHA_TOKEN_HEADER]: 'a'.repeat(4097) }))).rejects.toThrow(
        BadRequestException,
      );
      await expect(guard.canActivate(makeContext({ [CAPTCHA_TOKEN_HEADER]: 'токен' }))).rejects.toThrow(
        BadRequestException,
      );
      expect(warnSpy).toHaveBeenCalledWith(expect.objectContaining({ reason: 'invalid_token_format' }));
    });

    it('throws 403 when verifier rejects token', async () => {
      const service = new ResilientCaptchaService(googleConfig, {
        verify: jest.fn().mockResolvedValue({ status: 'reject', reason: 'low_score', score: 0.1 }),
      });
      const guard = new CaptchaGuard(googleConfig, service);

      await expect(guard.canActivate(makeContext({ [CAPTCHA_TOKEN_HEADER]: 'valid-token' }))).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns true when verifier passes token', async () => {
      const service = new ResilientCaptchaService(googleConfig, {
        verify: jest.fn().mockResolvedValue({ status: 'pass' }),
      });
      const guard = new CaptchaGuard(googleConfig, service);

      await expect(guard.canActivate(makeContext({ [CAPTCHA_TOKEN_HEADER]: 'valid-token' }))).resolves.toBe(true);
    });
  });

  describe('CaptchaModule DI', () => {
    @Controller('test-captcha')
    class TestCaptchaController {
      @Post()
      @UseGuards(CaptchaGuard)
      handle(): string {
        return 'ok';
      }
    }

    @Module({
      imports: [CaptchaModule],
      controllers: [TestCaptchaController],
    })
    class ConsumerModule {}

    it('exports all dependencies required by @UseGuards(CaptchaGuard) in consumer modules', async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [ConfigModule.forRoot(), ConsumerModule],
      }).compile();

      await moduleRef.init();
      expect(moduleRef.get(CaptchaGuard)).toBeInstanceOf(CaptchaGuard);
      await moduleRef.close();
    });
  });
});
