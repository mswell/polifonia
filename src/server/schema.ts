// Better Auth core tables (user, session, account, verification) plus our `role` and `locale` on user.
// Here `session` means a login, not a Polifonia Session (GLOSSARY.md).
import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
};

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull(),
  image: text("image"),
  role: text("role").notNull().default("user"),
  locale: text("locale"),
  /** Deactivated by the admin: cannot sign in, keeps everything. */
  disabled: integer("disabled", { mode: "boolean" }).notNull().default(false),
  ...timestamps,
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  ...timestamps,
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
  scope: text("scope"),
  password: text("password"),
  ...timestamps,
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  ...timestamps,
});

// ---- Providers and models (docs/v1.md §4) ----

/** A provider the admin set up on screen. Env-configured providers have no row. */
export const provider = sqliteTable("provider", {
  id: text("id").primaryKey(),
  /** AES-GCM ciphertext of the pi-ai credential, keyed by POLIFONIA_SECRET. Null for a keyless endpoint. */
  credential: text("credential"),
  /** Only for the OpenAI-compatible endpoint. */
  baseUrl: text("base_url"),
  ...timestamps,
});

/** Models people can pick. Catalog models need only the ids; endpoint models carry what the catalog would. */
export const enabledModel = sqliteTable(
  "enabled_model",
  {
    providerId: text("provider_id").notNull(),
    modelId: text("model_id").notNull(),
    name: text("name"),
    local: integer("local", { mode: "boolean" }),
    inputPrice: real("input_price"),
    outputPrice: real("output_price"),
    contextWindow: integer("context_window"),
    maxTokens: integer("max_tokens"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.providerId, t.modelId] })],
);

/** Small instance-wide values: default models, the secret check value. */
export const setting = sqliteTable("setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// ---- Personas and Tables (docs/v1.md §2). Private to the account that created them. ----

export const persona = sqliteTable("persona", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  role: text("role").notNull(),
  stake: text("stake").notNull(),
  values: text("values"),
  distrusts: text("distrusts"),
  tone: text("tone"),
  modelProvider: text("model_provider").notNull(),
  modelId: text("model_id").notNull(),
  ...timestamps,
});

/** A Table (Mesa). Model refs are kept even if the admin later removes the model ("model unavailable"). */
export const table = sqliteTable("table", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  moderatorProvider: text("moderator_provider").notNull(),
  moderatorModel: text("moderator_model").notNull(),
  synthesisProvider: text("synthesis_provider").notNull(),
  synthesisModel: text("synthesis_model").notNull(),
  spendingLimit: real("spending_limit").notNull().default(1),
  ...timestamps,
});

export const tablePersona = sqliteTable(
  "table_persona",
  {
    tableId: text("table_id").notNull().references(() => table.id, { onDelete: "cascade" }),
    personaId: text("persona_id").notNull().references(() => persona.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.tableId, t.personaId] })],
);

// ---- Sessions (docs/v1.md §5). Named session_run because Better Auth owns `session` (logins). ----

export const sessionRun = sqliteTable("session_run", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  topic: text("topic").notNull(),
  /** Frozen copy of the Table and its Personas (with effective models) at start: later edits never change it. */
  snapshot: text("snapshot", { mode: "json" }).notNull(),
  status: text("status", { enum: ["running", "ended", "interrupted"] }).notNull(),
  /** Total so far, priced models only; costUnknown when some model has no price. */
  cost: real("cost").notNull().default(0),
  costUnknown: integer("cost_unknown", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/** Every event, stored before it goes out over SSE. Replaying them rebuilds the Session. */
export const sessionEvent = sqliteTable(
  "session_event",
  {
    sessionId: text("session_id").notNull().references(() => sessionRun.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    type: text("type").notNull(),
    data: text("data", { mode: "json" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.seq] })],
);

/**
 * A suggestion call (docs/v1.md §7): its cost belongs to the account, outside any Spending limit.
 * Linked to the Session it was for when that Session starts from the Topic; its cost then joins the Session's total.
 */
export const suggestion = sqliteTable("suggestion", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => sessionRun.id, { onDelete: "set null" }),
  cost: real("cost").notNull(),
  costUnknown: integer("cost_unknown", { mode: "boolean" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

// A personal authorization is never an installation-wide provider credential.
export const personalConnection = sqliteTable("personal_connection", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  sealed: text("sealed").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.provider] })]);
