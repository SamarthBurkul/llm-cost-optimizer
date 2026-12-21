import crypto from "node:crypto";
import type { EmailStatus, LeadIntent, LeadRole, LeadSpendBand } from "./schema";

export interface StoredLead {
  id: string;
  submissionId: string;
  reportId: string;
  email: string;
  company: string | null;
  role: LeadRole | null;
  spendBand: LeadSpendBand | null;
  intent: LeadIntent;
  monthlySavings: number;
  emailStatus: EmailStatus;
  createdAt: string;
}

export interface InsertLeadInput {
  submissionId: string;
  reportId: string;
  email: string;
  company?: string;
  role?: LeadRole;
  spendBand?: LeadSpendBand;
  intent: LeadIntent;
  monthlySavings: number;
  emailStatus: EmailStatus;
}

export type InsertLeadResult =
  | { inserted: true; lead: StoredLead }
  | { inserted: false; reason: "duplicate_submission" | "duplicate_report_email_intent" };

export interface LeadRepository {
  findBySubmissionId(submissionId: string): Promise<StoredLead | null>;
  findByReportEmailIntent(
    reportId: string,
    normalizedEmail: string,
    intent: LeadIntent,
  ): Promise<StoredLead | null>;
  insert(input: InsertLeadInput): Promise<InsertLeadResult>;
  updateEmailStatus(id: string, status: EmailStatus): Promise<void>;
}

export class InMemoryLeadRepository implements LeadRepository {
  private readonly rows = new Map<string, StoredLead>();

  async findBySubmissionId(submissionId: string): Promise<StoredLead | null> {
    for (const row of this.rows.values()) {
      if (row.submissionId === submissionId) {
        return structuredClone(row);
      }
    }
    return null;
  }

  async findByReportEmailIntent(
    reportId: string,
    normalizedEmail: string,
    intent: LeadIntent,
  ): Promise<StoredLead | null> {
    const emailLower = normalizedEmail.toLowerCase();
    for (const row of this.rows.values()) {
      if (
        row.reportId === reportId &&
        row.email.toLowerCase() === emailLower &&
        row.intent === intent
      ) {
        return structuredClone(row);
      }
    }
    return null;
  }

  async insert(input: InsertLeadInput): Promise<InsertLeadResult> {
    const existingSub = await this.findBySubmissionId(input.submissionId);
    if (existingSub) {
      return { inserted: false, reason: "duplicate_submission" };
    }

    const existingComposite = await this.findByReportEmailIntent(
      input.reportId,
      input.email,
      input.intent,
    );
    if (existingComposite) {
      return { inserted: false, reason: "duplicate_report_email_intent" };
    }

    const lead: StoredLead = {
      id: crypto.randomUUID(),
      submissionId: input.submissionId,
      reportId: input.reportId,
      email: input.email.toLowerCase(),
      company: input.company ?? null,
      role: input.role ?? null,
      spendBand: input.spendBand ?? null,
      intent: input.intent,
      monthlySavings: input.monthlySavings,
      emailStatus: input.emailStatus,
      createdAt: new Date().toISOString(),
    };
    this.rows.set(lead.id, lead);
    return { inserted: true, lead: structuredClone(lead) };
  }

  async updateEmailStatus(id: string, status: EmailStatus): Promise<void> {
    const existing = this.rows.get(id);
    if (!existing) return;
    existing.emailStatus = status;
  }
}
