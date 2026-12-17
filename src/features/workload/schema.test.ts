import { describe, expect, it } from "vitest";
import {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
  createWorkloadSchema,
  workloadSchema,
} from "@/features/workload/schema";
import type { WorkloadLine } from "@/types/workload";

function makeValidLine(id = "line-1"): WorkloadLine {
  return {
    id,
    label: "Support chat",
    modelId: "big",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    quality: "good_enough",
    cachedPrefixShare: 0.25,
    batchableShare: 0.5,
    inferredFields: ["avgInputTokens", "avgOutputTokens"],
  };
}

describe("TEST 12: manual workload validation", () => {
  it("accepts valid workloads from 1 up to 10 lines", () => {
    const single = workloadSchema.safeParse([makeValidLine("w1")]);
    expect(single.success).toBe(true);

    const tenLines = Array.from({ length: 10 }, (_, idx) =>
      makeValidLine(`w-${idx + 1}`),
    );
    const maxValid = workloadSchema.safeParse(tenLines);
    expect(maxValid.success).toBe(true);
  });

  it("rejects invalid shares, negative amounts, out-of-bounds tokens/requests, and unknown inferredFields", () => {
    expect(
      workloadSchema.safeParse([
        { ...makeValidLine(), cachedPrefixShare: -0.01 },
      ]).success,
    ).toBe(false);

    expect(
      workloadSchema.safeParse([{ ...makeValidLine(), batchableShare: 1.01 }])
        .success,
    ).toBe(false);

    expect(
      workloadSchema.safeParse([{ ...makeValidLine(), requestsPerMonth: -1 }])
        .success,
    ).toBe(false);

    expect(
      workloadSchema.safeParse([
        { ...makeValidLine(), requestsPerMonth: MAX_REQUESTS_PER_MONTH + 1 },
      ]).success,
    ).toBe(false);

    expect(
      workloadSchema.safeParse([
        { ...makeValidLine(), avgInputTokens: MAX_AVG_INPUT_TOKENS + 1 },
      ]).success,
    ).toBe(false);

    expect(
      workloadSchema.safeParse([
        { ...makeValidLine(), avgOutputTokens: MAX_AVG_OUTPUT_TOKENS + 1 },
      ]).success,
    ).toBe(false);

    expect(
      workloadSchema.safeParse([
        { ...makeValidLine(), inferredFields: ["notARealField"] },
      ]).success,
    ).toBe(false);

    expect(
      workloadSchema.safeParse([
        { ...makeValidLine(), label: "x".repeat(81) },
      ]).success,
    ).toBe(false);
  });

  it("rejects duplicate line IDs, empty array, more than 10 lines, and unknown modelId when catalog enforced", () => {
    expect(workloadSchema.safeParse([]).success).toBe(false);

    const dupes = [makeValidLine("dup"), makeValidLine("dup")];
    expect(workloadSchema.safeParse(dupes).success).toBe(false);

    const eleven = Array.from({ length: 11 }, (_, idx) =>
      makeValidLine(`w-${idx + 1}`),
    );
    expect(workloadSchema.safeParse(eleven).success).toBe(false);

    const catalogAware = createWorkloadSchema(["big", "mid"]);
    expect(
      catalogAware.safeParse([makeValidLine("w1")]).success,
    ).toBe(true);
    expect(
      catalogAware.safeParse([{ ...makeValidLine("w1"), modelId: "unknown" }])
        .success,
    ).toBe(false);
  });
});
