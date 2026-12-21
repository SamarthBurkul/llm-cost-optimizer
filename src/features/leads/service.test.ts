import { describe, expect, it, vi } from "vitest";
import { InMemoryReportRepository } from "@/features/reports/repository";
import { InMemoryCounterStore } from "@/lib/guards/store";
import type { Mailer } from "@/lib/email/resend";
import type { WorkloadLine } from "@/types/workload";
import { InMemoryLeadRepository } from "./repository";
import { leadRequestSchema } from "./schema";
import { createLead } from "./service";

const VALID_LINE: WorkloadLine = {
  id: "wl-1",
  label: "Private customer label secret@acme.test",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 100_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  quality: "good_enough",
  cachedPrefixShare: 0.5,
  batchableShare: 0,
};

function makeDeps(overrides: {
  mailer?: Mailer;
  recipientBucketFn?: (email: string) => string | null;
  configured?: boolean;
} = {}) {
  const configured = overrides.configured ?? true;
  const leadRepo = configured ? new InMemoryLeadRepository() : null;
  const reportRepo = configured ? new InMemoryReportRepository() : null;
  const store = configured ? new InMemoryCounterStore() : null;
  const mailer: Mailer =
    overrides.mailer ?? { send: vi.fn(async () => "sent" as const) };

  return {
    leadRepo,
    reportRepo,
    store,
    mailer,
    getRecipientBucketId:
      overrides.recipientBucketFn ?? ((email: string) => `rcpt:hash:${email}`),
    canonicalOrigin: "https://spendlens.example",
  };
}

describe("Task 6: lead validation", () => {
  const validPayload = {
    submissionId: "11111111-1111-4111-8111-111111111111",
    email: "  Founder@Acme.Test  ",
    company: "Acme",
    role: "founder" as const,
    spendBand: "5k_20k" as const,
    intent: "report" as const,
    lines: [VALID_LINE],
  };

  it("accepts valid lead input and normalizes email to lowercase", () => {
    const parsed = leadRequestSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("founder@acme.test");
    }
  });

  it("rejects invalid email, invalid role, unexpected fields, and missing/both reportId and lines", () => {
    expect(
      leadRequestSchema.safeParse({ ...validPayload, email: "not-an-email" }).success,
    ).toBe(false);

    expect(
      leadRequestSchema.safeParse({ ...validPayload, role: "ceo_magic" }).success,
    ).toBe(false);

    expect(
      leadRequestSchema.safeParse({ ...validPayload, extraField: true }).success,
    ).toBe(false);

    expect(
      leadRequestSchema.safeParse({
        submissionId: validPayload.submissionId,
        email: "a@b.co",
        intent: "report",
      }).success,
    ).toBe(false);

    expect(
      leadRequestSchema.safeParse({
        ...validPayload,
        reportId: "abcdefghijklmnopqrstuv",
      }).success,
    ).toBe(false);
  });
});

describe("Task 6: lead service, idempotency, abuse protection, and email", () => {
  it("honeypot performs zero DB, Redis, or email side effects", async () => {
    const deps = makeDeps();
    const res = await createLead(
      {
        submissionId: "22222222-2222-4222-8222-222222222222",
        email: "bot@spam.test",
        intent: "report",
        website: "https://spam.example",
      },
      "ip:bot",
      deps,
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.botIgnored).toBe(true);
      expect(res.emailStatus).toBe("skipped");
    }
    expect(deps.mailer.send).not.toHaveBeenCalled();
  });

  it("fails closed when database/redis/salt config is missing", async () => {
    const unconfigured = makeDeps({ configured: false });
    const res1 = await createLead(
      {
        submissionId: "33333333-3333-4333-8333-333333333333",
        email: "user@example.com",
        intent: "report",
        lines: [VALID_LINE],
      },
      "ip:1",
      unconfigured,
    );
    expect(res1.ok).toBe(false);
    if (!res1.ok) expect(res1.status).toBe(503);

    const missingSalt = makeDeps({ recipientBucketFn: () => null });
    const res2 = await createLead(
      {
        submissionId: "33333333-3333-4333-8333-333333333333",
        email: "user@example.com",
        intent: "report",
        lines: [VALID_LINE],
      },
      "ip:1",
      missingSalt,
    );
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.status).toBe(503);
  });

  it("enforces per-client (5/hr) and per-recipient (3/day) rate limits", async () => {
    const deps = makeDeps();

    // 3 to same recipient -> allowed; 4th -> 429
    for (let i = 1; i <= 3; i += 1) {
      const r = await createLead(
        {
          submissionId: `44444444-4444-4444-8444-44444444440${i}`,
          email: "same@example.com",
          intent: "report",
          lines: [VALID_LINE],
        },
        `ip:client-${i}`,
        deps,
      );
      expect(r.ok).toBe(true);
    }

    const rcptLimited = await createLead(
      {
        submissionId: "44444444-4444-4444-8444-444444444404",
        email: "same@example.com",
        intent: "report",
        lines: [VALID_LINE],
      },
      "ip:client-4",
      deps,
    );
    expect(rcptLimited.ok).toBe(false);
    if (!rcptLimited.ok) expect(rcptLimited.status).toBe(429);

    // 5 from same client to distinct recipients -> allowed; 6th -> 429
    const clientDeps = makeDeps();
    for (let i = 1; i <= 5; i += 1) {
      const r = await createLead(
        {
          submissionId: `55555555-5555-4555-8555-55555555550${i}`,
          email: `u${i}@example.com`,
          intent: "report",
          lines: [VALID_LINE],
        },
        "ip:heavy",
        clientDeps,
      );
      expect(r.ok).toBe(true);
    }
    const clientLimited = await createLead(
      {
        submissionId: "55555555-5555-4555-8555-555555555506",
        email: "u6@example.com",
        intent: "report",
        lines: [VALID_LINE],
      },
      "ip:heavy",
      clientDeps,
    );
    expect(clientLimited.ok).toBe(false);
    if (!clientLimited.ok) expect(clientLimited.status).toBe(429);
  });

  it("reuses existing saved report by publicId, maps to internal UUID, rejects unknown publicId", async () => {
    const deps = makeDeps();
    const unknown = await createLead(
      {
        submissionId: "66666666-6666-4666-8666-666666666661",
        email: "a@example.com",
        intent: "report",
        reportId: "missingReportPublicId123",
      },
      "ip:1",
      deps,
    );
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.status).toBe(404);

    // First create via lines
    const first = await createLead(
      {
        submissionId: "66666666-6666-4666-8666-666666666662",
        email: "a@example.com",
        intent: "report",
        lines: [VALID_LINE],
      },
      "ip:1",
      deps,
    );
    expect(first.ok).toBe(true);
    if (!first.ok || !first.publicId) return;

    const storedReport = await deps.reportRepo!.getByPublicId(first.publicId);
    expect(storedReport?.id).toBeDefined();
    expect(storedReport?.id).not.toBe(first.publicId);

    // Second lead referencing same publicId uses internal UUID FK
    const second = await createLead(
      {
        submissionId: "66666666-6666-4666-8666-666666666663",
        email: "b@example.com",
        intent: "call",
        reportId: first.publicId,
      },
      "ip:2",
      deps,
    );
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.publicId).toBe(first.publicId);
    }

    const storedLead = await deps.leadRepo!.findBySubmissionId(
      "66666666-6666-4666-8666-666666666663",
    );
    expect(storedLead?.reportId).toBe(storedReport?.id);
  });

  it("prevents duplicate emails on retries, rejects incompatible submissionId reuse, and preserves report on email failure/skipped", async () => {
    const sendFn = vi.fn(async () => "sent" as const);
    const deps = makeDeps({ mailer: { send: sendFn } });

    const payload = {
      submissionId: "77777777-7777-4777-8777-777777777771",
      email: "repeat@example.com",
      intent: "report" as const,
      lines: [VALID_LINE],
    };

    const r1 = await createLead(payload, "ip:1", deps);
    const r2 = await createLead(payload, "ip:1", deps);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.duplicate).toBe(true);
    }
    expect(sendFn).toHaveBeenCalledTimes(1);

    // Incompatible reuse of same submissionId -> 409
    const conflict = await createLead(
      { ...payload, email: "other@example.com" },
      "ip:1",
      deps,
    );
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) expect(conflict.status).toBe(409);

    // Email failure preserves report & lead with status 'failed'
    const failDeps = makeDeps({
      mailer: { send: vi.fn(async () => "failed" as const) },
    });
    const failedRes = await createLead(
      {
        submissionId: "88888888-8888-4888-8888-888888888881",
        email: "fail@example.com",
        intent: "price_alert",
        lines: [VALID_LINE],
      },
      "ip:1",
      failDeps,
    );
    expect(failedRes.ok).toBe(true);
    if (failedRes.ok) {
      expect(failedRes.emailStatus).toBe("failed");
      expect(failedRes.reportUrl).toContain("/r/");
    }

    // Missing email config produces 'skipped' and preserves report
    const skipDeps = makeDeps({
      mailer: { send: vi.fn(async () => "skipped" as const) },
    });
    const skippedRes = await createLead(
      {
        submissionId: "99999999-9999-4999-8999-999999999991",
        email: "skip@example.com",
        intent: "price_alert",
        lines: [VALID_LINE],
      },
      "ip:1",
      skipDeps,
    );
    expect(skippedRes.ok).toBe(true);
    if (skippedRes.ok) {
      expect(skippedRes.emailStatus).toBe("skipped");
      expect(skippedRes.reportUrl).toContain("/r/");
    }
  });
});
