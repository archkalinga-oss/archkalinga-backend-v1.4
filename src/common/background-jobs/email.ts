import { BackgroundJobFailure } from './background-job-failure.js';
import { Resend } from 'resend';
import { readEnvironment } from '../../configuration/environment.js';
import type { EmailMessage } from './interfaces/email-message.js';
import type { EmailAdapter } from './interfaces/email-adapter.js';

export type { EmailAdapter } from './interfaces/email-adapter.js';

export class TestEmailAdapter implements EmailAdapter {
  readonly sent = new Map<string, EmailMessage>();

  async send(message: EmailMessage, eventId: string): Promise<void> {
    this.sent.set(eventId, message);
  }
}

export class ResendEmailAdapter implements EmailAdapter {
  private readonly config = readEnvironment();

  private readonly client = new Resend(this.config.resendApiKey);

  async send(message: EmailMessage, eventId: string): Promise<void> {
    const result = await this.client.emails.send(
      { ...message, from: this.config.emailFrom },
      { idempotencyKey: eventId },
    );
    if (result.error) {
      const transient =
        result.error.statusCode === 429 ||
        (result.error.statusCode ?? 500) >= 500;
      throw new BackgroundJobFailure(
        transient ? 'EMAIL_PROVIDER_UNAVAILABLE' : 'EMAIL_PROVIDER_REJECTED',
        !transient,
      );
    }
  }
}

export function createEmailAdapter(): EmailAdapter {
  return readEnvironment().emailProvider === 'resend'
    ? new ResendEmailAdapter()
    : new TestEmailAdapter();
}
