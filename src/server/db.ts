import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as schema from "./schema.ts";

const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));
const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const APP_VERSION: string = readJson(fileURLToPath(new URL("../../package.json", import.meta.url))).version;
const KEEP_BACKUPS = 3;

/** True when an existing database has migrations still to run (same test drizzle uses: newest applied vs newest in the journal). */
function pending(sqlite: Database.Database) {
  const tracked = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name = '__drizzle_migrations'").get();
  if (!tracked) return false; // new install: nothing to lose
  const last = sqlite.prepare("SELECT max(created_at) AS at FROM __drizzle_migrations").get() as { at: number | null };
  const entries: { when: number }[] = readJson(join(migrationsFolder, "meta/_journal.json")).entries;
  return entries.some((e) => e.when > (last.at ?? 0));
}

/** `VACUUM INTO backups/pre-<version>.db`, then keeps only the newest few (docs/v1.md §12). */
function backUp(sqlite: Database.Database, path: string, version: string) {
  const dir = join(dirname(path), "backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `pre-${version}.db`);
  const partial = `${file}.partial`; // VACUUM INTO refuses to overwrite; an old copy stays until the new one is whole
  rmSync(partial, { force: true });
  sqlite.prepare("VACUUM INTO ?").run(partial);
  renameSync(partial, file);
  const old = readdirSync(dir)
    .filter((f) => /^pre-.+\.db$/.test(f))
    .map((f) => join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    .slice(KEEP_BACKUPS);
  for (const f of old) rmSync(f);
  return file;
}

/** Opens the SQLite file (or ":memory:") and applies pending migrations, backing up first. */
export function openDb(path: string, version = APP_VERSION) {
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  let backup: string | null = null;
  try {
    if (path !== ":memory:" && pending(sqlite)) backup = backUp(sqlite, path, version);
    migrate(db, { migrationsFolder });
  } catch (err) {
    sqlite.close();
    if (!backup) throw err;
    throw new Error(
      `The database update to ${version} failed, so Polifonia did not start.\n` +
        `Your data from before the update is in ${backup}.\n` +
        `To go back: stop the container, copy that file over ${path}, and run the previous version.\n` +
        (path.startsWith("/data/") ? `With the standard compose.yaml, /data is the ./data folder next to it.\n` : "") +
        `\nCause: ${(err as Error).message}`,
      { cause: err },
    );
  }
  return db;
}

export type Db = ReturnType<typeof openDb>;
