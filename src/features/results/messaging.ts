import type { LeverKey, Report } from "@/types/report";

export const LEVER_LABELS: Record<LeverKey, string> = {
  downgrade: "Model downgrade",
  routing: "Traffic routing",
  caching: "Prompt caching",
  batch: "Batch processing",
  committed: "Meterline committed capacity (hypothetical)",
};

export interface VerdictMessaging {
  tone: "high" | "moderate" | "efficient";
  headline: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
}

export function getVerdictMessaging(
  report: Pick<Report, "verdict" | "alreadyEfficient" | "monthlySavings">,
): VerdictMessaging {
  if (report.monthlySavings >= 1000 && report.verdict === "high") {
    return {
      tone: "high",
      headline: "Meaningful monthly savings identified.",
      body: "Combining quality-appropriate model selection with committed-use capacity and routing can reduce inference spend substantially. Meterline can review whether committed capacity fits your traffic profile.",
      ctaLabel: "Talk to Meterline",
      ctaHref: "#lead-capture",
    };
  }

  if (report.alreadyEfficient || report.monthlySavings < 50) {
    return {
      tone: "efficient",
      headline: "Your current setup is already close to efficient.",
      body: "There is limited headroom left without trading off quality or relying on hypothetical discounts. Get notified when provider prices drop for the models you run.",
      ctaLabel: "Notify me when prices drop for my stack",
      ctaHref: "#lead-capture",
    };
  }

  return {
    tone: "moderate",
    headline: "Practical optimizations are available.",
    body: "Review the lever breakdown below to capture caching, batching, or right-sizing savings. You can also opt in for price-drop alerts or discuss committed-capacity options.",
    ctaLabel: "Talk to Meterline or get alerts",
    ctaHref: "#lead-capture",
  };
}

export function formatPercent(ratio: number, digits = 0): string {
  if (!Number.isFinite(ratio)) {
    return "0%";
  }
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function formatSignedUsd(n: number): string {
  if (n === 0) return "$0.00";
  const abs = Math.abs(n);
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: abs >= 1000 ? 0 : 2,
    maximumFractionDigits: abs >= 1000 ? 0 : 2,
  }).format(abs);
  return n < 0 ? `-${formatted}` : formatted;
}
