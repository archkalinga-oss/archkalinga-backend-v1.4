import type { EmailMessage } from "./email-message.js";

export interface EmailAdapter {
  send(message: EmailMessage, eventId: string): Promise<void>;
}
