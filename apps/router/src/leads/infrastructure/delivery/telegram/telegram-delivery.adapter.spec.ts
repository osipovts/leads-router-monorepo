import { generateLeadId, LeadEntity } from '@leads-router/common';
import { Logger } from '@nestjs/common';
import { NetworkError, TelegramApiError } from 'node-telegram-bot-api';

import type { TelegramClient } from './telegram.client';
import { TelegramDeliveryAdapter } from './telegram-delivery.adapter';
import type { TelegramDeliveryConfig } from './telegram-delivery.config';
import { TelegramDeliveryException } from './telegram-delivery.exception';

const CONFIG = { enabled: true, chatId: '193166758' } satisfies TelegramDeliveryConfig;

describe('TelegramDeliveryAdapter', (): void => {
  let sendMessage: jest.MockedFunction<TelegramClient['sendMessage']>;

  beforeAll((): void => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation((): void => undefined);
  });

  afterAll((): void => {
    jest.restoreAllMocks();
  });

  beforeEach((): void => {
    sendMessage = jest.fn();
  });

  it('sends the lead text to the configured chat', async (): Promise<void> => {
    const lead = new LeadEntity(generateLeadId(), 'Иван', 'ivan@example.com', 'hello');
    sendMessage.mockResolvedValue(undefined);
    const adapter = new TelegramDeliveryAdapter(CONFIG, { sendMessage } as unknown as TelegramClient);

    await adapter.send(lead);

    expect(sendMessage).toHaveBeenCalledWith(CONFIG.chatId, lead.toString());
  });

  it('wraps a client failure into the delivery exception', async (): Promise<void> => {
    const lead = new LeadEntity(generateLeadId(), 'Иван', 'ivan@example.com', 'hello');
    const failure = new Error('telegram is down');
    sendMessage.mockRejectedValue(failure);
    const adapter = new TelegramDeliveryAdapter(CONFIG, { sendMessage } as unknown as TelegramClient);

    const sending: Promise<void> = adapter.send(lead);

    const caught: unknown = await sending.catch((error: unknown): unknown => error);
    expect(caught).toBeInstanceOf(TelegramDeliveryException);
    expect((caught as TelegramDeliveryException).cause).toBe(failure);
  });

  it.each([
    [400, false],
    [403, false],
    [429, true],
    [500, true],
  ])('classifies Telegram API %i as isRetryable=%s', (status, isRetryable): void => {
    expect(new TelegramDeliveryException(new TelegramApiError(status, 'delivery failed')).isRetryable).toBe(
      isRetryable,
    );
  });

  it('classifies an error wrapped around a Telegram API failure by its cause', (): void => {
    const wrapped = new Error('transport failure', { cause: new TelegramApiError(429, 'flood') });

    expect(new TelegramDeliveryException(wrapped).isRetryable).toBe(true);
  });

  it('keeps unknown and cyclic causes retryable', (): void => {
    const cyclic: { cause?: unknown } = {};
    cyclic.cause = cyclic;

    expect(new TelegramDeliveryException(new Error('unknown')).isRetryable).toBe(true);
    expect(new TelegramDeliveryException(cyclic).isRetryable).toBe(true);
  });

  describe('failure details', (): void => {
    it('keeps the Telegram error code and description', (): void => {
      const failure = new TelegramApiError(403, 'Forbidden: bot was blocked by the user');

      expect(new TelegramDeliveryException(failure).toJSON().details).toEqual({
        errorCode: 403,
        description: 'Forbidden: bot was blocked by the user',
      });
    });

    it('keeps the transport error code of a wrapped network failure', (): void => {
      const failure = new Error('send failed', { cause: new NetworkError('Network request failed: sendMessage') });

      expect(new TelegramDeliveryException(failure).toJSON().details).toEqual({ code: 'EFETCH' });
    });

    it('adds no details for an unknown failure', (): void => {
      expect(new TelegramDeliveryException(new Error('unknown')).toJSON()).not.toHaveProperty('details');
    });
  });
});
