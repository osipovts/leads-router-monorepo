import type { Channel } from '@leads-router/common';
import { InfrastructureException, Module } from '@leads-router/common';

export class EnqueueFailedException extends InfrastructureException {
  public readonly module = Module.LEADS;
  public readonly details: Record<string, unknown>;

  constructor(
    leadId: string,
    private readonly failedChannels: readonly Channel[],
  ) {
    super();
    this.details = { leadId, failedChannels };
  }

  override get message(): string {
    return `Lead enqueue failed for channel(s): ${this.failedChannels.join(', ')}`;
  }
}
