import { Hono } from "hono";
import { LlmError, type Llm, type ModelRef } from "./llm.ts";

const isRef = (v: unknown): v is ModelRef =>
  !!v && typeof (v as ModelRef).provider === "string" && typeof (v as ModelRef).model === "string";

function routes() {
  const app = new Hono();
  app.onError((err, c) => {
    if (err instanceof LlmError) return c.json({ error: err.code, message: err.message }, 400);
    throw err;
  });
  return app;
}

/** Admin screens for providers and models (docs/v1.md §4). Callers must already be admins. */
export function adminRoutes(llm: Llm) {
  const app = routes();
  const body = async (c: { req: { json(): Promise<any> } }) => c.req.json().catch(() => ({}));

  app.get("/providers", async (c) => c.json(await llm.providers()));

  app.post("/providers/compatible/probe", async (c) => c.json(await llm.probeCompatible(await body(c))));

  app.put("/providers/compatible", async (c) => {
    await llm.saveCompatible(await body(c));
    return c.json({ ok: true });
  });

  app.put("/providers/:id", async (c) => {
    await llm.saveProvider(c.req.param("id"), await body(c));
    return c.json({ ok: true });
  });

  app.get("/catalog/:provider", (c) => c.json({ models: llm.catalog(c.req.param("provider"), c.req.query("q") ?? "") }));

  app.post("/models", async (c) => {
    const b = await body(c);
    const on = b.enabled === true;
    if (!isRef(b)) throw new LlmError("invalid");
    await llm.setEnabled({ provider: b.provider, model: b.model }, on);
    return c.json({ ok: true });
  });

  app.put("/defaults", async (c) => {
    const b = await body(c);
    llm.setDefaults({ strong: isRef(b.strong) ? b.strong : undefined, intermediate: isRef(b.intermediate) ? b.intermediate : undefined });
    return c.json({ ok: true });
  });

  app.put("/spending-limit", async (c) => {
    llm.setDefaultSpendingLimit((await body(c)).spendingLimit);
    return c.json({ ok: true });
  });

  return app;
}

/** What any signed-in person may read. */
export function modelRoutes(llm: Llm) {
  const app = routes();
  app.get("/models", (c) => c.json(llm.enabledModels()));
  return app;
}
