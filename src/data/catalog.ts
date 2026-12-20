import { MODEL_TIERS } from "@/data/model-tiers";
import {
  PRICING_CHECKED_ON,
  PRICING_VERSION,
  PRODUCTION_MODELS,
  PROVIDERS,
  type ProviderId,
} from "@/data/models";
import type { Catalog, ModelPricing } from "@/types/pricing";

export const PRODUCTION_CATALOG: Catalog = {
  version: PRICING_VERSION,
  models: PRODUCTION_MODELS,
  tiers: MODEL_TIERS,
};

export { PRICING_CHECKED_ON, PRICING_VERSION, PROVIDERS, type ProviderId };

const MODEL_BY_ID = new Map<string, ModelPricing>(
  PRODUCTION_MODELS.map((model) => [model.id, model]),
);

export function getModelById(modelId: string): ModelPricing | undefined {
  return MODEL_BY_ID.get(modelId);
}

export function getModelsByProvider(provider: string): ModelPricing[] {
  return PRODUCTION_MODELS.filter((model) => model.provider === provider);
}

export function listModelIds(): string[] {
  return PRODUCTION_MODELS.map((model) => model.id);
}
