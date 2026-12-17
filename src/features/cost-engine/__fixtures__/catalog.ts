/**
 * FIXTURE ONLY — synthetic prices, not actual provider data.
 */

import type { Catalog, ModelPricing, TierPlacement } from "@/types/pricing";
import { TASK_TYPES, type TaskType } from "@/types/workload";

const FIXTURE_NOTE = "FIXTURE ONLY — synthetic prices, not actual provider data.";

function allTasksTier(
  tier: TierPlacement["tier"],
): Record<TaskType, TierPlacement> {
  return Object.fromEntries(
    TASK_TYPES.map((task) => [
      task,
      {
        tier,
        sourceUrl: "https://example.invalid/synthetic-fixture",
        note: FIXTURE_NOTE,
      },
    ]),
  ) as Record<TaskType, TierPlacement>;
}

export const bigModel: ModelPricing = {
  id: "big",
  provider: "alpha",
  displayName: "Synthetic Big",
  sizeClass: "flagship",
  inputPerM: 10,
  outputPerM: 30,
  cache: { readPerM: 1, writePerM: 12.5 },
  batchDiscount: 0.5,
  batchStacksWithCache: true,
  pricingCheckedOn: "2026-01-01",
  sourceUrl: "https://example.invalid/synthetic-big",
};

export const midModel: ModelPricing = {
  id: "mid",
  provider: "alpha",
  displayName: "Synthetic Mid",
  sizeClass: "mid",
  inputPerM: 2,
  outputPerM: 6,
  cache: { readPerM: 0.2, writePerM: 2 },
  batchDiscount: 0.5,
  batchStacksWithCache: false,
  pricingCheckedOn: "2026-01-01",
  sourceUrl: "https://example.invalid/synthetic-mid",
};

export const smallModel: ModelPricing = {
  id: "small",
  provider: "beta",
  displayName: "Synthetic Small",
  sizeClass: "small",
  inputPerM: 0.2,
  outputPerM: 0.6,
  pricingCheckedOn: "2026-01-01",
  sourceUrl: "https://example.invalid/synthetic-small",
};

const smallTiers: Record<TaskType, TierPlacement> = {
  chat: {
    tier: "efficient",
    sourceUrl: "https://example.invalid/synthetic-fixture",
    note: FIXTURE_NOTE,
  },
  classification_extraction: {
    tier: "efficient",
    sourceUrl: "https://example.invalid/synthetic-fixture",
    note: FIXTURE_NOTE,
  },
  summarisation: {
    tier: "efficient",
    sourceUrl: "https://example.invalid/synthetic-fixture",
    note: FIXTURE_NOTE,
  },
  rag_qa: {
    tier: "efficient",
    sourceUrl: "https://example.invalid/synthetic-fixture",
    note: FIXTURE_NOTE,
  },
  code_generation: {
    tier: "not_recommended",
    sourceUrl: "https://example.invalid/synthetic-fixture",
    note: FIXTURE_NOTE,
  },
  agentic: {
    tier: "not_recommended",
    sourceUrl: "https://example.invalid/synthetic-fixture",
    note: FIXTURE_NOTE,
  },
};

export const catalogFull: Catalog = {
  version: "synthetic-fixture-v1",
  models: [bigModel, midModel, smallModel],
  tiers: {
    big: allTasksTier("frontier"),
    mid: allTasksTier("strong"),
    small: smallTiers,
  },
};

export const catalogBigMid: Catalog = {
  version: "synthetic-fixture-big-mid-v1",
  models: [bigModel, midModel],
  tiers: {
    big: allTasksTier("frontier"),
    mid: allTasksTier("strong"),
  },
};
