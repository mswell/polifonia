// `polifonia reset-password <email>` (docs/v1.md §3): for an admin who forgot their own password.
// Runs inside the container: docker compose exec polifonia polifonia reset-password <email>
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { createLink, LINK_DAYS, linkPath } from "./accounts.ts";
import { openDb, type Db } from "./db.ts";
import { user } from "./schema.ts";

const USAGE = "Usage: polifonia reset-password <email>";

export function resetPasswordCommand(db: Db, args: string[], baseUrl: string) {
  const [command, email] = args;
  if (command !== "reset-password" || !email) return { code: 1, text: USAGE };
  const row = db.select({ id: user.id }).from(user).where(eq(user.email, email.trim().toLowerCase())).get();
  if (!row) return { code: 1, text: `No account with the e-mail ${email}.` };
  const link = `${baseUrl.replace(/\/$/, "")}${linkPath(createLink(db, "reset", row.id))}`;
  return { code: 0, text: `Open this link within ${LINK_DAYS} days to set a new password. It works once:\n\n${link}\n` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let db: Db;
  try {
    db = openDb(join(process.env.POLIFONIA_DATA ?? "/data", "polifonia.db")); // same as the app: backs up and migrates if needed
  } catch (err) {
    console.error((err as Error).cause ? (err as Error).message : err);
    process.exit(1);
  }
  const out = resetPasswordCommand(db, process.argv.slice(2), process.env.POLIFONIA_URL ?? `http://localhost:${process.env.PORT ?? 3000}`);
  (out.code ? console.error : console.log)(out.text);
  process.exit(out.code);
}
