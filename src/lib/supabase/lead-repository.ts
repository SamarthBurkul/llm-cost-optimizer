import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  InsertLeadInput,
  InsertLeadResult,
  LeadRepository,
  StoredLead,
} from "@/features/leads/repository";
import type { EmailStatus, LeadIntent, LeadRole, LeadSpendBand } from "@/features/leads/schema";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

function mapRow(row: Record<string, unknown>): StoredLead {
  return {
    id: String(row.id),
    submissionId: String(row.submission_id),
    reportId: String(row.report_id),
    email: String(row.email),
    company: row.company ? String(row.company) : null,
    role: row.role ? (String(row.role) as LeadRole) : null,
    spendBand: row.spend_band ? (String(row.spend_band) as LeadSpendBand) : null,
    intent: String(row.intent) as LeadIntent,
    monthlySavings: Number(row.monthly_savings ?? 0),
    emailStatus: String(row.email_status) as EmailStatus,
    createdAt: String(row.created_at),
  };
}

export class SupabaseLeadRepository implements LeadRepository {
  constructor(private readonly client: SupabaseClient) {}

  async findBySubmissionId(submissionId: string): Promise<StoredLead | null> {
    const { data, error } = await this.client
      .from("leads")
      .select(
        "id, submission_id, report_id, email, company, role, spend_band, intent, monthly_savings, email_status, created_at",
      )
      .eq("submission_id", submissionId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }
    return mapRow(data as Record<string, unknown>);
  }

  async findByReportEmailIntent(
    reportId: string,
    normalizedEmail: string,
    intent: LeadIntent,
  ): Promise<StoredLead | null> {
    const { data, error } = await this.client
      .from("leads")
      .select(
        "id, submission_id, report_id, email, company, role, spend_band, intent, monthly_savings, email_status, created_at",
      )
      .eq("report_id", reportId)
      .eq("intent", intent)
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (error || !data) {
      return null;
    }
    return mapRow(data as Record<string, unknown>);
  }

  async insert(input: InsertLeadInput): Promise<InsertLeadResult> {
    const { data, error } = await this.client
      .from("leads")
      .insert({
        submission_id: input.submissionId,
        report_id: input.reportId,
        email: input.email.toLowerCase(),
        company: input.company ?? null,
        role: input.role ?? null,
        spend_band: input.spendBand ?? null,
        intent: input.intent,
        monthly_savings: input.monthlySavings,
        email_status: input.emailStatus,
      })
      .select(
        "id, submission_id, report_id, email, company, role, spend_band, intent, monthly_savings, email_status, created_at",
      )
      .single();

    if (error) {
      // Postgres unique_violation
      if (error.code === "23505") {
        const msg = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
        if (msg.includes("submission")) {
          return { inserted: false, reason: "duplicate_submission" };
        }
        return { inserted: false, reason: "duplicate_report_email_intent" };
      }
      throw new Error("Failed to persist lead.");
    }

    return {
      inserted: true,
      lead: mapRow(data as Record<string, unknown>),
    };
  }

  async updateEmailStatus(id: string, status: EmailStatus): Promise<void> {
    const { error } = await this.client
      .from("leads")
      .update({ email_status: status })
      .eq("id", id);

    if (error) {
      throw new Error("Failed to update lead email status.");
    }
  }
}

export function getConfiguredLeadRepository(): LeadRepository | null {
  const client = getSupabaseAdminClient();
  if (!client) {
    return null;
  }
  return new SupabaseLeadRepository(client);
}
