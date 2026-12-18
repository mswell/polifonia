import { randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { requestLog } from "./request-log.ts";
import { createApp, hasAdmin, MISSING_SECRET } from "./app.ts";
import { openDb, type Db } from "./db.ts";

const secret = process.env.POLIFONIA_SECRET;
if (!secret?.trim()) {
  console.error(MISSING_SECRET);
  process.exit(1);
}

const dataDir = process.env.POLIFONIA_DATA ?? "/data";
mkdirSync(dataDir, { recursive: true });
let db: Db;
try {
  db = openDb(join(dataDir, "polifonia.db"));
} catch (err) {
  console.error((err as Error).cause ? (err as Error).message : err); // with a cause: our restore instructions
  process.exit(1);
}

let installCode: string | null = null;
if (!hasAdmin(db)) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I
  const part = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
  installCode = `${part()}-${part()}`;
  console.log(`\n  Installation code: ${installCode}\n  Open the app and create the first admin with it.\n`);
}

const web = "dist/web";
const root = new Hono();
root.use(requestLog());
root.route("/", createApp({ secret, db, installCode, baseURL: process.env.POLIFONIA_URL }));
// Hashed file names: compress once, then the browser keeps them for good. index.html revalidates, so an upgrade shows up.
root.use("/assets/*", compress(), async (c, next) => {
  await next();
  if (c.res.ok) c.header("Cache-Control", "public, max-age=31536000, immutable");
});
root.use("*", async (c, next) => {
  await next();
  if (c.res.headers.get("content-type")?.startsWith("text/html")) c.header("Cache-Control", "no-cache");
});
root.use("/*", serveStatic({ root: web }));
root.get("/api/*", (c) => c.notFound());
root.get("/assets/*", (c) => c.notFound()); // a stale chunk name must not get index.html cached for a year
root.get("*", serveStatic({ path: join(web, "index.html") })); // SPA fallback

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: root.fetch, port, hostname: process.env.POLIFONIA_HOST }, () => console.log(`Polifonia listening on :${port} · App: /app/`));
