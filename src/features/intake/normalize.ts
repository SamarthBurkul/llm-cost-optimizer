import { getModelById } from "@/data/catalog";
import {
  TASK_DEFAULTS,
  createDraftLineId,
  type DraftWorkloadLine,
} from "@/features/workload/defaults";
import {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_LABEL_LENGTH,
  MAX_REQUESTS_PER_MONTH,
  MAX_WORKLOAD_LINES,
} from "@/features/workload/schema";
import type { IntakeOutput } from "@/lib/validation/intake-schema";
import type {
  QualityRequirement,
  TaskType,
  WorkloadInferredField,
} from "@/types/workload";

export interface NormalizedIntakeResult {
  lines: DraftWorkloadLine[];
  assumptions: string[];
  adjustments: string[];
}

function clampAndRecord(
  value: number,
  min: number,
  max: number,
  label: string,
  lineIdx: number,
  adjustments: string[],
): number {
  if (value < min) {
    adjustments.push(
      `Workload ${lineIdx + 1}: ${label} clamped from ${value} to ${min}.`,
    );
    return min;
  }
  if (value > max) {
    adjustments.push(
      `Workload ${lineIdx + 1}: ${label} clamped from ${value} to ${max}.`,
    );
    return max;
  }
  return value;
}

export function normalizeIntake(
  parsed: IntakeOutput,
  knownModelCheck: (id: string) => boolean = (id) => Boolean(getModelById(id)),
): NormalizedIntakeResult {
  const adjustments: string[] = [];
  const assumptions = [...parsed.assumptions];
  const capped = parsed.lines.slice(0, MAX_WORKLOAD_LINES);

  if (parsed.lines.length > MAX_WORKLOAD_LINES) {
    adjustments.push(
      `Trimmed extracted workloads from ${parsed.lines.length} to maximum ${MAX_WORKLOAD_LINES}.`,
    );
  }

  const lines: DraftWorkloadLine[] = capped.map((raw, idx) => {
    const inferredSet = new Set<WorkloadInferredField>(raw.inferredFields);

    let taskType: TaskType;
    if (raw.taskType !== null) {
      taskType = raw.taskType;
    } else {
      taskType = "chat";
      inferredSet.add("taskType");
    }

    const defaults = TASK_DEFAULTS[taskType];

    let quality: QualityRequirement;
    if (raw.quality !== null) {
      quality = raw.quality;
    } else {
      quality = "good_enough";
      inferredSet.add("quality");
    }

    let modelId = "";
    let needsModelReview = false;
    if (raw.modelId !== null && knownModelCheck(raw.modelId)) {
      modelId = raw.modelId;
    } else if (raw.modelId !== null) {
      modelId = "";
      needsModelReview = true;
      inferredSet.add("modelId");
      adjustments.push(
        `Workload ${idx + 1}: unrecognized model "${raw.modelId}" was cleared for manual selection.`,
      );
    } else {
      needsModelReview = true;
      inferredSet.add("modelId");
    }

    const requestsPerMonth: number | "" =
      raw.requestsPerMonth !== null
        ? clampAndRecord(
            Math.round(raw.requestsPerMonth),
            0,
            MAX_REQUESTS_PER_MONTH,
            "monthly requests",
            idx,
            adjustments,
          )
        : (inferredSet.add("requestsPerMonth"), "");

    const avgInputTokens =
      raw.avgInputTokens !== null
        ? clampAndRecord(
            Math.round(raw.avgInputTokens),
            0,
            MAX_AVG_INPUT_TOKENS,
            "avg input tokens",
            idx,
            adjustments,
          )
        : (inferredSet.add("avgInputTokens"), defaults.avgInputTokens);

    const avgOutputTokens =
      raw.avgOutputTokens !== null
        ? clampAndRecord(
            Math.round(raw.avgOutputTokens),
            0,
            MAX_AVG_OUTPUT_TOKENS,
            "avg output tokens",
            idx,
            adjustments,
          )
        : (inferredSet.add("avgOutputTokens"), defaults.avgOutputTokens);

    const cachedPrefixShare =
      raw.cachedPrefixShare !== null
        ? clampAndRecord(
            raw.cachedPrefixShare,
            0,
            1,
            "cached prefix share",
            idx,
            adjustments,
          )
        : (inferredSet.add("cachedPrefixShare"), defaults.cachedPrefixShare);

    const batchableShare =
      raw.batchableShare !== null
        ? clampAndRecord(
            raw.batchableShare,
            0,
            1,
            "batch-eligible share",
            idx,
            adjustments,
          )
        : (inferredSet.add("batchableShare"), defaults.batchableShare);

    const label =
      raw.label !== null ? raw.label.slice(0, MAX_LABEL_LENGTH) : "";

    return {
      id: createDraftLineId(idx + 1),
      label,
      modelId,
      requestsPerMonth,
      avgInputTokens,
      avgOutputTokens,
      taskType,
      quality,
      cachedPrefixShare,
      batchableShare,
      inferredFields: Array.from(inferredSet),
      ...(needsModelReview ? { needsModelReview: true } : {}),
    };
  });

  return {
    lines,
    assumptions,
    adjustments,
  };
}
