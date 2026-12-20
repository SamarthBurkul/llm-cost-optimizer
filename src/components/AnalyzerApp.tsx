"use client";

import * as React from "react";
import { Check, Copy, Link2, Loader2, Share2 } from "lucide-react";
import { ReportView } from "@/components/results/ReportView";
import {
  IntakeBox,
  type IntakeExtractionPayload,
} from "@/components/workload/IntakeBox";
import { WorkloadForm } from "@/components/workload/WorkloadForm";
import { LANDING_COPY } from "@/content/landing";
import { PRICING_VERSION, PRODUCTION_CATALOG } from "@/data/catalog";
import { calculateReport } from "@/features/cost-engine/calculator";
import {
  type DraftFormValues,
  type DraftWorkloadLine,
} from "@/features/workload/defaults";
import type { Report } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";

export interface CalculatedSnapshot {
  lines: WorkloadLine[];
  report: Report;
  pricingVersion: string;
}

function draftsMatchSnapshot(
  draftLines: DraftWorkloadLine[],
  snapshotLines: WorkloadLine[],
): boolean {
  if (draftLines.length !== snapshotLines.length) return false;
  for (let i = 0; i < draftLines.length; i += 1) {
    const d = draftLines[i];
    const s = snapshotLines[i];
    if (
      d.id !== s.id ||
      d.label.trim() !== (s.label ?? "") ||
      d.modelId.trim() !== s.modelId ||
      d.requestsPerMonth !== s.requestsPerMonth ||
      d.avgInputTokens !== s.avgInputTokens ||
      d.avgOutputTokens !== s.avgOutputTokens ||
      d.taskType !== s.taskType ||
      d.quality !== s.quality ||
      d.cachedPrefixShare !== s.cachedPrefixShare ||
      d.batchableShare !== s.batchableShare
    ) {
      return false;
    }
  }
  return true;
}

export function AnalyzerApp() {
  const [snapshot, setSnapshot] = React.useState<CalculatedSnapshot | null>(
    null,
  );
  const [isStale, setIsStale] = React.useState(false);
  const [hasExistingData, setHasExistingData] = React.useState(false);
  const [externalDraft, setExternalDraft] =
    React.useState<DraftFormValues | null>(null);
  const [externalDraftNotice, setExternalDraftNotice] = React.useState<
    string | null
  >(null);

  const [shareOpen, setShareOpen] = React.useState(false);
  const [shareLoading, setShareLoading] = React.useState(false);
  const [shareError, setShareError] = React.useState<string | null>(null);
  const [shareResult, setShareResult] = React.useState<{
    path: string;
    url: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const resultsRef = React.useRef<HTMLDivElement | null>(null);

  const handleDraftChange = React.useCallback(
    (lines: DraftWorkloadLine[]) => {
      const meaningful = lines.some(
        (l) =>
          l.modelId !== "" ||
          l.requestsPerMonth !== "" ||
          l.label.trim().length > 0,
      );
      setHasExistingData(meaningful);

      if (snapshot) {
        setIsStale(!draftsMatchSnapshot(lines, snapshot.lines));
      }
    },
    [snapshot],
  );

  const handleCalculate = (validatedLines: WorkloadLine[]) => {
    const clonedLines = structuredClone(validatedLines);
    const report = calculateReport(clonedLines, PRODUCTION_CATALOG);
    setSnapshot({
      lines: clonedLines,
      report,
      pricingVersion: PRICING_VERSION,
    });
    setIsStale(false);
    setShareOpen(false);
    setShareError(null);
    setShareResult(null);
    setCopied(false);

    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      resultsRef.current?.focus({ preventScroll: true });
    });
  };

  const handleResetAll = () => {
    setSnapshot(null);
    setIsStale(false);
    setShareOpen(false);
    setShareError(null);
    setShareResult(null);
    setCopied(false);
  };

  const handleApplyAiDraft = (payload: IntakeExtractionPayload) => {
    setExternalDraft({ lines: payload.lines });
    const parts = [
      "Review the inferred values before calculating savings.",
      ...payload.assumptions,
      ...payload.adjustments,
    ];
    setExternalDraftNotice(parts.join(" "));
  };

  const handleCreateShareLink = async () => {
    if (!snapshot || isStale) return;
    setShareLoading(true);
    setShareError(null);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: snapshot.lines }),
      });
      const json = (await res.json()) as
        | { ok: true; publicId: string; path: string; url: string }
        | { ok: false; error?: string };

      if (!res.ok || !json.ok) {
        setShareError(
          json.ok === false && json.error
            ? json.error
            : "Report sharing is temporarily unavailable. Your live report is still available below.",
        );
        return;
      }

      setShareResult({ path: json.path, url: json.url });
    } catch {
      setShareError(
        "Report sharing is temporarily unavailable. Your live report is still available below.",
      );
    } finally {
      setShareLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!shareResult) return;
    const absoluteUrl = shareResult.url.startsWith("http")
      ? shareResult.url
      : `${window.location.origin}${shareResult.path}`;
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const shareSlot = snapshot ? (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={isStale}
        onClick={() => {
          setShareOpen((o) => !o);
          setShareError(null);
        }}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        Share report
      </button>
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        <header className="border-b border-slate-200 pb-6">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-600" />
            <span className="text-sm font-bold tracking-tight text-slate-900">
              {LANDING_COPY.brand}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {LANDING_COPY.tagline}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {LANDING_COPY.subtitle}
          </p>
        </header>

        <IntakeBox
          hasExistingData={hasExistingData}
          onApplyDraft={handleApplyAiDraft}
        />

        <section aria-label="Manual workload editor" className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {LANDING_COPY.manualHeading}
            </h2>
            <p className="text-xs text-slate-600">
              {LANDING_COPY.manualSubheading}
            </p>
          </div>

          <WorkloadForm
            externalDraft={externalDraft}
            externalDraftNotice={externalDraftNotice}
            onClearExternalNotice={() => setExternalDraftNotice(null)}
            onDraftChange={handleDraftChange}
            onCalculate={handleCalculate}
            hasCalculatedReport={Boolean(snapshot)}
            onResetAll={handleResetAll}
          />
        </section>

        {snapshot ? (
          <div
            ref={resultsRef}
            tabIndex={-1}
            className="space-y-4 border-t border-slate-200 pt-8 outline-none"
          >
            {shareOpen && !isStale ? (
              <div
                role="region"
                aria-label="Share report confirmation"
                className="rounded-lg border border-slate-200 bg-white p-4 text-sm shadow-xs"
              >
                <p className="text-slate-700">
                  Anyone with this link can view the workload estimates and
                  calculated savings. Private labels and contact details are not
                  included.
                </p>

                {!shareResult ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={shareLoading}
                      onClick={handleCreateShareLink}
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/40 disabled:opacity-50"
                    >
                      {shareLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {shareLoading ? "Creating link…" : "Create public link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareOpen(false)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <code className="rounded bg-slate-100 px-2.5 py-1.5 text-xs text-slate-800">
                      {shareResult.url}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy link
                        </>
                      )}
                    </button>
                  </div>
                )}

                {shareError ? (
                  <p role="alert" className="mt-2 text-xs text-amber-800">
                    {shareError}
                  </p>
                ) : null}
              </div>
            ) : null}

            <ReportView
              lines={snapshot.lines}
              report={snapshot.report}
              isStale={isStale}
              shareSlot={shareSlot}
            />
          </div>
        ) : null}

        <section
          id="lead-capture"
          aria-label="Follow-up options"
          className="rounded-lg border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Meterline follow-up &amp; price-drop alerts
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Lead capture and email notifications are coming in the next milestone.
            No personal data is collected or transmitted here yet.
          </p>
        </section>
      </main>
    </div>
  );
}
