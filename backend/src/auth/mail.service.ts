import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 465);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.logger.log(`SMTP Mailer configured (${host}:${port} as ${user})`);
    } else {
      this.logger.warn('SMTP credentials not configured; emails will run in preview mode.');
    }
  }

  async sendEmail(to: string, subject: string, html: string): Promise<{ delivered: boolean; error?: string }> {
    if (!this.transporter) {
      return { delivered: false, error: 'SMTP not configured' };
    }
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject,
        html,
      });
      this.logger.log(`Email sent to ${to}: ${subject}`);
      return { delivered: true };
    } catch (err: any) {
      this.logger.warn(`SMTP send failed for ${to}: ${err?.message}`);
      return { delivered: false, error: err?.message };
    }
  }
}
