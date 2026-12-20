# Model Quality Tiers — SpendLens

**Catalog Version:** `2026-12-20` (`src/data/model-tiers.ts`)  
**Important Notice:** Quality tiers are **approximate decision-support heuristics**, not guarantees of application-specific performance. Every team should run representative workload evaluations before migrating production traffic to a smaller or cross-provider model.

---

## Tier Definitions

| Tier | Rank | Meaning |
| :--- | :---: | :--- |
| `frontier` | 3 | Highest documented reasoning, coding, and multi-step capability. Suitable when quality is paramount and cost is secondary. |
| `strong` | 2 | High-capability production models suitable for most demanding general, coding, RAG, and workflow tasks at substantially lower cost than flagship frontier models. |
| `efficient` | 1 | Cost- and latency-optimized models appropriate for high-volume, bounded tasks (classification/extraction, simple chat, short summarization, straightforward RAG). |
| `not_recommended` | 0 | Excluded from automatic recommendations for this task due to insufficient documented capability or explicit provider scoping away from the task. |

### Size Class vs. Quality Tier

Model `sizeClass` (`flagship`, `mid`, `small`) describes a model's position within its **provider's lineup**, whereas `tier` describes **task-specific capability** relative to cross-provider workloads. They are **not interchangeable**:

- A `flagship` open-weight or value-focused model (e.g., `mistral-large-4`, `deepseek-v4-pro`, `moonshotai/Kimi-K3.1-Pro`) is placed conservatively in `strong` rather than `frontier` until unified cross-provider frontier benchmarks confirm parity.
- A `small` model can be `efficient` for `classification_extraction` while being `not_recommended` for `code_generation` and `agentic`.

---

## Task-Specific Quality Placements

| Model ID | Provider | `chat` | `classification_extraction` | `summarisation` | `code_generation` | `rag_qa` | `agentic` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `gpt-6.3-astra` | `openai` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `gpt-6.2-sol` | `openai` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| `gpt-6-luna` | `openai` | `efficient` | `efficient` | `efficient` | `not_recommended` | `efficient` | `not_recommended` |
| `claude-fable-5-2` | `anthropic` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `claude-opus-5-5` | `anthropic` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `claude-sonnet-5-5` | `anthropic` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| `claude-haiku-5-5` | `anthropic` | `efficient` | `efficient` | `efficient` | `not_recommended` | `efficient` | `not_recommended` |
| `gemini-4-carbon` | `google` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `gemini-helium` | `google` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| `gemini-3.5-flash-lite` | `google` | `efficient` | `efficient` | `efficient` | `not_recommended` | `efficient` | `not_recommended` |
| `mistral-large-4` | `mistral` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| `mistral-small-2603` | `mistral` | `strong` | `strong` | `strong` | `efficient` | `strong` | `efficient` |
| `ministral-3b-2512` | `mistral` | `efficient` | `efficient` | `efficient` | `not_recommended` | `efficient` | `not_recommended` |
| `deepseek-v4-pro` | `deepseek` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| `deepseek-flash` | `deepseek` | `strong` | `strong` | `strong` | `efficient` | `strong` | `efficient` |
| `moonshotai/Kimi-K3.1-Pro` | `together` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| `meta-models/Muse-Glimmer-30B` | `together` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `not_recommended` |
| `Qwen/Qwen3.5-9B` | `together` | `efficient` | `efficient` | `efficient` | `not_recommended` | `efficient` | `not_recommended` |

---

## Methodology & Supporting Evidence

Placements distinguish between **official provider documentation** and **conservative engineering judgment**:

- **OpenAI** — https://developers.openai.com/api/docs/guides/model-selection  
  OpenAI ranks `gpt-6.3-astra` ahead of `gpt-6.2-sol`, and scopes `gpt-6-luna` to bounded tasks/field extraction/small edits. Engineering judgment places `gpt-6.2-sol` in `strong` and marks `gpt-6-luna` `not_recommended` for `code_generation` and `agentic`.
- **Anthropic** — https://platform.claude.com/docs/en/about-claude/models/overview  
  Anthropic recommends `claude-fable-5-2` / `claude-opus-5-5` for demanding reasoning and long-running agentic coding, `claude-sonnet-5-5` for balanced speed/intelligence, and `claude-haiku-5-5` for classification, extraction, and routing. Engineering judgment conservatively excludes Haiku from `code_generation` and `agentic`.
- **Google Gemini** — https://ai.google.dev/gemini-api/docs/choosing-a-model  
  Google positions `gemini-4-carbon` for complex engineering and autonomous agents, `gemini-helium` for fast high-intelligence everyday and parallel subagent work, and `gemini-3.5-flash-lite` for translation, summarization, and structured JSON extraction. Engineering judgment excludes Flash-Lite from `code_generation` and `agentic`.
- **Mistral** — https://docs.mistral.ai/inference/model-selection, https://docs.mistral.ai/models/mistral-large-4-0, https://docs.mistral.ai/models/mistral-small-4-0-26-03, https://docs.mistral.ai/models/ministral-3-3b-25-12  
  Mistral rates `mistral-large-4` Performance `3/4`, `mistral-small-2603` Performance `3.5/4` / Speed `4/4`, and `ministral-3b-2512` Performance `1/4` / Speed `4/4`. Conservative judgment caps `mistral-large-4` at `strong`, places `mistral-small-2603` at `efficient` for `code_generation`/`agentic`, and excludes `ministral-3b-2512` from `code_generation`/`agentic`.
- **DeepSeek** — https://api-docs.deepseek.com/quick_start/pricing  
  No unified cross-provider benchmark table is published on the pricing page. Conservative judgment places `deepseek-v4-pro` in `strong` across all tasks and `deepseek-flash` in `strong` for general text tasks / `efficient` for `code_generation` and `agentic`.
- **Together AI (Open-Weight)** — https://docs.together.ai/docs/serverless-models  
  Engineering judgment based on published parameter scale, context length, and structured-output/function-calling support: `moonshotai/Kimi-K3.1-Pro` (`strong`), `meta-models/Muse-Glimmer-30B` (`efficient`, excluded from `agentic`), `Qwen/Qwen3.5-9B` (`efficient` for simple tasks, excluded from `code_generation` and `agentic`).

---

## Assumptions & Limitations

1. **No fabricated benchmark scores:** Where providers do not publish comparable cross-provider scores for a specific task, placements rely on explicit provider scoping and conservative engineering judgment (recorded in each entry's `judgment` field).
2. **Routing & cache assumptions:** SpendLens's default `routingEasyShare` fractions and `cacheHitRate` (`0.90`) are illustrative estimates, not measured production statistics.
3. **Conservative routing safety:** Models rated below a workload's required quality tier are never silently recommended as the primary plan; lower-tier routing is surfaced only as a conditional estimate unless explicitly enabled, and `not_recommended` models remain excluded.
4. **Workload validation required:** Before migrating production traffic—especially across providers or onto smaller tiers—run an evaluation suite on a representative sample of your own prompts and outputs.
