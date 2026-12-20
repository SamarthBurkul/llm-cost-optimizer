"use client";

import { formatPercent } from "@/features/results/messaging";
import { formatUsd } from "@/lib/format";
import type { Report } from "@/types/report";

export interface SavingsSummaryProps {
  report: Report;
}

export function SavingsSummary({ report }: SavingsSummaryProps) {
  const totalSavingsPct =
    report.baselineMonthly > 0
      ? report.monthlySavings / report.baselineMonthly
      : 0;

  return (
    <section
      aria-label="Savings summary"
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Current monthly cost
        </p>
        <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
          {formatUsd(report.baselineMonthly)}
        </p>
        <p className="mt-1 text-xs text-slate-500">List pricing, no discounts</p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Optimized monthly cost
        </p>
        <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
          {formatUsd(report.finalMonthly)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          After eligible optimization levers
        </p>
      </div>

      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
        <p className="text-xs font-medium uppercase tracking-wide text-emerald-800">
          Annual potential savings
        </p>
        <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-900">
          {formatUsd(report.annualSavings)}
        </p>
        <p className="mt-1 text-xs tabular-nums text-emerald-800">
          {formatUsd(report.monthlySavings)} / month
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Total savings
        </p>
        <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
          {formatPercent(totalSavingsPct)}
        </p>
        <p className="mt-1 text-xs tabular-nums text-slate-500">
          {formatPercent(report.optimizationPct)} technical (excl. commitment)
        </p>
      </div>
    </section>
  );
}
