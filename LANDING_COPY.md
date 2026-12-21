# Landing Copy — SpendLens

Single source of truth in code: [`src/content/landing.ts`](src/content/landing.ts).

## Hero

- **Headline:** Spend less on LLMs, without guessing.
- **Subheadline:** Compare real model prices, understand your savings, and find quality-aware optimizations for your AI workloads.
- **Primary CTA:** Analyze my workload (`#analyzer`)

## How it works

1. **Describe or enter your workload** — Use the editable multi-line form or describe your stack in plain English to prefill draft fields.
2. **Compare quality-aware savings** — Deterministic math evaluates right-sizing, routing, caching, batching, and hypothetical committed capacity.
3. **Save and share your report** — Inspect the exact formulas, then create a sanitized public link or request a copy by email.

## Illustrative example (mocked)

> Clearly labeled as **Illustrative example (mocked)** in the UI — no fabricated customer logos, company names, or claimed production results.

Summary: Example scenarios show how teams evaluate support chatbots and high-volume batch classification without blind downgrades.

- `18` verified models in snapshot
- `6` provider groups covered
- `100%` deterministic cost math

## Lead capture messaging (live report only, never shown on public `/r/[id]`)

- **High savings (`>= $1,000/mo` and `verdict === "high"`):**
  - Heading: *Explore more savings with Meterline*
  - Explicit optional checkbox: *"I'd like to discuss committed capacity."*
- **Low savings (`< $50/mo`) or already efficient:**
  - Heading: *Notify me when prices drop for my stack*
  - Clarifies: *"This MVP records your interest in price-drop alerts for your stack. Automated price monitoring and alert emails are not yet enabled."*
- **Moderate savings:**
  - Heading: *Email me this report*

## FAQ (native `<details>/<summary>`)

1. **Is my data stored?**  
   Manual calculations run entirely in your browser and drafts are saved only in `localStorage`. If you use AI intake, your description text is sent to the configured LLM provider (we do not guarantee provider zero-retention). Saving or sharing a report stores a sanitized snapshot with task-based labels in PostgreSQL; optional contact details are stored separately in the `leads` table. Anyone with a public report link can view that snapshot.
2. **How accurate are the results?**  
   All pricing math uses official public pay-as-you-go rates from the dated catalog snapshot (`2026-12-20`). However, cache hit rates, routing shares, average-token long-context bands, and quality tiers are conservative heuristics — not binding invoice guarantees. Always evaluate model changes on representative prompts before migrating production traffic.
3. **Where do model prices come from?**  
   Prices come from official provider documentation (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI) captured on `2026-12-20` and versioned in `src/data/models.ts`. Unsupported or unverified discounts are disabled conservatively rather than guessed.
4. **What does the AI actually do?**  
   AI intake only extracts structured draft fields (task type, volumes, model ID, shares) from plain English and marks inferred assumptions for your review. It never calculates prices, discounts, or savings.
5. **Is SpendLens free, and what is Meterline?**  
   Yes, SpendLens is free with no mandatory signup wall. Meterline is a fictional company created for this assignment, and the 20% committed-capacity discount shown in reports is an illustrative assumption rather than a verified negotiated contract.
