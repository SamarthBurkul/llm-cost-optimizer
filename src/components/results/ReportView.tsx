"use client";

import dynamic from "next/dynamic";
import { AlertTriangle, ArrowRight } from "lucide-react";
import {
  LEVER_LABELS,
  formatSignedUsd,
  getVerdictMessaging,
} from "@/features/results/messaging";
import { LEVER_KEYS, type Report } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";
import { AssumptionsPanel } from "./AssumptionsPanel";
import { LineBreakdown } from "./LineBreakdown";
import { SavingsSummary } from "./SavingsSummary";

const LeverChart = dynamic(() => import("./LeverChart"), { ssr: false });

export interface ReportViewProps {
  lines: WorkloadLine[];
  report: Report;
  isStale?: boolean;
  readOnly?: boolean;
  shareSlot?: React.ReactNode;
}

export function ReportView({
  lines,
  report,
  isStale = false,
  readOnly = false,
  shareSlot,
}: ReportViewProps) {
  const verdict = getVerdictMessaging(report);

  const leverData = LEVER_KEYS.map((key) => ({
    key,
    label: LEVER_LABELS[key],
    value: report.levers[key],
  })).filter((entry) => Math.abs(entry.value) > 0.0001);

  return (
    <div className="space-y-6">
      {isStale ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          Inputs changed — recalculate to update your report.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            {readOnly ? "Shared SpendLens Report" : "Optimization report"}
          </h2>
          <p className="text-xs text-slate-500">
            Pricing snapshot: {report.pricingVersion} · {report.lines.length}{" "}
            workload{report.lines.length === 1 ? "" : "s"}
          </p>
        </div>
        {shareSlot}
      </div>

      <SavingsSummary report={report} />

      <section
        aria-label="Savings breakdown by lever"
        className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <h3 className="text-sm font-semibold text-slate-900">
          Savings by lever (monthly)
        </h3>
        {leverData.length > 0 ? (
          <div className="mt-3 space-y-4">
            <LeverChart data={leverData} />
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Lever</th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Monthly impact
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {leverData.map((entry) => (
                    <tr key={entry.key}>
                      <td className="px-3 py-2 text-slate-800">{entry.label}</td>
                      <td
                        className={`px-3 py-2 text-right font-medium tabular-nums ${
                          entry.value < 0 ? "text-amber-700" : "text-emerald-800"
                        }`}
                      >
                        {formatSignedUsd(entry.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            No additional lever savings were applied to this workload.
          </p>
        )}
      </section>

      <section aria-label="Per-workload recommendations" className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">
          Per-workload recommendations
        </h3>
        {report.lines.map((lineResult, idx) => {
          const lineInput = lines[idx] ?? {
            id: lineResult.lineId,
            modelId: lineResult.currentOption.modelId,
            requestsPerMonth: 0,
            avgInputTokens: 0,
            avgOutputTokens: 0,
            taskType: "chat",
            quality: "good_enough",
            cachedPrefixShare: 0,
            batchableShare: 0,
          };
          return (
            <LineBreakdown
              key={lineResult.lineId}
              line={lineInput}
              result={lineResult}
              index={idx}
            />
          );
        })}
      </section>

      <section
        aria-label="Next steps"
        className={`rounded-lg border p-5 ${
          verdict.tone === "high"
            ? "border-emerald-300 bg-emerald-50"
            : "border-slate-200 bg-white"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h3 className="text-base font-semibold text-slate-900">
              {verdict.headline}
            </h3>
            <p className="mt-1 text-sm text-slate-700">{verdict.body}</p>
          </div>
          {!readOnly ? (
            <a
              href={verdict.ctaHref}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 ${
                verdict.tone === "high"
                  ? "bg-emerald-700 text-white hover:bg-emerald-800"
                  : "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
              }`}
            >
              {verdict.ctaLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </section>

      <AssumptionsPanel report={report} />
    </div>
  );
}
