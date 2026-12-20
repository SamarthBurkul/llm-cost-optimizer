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
  const bodyResult = await readBoundedJson(request, INTAKE_MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { ok: false, error: bodyResult.error },
      { status: bodyResult.status },
    );
  }

  const clientBucketId = getClientBucketId(request.headers);
  const result = await runIntake(bodyResult.data, clientBucketId, {
    store: getConfiguredCounterStore(),
    llmConfig: loadLlmConfig(),
  });

  if (!result.ok) {
    const headers: HeadersInit = {};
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
    { status: 200 },
  );
}
