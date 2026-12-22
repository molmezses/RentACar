import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { ReservationEmail, ReservationEmailSender } from './reservation-outbox.types.js';

@Injectable()
export class ReservationSmtpEmailSender implements ReservationEmailSender {
  private readonly transporter: ReturnType<typeof nodemailer.createTransport>;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.getOrThrow<string>('SMTP_HOST');
    const port = Number(config.getOrThrow<string>('SMTP_PORT'));
    this.from = config.getOrThrow<string>('SMTP_FROM');
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid SMTP_PORT.');
    const local = config.get<string>('SMTP_LOCAL_TEST_MODE') === 'true';
    if (local) {
      if (process.env.NODE_ENV === 'production' ||
        !['localhost', '127.0.0.1', '::1'].includes(host) || port !== 1025) {
        throw new Error('Local SMTP mode requires Mailpit on localhost:1025.');
      }
      this.transporter = nodemailer.createTransport({ host, port, secure: false,
        ignoreTLS: true, connectionTimeout: 10_000, socketTimeout: 20_000 });
    } else {
      const user = config.getOrThrow<string>('SMTP_USER');
      const pass = config.getOrThrow<string>('SMTP_PASSWORD');
      this.transporter = nodemailer.createTransport({ host, port, secure: port === 465,
        requireTLS: port !== 465, auth: { user, pass }, connectionTimeout: 10_000,
        greetingTimeout: 10_000, socketTimeout: 20_000 });
    }
  }

  async send(message: ReservationEmail): Promise<void> {
    const result = await this.transporter.sendMail({ from: this.from, to: message.recipientEmail,
      subject: message.subject, text: message.text });
    if (result.rejected.length > 0 || !result.accepted.includes(message.recipientEmail)) {
      throw new Error('SMTP_RECIPIENT_REJECTED');
    }
  }
}
