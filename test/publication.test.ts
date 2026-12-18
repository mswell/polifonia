import { readFileSync } from "node:fs";
import { Hono } from "hono";
import { expect, it } from "vitest";
import { requestLog } from "../src/server/request-log.ts";

it("logs route templates without account links, query codes or arbitrary paths", async () => {
  const lines: string[] = [];
  const app = new Hono();
  app.use(requestLog(line => lines.push(line)));
  app.get("/api/links/:token", c => c.json({ ok: true }));
  app.get("/auth/callback", c => c.redirect("/"));
  await app.request("/api/links/example-invitation?value=example-secret");
  await app.request("/auth/callback?code=example-code");
  await app.request("/example-unmatched");
  const output = lines.join("\n");
  expect(output).toContain("/api/links/:token");
  expect(output).toContain("200");
  expect(output).not.toContain("example-");
});

it("keeps local credentials out of Git, Docker builds and site uploads", () => {
  for (const file of [".gitignore", ".dockerignore", ".vercelignore"]) {
    const rules = readFileSync(file, "utf8").split(/\r?\n/);
    expect(rules, file).toEqual(expect.arrayContaining(["porkbun.json", ".env*"]));
  }
});
