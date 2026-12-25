import { Inject, Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

import { type EmailClientConfig, emailClientConfig } from './email-client.config';

@Injectable()
export class EmailClient {
  private readonly logger = new Logger(EmailClient.name);
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(@Inject(emailClientConfig.KEY) config: EmailClientConfig) {
    this.transporter = createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTLS: config.requireTLS,
      auth: { user: config.user, pass: config.password },
      connectionTimeout: config.connectionTimeoutMs,
      greetingTimeout: config.greetingTimeoutMs,
      socketTimeout: config.socketTimeoutMs,
    });
    this.from = config.from;
  }

  async sendMail(to: string, subject: string, text: string): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.from, to, subject, text });
    } catch (error: unknown) {
      this.logger.error(error);
      throw error;
    }
  }
}
