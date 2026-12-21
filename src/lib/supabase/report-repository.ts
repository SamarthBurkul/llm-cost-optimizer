import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportRepository, StoredReport } from "@/features/reports/repository";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { Report } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";

export class SupabaseReportRepository implements ReportRepository {
  constructor(private readonly client: SupabaseClient) {}

  async insert(report: Omit<StoredReport, "createdAt">): Promise<{ id: string }> {
    const { data, error } = await this.client
      .from("reports")
      .insert({
        public_id: report.publicId,
        input: report.input,
        result: report.result,
        pricing_version: report.pricingVersion,
        monthly_savings: report.monthlySavings,
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      throw new Error("Failed to persist report.");
    }

    return { id: String(data.id) };
  }

  async getByPublicId(publicId: string): Promise<StoredReport | null> {
    const { data, error } = await this.client
      .from("reports")
      .select("id, public_id, input, result, pricing_version, monthly_savings, created_at")
      .eq("public_id", publicId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      id: String(data.id),
      publicId: String(data.public_id),
      input: data.input as WorkloadLine[],
      result: data.result as Report,
      pricingVersion: String(data.pricing_version),
      monthlySavings: Number(data.monthly_savings),
      createdAt: String(data.created_at),
    };
  }

  async getById(id: string): Promise<StoredReport | null> {
    const { data, error } = await this.client
      .from("reports")
      .select("id, public_id, input, result, pricing_version, monthly_savings, created_at")
      .eq("id", id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      id: String(data.id),
      publicId: String(data.public_id),
      input: data.input as WorkloadLine[],
      result: data.result as Report,
      pricingVersion: String(data.pricing_version),
      monthlySavings: Number(data.monthly_savings),
      createdAt: String(data.created_at),
    };
  }
}

export function getConfiguredReportRepository(): ReportRepository | null {
  const client = getSupabaseAdminClient();
  if (!client) {
    return null;
  }
  return new SupabaseReportRepository(client);
}
