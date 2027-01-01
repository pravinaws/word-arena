import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as nodemailer from 'nodemailer';

/**
 * Decrypts an AES-256-GCM encrypted secret packed as "ivHex:authTagHex:cipherHex".
 */
function decryptAes256Gcm(packed: string, keyHex: string): string | null {
  try {
    const parts = packed.split(':');
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, cipherHex] = parts;
    const key = Buffer.from(keyHex, 'hex');
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(cipherHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    return null;
  }
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 465);
    const user = process.env.SMTP_USER;

    let pass: string | null = null;
    if (process.env.SMTP_PASS_ENC && process.env.SMTP_ENC_KEY) {
      pass = decryptAes256Gcm(process.env.SMTP_PASS_ENC, process.env.SMTP_ENC_KEY);
      if (!pass) {
        this.logger.error('Failed to decrypt SMTP_PASS_ENC with SMTP_ENC_KEY');
      }
    } else if (process.env.SMTP_PASS) {
      pass = process.env.SMTP_PASS;
    }

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.logger.log(
        `SMTP Mailer configured (${host}:${port} as ${user}${process.env.SMTP_PASS_ENC ? ' • AES-256-GCM encrypted' : ''})`,
      );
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
