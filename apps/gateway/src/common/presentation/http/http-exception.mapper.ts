import type { SerializedException } from '@leads-router/common';
import { ApplicationException, DomainException, InfrastructureException, Layer, Module } from '@leads-router/common';
import { HttpException, HttpStatus } from '@nestjs/common';

export interface HttpExceptionMapping {
  status: HttpStatus;
  error: SerializedException;
}

export function mapHttpException(exception: unknown): HttpExceptionMapping {
  if (exception instanceof DomainException) {
    return {
      status: HttpStatus.UNPROCESSABLE_ENTITY,
      error: exception.toJSON(),
    };
  }

  if (exception instanceof ApplicationException) {
    return { status: HttpStatus.BAD_REQUEST, error: exception.toJSON() };
  }

  if (exception instanceof InfrastructureException) {
    return {
      status: HttpStatus.SERVICE_UNAVAILABLE,
      error: exception.toJSON(),
    };
  }

  if (exception instanceof HttpException) {
    return {
      status: exception.getStatus(),
      error: {
        layer: Layer.PRESENTATION,
        module: Module.COMMON,
        error: exception.constructor.name,
        message: httpExceptionMessage(exception),
      },
    };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    error: internalServerError(),
  };
}

function httpExceptionMessage(exception: HttpException): string {
  const response: unknown = exception.getResponse();

  if (typeof response === 'string') {
    return response;
  }

  if (typeof response === 'object' && response !== null && 'message' in response) {
    const message: unknown = response.message;
    return Array.isArray(message) ? message.join('; ') : String(message);
  }

  return exception.message;
}

function internalServerError(): SerializedException {
  return {
    layer: Layer.UNKNOWN,
    module: Module.UNKNOWN,
    error: 'InternalServerError',
    message: 'Internal Server Error',
  };
}
