"use client";

import * as React from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { Calculator, Plus, RotateCcw, Sparkles } from "lucide-react";
import { listModelIds } from "@/data/catalog";
import {
  ASSIGNMENT_EXAMPLE_LINES,
  TASK_DEFAULTS,
  createBlankDraftLine,
  draftLineToWorkloadCandidate,
  type DraftFormValues,
  type DraftWorkloadLine,
} from "@/features/workload/defaults";
import {
  loadDraft,
  saveDraft,
  clearDraft,
} from "@/features/workload/persistence";
import { MAX_WORKLOAD_LINES, createWorkloadSchema } from "@/features/workload/schema";
import type { TaskType, WorkloadInferredField, WorkloadLine } from "@/types/workload";
import { LineEditor, type LineEditorErrors } from "./LineEditor";

const ALLOWED_MODEL_IDS = listModelIds();
const STRICT_WORKLOAD_SCHEMA = createWorkloadSchema(ALLOWED_MODEL_IDS);

export interface WorkloadFormProps {
  externalDraft?: DraftFormValues | null;
  externalDraftNotice?: string | null;
  onClearExternalNotice?: () => void;
  onDraftChange?: (lines: DraftWorkloadLine[]) => void;
  onCalculate: (validatedLines: WorkloadLine[]) => void;
  hasCalculatedReport: boolean;
  onResetAll: () => void;
}

export function WorkloadForm({
  externalDraft,
  externalDraftNotice,
  onClearExternalNotice,
  onDraftChange,
  onCalculate,
  hasCalculatedReport,
  onResetAll,
}: WorkloadFormProps) {
  const [hydrated, setHydrated] = React.useState(false);
  const [restoreNotice, setRestoreNotice] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [lineErrors, setLineErrors] = React.useState<Record<number, LineEditorErrors>>({});
  const lastExternalRef = React.useRef<DraftFormValues | null>(null);

  const defaultValues = React.useMemo<DraftFormValues>(
    () => ({ lines: [createBlankDraftLine("chat", "initial-line-1")] }),
    [],
  );

  const { control, reset, setValue, getValues } = useForm<DraftFormValues>({
    defaultValues,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "lines",
    keyName: "_rhfKey",
  });

  // Restore saved draft after mount (Strict-Mode safe: do not save until hydrated).
  React.useEffect(() => {
    let active = true;
    const result = loadDraft(
      typeof window !== "undefined" ? window.localStorage : null,
    );
    if (result.draft) {
      reset(result.draft);
    }
    queueMicrotask(() => {
      if (!active) return;
      if (result.draft && result.clearedUnknownModels > 0) {
        setRestoreNotice(
          `Restored your saved draft. ${result.clearedUnknownModels} unrecognized model selection${
            result.clearedUnknownModels > 1 ? "s were" : " was"
          } cleared for review.`,
        );
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [reset]);

  // Apply AI-extracted or external draft updates without losing user control.
  React.useEffect(() => {
    if (!externalDraft || externalDraft === lastExternalRef.current) {
      return;
    }
    lastExternalRef.current = externalDraft;
    reset(structuredClone(externalDraft));
    queueMicrotask(() => {
      setLineErrors({});
      setFormError(null);
    });
  }, [externalDraft, reset]);

  const watchedLines = useWatch({
    control,
    name: "lines",
    defaultValue: defaultValues.lines,
  });

  // Debounced localStorage persistence strictly after hydration completes.
  React.useEffect(() => {
    if (!hydrated) return;
    onDraftChange?.(watchedLines);

    const timer = window.setTimeout(() => {
      saveDraft(window.localStorage, { lines: watchedLines });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [hydrated, watchedLines, onDraftChange]);

  const handleUpdateLine = (
    index: number,
    patch: Partial<DraftWorkloadLine>,
    editedField: WorkloadInferredField,
  ) => {
    const current = getValues(`lines.${index}`);
    if (!current) return;
    const nextInferred = current.inferredFields.filter((f) => f !== editedField);
    setValue(
      `lines.${index}`,
      { ...current, ...patch, inferredFields: nextInferred },
      { shouldDirty: true },
    );
    setLineErrors((prev) => {
      if (!prev[index]?.[editedField]) return prev;
      const copy = { ...prev[index] };
      delete copy[editedField];
      return { ...prev, [index]: copy };
    });
    setFormError(null);
  };

  const handleTaskChange = (index: number, nextTask: TaskType) => {
    const current = getValues(`lines.${index}`);
    if (!current) return;
    const defaults = TASK_DEFAULTS[nextTask];
    const next = { ...current, taskType: nextTask };
    const inferredSet = new Set(current.inferredFields);
    inferredSet.delete("taskType");

    // Only refresh task-defaulted fields that are still inferred or blank.
    if (inferredSet.has("avgInputTokens") || current.avgInputTokens === "") {
      next.avgInputTokens = defaults.avgInputTokens;
      inferredSet.add("avgInputTokens");
    }
    if (inferredSet.has("avgOutputTokens") || current.avgOutputTokens === "") {
      next.avgOutputTokens = defaults.avgOutputTokens;
      inferredSet.add("avgOutputTokens");
    }
    if (inferredSet.has("cachedPrefixShare") || current.cachedPrefixShare === "") {
      next.cachedPrefixShare = defaults.cachedPrefixShare;
      inferredSet.add("cachedPrefixShare");
    }
    if (inferredSet.has("batchableShare") || current.batchableShare === "") {
      next.batchableShare = defaults.batchableShare;
      inferredSet.add("batchableShare");
    }

    next.inferredFields = Array.from(inferredSet);
    setValue(`lines.${index}`, next, { shouldDirty: true });
    setFormError(null);
  };

  const handleLoadExample = () => {
    reset({ lines: structuredClone(ASSIGNMENT_EXAMPLE_LINES) });
    setLineErrors({});
    setFormError(null);
    setRestoreNotice(
      "Loaded assignment example. Token counts and prefix shares are marked as inferred assumptions.",
    );
    onClearExternalNotice?.();
  };

  const handleReset = () => {
    clearDraft(typeof window !== "undefined" ? window.localStorage : null);
    reset({ lines: [createBlankDraftLine("chat")] });
    setLineErrors({});
    setFormError(null);
    setRestoreNotice(null);
    onClearExternalNotice?.();
    onResetAll();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawLines = getValues("lines");
    const candidates = rawLines.map(draftLineToWorkloadCandidate);
    const parsed = STRICT_WORKLOAD_SCHEMA.safeParse(candidates);

    if (!parsed.success) {
      const nextErrors: Record<number, LineEditorErrors> = {};
      for (const issue of parsed.error.issues) {
        const lineIdx = issue.path[0];
        const field = issue.path[1];
        if (typeof lineIdx === "number" && typeof field === "string") {
          nextErrors[lineIdx] = {
            ...nextErrors[lineIdx],
            [field]: issue.message,
          };
        }
      }
      setLineErrors(nextErrors);
      setFormError(
        "Please fix the highlighted workload fields before calculating savings.",
      );
      return;
    }

    setLineErrors({});
    setFormError(null);
    onCalculate(structuredClone(parsed.data));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadExample}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Load example
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset
          </button>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          {fields.length} / {MAX_WORKLOAD_LINES} workloads
        </span>
      </div>

      {restoreNotice ? (
        <div
          role="status"
          className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
        >
          {restoreNotice}
        </div>
      ) : null}

      {externalDraftNotice ? (
        <div
          role="status"
          className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          {externalDraftNotice}
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {formError}
        </div>
      ) : null}

      <div className="space-y-4">
        {fields.map((field, index) => {
          const line = watchedLines[index] ?? field;
          return (
            <LineEditor
              key={field._rhfKey}
              index={index}
              line={line}
              canRemove={fields.length > 1}
              errors={lineErrors[index]}
              onUpdate={(patch, editedField) =>
                handleUpdateLine(index, patch, editedField)
              }
              onTaskChange={(nextTask) => handleTaskChange(index, nextTask)}
              onRemove={() => {
                remove(index);
                setLineErrors({});
                setFormError(null);
              }}
            />
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          disabled={fields.length >= MAX_WORKLOAD_LINES}
          onClick={() => append(createBlankDraftLine("chat"))}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-xs transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add workload
        </button>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
        >
          <Calculator className="h-4 w-4" aria-hidden="true" />
          {hasCalculatedReport ? "Recalculate savings" : "Calculate savings"}
        </button>
      </div>
    </form>
  );
}
