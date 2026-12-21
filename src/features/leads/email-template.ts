import { formatUsd } from "@/lib/format";
import type { Report } from "@/types/report";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface ReportEmailParams {
  report: Pick<
    Report,
    "baselineMonthly" | "finalMonthly" | "annualSavings" | "pricingVersion"
  >;
  reportUrl: string;
}

export interface RenderedReportEmail {
  subject: string;
  html: string;
  text: string;
}

export function renderReportEmail({
  report,
  reportUrl,
}: ReportEmailParams): RenderedReportEmail {
  const annualSavings = formatUsd(report.annualSavings);
  const currentMonthly = formatUsd(report.baselineMonthly);
  const optimizedMonthly = formatUsd(report.finalMonthly);
  const snapshotDate = report.pricingVersion;

  const subject = `Your SpendLens report — ${annualSavings}/year in potential savings`;

  const safeUrl = escapeHtml(reportUrl);
  const safeAnnual = escapeHtml(annualSavings);
  const safeCurrent = escapeHtml(currentMonthly);
  const safeOptimized = escapeHtml(optimizedMonthly);
  const safeSnapshot = escapeHtml(snapshotDate);

  const html = `<!DOCTYPE html>
<html lang="en">
  <head><meta charset="utf-8" /></head>
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:24px;">
      <tr>
        <td>
          <p style="margin:0;font-size:14px;font-weight:700;color:#047857;">SpendLens</p>
          <h1 style="margin:8px 0 16px;font-size:22px;color:#0f172a;">Your LLM cost optimization report</h1>
          <table role="presentation" width="100%" style="border-collapse:collapse;margin-bottom:20px;">
            <tr>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#475569;">Current estimated monthly spend</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:14px;font-weight:600;text-align:right;color:#0f172a;">${safeCurrent}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#475569;">Optimized estimated monthly spend</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:14px;font-weight:600;text-align:right;color:#0f172a;">${safeOptimized}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;font-size:13px;color:#047857;font-weight:600;">Potential annual savings</td>
              <td style="padding:8px 0;font-size:16px;font-weight:700;text-align:right;color:#064e3b;">${safeAnnual}</td>
            </tr>
          </table>
          <p style="margin:0 0 20px;">
            <a href="${safeUrl}" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:6px;">View full report</a>
          </p>
          <p style="margin:0 0 8px;font-size:12px;color:#64748b;">Direct link: <a href="${safeUrl}" style="color:#047857;">${safeUrl}</a></p>
          <p style="margin:12px 0 0;font-size:11px;color:#64748b;line-height:1.5;">
            Pricing snapshot: ${safeSnapshot}. These figures are estimates based on public pay-as-you-go API rates and illustrative optimization assumptions, not guaranteed savings or binding quotes. No private workload labels or company details are included in this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    "SpendLens — Your LLM cost optimization report",
    "",
    `Current estimated monthly spend: ${currentMonthly}`,
    `Optimized estimated monthly spend: ${optimizedMonthly}`,
    `Potential annual savings: ${annualSavings}`,
    `Pricing snapshot: ${snapshotDate}`,
    "",
    `View full report: ${reportUrl}`,
    "",
    "Disclaimer: These figures are estimates based on public pay-as-you-go API rates and illustrative optimization assumptions, not guaranteed savings or binding quotes. No private workload labels or company details are included in this email.",
  ].join("\n");

  return { subject, html, text };
}
