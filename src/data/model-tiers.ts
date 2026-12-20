import type { QualityTier, TierPlacement, TierTable } from "@/types/pricing";
import { TASK_TYPES, type TaskType } from "@/types/workload";

const SOURCES = {
  openai: "https://developers.openai.com/api/docs/guides/model-selection",
  anthropic: "https://platform.claude.com/docs/en/about-claude/models/overview",
  gemini: "https://ai.google.dev/gemini-api/docs/choosing-a-model",
  mistralSelection: "https://docs.mistral.ai/inference/model-selection",
  mistralLarge: "https://docs.mistral.ai/models/mistral-large-4-0",
  mistralSmall: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
  ministral3b: "https://docs.mistral.ai/models/ministral-3-3b-25-12",
  deepseek: "https://api-docs.deepseek.com/quick_start/pricing",
  together: "https://docs.together.ai/docs/serverless-models",
} as const;

function uniformTiers(
  tier: QualityTier,
  sourceUrl: string,
  note: string,
  judgment?: string,
): Record<TaskType, TierPlacement> {
  return Object.fromEntries(
    TASK_TYPES.map((task) => [
      task,
      {
        tier,
        sourceUrl,
        note,
        ...(judgment ? { judgment } : {}),
      },
    ]),
  ) as Record<TaskType, TierPlacement>;
}

export const MODEL_TIERS: TierTable = {
  // OpenAI
  "gpt-6.3-astra": uniformTiers(
    "frontier",
    SOURCES.openai,
    "OpenAI flagship rated strongest fit across software engineering, research decisions, data analysis, and deliverables.",
  ),
  "gpt-6.2-sol": uniformTiers(
    "strong",
    SOURCES.openai,
    "OpenAI default everyday model for coding, document drafting, and multistep workflows.",
    "Engineering judgment: placed in strong rather than frontier because OpenAI ranks GPT-6.3 Astra ahead of Sol across all measured categories.",
  ),
  "gpt-6-luna": {
    chat: {
      tier: "efficient",
      sourceUrl: SOURCES.openai,
      note: "Recommended for frequent, bounded routine requests and triage.",
    },
    classification_extraction: {
      tier: "efficient",
      sourceUrl: SOURCES.openai,
      note: "Explicitly recommended for extracting fields and routine classification.",
    },
    summarisation: {
      tier: "efficient",
      sourceUrl: SOURCES.openai,
      note: "Recommended for bounded text processing and concise edits.",
    },
    rag_qa: {
      tier: "efficient",
      sourceUrl: SOURCES.openai,
      note: "Suitable for grounded lookup and structured extraction.",
      judgment: "Engineering judgment: sufficient for bounded RAG Q&A; escalate complex synthesis to Sol.",
    },
    code_generation: {
      tier: "not_recommended",
      sourceUrl: SOURCES.openai,
      note: "OpenAI scopes GPT-6 Luna to small edits in existing files rather than full code generation.",
      judgment: "Conservative exclusion for general code_generation to avoid quality regressions.",
    },
    agentic: {
      tier: "not_recommended",
      sourceUrl: SOURCES.openai,
      note: "OpenAI ranks Luna weakest for multi-step software engineering and research decisions.",
      judgment: "Conservative exclusion for multi-step agentic workflows.",
    },
  },

  // Anthropic
  "claude-fable-5-2": uniformTiers(
    "frontier",
    SOURCES.anthropic,
    "Anthropic's top model for demanding reasoning and long-horizon agentic work.",
  ),
  "claude-opus-5-5": uniformTiers(
    "frontier",
    SOURCES.anthropic,
    "Anthropic's primary flagship recommendation for agentic coding and knowledge work.",
  ),
  "claude-sonnet-5-5": uniformTiers(
    "strong",
    SOURCES.anthropic,
    "Anthropic's fast mid-tier model balancing speed and intelligence.",
    "Engineering judgment: placed in strong rather than frontier because Anthropic positions Opus 5.5 and Fable 5.2 above Sonnet 5.5 for hardest workloads.",
  ),
  "claude-haiku-5-5": {
    chat: {
      tier: "efficient",
      sourceUrl: SOURCES.anthropic,
      note: "Built for high-volume, latency-sensitive interactions.",
    },
    classification_extraction: {
      tier: "efficient",
      sourceUrl: SOURCES.anthropic,
      note: "Explicitly positioned by Anthropic for classification, extraction, and routing.",
    },
    summarisation: {
      tier: "efficient",
      sourceUrl: SOURCES.anthropic,
      note: "Well suited for fast summarization under 100k tokens.",
    },
    rag_qa: {
      tier: "efficient",
      sourceUrl: SOURCES.anthropic,
      note: "Effective for high-volume grounded Q&A.",
      judgment: "Engineering judgment: keep prompts under 100k tokens to preserve base pricing.",
    },
    code_generation: {
      tier: "not_recommended",
      sourceUrl: SOURCES.anthropic,
      note: "Anthropic recommends Opus 5.5 or Sonnet 5.5 for coding workloads.",
      judgment: "Conservative exclusion for code_generation.",
    },
    agentic: {
      tier: "not_recommended",
      sourceUrl: SOURCES.anthropic,
      note: "Anthropic directs long-running agentic tasks to Opus 5.5 or Fable 5.2.",
      judgment: "Conservative exclusion for multi-step agentic orchestration.",
    },
  },

  // Google Gemini
  "gemini-4-carbon": uniformTiers(
    "frontier",
    SOURCES.gemini,
    "Google's most capable reasoning model for complex software engineering, deep verification, and autonomous agents.",
  ),
  "gemini-helium": uniformTiers(
    "strong",
    SOURCES.gemini,
    "Google's high-intelligence speed/efficiency model for parallel subagents, coding, and everyday workloads.",
    "Engineering judgment: placed in strong so Carbon/Neon remain Google's dedicated frontier tier.",
  ),
  "gemini-3.5-flash-lite": {
    chat: {
      tier: "efficient",
      sourceUrl: SOURCES.gemini,
      note: "Fastest low-cost general Gemini model for high-volume chat.",
    },
    classification_extraction: {
      tier: "efficient",
      sourceUrl: SOURCES.gemini,
      note: "Explicitly recommended by Google for structured JSON extraction and translation at scale.",
    },
    summarisation: {
      tier: "efficient",
      sourceUrl: SOURCES.gemini,
      note: "Explicitly recommended by Google for high-throughput summarization.",
    },
    rag_qa: {
      tier: "efficient",
      sourceUrl: SOURCES.gemini,
      note: "Suitable for fast high-volume retrieval Q&A.",
      judgment: "Engineering judgment: suitable for bounded Q&A; escalate multi-hop synthesis to Helium.",
    },
    code_generation: {
      tier: "not_recommended",
      sourceUrl: SOURCES.gemini,
      note: "Google recommends Helium, Neon, or Carbon for software engineering.",
      judgment: "Conservative exclusion for code_generation.",
    },
    agentic: {
      tier: "not_recommended",
      sourceUrl: SOURCES.gemini,
      note: "Google directs multi-step autonomous agents to Helium, Neon, or Carbon.",
      judgment: "Conservative exclusion for autonomous agentic loops.",
    },
  },

  // Mistral
  "mistral-large-4": uniformTiers(
    "strong",
    SOURCES.mistralLarge,
    "1T-param (52B active) open-weight MoE rated Performance 3/4 by Mistral; built for reasoning, coding, and agentic tasks.",
    "Conservative judgment: placed in strong pending unified cross-provider frontier benchmarks.",
  ),
  "mistral-small-2603": {
    chat: {
      tier: "strong",
      sourceUrl: SOURCES.mistralSmall,
      note: "Hybrid instruct+reasoning 119B MoE rated Performance 3.5/4 and Speed 4/4 by Mistral.",
    },
    classification_extraction: {
      tier: "strong",
      sourceUrl: SOURCES.mistralSmall,
      note: "Strong structured output and reasoning capability at low cost.",
    },
    summarisation: {
      tier: "strong",
      sourceUrl: SOURCES.mistralSmall,
      note: "256K context with strong summarization accuracy.",
    },
    rag_qa: {
      tier: "strong",
      sourceUrl: SOURCES.mistralSmall,
      note: "Includes Document QnA and reasoning support.",
    },
    code_generation: {
      tier: "efficient",
      sourceUrl: SOURCES.mistralSmall,
      note: "Unifies Devstral coding lineage into a compact 6.5B-active MoE.",
      judgment: "Conservative placement in efficient; escalate complex repo work to Mistral Large 4.",
    },
    agentic: {
      tier: "efficient",
      sourceUrl: SOURCES.mistralSmall,
      note: "Supports Agents & Conversations and function calling.",
      judgment: "Conservative placement in efficient for bounded agent steps.",
    },
  },
  "ministral-3b-2512": {
    chat: {
      tier: "efficient",
      sourceUrl: SOURCES.ministral3b,
      note: "Compact 3B edge model rated Performance 1/4, Speed 4/4.",
    },
    classification_extraction: {
      tier: "efficient",
      sourceUrl: SOURCES.ministral3b,
      note: "Supports structured outputs and function calling for lightweight extraction.",
    },
    summarisation: {
      tier: "efficient",
      sourceUrl: SOURCES.ministral3b,
      note: "Suitable for short-form, high-volume summarization.",
    },
    rag_qa: {
      tier: "efficient",
      sourceUrl: SOURCES.ministral3b,
      note: "Lists Document QnA support; suitable for simple lookup.",
      judgment: "Conservative judgment: restrict to simple single-fact RAG.",
    },
    code_generation: {
      tier: "not_recommended",
      sourceUrl: SOURCES.ministral3b,
      note: "3B parameter capacity is intended for edge tasks rather than software engineering.",
      judgment: "Conservative exclusion for code_generation.",
    },
    agentic: {
      tier: "not_recommended",
      sourceUrl: SOURCES.ministral3b,
      note: "Mistral Performance 1/4 edge rating is unsuitable for multi-step agentic planning.",
      judgment: "Conservative exclusion for agentic workflows.",
    },
  },

  // DeepSeek
  "deepseek-v4-pro": uniformTiers(
    "strong",
    SOURCES.deepseek,
    "DeepSeek's flagship 1M-context reasoning/coding model (DeepSeek-V4-Pro-0813).",
    "Conservative judgment: placed in strong pending standardized head-to-head frontier benchmarks.",
  ),
  "deepseek-flash": {
    chat: {
      tier: "strong",
      sourceUrl: SOURCES.deepseek,
      note: "DeepSeek-V4.1-Flash-1214 with 1M context and configurable thinking mode.",
    },
    classification_extraction: {
      tier: "strong",
      sourceUrl: SOURCES.deepseek,
      note: "Supports JSON output and non-thinking fast mode for high-volume extraction.",
    },
    summarisation: {
      tier: "strong",
      sourceUrl: SOURCES.deepseek,
      note: "1M context window supports large-document summarization.",
    },
    rag_qa: {
      tier: "strong",
      sourceUrl: SOURCES.deepseek,
      note: "1M context and automatic disk KV caching suit long-context RAG.",
    },
    code_generation: {
      tier: "efficient",
      sourceUrl: SOURCES.deepseek,
      note: "Updated V4.1-Flash-1214 enhances complex task capability; Pro tier remains stronger.",
      judgment: "Conservative placement in efficient relative to V4 Pro.",
    },
    agentic: {
      tier: "efficient",
      sourceUrl: SOURCES.deepseek,
      note: "Explicitly updated in V4.1-Flash-1214 for long-horizon complex agent tasks, tool calls, and thinking mode.",
      judgment: "Conservative placement in efficient; validate complex multi-step trajectories against V4 Pro.",
    },
  },

  // Hosted Open-Weight via Together AI
  "moonshotai/Kimi-K3.1-Pro": uniformTiers(
    "strong",
    SOURCES.together,
    "Hosted flagship open-weight multimodal model on Together AI with 1M context and function calling.",
    "Conservative judgment: placed in strong pending cross-task benchmark calibration against closed frontier models.",
  ),
  "meta-models/Muse-Glimmer-30B": {
    chat: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "30B FP8 open-weight model with 128K context on Together AI.",
    },
    classification_extraction: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "Supports structured outputs and function calling for extraction.",
    },
    summarisation: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "Balanced 30B FP8 model for general summarization.",
    },
    rag_qa: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "128K context supports mid-sized RAG prompts.",
    },
    code_generation: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "Suitable for lightweight code assistance and snippets.",
      judgment: "Conservative placement in efficient due to 30B parameter scale.",
    },
    agentic: {
      tier: "not_recommended",
      sourceUrl: SOURCES.together,
      note: "No published agentic benchmark parity with flagship models.",
      judgment: "Conservative exclusion for multi-step agentic workflows.",
    },
  },
  "Qwen/Qwen3.5-9B": {
    chat: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "Compact 9B FP8 open-weight model with 256K context.",
    },
    classification_extraction: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "Supports structured outputs and function calling for lightweight extraction.",
    },
    summarisation: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "256K context supports low-cost document summarization.",
    },
    rag_qa: {
      tier: "efficient",
      sourceUrl: SOURCES.together,
      note: "Low-cost Q&A option with structured output support.",
      judgment: "Conservative judgment: restrict to straightforward single-pass RAG.",
    },
    code_generation: {
      tier: "not_recommended",
      sourceUrl: SOURCES.together,
      note: "9B parameter scale is under-powered for reliable multi-file code generation.",
      judgment: "Conservative exclusion for code_generation.",
    },
    agentic: {
      tier: "not_recommended",
      sourceUrl: SOURCES.together,
      note: "9B parameter scale is unsuitable for reliable multi-step agent planning.",
      judgment: "Conservative exclusion for agentic workflows.",
    },
  },
};
