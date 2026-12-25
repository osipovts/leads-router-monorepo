import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { type CaptchaConfig, captchaConfig } from './captcha.config';
import { CaptchaGuard } from './captcha.guard';
import { CAPTCHA_VERIFIER, type CaptchaVerifier } from './captcha-verifier.interface';
import { ResilientCaptchaService } from './resilient-captcha.service';
import { GoogleRecaptchaV3Verifier } from './verifiers/google-recaptcha-v3.verifier';
import { YandexSmartCaptchaVerifier } from './verifiers/yandex-smartcaptcha.verifier';

@Module({
  imports: [ConfigModule.forFeature(captchaConfig)],
  providers: [
    {
      provide: CAPTCHA_VERIFIER,
      inject: [captchaConfig.KEY],
      useFactory: (config: CaptchaConfig): CaptchaVerifier | null => {
        switch (config.provider) {
          case 'none':
            return null;
          case 'google':
            return new GoogleRecaptchaV3Verifier(config.secretKey, config.googleMinScore, config.verifyUrl);
          case 'yandex':
            return new YandexSmartCaptchaVerifier(config.secretKey, config.verifyUrl);
        }
      },
    },
    ResilientCaptchaService,
    CaptchaGuard,
  ],
  exports: [CaptchaGuard, ResilientCaptchaService, ConfigModule],
})
export class CaptchaModule {}
