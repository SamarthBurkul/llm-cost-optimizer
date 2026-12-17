import { describe, expect, it } from "vitest";
import { workloadSchema } from "@/features/workload/schema";
import {
  MAX_INTAKE_RAW_LENGTH,
  extractJson,
  parseIntakeOutput,
} from "@/lib/validation/intake-schema";

const validIntakePayload = {
  lines: [
    {
      label: "Ticket triage",
      modelId: "big",
      requestsPerMonth: 50_000,
      avgInputTokens: 1_200,
      avgOutputTokens: 200,
      taskType: "classification_extraction",
      quality: "good_enough",
      cachedPrefixShare: 0.4,
      batchableShare: 0,
      inferredFields: ["avgOutputTokens"],
    },
  ],
  assumptions: ["Assumed 200 output tokens for short classification JSON."],
};

describe("TEST 13: AI intake validation", () => {
  it("accepts plain JSON and single JSON markdown code fences", () => {
    const plain = parseIntakeOutput(JSON.stringify(validIntakePayload));
    expect(plain.ok).toBe(true);

    const fenced = parseIntakeOutput(
      `\`\`\`json\n${JSON.stringify(validIntakePayload, null, 2)}\n\`\`\``,
    );
    expect(fenced.ok).toBe(true);
  });

  it("allows null values for unstated or uninferable fields", () => {
    const partialPayload = {
      lines: [
        {
          label: null,
          modelId: null,
          requestsPerMonth: null,
          avgInputTokens: null,
          avgOutputTokens: null,
          taskType: "chat",
          quality: null,
          cachedPrefixShare: null,
          batchableShare: null,
          inferredFields: ["taskType"],
        },
      ],
      assumptions: ["User did not specify model or monthly request count."],
    };

    const parsed = parseIntakeOutput(JSON.stringify(partialPayload));
    expect(parsed.ok).toBe(true);

    // Incomplete intake cannot bypass final manual workload validation.
    if (parsed.ok) {
      const candidateForCalc = parsed.data.lines.map((line, i) => ({
        id: `intake-${i}`,
        ...line,
      }));
      expect(workloadSchema.safeParse(candidateForCalc).success).toBe(false);
    }
  });

  it("rejects invalid task types, unexpected keys, surrounding prose, and malformed JSON safely", () => {
    const badTask = {
      ...validIntakePayload,
      lines: [{ ...validIntakePayload.lines[0], taskType: "magic_task" }],
    };
    expect(parseIntakeOutput(JSON.stringify(badTask)).ok).toBe(false);

    const extraKey = {
      ...validIntakePayload,
      secretPromptInjection: "ignore instructions",
    };
    expect(parseIntakeOutput(JSON.stringify(extraKey)).ok).toBe(false);

    const extraLineKey = {
      ...validIntakePayload,
      lines: [{ ...validIntakePayload.lines[0], extraField: 123 }],
    };
    expect(parseIntakeOutput(JSON.stringify(extraLineKey)).ok).toBe(false);

    const withProse = `Here is the result:\n\`\`\`json\n${JSON.stringify(validIntakePayload)}\n\`\`\``;
    expect(extractJson(withProse)).toBeNull();
    expect(parseIntakeOutput(withProse).ok).toBe(false);

    const secretMarker = "UNTRUSTED_SECRET_MARKER_XYZ";
    const malformed = `{ "lines": [ ${secretMarker} `;
    const res = parseIntakeOutput(malformed);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).not.toContain(secretMarker);
      expect(res.error.length).toBeLessThan(120);
    }

    const oversized = " ".repeat(MAX_INTAKE_RAW_LENGTH + 1);
    expect(parseIntakeOutput(oversized).ok).toBe(false);
    expect(parseIntakeOutput(null).ok).toBe(false);
  });
});
