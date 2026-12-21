import { NextResponse } from "next/server";
import { loadResendConfig } from "@/lib/email/resend";
import { isRateLimitSaltConfigured } from "@/lib/guards/client-ip";
import { loadLlmConfig } from "@/lib/llm/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const database = Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
  const redis = Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  );
  const llm = Boolean(loadLlmConfig());
  const email = Boolean(loadResendConfig());
  const rateLimitSalt = isRateLimitSaltConfigured();

  return NextResponse.json(
    {
      ok: true,
      configured: {
        database,
        redis,
        llm,
        email,
        rateLimitSalt,
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
