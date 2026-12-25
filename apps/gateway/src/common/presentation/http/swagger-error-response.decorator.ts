import { applyDecorators } from '@nestjs/common';
import { ApiExtraModels, type ApiResponseOptions, ApiTooManyRequestsResponse, getSchemaPath } from '@nestjs/swagger';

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

type ResponseDecoratorFactory = (options?: ApiResponseOptions) => MethodDecorator & ClassDecorator;

export function ApiErrorResponse(
  responseDecorator: ResponseDecoratorFactory,
  description: string,
  examples: Record<string, { summary: string; value: Record<string, unknown> }>,
): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(ErrorHttpResponseDto, ErrorDto),
    responseDecorator({
      description,
      content: {
        'application/json': {
          schema: errorResponseSchema,
          examples,
        },
      },
    }),
  );
}

export function ApiTooManyRequestsErrorResponse(): MethodDecorator {
  return ApiErrorResponse(ApiTooManyRequestsResponse, 'Превышен лимит запросов с этого IP', {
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
  });
}
