import Database from "better-sqlite3";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openDb } from "../src/server/db.ts";

/** A data folder whose database is one migration behind (like the previous release). */
function oneBehind({ undoSchema = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "polifonia-"));
  const file = join(dir, "polifonia.db");
  openDb(file).$client.close();
  const raw = new Database(file);
  raw.prepare("INSERT INTO setting (key, value) VALUES ('marker', 'kept')").run();
  raw.prepare("DELETE FROM __drizzle_migrations WHERE created_at = (SELECT max(created_at) FROM __drizzle_migrations)").run();
  // ponytail: undoes what the newest migration (0007_personal_connection) adds; update it with each new migration.
  if (undoSchema) raw.prepare("DROP TABLE personal_connection").run();
  raw.close();
  return { dir, file, backups: join(dir, "backups") };
}

const marker = (file: string) => {
  const raw = new Database(file, { readonly: true });
  const row = raw.prepare("SELECT value FROM setting WHERE key = 'marker'").get() as { value: string } | undefined;
  raw.close();
  return row?.value;
};

describe("migrations", () => {
  it("make no backup for a new install or when nothing is pending", () => {
    const dir = mkdtempSync(join(tmpdir(), "polifonia-"));
    openDb(join(dir, "polifonia.db"), "1.2.3").$client.close();
    openDb(join(dir, "polifonia.db"), "1.2.3").$client.close();
    expect(existsSync(join(dir, "backups"))).toBe(false);
  });

  it("copy the database to backups/pre-<version>.db before migrating", () => {
    const { file, backups } = oneBehind();
    openDb(file, "1.2.3").$client.close();
    expect(readdirSync(backups)).toEqual(["pre-1.2.3.db"]);
    expect(marker(join(backups, "pre-1.2.3.db"))).toBe("kept");
    expect(marker(file)).toBe("kept");
  });

  it("keep the 3 newest backups", () => {
    const { file, backups } = oneBehind();
    mkdirSync(backups);
    ["1.0.0", "1.1.0", "1.2.0"].forEach((v, i) => {
      const f = join(backups, `pre-${v}.db`);
      writeFileSync(f, "");
      utimesSync(f, 1_000 + i, 1_000 + i);
    });
    writeFileSync(join(backups, "notes.txt"), "not ours");
    openDb(file, "1.3.0").$client.close();
    expect(readdirSync(backups).sort()).toEqual(["notes.txt", "pre-1.1.0.db", "pre-1.2.0.db", "pre-1.3.0.db"]);
  });

  it("refuse to start when a migration fails, naming the file to restore", () => {
    const { file, backups } = oneBehind({ undoSchema: false }); // re-creating the table fails
    expect(() => openDb(file, "1.2.3")).toThrow(join(backups, "pre-1.2.3.db"));
    expect(marker(join(backups, "pre-1.2.3.db"))).toBe("kept");
  });
});
