import Link from "next/link";

export default function ReportNotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        Report not found
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        This shared report link is invalid, unavailable, or could not be loaded.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
      >
        Analyze your own workload
      </Link>
    </main>
  );
}
