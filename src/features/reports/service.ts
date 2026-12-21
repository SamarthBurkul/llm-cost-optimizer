import crypto from "node:crypto";
import { z } from "zod";
import { PRODUCTION_CATALOG, listModelIds } from "@/data/catalog";
import { calculateReport } from "@/features/cost-engine/calculator";
import { TASK_LABELS } from "@/features/workload/defaults";
import {
  createWorkloadSchema,
  workloadSchema,
} from "@/features/workload/schema";
import { checkReportRateLimit } from "@/lib/guards/rate-limit";
import type { CounterStore } from "@/lib/guards/store";
import type { Report } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";
import type { ReportRepository, StoredReport } from "./repository";

export const REPORT_MAX_BODY_BYTES = 64 * 1024;
const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{16,40}$/;

const createReportRequestSchema = z.strictObject({
  lines: createWorkloadSchema(listModelIds()),
});

export interface PublicReportDto {
  publicId: string;
  lines: WorkloadLine[];
  report: Report;
  pricingVersion: string;
  createdAt: string;
}

export function isValidPublicId(id: string): boolean {
  return PUBLIC_ID_RE.test(id);
}

/**
 * Strips private user labels and arbitrary fields before persistence/sharing,
 * replacing them with deterministic safe task-based labels.
 */
export function sanitizeLinesForSharing(
  lines: readonly WorkloadLine[],
): WorkloadLine[] {
  return lines.map((line, index) => ({
    id: `wl-${index + 1}`,
    label: `Workload ${index + 1} (${TASK_LABELS[line.taskType]})`,
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    quality: line.quality,
    cachedPrefixShare: line.cachedPrefixShare,
    batchableShare: line.batchableShare,
  }));
}

function isValidStoredResultShape(value: unknown): value is Report {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  return (
    Array.isArray(r.lines) &&
    typeof r.baselineMonthly === "number" &&
    Number.isFinite(r.baselineMonthly) &&
    typeof r.finalMonthly === "number" &&
    Number.isFinite(r.finalMonthly) &&
    typeof r.monthlySavings === "number" &&
    Number.isFinite(r.monthlySavings) &&
    typeof r.annualSavings === "number" &&
    Number.isFinite(r.annualSavings) &&
    typeof r.pricingVersion === "string" &&
    r.levers !== null &&
    typeof r.levers === "object" &&
    r.assumptions !== null &&
    typeof r.assumptions === "object"
  );
}

/**
 * Explicit DTO whitelist. Validates stored input/result without requiring old
 * snapshots' model IDs to remain in the current live catalogue.
 */
export function toPublicReport(stored: StoredReport): PublicReportDto | null {
  if (!isValidPublicId(stored.publicId)) {
    return null;
  }

  const parsedInput = workloadSchema.safeParse(stored.input);
  if (!parsedInput.success || !isValidStoredResultShape(stored.result)) {
    return null;
  }

  return {
    publicId: stored.publicId,
    lines: sanitizeLinesForSharing(parsedInput.data),
    report: stored.result,
    pricingVersion: stored.pricingVersion,
    createdAt: stored.createdAt,
  };
}

export function buildPublicShareUrl(publicId: string): {
  path: string;
  url: string;
} {
  const path = `/r/${publicId}`;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (siteUrl && (siteUrl.startsWith("https://") || siteUrl.startsWith("http://"))) {
    return { path, url: `${siteUrl}${path}` };
  }
  return { path, url: path };
}

export interface CreateReportDeps {
  repository: ReportRepository | null;
  store: CounterStore | null;
}

export type CreateReportResult =
  | {
      ok: true;
      status: 201;
      internalId: string;
      publicId: string;
      path: string;
      url: string;
    }
  | {
      ok: false;
      status: 400 | 429 | 503;
      error: string;
      retryAfterSec?: number;
    };

export async function createShareableReport(
  rawBody: unknown,
  clientBucketId: string,
  deps: CreateReportDeps,
): Promise<CreateReportResult> {
  // Reject any client-supplied result/savings fields via strict schema.
  const validated = createReportRequestSchema.safeParse(rawBody);
  if (!validated.success) {
    return {
      ok: false,
      status: 400,
      error:
        validated.error.issues[0]?.message ??
        "Invalid report workload payload.",
    };
  }

  if (!deps.repository || !deps.store) {
    return {
      ok: false,
      status: 503,
      error:
        "Report sharing is temporarily unavailable. Your live report is still available below.",
    };
  }

  try {
    const rl = await checkReportRateLimit(deps.store, clientBucketId);
    if (!rl.allowed) {
      return {
        ok: false,
        status: 429,
        error: "Too many shared reports created. Please try again later.",
        retryAfterSec: rl.retryAfterSec,
      };
    }

    const sanitizedLines = sanitizeLinesForSharing(validated.data.lines);
    const serverReport = calculateReport(sanitizedLines, PRODUCTION_CATALOG);
    const publicId = crypto.randomBytes(16).toString("base64url");

    const inserted = await deps.repository.insert({
      publicId,
      input: sanitizedLines,
      result: serverReport,
      pricingVersion: serverReport.pricingVersion,
      monthlySavings: serverReport.monthlySavings,
    });

    const share = buildPublicShareUrl(publicId);
    return {
      ok: true,
      status: 201,
      internalId: inserted.id,
      publicId,
      path: share.path,
      url: share.url,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error:
        "Report sharing is temporarily unavailable. Your live report is still available below.",
    };
  }
}

export async function loadPublicReport(
  publicId: string,
  repository: ReportRepository | null,
): Promise<PublicReportDto | null> {
  if (!repository || !isValidPublicId(publicId)) {
    return null;
  }

  try {
    const stored = await repository.getByPublicId(publicId);
    if (!stored) {
      return null;
    }
    return toPublicReport(stored);
  } catch {
    return null;
  }
}
