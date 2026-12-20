"use client";

import { formatPercent } from "@/features/results/messaging";
import type { Report } from "@/types/report";

export interface AssumptionsPanelProps {
  report: Report;
}

export function AssumptionsPanel({ report }: AssumptionsPanelProps) {
  const { assumptions, pricingVersion } = report;

  return (
    <section
      aria-label="Calculation assumptions"
      className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700"
    >
      <h3 className="text-sm font-semibold text-slate-900">
        Assumptions &amp; limitations
      </h3>
      <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
        <li>
          <span className="font-medium text-slate-900">Pricing snapshot:</span>{" "}
          {pricingVersion} (public pay-as-you-go API rates, USD per 1M tokens).
        </li>
        <li>
          <span className="font-medium text-slate-900">Cache hit rate:</span>{" "}
          Assumed {formatPercent(assumptions.cacheHitRate)} hit rate on eligible
          repeated prefixes (illustrative, not measured telemetry).
        </li>
        <li>
          <span className="font-medium text-slate-900">
            Meterline committed capacity:
          </span>{" "}
          Hypothetical {formatPercent(assumptions.committedDiscount)} discount
          applied after technical levers. Not a verified negotiated contract.
        </li>
        <li>
          <span className="font-medium text-slate-900">Routing shares:</span>{" "}
          Task-level easy-traffic routing shares are illustrative estimates;
          below-tier routing is excluded unless explicitly enabled and evaluated.
        </li>
        <li>
          <span className="font-medium text-slate-900">Quality tiers:</span>{" "}
          Approximate decision-support heuristics grounded in provider docs and
          conservative judgment — not guarantees for your specific prompts.
        </li>
        <li>
          <span className="font-medium text-slate-900">Long-context bands:</span>{" "}
          Evaluated using average input tokens per request; real invoices apply
          higher bands per individual request above provider thresholds.
        </li>
      </ul>
    </section>
  );
}
