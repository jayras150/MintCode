import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  numeric,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// --- Enums ---

export const platformRoleEnum = pgEnum("platform_role", [
  "user",
  "admin",
  "super_admin",
]);

export const userStatusEnum = pgEnum("user_status", ["active", "suspended"]);

export const planTierEnum = pgEnum("plan_tier", ["free", "pro", "team"]);

export const targetPlatformEnum = pgEnum("target_platform", [
  "web_nextjs",
  "mobile_expo",
]);

export const frameworkIdEnum = pgEnum("framework_id", [
  "nextjs",
  "react_vite",
  "vue_vite",
  "sveltekit",
  "html_vanilla",
  "expo_rn",
]);

export const projectVisibilityEnum = pgEnum("project_visibility", [
  "private",
  "unlisted",
  "public",
]);

export const modelTierAliasEnum = pgEnum("model_tier_alias", [
  "mini",
  "pro",
  "max",
  "max-fast",
]);

export const chatStatusEnum = pgEnum("chat_status", [
  "idle",
  "streaming",
  "completed",
  "cancelled",
  "error",
]);

export const messageRoleEnum = pgEnum("message_role", [
  "user",
  "assistant",
  "system",
]);

export const deploymentStatusEnum = pgEnum("deployment_status", [
  "queued",
  "building",
  "ready",
  "error",
  "cancelled",
]);

export const creditOwnerTypeEnum = pgEnum("credit_owner_type", [
  "user",
  "team",
]);

export const creditEntryTypeEnum = pgEnum("credit_entry_type", [
  "daily_grant",
  "monthly_grant",
  "rollover",
  "purchased",
  "trial_grant",
  "usage_debit",
  "admin_adjustment",
  "refund",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "PENDING",
  "PAID",
  "EXPIRED",
  "FAILED",
]);

export const webhookProviderEnum = pgEnum("webhook_provider", [
  "xendit",
  "vercel",
]);

export const webhookStatusEnum = pgEnum("webhook_status", [
  "received",
  "processed",
  "ignored",
  "failed",
]);

export const envScopeEnum = pgEnum("env_scope", [
  "development",
  "preview",
  "production",
]);

export const abuseReportStatusEnum = pgEnum("abuse_report_status", [
  "open",
  "resolved",
  "dismissed",
]);

export const otpChannelEnum = pgEnum("otp_channel", ["sms", "whatsapp"]);

export const llmProtocolEnum = pgEnum("llm_protocol", [
  "openai_compatible",
  "anthropic_compatible",
  "gemini_native",
]);

// --- Tables (PRD.md section 3.3) ---

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    normalizedEmail: text("normalized_email").notNull(),
    phoneHash: text("phone_hash"),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    trialClaimedAt: timestamp("trial_claimed_at", { withTimezone: true }),
    name: text("name"),
    avatarUrl: text("avatar_url"),
    authProviderId: text("auth_provider_id").notNull(),
    planTier: planTierEnum("plan_tier").default("free").notNull(),
    platformRole: platformRoleEnum("platform_role").default("user").notNull(),
    status: userStatusEnum("status").default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("users_email_idx").on(t.email),
    uniqueIndex("users_normalized_email_idx").on(t.normalizedEmail),
    uniqueIndex("users_phone_hash_idx").on(t.phoneHash),
    uniqueIndex("users_auth_provider_id_idx").on(t.authProviderId),
  ]
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id"),
    name: text("name").notNull(),
    targetPlatform: targetPlatformEnum("target_platform")
      .default("web_nextjs")
      .notNull(),
    frameworkId: frameworkIdEnum("framework_id").default("nextjs").notNull(),
    visibility: projectVisibilityEnum("visibility")
      .default("private")
      .notNull(),
    designSystemJson: jsonb("design_system_json").$type<Record<string, unknown>>(),
    instructionsMd: text("instructions_md"),
    githubRepo: text("github_repo"),
    isTakenDown: boolean("is_taken_down").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("projects_owner_updated_idx").on(t.ownerId, t.updatedAt)]
);

export const chats = pgTable(
  "chats",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    modelTier: modelTierAliasEnum("model_tier").default("mini").notNull(),
    status: chatStatusEnum("status").default("idle").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("chats_project_idx").on(t.projectId)]
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    attachmentsJson: jsonb("attachments_json").$type<unknown[]>(),
    toolCallsJson: jsonb("tool_calls_json").$type<unknown[]>(),
    tokensIn: integer("tokens_in").default(0).notNull(),
    tokensOut: integer("tokens_out").default(0).notNull(),
    creditsUsed: numeric("credits_used", { precision: 18, scale: 6 })
      .default("0")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("messages_chat_created_idx").on(t.chatId, t.createdAt)]
);

export const projectVersions = pgTable(
  "project_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    chatId: uuid("chat_id").references(() => chats.id, { onDelete: "set null" }),
    versionNumber: integer("version_number").notNull(),
    filesSnapshotKey: text("files_snapshot_key").notNull(),
    diffSummary: text("diff_summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("project_versions_project_number_idx").on(
      t.projectId,
      t.versionNumber
    ),
  ]
);

export const templates = pgTable(
  "templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    authorId: uuid("author_id").references(() => users.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category").notNull(),
    frameworkId: frameworkIdEnum("framework_id").default("nextjs").notNull(),
    viewsCount: integer("views_count").default(0).notNull(),
    forksCount: integer("forks_count").default(0).notNull(),
    snapshotKey: text("snapshot_key").notNull(),
    isPublished: boolean("is_published").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("templates_slug_idx").on(t.slug),
    index("templates_category_idx").on(t.category),
  ]
);

export const deployments = pgTable(
  "deployments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    versionId: uuid("version_id")
      .notNull()
      .references(() => projectVersions.id, { onDelete: "cascade" }),
    status: deploymentStatusEnum("status").default("queued").notNull(),
    url: text("url"),
    buildLogsKey: text("build_logs_key"),
    errorSummary: text("error_summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("deployments_project_idx").on(t.projectId)]
);

export const integrations = pgTable(
  "integrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    encryptedCredentials: text("encrypted_credentials").notNull(),
    configJson: jsonb("config_json").$type<Record<string, unknown>>(),
    status: text("status").default("connected").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("integrations_project_provider_idx").on(
      t.projectId,
      t.provider
    ),
  ]
);

export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerType: creditOwnerTypeEnum("owner_type").default("user").notNull(),
    ownerId: uuid("owner_id").notNull(),
    entryType: creditEntryTypeEnum("entry_type").notNull(),
    amount: numeric("amount", { precision: 18, scale: 6 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("credit_ledger_owner_created_idx").on(t.ownerId, t.createdAt)]
);

export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    xenditInvoiceId: text("xendit_invoice_id").notNull(),
    externalId: text("external_id").notNull(),
    amountIdr: bigint("amount_idr", { mode: "number" }).notNull(),
    paymentMethod: text("payment_method"),
    status: paymentStatusEnum("status").default("PENDING").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("payment_transactions_xendit_invoice_idx").on(
      t.xenditInvoiceId
    ),
    index("payment_transactions_user_status_idx").on(t.userId, t.status),
  ]
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: webhookProviderEnum("provider").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    status: webhookStatusEnum("status").default("received").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("webhook_events_provider_key_idx").on(
      t.provider,
      t.idempotencyKey
    ),
  ]
);

export const projectEnvVars = pgTable(
  "project_env_vars",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    encryptedValue: text("encrypted_value").notNull(),
    scope: envScopeEnum("scope").default("development").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("project_env_vars_project_key_scope_idx").on(
      t.projectId,
      t.key,
      t.scope
    ),
  ]
);

export const abuseReports = pgTable(
  "abuse_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    reporterEmail: text("reporter_email"),
    reason: text("reason").notNull(),
    status: abuseReportStatusEnum("status").default("open").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("abuse_reports_status_created_idx").on(t.status, t.createdAt)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("audit_logs_actor_created_idx").on(t.actorId, t.createdAt)]
);

export const otpVerifications = pgTable(
  "otp_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    phoneHash: text("phone_hash").notNull(),
    channel: otpChannelEnum("channel").default("whatsapp").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").default(0).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("otp_verifications_phone_expires_idx").on(t.phoneHash, t.expiresAt)]
);

export const llmProviders = pgTable(
  "llm_providers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    publicSlug: text("public_slug").notNull(),
    displayName: text("display_name").notNull(),
    publicDescription: text("public_description"),
    protocol: llmProtocolEnum("protocol").notNull(),
    baseUrl: text("base_url").notNull(),
    encryptedApiKey: text("encrypted_api_key").notNull(),
    modelId: text("model_id").notNull(),
    tierAlias: modelTierAliasEnum("tier_alias").notNull(),
    allowedPlansJson: jsonb("allowed_plans_json")
      .$type<Array<"free" | "pro" | "team">>()
      .default(["pro", "team"])
      .notNull(),
    rateIn: numeric("rate_in", { precision: 18, scale: 8 }).default("0").notNull(),
    rateOut: numeric("rate_out", { precision: 18, scale: 8 }).default("0").notNull(),
    rateCache: numeric("rate_cache", { precision: 18, scale: 8 })
      .default("0")
      .notNull(),
    extraHeadersJson: jsonb("extra_headers_json").$type<Record<string, string>>(),
    priority: integer("priority").default(100).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("llm_providers_public_slug_idx").on(t.publicSlug),
    index("llm_providers_tier_active_priority_idx").on(
      t.tierAlias,
      t.isActive,
      t.priority
    ),
  ]
);

export const frameworkTemplates = pgTable(
  "framework_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: frameworkIdEnum("slug").notNull(),
    displayName: text("display_name").notNull(),
    targetPlatform: targetPlatformEnum("target_platform").notNull(),
    starterSnapshotKey: text("starter_snapshot_key").notNull(),
    previewRuntime: text("preview_runtime").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (t) => [
    uniqueIndex("framework_templates_slug_idx").on(t.slug),
    index("framework_templates_platform_active_idx").on(
      t.targetPlatform,
      t.isActive
    ),
  ]
);
