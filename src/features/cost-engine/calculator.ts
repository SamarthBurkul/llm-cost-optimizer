import {
  MIN_RANK,
  TIER_RANK,
  type Assumptions,
  type CachePricing,
  type Catalog,
  type ModelPricing,
  type QualityTier,
  type SizeClass,
} from "@/types/pricing";
import {
  LEVER_KEYS,
  type AllocationSegment,
  type CalcStep,
  type ConditionalRouting,
  type Levers,
  type LineResult,
  type ModelOption,
  type PlanKind,
  type QualityStatus,
  type Report,
  type SavingsVerdict,
} from "@/types/report";
import { TASK_TYPES, type TaskType, type WorkloadLine } from "@/types/workload";

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  committedDiscount: 0.2,
  cacheHitRate: 0.9,
  routingEasyShare: {
    classification_extraction: 0.7,
    chat: 0.5,
    summarisation: 0.5,
    rag_qa: 0.4,
    code_generation: 0.2,
    agentic: 0.1,
  },
  allowLowerTierRouting: false,
  highSavingsUsd: 1000,
  lowSavingsUsd: 50,
  efficientPct: 0.05,
};

export class UnknownModelError extends Error {
  readonly modelId: string;

  constructor(modelId: string) {
    super(`Unknown model ID: "${modelId}"`);
    this.name = "UnknownModelError";
    this.modelId = modelId;
  }
}

export class InvalidInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidInputError";
  }
}

const SIZE_ORDER: Record<SizeClass, number> = {
  flagship: 3,
  mid: 2,
  small: 1,
};

const PLAN_PRIORITY: Record<PlanKind, number> = {
  keep: 0,
  downgrade: 1,
  routing: 2,
};

const RELATIVE_TIE_TOLERANCE = 1e-9;

interface SegmentEvaluation {
  model: ModelPricing;
  share: number;
  listMonthly: number;
  afterCacheMonthly: number;
  afterBatchMonthly: number;
  nonStackingHit: boolean;
  belowMinCacheTokens?: { cachedTokens: number; minTokens: number };
  usedLongContext: boolean;
}

interface CandidatePlan {
  kind: PlanKind;
  primaryTargetId: string;
  segments: AllocationSegment[];
  segmentEvals: SegmentEvaluation[];
  listMonthly: number;
  afterCacheMonthly: number;
  afterBatchMonthly: number;
  finalMonthly: number;
  targetTier: QualityTier;
  isLowerTierRouting: boolean;
  easyShare: number;
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new InvalidInputError(`${label} must be a non-negative finite number.`);
  }
}

function assertFraction(value: number, label: string): void {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    throw new InvalidInputError(`${label} must be a finite number between 0 and 1.`);
  }
}

function resolveAndValidateAssumptions(
  overrides?: Partial<Assumptions>,
): Assumptions {
  const merged: Assumptions = {
    committedDiscount:
      overrides?.committedDiscount ?? DEFAULT_ASSUMPTIONS.committedDiscount,
    cacheHitRate: overrides?.cacheHitRate ?? DEFAULT_ASSUMPTIONS.cacheHitRate,
    allowLowerTierRouting:
      overrides?.allowLowerTierRouting ??
      DEFAULT_ASSUMPTIONS.allowLowerTierRouting,
    highSavingsUsd:
      overrides?.highSavingsUsd ?? DEFAULT_ASSUMPTIONS.highSavingsUsd,
    lowSavingsUsd: overrides?.lowSavingsUsd ?? DEFAULT_ASSUMPTIONS.lowSavingsUsd,
    efficientPct: overrides?.efficientPct ?? DEFAULT_ASSUMPTIONS.efficientPct,
    routingEasyShare: {
      ...DEFAULT_ASSUMPTIONS.routingEasyShare,
      ...(overrides?.routingEasyShare ?? {}),
    },
  };

  assertFraction(merged.committedDiscount, "committedDiscount");
  assertFraction(merged.cacheHitRate, "cacheHitRate");
  assertFraction(merged.efficientPct, "efficientPct");
  assertNonNegativeFinite(merged.highSavingsUsd, "highSavingsUsd");
  assertNonNegativeFinite(merged.lowSavingsUsd, "lowSavingsUsd");
  if (merged.lowSavingsUsd > merged.highSavingsUsd) {
    throw new InvalidInputError(
      "lowSavingsUsd must not exceed highSavingsUsd.",
    );
  }
  if (typeof merged.allowLowerTierRouting !== "boolean") {
    throw new InvalidInputError("allowLowerTierRouting must be a boolean.");
  }

  for (const task of TASK_TYPES) {
    assertFraction(merged.routingEasyShare[task], `routingEasyShare.${task}`);
  }

  return merged;
}

function validateAndIndexCatalog(
  catalog: Catalog,
): Map<string, ModelPricing> {
  if (!catalog || !Array.isArray(catalog.models) || catalog.models.length === 0) {
    throw new InvalidInputError("Catalog must contain at least one model.");
  }
  const index = new Map<string, ModelPricing>();
  for (const model of catalog.models) {
    if (!model.id || typeof model.id !== "string") {
      throw new InvalidInputError("Every catalog model must have a valid id.");
    }
    if (index.has(model.id)) {
      throw new InvalidInputError(`Duplicate catalog model id: "${model.id}".`);
    }
    assertNonNegativeFinite(model.inputPerM, `model.${model.id}.inputPerM`);
    assertNonNegativeFinite(model.outputPerM, `model.${model.id}.outputPerM`);
    if (model.cache !== undefined) {
      assertNonNegativeFinite(
        model.cache.readPerM,
        `model.${model.id}.cache.readPerM`,
      );
      assertNonNegativeFinite(
        model.cache.writePerM,
        `model.${model.id}.cache.writePerM`,
      );
      if (model.cache.minTokens !== undefined) {
        assertNonNegativeFinite(
          model.cache.minTokens,
          `model.${model.id}.cache.minTokens`,
        );
      }
    }
    if (model.longContext !== undefined) {
      assertNonNegativeFinite(
        model.longContext.thresholdInputTokens,
        `model.${model.id}.longContext.thresholdInputTokens`,
      );
      assertNonNegativeFinite(
        model.longContext.inputPerM,
        `model.${model.id}.longContext.inputPerM`,
      );
      assertNonNegativeFinite(
        model.longContext.outputPerM,
        `model.${model.id}.longContext.outputPerM`,
      );
      if (model.longContext.cache !== undefined) {
        assertNonNegativeFinite(
          model.longContext.cache.readPerM,
          `model.${model.id}.longContext.cache.readPerM`,
        );
        assertNonNegativeFinite(
          model.longContext.cache.writePerM,
          `model.${model.id}.longContext.cache.writePerM`,
        );
        if (model.longContext.cache.minTokens !== undefined) {
          assertNonNegativeFinite(
            model.longContext.cache.minTokens,
            `model.${model.id}.longContext.cache.minTokens`,
          );
        }
      }
    }
    if (model.batchDiscount !== undefined) {
      assertFraction(
        model.batchDiscount,
        `model.${model.id}.batchDiscount`,
      );
    }
    index.set(model.id, model);
  }
  return index;
}

function validateLine(line: WorkloadLine): void {
  if (!line || typeof line.id !== "string" || line.id.length === 0) {
    throw new InvalidInputError("Workload line must have a non-empty id.");
  }
  assertNonNegativeFinite(
    line.requestsPerMonth,
    `line.${line.id}.requestsPerMonth`,
  );
  assertNonNegativeFinite(
    line.avgInputTokens,
    `line.${line.id}.avgInputTokens`,
  );
  assertNonNegativeFinite(
    line.avgOutputTokens,
    `line.${line.id}.avgOutputTokens`,
  );
  assertFraction(
    line.cachedPrefixShare,
    `line.${line.id}.cachedPrefixShare`,
  );
  assertFraction(line.batchableShare, `line.${line.id}.batchableShare`);
}

function getTier(
  catalog: Catalog,
  modelId: string,
  taskType: TaskType,
): QualityTier {
  return catalog.tiers[modelId]?.[taskType]?.tier ?? "not_recommended";
}

interface EffectiveRates {
  inputPerM: number;
  outputPerM: number;
  cache?: CachePricing;
  usedLongContext: boolean;
}

function resolveEffectiveRates(
  model: ModelPricing,
  avgInputTokens: number,
): EffectiveRates {
  if (
    model.longContext !== undefined &&
    avgInputTokens > model.longContext.thresholdInputTokens
  ) {
    return {
      inputPerM: model.longContext.inputPerM,
      outputPerM: model.longContext.outputPerM,
      cache: model.longContext.cache ?? model.cache,
      usedLongContext: true,
    };
  }
  return {
    inputPerM: model.inputPerM,
    outputPerM: model.outputPerM,
    cache: model.cache,
    usedLongContext: false,
  };
}

function evaluateSegment(
  model: ModelPricing,
  line: WorkloadLine,
  share: number,
  assumptions: Assumptions,
): SegmentEvaluation {
  const rates = resolveEffectiveRates(model, line.avgInputTokens);
  const listUnit =
    line.avgInputTokens * rates.inputPerM +
    line.avgOutputTokens * rates.outputPerM;

  let afterCacheUnit = listUnit;
  let belowMinCacheTokens: { cachedTokens: number; minTokens: number } | undefined;
  let cacheApplied = false;

  if (rates.cache !== undefined && line.cachedPrefixShare > 0) {
    const cachedTokens = line.avgInputTokens * line.cachedPrefixShare;
    if (
      rates.cache.minTokens !== undefined &&
      cachedTokens < rates.cache.minTokens
    ) {
      belowMinCacheTokens = {
        cachedTokens,
        minTokens: rates.cache.minTokens,
      };
    } else {
      const cacheCostUnit =
        (line.avgInputTokens - cachedTokens) * rates.inputPerM +
        cachedTokens *
          (assumptions.cacheHitRate * rates.cache.readPerM +
            (1 - assumptions.cacheHitRate) * rates.cache.writePerM) +
        line.avgOutputTokens * rates.outputPerM;
      afterCacheUnit = Math.min(listUnit, cacheCostUnit);
      cacheApplied = true;
    }
  }

  let afterBatchUnit = afterCacheUnit;
  const hasBatch =
    model.batchDiscount !== undefined &&
    model.batchDiscount > 0 &&
    line.batchableShare > 0;

  if (hasBatch) {
    const batchDiscount = model.batchDiscount as number;
    const batchOptionUnit = model.batchStacksWithCache
      ? afterCacheUnit * (1 - batchDiscount)
      : Math.min(listUnit * (1 - batchDiscount), afterCacheUnit);
    afterBatchUnit =
      (1 - line.batchableShare) * afterCacheUnit +
      line.batchableShare * batchOptionUnit;
  }

  const nonStackingHit = Boolean(
    cacheApplied && hasBatch && !model.batchStacksWithCache,
  );

  const factor = (line.requestsPerMonth * share) / 1_000_000;
  const listMonthly = listUnit * factor;
  const afterCacheMonthly = afterCacheUnit * factor;
  const afterBatchMonthly = afterBatchUnit * factor;

  if (
    !Number.isFinite(listMonthly) ||
    !Number.isFinite(afterCacheMonthly) ||
    !Number.isFinite(afterBatchMonthly)
  ) {
    throw new InvalidInputError(
      `Workload cost overflowed finite numeric bounds on line "${line.id}".`,
    );
  }

  return {
    model,
    share,
    listMonthly,
    afterCacheMonthly,
    afterBatchMonthly,
    nonStackingHit,
    ...(belowMinCacheTokens ? { belowMinCacheTokens } : {}),
    usedLongContext: rates.usedLongContext,
  };
}

function buildPlan(
  kind: PlanKind,
  primaryTargetId: string,
  targetTier: QualityTier,
  segmentEvals: SegmentEvaluation[],
  committedDiscount: number,
  isLowerTierRouting: boolean,
  easyShare: number,
): CandidatePlan {
  let listMonthly = 0;
  let afterCacheMonthly = 0;
  let afterBatchMonthly = 0;
  const segments: AllocationSegment[] = [];

  for (const seg of segmentEvals) {
    listMonthly += seg.listMonthly;
    afterCacheMonthly += seg.afterCacheMonthly;
    afterBatchMonthly += seg.afterBatchMonthly;
    segments.push({ modelId: seg.model.id, share: seg.share });
  }

  const finalMonthly = afterBatchMonthly * (1 - committedDiscount);

  return {
    kind,
    primaryTargetId,
    segments,
    segmentEvals,
    listMonthly,
    afterCacheMonthly,
    afterBatchMonthly,
    finalMonthly,
    targetTier,
    isLowerTierRouting,
    easyShare,
  };
}

function isBetterCandidate(
  candidate: CandidatePlan,
  incumbent: CandidatePlan,
): boolean {
  const tol =
    RELATIVE_TIE_TOLERANCE *
    Math.max(1, incumbent.finalMonthly, candidate.finalMonthly);
  if (candidate.finalMonthly < incumbent.finalMonthly - tol) {
    return true;
  }
  if (Math.abs(candidate.finalMonthly - incumbent.finalMonthly) <= tol) {
    const prioDiff =
      PLAN_PRIORITY[candidate.kind] - PLAN_PRIORITY[incumbent.kind];
    if (prioDiff !== 0) {
      return prioDiff < 0;
    }
    return candidate.primaryTargetId < incumbent.primaryTargetId;
  }
  return false;
}

function describeTradeoff(
  model: ModelPricing,
  currentModel: ModelPricing,
  tier: QualityTier,
  finalMonthly: number,
  currentFinalMonthly: number,
): string {
  if (model.id === currentModel.id) {
    return "Current baseline model";
  }
  const parts: string[] = [`${tier} tier`];
  if (finalMonthly < currentFinalMonthly) {
    parts.push("lower monthly cost");
  } else if (finalMonthly > currentFinalMonthly) {
    parts.push("higher monthly cost");
  } else {
    parts.push("equal monthly cost");
  }
  if (model.provider !== currentModel.provider) {
    parts.push(`cross-provider (${model.provider})`);
  }
  return parts.join("; ");
}

function buildSteps(
  line: WorkloadLine,
  currentModel: ModelPricing,
  baselineRates: EffectiveRates,
  baselineMonthly: number,
  selected: CandidatePlan,
  assumptions: Assumptions,
  modelChange: number,
  caching: number,
  batch: number,
  committed: number,
): CalcStep[] {
  const steps: CalcStep[] = [
    {
      id: "baseline",
      label: "Baseline list spend",
      formula:
        "requestsPerMonth * (avgInputTokens * inputPerM + avgOutputTokens * outputPerM) / 1,000,000",
      inputs: {
        modelId: currentModel.id,
        requestsPerMonth: line.requestsPerMonth,
        avgInputTokens: line.avgInputTokens,
        avgOutputTokens: line.avgOutputTokens,
        inputPerM: baselineRates.inputPerM,
        outputPerM: baselineRates.outputPerM,
      },
      before: baselineMonthly,
      after: baselineMonthly,
      saving: 0,
    },
  ];

  if (selected.kind === "downgrade") {
    steps.push({
      id: "model_change",
      label: `Switch full workload to ${selected.primaryTargetId}`,
      formula: "baselineMonthly - targetListMonthly",
      inputs: {
        fromModelId: currentModel.id,
        toModelId: selected.primaryTargetId,
        requestsPerMonth: line.requestsPerMonth,
      },
      before: baselineMonthly,
      after: selected.listMonthly,
      saving: modelChange,
    });
  } else if (selected.kind === "routing") {
    steps.push({
      id: "model_change",
      label: `Route ${Math.round(selected.easyShare * 100)}% of requests to ${selected.primaryTargetId}`,
      formula:
        "baselineMonthly - (easyShare * targetListMonthly + (1 - easyShare) * currentListMonthly)",
      inputs: {
        currentModelId: currentModel.id,
        targetModelId: selected.primaryTargetId,
        easyShare: selected.easyShare,
      },
      before: baselineMonthly,
      after: selected.listMonthly,
      saving: modelChange,
    });
  }

  steps.push(
    {
      id: "caching",
      label: "Prompt caching",
      formula:
        "listMonthly - afterCacheMonthly (hitRate * cacheRead + (1 - hitRate) * cacheWrite on cachedPrefixShare)",
      inputs: {
        cachedPrefixShare: line.cachedPrefixShare,
        cacheHitRate: assumptions.cacheHitRate,
      },
      before: selected.listMonthly,
      after: selected.afterCacheMonthly,
      saving: caching,
    },
    {
      id: "batch",
      label: "Batch processing",
      formula:
        "afterCacheMonthly - ((1 - batchableShare) * afterCacheMonthly + batchableShare * batchOptionMonthly)",
      inputs: {
        batchableShare: line.batchableShare,
      },
      before: selected.afterCacheMonthly,
      after: selected.afterBatchMonthly,
      saving: batch,
    },
    {
      id: "committed",
      label: "Meterline committed capacity",
      formula: "afterBatchMonthly * committedDiscount",
      inputs: {
        committedDiscount: assumptions.committedDiscount,
      },
      before: selected.afterBatchMonthly,
      after: selected.finalMonthly,
      saving: committed,
    },
  );

  return steps;
}

function buildReasonAndNotes(
  line: WorkloadLine,
  currentModel: ModelPricing,
  currentTier: QualityTier,
  selected: CandidatePlan,
  qualityStatus: QualityStatus,
  eligibleOptions: ModelOption[],
  assumptions: Assumptions,
  modelChange: number,
  caching: number,
  conditionalRouting?: ConditionalRouting,
): { reason: string; notes: string[] } {
  const notes: string[] = [];

  if (qualityStatus === "current_below_requirement") {
    notes.push(
      `Current model "${currentModel.id}" (${currentTier}) is below the selected "${line.quality}" quality requirement for ${line.taskType}.`,
    );
  }

  const hasCrossProvider = selected.segmentEvals.some(
    (s) => s.model.provider !== currentModel.provider,
  );
  if (hasCrossProvider) {
    notes.push(
      `Cross-provider switch from ${currentModel.provider} requires prompt/API migration verification.`,
    );
  }

  if (qualityStatus === "requires_validation") {
    notes.push(
      "Lower-tier routing assumes easy requests can be handled accurately; run representative workload evaluation before production rollout.",
    );
  }

  if (conditionalRouting) {
    notes.push(conditionalRouting.caveat);
  }

  if (caching > 0) {
    notes.push(
      `Caching estimates assume an illustrative ${Math.round(assumptions.cacheHitRate * 100)}% cache hit rate.`,
    );
  }

  if (selected.segmentEvals.some((s) => s.nonStackingHit)) {
    notes.push(
      "Batch and cache discounts do not stack on this model; the engine selects the lower effective discount per batchable segment.",
    );
  }

  for (const seg of selected.segmentEvals) {
    if (seg.belowMinCacheTokens) {
      notes.push(
        `Prompt caching disabled on "${seg.model.id}": cached prefix (${Math.round(seg.belowMinCacheTokens.cachedTokens)} tokens) is below the ${seg.belowMinCacheTokens.minTokens}-token minimum.`,
      );
    }
    if (seg.usedLongContext && seg.model.longContext) {
      notes.push(
        `Long-context pricing tier applied on "${seg.model.id}" (avgInputTokens > ${seg.model.longContext.thresholdInputTokens.toLocaleString("en-US")}).`,
      );
    }
  }

  const seenLimitations = new Set<string>();
  for (const seg of selected.segmentEvals) {
    for (const lim of seg.model.limitations ?? []) {
      if (!seenLimitations.has(lim)) {
        seenLimitations.add(lim);
        notes.push(lim);
      }
    }
  }

  if (modelChange < -RELATIVE_TIE_TOLERANCE) {
    notes.push(
      `Selected model "${selected.primaryTargetId}" has a higher list price (+$${Math.abs(modelChange).toFixed(2)}/mo) than "${currentModel.id}", but wins on lower effective cost after caching/batching.`,
    );
  }

  notes.push(
    `Includes the illustrative Meterline ${Math.round(assumptions.committedDiscount * 100)}% committed-capacity assumption applied after technical levers (not a verified provider rate).`,
  );

  let reason: string;
  if (qualityStatus === "current_below_requirement") {
    const compliantAlt = eligibleOptions.find((o) => !o.isCurrent);
    reason = compliantAlt
      ? `Current model "${currentModel.id}" (${currentTier}) does not meet the "${line.quality}" quality requirement; keeping it avoids a cost increase, while "${compliantAlt.modelId}" (${compliantAlt.tier}) is the lowest-cost compliant option.`
      : `Current model "${currentModel.id}" (${currentTier}) does not meet the "${line.quality}" quality requirement and no compliant alternative is available in the catalog.`;
  } else if (selected.kind === "keep") {
    reason =
      eligibleOptions.length <= 1
        ? `Keep "${currentModel.id}" as the only model meeting the "${line.quality}" quality requirement for ${line.taskType}.`
        : `Keep "${currentModel.id}" because no quality-compliant alternative reduces effective monthly cost.`;
  } else if (selected.kind === "downgrade") {
    reason =
      modelChange < -RELATIVE_TIE_TOLERANCE
        ? `Switch full workload from "${currentModel.id}" to "${selected.primaryTargetId}" (${selected.targetTier}): higher initial list cost is outweighed by caching/batch discounts.`
        : `Switch full workload from "${currentModel.id}" to "${selected.primaryTargetId}" (${selected.targetTier}) for lower effective monthly spend.`;
  } else {
    reason = `Route ${Math.round(selected.easyShare * 100)}% of ${line.taskType} traffic to "${selected.primaryTargetId}" (${selected.targetTier}) and keep ${Math.round((1 - selected.easyShare) * 100)}% on "${currentModel.id}"; representative workload evaluation is required.`;
  }

  return { reason, notes };
}

function evaluateLine(
  line: WorkloadLine,
  catalog: Catalog,
  modelIndex: Map<string, ModelPricing>,
  assumptions: Assumptions,
): LineResult {
  validateLine(line);

  const currentModel = modelIndex.get(line.modelId);
  if (!currentModel) {
    throw new UnknownModelError(line.modelId);
  }

  const currentTier = getTier(catalog, currentModel.id, line.taskType);
  const currentRank = TIER_RANK[currentTier];
  const requiredRank = MIN_RANK[line.quality];
  const currentBelowRequirement = currentRank < requiredRank;

  const baselineRates = resolveEffectiveRates(currentModel, line.avgInputTokens);
  const baselineMonthly =
    (line.requestsPerMonth *
      (line.avgInputTokens * baselineRates.inputPerM +
        line.avgOutputTokens * baselineRates.outputPerM)) /
    1_000_000;

  if (!Number.isFinite(baselineMonthly)) {
    throw new InvalidInputError(
      `Baseline monthly cost overflowed on line "${line.id}".`,
    );
  }

  const currentSeg = evaluateSegment(currentModel, line, 1, assumptions);
  const keepPlan = buildPlan(
    "keep",
    currentModel.id,
    currentTier,
    [currentSeg],
    assumptions.committedDiscount,
    false,
    0,
  );

  const primaryCandidates: CandidatePlan[] = [];
  const conditionalCandidates: CandidatePlan[] = [];
  const eligibleFullPlans: Array<{
    model: ModelPricing;
    tier: QualityTier;
    finalMonthly: number;
  }> = [];

  if (!currentBelowRequirement) {
    eligibleFullPlans.push({
      model: currentModel,
      tier: currentTier,
      finalMonthly: keepPlan.finalMonthly,
    });
  }

  for (const model of catalog.models) {
    const tier = getTier(catalog, model.id, line.taskType);
    const rank = TIER_RANK[tier];

    if (model.id === currentModel.id) {
      continue;
    }

    if (rank >= requiredRank) {
      const seg = evaluateSegment(model, line, 1, assumptions);
      const plan = buildPlan(
        "downgrade",
        model.id,
        tier,
        [seg],
        assumptions.committedDiscount,
        false,
        0,
      );
      primaryCandidates.push(plan);
      eligibleFullPlans.push({
        model,
        tier,
        finalMonthly: plan.finalMonthly,
      });
    }

    const easyShare = assumptions.routingEasyShare[line.taskType];
    const isSmallerCandidate =
      SIZE_ORDER[model.sizeClass] < SIZE_ORDER[currentModel.sizeClass] ||
      rank < currentRank;
    if (
      line.quality !== "frontier" &&
      rank > 0 &&
      isSmallerCandidate &&
      easyShare > 0
    ) {
      const segs: SegmentEvaluation[] = [
        evaluateSegment(model, line, easyShare, assumptions),
      ];
      if (1 - easyShare > 0) {
        segs.push(evaluateSegment(currentModel, line, 1 - easyShare, assumptions));
      }
      const isLowerTier = rank < requiredRank;
      const routePlan = buildPlan(
        "routing",
        model.id,
        tier,
        segs,
        assumptions.committedDiscount,
        isLowerTier,
        easyShare,
      );

      if (!isLowerTier || assumptions.allowLowerTierRouting) {
        primaryCandidates.push(routePlan);
      } else {
        conditionalCandidates.push(routePlan);
      }
    }
  }

  let selected = keepPlan;
  for (const candidate of primaryCandidates) {
    const benefitOverKeep = keepPlan.finalMonthly - candidate.finalMonthly;
    const keepTol =
      RELATIVE_TIE_TOLERANCE *
      Math.max(1, keepPlan.finalMonthly, candidate.finalMonthly);
    if (benefitOverKeep <= keepTol) {
      continue;
    }
    if (isBetterCandidate(candidate, selected)) {
      selected = candidate;
    }
  }

  let conditionalRouting: ConditionalRouting | undefined;
  if (!assumptions.allowLowerTierRouting && conditionalCandidates.length > 0) {
    let bestConditional = conditionalCandidates[0];
    for (let i = 1; i < conditionalCandidates.length; i += 1) {
      if (isBetterCandidate(conditionalCandidates[i], bestConditional)) {
        bestConditional = conditionalCandidates[i];
      }
    }
    const selTol =
      RELATIVE_TIE_TOLERANCE *
      Math.max(1, selected.finalMonthly, bestConditional.finalMonthly);
    if (bestConditional.finalMonthly < selected.finalMonthly - selTol) {
      conditionalRouting = {
        targetModelId: bestConditional.primaryTargetId,
        trafficShare: bestConditional.easyShare,
        estimatedMonthly: bestConditional.finalMonthly,
        caveat: `Conditional estimate: routing ${Math.round(bestConditional.easyShare * 100)}% of ${line.taskType} traffic to "${bestConditional.primaryTargetId}" (${bestConditional.targetTier}) lowers monthly spend to $${bestConditional.finalMonthly.toFixed(2)}, but is below the "${line.quality}" tier and requires representative workload evaluation.`,
      };
    }
  }

  const qualityStatus: QualityStatus = currentBelowRequirement
    ? "current_below_requirement"
    : selected.kind === "routing" && selected.isLowerTierRouting
      ? "requires_validation"
      : "meets_requirement";

  const modelChange = baselineMonthly - selected.listMonthly;
  const caching = selected.listMonthly - selected.afterCacheMonthly;
  const batch = selected.afterCacheMonthly - selected.afterBatchMonthly;
  const committed = selected.afterBatchMonthly - selected.finalMonthly;

  const levers: Levers = {
    downgrade: selected.kind === "downgrade" ? modelChange : 0,
    routing: selected.kind === "routing" ? modelChange : 0,
    caching,
    batch,
    committed,
  };

  const savings = baselineMonthly - selected.finalMonthly;
  const technicalSavings = savings - committed;

  eligibleFullPlans.sort((a, b) => {
    const tol =
      RELATIVE_TIE_TOLERANCE * Math.max(1, a.finalMonthly, b.finalMonthly);
    if (Math.abs(a.finalMonthly - b.finalMonthly) > tol) {
      return a.finalMonthly - b.finalMonthly;
    }
    if (a.model.id === currentModel.id) return -1;
    if (b.model.id === currentModel.id) return 1;
    return a.model.id < b.model.id ? -1 : a.model.id > b.model.id ? 1 : 0;
  });

  const topOptions: ModelOption[] = eligibleFullPlans
    .slice(0, 3)
    .map((opt) => ({
      modelId: opt.model.id,
      finalMonthly: opt.finalMonthly,
      tier: opt.tier,
      isCurrent: opt.model.id === currentModel.id,
      crossProvider: opt.model.provider !== currentModel.provider,
      tradeoff: describeTradeoff(
        opt.model,
        currentModel,
        opt.tier,
        opt.finalMonthly,
        keepPlan.finalMonthly,
      ),
    }));

  const currentOption: ModelOption = {
    modelId: currentModel.id,
    finalMonthly: keepPlan.finalMonthly,
    tier: currentTier,
    isCurrent: true,
    crossProvider: false,
    tradeoff: currentBelowRequirement
      ? `Current baseline model (${currentTier}; below ${line.quality})`
      : "Current baseline model",
  };

  const steps = buildSteps(
    line,
    currentModel,
    baselineRates,
    baselineMonthly,
    selected,
    assumptions,
    modelChange,
    caching,
    batch,
    committed,
  );

  const { reason, notes } = buildReasonAndNotes(
    line,
    currentModel,
    currentTier,
    selected,
    qualityStatus,
    topOptions,
    assumptions,
    modelChange,
    caching,
    conditionalRouting,
  );

  return {
    lineId: line.id,
    baselineMonthly,
    finalMonthly: selected.finalMonthly,
    savings,
    technicalSavings,
    levers,
    plan: {
      kind: selected.kind,
      segments: selected.segments,
    },
    qualityStatus,
    ...(conditionalRouting ? { conditionalRouting } : {}),
    steps,
    topOptions,
    currentOption,
    reason,
    notes,
  };
}

export function classifySavings(
  monthlySavings: number,
  assumptions: Pick<Assumptions, "highSavingsUsd" | "lowSavingsUsd"> = DEFAULT_ASSUMPTIONS,
): SavingsVerdict {
  assertNonNegativeFinite(assumptions.highSavingsUsd, "highSavingsUsd");
  assertNonNegativeFinite(assumptions.lowSavingsUsd, "lowSavingsUsd");
  if (typeof monthlySavings !== "number" || !Number.isFinite(monthlySavings)) {
    throw new InvalidInputError("monthlySavings must be a finite number.");
  }

  if (monthlySavings > assumptions.highSavingsUsd) {
    return "high";
  }
  if (monthlySavings < assumptions.lowSavingsUsd) {
    return "low";
  }
  return "moderate";
}

export function calculateReport(
  lines: readonly WorkloadLine[],
  catalog: Catalog,
  assumptions?: Partial<Assumptions>,
): Report {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new InvalidInputError("At least one workload line is required.");
  }

  const resolvedAssumptions = resolveAndValidateAssumptions(assumptions);
  const modelIndex = validateAndIndexCatalog(catalog);

  const lineResults: LineResult[] = lines.map((line) =>
    evaluateLine(line, catalog, modelIndex, resolvedAssumptions),
  );

  let baselineMonthly = 0;
  let finalMonthly = 0;
  const levers: Levers = {
    downgrade: 0,
    routing: 0,
    caching: 0,
    batch: 0,
    committed: 0,
  };

  for (const res of lineResults) {
    baselineMonthly += res.baselineMonthly;
    finalMonthly += res.finalMonthly;
    for (const key of LEVER_KEYS) {
      levers[key] += res.levers[key];
    }
  }

  const monthlySavings = baselineMonthly - finalMonthly;
  const annualSavings = monthlySavings * 12;
  const technicalSavings = monthlySavings - levers.committed;
  const optimizationPct =
    baselineMonthly > 0 ? technicalSavings / baselineMonthly : 0;
  const alreadyEfficient = optimizationPct < resolvedAssumptions.efficientPct;
  const verdict = classifySavings(monthlySavings, resolvedAssumptions);

  return {
    lines: lineResults,
    baselineMonthly,
    finalMonthly,
    monthlySavings,
    annualSavings,
    technicalSavings,
    optimizationPct,
    levers,
    verdict,
    alreadyEfficient,
    assumptions: resolvedAssumptions,
    pricingVersion: catalog.version,
  };
}
