import type { ModelPricing } from "@/types/pricing";

export const PRICING_CHECKED_ON = "2026-12-20";
export const PRICING_VERSION = "2026-12-20";

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;

export type ProviderId = (typeof PROVIDERS)[number];

export const PRODUCTION_MODELS: ModelPricing[] = [
  // OpenAI (verified 2026-12-20 from developers.openai.com/api/docs/pricing)
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    displayName: "GPT-6.3 Astra",
    sizeClass: "flagship",
    inputPerM: 8.0,
    outputPerM: 40.0,
    cache: {
      readPerM: 0.4,
      writePerM: 10.0,
      minTokens: 1024,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    longContext: {
      thresholdInputTokens: 272_000,
      inputPerM: 16.0,
      outputPerM: 60.0,
      cache: {
        readPerM: 0.8,
        writePerM: 20.0,
        minTokens: 1024,
      },
    },
    limitations: [
      "OpenAI cache write rate reflects the default 30-minute TTL (1.25x input); 12-hour retention writes cost 2.5x input.",
      "Background mode (2h/8h at 30%/40% off) is omitted in favor of the standard 24h Batch API (50% off).",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    displayName: "GPT-6.2 Sol",
    sizeClass: "mid",
    inputPerM: 2.0,
    outputPerM: 10.0,
    cache: {
      readPerM: 0.1,
      writePerM: 2.5,
      minTokens: 1024,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    longContext: {
      thresholdInputTokens: 272_000,
      inputPerM: 4.0,
      outputPerM: 15.0,
      cache: {
        readPerM: 0.2,
        writePerM: 5.0,
        minTokens: 1024,
      },
    },
    limitations: [
      "OpenAI cache write rate reflects the default 30-minute TTL (1.25x input); 12-hour retention writes cost 2.5x input.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    displayName: "GPT-6 Luna",
    sizeClass: "small",
    inputPerM: 0.1,
    outputPerM: 0.5,
    cache: {
      readPerM: 0.01,
      writePerM: 0.125,
      minTokens: 1024,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    longContext: {
      thresholdInputTokens: 272_000,
      inputPerM: 0.2,
      outputPerM: 0.75,
      cache: {
        readPerM: 0.02,
        writePerM: 0.25,
        minTokens: 1024,
      },
    },
    limitations: [
      "OpenAI cache write rate reflects the default 30-minute TTL (1.25x input); 12-hour retention writes cost 2.5x input.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },

  // Anthropic (verified 2026-12-20 from platform.claude.com/docs/en/about-claude/pricing)
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    displayName: "Claude Fable 5.2",
    sizeClass: "flagship",
    inputPerM: 8.0,
    outputPerM: 40.0,
    cache: {
      readPerM: 0.2,
      writePerM: 10.0,
      minTokens: 512,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    limitations: [
      "Anthropic cache write rate reflects the 5-minute TTL (1.25x input); 1-hour TTL writes cost 2x input.",
      "US-only data residency (inference_geo: 'us') adds a 1.1x multiplier not applied by default.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    displayName: "Claude Opus 5.5",
    sizeClass: "flagship",
    inputPerM: 4.0,
    outputPerM: 20.0,
    cache: {
      readPerM: 0.2,
      writePerM: 5.0,
      minTokens: 512,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    limitations: [
      "Anthropic cache write rate reflects the 5-minute TTL (1.25x input); 1-hour TTL writes cost 2x input.",
      "US-only data residency (inference_geo: 'us') adds a 1.1x multiplier not applied by default.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    sizeClass: "mid",
    inputPerM: 2.0,
    outputPerM: 10.0,
    cache: {
      readPerM: 0.1,
      writePerM: 2.5,
      minTokens: 512,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    limitations: [
      "Anthropic cache write rate reflects the 5-minute TTL (1.25x input); 1-hour TTL writes cost 2x input.",
      "US-only data residency (inference_geo: 'us') adds a 1.1x multiplier not applied by default.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    sizeClass: "small",
    inputPerM: 0.1,
    outputPerM: 0.5,
    cache: {
      readPerM: 0.01,
      writePerM: 0.125,
      minTokens: 512,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    longContext: {
      thresholdInputTokens: 100_000,
      inputPerM: 0.5,
      outputPerM: 2.5,
      cache: {
        readPerM: 0.05,
        writePerM: 0.625,
        minTokens: 512,
      },
    },
    limitations: [
      "Anthropic cache write rate reflects the 5-minute TTL (1.25x input); prompts >100k tokens shift to $0.50/$2.50 per 1M tokens.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },

  // Google Gemini (verified 2026-12-20 from ai.google.dev/gemini-api/docs/pricing)
  {
    id: "gemini-4-carbon",
    provider: "google",
    displayName: "Gemini 4 Carbon",
    sizeClass: "flagship",
    inputPerM: 4.0,
    outputPerM: 20.0,
    cache: {
      readPerM: 0.2,
      writePerM: 4.0,
      minTokens: 4096,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    limitations: [
      "Gemini 4 supports implicit caching only (4,096-token floor; no write surcharge as of 2026-12-20, changing to 1.25x write on 2027-01-12).",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-helium",
    provider: "google",
    displayName: "Gemini Helium",
    sizeClass: "mid",
    inputPerM: 1.5,
    outputPerM: 7.5,
    cache: {
      readPerM: 0.075,
      writePerM: 1.5,
      minTokens: 4096,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    limitations: [
      "Gemini 4 supports implicit caching only (4,096-token floor; no write surcharge as of 2026-12-20, changing to 1.25x write on 2027-01-12).",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    displayName: "Gemini 3.5 Flash-Lite",
    sizeClass: "small",
    inputPerM: 0.3,
    outputPerM: 2.5,
    cache: {
      readPerM: 0.03,
      writePerM: 0.3,
      minTokens: 4096,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    limitations: [
      "Explicit context caching on Gemini 3.5 Flash-Lite also incurs $1.00 / 1M tokens / hour storage fee, which is not modeled per-request in the MVP.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },

  // Mistral (verified 2026-12-20 from docs.mistral.ai/inference/pricing)
  {
    id: "mistral-large-4",
    provider: "mistral",
    displayName: "Mistral Large 4",
    sizeClass: "flagship",
    inputPerM: 0.7,
    outputPerM: 2.1,
    cache: {
      readPerM: 0.07,
      writePerM: 0.7,
      minTokens: 64,
    },
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    limitations: [
      "Mistral docs do not confirm stacking between Batch API (50% off) and prompt caching; treated conservatively as non-stacking.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
  },
  {
    id: "mistral-small-2603",
    provider: "mistral",
    displayName: "Mistral Small 4",
    sizeClass: "mid",
    inputPerM: 0.15,
    outputPerM: 0.6,
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    limitations: [
      "Mistral Small 4 lists no cached input pricing on docs.mistral.ai/inference/pricing; prompt caching is disabled.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
  },
  {
    id: "ministral-3b-2512",
    provider: "mistral",
    displayName: "Ministral 3 (3B)",
    sizeClass: "small",
    inputPerM: 0.1,
    outputPerM: 0.1,
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    limitations: [
      "Ministral 3 (3B) lists no cached input pricing on docs.mistral.ai/inference/pricing; prompt caching is disabled.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
  },

  // DeepSeek (verified 2026-12-20 from api-docs.deepseek.com/quick_start/pricing)
  // Note: DeepSeek offers only two current text API models (no third smaller model).
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    displayName: "DeepSeek V4 Pro",
    sizeClass: "flagship",
    inputPerM: 1.32,
    outputPerM: 3.96,
    cache: {
      readPerM: 0.044,
      writePerM: 1.32,
    },
    limitations: [
      "DeepSeek uses conservative Peak rates (01:00-04:00 & 06:00-10:00 UTC Mon-Fri); Off-Peak rates are 50% lower ($0.66/$1.98 per 1M, $0.022 cache hit).",
      "DeepSeek does not offer a Batch API; batch discounts are disabled.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    displayName: "DeepSeek V4.1 Flash",
    sizeClass: "small",
    inputPerM: 0.3,
    outputPerM: 1.2,
    cache: {
      readPerM: 0.006,
      writePerM: 0.3,
    },
    limitations: [
      "DeepSeek uses conservative Peak rates (01:00-04:00 & 06:00-10:00 UTC Mon-Fri); Off-Peak rates are 50% lower ($0.15/$0.60 per 1M, $0.003 cache hit).",
      "DeepSeek offers only two active text models (Pro and Flash) and no Batch API.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },

  // Hosted Open-Weight via Together AI (verified 2026-12-20 from together.ai/pricing & docs.together.ai)
  {
    id: "moonshotai/Kimi-K3.1-Pro",
    provider: "together",
    displayName: "Kimi K3.1 Pro (Together)",
    sizeClass: "flagship",
    inputPerM: 2.0,
    outputPerM: 10.0,
    cache: {
      readPerM: 0.2,
      writePerM: 2.0,
    },
    limitations: [
      "Together AI Batch API applies a 50% discount only to select audio models; text models run at standard serverless rates (no batch discount).",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://docs.together.ai/docs/serverless-models",
  },
  {
    id: "meta-models/Muse-Glimmer-30B",
    provider: "together",
    displayName: "Muse Glimmer 30B (Together)",
    sizeClass: "mid",
    inputPerM: 0.35,
    outputPerM: 1.5,
    cache: {
      readPerM: 0.04,
      writePerM: 0.35,
    },
    limitations: [
      "Together AI Batch API runs text models at standard serverless rates (no batch discount).",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://docs.together.ai/docs/serverless-models",
  },
  {
    id: "Qwen/Qwen3.5-9B",
    provider: "together",
    displayName: "Qwen 3.5 9B (Together)",
    sizeClass: "small",
    inputPerM: 0.17,
    outputPerM: 0.25,
    limitations: [
      "Together AI lists no cached input rate or batch discount for Qwen/Qwen3.5-9B; caching and batch discounts are disabled.",
    ],
    pricingCheckedOn: PRICING_CHECKED_ON,
    sourceUrl: "https://docs.together.ai/docs/serverless-models",
  },
];
