import { NextResponse } from "next/server";
import {
  INTAKE_MAX_BODY_BYTES,
  runIntake,
} from "@/features/intake/service";
import { readBoundedJson } from "@/lib/guards/body";
import { getClientBucketId } from "@/lib/guards/client-ip";
import { getConfiguredCounterStore } from "@/lib/guards/store";
import { loadLlmConfig } from "@/lib/llm/client";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  const bodyResult = await readBoundedJson(request, INTAKE_MAX_BODY_BYTES);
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
        code: "unavailable",
        error:
          "AI intake is temporarily unavailable. You can still fill in the form manually.",
      },
      { status: 503, headers: noStoreHeaders },
    );
  }

  const result = await runIntake(bodyResult.data, clientBucketId, {
    store: getConfiguredCounterStore(),
    llmConfig: loadLlmConfig(),
  });

  if (!result.ok) {
    const headers: Record<string, string> = { ...noStoreHeaders };
    if (result.retryAfterSec) {
      headers["Retry-After"] = String(result.retryAfterSec);
    }
    return NextResponse.json(
      { ok: false, code: result.code, error: result.error },
      { status: result.status, headers },
    );
  }

  return NextResponse.json(
    { ok: true, data: result.data },
    { status: 200, headers: noStoreHeaders },
  );
}
