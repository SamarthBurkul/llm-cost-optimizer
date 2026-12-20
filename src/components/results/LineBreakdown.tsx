"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { getModelById } from "@/data/catalog";
import { formatPercent, formatSignedUsd } from "@/features/results/messaging";
import { QUALITY_LABELS, TASK_LABELS } from "@/features/workload/defaults";
import { formatUsd } from "@/lib/format";
import type { LineResult } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";
import { OptionsTable } from "./OptionsTable";

export interface LineBreakdownProps {
  line: WorkloadLine;
  result: LineResult;
  index: number;
}

export function LineBreakdown({ line, result, index }: LineBreakdownProps) {
  const [auditOpen, setAuditOpen] = React.useState(false);

  const currentModelName =
    getModelById(line.modelId)?.displayName ?? line.modelId;

  const planSummary =
    result.plan.kind === "keep"
      ? `Keep ${currentModelName}`
      : result.plan.kind === "downgrade"
        ? `Switch to ${
            getModelById(result.plan.segments[0]?.modelId ?? "")?.displayName ??
            result.plan.segments[0]?.modelId
          }`
        : `Route ${result.plan.segments
            .map(
              (s) =>
                `${formatPercent(s.share)} ${
                  getModelById(s.modelId)?.displayName ?? s.modelId
                }`,
            )
            .join(" / ")}`;

  const recommendedModelIds =
    result.plan.kind === "keep"
      ? [line.modelId]
      : result.plan.segments.map((s) => s.modelId);

  return (
    <article className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {line.label?.trim() || `Workload ${index + 1}: ${TASK_LABELS[line.taskType]}`}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {line.requestsPerMonth.toLocaleString("en-US")} req/mo ·{" "}
            {line.avgInputTokens.toLocaleString("en-US")} in /{" "}
            {line.avgOutputTokens.toLocaleString("en-US")} out ·{" "}
            {TASK_LABELS[line.taskType]} · {QUALITY_LABELS[line.quality]}
          </p>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs text-slate-500">Monthly saving</p>
          <p className="text-lg font-semibold tabular-nums text-emerald-800">
            {formatSignedUsd(result.savings)}
          </p>
        </div>
      </div>

      <div className="grid gap-3 rounded-md bg-slate-50 p-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-500">Current monthly</p>
          <p className="font-medium tabular-nums text-slate-900">
            {formatUsd(result.baselineMonthly)}
          </p>
          <p className="text-xs text-slate-600">{currentModelName}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Recommended plan</p>
          <p className="font-medium text-slate-900">{planSummary}</p>
          <p className="text-xs capitalize text-slate-600">
            {result.qualityStatus.replaceAll("_", " ")}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Recommended monthly</p>
          <p className="font-semibold tabular-nums text-emerald-900">
            {formatUsd(result.finalMonthly)}
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            {formatUsd(result.technicalSavings)} technical saving
          </p>
        </div>
      </div>

      <p className="text-sm text-slate-700">{result.reason}</p>

      {result.conditionalRouting ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span className="font-semibold">Conditional routing estimate: </span>
          {result.conditionalRouting.caveat}
        </div>
      ) : null}

      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Top eligible full-model options
        </h4>
        <OptionsTable
          options={result.topOptions}
          currentOption={result.currentOption}
          recommendedModelIds={recommendedModelIds}
        />
      </div>

      <div className="border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setAuditOpen((open) => !open)}
          aria-expanded={auditOpen}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
        >
          {auditOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
          How we calculated this
        </button>

        {auditOpen ? (
          <div className="mt-3 space-y-3">
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Step</th>
                    <th className="px-3 py-2 font-semibold">Formula</th>
                    <th className="px-3 py-2 text-right font-semibold">Before</th>
                    <th className="px-3 py-2 text-right font-semibold">After</th>
                    <th className="px-3 py-2 text-right font-semibold">Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {result.steps.map((step) => (
                    <tr key={step.id}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {step.label}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                        {step.formula}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                        {formatUsd(step.before)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                        {formatUsd(step.after)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-medium tabular-nums ${
                          step.saving < 0 ? "text-amber-700" : "text-emerald-800"
                        }`}
                      >
                        {formatSignedUsd(step.saving)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.notes.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
                {result.notes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
