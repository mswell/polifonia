// Personas and Tables: each account's private library (docs/v1.md §2).
import { and, asc, eq, inArray } from "drizzle-orm";
import { Hono, type Context } from "hono";
import type { Db } from "./db.ts";
import type { Llm, ModelRef } from "./llm.ts";
import { findBuiltIn, spreadModels } from "./built-in-tables.ts";
import { persona, table, tablePersona } from "./schema.ts";

export type PersonaView = {
  id: string;
  name: string;
  role: string;
  stake: string;
  values: string | null;
  distrusts: string | null;
  tone: string | null;
  model: ModelRef;
  /** False when the admin no longer offers this model (shown as "model unavailable"). */
  modelAvailable: boolean;
};

export type TableView = {
  id: string;
  name: string;
  description: string | null;
  personas: PersonaView[];
  moderatorModel: ModelRef;
  moderatorModelAvailable: boolean;
  synthesisModel: ModelRef;
  synthesisModelAvailable: boolean;
  spendingLimit: number;
  incomplete: boolean;
  sameModelWarning: boolean;
};

export type AuthedEnv = { Variables: { userId: string } };

export class InputError extends Error {
  body: Record<string, string>;
  constructor(body: Record<string, string>) {
    super(body.error);
    this.body = body;
  }
}

/** Trimmed text field; required ones must be non-empty. Optional empty → null. */
function textField(body: Record<string, unknown>, field: string, opts: { required?: boolean; max: number }) {
  const raw = body[field];
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) {
    if (opts.required) throw new InputError({ error: "required", field });
    return null;
  }
  if (value.length > opts.max) throw new InputError({ error: "too_long", field });
  return value;
}

export class NotFound extends Error {}

export const readBody = (c: { req: { json(): Promise<unknown> } }) =>
  c.req.json().then((b) => (b && typeof b === "object" ? (b as Record<string, unknown>) : {}), () => ({}));

const isRef = (v: unknown): v is ModelRef =>
  !!v && typeof (v as ModelRef).provider === "string" && typeof (v as ModelRef).model === "string";

function personaView(llm: Llm, p: typeof persona.$inferSelect): PersonaView {
  const model = { provider: p.modelProvider, model: p.modelId };
  return {
    id: p.id,
    name: p.name,
    role: p.role,
    stake: p.stake,
    values: p.values,
    distrusts: p.distrusts,
    tone: p.tone,
    model,
    modelAvailable: llm.isEnabled(model),
  };
}

function tableView(db: Db, llm: Llm, t: typeof table.$inferSelect): TableView {
  const members = db
    .select({ p: persona })
    .from(tablePersona)
    .innerJoin(persona, eq(persona.id, tablePersona.personaId))
    .where(eq(tablePersona.tableId, t.id))
    .orderBy(asc(tablePersona.position))
    .all()
    .map((r) => personaView(llm, r.p));
  const moderatorModel = { provider: t.moderatorProvider, model: t.moderatorModel };
  const synthesisModel = { provider: t.synthesisProvider, model: t.synthesisModel };
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    personas: members,
    moderatorModel,
    moderatorModelAvailable: llm.isEnabled(moderatorModel),
    synthesisModel,
    synthesisModelAvailable: llm.isEnabled(synthesisModel),
    spendingLimit: t.spendingLimit,
    /** Fewer than 2 Personas left (one was deleted): can't start until completed. */
    incomplete: members.length < 2,
    sameModelWarning: sameModel(members),
  };
}

/** One of the caller's Tables, as the API shows it; undefined when it isn't theirs. */
export function findTable(db: Db, llm: Llm, userId: string, id: string) {
  const row = db.select().from(table).where(and(eq(table.id, id), eq(table.userId, userId))).get();
  return row && tableView(db, llm, row);
}

/**
 * A built-in Table as a Session or a copy sees it: the enabled models spread over its Personas,
 * the Moderator on the intermediate default, the Synthesis on the strong one (docs/v1.md §2).
 * Undefined when `id` is not a built-in Table.
 */
export function builtInTableView(llm: Llm, id: string): TableView | undefined {
  const builtIn = findBuiltIn(id);
  if (!builtIn) return undefined;
  const { models, defaults } = llm.enabledModels();
  if (!models.length || !defaults.strong || !defaults.intermediate) throw new InputError({ error: "no_models" });
  const picks = spreadModels(models, builtIn.personas.length);
  const personas: PersonaView[] = builtIn.personas.map((p, i) => ({
    id: `${id}:${i}`,
    name: p.name,
    role: p.role,
    stake: p.stake,
    values: p.values ?? null,
    distrusts: p.distrusts ?? null,
    tone: p.tone ?? null,
    model: { provider: picks[i].provider, model: picks[i].id },
    modelAvailable: true,
  }));
  return {
    id,
    name: builtIn.name,
    description: null,
    personas,
    moderatorModel: defaults.intermediate,
    moderatorModelAvailable: true,
    synthesisModel: defaults.strong,
    synthesisModelAvailable: true,
    spendingLimit: llm.defaultSpendingLimit(),
    incomplete: false,
    sameModelWarning: sameModel(personas),
  };
}

/**
 * A model in the body must be enabled. When absent, `current` is kept (even if no longer enabled:
 * nothing is swapped silently) or, for a new record, the default is used.
 */
function modelField(llm: Llm, body: Record<string, unknown>, field: string, current: ModelRef | null, fallback: ModelRef | null) {
  const given = body[field];
  if (given === undefined && current) return current;
  if (isRef(given) && current && given.provider === current.provider && given.model === current.model) return current;
  const ref = given === undefined ? fallback : given;
  if (!isRef(ref) || !llm.isEnabled(ref)) throw new InputError({ error: "model_not_enabled", field });
  return { provider: ref.provider, model: ref.model };
}

function personaInput(llm: Llm, body: Record<string, unknown>, current: ModelRef | null) {
  const model = modelField(llm, body, "model", current, llm.enabledModels().defaults.strong);
  return {
    name: textField(body, "name", { required: true, max: 80 })!,
    role: textField(body, "role", { required: true, max: 200 })!,
    stake: textField(body, "stake", { required: true, max: 1000 })!,
    values: textField(body, "values", { max: 1000 }),
    distrusts: textField(body, "distrusts", { max: 1000 }),
    tone: textField(body, "tone", { max: 300 }),
    modelProvider: model.provider,
    modelId: model.model,
  };
}

/** A Table's own fields, without its Personas. */
function tableSettings(llm: Llm, body: Record<string, unknown>, current: typeof table.$inferSelect | null) {
  const { defaults } = llm.enabledModels();
  const moderator = modelField(llm, body, "moderatorModel", current && { provider: current.moderatorProvider, model: current.moderatorModel }, defaults.intermediate);
  const synthesis = modelField(llm, body, "synthesisModel", current && { provider: current.synthesisProvider, model: current.synthesisModel }, defaults.strong);
  const limit = body.spendingLimit ?? current?.spendingLimit ?? llm.defaultSpendingLimit();
  if (typeof limit !== "number" || !Number.isFinite(limit) || limit <= 0)
    throw new InputError({ error: "invalid", field: "spendingLimit" });
  return {
    name: textField(body, "name", { required: true, max: 80 })!,
    description: textField(body, "description", { max: 1000 }),
    moderatorProvider: moderator.provider,
    moderatorModel: moderator.model,
    synthesisProvider: synthesis.provider,
    synthesisModel: synthesis.model,
    spendingLimit: limit,
  };
}

/** Every Persona on the same model: warn that the discussion tends to agree more. Never blocks. */
const sameModel = (personas: PersonaView[]) =>
  personas.length >= 2 && new Set(personas.map((p) => `${p.model.provider}/${p.model.model}`)).size === 1;

/**
 * The suggested Table the page sends with "Start Session" (docs/v1.md §2, Sessão): checked like a saved one
 * and never stored; it lives only in the Session's snapshot.
 */
export function draftTableView(llm: Llm, body: Record<string, unknown>): TableView {
  const settings = tableSettings(llm, body, null);
  const list = Array.isArray(body.personas) ? body.personas : [];
  if (list.length < 2 || list.length > 6) throw new InputError({ error: "persona_count", field: "personas" });
  const now = new Date();
  // ponytail: a stand-in row so the draft goes through the same view as a saved Persona; never written.
  const personas = list.map((raw, i) =>
    personaView(llm, { id: `draft:${i}`, userId: "", createdAt: now, updatedAt: now, ...personaInput(llm, raw && typeof raw === "object" ? raw : {}, null) }),
  );
  const names = personas.map((p) => p.name.toLowerCase());
  if (new Set(names).size !== names.length) throw new InputError({ error: "duplicate_name", field: "personas" });
  return {
    id: "draft",
    name: settings.name,
    description: settings.description,
    personas,
    moderatorModel: { provider: settings.moderatorProvider, model: settings.moderatorModel },
    moderatorModelAvailable: true,
    synthesisModel: { provider: settings.synthesisProvider, model: settings.synthesisModel },
    synthesisModelAvailable: true,
    spendingLimit: settings.spendingLimit,
    incomplete: false,
    sameModelWarning: sameModel(personas),
  };
}

/** Maps input errors to 400 and records the caller doesn't own to 404. */
export function libraryErrors(err: Error, c: Context) {
  if (err instanceof InputError) return c.json(err.body, 400);
  if (err instanceof NotFound) return c.json({ error: "not_found" }, 404);
  throw err;
}

export function libraryRoutes(db: Db, llm: Llm) {
  const app = new Hono<AuthedEnv>();
  const personaOut = (p: typeof persona.$inferSelect) => personaView(llm, p);
  const personaFields = (body: Record<string, unknown>, current: ModelRef | null) => personaInput(llm, body, current);
  const tableOut = (t: typeof table.$inferSelect) => tableView(db, llm, t);
  app.onError(libraryErrors);

  /** The caller's own Persona, or a 404 (other accounts' records don't exist for them, admins included). */
  function ownPersona(userId: string, id: string) {
    const row = db.select().from(persona).where(and(eq(persona.id, id), eq(persona.userId, userId))).get();
    if (!row) throw new NotFound();
    return row;
  }

  app.get("/personas", (c) => {
    const rows = db.select().from(persona).where(eq(persona.userId, c.get("userId"))).orderBy(asc(persona.name)).all();
    return c.json({ personas: rows.map(personaOut) });
  });

  app.post("/personas", async (c) => {
    const fields = personaFields(await readBody(c), null);
    const now = new Date();
    const row = { id: crypto.randomUUID(), userId: c.get("userId"), ...fields, createdAt: now, updatedAt: now };
    db.insert(persona).values(row).run();
    return c.json({ persona: personaOut(row) }, 201);
  });

  app.put("/personas/:id", async (c) => {
    const current = ownPersona(c.get("userId"), c.req.param("id"));
    const fields = personaFields(await readBody(c), { provider: current.modelProvider, model: current.modelId });
    // A name stays unique within each Table the Persona sits at.
    const tableIds = db.select({ id: tablePersona.tableId }).from(tablePersona).where(eq(tablePersona.personaId, current.id)).all().map((r) => r.id);
    const tablemates = tableIds.length
      ? db
          .select({ id: persona.id, name: persona.name })
          .from(tablePersona)
          .innerJoin(persona, eq(persona.id, tablePersona.personaId))
          .where(inArray(tablePersona.tableId, tableIds))
          .all()
      : [];
    if (tablemates.some((m) => m.id !== current.id && m.name.toLowerCase() === fields.name.toLowerCase()))
      throw new InputError({ error: "duplicate_name", field: "name" });
    const row = { ...current, ...fields, updatedAt: new Date() };
    db.update(persona).set(row).where(eq(persona.id, current.id)).run();
    return c.json({ persona: personaOut(row) });
  });

  /** Tables this Persona sits at: shown before deleting it. */
  app.get("/personas/:id/tables", (c) => {
    const p = ownPersona(c.get("userId"), c.req.param("id"));
    const rows = db
      .select({ id: table.id, name: table.name })
      .from(tablePersona)
      .innerJoin(table, eq(table.id, tablePersona.tableId))
      .where(eq(tablePersona.personaId, p.id))
      .orderBy(asc(table.name))
      .all();
    return c.json({ tables: rows });
  });

  /** Removes the Persona and its seats; a Table left with fewer than 2 Personas becomes incomplete. */
  app.delete("/personas/:id", (c) => {
    const p = ownPersona(c.get("userId"), c.req.param("id"));
    db.delete(persona).where(eq(persona.id, p.id)).run(); // seats cascade
    return c.json({ ok: true });
  });

  // ---- Tables ----

  function ownTable(userId: string, id: string) {
    const row = db.select().from(table).where(and(eq(table.id, id), eq(table.userId, userId))).get();
    if (!row) throw new NotFound();
    return row;
  }

  /** 2 to 6 of the caller's own Personas, each once, with distinct names (docs/v1.md §2). */
  function personaIdsField(userId: string, body: Record<string, unknown>) {
    const ids = Array.isArray(body.personaIds) ? body.personaIds.filter((x): x is string => typeof x === "string") : [];
    if (ids.length < 2 || ids.length > 6) throw new InputError({ error: "persona_count", field: "personaIds" });
    if (new Set(ids).size !== ids.length) throw new InputError({ error: "duplicate_persona", field: "personaIds" });
    const rows = db.select().from(persona).where(and(inArray(persona.id, ids), eq(persona.userId, userId))).all();
    if (rows.length !== ids.length) throw new InputError({ error: "unknown_persona", field: "personaIds" });
    const names = rows.map((r) => r.name.toLowerCase());
    if (new Set(names).size !== names.length) throw new InputError({ error: "duplicate_name", field: "personaIds" });
    return ids;
  }

  function tableFields(userId: string, body: Record<string, unknown>, current: typeof table.$inferSelect | null) {
    return { fields: tableSettings(llm, body, current), personaIds: personaIdsField(userId, body) };
  }

  function writeSeats(tableId: string, personaIds: string[]) {
    db.delete(tablePersona).where(eq(tablePersona.tableId, tableId)).run();
    personaIds.forEach((personaId, position) => db.insert(tablePersona).values({ tableId, personaId, position }).run());
  }

  app.get("/tables", (c) => {
    const rows = db.select().from(table).where(eq(table.userId, c.get("userId"))).orderBy(asc(table.name)).all();
    return c.json({ tables: rows.map(tableOut) });
  });

  app.post("/tables", async (c) => {
    const userId = c.get("userId");
    const { fields, personaIds } = tableFields(userId, await readBody(c), null);
    const now = new Date();
    const row = { id: crypto.randomUUID(), userId, ...fields, createdAt: now, updatedAt: now };
    db.transaction(() => {
      db.insert(table).values(row).run();
      writeSeats(row.id, personaIds);
    });
    return c.json({ table: tableOut(row) }, 201);
  });

  app.get("/tables/:id", (c) => c.json({ table: tableOut(ownTable(c.get("userId"), c.req.param("id"))) }));

  app.put("/tables/:id", async (c) => {
    const userId = c.get("userId");
    const current = ownTable(userId, c.req.param("id"));
    const { fields, personaIds } = tableFields(userId, await readBody(c), current);
    const row = { ...current, ...fields, updatedAt: new Date() };
    db.transaction(() => {
      db.update(table).set(row).where(eq(table.id, current.id)).run();
      writeSeats(current.id, personaIds);
    });
    return c.json({ table: tableOut(row) });
  });

  /** Copies a built-in Table and its Personas into the caller's library, models as a Session would get them. */
  function copyBuiltIn(userId: string, builtIn: TableView) {
    const now = new Date();
    const personas = builtIn.personas.map((p) => ({
      id: crypto.randomUUID(),
      userId,
      name: p.name,
      role: p.role,
      stake: p.stake,
      values: p.values,
      distrusts: p.distrusts,
      tone: p.tone,
      modelProvider: p.model.provider,
      modelId: p.model.model,
      createdAt: now,
      updatedAt: now,
    }));
    const row = {
      id: crypto.randomUUID(),
      userId,
      name: builtIn.name,
      description: null,
      moderatorProvider: builtIn.moderatorModel.provider,
      moderatorModel: builtIn.moderatorModel.model,
      synthesisProvider: builtIn.synthesisModel.provider,
      synthesisModel: builtIn.synthesisModel.model,
      spendingLimit: builtIn.spendingLimit,
      createdAt: now,
      updatedAt: now,
    };
    db.transaction(() => {
      db.insert(persona).values(personas).run();
      db.insert(table).values(row).run();
      writeSeats(row.id, personas.map((p) => p.id));
    });
    return row;
  }

  /** "Edit" on a built-in Table: a copy the caller then edits. */
  app.post("/built-in-tables/:id/copy", (c) => {
    const builtIn = builtInTableView(llm, c.req.param("id"));
    if (!builtIn) throw new NotFound();
    return c.json({ table: tableOut(copyBuiltIn(c.get("userId"), builtIn)) }, 201);
  });

  /**
   * Accepting a Persona from the Table review: saved to the library and seated, in place of seat `replace`
   * when given. On a built-in Table it seats it at a new copy (docs/v1.md §7).
   * ponytail: each accept on a built-in Table makes its own copy; the page closes that review after one accept.
   */
  app.post("/tables/:id/personas", async (c) => {
    const userId = c.get("userId");
    const body: Record<string, unknown> = await readBody(c);
    const given = body.persona && typeof body.persona === "object" ? (body.persona as Record<string, unknown>) : {};
    const fields = personaFields(given, null);
    const builtIn = builtInTableView(llm, c.req.param("id"));
    const current = builtIn ? null : ownTable(userId, c.req.param("id"));
    const seats = builtIn ? builtIn.personas : tableView(db, llm, current!).personas;
    // ponytail: a seat index, so editing the Table between the review and the accept can hit another seat.
    const replace = Number.isInteger(body.replace) && seats[body.replace as number] ? (body.replace as number) : null;
    if (replace === null && seats.length >= 6) throw new InputError({ error: "persona_count", field: "replace" });
    const names = seats.filter((_, i) => i !== replace).map((p) => p.name.toLowerCase());
    if (names.includes(fields.name.toLowerCase())) throw new InputError({ error: "duplicate_name", field: "name" });
    const now = new Date();
    const added = { id: crypto.randomUUID(), userId, ...fields, createdAt: now, updatedAt: now };
    const row = db.transaction(() => {
      const target = current ?? copyBuiltIn(userId, builtIn!);
      const ids = tableView(db, llm, target).personas.map((p) => p.id);
      db.insert(persona).values(added).run();
      if (replace === null) ids.push(added.id);
      else {
        // The copy's Persona in that seat was never the person's: don't leave it in their library.
        if (builtIn) db.delete(persona).where(eq(persona.id, ids[replace])).run();
        ids[replace] = added.id;
      }
      writeSeats(target.id, ids);
      return target;
    });
    return c.json({ table: tableOut(row) }, 201);
  });

  app.delete("/tables/:id", (c) => {
    const t = ownTable(c.get("userId"), c.req.param("id"));
    db.delete(table).where(eq(table.id, t.id)).run();
    return c.json({ ok: true });
  });

  return app;
}
