import type { QualityRequirement, TaskType } from "./workload";

export const QUALITY_TIERS = [
  "frontier",
  "strong",
  "efficient",
  "not_recommended",
] as const;

export type QualityTier = (typeof QUALITY_TIERS)[number];

export const TIER_RANK: Record<QualityTier, number> = {
  frontier: 3,
  strong: 2,
  efficient: 1,
  not_recommended: 0,
};

export const MIN_RANK: Record<QualityRequirement, number> = {
  frontier: 3,
  good_enough: 2,
  cheapest: 1,
};

export type SizeClass = "flagship" | "mid" | "small";

export interface CachePricing {
  readPerM: number;
  writePerM: number;
  minTokens?: number;
}

export interface LongContextPricing {
  thresholdInputTokens: number;
  inputPerM: number;
  outputPerM: number;
  cache?: CachePricing;
}

export interface ModelPricing {
  id: string;
  provider: string;
  displayName: string;
  sizeClass: SizeClass;
  inputPerM: number;
  outputPerM: number;
  cache?: CachePricing;
  batchDiscount?: number;
  batchStacksWithCache?: boolean;
  longContext?: LongContextPricing;
  limitations?: string[];
  pricingCheckedOn: string;
  sourceUrl: string;
}

export interface TierPlacement {
  tier: QualityTier;
  sourceUrl: string;
  note?: string;
  judgment?: string;
}

export type TierTable = Record<string, Partial<Record<TaskType, TierPlacement>>>;

export interface Catalog {
  version: string;
  models: ModelPricing[];
  tiers: TierTable;
}

export interface Assumptions {
  committedDiscount: number;
  cacheHitRate: number;
  routingEasyShare: Record<TaskType, number>;
  allowLowerTierRouting: boolean;
  highSavingsUsd: number;
  lowSavingsUsd: number;
  efficientPct: number;
}
