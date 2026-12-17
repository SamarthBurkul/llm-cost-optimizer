import { z } from "zod";
import {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_LABEL_LENGTH,
  MAX_REQUESTS_PER_MONTH,
  MAX_WORKLOAD_LINES,
} from "@/features/workload/schema";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WORKLOAD_INFERRED_FIELDS,
} from "@/types/workload";

export const MAX_INTAKE_RAW_LENGTH = 32_768;

export const intakeLineSchema = z.strictObject({
  label: z.string().trim().max(MAX_LABEL_LENGTH).nullable(),
  modelId: z.string().trim().min(1).nullable(),
  requestsPerMonth: z
    .number()
    .int()
    .min(0)
    .max(MAX_REQUESTS_PER_MONTH)
    .nullable(),
  avgInputTokens: z.number().int().min(0).max(MAX_AVG_INPUT_TOKENS).nullable(),
  avgOutputTokens: z
    .number()
    .int()
    .min(0)
    .max(MAX_AVG_OUTPUT_TOKENS)
    .nullable(),
  taskType: z.enum(TASK_TYPES).nullable(),
  quality: z.enum(QUALITY_REQUIREMENTS).nullable(),
  cachedPrefixShare: z.number().min(0).max(1).nullable(),
  batchableShare: z.number().min(0).max(1).nullable(),
  inferredFields: z.array(z.enum(WORKLOAD_INFERRED_FIELDS)),
});

export const intakeOutputSchema = z.strictObject({
  lines: z.array(intakeLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  assumptions: z.array(z.string().trim().min(1).max(300)).max(20),
});

export type IntakeLine = z.infer<typeof intakeLineSchema>;
export type IntakeOutput = z.infer<typeof intakeOutputSchema>;

export type IntakeParseResult =
  | { ok: true; data: IntakeOutput }
  | { ok: false; error: string };

const SINGLE_FENCE_RE = /^```(?:json)?[ \t]*\r?\n?([\s\S]*?)\r?\n?```$/;

/**
 * Extracts a single JSON object from either plain JSON text or a single
 * markdown JSON code fence without surrounding prose.
 */
export function extractJson(text: string): string | null {
  if (typeof text !== "string") {
    return null;
  }
  if (text.length === 0 || text.length > MAX_INTAKE_RAW_LENGTH) {
    return null;
  }

  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (trimmed.startsWith("```")) {
    const match = SINGLE_FENCE_RE.exec(trimmed);
    if (!match) {
      return null;
    }
    const inner = match[1].trim();
    if (inner.includes("```") || !inner.startsWith("{") || !inner.endsWith("}")) {
      return null;
    }
    return inner;
  }

  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return null;
  }

  return trimmed;
}

function formatSafeIssuePath(path: readonly PropertyKey[]): string {
  if (path.length === 0) {
    return "root";
  }
  return path
    .map((segment) =>
      typeof segment === "number" ? `[${segment}]` : String(segment),
    )
    .join(".")
    .replaceAll(".[", "[");
}

export function parseIntakeOutput(raw: unknown): IntakeParseResult {
  try {
    if (typeof raw !== "string") {
      return { ok: false, error: "Intake output must be a string." };
    }
    if (raw.trim().length === 0) {
      return { ok: false, error: "Intake output is empty." };
    }
    if (raw.length > MAX_INTAKE_RAW_LENGTH) {
      return {
        ok: false,
        error: "Intake output exceeds the maximum allowed size.",
      };
    }

    const jsonText = extractJson(raw);
    if (jsonText === null) {
      return {
        ok: false,
        error:
          "Intake output must contain only a single JSON object or a single JSON code fence.",
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { ok: false, error: "Intake output is not valid JSON." };
    }

    const result = intakeOutputSchema.safeParse(parsed);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const location = firstIssue
        ? formatSafeIssuePath(firstIssue.path)
        : "root";
      return {
        ok: false,
        error: `Intake output failed schema validation at ${location}.`,
      };
    }

    return { ok: true, data: result.data };
  } catch {
    return { ok: false, error: "Unable to parse intake output." };
  }
}
