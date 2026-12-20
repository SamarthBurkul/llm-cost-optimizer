"use client";

import { getModelById } from "@/data/catalog";
import { PROVIDER_LABELS } from "@/features/workload/defaults";
import { formatUsd } from "@/lib/format";
import type { ModelOption } from "@/types/report";

export interface OptionsTableProps {
  options: ModelOption[];
  currentOption: ModelOption;
  recommendedModelIds: string[];
}

export function OptionsTable({
  options,
  currentOption,
  recommendedModelIds,
}: OptionsTableProps) {
  const recommendedSet = new Set(recommendedModelIds);
  const currentInTop = options.some((opt) => opt.modelId === currentOption.modelId);
  const rows = currentInTop ? options : [...options, currentOption];

  return (
    <div className="overflow-x-auto rounded-md border border-slate-200">
      <table className="w-full min-w-[540px] border-collapse text-left text-xs">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="px-3 py-2 font-semibold">Model</th>
            <th className="px-3 py-2 font-semibold">Provider</th>
            <th className="px-3 py-2 font-semibold">Quality tier</th>
            <th className="px-3 py-2 text-right font-semibold">Est. monthly</th>
            <th className="px-3 py-2 font-semibold">Trade-off</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((opt) => {
            const meta = getModelById(opt.modelId);
            const provider = meta?.provider
              ? (PROVIDER_LABELS[meta.provider] ?? meta.provider)
              : "Historical / archived";
            const isRecommended = recommendedSet.has(opt.modelId);

            return (
              <tr
                key={`${opt.modelId}-${opt.isCurrent ? "current" : "alt"}`}
                className={isRecommended ? "bg-emerald-50/40" : undefined}
              >
                <td className="px-3 py-2 font-medium text-slate-900">
                  <span>{meta?.displayName ?? opt.modelId}</span>
                  {opt.isCurrent ? (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                      Current
                    </span>
                  ) : null}
                  {isRecommended ? (
                    <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                      Recommended
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-2 text-slate-600">{provider}</td>
                <td className="px-3 py-2 capitalize text-slate-700">
                  {opt.tier.replace("_", " ")}
                </td>
                <td className="px-3 py-2 text-right font-medium tabular-nums text-slate-900">
                  {formatUsd(opt.finalMonthly)}
                </td>
                <td className="px-3 py-2 text-slate-600">{opt.tradeoff}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
