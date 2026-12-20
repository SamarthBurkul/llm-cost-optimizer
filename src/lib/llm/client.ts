import {
  DEFAULT_DAILY_CAP_USD,
  type SpendCapConfig,
} from "@/lib/guards/spend-cap";

export const DEFAULT_MAX_COMPLETION_TOKENS = 2048;
export const LLM_TIMEOUT_MS = 12_000;

export interface LlmConfig extends SpendCapConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  maxCompletionTokens: number;
}

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LlmCallResult {
  text: string;
  usage: LlmUsage | null;
}

export type LlmClientErrorCode =
  | "not_configured"
  | "timeout"
  | "provider_error"
  | "invalid_response";

export class LlmClientError extends Error {
  readonly code: LlmClientErrorCode;

  constructor(code: LlmClientErrorCode, message: string) {
    super(message);
    this.name = "LlmClientError";
    this.code = code;
  }
}

/**
 * Lazily reads and validates LLM provider configuration from environment variables.
 * Returns null if any required setting (including documented max input tokens and
 * unit prices) is missing or invalid so AI intake fails closed.
 */
export function loadLlmConfig(): LlmConfig | null {
  const baseUrl = process.env.LLM_BASE_URL?.trim();
  const apiKey = process.env.LLM_API_KEY?.trim();
  const model = process.env.LLM_MODEL?.trim();
  const inputPriceRaw = process.env.LLM_INPUT_PRICE_PER_M?.trim();
  const outputPriceRaw = process.env.LLM_OUTPUT_PRICE_PER_M?.trim();
  const maxInputRaw = process.env.LLM_MAX_INPUT_TOKENS?.trim();
  const dailyCapRaw = process.env.LLM_DAILY_CAP_USD?.trim();

  if (!baseUrl || !apiKey || !model || !inputPriceRaw || !outputPriceRaw || !maxInputRaw) {
    return null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    return null;
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return null;
  }

  const inputPricePerM = Number(inputPriceRaw);
  const outputPricePerM = Number(outputPriceRaw);
  const maxInputTokens = Number(maxInputRaw);
  const dailyCapUsd = dailyCapRaw ? Number(dailyCapRaw) : DEFAULT_DAILY_CAP_USD;

  if (
    !Number.isFinite(inputPricePerM) ||
    inputPricePerM < 0 ||
    !Number.isFinite(outputPricePerM) ||
    outputPricePerM < 0 ||
    !Number.isInteger(maxInputTokens) ||
    maxInputTokens <= 0 ||
    !Number.isFinite(dailyCapUsd) ||
    dailyCapUsd <= 0
  ) {
    return null;
  }

  const maxCompletionTokens = DEFAULT_MAX_COMPLETION_TOKENS;

  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey,
    model,
    inputPricePerM,
    outputPricePerM,
    maxInputTokens,
    maxOutputTokens: maxCompletionTokens,
    maxCompletionTokens,
    dailyCapUsd,
  };
}

export async function callIntakeLlm(
  config: LlmConfig,
  systemPrompt: string,
  userMessage: string,
  fetchImpl: typeof fetch = fetch,
): Promise<LlmCallResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  const endpoint = `${config.baseUrl}/chat/completions`;
  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: config.maxCompletionTokens,
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new LlmClientError("timeout", "LLM request timed out.");
    }
    throw new LlmClientError("provider_error", "LLM request failed.");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new LlmClientError(
      "provider_error",
      "LLM provider returned an error.",
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new LlmClientError(
      "invalid_response",
      "LLM provider returned unreadable JSON.",
    );
  }

  const choices = Array.isArray(body.choices) ? body.choices : [];
  const firstChoice = choices[0] as Record<string, unknown> | undefined;
  const message = firstChoice?.message as Record<string, unknown> | undefined;
  const content = message?.content;

  if (typeof content !== "string" || content.trim().length === 0) {
    throw new LlmClientError(
      "invalid_response",
      "LLM provider returned an empty response.",
    );
  }

  const usageRaw = body.usage as Record<string, unknown> | undefined;
  const promptTokens = usageRaw?.prompt_tokens;
  const completionTokens = usageRaw?.completion_tokens;

  const usage: LlmUsage | null =
    typeof promptTokens === "number" &&
    Number.isFinite(promptTokens) &&
    promptTokens >= 0 &&
    typeof completionTokens === "number" &&
    Number.isFinite(completionTokens) &&
    completionTokens >= 0
      ? { inputTokens: promptTokens, outputTokens: completionTokens }
      : null;

  return { text: content, usage };
}
