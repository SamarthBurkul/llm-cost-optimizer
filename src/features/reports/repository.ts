import crypto from "node:crypto";
import type { Report } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";

export interface StoredReport {
  id?: string;
  publicId: string;
  input: WorkloadLine[];
  result: Report;
  pricingVersion: string;
  monthlySavings: number;
  createdAt: string;
}

export interface ReportRepository {
  insert(report: Omit<StoredReport, "createdAt">): Promise<{ id: string }>;
  getByPublicId(publicId: string): Promise<StoredReport | null>;
  getById?(id: string): Promise<StoredReport | null>;
}

export class InMemoryReportRepository implements ReportRepository {
  private readonly rows = new Map<string, StoredReport>();
  private readonly byInternalId = new Map<string, string>();

  async insert(report: Omit<StoredReport, "createdAt">): Promise<{ id: string }> {
    const internalId = report.id ?? crypto.randomUUID();
    const stored: StoredReport = {
      ...structuredClone(report),
      id: internalId,
      createdAt: new Date().toISOString(),
    };
    this.rows.set(report.publicId, stored);
    this.byInternalId.set(internalId, report.publicId);
    return { id: internalId };
  }

  async getByPublicId(publicId: string): Promise<StoredReport | null> {
    const found = this.rows.get(publicId);
    return found ? structuredClone(found) : null;
  }

  async getById(id: string): Promise<StoredReport | null> {
    const publicId = this.byInternalId.get(id);
    if (!publicId) return null;
    return this.getByPublicId(publicId);
  }
}
