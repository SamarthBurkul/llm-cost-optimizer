import { NextResponse } from "next/server";
import { createLead } from "@/features/leads/service";
import { REPORT_MAX_BODY_BYTES } from "@/features/reports/service";
import { getConfiguredMailer } from "@/lib/email/resend";
import { readBoundedJson } from "@/lib/guards/body";
import {
  getClientBucketId,
  getRecipientBucketId,
} from "@/lib/guards/client-ip";
import { getConfiguredCounterStore } from "@/lib/guards/store";
import { getConfiguredLeadRepository } from "@/lib/supabase/lead-repository";
import { getConfiguredReportRepository } from "@/lib/supabase/report-repository";

export const runtime = "nodejs";

function isOriginAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredSiteUrl) {
    try {
      if (parsedOrigin.origin === new URL(configuredSiteUrl).origin) {
        return true;
      }
    } catch {
      // Ignore malformed site URL
    }
  }

  if (process.env.NODE_ENV !== "production") {
    if (
      parsedOrigin.hostname === "localhost" ||
      parsedOrigin.hostname === "127.0.0.1"
    ) {
      return true;
    }
  }

  // If no canonical site URL is configured in production, deny cross-origin mismatch conservatively
  return !configuredSiteUrl && parsedOrigin.origin === new URL(request.url).origin;
}

export async function POST(request: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  if (!isOriginAllowed(request)) {
    return NextResponse.json(
      { ok: false, error: "Request origin is not permitted." },
      { status: 403, headers: noStoreHeaders },
    );
  }

  const bodyResult = await readBoundedJson(request, REPORT_MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { ok: false, error: bodyResult.error },
      { status: bodyResult.status, headers: noStoreHeaders },
    );
  }

  const clientBucketId = getClientBucketId(request.headers);
  if (!clientBucketId) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Report saving and email delivery are temporarily unavailable. Your live report is still available above.",
      },
      { status: 503, headers: noStoreHeaders },
    );
  }

  const result = await createLead(bodyResult.data, clientBucketId, {
    leadRepo: getConfiguredLeadRepository(),
    reportRepo: getConfiguredReportRepository(),
    store: getConfiguredCounterStore(),
    mailer: getConfiguredMailer(),
    getRecipientBucketId,
    canonicalOrigin: process.env.NEXT_PUBLIC_SITE_URL?.trim() || null,
  });

  if (!result.ok) {
    const headers: Record<string, string> = { ...noStoreHeaders };
    if (result.retryAfterSec) {
      headers["Retry-After"] = String(result.retryAfterSec);
    }
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status, headers },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      publicId: result.publicId,
      reportPath: result.reportPath,
      reportUrl: result.reportUrl,
      emailStatus: result.emailStatus,
      duplicate: Boolean(result.duplicate),
    },
    { status: result.status, headers: noStoreHeaders },
  );
}
