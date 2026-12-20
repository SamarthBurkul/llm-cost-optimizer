"use client";

import * as React from "react";
import { Loader2, Sparkles, Wand2 } from "lucide-react";
import {
  ASSIGNMENT_EXAMPLE_PROMPT,
  type DraftWorkloadLine,
} from "@/features/workload/defaults";

const MIN_CHARS = 10;
const MAX_CHARS = 1500;

export interface IntakeExtractionPayload {
  lines: DraftWorkloadLine[];
  assumptions: string[];
  adjustments: string[];
}

export interface IntakeBoxProps {
  hasExistingData: boolean;
  onApplyDraft: (payload: IntakeExtractionPayload) => void;
}

export function IntakeBox({ hasExistingData, onApplyDraft }: IntakeBoxProps) {
  const [description, setDescription] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingResult, setPendingResult] =
    React.useState<IntakeExtractionPayload | null>(null);

  const trimmedLen = description.trim().length;
  const isDisabled =
    loading || trimmedLen < MIN_CHARS || description.length > MAX_CHARS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDisabled) return;

    setLoading(true);
    setError(null);
    setPendingResult(null);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const json = (await res.json()) as
        | { ok: true; data: IntakeExtractionPayload }
        | { ok: false; error?: string };

      if (!res.ok || !json.ok) {
        setError(
          json.ok === false && json.error
            ? json.error
            : "AI intake is temporarily unavailable. You can still fill in the form manually.",
        );
        return;
      }

      if (hasExistingData) {
        setPendingResult(json.data);
      } else {
        onApplyDraft(json.data);
      }
    } catch {
      setError(
        "AI intake is temporarily unavailable. You can still fill in the form manually.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Plain-English AI workload extraction"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Describe your stack in plain English
          </h2>
          <p className="text-xs text-slate-600">
            Extracts editable draft fields only — never calculates prices or savings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDescription(ASSIGNMENT_EXAMPLE_PROMPT);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Use example prompt
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <div>
          <label htmlFor="ai-intake-text" className="sr-only">
            Workload description
          </label>
          <textarea
            id="ai-intake-text"
            rows={3}
            maxLength={MAX_CHARS}
            value={description}
            disabled={loading}
            onChange={(e) => {
              setDescription(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Example: We run a support chatbot with 40k conversations/month on OpenAI flagship with a long repeated system prompt, plus 200k nightly ticket classifications that can run in batch."
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
          />
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
            <span>Minimum {MIN_CHARS} characters.</span>
            <span className="tabular-nums">
              {description.length} / {MAX_CHARS}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="submit"
            disabled={isDisabled}
            className="inline-flex items-center gap-2 rounded-md border border-emerald-700 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Wand2 className="h-4 w-4" aria-hidden="true" />
            )}
            {loading ? "Extracting…" : "Fill form with AI"}
          </button>
        </div>
      </form>

      {error ? (
        <div
          role="alert"
          className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          {error}
        </div>
      ) : null}

      {pendingResult ? (
        <div
          role="region"
          aria-label="Confirm replacing current form"
          className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-slate-800"
        >
          <p className="font-semibold text-emerald-900">
            Extracted {pendingResult.lines.length} workload
            {pendingResult.lines.length === 1 ? "" : "s"}. Replace your current
            form entries?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onApplyDraft(pendingResult);
                setPendingResult(null);
              }}
              className="rounded-md bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
            >
              Replace form
            </button>
            <button
              type="button"
              onClick={() => setPendingResult(null)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
            >
              Keep current form
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
