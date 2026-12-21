import type { EmailStatus } from "@/features/leads/schema";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
}

export interface Mailer {
  send(message: EmailMessage): Promise<Exclude<EmailStatus, "pending">>;
}

export interface ResendConfig {
  apiKey: string;
  from: string;
}

export function loadResendConfig(): ResendConfig | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    return null;
  }
  return { apiKey, from };
}

export class ResendMailer implements Mailer {
  constructor(
    private readonly config: ResendConfig | null,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async send(message: EmailMessage): Promise<Exclude<EmailStatus, "pending">> {
    if (!this.config) {
      return "skipped";
    }

    try {
      const response = await this.fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": message.idempotencyKey,
        },
        body: JSON.stringify({
          from: this.config.from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        return "failed";
      }

      return "sent";
    } catch {
      // Do not automatically retry ambiguous timeouts.
      return "failed";
    }
  }
}

export function getConfiguredMailer(): Mailer {
  return new ResendMailer(loadResendConfig());
}
