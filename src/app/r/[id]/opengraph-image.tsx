import { ImageResponse } from "next/og";
import { loadPublicReport } from "@/features/reports/service";
import { formatUsd } from "@/lib/format";
import { getConfiguredReportRepository } from "@/lib/supabase/report-repository";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const dto = await loadPublicReport(id, getConfiguredReportRepository());

  if (!dto) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            backgroundColor: "#f8fafc",
            padding: "64px",
            fontFamily: "sans-serif",
            color: "#0f172a",
          }}
        >
          <div style={{ fontSize: 32, fontWeight: 700, color: "#047857" }}>
            SpendLens
          </div>
          <div style={{ fontSize: 56, fontWeight: 800, marginTop: 16 }}>
            LLM Cost Optimizer
          </div>
          <div style={{ fontSize: 26, color: "#475569", marginTop: 16 }}>
            Estimate where your LLM spend goes and what you can safely optimize.
          </div>
        </div>
      ),
      size,
    );
  }

  const workloadCount = dto.report.lines.length;
  const annualSavings = formatUsd(dto.report.annualSavings);
  const currentMonthly = formatUsd(dto.report.baselineMonthly);
  const optimizedMonthly = formatUsd(dto.report.finalMonthly);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f8fafc",
          padding: "64px",
          fontFamily: "sans-serif",
          color: "#0f172a",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ fontSize: 32, fontWeight: 700, color: "#047857" }}>
            SpendLens
          </div>
          <div style={{ fontSize: 20, color: "#475569" }}>
            Pricing snapshot: {dto.pricingVersion}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 22,
              fontWeight: 600,
              color: "#047857",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            Annual potential savings
          </div>
          <div
            style={{
              fontSize: 88,
              fontWeight: 800,
              color: "#064e3b",
              marginTop: 8,
            }}
          >
            {annualSavings}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 48,
            borderTop: "2px solid #e2e8f0",
            paddingTop: 28,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 18, color: "#64748b" }}>
              Current monthly
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, marginTop: 4 }}>
              {currentMonthly}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 18, color: "#64748b" }}>
              Optimized monthly
            </div>
            <div
              style={{
                fontSize: 34,
                fontWeight: 700,
                color: "#047857",
                marginTop: 4,
              }}
            >
              {optimizedMonthly}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 18, color: "#64748b" }}>Workloads</div>
            <div style={{ fontSize: 34, fontWeight: 700, marginTop: 4 }}>
              {workloadCount}
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
