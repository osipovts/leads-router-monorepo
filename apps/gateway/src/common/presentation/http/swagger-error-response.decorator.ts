import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  getSchemaPath,
} from '@nestjs/swagger';

import { ErrorDto, ErrorHttpResponseDto } from './http-response.dto';

const errorResponseSchema = {
  allOf: [
    { $ref: getSchemaPath(ErrorHttpResponseDto) },
    {
      properties: {
        error: { $ref: getSchemaPath(ErrorDto) },
      },
    },
  ],
};

export function ApiValidationErrorResponse(): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(ErrorHttpResponseDto, ErrorDto),
    ApiBadRequestResponse({
      description: 'Тело запроса не прошло валидацию',
      content: {
        'application/json': {
          schema: errorResponseSchema,
          examples: {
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
          },
        },
      },
    }),
  );
}

export function ApiTooManyRequestsErrorResponse(): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(ErrorHttpResponseDto, ErrorDto),
    ApiTooManyRequestsResponse({
      description: 'Превышен лимит запросов с этого IP',
      content: {
        'application/json': {
          schema: errorResponseSchema,
          examples: {
            tooManyRequests: {
              summary: 'Слишком много запросов за окно TTL',
              value: {
                success: false,
                error: {
                  layer: 'PRESENTATION',
                  module: 'COMMON',
                  error: 'ThrottlerException',
                  message: 'ThrottlerException: Too Many Requests',
                },
              },
            },
          },
        },
      },
    }),
  );
}

export function ApiCaptchaFailedErrorResponse(): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(ErrorHttpResponseDto, ErrorDto),
    ApiForbiddenResponse({
      description: 'Проверка капчи не пройдена',
      content: {
        'application/json': {
          schema: errorResponseSchema,
          examples: {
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
          },
        },
      },
    }),
  );
}

export function ApiEnqueueFailedErrorResponse(): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(ErrorHttpResponseDto, ErrorDto),
    ApiServiceUnavailableResponse({
      description: 'Постановка лида в очередь не удалась для одного или нескольких каналов',
      content: {
        'application/json': {
          schema: errorResponseSchema,
          examples: {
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
        },
      },
    }),
  );
}
