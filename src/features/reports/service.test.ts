import { describe, expect, it } from "vitest";
import { InMemoryReportRepository } from "@/features/reports/repository";
import {
  createShareableReport,
  isValidPublicId,
  loadPublicReport,
} from "@/features/reports/service";
import { InMemoryCounterStore } from "@/lib/guards/store";
import type { WorkloadLine } from "@/types/workload";

const VALID_LINE: WorkloadLine = {
  id: "secret-line-id",
  label: "Acme Corp private customer email support@acme.test",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 100_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  quality: "good_enough",
  cachedPrefixShare: 0,
  batchableShare: 0,
};

describe("Task 5B: report persistence, server authority, and public DTO", () => {
  it("rejects invalid payloads and forged client-supplied savings/result fields", async () => {
    const repo = new InMemoryReportRepository();
    const store = new InMemoryCounterStore();

    const bad = await createShareableReport({ lines: [] }, "ip:1", {
      repository: repo,
      store,
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.status).toBe(400);

    const forged = await createShareableReport(
      {
        lines: [VALID_LINE],
        result: { monthlySavings: 999_999 },
      },
      "ip:1",
      { repository: repo, store },
    );
    expect(forged.ok).toBe(false);
    if (!forged.ok) expect(forged.status).toBe(400);
  });

  it("recomputes on server, strips private labels, returns public DTO, and preserves historical pricingVersion", async () => {
    const repo = new InMemoryReportRepository();
    const store = new InMemoryCounterStore();

    const created = await createShareableReport(
      { lines: [VALID_LINE] },
      "ip:1",
      { repository: repo, store },
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(isValidPublicId(created.publicId)).toBe(true);
    expect(created.path).toBe(`/r/${created.publicId}`);

    const loaded = await loadPublicReport(created.publicId, repo);
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    // Server-computed baseline: 100k * (2000*8 + 500*40) / 1e6 = $3,600
    expect(loaded.report.baselineMonthly).toBeCloseTo(3600, 8);
    expect(loaded.lines[0].label).not.toContain("Acme Corp");
    expect(loaded.lines[0].label).not.toContain("support@acme.test");
    expect(loaded.lines[0].label).toContain("Workload 1");

    // Unknown or invalid IDs return null safely
    expect(await loadPublicReport("short", repo)).toBeNull();
    expect(await loadPublicReport("abcdefghijklmnopqrstuvwx", repo)).toBeNull();

    // Historical report with retired model ID still renders using stored snapshot
    const historicalId = "historicalSnapshotId1234";
    await repo.insert({
      publicId: historicalId,
      input: [{ ...VALID_LINE, modelId: "retired-2025-model" }],
      result: {
        ...loaded.report,
        pricingVersion: "2025-01-01",
      },
      pricingVersion: "2025-01-01",
      monthlySavings: loaded.report.monthlySavings,
    });

    const historical = await loadPublicReport(historicalId, repo);
    expect(historical).not.toBeNull();
    expect(historical?.pricingVersion).toBe("2025-01-01");
    expect(historical?.report.baselineMonthly).toBeCloseTo(3600, 8);
  });

  it("returns 503 when repository or rate-limit store is unavailable", async () => {
    const res = await createShareableReport({ lines: [VALID_LINE] }, "ip:1", {
      repository: null,
      store: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(503);
  });
});
