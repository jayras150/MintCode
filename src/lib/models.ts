export type PlanTier = "free" | "pro" | "team";

export type ModelTierAlias = "mini" | "pro" | "max" | "max-fast";

/**
 * Neutral platform-owned model aliases.
 * Underlying provider, base_url, and real model_id are never exposed to the client or public API responses.
 */
export interface PublicModelAlias {
  slug: ModelTierAlias;
  displayName: string;
  description: string;
  allowedPlans: PlanTier[];
  badge?: string;
}

export const PUBLIC_MODEL_ALIASES: readonly PublicModelAlias[] = [
  {
    slug: "mini",
    displayName: "Builder Fast",
    description: "Fast responses for standard UI, lightweight components, and daily iteration.",
    allowedPlans: ["free", "pro", "team"],
    badge: "Free",
  },
  {
    slug: "pro",
    displayName: "Builder Pro",
    description: "Balanced reasoning for multi-page apps, complex state, and APIs.",
    allowedPlans: ["pro", "team"],
    badge: "Pro",
  },
  {
    slug: "max",
    displayName: "Builder Max",
    description: "Highest capacity for full-stack architecture, deep debugging, and complex Expo apps.",
    allowedPlans: ["pro", "team"],
    badge: "Pro",
  },
  {
    slug: "max-fast",
    displayName: "Builder Max Fast",
    description: "Flagship quality with low-latency streaming built for productive teams.",
    allowedPlans: ["team"],
    badge: "Team",
  },
] as const;

export function getPublicModelBySlug(
  slug: ModelTierAlias
): PublicModelAlias | undefined {
  return PUBLIC_MODEL_ALIASES.find((m) => m.slug === slug);
}

/**
 * Server-enforced model access check by user plan tier.
 */
export function canAccessModel(
  plan: PlanTier,
  modelSlug: ModelTierAlias,
  overrideAllowedPlans?: PlanTier[]
): boolean {
  if (overrideAllowedPlans && overrideAllowedPlans.length > 0) {
    return overrideAllowedPlans.includes(plan);
  }
  const model = getPublicModelBySlug(modelSlug);
  if (!model) return false;
  return model.allowedPlans.includes(plan);
}

/**
 * ZIP Export gating helper (must return 403 PLAN_LOCKED for Free tier on the backend).
 */
export function canExportZip(plan: PlanTier): boolean {
  return plan === "pro" || plan === "team";
}

/**
 * Strip sensitive server fields before sending model options to the client.
 */
export function sanitizePublicModelsForPlan(plan: PlanTier) {
  return PUBLIC_MODEL_ALIASES.map((m) => ({
    slug: m.slug,
    displayName: m.displayName,
    description: m.description,
    badge: m.badge,
    locked: !m.allowedPlans.includes(plan),
  }));
}
