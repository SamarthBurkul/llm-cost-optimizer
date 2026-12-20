import { PRODUCTION_CATALOG, getModelById } from "@/data/catalog";
import type {
  QualityRequirement,
  TaskType,
  WorkloadInferredField,
  WorkloadLine,
} from "@/types/workload";

export interface TaskDefaultProfile {
  avgInputTokens: number;
  avgOutputTokens: number;
  cachedPrefixShare: number;
  batchableShare: number;
}

/**
 * Engineering assumptions for initial task defaults (not measured workload facts).
 */
export const TASK_DEFAULTS: Record<TaskType, TaskDefaultProfile> = {
  chat: {
    avgInputTokens: 1200,
    avgOutputTokens: 300,
    cachedPrefixShare: 0.5,
    batchableShare: 0,
  },
  classification_extraction: {
    avgInputTokens: 400,
    avgOutputTokens: 30,
    cachedPrefixShare: 0.6,
    batchableShare: 0.8,
  },
  summarisation: {
    avgInputTokens: 3000,
    avgOutputTokens: 400,
    cachedPrefixShare: 0.1,
    batchableShare: 0.5,
  },
  code_generation: {
    avgInputTokens: 1500,
    avgOutputTokens: 600,
    cachedPrefixShare: 0.3,
    batchableShare: 0,
  },
  rag_qa: {
    avgInputTokens: 3500,
    avgOutputTokens: 350,
    cachedPrefixShare: 0.3,
    batchableShare: 0.1,
  },
  agentic: {
    avgInputTokens: 4000,
    avgOutputTokens: 800,
    cachedPrefixShare: 0.6,
    batchableShare: 0,
  },
};

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic: "Agentic / Multi-step",
};

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const PROVIDER_LABELS: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  together: "Together AI (Open-Weight)",
};

export const FIELD_LABELS: Record<WorkloadInferredField, string> = {
  label: "Label",
  modelId: "Model",
  requestsPerMonth: "Monthly requests",
  avgInputTokens: "Avg input tokens",
  avgOutputTokens: "Avg output tokens",
  taskType: "Task type",
  quality: "Quality requirement",
  cachedPrefixShare: "Repeated-prefix share",
  batchableShare: "Batch-eligible share",
};

/**
 * Editable form representation where numeric fields may be blank (`""`)
 * while the user is editing, preventing silent coercion to `0`.
 */
export interface DraftWorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number | "";
  avgInputTokens: number | "";
  avgOutputTokens: number | "";
  taskType: TaskType;
  quality: QualityRequirement;
  cachedPrefixShare: number | "";
  batchableShare: number | "";
  inferredFields: WorkloadInferredField[];
  needsModelReview?: boolean;
}

export interface DraftFormValues {
  lines: DraftWorkloadLine[];
}

export function createDraftLineId(index = 1): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `wl-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `wl-${index}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankDraftLine(
  taskType: TaskType = "chat",
  id = createDraftLineId(),
): DraftWorkloadLine {
  const defaults = TASK_DEFAULTS[taskType];
  return {
    id,
    label: "",
    modelId: "",
    requestsPerMonth: "",
    avgInputTokens: defaults.avgInputTokens,
    avgOutputTokens: defaults.avgOutputTokens,
    taskType,
    quality: "good_enough",
    cachedPrefixShare: defaults.cachedPrefixShare,
    batchableShare: defaults.batchableShare,
    inferredFields: [
      "avgInputTokens",
      "avgOutputTokens",
      "quality",
      "cachedPrefixShare",
      "batchableShare",
    ],
  };
}

/**
 * Assignment example using actual model IDs from PRODUCTION_CATALOG.
 * Token counts and prefix shares are clearly marked as inferred assumptions.
 */
export const ASSIGNMENT_EXAMPLE_LINES: DraftWorkloadLine[] = [
  {
    id: "example-support-chat",
    label: "Support chatbot (repeated system prompt)",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 350,
    taskType: "chat",
    quality: "good_enough",
    cachedPrefixShare: 0.65,
    batchableShare: 0,
    inferredFields: ["avgInputTokens", "avgOutputTokens", "cachedPrefixShare"],
  },
  {
    id: "example-ticket-classification",
    label: "Nightly ticket classification (200k/night × 30)",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 6_000_000,
    avgInputTokens: 400,
    avgOutputTokens: 30,
    taskType: "classification_extraction",
    quality: "cheapest",
    cachedPrefixShare: 0.6,
    batchableShare: 1,
    inferredFields: ["modelId", "avgInputTokens", "avgOutputTokens", "cachedPrefixShare"],
  },
];

export const ASSIGNMENT_EXAMPLE_PROMPT =
  "We run a customer support chatbot on OpenAI's flagship model with about 40,000 conversations a month and a long repeated system prompt; good enough quality is fine. We also classify 200,000 support tickets every night — all of that can run in batch on the cheapest model that works.";

export function getGroupedCatalogModels() {
  const groups = new Map<string, typeof PRODUCTION_CATALOG.models>();
  for (const model of PRODUCTION_CATALOG.models) {
    const existing = groups.get(model.provider) ?? [];
    existing.push(model);
    groups.set(model.provider, existing);
  }
  return Array.from(groups.entries()).map(([provider, models]) => ({
    provider,
    label: PROVIDER_LABELS[provider] ?? provider,
    models,
  }));
}

export function sanitizeDraftLineModel(
  line: DraftWorkloadLine,
): DraftWorkloadLine {
  if (line.modelId === "") {
    return line;
  }
  if (!getModelById(line.modelId)) {
    return {
      ...line,
      modelId: "",
      needsModelReview: true,
    };
  }
  return line;
}

export function draftLineToWorkloadCandidate(
  line: DraftWorkloadLine,
): Record<string, unknown> {
  return {
    id: line.id,
    ...(line.label.trim().length > 0 ? { label: line.label.trim() } : {}),
    modelId: line.modelId.trim(),
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    quality: line.quality,
    cachedPrefixShare: line.cachedPrefixShare,
    batchableShare: line.batchableShare,
    ...(line.inferredFields.length > 0
      ? { inferredFields: line.inferredFields }
      : {}),
  };
}

export function workloadLinesToDraft(
  lines: readonly WorkloadLine[],
): DraftWorkloadLine[] {
  return lines.map((line) => ({
    id: line.id,
    label: line.label ?? "",
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    quality: line.quality,
    cachedPrefixShare: line.cachedPrefixShare,
    batchableShare: line.batchableShare,
    inferredFields: (line.inferredFields ?? []).filter(
      (f): f is WorkloadInferredField => f in FIELD_LABELS,
    ),
  }));
}
