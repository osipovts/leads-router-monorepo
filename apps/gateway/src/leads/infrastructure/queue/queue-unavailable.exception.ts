import { InfrastructureException, Module } from '@leads-router/common';

export class QueueUnavailableException extends InfrastructureException {
  public readonly module = Module.LEADS;

  override get message(): string {
    return `Queue service is temporarily unavailable`;
  }
}
