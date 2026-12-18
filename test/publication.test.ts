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

it("serves sharing metadata and a matching preview image before JavaScript runs", () => {
  const html = readFileSync("src/web/index.html", "utf8").split("</head>")[0];
  const tags = new Map([...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)"/g)]
    .map(([, name, value]) => [name, value]));
  const url = "https://polifonia.themoraes.com/";
  expect(tags.get("og:url")).toBe(url);
  expect(tags.get("og:title")).toContain("Polifonia");
  expect(tags.get("og:description")).toBe(tags.get("description"));
  expect(tags.get("twitter:card")).toBe("summary_large_image");
  expect(tags.get("twitter:image")).toBe(tags.get("og:image"));
  expect(tags.get("og:image:type")).toBe("image/png");
  const image = new URL(tags.get("og:image")!);
  expect(image.origin).toBe(new URL(url).origin);
  const png = readFileSync("src/web/public" + image.pathname);
  expect(png.toString("ascii", 1, 4)).toBe("PNG");
  expect(String(png.readUInt32BE(16))).toBe(tags.get("og:image:width"));
  expect(String(png.readUInt32BE(20))).toBe(tags.get("og:image:height"));
});
