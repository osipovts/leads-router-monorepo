import type { Channel } from '@leads-router/common';
import { ApplicationException, Module } from '@leads-router/common';

export class UnsupportedLeadChannelException extends ApplicationException {
  public readonly module = Module.LEADS;

  constructor(private readonly channel: Channel) {
    super();
  }

  override get message(): string {
    return `Lead delivery adapter for channel '${this.channel}' is not registered`;
  }
}
