import type { Report } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";

export interface StoredReport {
  publicId: string;
  input: WorkloadLine[];
  result: Report;
  pricingVersion: string;
  monthlySavings: number;
  createdAt: string;
}

export interface ReportRepository {
  insert(report: Omit<StoredReport, "createdAt">): Promise<void>;
  getByPublicId(publicId: string): Promise<StoredReport | null>;
}

export class InMemoryReportRepository implements ReportRepository {
  private readonly rows = new Map<string, StoredReport>();

  async insert(report: Omit<StoredReport, "createdAt">): Promise<void> {
    this.rows.set(report.publicId, {
      ...structuredClone(report),
      createdAt: new Date().toISOString(),
    });
  }

  async getByPublicId(publicId: string): Promise<StoredReport | null> {
    const found = this.rows.get(publicId);
    return found ? structuredClone(found) : null;
  }
}
