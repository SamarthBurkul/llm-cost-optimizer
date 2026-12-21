import { describe, expect, it } from "vitest";
import { PRODUCTION_CATALOG, listModelIds } from "@/data/catalog";
import { calculateReport } from "@/features/cost-engine/calculator";
import { getVerdictMessaging } from "@/features/results/messaging";
import {
  ASSIGNMENT_EXAMPLE_LINES,
  draftLineToWorkloadCandidate,
} from "@/features/workload/defaults";
import {
  DRAFT_STORAGE_KEY,
  loadDraft,
  saveDraft,
  type StorageLike,
} from "@/features/workload/persistence";
import { createWorkloadSchema } from "@/features/workload/schema";
import { LEVER_KEYS } from "@/types/report";

function createMockStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe("Task 4: workload defaults, persistence, and messaging", () => {
  it("assignment example passes strict catalog-backed validation and reconciles levers", () => {
    const schema = createWorkloadSchema(listModelIds());
    const candidates = ASSIGNMENT_EXAMPLE_LINES.map(draftLineToWorkloadCandidate);
    const parsed = schema.safeParse(candidates);
    expect(parsed.success).toBe(true);

    if (parsed.success) {
      const report = calculateReport(parsed.data, PRODUCTION_CATALOG);
      const leverSum = LEVER_KEYS.reduce(
        (acc, key) => acc + report.levers[key],
        0,
      );
      expect(leverSum).toBeCloseTo(report.monthlySavings, 8);
      expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12, 8);
      // Verify percent values stored as fractions (0..1)
      expect(parsed.data[0].cachedPrefixShare).toBe(0.65);
      expect(parsed.data[1].batchableShare).toBe(1);
    }
  });

  it("persists and restores incomplete drafts (blank requests and modelId)", () => {
    const storage = createMockStorage();
    const draft = {
      lines: [
        {
          id: "draft-1",
          label: "My WIP",
          modelId: "",
          requestsPerMonth: "" as const,
          avgInputTokens: 1200,
          avgOutputTokens: 300,
          taskType: "chat" as const,
          quality: "good_enough" as const,
          cachedPrefixShare: 0.5,
          batchableShare: 0,
          inferredFields: ["avgInputTokens" as const],
        },
      ],
    };

    expect(saveDraft(storage, draft)).toBe(true);
    const restored = loadDraft(storage);
    expect(restored.draft).not.toBeNull();
    expect(restored.clearedUnknownModels).toBe(0);
    expect(restored.draft?.lines[0].requestsPerMonth).toBe("");
    expect(restored.draft?.lines[0].modelId).toBe("");
    expect(restored.draft?.lines[0].label).toBe("My WIP");
  });

  it("handles corrupt localStorage safely without throwing", () => {
    const storage = createMockStorage();
    storage.setItem(DRAFT_STORAGE_KEY, "{not-valid-json");
    const res = loadDraft(storage);
    expect(res.draft).toBeNull();
    expect(res.clearedUnknownModels).toBe(0);
  });

  it("clears deprecated/unknown model IDs for review without deleting the workload", () => {
    const storage = createMockStorage();
    saveDraft(storage, {
      lines: [
        {
          id: "old-1",
          label: "Legacy bot",
          modelId: "deprecated-model-xyz",
          requestsPerMonth: 50_000,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: "chat",
          quality: "good_enough",
          cachedPrefixShare: 0.2,
          batchableShare: 0,
          inferredFields: [],
        },
      ],
    });

    const res = loadDraft(storage);
    expect(res.draft?.lines).toHaveLength(1);
    expect(res.draft?.lines[0].modelId).toBe("");
    expect(res.draft?.lines[0].needsModelReview).toBe(true);
    expect(res.draft?.lines[0].requestsPerMonth).toBe(50_000);
    expect(res.clearedUnknownModels).toBe(1);
  });

  it("returns appropriate verdict messaging for high, low/efficient, and moderate savings", () => {
    const high = getVerdictMessaging({
      verdict: "high",
      alreadyEfficient: false,
      monthlySavings: 1500,
    });
    expect(high.ctaLabel).toBe("Talk to Meterline");

    const low = getVerdictMessaging({
      verdict: "low",
      alreadyEfficient: false,
      monthlySavings: 49.99,
    });
    expect(low.headline).toBe(
      "Your current setup is already close to efficient.",
    );
    expect(low.ctaLabel).toBe("Notify me when prices drop for my stack");

    const atFifty = getVerdictMessaging({
      verdict: "moderate",
      alreadyEfficient: false,
      monthlySavings: 50,
    });
    expect(atFifty.tone).toBe("moderate");

    const at999 = getVerdictMessaging({
      verdict: "moderate",
      alreadyEfficient: false,
      monthlySavings: 999.99,
    });
    expect(at999.tone).toBe("moderate");

    const at1000 = getVerdictMessaging({
      verdict: "high",
      alreadyEfficient: false,
      monthlySavings: 1000,
    });
    expect(at1000.ctaLabel).toBe("Talk to Meterline");

    const efficient = getVerdictMessaging({
      verdict: "moderate",
      alreadyEfficient: true,
      monthlySavings: 120,
    });
    expect(efficient.tone).toBe("efficient");
  });
});
