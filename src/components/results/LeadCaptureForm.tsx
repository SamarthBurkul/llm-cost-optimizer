"use client";

import * as React from "react";
import { Check, Copy, Loader2, Mail } from "lucide-react";
import {
  LEAD_ROLES,
  LEAD_SPEND_BANDS,
  ROLE_LABELS,
  SPEND_BAND_LABELS,
  type EmailStatus,
  type LeadIntent,
  type LeadRole,
  type LeadSpendBand,
} from "@/features/leads/schema";
import type { Report } from "@/types/report";
import type { WorkloadLine } from "@/types/workload";

type FormStatus = "idle" | "submitting" | "success" | "rate_limited" | "error";

export interface LeadCaptureFormProps {
  lines: WorkloadLine[];
  report: Report;
  existingPublicId?: string | null;
  isStale: boolean;
}

function makeSubmissionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-000000000000";
}

export function LeadCaptureForm({
  lines,
  report,
  existingPublicId,
  isStale,
}: LeadCaptureFormProps) {
  const isHighSavings = report.monthlySavings >= 1000 && report.verdict === "high";
  const isLowOrEfficient = report.alreadyEfficient || report.monthlySavings < 50;

  const heading = isHighSavings
    ? "Explore more savings with Meterline"
    : isLowOrEfficient
      ? "Notify me when prices drop for my stack"
      : "Email me this report";

  const subcopy = isHighSavings
    ? "Save your report link or opt in to discuss committed-use capacity options. We never assume consent for a sales call."
    : isLowOrEfficient
      ? "This MVP records your interest in price-drop alerts for your stack. Automated price monitoring and alert emails are not yet enabled."
      : "Save a shareable copy of this report and optionally have it sent to your email address.";

  const [email, setEmail] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [role, setRole] = React.useState<LeadRole | "">("");
  const [spendBand, setSpendBand] = React.useState<LeadSpendBand | "">("");
  const [wantsCall, setWantsCall] = React.useState(false);
  const [website, setWebsite] = React.useState(""); // honeypot

  const [status, setStatus] = React.useState<FormStatus>("idle");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [savedUrl, setSavedUrl] = React.useState<string | null>(null);
  const [emailStatus, setEmailStatus] = React.useState<EmailStatus | null>(null);
  const [copied, setCopied] = React.useState(false);

  // Stable submissionId for retries of the exact same payload
  const submissionRef = React.useRef<{ fingerprint: string; id: string } | null>(
    null,
  );

  const intent: LeadIntent = isLowOrEfficient
    ? "price_alert"
    : isHighSavings && wantsCall
      ? "call"
      : "report";

  const getSubmissionId = (fingerprint: string): string => {
    if (submissionRef.current?.fingerprint === fingerprint) {
      return submissionRef.current.id;
    }
    const nextId = makeSubmissionId();
    submissionRef.current = { fingerprint, id: nextId };
    return nextId;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStale || status === "submitting") return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setStatus("error");
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    const fingerprint = JSON.stringify({
      email: normalizedEmail,
      intent,
      reportId: existingPublicId ?? null,
      lines: existingPublicId ? null : lines,
    });
    const submissionId = getSubmissionId(fingerprint);

    setStatus("submitting");
    setErrorMessage(null);

    try {
      const payload: Record<string, unknown> = {
        submissionId,
        email: normalizedEmail,
        intent,
        website,
      };
      if (company.trim()) payload.company = company.trim();
      if (role) payload.role = role;
      if (spendBand) payload.spendBand = spendBand;
      if (existingPublicId) {
        payload.reportId = existingPublicId;
      } else {
        payload.lines = lines;
      }

      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as
        | {
            ok: true;
            reportPath?: string;
            reportUrl?: string;
            emailStatus: EmailStatus;
          }
        | { ok: false; error?: string };

      if (res.status === 429) {
        setStatus("rate_limited");
        setErrorMessage(
          json.ok === false && json.error
            ? json.error
            : "Too many requests. Please try again later.",
        );
        return;
      }

      if (!res.ok || !json.ok) {
        setStatus("error");
        setErrorMessage(
          json.ok === false && json.error
            ? json.error
            : "We could not save your request right now. Your live report is still available above.",
        );
        return;
      }

      const url = json.reportUrl || json.reportPath || null;
      setSavedUrl(url);
      setEmailStatus(json.emailStatus);
      setStatus("success");
    } catch {
      setStatus("error");
      setErrorMessage(
        "Network error while saving your request. You can retry safely — your live report is still available above.",
      );
    }
  };

  const handleCopy = async () => {
    if (!savedUrl) return;
    const absoluteUrl = savedUrl.startsWith("http")
      ? savedUrl
      : `${window.location.origin}${savedUrl}`;
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="lead-capture"
      aria-label="Save report and follow-up"
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <h2 className="text-lg font-semibold text-slate-900">{heading}</h2>
      <p className="mt-1 text-sm text-slate-600">{subcopy}</p>

      {isStale ? (
        <div
          role="status"
          className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          Recalculate your report before saving or emailing it.
        </div>
      ) : null}

      <div aria-live="polite" className="mt-4">
        {status === "success" ? (
          <div className="space-y-3 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
            <p className="font-semibold">
              {emailStatus === "sent"
                ? "Your report has been submitted for email delivery."
                : "Your report is saved. We couldn't confirm email delivery."}
            </p>
            {isLowOrEfficient ? (
              <p className="text-xs text-emerald-900">
                Your interest in price-drop alerts has been recorded. Automated
                monitoring is not enabled in this MVP.
              </p>
            ) : null}
            {savedUrl ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={savedUrl}
                  className="rounded bg-white px-2.5 py-1.5 font-mono text-xs text-emerald-900 underline decoration-emerald-400 underline-offset-2 ring-1 ring-emerald-200"
                >
                  {savedUrl}
                </a>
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
            ) : null}
          </div>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        {/* Visually hidden honeypot field */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden"
        >
          <label htmlFor="lead-website">Website</label>
          <input
            id="lead-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="lead-email"
              className="text-sm font-medium text-slate-800"
            >
              Work email <span className="text-red-600">*</span>
            </label>
            <input
              id="lead-email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              disabled={isStale || status === "submitting"}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (status === "error" || status === "rate_limited") {
                  setStatus("idle");
                  setErrorMessage(null);
                }
              }}
              placeholder="you@company.com"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="lead-company"
              className="text-sm font-medium text-slate-800"
            >
              Company <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="lead-company"
              type="text"
              maxLength={100}
              autoComplete="organization"
              disabled={isStale || status === "submitting"}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="lead-role"
              className="text-sm font-medium text-slate-800"
            >
              Role <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <select
              id="lead-role"
              disabled={isStale || status === "submitting"}
              value={role}
              onChange={(e) => setRole(e.target.value as LeadRole | "")}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
            >
              <option value="">Select role…</option>
              {LEAD_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="lead-spend-band"
              className="text-sm font-medium text-slate-800"
            >
              Monthly LLM spend{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <select
              id="lead-spend-band"
              disabled={isStale || status === "submitting"}
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value as LeadSpendBand | "")}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
            >
              <option value="">Prefer not to say</option>
              {LEAD_SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {SPEND_BAND_LABELS[band]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isHighSavings ? (
          <label className="flex items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={wantsCall}
              disabled={isStale || status === "submitting"}
              onChange={(e) => setWantsCall(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>I&apos;d like to discuss committed capacity.</span>
          </label>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-xs text-slate-500">
            Your email, company, and role are stored separately from public
            shared reports and never included in shareable URLs.
          </p>
          <button
            type="submit"
            disabled={isStale || status === "submitting"}
            className="inline-flex items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status === "submitting" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
            {status === "submitting"
              ? "Saving…"
              : isLowOrEfficient
                ? "Record price-alert interest"
                : "Email me this report"}
          </button>
        </div>
      </form>
    </section>
  );
}
