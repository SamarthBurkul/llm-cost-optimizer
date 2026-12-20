import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/results/ReportView";
import { loadPublicReport } from "@/features/reports/service";
import { getConfiguredReportRepository } from "@/lib/supabase/report-repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared Report — SpendLens",
  description: "Read-only SpendLens LLM cost optimization snapshot.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const dto = await loadPublicReport(id, getConfiguredReportRepository());

  if (!dto) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight text-slate-900 hover:text-emerald-800"
        >
          SpendLens
        </Link>
        <Link
          href="/"
          className="inline-flex items-center rounded-md bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
        >
          Analyze your own workload
        </Link>
      </header>

      <div className="mb-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        Read-only snapshot saved with pricing version{" "}
        <span className="font-semibold text-slate-800">{dto.pricingVersion}</span>.
        Anyone with this link can view these workload estimates and calculated savings.
      </div>

      <ReportView
        lines={dto.lines}
        report={dto.report}
        readOnly
      />
    </main>
  );
}
