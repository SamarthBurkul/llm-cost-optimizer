# Pricing Sources — SpendLens Production Catalog

**Snapshot / Verification Date:** `2026-12-20`  
**Catalog Version:** `2026-12-20` (`src/data/models.ts` / `src/data/catalog.ts`)  
**Units:** All prices are in **USD per 1 million (1M) tokens**, standard pay-as-you-go text inference rates unless noted otherwise.

> **Disclaimer:** Provider pricing changes frequently. All figures below reflect official provider documentation retrieved and verified on `2026-12-20`. They are estimates for decision support, not binding quotes or exact invoice predictions.

---

## Included Production Models (18 models across 6 provider groups)

| Provider | Model ID (API) | Display Name | Size Class | Input ($/1M) | Output ($/1M) | Cache Read ($/1M) | Cache Write ($/1M) | Min Cache Tokens | Batch Discount | Batch Stacks w/ Cache | Source URL | Verified On |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :---: | :--- | :--- |
| `openai` | `gpt-6.3-astra` | GPT-6.3 Astra | `flagship` | 8.00 | 40.00 | 0.40 | 10.00 | 1,024 | 50% | Yes | https://developers.openai.com/api/docs/pricing | 2026-12-20 |
| `openai` | `gpt-6.2-sol` | GPT-6.2 Sol | `mid` | 2.00 | 10.00 | 0.10 | 2.50 | 1,024 | 50% | Yes | https://developers.openai.com/api/docs/pricing | 2026-12-20 |
| `openai` | `gpt-6-luna` | GPT-6 Luna | `small` | 0.10 | 0.50 | 0.01 | 0.125 | 1,024 | 50% | Yes | https://developers.openai.com/api/docs/pricing | 2026-12-20 |
| `anthropic` | `claude-fable-5-2` | Claude Fable 5.2 | `flagship` | 8.00 | 40.00 | 0.20 | 10.00 | 512 | 50% | Yes | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-20 |
| `anthropic` | `claude-opus-5-5` | Claude Opus 5.5 | `flagship` | 4.00 | 20.00 | 0.20 | 5.00 | 512 | 50% | Yes | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-20 |
| `anthropic` | `claude-sonnet-5-5` | Claude Sonnet 5.5 | `mid` | 2.00 | 10.00 | 0.10 | 2.50 | 512 | 50% | Yes | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-20 |
| `anthropic` | `claude-haiku-5-5` | Claude Haiku 5.5 | `small` | 0.10 | 0.50 | 0.01 | 0.125 | 512 | 50% | Yes | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-20 |
| `google` | `gemini-4-carbon` | Gemini 4 Carbon | `flagship` | 4.00 | 20.00 | 0.20 | 4.00 | 4,096 | 50% | Yes | https://ai.google.dev/gemini-api/docs/pricing | 2026-12-20 |
| `google` | `gemini-helium` | Gemini Helium | `mid` | 1.50 | 7.50 | 0.075 | 1.50 | 4,096 | 50% | Yes | https://ai.google.dev/gemini-api/docs/pricing | 2026-12-20 |
| `google` | `gemini-3.5-flash-lite` | Gemini 3.5 Flash-Lite | `small` | 0.30 | 2.50 | 0.03 | 0.30 | 4,096 | 50% | Yes | https://ai.google.dev/gemini-api/docs/pricing | 2026-12-20 |
| `mistral` | `mistral-large-4` | Mistral Large 4 | `flagship` | 0.70 | 2.10 | 0.07 | 0.70 | 64 | 50% | No* | https://docs.mistral.ai/inference/pricing | 2026-12-20 |
| `mistral` | `mistral-small-2603` | Mistral Small 4 | `mid` | 0.15 | 0.60 | — | — | — | 50% | No | https://docs.mistral.ai/inference/pricing | 2026-12-20 |
| `mistral` | `ministral-3b-2512` | Ministral 3 (3B) | `small` | 0.10 | 0.10 | — | — | — | 50% | No | https://docs.mistral.ai/inference/pricing | 2026-12-20 |
| `deepseek` | `deepseek-v4-pro` | DeepSeek V4 Pro | `flagship` | 1.32 | 3.96 | 0.044 | 1.32 | — | — | No | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-20 |
| `deepseek` | `deepseek-flash` | DeepSeek V4.1 Flash | `small` | 0.30 | 1.20 | 0.006 | 0.30 | — | — | No | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-20 |
| `together` | `moonshotai/Kimi-K3.1-Pro` | Kimi K3.1 Pro (Together) | `flagship` | 2.00 | 10.00 | 0.20 | 2.00 | — | — | No | https://docs.together.ai/docs/serverless-models | 2026-12-20 |
| `together` | `meta-models/Muse-Glimmer-30B` | Muse Glimmer 30B (Together) | `mid` | 0.35 | 1.50 | 0.04 | 0.35 | — | — | No | https://docs.together.ai/docs/serverless-models | 2026-12-20 |
| `together` | `Qwen/Qwen3.5-9B` | Qwen 3.5 9B (Together) | `small` | 0.17 | 0.25 | — | — | — | — | No | https://docs.together.ai/docs/serverless-models | 2026-12-20 |

\* Mistral docs do not explicitly confirm stacking between Batch API (50% off) and prompt caching; treated conservatively as non-stacking in the cost engine.

---

## Provider-Specific Pricing Rules & Exceptions

### OpenAI
- **Sources:** https://developers.openai.com/api/docs/pricing, https://developers.openai.com/api/docs/guides/prompt-caching, https://developers.openai.com/api/docs/guides/batch
- **Long-context pricing (>272,000 input tokens):** When a request exceeds 272,000 input tokens, input and cache rates double (2x) and output rates increase 1.5x for the **entire** request:
  - `gpt-6.3-astra`: $16.00 in / $60.00 out / $0.80 cache read / $20.00 cache write
  - `gpt-6.2-sol`: $4.00 in / $15.00 out / $0.20 cache read / $5.00 cache write
  - `gpt-6-luna`: $0.20 in / $0.75 out / $0.02 cache read / $0.25 cache write
- **Cache TTL:** Write rate uses the default 30-minute TTL (`1.25x` input). Optional 12-hour TTL writes cost `2.5x` input and are not modeled separately.
- **Background mode:** OpenAI's 2h/8h background mode (30%/40% off) is omitted in favor of the standard 24h Batch API (50% off).
- **Regional / Fast / Ultrafast tiers:** Excluded; standard global API rates are used.

### Anthropic
- **Sources:** https://platform.claude.com/docs/en/about-claude/pricing, https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- **Cache TTL:** Write rate uses the default 5-minute TTL (`1.25x` input). 1-hour TTL writes (`2x` input) are not modeled separately.
- **Minimum cacheable prefix:** 512 tokens for Fable 5.2, Opus 5.5, Sonnet 5.5, and Haiku 5.5.
- **Long-context exception (`claude-haiku-5-5`):** Prompts above 100,000 input tokens shift to `$0.50` input / `$2.50` output / `$0.05` cache read / `$0.625` cache write per 1M tokens. Fable 5.2, Opus 5.5, and Sonnet 5.5 include the full 1M context window at standard pricing.
- **Stacking:** Anthropic explicitly confirms that prompt caching multipliers stack with the 50% Batch API discount.
- **Data residency:** `inference_geo: "us"` adds a 1.1x multiplier; standard global pricing is used by default.

### Google Gemini
- **Sources:** https://ai.google.dev/gemini-api/docs/pricing, https://ai.google.dev/gemini-api/docs/caching
- **Implicit caching:** Gemini 4 Carbon and Helium support implicit caching only (4,096-token floor; 95% read discount). As of `2026-12-20`, cache writes use standard input rates; Google announces a `1.25x` cache-write rate starting `2027-01-12`.
- **Storage fees (not modeled):** Explicit context caching on `gemini-3.5-flash-lite` also carries a `$1.00 / 1M tokens / hour` storage fee. Because the MVP workload schema does not capture cache retention duration, storage fees are **excluded** and disclosed as a limitation.
- **Batch API:** Verified at 50% off standard input, output, and cached input rates (Carbon: $2.00/$10.00/$0.10; Helium: $0.75/$3.75/$0.0375; Flash-Lite: $0.15/$1.25/$0.015).
- **Trailing recomputation window:** Gemini 4 documents a trailing 2,050-token recomputation window on cached requests; not subtracted automatically in the MVP's average-prefix model.

### Mistral
- **Sources:** https://docs.mistral.ai/inference/pricing, https://docs.mistral.ai/inference/batch-processing, https://docs.mistral.ai/inference/conversations/advanced/prompt-caching
- **Prompt caching:** Automatic via `prompt_cache_key` with 64-token cache block granularity. Only `mistral-large-4` explicitly lists a cached input rate (`$0.07/1M`) on the pricing table. `mistral-small-2603` and `ministral-3b-2512` list `-` for cached input, so prompt caching is **conservatively disabled** for those two entries in `src/data/models.ts`.
- **Batch API:** 50% discount on standard rates. Stacking with prompt caching is not explicitly confirmed and is modeled as **non-stacking**.

### DeepSeek (Coverage Exception)
- **Source:** https://api-docs.deepseek.com/quick_start/pricing
- **Only 2 active models:** The direct DeepSeek API currently offers two primary text models (`deepseek-v4-pro` and `deepseek-flash`). Deprecated aliases (`deepseek-v4-flash`, `deepseek-v4-flash-vision-exp`) route to the same underlying model and are not listed separately.
- **Peak vs. Off-Peak:** Because the workload schema does not include a request schedule, the catalog conservatively uses **Peak rates** (01:00–04:00 and 06:00–10:00 UTC Mon–Fri, excluding Chinese public holidays):
  - `deepseek-v4-pro`: Peak `$1.32` in / `$3.96` out / `$0.044` hit (Off-Peak is 50% lower: `$0.66` / `$1.98` / `$0.022`).
  - `deepseek-flash`: Peak `$0.30` in / `$1.20` out / `$0.006` hit (Off-Peak is 50% lower: `$0.15` / `$0.60` / `$0.003`).
- **Batch API:** Not offered; batch discounts are disabled.

### Together AI — Hosted Open-Weight Models
- **Sources:** https://www.together.ai/pricing, https://docs.together.ai/docs/serverless-models, https://docs.together.ai/docs/inference/chat/prompt-caching, https://docs.together.ai/docs/inference/batch/overview
- **Serverless inference rates:** Standard global serverless text rates are used (not fine-tuning, dedicated endpoints, or US geo-pinned +25% rates).
- **Prompt caching:** Automatic with no write fee on models that publish a cached input rate (`moonshotai/Kimi-K3.1-Pro`, `meta-models/Muse-Glimmer-30B`). `Qwen/Qwen3.5-9B` lists no cached input rate, so caching is disabled.
- **Batch API:** Together's documented 50% batch discount applies only to select audio models (`openai/whisper-large-v3`, `nvidia/parakeet-tdt-0.6b-v3`). Text models run at standard rates, so batch discounts are disabled.

---

## General Assumptions & Limitations

1. **Long-context bands use average input tokens:** Applying `longContext` pricing bands using `avgInputTokens` is an estimate. Real invoices apply the higher tier per individual request exceeding the threshold.
2. **No hypothetical discounts mixed into list prices:** The catalog stores public provider rates only. Any hypothetical committed-capacity discount (e.g., Meterline's 20% assumption) is kept separate inside the cost engine's `Assumptions` object.
3. **Cache hit rate assumption:** Default illustrative `cacheHitRate` is `0.90` (not measured production telemetry).
4. **Unsupported/unverified features are disabled:** No feature is assumed to be free when documentation is absent or ambiguous.
