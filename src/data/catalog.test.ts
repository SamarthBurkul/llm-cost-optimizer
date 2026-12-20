import { describe, expect, it } from "vitest";
import {
  PRODUCTION_CATALOG,
  PROVIDERS,
  getModelById,
  getModelsByProvider,
  listModelIds,
} from "@/data/catalog";
import { calculateReport } from "@/features/cost-engine/calculator";
import type { Catalog } from "@/types/pricing";
import { LEVER_KEYS } from "@/types/report";
import { TASK_TYPES, type WorkloadLine } from "@/types/workload";

const REQUIRED_PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;

describe("production catalog integrity", () => {
  it("represents all 6 required provider groups and exports consistent helpers", () => {
    for (const provider of REQUIRED_PROVIDERS) {
      expect(PROVIDERS).toContain(provider);
      expect(getModelsByProvider(provider).length).toBeGreaterThanOrEqual(2);
    }
    expect(listModelIds()).toHaveLength(PRODUCTION_CATALOG.models.length);
    expect(getModelById("gpt-6.2-sol")?.provider).toBe("openai");
    expect(getModelById("non-existent-model")).toBeUndefined();
  });

  it("has unique model IDs and excludes synthetic fixture models", () => {
    const ids = PRODUCTION_CATALOG.models.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const syntheticId of ["big", "mid", "small", "cur", "alt"]) {
      expect(ids).not.toContain(syntheticId);
    }
  });

  it("has finite non-negative prices, valid discounts, source URLs, and verification dates", () => {
    for (const model of PRODUCTION_CATALOG.models) {
      expect(Number.isFinite(model.inputPerM)).toBe(true);
      expect(model.inputPerM).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(model.outputPerM)).toBe(true);
      expect(model.outputPerM).toBeGreaterThanOrEqual(0);

      if (model.cache) {
        expect(Number.isFinite(model.cache.readPerM)).toBe(true);
        expect(model.cache.readPerM).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(model.cache.writePerM)).toBe(true);
        expect(model.cache.writePerM).toBeGreaterThanOrEqual(0);
        if (model.cache.minTokens !== undefined) {
          expect(model.cache.minTokens).toBeGreaterThan(0);
        }
      }

      if (model.batchDiscount !== undefined) {
        expect(model.batchDiscount).toBeGreaterThanOrEqual(0);
        expect(model.batchDiscount).toBeLessThanOrEqual(1);
      }

      expect(model.sourceUrl).toMatch(/^https:\/\//);
      expect(model.pricingCheckedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("provides complete task-specific quality placements for every model", () => {
    for (const model of PRODUCTION_CATALOG.models) {
      const modelTiers = PRODUCTION_CATALOG.tiers[model.id];
      expect(modelTiers).toBeDefined();
      for (const task of TASK_TYPES) {
        const placement = modelTiers?.[task];
        expect(placement).toBeDefined();
        expect(placement?.sourceUrl).toMatch(/^https:\/\//);
      }
    }
  });

  it("does not invent unsupported batch or caching discounts", () => {
    expect(getModelById("deepseek-v4-pro")?.batchDiscount).toBeUndefined();
    expect(getModelById("deepseek-flash")?.batchDiscount).toBeUndefined();
    expect(getModelById("Qwen/Qwen3.5-9B")?.cache).toBeUndefined();
    expect(getModelById("Qwen/Qwen3.5-9B")?.batchDiscount).toBeUndefined();
    expect(getModelById("mistral-small-2603")?.cache).toBeUndefined();
    expect(getModelById("ministral-3b-2512")?.cache).toBeUndefined();
    expect(getModelById("mistral-large-4")?.batchStacksWithCache).toBe(false);
  });

  it("integrates cleanly with calculateReport on production catalog entries", () => {
    const workload: WorkloadLine = {
      id: "prod-1",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "chat",
      quality: "frontier",
      cachedPrefixShare: 0,
      batchableShare: 0,
    };

    const report = calculateReport([workload], PRODUCTION_CATALOG);
    const line = report.lines[0];

    // Independently computed: 100k * (2000 * 8 + 500 * 40) / 1e6 = 100k * 36000 / 1e6 = $3,600
    expect(line.baselineMonthly).toBeCloseTo(3600, 8);
    expect(Number.isFinite(line.finalMonthly)).toBe(true);
    expect(report.pricingVersion).toBe(PRODUCTION_CATALOG.version);

    const leverSum = LEVER_KEYS.reduce((acc, key) => acc + line.levers[key], 0);
    expect(leverSum).toBeCloseTo(line.baselineMonthly - line.finalMonthly, 8);
  });
});

describe("pricing contract regression checks", () => {
  it("matches reference baseline and commitment-only calculation ($900 -> $720)", () => {
    const solOnly: Catalog = {
      version: "ref-check-v1",
      models: [getModelById("gpt-6.2-sol")!],
      tiers: {
        "gpt-6.2-sol": PRODUCTION_CATALOG.tiers["gpt-6.2-sol"],
      },
    };

    const report = calculateReport(
      [
        {
          id: "ref-1",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 100_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 500,
          taskType: "chat",
          quality: "good_enough",
          cachedPrefixShare: 0,
          batchableShare: 0,
        },
      ],
      solOnly,
    );

    const line = report.lines[0];
    expect(line.baselineMonthly).toBeCloseTo(900, 8);
    expect(line.finalMonthly).toBeCloseTo(720, 8);
    expect(line.savings).toBeCloseTo(180, 8);
    expect(line.levers.committed).toBeCloseTo(180, 8);
  });

  it("matches reference stackable cache + batch + commitment calculation ($1800 -> $1468 -> $1101 -> $880.80)", () => {
    const solOnly: Catalog = {
      version: "ref-check-v2",
      models: [getModelById("gpt-6.2-sol")!],
      tiers: {
        "gpt-6.2-sol": PRODUCTION_CATALOG.tiers["gpt-6.2-sol"],
      },
    };

    const report = calculateReport(
      [
        {
          id: "ref-2",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 100_000,
          avgInputTokens: 4_000,
          avgOutputTokens: 1_000,
          taskType: "chat",
          quality: "good_enough",
          cachedPrefixShare: 0.5, // 2,000 reusable prefix tokens (>= 1,024 minimum)
          batchableShare: 0.5,
        },
      ],
      solOnly,
    );

    const line = report.lines[0];
    // Baseline: 100k * (4000*2 + 1000*10) / 1e6 = $1,800
    // Cache: 100k * (2000*2 + 2000*(0.9*0.1 + 0.1*2.5) + 1000*10) / 1e6 = $1,468 (saving $332)
    // Batch (50% of traffic at 50% off, stackable): 0.5*1468 + 0.5*734 = $1,101 (saving $367)
    // Committed (20% off): 1101 * 0.8 = $880.80 (saving $220.20)
    expect(line.baselineMonthly).toBeCloseTo(1800, 8);
    expect(line.levers.caching).toBeCloseTo(332, 8);
    expect(line.levers.batch).toBeCloseTo(367, 8);
    expect(line.levers.committed).toBeCloseTo(220.2, 8);
    expect(line.finalMonthly).toBeCloseTo(880.8, 8);
    expect(line.savings).toBeCloseTo(919.2, 8);
  });

  it("disables caching when cached prefix is below model minTokens", () => {
    const solOnly: Catalog = {
      version: "min-cache-test",
      models: [getModelById("gpt-6.2-sol")!],
      tiers: {
        "gpt-6.2-sol": PRODUCTION_CATALOG.tiers["gpt-6.2-sol"],
      },
    };

    const report = calculateReport(
      [
        {
          id: "below-min",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 100_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 500,
          taskType: "chat",
          quality: "good_enough",
          cachedPrefixShare: 0.4, // 800 tokens < 1,024 minimum
          batchableShare: 0,
        },
      ],
      solOnly,
    );

    const line = report.lines[0];
    expect(line.levers.caching).toBe(0);
    expect(
      line.notes.some((n) => n.includes("below the 1024-token minimum")),
    ).toBe(true);
  });

  it("applies long-context pricing band strictly above thresholdInputTokens", () => {
    const haikuOnly: Catalog = {
      version: "long-ctx-test",
      models: [getModelById("claude-haiku-5-5")!],
      tiers: {
        "claude-haiku-5-5": PRODUCTION_CATALOG.tiers["claude-haiku-5-5"],
      },
    };

    const atThreshold = calculateReport(
      [
        {
          id: "at-100k",
          modelId: "claude-haiku-5-5",
          requestsPerMonth: 1_000,
          avgInputTokens: 100_000,
          avgOutputTokens: 1_000,
          taskType: "classification_extraction",
          quality: "cheapest",
          cachedPrefixShare: 0,
          batchableShare: 0,
        },
      ],
      haikuOnly,
    );
    // 1000 * (100000*0.10 + 1000*0.50) / 1e6 = $10.50
    expect(atThreshold.lines[0].baselineMonthly).toBeCloseTo(10.5, 8);

    const aboveThreshold = calculateReport(
      [
        {
          id: "over-100k",
          modelId: "claude-haiku-5-5",
          requestsPerMonth: 1_000,
          avgInputTokens: 100_001,
          avgOutputTokens: 1_000,
          taskType: "classification_extraction",
          quality: "cheapest",
          cachedPrefixShare: 0,
          batchableShare: 0,
        },
      ],
      haikuOnly,
    );
    // 1000 * (100001*0.50 + 1000*2.50) / 1e6 = $52.5005
    expect(aboveThreshold.lines[0].baselineMonthly).toBeCloseTo(52.5005, 8);
    expect(
      aboveThreshold.lines[0].notes.some((n) =>
        n.includes("Long-context pricing tier applied"),
      ),
    ).toBe(true);
  });
});
