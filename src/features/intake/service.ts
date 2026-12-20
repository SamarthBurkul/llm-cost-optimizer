import { z } from "zod";
import { checkIntakeRateLimit } from "@/lib/guards/rate-limit";
import {
  getUtcDayKey,
  reserveLlmBudget,
  settleLlmBudget,
} from "@/lib/guards/spend-cap";
import type { CounterStore } from "@/lib/guards/store";
import {
  callIntakeLlm,
  type LlmCallResult,
  type LlmConfig,
} from "@/lib/llm/client";
import {
  INTAKE_SYSTEM_PROMPT,
  buildIntakeUserMessage,
} from "@/lib/llm/intake-prompt";
import { parseIntakeOutput } from "@/lib/validation/intake-schema";
import {
  normalizeIntake,
  type NormalizedIntakeResult,
} from "./normalize";

export const INTAKE_MIN_CHARS = 10;
export const INTAKE_MAX_CHARS = 1500;
export const INTAKE_MAX_BODY_BYTES = 8 * 1024;

export const intakeRequestSchema = z.strictObject({
  description: z
    .string()
    .trim()
    .min(
      INTAKE_MIN_CHARS,
      `Please enter at least ${INTAKE_MIN_CHARS} characters describing your workload.`,
    )
    .max(
      INTAKE_MAX_CHARS,
      `Description must be at most ${INTAKE_MAX_CHARS} characters.`,
    ),
});

export interface IntakeServiceDeps {
  store: CounterStore | null;
  llmConfig: LlmConfig | null;
  callLlm?: (
    config: LlmConfig,
    systemPrompt: string,
    userMessage: string,
  ) => Promise<LlmCallResult>;
  now?: () => Date;
}

export type IntakeServiceResult =
  | { ok: true; status: 200; data: NormalizedIntakeResult }
  | {
      ok: false;
      status: 400 | 429 | 502 | 503;
      code:
        | "invalid_input"
        | "unavailable"
        | "rate_limited"
        | "daily_cap"
        | "parse_failed";
      error: string;
      retryAfterSec?: number;
    };

export async function runIntake(
  rawInput: unknown,
  clientBucketId: string,
  deps: IntakeServiceDeps,
): Promise<IntakeServiceResult> {
  const validated = intakeRequestSchema.safeParse(rawInput);
  if (!validated.success) {
    return {
      ok: false,
      status: 400,
      code: "invalid_input",
      error:
        validated.error.issues[0]?.message ??
        "Invalid workload description.",
    };
  }

  if (!deps.store || !deps.llmConfig) {
    return {
      ok: false,
      status: 503,
      code: "unavailable",
      error:
        "AI intake is temporarily unavailable. You can still fill in the form manually.",
    };
  }

  const nowDate = deps.now ? deps.now() : new Date();
  const dayKey = getUtcDayKey(nowDate);

  try {
    // Check overage latch before accepting new paid requests.
    const overage = await deps.store.getSpend(`${dayKey}:overage`);
    if (overage > 0) {
      return {
        ok: false,
        status: 503,
        code: "unavailable",
        error:
          "AI intake is temporarily unavailable. You can still fill in the form manually.",
      };
    }

    const rl = await checkIntakeRateLimit(deps.store, clientBucketId);
    if (!rl.allowed) {
      return {
        ok: false,
        status: 429,
        code: "rate_limited",
        error: "Too many AI intake requests. Please wait a moment or use the manual form.",
        retryAfterSec: rl.retryAfterSec,
      };
    }

    const reservation = await reserveLlmBudget(
      deps.store,
      deps.llmConfig,
      nowDate,
    );
    if (!reservation.ok) {
      if (reservation.reason === "invalid_config") {
        return {
          ok: false,
          status: 503,
          code: "unavailable",
          error:
            "AI intake is temporarily unavailable. You can still fill in the form manually.",
        };
      }
      return {
        ok: false,
        status: 429,
        code: "daily_cap",
        error:
          "Daily AI intake limit reached. You can still fill in the form manually.",
      };
    }

    const callImpl = deps.callLlm ?? callIntakeLlm;
    let llmResponse: LlmCallResult;
    try {
      llmResponse = await callImpl(
        deps.llmConfig,
        INTAKE_SYSTEM_PROMPT,
        buildIntakeUserMessage(validated.data.description),
      );
    } catch {
      // Retain full reservation on timeout/network/ambiguous provider failure.
      return {
        ok: false,
        status: 502,
        code: "unavailable",
        error:
          "AI intake is temporarily unavailable. You can still fill in the form manually.",
      };
    }

    await settleLlmBudget(
      deps.store,
      reservation.reservation,
      llmResponse.usage,
      deps.llmConfig,
    );

    const parsed = parseIntakeOutput(llmResponse.text);
    if (!parsed.ok) {
      return {
        ok: false,
        status: 502,
        code: "parse_failed",
        error:
          "AI intake could not parse a valid workload. You can still fill in the form manually.",
      };
    }

    const normalized = normalizeIntake(parsed.data);
    return {
      ok: true,
      status: 200,
      data: normalized,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      code: "unavailable",
      error:
        "AI intake is temporarily unavailable. You can still fill in the form manually.",
    };
  }
}
