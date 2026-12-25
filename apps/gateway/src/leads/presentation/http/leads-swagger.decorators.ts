import { ApiBadRequestResponse, ApiForbiddenResponse, ApiServiceUnavailableResponse } from '@nestjs/swagger';

import { ApiErrorResponse } from '../../../common/presentation/http/swagger-error-response.decorator';

export function ApiLeadValidationErrorResponse(): MethodDecorator {
  return ApiErrorResponse(ApiBadRequestResponse, 'Тело запроса не прошло валидацию', {
    validationError: {
      summary: 'Поле name слишком короткое',
      value: {
        success: false,
        error: {
          layer: 'PRESENTATION',
          module: 'COMMON',
          error: 'BadRequestException',
          message: 'name must be longer than or equal to 1 characters',
        },
      },
    },
    missingCaptchaToken: {
      summary: 'Отсутствует или некорректен заголовок X-Captcha-Token',
      value: {
        success: false,
        error: {
          layer: 'PRESENTATION',
          module: 'COMMON',
          error: 'BadRequestException',
          message: 'Captcha token is required',
        },
      },
    },
  });
}

export function ApiCaptchaFailedErrorResponse(): MethodDecorator {
  return ApiErrorResponse(ApiForbiddenResponse, 'Проверка капчи не пройдена', {
    captchaFailed: {
      summary: 'Токен капчи отклонён провайдером',
      value: {
        success: false,
        error: {
          layer: 'PRESENTATION',
          module: 'COMMON',
          error: 'ForbiddenException',
          message: 'Captcha verification failed',
        },
      },
    },
  });
}

export function ApiEnqueueFailedErrorResponse(): MethodDecorator {
  return ApiErrorResponse(
    ApiServiceUnavailableResponse,
    'Постановка лида в очередь не удалась для одного или нескольких каналов',
    {
      enqueueFailed: {
        summary: 'Постановка в очередь не удалась (например, при недоступности Redis)',
        value: {
          success: false,
          error: {
            layer: 'INFRASTRUCTURE',
            module: 'LEADS',
            error: 'EnqueueFailedException',
            message: 'Lead enqueue failed for channel(s): console, database, telegram, http, email',
            details: {
              leadId: '0f14d0ab-9605-4a62-a9e4-5ed26688389b',
              failedChannels: ['console', 'database', 'telegram', 'http', 'email'],
            },
          },
        },
      },
    },
  );
}
