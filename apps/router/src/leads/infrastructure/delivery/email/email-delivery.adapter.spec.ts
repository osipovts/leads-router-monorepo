import { generateLeadId, LeadEntity } from '@leads-router/common';
import { Logger } from '@nestjs/common';

import type { EmailClient } from './email.client';
import { EmailDeliveryAdapter } from './email-delivery.adapter';
import type { EmailDeliveryConfig } from './email-delivery.config';
import { EmailDeliveryException } from './email-delivery.exception';

const CONFIG = { enabled: true, to: 'inbox@example.com' } satisfies EmailDeliveryConfig;

describe('EmailDeliveryAdapter', (): void => {
  let sendMail: jest.MockedFunction<EmailClient['sendMail']>;

  beforeAll((): void => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation((): void => undefined);
  });

  afterAll((): void => {
    jest.restoreAllMocks();
  });

  beforeEach((): void => {
    sendMail = jest.fn();
  });

  it('sends the lead text with a subject to the configured mailbox', async (): Promise<void> => {
    const lead = new LeadEntity(generateLeadId(), 'Иван', 'ivan@example.com', 'hello');
    sendMail.mockResolvedValue(undefined);
    const adapter = new EmailDeliveryAdapter(CONFIG, { sendMail } as unknown as EmailClient);

    await adapter.send(lead);

    expect(sendMail).toHaveBeenCalledWith(CONFIG.to, `New lead from ${lead.name}`, lead.toString());
  });

  it('wraps a client failure into the delivery exception', async (): Promise<void> => {
    const lead = new LeadEntity(generateLeadId(), 'Иван', 'ivan@example.com', 'hello');
    const failure = new Error('smtp is down');
    sendMail.mockRejectedValue(failure);
    const adapter = new EmailDeliveryAdapter(CONFIG, { sendMail } as unknown as EmailClient);

    const sending: Promise<void> = adapter.send(lead);

    const caught: unknown = await sending.catch((error: unknown): unknown => error);
    expect(caught).toBeInstanceOf(EmailDeliveryException);
    expect((caught as EmailDeliveryException).cause).toBe(failure);
  });

  it.each([
    [450, true],
    [454, true],
    [499, true],
    [500, false],
    [535, false],
    [550, false],
  ])('classifies SMTP response code %i as isRetryable=%s', (responseCode, isRetryable): void => {
    const failure = Object.assign(new Error('smtp failed'), { responseCode });

    expect(new EmailDeliveryException(failure).isRetryable).toBe(isRetryable);
  });

  it('does not retry invalid SMTP credentials without a server status', (): void => {
    const failure = Object.assign(new Error('auth failed'), { code: 'EAUTH' });

    expect(new EmailDeliveryException(failure).isRetryable).toBe(false);
  });

  it('retries a lost SMTP connection', (): void => {
    const failure = Object.assign(new Error('connection lost'), { code: 'ECONNECTION' });

    expect(new EmailDeliveryException(failure).isRetryable).toBe(true);
  });

  it('keeps unknown errors retryable', (): void => {
    expect(new EmailDeliveryException(new Error('unknown')).isRetryable).toBe(true);
  });

  describe('failure details', (): void => {
    it('keeps the SMTP codes without the server response text', (): void => {
      const failure = Object.assign(new Error('Message failed'), {
        code: 'EENVELOPE',
        responseCode: 550,
        response: '550 5.1.1 <ivan@example.com>: Recipient address rejected',
      });

      const json = new EmailDeliveryException(failure).toJSON();

      expect(json.details).toEqual({ code: 'EENVELOPE', responseCode: 550 });
      expect(JSON.stringify(json)).not.toContain('ivan@example.com');
    });

    it('adds no details for an unknown failure', (): void => {
      expect(new EmailDeliveryException(new Error('unknown')).toJSON()).not.toHaveProperty('details');
    });
  });
});
