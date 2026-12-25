import { InfrastructureException, Module } from '@leads-router/common';

export class RateLimiterUnavailableException extends InfrastructureException {
  public readonly module = Module.COMMON;
  public readonly cause: unknown;

  constructor(cause: unknown) {
    super();
    this.cause = cause;
  }

  override get message(): string {
    return 'Rate limiter is temporarily unavailable';
  }
}
