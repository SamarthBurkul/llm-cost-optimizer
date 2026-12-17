import type { Assumptions, QualityTier } from "./pricing";

export const LEVER_KEYS = [
  "downgrade",
  "routing",
  "caching",
  "batch",
  "committed",
] as const;

export type LeverKey = (typeof LEVER_KEYS)[number];

export type Levers = Record<LeverKey, number>;

export interface CalcStep {
  id: string;
  label: string;
  formula: string;
  inputs: Record<string, number | string>;
  before: number;
  after: number;
  saving: number;
}

export interface ModelOption {
  modelId: string;
  finalMonthly: number;
  tier: QualityTier;
  isCurrent: boolean;
  crossProvider: boolean;
  tradeoff: string;
}

export type QualityStatus =
  | "meets_requirement"
  | "requires_validation"
  | "current_below_requirement";

export type PlanKind = "keep" | "downgrade" | "routing";

export interface AllocationSegment {
  modelId: string;
  share: number;
}

export interface LinePlan {
  kind: PlanKind;
  segments: AllocationSegment[];
}

export interface ConditionalRouting {
  targetModelId: string;
  trafficShare: number;
  estimatedMonthly: number;
  caveat: string;
}

export interface LineResult {
  lineId: string;
  baselineMonthly: number;
  finalMonthly: number;
  savings: number;
  technicalSavings: number;
  levers: Levers;
  plan: LinePlan;
  qualityStatus: QualityStatus;
  conditionalRouting?: ConditionalRouting;
  steps: CalcStep[];
  topOptions: ModelOption[];
  currentOption: ModelOption;
  reason: string;
  notes: string[];
}

export type SavingsVerdict = "high" | "moderate" | "low";

export interface Report {
  lines: LineResult[];
  baselineMonthly: number;
  finalMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  technicalSavings: number;
  optimizationPct: number;
  levers: Levers;
  verdict: SavingsVerdict;
  alreadyEfficient: boolean;
  assumptions: Assumptions;
  pricingVersion: string;
}
