"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import {
  QUALITY_LABELS,
  TASK_DEFAULTS,
  TASK_LABELS,
  getGroupedCatalogModels,
  type DraftWorkloadLine,
} from "@/features/workload/defaults";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type TaskType,
  type WorkloadInferredField,
} from "@/types/workload";
import { PercentInput } from "./PercentInput";

export interface LineEditorErrors {
  label?: string;
  modelId?: string;
  requestsPerMonth?: string;
  avgInputTokens?: string;
  avgOutputTokens?: string;
  taskType?: string;
  quality?: string;
  cachedPrefixShare?: string;
  batchableShare?: string;
}

export interface LineEditorProps {
  index: number;
  line: DraftWorkloadLine;
  canRemove: boolean;
  errors?: LineEditorErrors;
  onUpdate: (patch: Partial<DraftWorkloadLine>, editedField: WorkloadInferredField) => void;
  onTaskChange: (nextTask: TaskType) => void;
  onRemove: () => void;
}

const GROUPED_MODELS = getGroupedCatalogModels();

function parseIntegerOrBlank(raw: string): number | "" {
  if (raw === "") return "";
  const num = Number(raw);
  if (!Number.isFinite(num)) return "";
  return num;
}

export function LineEditor({
  index,
  line,
  canRemove,
  errors,
  onUpdate,
  onTaskChange,
  onRemove,
}: LineEditorProps) {
  const prefix = `workload-${index}`;
  const isInferred = (field: WorkloadInferredField) =>
    line.inferredFields.includes(field);

  return (
    <fieldset className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <legend className="text-sm font-semibold text-slate-900">
          Workload {index + 1}
          {line.label.trim() ? (
            <span className="ml-2 font-normal text-slate-500">
              — {line.label.trim()}
            </span>
          ) : null}
        </legend>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove workload ${index + 1}`}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-500/30"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Remove
          </button>
        ) : null}
      </div>

      {line.needsModelReview && !line.modelId ? (
        <div
          role="alert"
          className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          Your previously selected or inferred model is not in the active catalogue.
          Please choose a model below to continue.
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-label`}
              className="text-sm font-medium text-slate-800"
            >
              Label <span className="font-normal text-slate-400">(optional)</span>
            </label>
            {isInferred("label") ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                Inferred
              </span>
            ) : null}
          </div>
          <input
            id={`${prefix}-label`}
            type="text"
            maxLength={80}
            value={line.label}
            placeholder="e.g. Support chatbot"
            onChange={(e) => onUpdate({ label: e.target.value }, "label")}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          />
          {errors?.label ? (
            <p className="text-xs text-red-600">{errors.label}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-model`}
              className="text-sm font-medium text-slate-800"
            >
              Current model
            </label>
            {isInferred("modelId") ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                Inferred
              </span>
            ) : null}
          </div>
          <select
            id={`${prefix}-model`}
            value={line.modelId}
            aria-invalid={Boolean(errors?.modelId)}
            onChange={(e) =>
              onUpdate(
                { modelId: e.target.value, needsModelReview: false },
                "modelId",
              )
            }
            className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 ${
              errors?.modelId ? "border-red-500" : "border-slate-300"
            }`}
          >
            <option value="">Select a model…</option>
            {GROUPED_MODELS.map((group) => (
              <optgroup key={group.provider} label={group.label}>
                {group.models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.displayName} (${model.inputPerM}/${model.outputPerM} per 1M)
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {errors?.modelId ? (
            <p className="text-xs text-red-600">{errors.modelId}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-requests`}
              className="text-sm font-medium text-slate-800"
            >
              Monthly requests
            </label>
            {isInferred("requestsPerMonth") ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                Inferred
              </span>
            ) : null}
          </div>
          <input
            id={`${prefix}-requests`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            placeholder="e.g. 40000"
            value={line.requestsPerMonth}
            aria-invalid={Boolean(errors?.requestsPerMonth)}
            onChange={(e) =>
              onUpdate(
                { requestsPerMonth: parseIntegerOrBlank(e.target.value) },
                "requestsPerMonth",
              )
            }
            className={`w-full rounded-md border bg-white px-3 py-2 text-sm tabular-nums text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 ${
              errors?.requestsPerMonth ? "border-red-500" : "border-slate-300"
            }`}
          />
          {errors?.requestsPerMonth ? (
            <p className="text-xs text-red-600">{errors.requestsPerMonth}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-task`}
              className="text-sm font-medium text-slate-800"
            >
              Task type
            </label>
            {isInferred("taskType") ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                Inferred
              </span>
            ) : null}
          </div>
          <select
            id={`${prefix}-task`}
            value={line.taskType}
            onChange={(e) => onTaskChange(e.target.value as TaskType)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_LABELS[task]}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">
            Changing task updates unedited default token/share assumptions.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-quality`}
              className="text-sm font-medium text-slate-800"
            >
              Quality requirement
            </label>
            {isInferred("quality") ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                Inferred
              </span>
            ) : null}
          </div>
          <select
            id={`${prefix}-quality`}
            value={line.quality}
            onChange={(e) =>
              onUpdate(
                { quality: e.target.value as DraftWorkloadLine["quality"] },
                "quality",
              )
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
          >
            {QUALITY_REQUIREMENTS.map((quality) => (
              <option key={quality} value={quality}>
                {QUALITY_LABELS[quality]}
              </option>
            ))}
          </select>
          {errors?.quality ? (
            <p className="text-xs text-red-600">{errors.quality}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-input-tokens`}
              className="text-sm font-medium text-slate-800"
            >
              Avg input tokens / req
            </label>
            {isInferred("avgInputTokens") ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                Inferred
              </span>
            ) : null}
          </div>
          <input
            id={`${prefix}-input-tokens`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={line.avgInputTokens}
            aria-invalid={Boolean(errors?.avgInputTokens)}
            onChange={(e) =>
              onUpdate(
                { avgInputTokens: parseIntegerOrBlank(e.target.value) },
                "avgInputTokens",
              )
            }
            className={`w-full rounded-md border bg-white px-3 py-2 text-sm tabular-nums text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 ${
              errors?.avgInputTokens ? "border-red-500" : "border-slate-300"
            }`}
          />
          {errors?.avgInputTokens ? (
            <p className="text-xs text-red-600">{errors.avgInputTokens}</p>
          ) : (
            <p className="text-xs text-slate-500">
              Task default: {TASK_DEFAULTS[line.taskType].avgInputTokens.toLocaleString("en-US")}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${prefix}-output-tokens`}
              className="text-sm font-medium text-slate-800"
            >
              Avg output tokens / req
            </label>
            {isInferred("avgOutputTokens") ? (
              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                Inferred
              </span>
            ) : null}
          </div>
          <input
            id={`${prefix}-output-tokens`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={line.avgOutputTokens}
            aria-invalid={Boolean(errors?.avgOutputTokens)}
            onChange={(e) =>
              onUpdate(
                { avgOutputTokens: parseIntegerOrBlank(e.target.value) },
                "avgOutputTokens",
              )
            }
            className={`w-full rounded-md border bg-white px-3 py-2 text-sm tabular-nums text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 ${
              errors?.avgOutputTokens ? "border-red-500" : "border-slate-300"
            }`}
          />
          {errors?.avgOutputTokens ? (
            <p className="text-xs text-red-600">{errors.avgOutputTokens}</p>
          ) : (
            <p className="text-xs text-slate-500">
              Task default: {TASK_DEFAULTS[line.taskType].avgOutputTokens.toLocaleString("en-US")}
            </p>
          )}
        </div>

        <PercentInput
          id={`${prefix}-cache-share`}
          label="Repeated-prefix share"
          value={line.cachedPrefixShare}
          inferred={isInferred("cachedPrefixShare")}
          error={errors?.cachedPrefixShare}
          helperText="Share of input tokens eligible for caching."
          onChange={(next) =>
            onUpdate({ cachedPrefixShare: next }, "cachedPrefixShare")
          }
        />

        <PercentInput
          id={`${prefix}-batch-share`}
          label="Batch-eligible share"
          value={line.batchableShare}
          inferred={isInferred("batchableShare")}
          error={errors?.batchableShare}
          helperText="Share of requests tolerant of async batching."
          onChange={(next) =>
            onUpdate({ batchableShare: next }, "batchableShare")
          }
        />
      </div>
    </fieldset>
  );
}
