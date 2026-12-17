import { describe, expect, it } from "vitest";
import { formatUsd } from "@/lib/format";

describe("formatUsd", () => {
  it("formats values >= 1000 with 0 decimals", () => {
    expect(formatUsd(1234.5)).toBe("$1,235");
  });

  it("formats values < 1000 with 2 decimals", () => {
    expect(formatUsd(12.5)).toBe("$12.50");
  });

  it("formats zero with 2 decimals", () => {
    expect(formatUsd(0)).toBe("$0.00");
  });
});
