import { z } from "zod";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WORKLOAD_INFERRED_FIELDS,
  type WorkloadLine,
} from "@/types/workload";

export const MAX_WORKLOAD_LINES = 10;
export const MAX_REQUESTS_PER_MONTH = 10_000_000_000;
export const MAX_AVG_INPUT_TOKENS = 2_000_000;
export const MAX_AVG_OUTPUT_TOKENS = 500_000;
export const MAX_LABEL_LENGTH = 80;

export const workloadLineSchema = z.strictObject({
  id: z.string().trim().min(1, "Line ID is required").max(100),
  label: z
    .string()
    .trim()
    .max(MAX_LABEL_LENGTH, `Label must be at most ${MAX_LABEL_LENGTH} characters`)
    .optional(),
  modelId: z.string().trim().min(1, "Model ID is required"),
  requestsPerMonth: z
    .number()
    .int("Monthly requests must be an integer")
    .min(0, "Monthly requests cannot be negative")
    .max(MAX_REQUESTS_PER_MONTH, "Monthly requests exceed maximum limit"),
  avgInputTokens: z
    .number()
    .int("Average input tokens must be an integer")
    .min(0, "Average input tokens cannot be negative")
    .max(MAX_AVG_INPUT_TOKENS, "Average input tokens exceed maximum limit"),
  avgOutputTokens: z
    .number()
    .int("Average output tokens must be an integer")
    .min(0, "Average output tokens cannot be negative")
    .max(MAX_AVG_OUTPUT_TOKENS, "Average output tokens exceed maximum limit"),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  cachedPrefixShare: z
    .number()
    .min(0, "Cached prefix share must be between 0 and 1")
    .max(1, "Cached prefix share must be between 0 and 1"),
  batchableShare: z
    .number()
    .min(0, "Batchable share must be between 0 and 1")
    .max(1, "Batchable share must be between 0 and 1"),
  inferredFields: z.array(z.enum(WORKLOAD_INFERRED_FIELDS)).optional(),
}) satisfies z.ZodType<WorkloadLine>;

export function createWorkloadSchema(
  allowedModelIds?: ReadonlySet<string> | readonly string[],
) {
  const allowedSet =
    allowedModelIds === undefined
      ? undefined
      : allowedModelIds instanceof Set
        ? allowedModelIds
        : new Set(allowedModelIds);

  return z
    .array(workloadLineSchema)
    .min(1, "At least 1 workload line is required")
    .max(MAX_WORKLOAD_LINES, `At most ${MAX_WORKLOAD_LINES} workload lines are allowed`)
    .superRefine((lines, ctx) => {
      const seenIds = new Set<string>();
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        if (seenIds.has(line.id)) {
          ctx.addIssue({
            code: "custom",
            path: [i, "id"],
            message: `Duplicate workload line id "${line.id}"`,
          });
        } else {
          seenIds.add(line.id);
        }

        if (allowedSet && !allowedSet.has(line.modelId)) {
          ctx.addIssue({
            code: "custom",
            path: [i, "modelId"],
            message: `Unknown model id "${line.modelId}"`,
          });
        }
      }
    });
}

export const workloadSchema = createWorkloadSchema();

export type ValidatedWorkload = z.infer<typeof workloadSchema>;
