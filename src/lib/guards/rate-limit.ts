import type { CounterStore, RateLimitResult } from "./store";

export const INTAKE_RATE_LIMITS = {
  perMinute: { limit: 5, windowSec: 60 },
  perDay: { limit: 30, windowSec: 86_400 },
} as const;

export const REPORT_RATE_LIMITS = {
  perHour: { limit: 10, windowSec: 3_600 },
} as const;

export const LEAD_RATE_LIMITS = {
  perClientPerHour: { limit: 5, windowSec: 3_600 },
  perRecipientPerDay: { limit: 3, windowSec: 86_400 },
} as const;

export async function checkIntakeRateLimit(
  store: CounterStore,
  clientBucketId: string,
): Promise<RateLimitResult> {
  const minRes = await store.incrementWindow(
    `spendlens:rl:intake:1m:${clientBucketId}`,
    INTAKE_RATE_LIMITS.perMinute.limit,
    INTAKE_RATE_LIMITS.perMinute.windowSec,
  );
  if (!minRes.allowed) {
    return minRes;
  }

  return store.incrementWindow(
    `spendlens:rl:intake:1d:${clientBucketId}`,
    INTAKE_RATE_LIMITS.perDay.limit,
    INTAKE_RATE_LIMITS.perDay.windowSec,
  );
}

export async function checkReportRateLimit(
  store: CounterStore,
  clientBucketId: string,
): Promise<RateLimitResult> {
  return store.incrementWindow(
    `spendlens:rl:report:1h:${clientBucketId}`,
    REPORT_RATE_LIMITS.perHour.limit,
    REPORT_RATE_LIMITS.perHour.windowSec,
  );
}

export async function checkLeadClientRateLimit(
  store: CounterStore,
  clientBucketId: string,
): Promise<RateLimitResult> {
  return store.incrementWindow(
    `spendlens:rl:lead:client:1h:${clientBucketId}`,
    LEAD_RATE_LIMITS.perClientPerHour.limit,
    LEAD_RATE_LIMITS.perClientPerHour.windowSec,
  );
}

export async function checkLeadRecipientRateLimit(
  store: CounterStore,
  recipientBucketId: string,
): Promise<RateLimitResult> {
  return store.incrementWindow(
    `spendlens:rl:lead:rcpt:1d:${recipientBucketId}`,
    LEAD_RATE_LIMITS.perRecipientPerDay.limit,
    LEAD_RATE_LIMITS.perRecipientPerDay.windowSec,
  );
}
