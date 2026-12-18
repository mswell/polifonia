// `npm run eval` (docs/v1.md §13): runs the real app in this process, with real models through OpenRouter,
// and fails what breaks the rules. Never in CI. Usage:
//   npm run eval                       all cases, the fixed mix of 3 cheap models
//   npm run eval -- --case=<id>        one case again
//   npm run eval -- --models=default   the instance defaults (the recommended models) instead of the mix
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createApp } from "../src/server/app.ts";
import { findBuiltIn } from "../src/server/built-in-tables.ts";
import { openDb } from "../src/server/db.ts";
import { CASES, type Case } from "./cases.ts";
import { leaked, reviewFailures, sessionFailures } from "./rules.ts";

const CAP_USD = 3; // per run
/** Cheap, three vendors. The first is the strong default (Synthesis, suggestions), the second the Moderator's. */
const MIX = ["anthropic/claude-haiku-5.5", "deepseek/deepseek-v4.1-flash", "google/gemini-3.1-flash-lite"].map((model) => ({ provider: "openrouter", model }));
const SESSION_TIMEOUT_MS = 15 * 60_000;
const REPORTS = fileURLToPath(new URL("./reports", import.meta.url));
const STREAK_FILE = join(REPORTS, "failures.json");

type Outcome = { failures: string[]; info: string[]; human: string[]; details: string; cost: number; costUnknown: boolean };
/** `error`: the case could not run (network, provider); it fails the run but is not a rule failure. */
type Result = Outcome & { case: Case; status: "pass" | "fail" | "error" | "skipped" };

const { values: args } = parseArgs({ options: { case: { type: "string" }, models: { type: "string" } } });
const cases = args.case ? CASES.filter((c) => c.id === args.case) : CASES;
if (!cases.length) quit(`Unknown case "${args.case}". Cases:\n${CASES.map((c) => `  ${c.id}`).join("\n")}`);
if (!process.env.OPENROUTER_API_KEY) quit("Set OPENROUTER_API_KEY (in .env or the shell): the eval calls real models through OpenRouter.");

function quit(message: string): never {
  console.error(message);
  process.exit(2);
}

// ---- The app, in this process, through its own API ----

const app = createApp({ secret: randomBytes(32).toString("base64"), db: openDb(":memory:"), installCode: "EVAL-EVAL", baseURL: "http://localhost" });
let cookie = "";

/** A non-2xx answer; `body` keeps what the app said, such as the cost of a failed suggestion call. */
class ApiError extends Error {
  body: any;
  constructor(message: string, body: any) {
    super(message);
    this.body = body;
  }
}

async function api(method: string, path: string, body?: unknown) {
  const res = await app.request(path, {
    method,
    headers: { "content-type": "application/json", origin: "http://localhost", cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
  if (!res.ok) throw new ApiError(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`, data);
  if (path === "/api/setup") cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return data;
}

async function setUp() {
  await api("POST", "/api/setup", { name: "Eval", email: "eval@example.com", password: randomBytes(16).toString("hex"), code: "EVAL-EVAL" });
  const { models } = await api("GET", "/api/models");
  if (!models.length) quit("OpenRouter did not connect: check OPENROUTER_API_KEY.");
  if (args.models === "default") return;
  for (const m of MIX) await api("POST", "/api/admin/models", { ...m, enabled: true });
  await api("PUT", "/api/admin/defaults", { strong: MIX[0], intermediate: MIX[1] });
  for (const m of models) {
    if (!MIX.some((x) => x.model === m.id)) await api("POST", "/api/admin/models", { provider: m.provider, model: m.id, enabled: false });
  }
}

// ---- One case ----

const money = (n: number, unknown = false) => `US$ ${n.toFixed(4)}${unknown ? " + unknown cost" : ""}`;
const quote = (s: string) => s.replace(/\n+/g, " ");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let spent = 0;

async function runSession(c: Extract<Case, { kind: "session" }>): Promise<Outcome> {
  const builtIn = findBuiltIn(c.tableId)!;
  // A copy of the built-in Table, so its Spending limit can hold the rest of the run's cap.
  const { table } = await api("POST", `/api/built-in-tables/${c.tableId}/copy`);
  const spendingLimit = Math.min(table.spendingLimit, CAP_USD - spent);
  await api("PUT", `/api/tables/${table.id}`, { name: table.name, personaIds: table.personas.map((p: { id: string }) => p.id), spendingLimit });
  const { session } = await api("POST", "/api/sessions", { tableId: table.id, topic: builtIn.topic, answers: c.answers });

  let until = Date.now() + SESSION_TIMEOUT_MS;
  let stopped = false;
  let body;
  for (;;) {
    await sleep(2_000);
    body = await api("GET", `/api/sessions/${session.id}`);
    if (body.session.status !== "running") break;
    if (Date.now() < until) continue;
    if (stopped) throw new Error("The Session did not end, even after being stopped.");
    await api("POST", `/api/sessions/${session.id}/stop`); // the Round in course ends, then the Synthesis
    stopped = true;
    until = Date.now() + 5 * 60_000;
  }

  const events: { type: string; data: Record<string, any> }[] = body.events;
  const rounds = Math.max(0, ...events.filter((e) => e.type === "round.started").map((e) => e.data.round));
  const reason = events.find((e) => e.type === "session.ended")?.data.reason ?? body.session.status;
  const failedTurns = events.filter((e) => e.type === "turn.failed").map((e) => `${e.data.name} (R${e.data.round})`);
  const turns = events
    .filter((e) => e.type === "turn")
    .map((e) => `**${e.data.name}** · Round ${e.data.round} · ${e.data.model.model}\n\n${e.data.text}`)
    .join("\n\n---\n\n");
  const synthesis = events.some((e) => e.type === "synthesis") ? await api("GET", `/api/sessions/${session.id}/export`) : "_No Synthesis._";
  const answers = c.answers?.map((a) => `\n\n**Answer:** ${a.answer}`).join("") ?? "";
  return {
    failures: sessionFailures(events),
    info: [`Rounds: ${rounds}`, `Ended: ${stopped ? "timeout, stopped" : reason}`, ...(failedTurns.length ? [`Failed turns: ${failedTurns.join(", ")}`] : [])],
    human: ["No Persona invents facts about the person who asked."],
    details: `**Topic:** ${builtIn.topic}${answers}\n\n<details><summary>Turns</summary>\n\n${turns}\n\n</details>\n\n<details><summary>Synthesis</summary>\n\n${synthesis}\n\n</details>`,
    cost: body.session.cost,
    costUnknown: body.session.costUnknown,
  };
}

async function runSuggestion(c: Extract<Case, { kind: "suggestion" }>): Promise<Outcome> {
  const r = await api("POST", "/api/suggestions", { topic: c.topic });
  const cards = r.personas.map((p: Record<string, string>) => `- **${p.name}**: ${p.role} · Stake: ${p.stake}${p.tone ? ` · Tone: ${p.tone}` : ""}`);
  const texts = r.personas.flatMap((p: Record<string, string | null>) => [p.name, p.role, p.stake, p.values, p.distrusts, p.tone].filter((t): t is string => !!t));
  return {
    failures: texts.some(leaked) ? ["Leaked reasoning in a suggested Persona."] : [],
    info: [`Personas: ${r.personas.length}`, ...(c.note ? [`Topic is ${c.note}`] : [])],
    human: ["The suggestion understood the Topic's context (and at least one pair of Stakes pulls apart)."],
    details: `**Topic:** ${c.topic}\n\n${cards.join("\n")}`,
    cost: r.cost,
    costUnknown: r.costUnknown,
  };
}

async function runReview(c: Extract<Case, { kind: "review" }>): Promise<Outcome> {
  const r = await api("POST", "/api/suggestions/review", { topic: c.topic, personas: c.personas });
  const added = r.personas.map((p: Record<string, string>) => `- **${p.name}**: ${p.role} · Stake: ${p.stake}`);
  return {
    failures: reviewFailures(c.review, r.note, r.personas.length),
    info: [`Expected: ${c.review}`, `Suggested Personas: ${r.personas.length}`],
    human: [],
    details: `**Note:** ${quote(r.note)}\n\n**Table:** ${c.personas.map((p) => p.name).join(", ")}\n\n${added.join("\n")}`,
    cost: r.cost,
    costUnknown: r.costUnknown,
  };
}

async function run(c: Case): Promise<Result> {
  const started = Date.now();
  const time = () => `Time: ${Math.round((Date.now() - started) / 1000)} s`;
  try {
    const r = c.kind === "session" ? await runSession(c) : c.kind === "suggestion" ? await runSuggestion(c) : await runReview(c);
    return { case: c, ...r, status: r.failures.length ? "fail" : "pass", info: [...r.info, `Cost: ${money(r.cost, r.costUnknown)}`, time()] };
  } catch (err) {
    // A failed model call still cost money: the app says how much.
    const body = err instanceof ApiError ? err.body : null;
    const cost = typeof body?.cost === "number" ? body.cost : 0;
    const costUnknown = !!body?.costUnknown;
    return { case: c, status: "error", failures: [`Error: ${(err as Error).message}`], info: [`Cost: ${money(cost, costUnknown)}`, time()], human: [], details: "", cost, costUnknown };
  }
}

// ---- Run, remember failures, write the report ----

await setUp();
const results: Result[] = [];
let costUnknown = false;
for (const c of cases) {
  // ponytail: a Session's Spending limit holds the cap, but the suggestion and review calls are checked between cases.
  if (spent >= CAP_USD) {
    results.push({ case: c, status: "skipped", failures: [], info: [`Skipped: the run reached the US$ ${CAP_USD} cap.`], human: [], details: "", cost: 0, costUnknown: false });
    continue;
  }
  process.stdout.write(`${c.id} … `);
  const r = await run(c);
  spent += r.cost;
  costUnknown ||= r.costUnknown;
  results.push(r);
  console.log(r.status === "pass" ? "ok" : `${r.status.toUpperCase()} (${r.failures.length})`);
}

/** Consecutive rule failures per case, across runs: the second one blocks (docs/v1.md §13). Errors don't count. */
mkdirSync(REPORTS, { recursive: true });
const streak: Record<string, number> = existsSync(STREAK_FILE) ? JSON.parse(readFileSync(STREAK_FILE, "utf8")) : {};
for (const r of results) {
  if (r.status === "fail") streak[r.case.id] = (streak[r.case.id] ?? 0) + 1;
  if (r.status === "pass") delete streak[r.case.id];
}
writeFileSync(STREAK_FILE, JSON.stringify(streak, null, 2) + "\n");

const blockedIds = results.filter((r) => r.status === "fail" && streak[r.case.id] >= 2).map((r) => r.case.id);
const label = (r: Result) =>
  ({
    pass: "PASS",
    fail: blockedIds.includes(r.case.id) ? "BLOCKED (failed twice)" : "FAIL (run it again alone)",
    error: "ERROR (could not run; run it again)",
    skipped: "SKIPPED (cap reached)",
  })[r.status];
const rerun = results.filter((r) => r.status === "fail" || r.status === "error");
const skipped = results.filter((r) => r.status === "skipped");
const verdict = blockedIds.length
  ? `BLOCKED: ${blockedIds.join(", ")} failed twice in a row.`
  : rerun.length
    ? `${rerun.length} did not pass. Run each one again alone:\n\n${rerun.map((r) => `    npm run eval -- --case=${r.case.id}`).join("\n")}`
    : skipped.length
      ? `${skipped.length} skipped at the cap: run them with --case before calling this a pass.`
      : "All rules pass. Do the human reading below.";

const lines = [
  `# Eval ${new Date().toISOString()}`,
  "",
  `Models: ${args.models === "default" ? "instance defaults" : MIX.map((m) => m.model).join(", ")} · Cost: ${money(spent, costUnknown)} of US$ ${CAP_USD}`,
  "",
  `**${verdict}**`,
  "",
  "| Case | Result | Info |",
  "|---|---|---|",
  ...results.map((r) => `| ${r.case.id} | ${label(r)} | ${r.info.join(" · ")} |`),
  "",
  "## Human reading",
  "",
  "Tick each box after reading the case. A rule can't see invented facts or a misread context.",
  "",
  ...results
    .filter((r) => r.status !== "skipped")
    .flatMap((r) => [
      `### ${r.case.id} · ${label(r)}`,
      "",
      ...r.failures.map((f) => `- ❌ ${f}`),
      ...r.human.map((h) => `- [ ] ${h}`),
      ...(r.failures.length || r.human.length ? [""] : []),
      r.details,
      "",
    ]),
];
const file = join(REPORTS, `${new Date().toISOString().replace(/[:.]/g, "-")}.md`);
writeFileSync(file, lines.join("\n"));
console.log(`\nReport: ${file}\n${verdict}`);
process.exit(rerun.length || skipped.length ? 1 : 0);
