import crypto from "node:crypto";
import type { CounterStore } from "./store";

export const MICRO_USD_PER_USD = 1_000_000;
export const DEFAULT_DAILY_CAP_USD = 2;
export const MAX_DAILY_CAP_USD = 5;
export const SPEND_KEY_TTL_SEC = 172_800; // 48 hours

export interface SpendCapConfig {
  dailyCapUsd: number;
  inputPricePerM: number;
  outputPricePerM: number;
  maxInputTokens: number;
  maxOutputTokens: number;
}

export interface SpendReservation {
  id: string;
  dayKey: string;
  reservedMicroUsd: number;
}

export function getUtcDayKey(now: Date = new Date()): string {
  const isoDate = now.toISOString().slice(0, 10);
  return `spendlens:llm:spend:${isoDate}`;
}

export function validateSpendCapConfig(config: SpendCapConfig): {
  ok: true;
  capMicroUsd: number;
  worstCaseMicroUsd: number;
} | { ok: false; error: string } {
  const {
    dailyCapUsd,
    inputPricePerM,
    outputPricePerM,
    maxInputTokens,
    maxOutputTokens,
  } = config;

  if (
    !Number.isFinite(dailyCapUsd) ||
    dailyCapUsd <= 0 ||
    dailyCapUsd > MAX_DAILY_CAP_USD
  ) {
    return { ok: false, error: "Invalid daily spend cap configuration." };
  }
  if (
    !Number.isFinite(inputPricePerM) ||
    inputPricePerM < 0 ||
    !Number.isFinite(outputPricePerM) ||
    outputPricePerM < 0
  ) {
    return { ok: false, error: "Invalid LLM pricing configuration." };
  }
  if (
    !Number.isInteger(maxInputTokens) ||
    maxInputTokens <= 0 ||
    !Number.isInteger(maxOutputTokens) ||
    maxOutputTokens <= 0
  ) {
    return { ok: false, error: "Invalid LLM token limit configuration." };
  }

  const capMicroUsd = Math.floor(dailyCapUsd * MICRO_USD_PER_USD);
  // Prices are USD per 1M tokens and 1 USD = 1e6 micro-USD, so tokens * pricePerM = micro-USD.
  const worstCaseMicroUsd = Math.ceil(
    maxInputTokens * inputPricePerM + maxOutputTokens * outputPricePerM,
  );

  if (
    !Number.isFinite(worstCaseMicroUsd) ||
    worstCaseMicroUsd <= 0 ||
    worstCaseMicroUsd > capMicroUsd
  ) {
    return {
      ok: false,
      error: "Single-request worst-case cost exceeds configured daily cap.",
    };
  }

  return { ok: true, capMicroUsd, worstCaseMicroUsd };
}

export function calculateActualMicroUsd(
  inputTokens: number,
  outputTokens: number,
  inputPricePerM: number,
  outputPricePerM: number,
): number | null {
  if (
    !Number.isFinite(inputTokens) ||
    inputTokens < 0 ||
    !Number.isFinite(outputTokens) ||
    outputTokens < 0
  ) {
    return null;
  }
  const micro = Math.ceil(
    inputTokens * inputPricePerM + outputTokens * outputPricePerM,
  );
  if (!Number.isFinite(micro) || micro < 0) {
    return null;
  }
  return micro;
}

export async function reserveLlmBudget(
  store: CounterStore,
  config: SpendCapConfig,
  now: Date = new Date(),
): Promise<
  | { ok: true; reservation: SpendReservation }
  | { ok: false; reason: "invalid_config" | "cap_exceeded"; error: string }
> {
  const validated = validateSpendCapConfig(config);
  if (!validated.ok) {
    return { ok: false, reason: "invalid_config", error: validated.error };
  }

  const dayKey = getUtcDayKey(now);
  const allowed = await store.reserveSpend(
    dayKey,
    validated.worstCaseMicroUsd,
    validated.capMicroUsd,
    SPEND_KEY_TTL_SEC,
  );

  if (!allowed) {
    return {
      ok: false,
      reason: "cap_exceeded",
      error: "Daily AI intake limit reached. Please use the manual form.",
    };
  }

  return {
    ok: true,
    reservation: {
      id: crypto.randomBytes(12).toString("base64url"),
      dayKey,
      reservedMicroUsd: validated.worstCaseMicroUsd,
    },
  };
}

export async function settleLlmBudget(
  store: CounterStore,
  reservation: SpendReservation,
  usage: { inputTokens: number; outputTokens: number } | null | undefined,
  config: Pick<SpendCapConfig, "inputPricePerM" | "outputPricePerM">,
): Promise<{ settled: boolean; overageMicroUsd: number; refundedMicroUsd: number }> {
  if (!usage) {
    // Retain full reservation when usage is missing or request timed out.
    return { settled: false, overageMicroUsd: 0, refundedMicroUsd: 0 };
  }

  const actualMicroUsd = calculateActualMicroUsd(
    usage.inputTokens,
    usage.outputTokens,
    config.inputPricePerM,
    config.outputPricePerM,
  );

  if (actualMicroUsd === null) {
    return { settled: false, overageMicroUsd: 0, refundedMicroUsd: 0 };
  }

  const settledKey = `spendlens:llm:settled:${reservation.id}`;

  if (actualMicroUsd > reservation.reservedMicroUsd) {
    const overage = actualMicroUsd - reservation.reservedMicroUsd;
    const marked = await store.refundSpend(
      reservation.dayKey,
      settledKey,
      0,
      SPEND_KEY_TTL_SEC,
    );
    if (marked) {
      await store.recordSpend(reservation.dayKey, overage, SPEND_KEY_TTL_SEC);
      // Record overage latch so intake stops until config mismatch is reviewed.
      await store.recordSpend(
        `${reservation.dayKey}:overage`,
        overage,
        SPEND_KEY_TTL_SEC,
      );
    }
    return { settled: marked, overageMicroUsd: overage, refundedMicroUsd: 0 };
  }

  const refundMicroUsd = reservation.reservedMicroUsd - actualMicroUsd;
  const refunded = await store.refundSpend(
    reservation.dayKey,
    settledKey,
    refundMicroUsd,
    SPEND_KEY_TTL_SEC,
  );

  return {
    settled: refunded,
    overageMicroUsd: 0,
    refundedMicroUsd: refunded ? refundMicroUsd : 0,
  };
}
