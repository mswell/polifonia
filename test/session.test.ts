import {
  contentText,
  fauxAssistantMessage,
  fauxToolCall,
  getSystemMessageText,
  type FauxResponseFactory,
} from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";
import { addAccount, appWithFaux, call, json, type App } from "./helpers.ts";

type Summary = { positions: Record<string, string>; clashes: string[]; new_arguments: string[]; continue: boolean; provocation: string };
type Seen = { role: "persona" | "moderator" | "synthesis"; system: string; prompt: string; reasoning?: string; name?: string };

const summary = (s: Partial<Summary> = {}): Summary => ({
  positions: { CFO: "cut costs", CEO: "grow" },
  clashes: ["CFO x CEO: spend"],
  new_arguments: ["a new point"],
  continue: true,
  provocation: "What if the budget were half?",
  ...s,
});
const SYNTHESIS = { consensus: ["Wait a quarter"], disagreements: ["CFO vs CEO on spend"], recommendation: "Pilot first." };

/** Scripts the faux provider by role: Personas talk, the Moderator returns `summaries` in order, then the Synthesis. */
function script(faux: { setResponses(steps: FauxResponseFactory[]): void }, summaries: (Summary | string)[]) {
  const seen: Seen[] = [];
  let m = 0;
  const factory: FauxResponseFactory = (ctx, options) => {
    const system = ctx.messages.filter((x) => x.role === "system").map((x) => getSystemMessageText(x as never)).join("\n");
    const prompt = ctx.messages.filter((x) => x.role === "user").map((x) => contentText((x as { content: string }).content)).join("\n");
    const reasoning = options?.reasoning;
    if (system.startsWith("You are the Moderator")) {
      seen.push({ role: "moderator", system, prompt, reasoning });
      const next = summaries[Math.min(m++, summaries.length - 1)];
      return typeof next === "string"
        ? fauxAssistantMessage(next)
        : fauxAssistantMessage([fauxToolCall("record_summary", next)], { stopReason: "toolUse" });
    }
    if (system.startsWith("You write the Synthesis")) {
      seen.push({ role: "synthesis", system, prompt, reasoning });
      return fauxAssistantMessage([fauxToolCall("record_synthesis", SYNTHESIS)], { stopReason: "toolUse" });
    }
    const name = /Persona "([^"]+)"/.exec(system)?.[1];
    seen.push({ role: "persona", system, prompt, reasoning, name });
    return fauxAssistantMessage(`${name} says something about round ${seen.filter((s) => s.name === name).length}.`);
  };
  faux.setResponses(Array.from({ length: 200 }, () => factory));
  return seen;
}

async function leadership(app: App, cookie: string) {
  const ids: string[] = [];
  for (const [name, stake] of [["CFO", "Owns the cash"], ["CEO", "Wants growth"]]) {
    ids.push((await json(await call(app, "POST", "/api/personas", { name, role: name, stake }, cookie))).persona.id);
  }
  return (await json(await call(app, "POST", "/api/tables", { name: "Leadership", personaIds: ids }, cookie))).table;
}

async function finished(app: App, cookie: string, id: string) {
  for (let i = 0; i < 400; i++) {
    const body = await json(await call(app, "GET", `/api/sessions/${id}`, undefined, cookie));
    if (body.session?.status === "ended") return body;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error("session did not end");
}

const rounds = (events: { type: string; data: { round: number } }[]) =>
  events.filter((e) => e.type === "round.started").map((e) => e.data.round);
const ended = (events: { type: string; data: { reason: string } }[]) => events.find((e) => e.type === "session.ended")?.data.reason;

describe("a Session", () => {
  it("still runs Round 2 when everyone agrees at the Opening", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary({ continue: false, new_arguments: [], clashes: [] }), summary({ continue: false })]);

    const res = await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "Open a store in Chile?" }, cookie);
    expect(res.status).toBe(201);
    const { session } = await json(res);
    const { events } = await finished(app, cookie, session.id);

    expect(rounds(events)).toEqual([1, 2]);
    expect(ended(events)).toBe("moderator");
    expect(events.map((e: { type: string }) => e.type)).toEqual([
      "session.started",
      "round.started", "turn", "turn", "moderator.summary", "cost",
      "round.started", "turn", "turn", "moderator.summary", "cost",
      "synthesis", "cost",
      "session.ended",
    ]);
  });

  it("ends with no_new_arguments when Round 3 brings nothing new", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary(), summary({ new_arguments: [], continue: true })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2, 3]);
    expect(ended(events)).toBe("no_new_arguments");
  });

  it("stops at 4 Rounds with max_rounds", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary()]); // the Moderator always wants more
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2, 3, 4]);
    expect(ended(events)).toBe("max_rounds");
    expect(events.find((e: { type: string }) => e.type === "synthesis").data).toEqual(SYNTHESIS);
  });

  it("feeds each call only what the protocol allows, with the right reasoning level", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const seen = script(faux, [summary(), summary({ continue: false })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "Open a store in Chile?" }, cookie));
    await finished(app, cookie, session.id);

    const cfo = seen.filter((s) => s.name === "CFO");
    expect(cfo[0].prompt).toContain("Open a store in Chile?");
    expect(cfo[0].prompt).not.toContain("CEO says");
    // Critique round: summary, own last turn and provocation; never the other Personas' turns.
    expect(cfo[1].prompt).toContain("Positions:");
    expect(cfo[1].prompt).toContain("CFO says something about round 1.");
    expect(cfo[1].prompt).toContain("What if the budget were half?");
    expect(cfo[1].prompt).not.toContain("CEO says");
    expect(cfo[0].system).toContain("Never invent facts about the person who asked");
    expect(cfo[0].system).toContain("language the Topic is written in");

    const synthesis = seen.find((s) => s.role === "synthesis")!;
    for (const line of ["CFO says something about round 1.", "CEO says something about round 2."]) expect(synthesis.prompt).toContain(line);

    expect(new Set(seen.filter((s) => s.role === "persona").map((s) => s.reasoning))).toEqual(new Set(["low"]));
    expect(synthesis.reasoning).toBe("low");
    expect(seen.find((s) => s.role === "moderator")!.reasoning).toBeUndefined(); // off
  });

  it("accepts the Moderator's JSON as plain text, retries once, then ends the Rounds", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const seen = script(faux, [`Here you go: ${JSON.stringify(summary())}`, "not json", "still not json"]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2]);
    expect(seen.filter((s) => s.role === "moderator")).toHaveLength(3);
    expect(ended(events)).toBe("moderator");
    expect(events.some((e: { type: string }) => e.type === "synthesis")).toBe(true);
  });
});

describe("starting a Session", () => {
  it("freezes the Table: later edits don't change it", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const mid = { provider: "faux", model: "faux-mid" };
    await call(app, "PUT", `/api/personas/${table.personas[1].id}`, { name: "CEO", role: "CEO", stake: "s", model: mid }, cookie);
    script(faux, [summary(), summary({ continue: false })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    await call(app, "PUT", `/api/personas/${table.personas[0].id}`, { name: "Renamed", role: "x", stake: "y" }, cookie);
    const { events } = await finished(app, cookie, session.id);
    const started = events[0].data;
    expect(started.maxRounds).toBe(4);
    expect(started.personas.map((p: { name: string }) => p.name)).toEqual(["CFO", "CEO"]);
    expect(started.personas.map((p: { model: object }) => p.model)).toEqual([{ provider: "faux", model: "faux-strong" }, mid]);
    expect(events.filter((e: { type: string }) => e.type === "turn").map((e: { data: { name: string } }) => e.data.name)).not.toContain("Renamed");
  });

  it("refuses an incomplete Table", async () => {
    const { app, cookie } = await appWithFaux();
    const table = await leadership(app, cookie);
    await call(app, "DELETE", `/api/personas/${table.personas[0].id}`, undefined, cookie);
    const res = await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie);
    expect(await json(res)).toEqual({ error: "table_incomplete", field: "tableId" });
  });

  it("asks before using the default in place of an unavailable model", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const router = { provider: "faux", model: "faux-router" };
    await call(app, "POST", "/api/admin/models", { ...router, enabled: true }, cookie);
    const table = await leadership(app, cookie);
    await call(app, "PUT", `/api/personas/${table.personas[0].id}`, { name: "CFO", role: "CFO", stake: "s", model: router }, cookie);
    await call(app, "POST", "/api/admin/models", { ...router, enabled: false }, cookie);

    const res = await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie);
    expect(res.status).toBe(409);
    expect(await json(res)).toEqual({ error: "models_unavailable", personas: ["CFO"], moderator: false, synthesis: false });

    script(faux, [summary(), summary({ continue: false })]);
    const ok = await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T", useDefaultForUnavailable: true }, cookie);
    const { events } = await finished(app, cookie, (await json(ok)).session.id);
    expect(events[0].data.personas[0].model).toEqual({ provider: "faux", model: "faux-strong" });
  });

  it("keeps Sessions private, admins included", async () => {
    const { app, db, cookie, faux } = await appWithFaux();
    const member = await addAccount(app, db, "bea@example.com");
    const table = await leadership(app, member);
    script(faux, [summary(), summary({ continue: false })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, member));
    await finished(app, member, session.id);
    expect((await json(await call(app, "GET", "/api/sessions", undefined, cookie))).sessions).toEqual([]);
    expect((await call(app, "GET", `/api/sessions/${session.id}`, undefined, cookie)).status).toBe(404);
    expect((await call(app, "GET", `/api/sessions/${session.id}/events`, undefined, cookie)).status).toBe(404);
    // Nor can anyone start a Session on someone else's Table.
    expect((await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie))).error).toBe("unknown_table");
  });
});

describe("the events stream", () => {
  it("replays the stored events in order, then ends with the Session", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const res = await call(app, "GET", `/api/sessions/${session.id}/events`, undefined, cookie);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const text = await res.text(); // closes after session.ended
    const types = [...text.matchAll(/^event: (.+)$/gm)].map((m) => m[1]);
    const stored = (await json(await call(app, "GET", `/api/sessions/${session.id}`, undefined, cookie))).events.map((e: { type: string }) => e.type);
    expect(types).toEqual(stored);
    expect(types.at(-1)).toBe("session.ended");
    const ids = [...text.matchAll(/^id: (\d+)$/gm)].map((m) => Number(m[1]));
    expect(ids).toEqual(ids.map((_, i) => i + 1));
  });
});
