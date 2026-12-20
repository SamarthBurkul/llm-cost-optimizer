import { z } from "zod";
import { getModelById } from "@/data/catalog";
import {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_LABEL_LENGTH,
  MAX_REQUESTS_PER_MONTH,
  MAX_WORKLOAD_LINES,
} from "@/features/workload/schema";
import type { DraftFormValues, DraftWorkloadLine } from "@/features/workload/defaults";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WORKLOAD_INFERRED_FIELDS,
} from "@/types/workload";

export const DRAFT_STORAGE_KEY = "spendlens:workload:v1";
export const DRAFT_STORAGE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const optionalNumberField = (max: number) =>
  z.union([z.literal(""), z.number().finite().min(0).max(max)]);

const draftLineSchema = z.object({
  id: z.string().min(1).max(100),
  label: z.string().max(MAX_LABEL_LENGTH).default(""),
  modelId: z.string().max(120).default(""),
  requestsPerMonth: optionalNumberField(MAX_REQUESTS_PER_MONTH).default(""),
  avgInputTokens: optionalNumberField(MAX_AVG_INPUT_TOKENS).default(""),
  avgOutputTokens: optionalNumberField(MAX_AVG_OUTPUT_TOKENS).default(""),
  taskType: z.enum(TASK_TYPES).catch("chat"),
  quality: z.enum(QUALITY_REQUIREMENTS).catch("good_enough"),
  cachedPrefixShare: optionalNumberField(1).default(0),
  batchableShare: optionalNumberField(1).default(0),
  inferredFields: z.array(z.enum(WORKLOAD_INFERRED_FIELDS)).default([]),
  needsModelReview: z.boolean().optional(),
});

const storedDraftSchema = z.object({
  version: z.literal(DRAFT_STORAGE_VERSION),
  lines: z.array(draftLineSchema).min(1).max(MAX_WORKLOAD_LINES),
});

export interface LoadDraftResult {
  draft: DraftFormValues | null;
  clearedUnknownModels: number;
}

export function loadDraft(
  storage: StorageLike | null | undefined,
  knownModelCheck: (id: string) => boolean = (id) => Boolean(getModelById(id)),
): LoadDraftResult {
  if (!storage) {
    return { draft: null, clearedUnknownModels: 0 };
  }

  let raw: string | null;
  try {
    raw = storage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return { draft: null, clearedUnknownModels: 0 };
  }

  if (!raw || raw.length > 65_536) {
    return { draft: null, clearedUnknownModels: 0 };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return { draft: null, clearedUnknownModels: 0 };
  }

  const parsed = storedDraftSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { draft: null, clearedUnknownModels: 0 };
  }

  let clearedUnknownModels = 0;
  const lines: DraftWorkloadLine[] = parsed.data.lines.map((line) => {
    if (line.modelId !== "" && !knownModelCheck(line.modelId)) {
      clearedUnknownModels += 1;
      return {
        ...line,
        modelId: "",
        needsModelReview: true,
      };
    }
    return line;
  });

  return {
    draft: { lines },
    clearedUnknownModels,
  };
}

export function saveDraft(
  storage: StorageLike | null | undefined,
  draft: DraftFormValues,
): boolean {
  if (!storage) {
    return false;
  }

  try {
    const payload = JSON.stringify({
      version: DRAFT_STORAGE_VERSION,
      lines: draft.lines.slice(0, MAX_WORKLOAD_LINES),
    });
    storage.setItem(DRAFT_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(storage: StorageLike | null | undefined): void {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors (private browsing / quota / disabled storage).
  }
}
