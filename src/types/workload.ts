export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "good_enough",
  "cheapest",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const WORKLOAD_INFERRED_FIELDS = [
  "label",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "quality",
  "cachedPrefixShare",
  "batchableShare",
] as const;

export type WorkloadInferredField = (typeof WORKLOAD_INFERRED_FIELDS)[number];

export interface WorkloadLine {
  id: string;
  label?: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  cachedPrefixShare: number;
  batchableShare: number;
  inferredFields?: string[];
}
