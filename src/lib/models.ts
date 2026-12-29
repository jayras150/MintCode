export type PlanTier = "free" | "pro" | "team";

export type ModelTierAlias = "mini" | "pro" | "max" | "max-fast";

/**
 * Alias model netral milik platform.
 * Nama provider, base_url, dan model_id asli TIDAK pernah diekspos ke client atau respons API publik.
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
    description: "Respons cepat untuk UI standar, komponen ringan, dan iterasi harian.",
    allowedPlans: ["free", "pro", "team"],
    badge: "Gratis",
  },
  {
    slug: "pro",
    displayName: "Builder Pro",
    description: "Penalaran seimbang untuk aplikasi multi-halaman, state kompleks, dan API.",
    allowedPlans: ["pro", "team"],
    badge: "Pro",
  },
  {
    slug: "max",
    displayName: "Builder Max",
    description: "Kapasitas tertinggi untuk arsitektur full-stack, debugging dalam, dan Expo kompleks.",
    allowedPlans: ["pro", "team"],
    badge: "Pro",
  },
  {
    slug: "max-fast",
    displayName: "Builder Max Fast",
    description: "Kualitas flagship dengan latensi streaming rendah untuk tim produktif.",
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
 * Validasi hak akses model berdasarkan paket pengguna (wajib dijalankan di server).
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
 * Helper gating fitur Export ZIP (wajib diblokir 403 PLAN_LOCKED untuk paket Free di backend).
 */
export function canExportZip(plan: PlanTier): boolean {
  return plan === "pro" || plan === "team";
}

/**
 * Sanitasi objek konfigurasi model agar field sensitif server tidak pernah bocor ke client.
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
