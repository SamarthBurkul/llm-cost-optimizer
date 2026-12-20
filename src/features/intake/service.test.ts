import { describe, expect, it, vi } from "vitest";
import { normalizeIntake } from "@/features/intake/normalize";
import { runIntake } from "@/features/intake/service";
import { readBoundedJson } from "@/lib/guards/body";
import {
  reserveLlmBudget,
  settleLlmBudget,
  validateSpendCapConfig,
  type SpendCapConfig,
} from "@/lib/guards/spend-cap";
import { InMemoryCounterStore } from "@/lib/guards/store";
import type { LlmConfig } from "@/lib/llm/client";

const TEST_LLM_CONFIG: LlmConfig = {
  baseUrl: "https://example.invalid/v1",
  apiKey: "test-key-never-used",
  model: "test-model",
  inputPricePerM: 1,
  outputPricePerM: 2,
  maxInputTokens: 4_000,
  maxOutputTokens: 2_000,
  maxCompletionTokens: 2_000,
  dailyCapUsd: 0.01, // 10,000 micro-USD cap; worst-case = 4000*1 + 2000*2 = 8,000 micro-USD
};

describe("Task 5A: guards, atomic spend cap, and AI intake", () => {
  it("enforces bounded JSON reading and content-type checks", async () => {
    const wrongType = new Request("http://localhost/api/intake", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ description: "hello world test" }),
    });
    expect((await readBoundedJson(wrongType, 1024)).ok).toBe(false);

    const tooLarge = new Request("http://localhost/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: "x".repeat(500) }),
    });
    const res = await readBoundedJson(tooLarge, 100);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(413);
  });

  it("fails closed on invalid pricing or spend-cap config", () => {
    const badCap: SpendCapConfig = { ...TEST_LLM_CONFIG, dailyCapUsd: 10 }; // > $5 max
    expect(validateSpendCapConfig(badCap).ok).toBe(false);

    const nanPrice: SpendCapConfig = {
      ...TEST_LLM_CONFIG,
      inputPricePerM: Number.NaN,
    };
    expect(validateSpendCapConfig(nanPrice).ok).toBe(false);
  });

  it("prevents concurrent reservations from overshooting the daily cap and isolates UTC days", async () => {
    const store = new InMemoryCounterStore();
    const day1 = new Date("2026-12-20T23:59:00Z");
    const day2 = new Date("2026-12-21T00:01:00Z");

    const [r1, r2] = await Promise.all([
      reserveLlmBudget(store, TEST_LLM_CONFIG, day1),
      reserveLlmBudget(store, TEST_LLM_CONFIG, day1),
    ]);
    const okCount = [r1, r2].filter((r) => r.ok).length;
    expect(okCount).toBe(1);

    // Next UTC day gets a fresh bucket
    const nextDay = await reserveLlmBudget(store, TEST_LLM_CONFIG, day2);
    expect(nextDay.ok).toBe(true);
  });

  it("refunds unused reservation once, retains on missing usage or timeout", async () => {
    const store = new InMemoryCounterStore();
    const day = new Date("2026-12-20T12:00:00Z");
    const res = await reserveLlmBudget(store, TEST_LLM_CONFIG, day);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // Missing usage retains reservation
    const missing = await settleLlmBudget(store, res.reservation, null, TEST_LLM_CONFIG);
    expect(missing.settled).toBe(false);
    expect(await store.getSpend(res.reservation.dayKey)).toBe(8_000);

    // Valid usage (500 in * 1 + 250 out * 2 = 1,000 micro-USD) refunds 7,000 once
    const first = await settleLlmBudget(
      store,
      res.reservation,
      { inputTokens: 500, outputTokens: 250 },
      TEST_LLM_CONFIG,
    );
    expect(first.refundedMicroUsd).toBe(7_000);
    expect(await store.getSpend(res.reservation.dayKey)).toBe(1_000);

    const dup = await settleLlmBudget(
      store,
      res.reservation,
      { inputTokens: 500, outputTokens: 250 },
      TEST_LLM_CONFIG,
    );
    expect(dup.settled).toBe(false);
    expect(dup.refundedMicroUsd).toBe(0);
    expect(await store.getSpend(res.reservation.dayKey)).toBe(1_000);
  });

  it("fails closed when Redis/LLM config is missing, rejects over-cap before calling LLM, and enforces rate limits", async () => {
    const unconfigured = await runIntake(
      { description: "Support bot with 40k conversations a month" },
      "ip:test",
      { store: null, llmConfig: null },
    );
    expect(unconfigured.ok).toBe(false);
    if (!unconfigured.ok) expect(unconfigured.status).toBe(503);

    const store = new InMemoryCounterStore();
    const callLlm = vi.fn(async () => ({
      text: JSON.stringify({
        lines: [
          {
            label: "Support bot",
            modelId: "unknown-model-id",
            requestsPerMonth: 40_000,
            avgInputTokens: null,
            avgOutputTokens: null,
            taskType: "chat",
            quality: null,
            cachedPrefixShare: null,
            batchableShare: null,
            inferredFields: ["modelId"],
          },
        ],
        assumptions: ["Assumed defaults for missing token counts."],
      }),
      usage: { inputTokens: 1000, outputTokens: 500 },
    }));

    const okRes = await runIntake(
      { description: "Support bot with 40k conversations a month" },
      "ip:client1",
      { store, llmConfig: TEST_LLM_CONFIG, callLlm },
    );
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.lines[0].modelId).toBe("");
      expect(okRes.data.lines[0].needsModelReview).toBe(true);
      expect(okRes.data.lines[0].inferredFields).toContain("avgInputTokens");
      expect(okRes.data.lines[0].inferredFields).toContain("quality");
    }

    // Timeout retains full reservation and next call hitting cap never invokes LLM
    const timeoutLlm = vi.fn(async () => {
      throw new Error("timeout");
    });
    const capStore = new InMemoryCounterStore();
    const timedOut = await runIntake(
      { description: "Support bot with 40k conversations a month" },
      "ip:client2",
      { store: capStore, llmConfig: TEST_LLM_CONFIG, callLlm: timeoutLlm },
    );
    expect(timedOut.ok).toBe(false);
    expect(timeoutLlm).toHaveBeenCalledTimes(1);

    const rejected = await runIntake(
      { description: "Support bot with 40k conversations a month" },
      "ip:client2",
      { store: capStore, llmConfig: TEST_LLM_CONFIG, callLlm: timeoutLlm },
    );
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.code).toBe("daily_cap");
    expect(timeoutLlm).toHaveBeenCalledTimes(1);

    // Rate limit (5/min)
    const rlStore = new InMemoryCounterStore();
    for (let i = 0; i < 5; i += 1) {
      await runIntake(
        { description: "Support bot with 40k conversations a month" },
        "ip:spammer",
        {
          store: rlStore,
          llmConfig: { ...TEST_LLM_CONFIG, dailyCapUsd: 5 },
          callLlm: async () => ({ text: "{bad json", usage: { inputTokens: 10, outputTokens: 10 } }),
        },
      );
    }
    const limited = await runIntake(
      { description: "Support bot with 40k conversations a month" },
      "ip:spammer",
      {
        store: rlStore,
        llmConfig: { ...TEST_LLM_CONFIG, dailyCapUsd: 5 },
        callLlm: timeoutLlm,
      },
    );
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.status).toBe(429);
      expect(limited.code).toBe("rate_limited");
    }
  });

  it("normalizes partial intake outputs with safe task defaults and inferred tags", () => {
    const normalized = normalizeIntake({
      lines: [
        {
          label: null,
          modelId: "gpt-6.2-sol",
          requestsPerMonth: null,
          avgInputTokens: null,
          avgOutputTokens: null,
          taskType: null,
          quality: null,
          cachedPrefixShare: null,
          batchableShare: null,
          inferredFields: [],
        },
      ],
      assumptions: ["Converted daily volume."],
    });
    const line = normalized.lines[0];
    expect(line.taskType).toBe("chat");
    expect(line.quality).toBe("good_enough");
    expect(line.requestsPerMonth).toBe("");
    expect(line.inferredFields).toContain("taskType");
    expect(line.inferredFields).toContain("requestsPerMonth");
    expect(line.inferredFields).toContain("avgInputTokens");
  });
});
