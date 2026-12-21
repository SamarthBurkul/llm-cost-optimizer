import { describe, expect, it } from "vitest";
import { escapeHtml, renderReportEmail } from "./email-template";

describe("email-template", () => {
  it("renders subject, HTML, and plain text with estimated wording and no private fields", () => {
    const rendered = renderReportEmail({
      report: {
        baselineMonthly: 3500,
        finalMonthly: 1500,
        annualSavings: 24000,
        pricingVersion: "2026-12-20",
      },
      reportUrl: "https://spendlens.example/r/abc123def4567890?a=1&b=<tag>",
    });

    expect(rendered.subject).toContain("$24,000/year in potential savings");
    expect(rendered.html).toContain("$3,500");
    expect(rendered.html).toContain("$1,500");
    expect(rendered.html).toContain("2026-12-20");
    expect(rendered.html).toContain("&lt;tag&gt;");
    expect(rendered.html).toContain("&amp;b=");
    expect(rendered.html).not.toContain("<tag>");
    expect(rendered.text).toContain("potential annual savings".toLowerCase().replace("p", "P"));
    expect(rendered.text).toContain("not guaranteed savings");
  });

  it("escapes HTML special characters", () => {
    expect(escapeHtml(`<script>"a"&'b'</script>`)).toBe(
      "&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;",
    );
  });
});
