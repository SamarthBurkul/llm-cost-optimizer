import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  InvalidInputError,
  UnknownModelError,
  calculateReport,
  classifySavings,
} from "@/features/cost-engine/calculator";
import {
  bigModel,
  catalogBigMid,
  catalogFull,
  midModel,
  smallModel,
} from "@/features/cost-engine/__fixtures__/catalog";
import type { Catalog } from "@/types/pricing";
import { LEVER_KEYS } from "@/types/report";
import { TASK_TYPES, type WorkloadLine } from "@/types/workload";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    modelId: "big",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    quality: "frontier",
    cachedPrefixShare: 0,
    batchableShare: 0,
    ...overrides,
  };
}

function sumLevers(levers: Record<(typeof LEVER_KEYS)[number], number>): number {
  return LEVER_KEYS.reduce((acc, key) => acc + levers[key], 0);
}

describe("cost-engine calculator", () => {
  it("TEST 1: frontier requirement keeps current frontier model and applies committed discount", () => {
    const report = calculateReport(
      [makeLine({ modelId: "big", taskType: "chat", quality: "frontier" })],
      catalogFull,
    );
    const line = report.lines[0];

    expect(line.baselineMonthly).toBeCloseTo(3500, 8);
    expect(line.finalMonthly).toBeCloseTo(2800, 8);
    expect(line.levers.committed).toBeCloseTo(700, 8);
    expect(line.levers.downgrade).toBe(0);
    expect(line.levers.routing).toBe(0);
    expect(line.plan.kind).toBe("keep");
    expect(line.plan.segments).toEqual([{ modelId: "big", share: 1 }]);
    expect(line.qualityStatus).toBe("meets_requirement");
  });

  it("TEST 2: quality-compliant downgrade recommends mid for good_enough chat", () => {
    const report = calculateReport(
      [makeLine({ modelId: "big", taskType: "chat", quality: "good_enough" })],
      catalogFull,
    );
    const line = report.lines[0];

    expect(line.plan.kind).toBe("downgrade");
    expect(line.plan.segments).toEqual([{ modelId: "mid", share: 1 }]);
    expect(line.finalMonthly).toBeCloseTo(560, 8);
    expect(line.levers.downgrade).toBeCloseTo(2800, 8);
    expect(line.levers.committed).toBeCloseTo(140, 8);
    expect(line.qualityStatus).toBe("meets_requirement");
  });

  it("TEST 3: cheapest eligible model selects small for classification_extraction", () => {
    const report = calculateReport(
      [
        makeLine({
          modelId: "big",
          taskType: "classification_extraction",
          quality: "cheapest",
        }),
      ],
      catalogFull,
    );
    const line = report.lines[0];

    expect(line.plan.kind).toBe("downgrade");
    expect(line.plan.segments).toEqual([{ modelId: "small", share: 1 }]);
    expect(line.finalMonthly).toBeCloseTo(56, 8);
    expect(line.levers.downgrade).toBeCloseTo(3430, 8);
    expect(line.levers.committed).toBeCloseTo(14, 8);
  });

  it("TEST 4: unsuitable not_recommended model is excluded from agentic", () => {
    const report = calculateReport(
      [makeLine({ modelId: "big", taskType: "agentic", quality: "cheapest" })],
      catalogFull,
      { allowLowerTierRouting: true },
    );
    const line = report.lines[0];

    expect(line.plan.kind).toBe("downgrade");
    expect(line.plan.segments).toEqual([{ modelId: "mid", share: 1 }]);
    expect(line.plan.segments.some((s) => s.modelId === "small")).toBe(false);
    expect(line.topOptions.some((o) => o.modelId === "small")).toBe(false);
    expect(line.conditionalRouting).toBeUndefined();
  });

  it("TEST 5: stacking cache and batch discounts on big", () => {
    const report = calculateReport(
      [
        makeLine({
          modelId: "big",
          taskType: "chat",
          quality: "frontier",
          cachedPrefixShare: 0.6,
          batchableShare: 0.4,
        }),
      ],
      catalogFull,
    );
    const line = report.lines[0];

    expect(line.levers.caching).toBeCloseTo(942, 8);
    expect(line.levers.batch).toBeCloseTo(511.6, 8);
    expect(line.levers.committed).toBeCloseTo(409.28, 8);
    expect(line.finalMonthly).toBeCloseTo(1637.12, 8);
    expect(sumLevers(line.levers)).toBeCloseTo(
      line.baselineMonthly - line.finalMonthly,
      8,
    );
  });

  it("TEST 6: non-stacking cache and batch discounts on mid (catalogBigMid)", () => {
    const report = calculateReport(
      [
        makeLine({
          modelId: "mid",
          taskType: "chat",
          quality: "good_enough",
          cachedPrefixShare: 0.5,
          batchableShare: 0.5,
        }),
      ],
      catalogBigMid,
    );
    const line = report.lines[0];

    expect(line.levers.caching).toBeCloseTo(162, 8);
    expect(line.levers.batch).toBeCloseTo(94, 8);
    expect(line.levers.committed).toBeCloseTo(88.8, 8);
    expect(line.finalMonthly).toBeCloseTo(355.2, 8);
    expect(line.notes.some((n) => n.includes("do not stack"))).toBe(true);
  });

  it("TEST 7: lower-tier routing is conditional by default and requires_validation when enabled", () => {
    const workload = makeLine({
      modelId: "mid",
      taskType: "chat",
      quality: "good_enough",
      cachedPrefixShare: 0.5,
      batchableShare: 0.5,
    });

    const defaultReport = calculateReport([workload], catalogFull);
    const defaultLine = defaultReport.lines[0];

    expect(defaultLine.plan.kind).toBe("keep");
    expect(defaultLine.plan.segments).toEqual([{ modelId: "mid", share: 1 }]);
    expect(defaultLine.finalMonthly).toBeCloseTo(355.2, 8);
    expect(defaultLine.qualityStatus).toBe("meets_requirement");
    expect(defaultLine.conditionalRouting).toBeDefined();
    expect(defaultLine.conditionalRouting?.targetModelId).toBe("small");
    expect(defaultLine.conditionalRouting?.trafficShare).toBeCloseTo(0.5, 8);
    expect(defaultLine.conditionalRouting?.estimatedMonthly).toBeCloseTo(
      205.6,
      8,
    );

    const routingReport = calculateReport([workload], catalogFull, {
      allowLowerTierRouting: true,
    });
    const routingLine = routingReport.lines[0];

    expect(routingLine.plan.kind).toBe("routing");
    expect(routingLine.plan.segments).toEqual([
      { modelId: "small", share: 0.5 },
      { modelId: "mid", share: 0.5 },
    ]);
    expect(routingLine.qualityStatus).toBe("requires_validation");
    expect(routingLine.levers.routing).toBeCloseTo(315, 8);
    expect(routingLine.levers.caching).toBeCloseTo(81, 8);
    expect(routingLine.levers.batch).toBeCloseTo(47, 8);
    expect(routingLine.levers.committed).toBeCloseTo(51.4, 8);
    expect(routingLine.finalMonthly).toBeCloseTo(205.6, 8);
    expect(sumLevers(routingLine.levers)).toBeCloseTo(
      routingLine.baselineMonthly - routingLine.finalMonthly,
      8,
    );
  });

  it("TEST 8: already-efficient setup sets alreadyEfficient and zero technical savings", () => {
    const report = calculateReport(
      [
        makeLine({
          modelId: "small",
          taskType: "classification_extraction",
          quality: "cheapest",
        }),
      ],
      catalogFull,
    );
    const line = report.lines[0];

    expect(line.plan.kind).toBe("keep");
    expect(line.technicalSavings).toBeCloseTo(0, 8);
    expect(report.technicalSavings).toBeCloseTo(0, 8);
    expect(report.alreadyEfficient).toBe(true);
    expect(line.levers.committed).toBeCloseTo(14, 8);
    expect(line.finalMonthly).toBeCloseTo(56, 8);
  });

  it("TEST 9: classifySavings handles threshold boundaries accurately", () => {
    expect(classifySavings(49.99)).toBe("low");
    expect(classifySavings(50)).toBe("moderate");
    expect(classifySavings(1000)).toBe("moderate");
    expect(classifySavings(1000.01)).toBe("high");
  });

  it("TEST 10: signed savings regression preserves negative model-change contribution", () => {
    const tiers = Object.fromEntries(
      TASK_TYPES.map((task) => [
        task,
        { tier: "strong" as const, sourceUrl: "https://example.invalid/signed" },
      ]),
    );
    const signedCatalog: Catalog = {
      version: "synthetic-signed-v1",
      models: [
        {
          id: "cur",
          provider: "alpha",
          displayName: "Current",
          sizeClass: "mid",
          inputPerM: 1,
          outputPerM: 0,
          pricingCheckedOn: "2026-01-01",
          sourceUrl: "https://example.invalid/cur",
        },
        {
          id: "alt",
          provider: "alpha",
          displayName: "Alternative",
          sizeClass: "mid",
          inputPerM: 2,
          outputPerM: 0,
          cache: { readPerM: 0.1, writePerM: 0.1 },
          pricingCheckedOn: "2026-01-01",
          sourceUrl: "https://example.invalid/alt",
        },
      ],
      tiers: { cur: tiers, alt: tiers },
    };

    const report = calculateReport(
      [
        makeLine({
          modelId: "cur",
          requestsPerMonth: 100_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 0,
          taskType: "chat",
          quality: "good_enough",
          cachedPrefixShare: 1,
          batchableShare: 0,
        }),
      ],
      signedCatalog,
    );
    const line = report.lines[0];

    expect(line.baselineMonthly).toBeCloseTo(200, 8);
    expect(line.plan.kind).toBe("downgrade");
    expect(line.plan.segments).toEqual([{ modelId: "alt", share: 1 }]);
    expect(line.levers.downgrade).toBeCloseTo(-200, 8);
    expect(line.levers.caching).toBeCloseTo(380, 8);
    expect(line.levers.batch).toBeCloseTo(0, 8);
    expect(line.levers.committed).toBeCloseTo(4, 8);
    expect(line.finalMonthly).toBeCloseTo(16, 8);
    expect(line.savings).toBeCloseTo(184, 8);
    expect(sumLevers(line.levers)).toBeCloseTo(
      line.baselineMonthly - line.finalMonthly,
      8,
    );

    const modelChangeStep = line.steps.find((s) => s.id === "model_change");
    expect(modelChangeStep?.saving).toBeCloseTo(-200, 8);
    expect(
      line.notes.some((n) => n.includes("higher list price")),
    ).toBe(true);
  });

  it("TEST 11: determinism, immutability, zero requests, error handling, and safety", () => {
    const line = makeLine({
      modelId: "big",
      cachedPrefixShare: 0.4,
      batchableShare: 0.3,
      quality: "good_enough",
    });
    const inputCopy = structuredClone([line]);
    const catalogCopy = structuredClone(catalogFull);
    const assumptionsCopy = structuredClone(DEFAULT_ASSUMPTIONS);

    const r1 = calculateReport(inputCopy, catalogCopy, assumptionsCopy);
    const r2 = calculateReport(inputCopy, catalogCopy, assumptionsCopy);

    expect(r1).toEqual(r2);
    expect(inputCopy).toEqual([line]);
    expect(catalogCopy).toEqual(catalogFull);
    expect(assumptionsCopy).toEqual(DEFAULT_ASSUMPTIONS);

    for (const res of r1.lines) {
      const shareSum = res.plan.segments.reduce((acc, s) => acc + s.share, 0);
      expect(shareSum).toBeCloseTo(1, 10);
    }

    const zeroReport = calculateReport(
      [makeLine({ requestsPerMonth: 0, quality: "good_enough" })],
      catalogFull,
    );
    expect(zeroReport.baselineMonthly).toBe(0);
    expect(zeroReport.finalMonthly).toBe(0);
    expect(zeroReport.monthlySavings).toBe(0);
    expect(zeroReport.optimizationPct).toBe(0);
    expect(Number.isNaN(zeroReport.finalMonthly)).toBe(false);

    const largeReport = calculateReport(
      [
        makeLine({
          requestsPerMonth: 10_000_000_000,
          avgInputTokens: 2_000_000,
          avgOutputTokens: 500_000,
        }),
      ],
      catalogFull,
    );
    expect(Number.isFinite(largeReport.baselineMonthly)).toBe(true);
    expect(Number.isFinite(largeReport.finalMonthly)).toBe(true);

    expect(() =>
      calculateReport([makeLine({ modelId: "does-not-exist" })], catalogFull),
    ).toThrow(UnknownModelError);

    expect(() =>
      calculateReport([makeLine()], {
        ...catalogFull,
        models: [{ ...bigModel, inputPerM: -1 }, midModel, smallModel],
      }),
    ).toThrow(InvalidInputError);

    expect(() =>
      calculateReport([makeLine()], catalogFull, { committedDiscount: 1.5 }),
    ).toThrow(InvalidInputError);

    expect(() =>
      calculateReport([makeLine()], catalogFull, {
        cacheHitRate: Number.NaN,
      }),
    ).toThrow(InvalidInputError);

    expect(() =>
      calculateReport([makeLine()], catalogFull, {
        lowSavingsUsd: 500,
        highSavingsUsd: 100,
      }),
    ).toThrow(InvalidInputError);

    // Current model below quality requirement is exposed honestly
    const belowReq = calculateReport(
      [makeLine({ modelId: "small", taskType: "agentic", quality: "cheapest" })],
      catalogFull,
    );
    expect(belowReq.lines[0].qualityStatus).toBe("current_below_requirement");
    expect(belowReq.lines[0].currentOption.modelId).toBe("small");
    expect(belowReq.lines[0].topOptions.some((o) => o.modelId === "small")).toBe(
      false,
    );
  });

  it("multi-line aggregation sums totals, levers, and annual savings accurately", () => {
    const report = calculateReport(
      [
        makeLine({
          id: "l1",
          modelId: "big",
          taskType: "chat",
          quality: "frontier",
        }),
        makeLine({
          id: "l2",
          modelId: "big",
          taskType: "chat",
          quality: "good_enough",
        }),
      ],
      catalogFull,
    );

    expect(report.lines).toHaveLength(2);
    expect(report.baselineMonthly).toBeCloseTo(7000, 8);
    expect(report.finalMonthly).toBeCloseTo(3360, 8);
    expect(report.monthlySavings).toBeCloseTo(3640, 8);
    expect(report.annualSavings).toBeCloseTo(3640 * 12, 8);
    expect(report.levers.downgrade).toBeCloseTo(2800, 8);
    expect(report.levers.committed).toBeCloseTo(840, 8);
    expect(report.technicalSavings).toBeCloseTo(2800, 8);
    expect(report.optimizationPct).toBeCloseTo(2800 / 7000, 8);
    expect(report.verdict).toBe("high");
    expect(report.alreadyEfficient).toBe(false);
    expect(report.pricingVersion).toBe(catalogFull.version);
    expect(sumLevers(report.levers)).toBeCloseTo(report.monthlySavings, 8);
  });
});
