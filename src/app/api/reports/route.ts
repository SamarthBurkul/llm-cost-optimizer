import { NextResponse } from "next/server";
import {
  REPORT_MAX_BODY_BYTES,
  createShareableReport,
} from "@/features/reports/service";
import { readBoundedJson } from "@/lib/guards/body";
import { getClientBucketId } from "@/lib/guards/client-ip";
import { getConfiguredCounterStore } from "@/lib/guards/store";
import { getConfiguredReportRepository } from "@/lib/supabase/report-repository";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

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
          "Report sharing is temporarily unavailable. Your live report is still available below.",
      },
      { status: 503, headers: noStoreHeaders },
    );
  }

  const result = await createShareableReport(bodyResult.data, clientBucketId, {
    repository: getConfiguredReportRepository(),
    store: getConfiguredCounterStore(),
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
      path: result.path,
      url: result.url,
    },
    { status: 201, headers: noStoreHeaders },
  );
}
