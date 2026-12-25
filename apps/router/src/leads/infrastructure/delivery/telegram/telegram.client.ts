import { Inject, Injectable, Logger } from '@nestjs/common';
import { Bot } from 'node-telegram-bot-api';

import { type TelegramClientConfig, telegramClientConfig } from './telegram-client.config';

@Injectable()
export class TelegramClient {
  private readonly logger = new Logger(TelegramClient.name);
  private _bot: Bot | undefined;

  constructor(@Inject(telegramClientConfig.KEY) private readonly config: TelegramClientConfig) {}

  // NestJS создаёт клиент и при отключённой доставке, когда токен может отсутствовать.
  // Bot проверяет токен в конструкторе, поэтому создаётся при первом вызове sendMessage.
  private get bot(): Bot {
    // Ретраи транспорта SDK отключены: единственный слой повторов — attempts задачи BullMQ.
    // Внутренние ретраи 429/5xx умножали бы дубли на каждый уровень ретраев
    this._bot ??= new Bot(this.config.token, { timeoutMs: 10_000, maxRetries: 0 });
    return this._bot;
  }

  async sendMessage(chatId: string, text: string): Promise<void> {
    try {
      await this.bot.api.sendMessage({ chat_id: chatId, text });
    } catch (error: unknown) {
      this.logger.error(error);
      throw error;
    }
  }
}
