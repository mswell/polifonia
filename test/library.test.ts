import { describe, expect, it } from "vitest";
import { addAccount, appWithFaux, call, json, type App } from "./helpers.ts";

const CFO = { name: "CFO", role: "Chief financial officer", stake: "Owns the cash runway" };

async function createPersona(app: App, cookie: string, body: object) {
  return json(await call(app, "POST", "/api/personas", body, cookie));
}

describe("Personas", () => {
  it("are created with name, role and Stake, using the strong default model", async () => {
    const { app, cookie } = await appWithFaux();
    const created = await createPersona(app, cookie, { ...CFO, tone: "dry" });
    expect(created.persona).toMatchObject({
      ...CFO,
      tone: "dry",
      values: null,
      distrusts: null,
      model: { provider: "faux", model: "faux-strong" },
      modelAvailable: true,
    });

    const list = await json(await call(app, "GET", "/api/personas", undefined, cookie));
    expect(list.personas.map((p: { name: string }) => p.name)).toEqual(["CFO"]);
  });

  it("require name, role and Stake", async () => {
    const { app, cookie } = await appWithFaux();
    for (const field of ["name", "role", "stake"]) {
      const res = await call(app, "POST", "/api/personas", { ...CFO, [field]: "  " }, cookie);
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({ error: "required", field });
    }
  });

  it("only take enabled models", async () => {
    const { app, cookie } = await appWithFaux();
    const res = await call(app, "POST", "/api/personas", { ...CFO, model: { provider: "faux", model: "faux-router" } }, cookie);
    expect(await json(res)).toEqual({ error: "model_not_enabled", field: "model" });
  });

  it("can be edited, and show 'model unavailable' once the admin removes their model", async () => {
    const { app, cookie } = await appWithFaux();
    const router = { provider: "faux", model: "faux-router" };
    await call(app, "POST", "/api/admin/models", { ...router, enabled: true }, cookie);
    const { persona } = await createPersona(app, cookie, { ...CFO, model: router });
    await call(app, "POST", "/api/admin/models", { ...router, enabled: false }, cookie);

    // Editing other fields keeps the unavailable model; nothing is swapped silently.
    const res = await call(app, "PUT", `/api/personas/${persona.id}`, { ...CFO, name: "Skeptical CFO" }, cookie);
    expect((await json(res)).persona).toMatchObject({ name: "Skeptical CFO", model: router, modelAvailable: false });

    const bad = await call(app, "PUT", `/api/personas/${persona.id}`, { ...CFO, model: { provider: "faux", model: "nope" } }, cookie);
    expect((await json(bad)).error).toBe("model_not_enabled");
    const fixed = await call(app, "PUT", `/api/personas/${persona.id}`, { ...CFO, model: { provider: "faux", model: "faux-mid" } }, cookie);
    expect((await json(fixed)).persona).toMatchObject({ modelAvailable: true });
  });
});

async function personas(app: App, cookie: string, ...names: string[]) {
  const ids: string[] = [];
  for (const name of names) ids.push((await createPersona(app, cookie, { ...CFO, name })).persona.id);
  return ids;
}

describe("Tables", () => {
  it("are created with the default Moderator and Synthesis models and a US$ 1 spending limit", async () => {
    const { app, cookie } = await appWithFaux();
    const ids = await personas(app, cookie, "CFO", "CEO");
    const res = await call(app, "POST", "/api/tables", { name: "Board", personaIds: ids }, cookie);
    expect(res.status).toBe(201);
    const { table } = await json(res);
    expect(table).toMatchObject({
      name: "Board",
      description: null,
      moderatorModel: { provider: "faux", model: "faux-mid" },
      synthesisModel: { provider: "faux", model: "faux-strong" },
      spendingLimit: 1,
      incomplete: false,
      sameModelWarning: true, // both Personas got the strong default
    });
    expect(table.personas.map((p: { name: string }) => p.name)).toEqual(["CFO", "CEO"]);
  });

  it("warn only when every Persona uses the same model", async () => {
    const { app, cookie } = await appWithFaux();
    const [a] = await personas(app, cookie, "CFO");
    const b = (await createPersona(app, cookie, { ...CFO, name: "CEO", model: { provider: "faux", model: "faux-mid" } })).persona.id;
    const { table } = await json(await call(app, "POST", "/api/tables", { name: "Board", personaIds: [a, b] }, cookie));
    expect(table.sameModelWarning).toBe(false);
  });

  it("take 2 to 6 Personas, each once, with distinct names", async () => {
    const { app, cookie } = await appWithFaux();
    const ids = await personas(app, cookie, "A", "B", "C", "D", "E", "F", "G");
    const [dupName] = await personas(app, cookie, "A");
    const post = async (body: object) => json(await call(app, "POST", "/api/tables", { name: "T", ...body }, cookie));

    expect((await post({ personaIds: ids.slice(0, 1) })).error).toBe("persona_count");
    expect((await post({ personaIds: ids })).error).toBe("persona_count");
    expect((await post({ personaIds: [ids[0], ids[0]] })).error).toBe("duplicate_persona");
    expect((await post({ personaIds: [ids[0], dupName] })).error).toBe("duplicate_name");
    expect((await post({ personaIds: ids.slice(0, 6) })).table.personas).toHaveLength(6);
  });

  it("need a name, enabled models and a positive spending limit", async () => {
    const { app, cookie } = await appWithFaux();
    const ids = await personas(app, cookie, "A", "B");
    const post = async (body: object) => json(await call(app, "POST", "/api/tables", { name: "T", personaIds: ids, ...body }, cookie));
    expect(await post({ name: "" })).toEqual({ error: "required", field: "name" });
    expect(await post({ spendingLimit: 0 })).toEqual({ error: "invalid", field: "spendingLimit" });
    expect(await post({ moderatorModel: { provider: "faux", model: "faux-router" } })).toEqual({ error: "model_not_enabled", field: "moderatorModel" });
    expect((await post({ spendingLimit: 2.5, description: "Quarterly" })).table).toMatchObject({ spendingLimit: 2.5, description: "Quarterly" });
  });
});

describe("Personas inside Tables", () => {
  it("are shared: editing a Persona changes every Table it sits at", async () => {
    const { app, cookie } = await appWithFaux();
    const ids = await personas(app, cookie, "CFO", "CEO");
    const { table } = await json(await call(app, "POST", "/api/tables", { name: "Board", personaIds: ids }, cookie));
    await call(app, "PUT", `/api/personas/${ids[0]}`, { ...CFO, name: "Skeptical CFO" }, cookie);
    const again = await json(await call(app, "GET", `/api/tables/${table.id}`, undefined, cookie));
    expect(again.table.personas.map((p: { name: string }) => p.name)).toEqual(["Skeptical CFO", "CEO"]);
  });

  it("can't be renamed to the name of another Persona at one of their Tables", async () => {
    const { app, cookie } = await appWithFaux();
    const [cfo, ceo] = await personas(app, cookie, "CFO", "CEO");
    await call(app, "POST", "/api/tables", { name: "Board", personaIds: [cfo, ceo] }, cookie);
    const res = await call(app, "PUT", `/api/personas/${ceo}`, { ...CFO, name: "cfo" }, cookie);
    expect(await json(res)).toEqual({ error: "duplicate_name", field: "name" });
  });

  it("list the affected Tables before deletion; deleting leaves those Tables incomplete", async () => {
    const { app, cookie } = await appWithFaux();
    const [cfo, ceo, coo] = await personas(app, cookie, "CFO", "CEO", "COO");
    const board = (await json(await call(app, "POST", "/api/tables", { name: "Board", personaIds: [cfo, ceo] }, cookie))).table;
    const ops = (await json(await call(app, "POST", "/api/tables", { name: "Ops", personaIds: [cfo, ceo, coo] }, cookie))).table;
    await json(await call(app, "POST", "/api/tables", { name: "Other", personaIds: [ceo, coo] }, cookie));

    const affected = await json(await call(app, "GET", `/api/personas/${cfo}/tables`, undefined, cookie));
    expect(affected.tables.map((t: { name: string }) => t.name)).toEqual(["Board", "Ops"]);

    expect((await call(app, "DELETE", `/api/personas/${cfo}`, undefined, cookie)).status).toBe(200);
    const b = (await json(await call(app, "GET", `/api/tables/${board.id}`, undefined, cookie))).table;
    expect(b).toMatchObject({ incomplete: true, personas: [expect.objectContaining({ name: "CEO" })] });
    const o = (await json(await call(app, "GET", `/api/tables/${ops.id}`, undefined, cookie))).table;
    expect(o.incomplete).toBe(false);
    expect((await json(await call(app, "GET", "/api/personas", undefined, cookie))).personas).toHaveLength(2);
  });
});

describe("Tables, editing", () => {
  it("can change Personas and settings, and be deleted without touching the Personas", async () => {
    const { app, cookie } = await appWithFaux();
    const [a, b, c] = await personas(app, cookie, "A", "B", "C");
    const { table } = await json(await call(app, "POST", "/api/tables", { name: "T", personaIds: [a, b] }, cookie));
    const res = await call(app, "PUT", `/api/tables/${table.id}`, { name: "T2", personaIds: [c, a], spendingLimit: 3 }, cookie);
    expect((await json(res)).table).toMatchObject({ name: "T2", spendingLimit: 3, personas: [expect.objectContaining({ name: "C" }), expect.objectContaining({ name: "A" })] });

    expect((await call(app, "DELETE", `/api/tables/${table.id}`, undefined, cookie)).status).toBe(200);
    expect((await json(await call(app, "GET", "/api/tables", undefined, cookie))).tables).toEqual([]);
    expect((await json(await call(app, "GET", "/api/personas", undefined, cookie))).personas).toHaveLength(3);
  });
});

describe("privacy", () => {
  it("keeps Personas and Tables invisible to other accounts, admins included", async () => {
    const { app, db, cookie: admin } = await appWithFaux();
    const member = await addAccount(app, db, "bea@example.com");

    for (const [owner, other] of [[admin, member], [member, admin]]) {
      const ids = await personas(app, owner, "A", "B");
      const { table } = await json(await call(app, "POST", "/api/tables", { name: "Mine", personaIds: ids }, owner));

      expect((await json(await call(app, "GET", "/api/personas", undefined, other))).personas.map((p: { id: string }) => p.id)).not.toContain(ids[0]);
      expect((await json(await call(app, "GET", "/api/tables", undefined, other))).tables.map((t: { id: string }) => t.id)).not.toContain(table.id);
      for (const [method, path, body] of [
        ["GET", `/api/tables/${table.id}`],
        ["PUT", `/api/tables/${table.id}`, { name: "x", personaIds: ids }],
        ["DELETE", `/api/tables/${table.id}`],
        ["PUT", `/api/personas/${ids[0]}`, CFO],
        ["GET", `/api/personas/${ids[0]}/tables`],
        ["DELETE", `/api/personas/${ids[0]}`],
      ] as const) {
        expect((await call(app, method, path, body, other)).status, `${method} ${path}`).toBe(404);
      }
      // Nor can someone seat another account's Persona at their own Table.
      const theirs = await personas(app, other, "Z");
      const res = await call(app, "POST", "/api/tables", { name: "Mixed", personaIds: [theirs[0], ids[0]] }, other);
      expect((await json(res)).error).toBe("unknown_persona");
      expect((await json(await call(app, "GET", `/api/tables/${table.id}`, undefined, owner))).table.name).toBe("Mine");
    }
  });
});

describe("built-in Tables", () => {
  it("are read-only: editing copies one into the account, in the language it was in", async () => {
    const { app, cookie } = await appWithFaux();
    const id = encodeURIComponent("builtin:audit:pt-BR");
    expect((await call(app, "PUT", `/api/tables/${id}`, { name: "x" }, cookie)).status).toBe(404);

    const res = await call(app, "POST", `/api/built-in-tables/${id}/copy`, undefined, cookie);
    expect(res.status).toBe(201);
    const { table } = await json(res);
    expect(table).toMatchObject({
      name: "Auditoria",
      moderatorModel: { provider: "faux", model: "faux-mid" },
      synthesisModel: { provider: "faux", model: "faux-strong" },
      spendingLimit: 1,
      sameModelWarning: false,
    });
    expect(table.personas.map((p: any) => `${p.name} ${p.model.model}`)).toEqual([
      "Auditor interno faux-strong",
      "Controller faux-mid",
      "Compliance faux-strong",
      "Gerente de compras faux-mid",
    ]);
    expect(table.personas[3]).toMatchObject({ values: "Defende o time.", distrusts: "Controle que só existe para o papel.", tone: null });

    // The copy is an ordinary Table and its Personas sit in the library.
    expect((await json(await call(app, "GET", "/api/tables", undefined, cookie))).tables.map((t: any) => t.id)).toEqual([table.id]);
    expect((await json(await call(app, "GET", "/api/personas", undefined, cookie))).personas).toHaveLength(4);
    const ids = table.personas.slice(0, 2).map((p: any) => p.id);
    expect((await call(app, "PUT", `/api/tables/${table.id}`, { name: "Minha auditoria", personaIds: ids }, cookie)).status).toBe(200);

    expect((await call(app, "POST", `/api/built-in-tables/${encodeURIComponent("builtin:nope:en")}/copy`, undefined, cookie)).status).toBe(404);
  });
});
