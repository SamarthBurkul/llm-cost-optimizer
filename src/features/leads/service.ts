import crypto from "node:crypto";
import { PRODUCTION_CATALOG } from "@/data/catalog";
import { calculateReport } from "@/features/cost-engine/calculator";
import {
  buildPublicShareUrl,
  sanitizeLinesForSharing,
} from "@/features/reports/service";
import type { ReportRepository, StoredReport } from "@/features/reports/repository";
import {
  checkLeadClientRateLimit,
  checkLeadRecipientRateLimit,
} from "@/lib/guards/rate-limit";
import type { CounterStore } from "@/lib/guards/store";
import type { Mailer } from "@/lib/email/resend";
import { renderReportEmail } from "./email-template";
import type { LeadRepository, StoredLead } from "./repository";
import { leadRequestSchema, type EmailStatus, type LeadRequest } from "./schema";

export interface LeadServiceDeps {
  leadRepo: LeadRepository | null;
  reportRepo: ReportRepository | null;
  store: CounterStore | null;
  mailer: Mailer;
  getRecipientBucketId: (normalizedEmail: string) => string | null;
  canonicalOrigin?: string | null;
}

export type CreateLeadResult =
  | {
      ok: true;
      status: 200 | 201;
      publicId?: string;
      reportPath?: string;
      reportUrl?: string;
      emailStatus: EmailStatus;
      duplicate?: boolean;
      botIgnored?: boolean;
    }
  | {
      ok: false;
      status: 400 | 404 | 409 | 429 | 503;
      error: string;
      retryAfterSec?: number;
    };

function resolveAbsoluteShareUrl(
  publicId: string,
  canonicalOrigin?: string | null,
): { path: string; url: string } {
  const path = `/r/${publicId}`;
  const origin = canonicalOrigin?.trim().replace(/\/+$/, "");
  if (origin && (origin.startsWith("https://") || origin.startsWith("http://"))) {
    return { path, url: `${origin}${path}` };
  }
  return buildPublicShareUrl(publicId);
}

function submissionMatches(existing: StoredLead, incoming: LeadRequest): boolean {
  return (
    existing.email.toLowerCase() === incoming.email.toLowerCase() &&
    existing.intent === incoming.intent
  );
}

export async function createLead(
  rawBody: unknown,
  clientBucketId: string,
  deps: LeadServiceDeps,
): Promise<CreateLeadResult> {
  const parsed = leadRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error:
        parsed.error.issues[0]?.message ?? "Please check your submission fields.",
    };
  }

  const input = parsed.data;

  // Honeypot: return safe success without touching DB, Redis, or email.
  if (input.website && input.website.trim().length > 0) {
    return {
      ok: true,
      status: 200,
      emailStatus: "skipped",
      botIgnored: true,
    };
  }

  if (!deps.leadRepo || !deps.reportRepo || !deps.store) {
    return {
      ok: false,
      status: 503,
      error:
        "Report saving and email delivery are temporarily unavailable. Your live report is still available above.",
    };
  }

  const recipientBucketId = deps.getRecipientBucketId(input.email);
  if (!recipientBucketId) {
    return {
      ok: false,
      status: 503,
      error:
        "Report saving and email delivery are temporarily unavailable. Your live report is still available above.",
    };
  }

  try {
    const clientRl = await checkLeadClientRateLimit(deps.store, clientBucketId);
    if (!clientRl.allowed) {
      return {
        ok: false,
        status: 429,
        error: "Too many requests from this connection. Please try again later.",
        retryAfterSec: clientRl.retryAfterSec,
      };
    }

    const rcptRl = await checkLeadRecipientRateLimit(
      deps.store,
      recipientBucketId,
    );
    if (!rcptRl.allowed) {
      return {
        ok: false,
        status: 429,
        error:
          "Too many reports sent to this email address today. Please try again tomorrow.",
        retryAfterSec: rcptRl.retryAfterSec,
      };
    }

    // Check idempotency key before creating any report or sending email.
    const previous = await deps.leadRepo.findBySubmissionId(input.submissionId);
    if (previous) {
      if (!submissionMatches(previous, input)) {
        return {
          ok: false,
          status: 409,
          error: "This submission ID has already been used with different details.",
        };
      }
      const existingReport = deps.reportRepo.getById
        ? await deps.reportRepo.getById(previous.reportId)
        : null;
      const share = existingReport
        ? resolveAbsoluteShareUrl(existingReport.publicId, deps.canonicalOrigin)
        : undefined;
      return {
        ok: true,
        status: 200,
        ...(existingReport ? { publicId: existingReport.publicId } : {}),
        ...(share ? { reportPath: share.path, reportUrl: share.url } : {}),
        emailStatus: previous.emailStatus,
        duplicate: true,
      };
    }

    let report: StoredReport;
    if (input.reportId) {
      const existing = await deps.reportRepo.getByPublicId(input.reportId);
      if (!existing || !existing.id) {
        return {
          ok: false,
          status: 404,
          error: "The referenced report could not be found.",
        };
      }
      report = existing;
    } else {
      const sanitizedLines = sanitizeLinesForSharing(input.lines ?? []);
      const serverReport = calculateReport(sanitizedLines, PRODUCTION_CATALOG);
      const publicId = crypto.randomBytes(16).toString("base64url");
      const insertedReport = await deps.reportRepo.insert({
        publicId,
        input: sanitizedLines,
        result: serverReport,
        pricingVersion: serverReport.pricingVersion,
        monthlySavings: serverReport.monthlySavings,
      });
      report = {
        id: insertedReport.id,
        publicId,
        input: sanitizedLines,
        result: serverReport,
        pricingVersion: serverReport.pricingVersion,
        monthlySavings: serverReport.monthlySavings,
        createdAt: new Date().toISOString(),
      };
    }

    const share = resolveAbsoluteShareUrl(report.publicId, deps.canonicalOrigin);

    const insertResult = await deps.leadRepo.insert({
      submissionId: input.submissionId,
      reportId: report.id!,
      email: input.email,
      ...(input.company ? { company: input.company } : {}),
      ...(input.role ? { role: input.role } : {}),
      ...(input.spendBand ? { spendBand: input.spendBand } : {}),
      intent: input.intent,
      monthlySavings: report.monthlySavings,
      emailStatus: "pending",
    });

    if (!insertResult.inserted) {
      if (insertResult.reason === "duplicate_submission") {
        const raced = await deps.leadRepo.findBySubmissionId(input.submissionId);
        if (raced && !submissionMatches(raced, input)) {
          return {
            ok: false,
            status: 409,
            error: "This submission ID has already been used with different details.",
          };
        }
        return {
          ok: true,
          status: 200,
          publicId: report.publicId,
          reportPath: share.path,
          reportUrl: share.url,
          emailStatus: raced?.emailStatus ?? "pending",
          duplicate: true,
        };
      }

      const existingDup = await deps.leadRepo.findByReportEmailIntent(
        report.id!,
        input.email,
        input.intent,
      );
      return {
        ok: true,
        status: 200,
        publicId: report.publicId,
        reportPath: share.path,
        reportUrl: share.url,
        emailStatus: existingDup?.emailStatus ?? "sent",
        duplicate: true,
      };
    }

    // Only the successful insert winner sends the email.
    const rendered = renderReportEmail({
      report: report.result,
      reportUrl: share.url,
    });

    let emailStatus: Exclude<EmailStatus, "pending">;
    try {
      emailStatus = await deps.mailer.send({
        to: input.email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        idempotencyKey: `spendlens/lead/${input.submissionId}`,
      });
    } catch {
      emailStatus = "failed";
    }

    try {
      await deps.leadRepo.updateEmailStatus(insertResult.lead.id, emailStatus);
    } catch {
      // Do not erase a saved report/lead if updating status fails.
    }

    return {
      ok: true,
      status: 201,
      publicId: report.publicId,
      reportPath: share.path,
      reportUrl: share.url,
      emailStatus,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error:
        "Report saving and email delivery are temporarily unavailable. Your live report is still available above.",
    };
  }
}
