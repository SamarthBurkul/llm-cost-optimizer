export const LANDING_COPY = {
  brand: "SpendLens",
  tagline: "Spend less on LLMs, without guessing.",
  subtitle:
    "Compare real model prices, understand your savings, and find quality-aware optimizations for your AI workloads.",
  primaryCta: "Analyze my workload",
  manualHeading: "Workload configuration",
  manualSubheading:
    "Enter 1 to 10 workloads manually, or load the example to see a complete report in seconds.",
  aiHeading: "Describe your stack in plain English",
  aiSubheading:
    "AI extraction only fills editable draft fields — it never calculates prices or savings.",
  howItWorks: [
    {
      step: "1",
      title: "Describe or enter your workload",
      description:
        "Use the editable multi-line form or describe your stack in plain English to prefill draft fields.",
    },
    {
      step: "2",
      title: "Compare quality-aware savings",
      description:
        "Deterministic math evaluates right-sizing, routing, caching, batching, and hypothetical committed capacity.",
    },
    {
      step: "3",
      title: "Save and share your report",
      description:
        "Inspect the exact formulas, then create a sanitized public link or request a copy by email.",
    },
  ],
  socialProof: {
    label: "Illustrative example (mocked)",
    summary:
      "Example scenarios show how teams evaluate support chatbots and high-volume batch classification without blind downgrades.",
    metrics: [
      { value: "18", label: "verified models in snapshot" },
      { value: "6", label: "provider groups covered" },
      { value: "100%", label: "deterministic cost math" },
    ],
  },
  faqs: [
    {
      q: "Is my data stored?",
      a: "Manual calculations run entirely in your browser and drafts are saved only in localStorage. If you use AI intake, your description text is sent to the configured LLM provider (we do not guarantee provider zero-retention). Saving or sharing a report stores a sanitized snapshot with task-based labels in PostgreSQL; optional contact details are stored separately in the leads table. Anyone with a public report link can view that snapshot.",
    },
    {
      q: "How accurate are the results?",
      a: "All pricing math uses official public pay-as-you-go rates from the dated catalog snapshot (2026-12-20). However, cache hit rates, routing shares, average-token long-context bands, and quality tiers are conservative heuristics — not binding invoice guarantees. Always evaluate model changes on representative prompts before migrating production traffic.",
    },
    {
      q: "Where do model prices come from?",
      a: "Prices come from official provider documentation (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI) captured on 2026-12-20 and versioned in src/data/models.ts. Unsupported or unverified discounts are disabled conservatively rather than guessed.",
    },
    {
      q: "What does the AI actually do?",
      a: "AI intake only extracts structured draft fields (task type, volumes, model ID, shares) from plain English and marks inferred assumptions for your review. It never calculates prices, discounts, or savings.",
    },
    {
      q: "Is SpendLens free, and what is Meterline?",
      a: "Yes, SpendLens is free with no mandatory signup wall. Meterline is a fictional company created for this assignment, and the 20% committed-capacity discount shown in reports is an illustrative assumption rather than a verified negotiated contract.",
    },
  ],
} as const;
