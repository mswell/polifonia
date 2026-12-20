import {
  type AssistantMessage,
  contentText,
  fauxAssistantMessage,
  fauxText,
  fauxThinking,
  fauxToolCall,
  getSystemMessageText,
  type FauxResponseFactory,
} from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";
import { runFixed } from "../eval/fixed.ts";
import { CASES } from "../eval/cases.ts";
import { findBuiltIn } from "../src/server/built-in-tables.ts";
import { sessionEvent, suggestion } from "../src/server/schema.ts";
import { addAccount, appWithFaux, call, json, makeApp, makeFaux, signUpAdmin, type App } from "./helpers.ts";

type Summary = { positions: Record<string, string>; clashes: string[]; new_arguments: string[]; continue: boolean; provocation: string };
type Seen = { role: "persona" | "moderator" | "synthesis" | "suggestion" | "review" | "describe" | "questions"; system: string; prompt: string; reasoning?: string; name?: string };

const summary = (s: Partial<Summary> = {}): Summary => ({
  positions: { CFO: "cut costs", CEO: "grow" },
  clashes: ["CFO x CEO: spend"],
  new_arguments: ["a new point"],
  continue: true,
  provocation: "What if the budget were half?",
  ...s,
});
const src = (persona: string, round: number) => ({ persona, round });
const pilot = { alternative: "Pilot", when: "now" };
const openingSupport = ["full", "full", "unrelated", "unrelated"];
const WRITER_REPLY = {
  consensus: [{ text: "Wait a quarter", stances: openingSupport, sources: [src("CFO", 1), src("CEO", 1)] }],
  disagreements: [
    {
      topic: "Spend",
      sides: [
        { position: "Cut", argument: "Cash is short", sources: [src("CFO", 2)] },
        { position: "Grow", argument: "The market will not wait", sources: [src("CEO", 2)] },
      ],
    },
  ],
  risks: [{ text: "Running out of cash", sources: [src("CFO", 1)] }],
  open_questions: [{ text: "How big is the market?", sources: [] }],
  unverified: [{ text: "Sales grow 40% a year", sources: [src("CEO", 1)] }],
  recommendation: { actions: [{ ...pilot, text: "Pilot first.", sources: [src("CFO", 1)] }], conditions: [{ ...pilot, text: "Unless cash doubles.", sources: [src("CEO", 1)] }] },
};

const SYNTHESIS = {
  ...WRITER_REPLY,
  consensus: WRITER_REPLY.consensus.map(({ text, sources }) => ({ text, sources })),
  recommendation: {
    actions: [{ text: "Pilot (now): Pilot first.", sources: [src("CFO", 1)] }],
    conditions: [{ text: "Pilot (now): Unless cash doubles.", sources: [src("CEO", 1)] }],
  },
};

const SUGGESTED = [
  { name: "CFO", role: "Owns the cash", stake: "Loses if the runway shortens" },
  { name: "CEO", role: "Runs the company", stake: "Wins with growth", tone: "bold" },
  { name: "Customer", role: "Buys the product", stake: "Pays more if prices rise" },
  { name: "Engineer", role: "Builds it", stake: "Works weekends if scope grows" },
];

const REVIEWED = {
  note: "Biased: 2 of 2 think about money",
  personas: [
    { name: "Customer", role: "Buys the product", stake: "Pays more if prices rise" },
    { name: "Engineer", role: "Builds it", stake: "Works weekends if scope grows" },
  ],
};

/** Scripts the faux provider by role: Personas talk, the Moderator returns `summaries` in order, then the Synthesis. */
function script(
  faux: { setResponses(steps: FauxResponseFactory[]): void },
  summaries: (Summary | string)[],
  opts: {
    turnChars?: number;
    gate?: Promise<void>;
    /** What the Synthesis model records; WRITER_REPLY by default. */
    synthesis?: unknown;
    /** What each suggestion call records, by call number from 1; SUGGESTED by default. */
    suggested?: (n: number) => unknown;
    /** What each Table review records, by call number from 1; REVIEWED by default. */
    reviewed?: (n: number) => unknown;
    /** What each "describe a Persona" call records, by call number from 1. */
    described?: (n: number) => unknown;
    /** What the questions call records; none by default. */
    asked?: unknown;
    /** Overrides a reply: `n` counts the calls so far for that role (or that Persona), from 1. */
    reply?: (who: string, n: number) => AssistantMessage | undefined;
  } = {},
) {
  const seen: Seen[] = [];
  let m = 0;
  const count = (who: string) => seen.filter((s) => (s.name ?? s.role) === who).length;
  // `scripted` records the call in `seen` first, so the override can see who was called.
  const factory: FauxResponseFactory = (...args) => {
    const reply = scripted(...args);
    const last = seen.at(-1)!;
    return opts.reply?.(last.name ?? last.role, count(last.name ?? last.role)) ?? reply;
  };
  const scripted: FauxResponseFactory = (ctx, options) => {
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
    if (system.startsWith("You set up a Table")) {
      seen.push({ role: "suggestion", system, prompt, reasoning });
      const n = seen.filter((x) => x.role === "suggestion").length;
      return fauxAssistantMessage([fauxToolCall("record_personas", (opts.suggested?.(n) ?? { personas: SUGGESTED }) as never)], { stopReason: "toolUse" });
    }
    if (system.startsWith("You review a Table")) {
      seen.push({ role: "review", system, prompt, reasoning });
      const n = seen.filter((x) => x.role === "review").length;
      return fauxAssistantMessage([fauxToolCall("record_review", (opts.reviewed?.(n) ?? REVIEWED) as never)], { stopReason: "toolUse" });
    }
    if (system.startsWith("You write a Persona")) {
      seen.push({ role: "describe", system, prompt, reasoning });
      const n = seen.filter((x) => x.role === "describe").length;
      return fauxAssistantMessage([fauxToolCall("record_persona", (opts.described?.(n) ?? SUGGESTED[0]) as never)], { stopReason: "toolUse" });
    }
    if (system.startsWith("Before a Table")) {
      seen.push({ role: "questions", system, prompt, reasoning });
      return fauxAssistantMessage([fauxToolCall("record_questions", (opts.asked ?? { questions: [] }) as never)], { stopReason: "toolUse" });
    }
    if (system.startsWith("You write the Synthesis")) {
      seen.push({ role: "synthesis", system, prompt, reasoning });
      return fauxAssistantMessage([fauxToolCall("record_synthesis", (opts.synthesis ?? WRITER_REPLY) as never)], { stopReason: "toolUse" });
    }
    const name = /Persona "([^"]+)"/.exec(system)?.[1];
    seen.push({ role: "persona", system, prompt, reasoning, name });
    const text = `${name} says something about round ${seen.filter((s) => s.name === name).length}.`;
    return (async () => {
      await opts.gate;
      // The faux provider counts 4 characters per token: padding makes a turn cost what the test needs.
      return fauxAssistantMessage(text.padEnd(opts.turnChars ?? 0, "."));
    })();
  };
  faux.setResponses(Array.from({ length: 200 }, () => factory));
  return seen;
}

async function leadership(app: App, cookie: string, extra: Record<string, unknown> = {}) {
  const ids: string[] = [];
  for (const [name, stake] of [["CFO", "Owns the cash"], ["CEO", "Wants growth"]]) {
    ids.push((await json(await call(app, "POST", "/api/personas", { name, role: name, stake }, cookie))).persona.id);
  }
  return (await json(await call(app, "POST", "/api/tables", { name: "Leadership", personaIds: ids, ...extra }, cookie))).table;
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
  it("keeps the chosen room in history and replay, rejecting invalid rooms before starting", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const start = (room: string) => call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T", room }, cookie);
    expect((await start("unknown")).status).toBe(400);
    script(faux, [summary(), summary({ continue: false })]);
    const { session } = await json(await start("farol"));
    const { events } = await finished(app, cookie, session.id);
    expect(events[0].data.room).toBe("farol");
    const { sessions } = await json(await call(app, "GET", "/api/sessions", undefined, cookie));
    expect(sessions.map((s: { room: string }) => s.room)).toEqual(["farol"]);
  });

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
      "round.started", "turn", "cost", "turn", "cost", "moderator.summary", "cost",
      "round.started", "turn", "cost", "turn", "cost", "moderator.summary", "cost",
      "synthesis.started", "synthesis", "cost",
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
    script(faux, [summary()], {
      synthesis: { ...WRITER_REPLY, consensus: [{ ...WRITER_REPLY.consensus[0], stances: [...openingSupport, ...Array(4).fill("unrelated")] }] },
    }); // the Moderator always wants more
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2, 3, 4]);
    expect(ended(events)).toBe("max_rounds");
    expect(events.find((e: { type: string }) => e.type === "synthesis").data).toMatchObject(SYNTHESIS);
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

type Ev = { type: string; data: any };
const costs = (events: Ev[]) => events.filter((e) => e.type === "cost").map((e) => e.data);

describe("the Synthesis", () => {
  const many = (n: number, sources = [src("CFO", 1)]) => Array.from({ length: n }, (_, i) => ({ text: `item ${i + 1}`, sources }));

  it.each([
    ["I withdraw support for the pilot.", "oppose", false],
    ["I support a pilot but not that scale.", "partial", false],
    ["I still support the pilot in five stores.", "full", true],
    ["We should also review payroll.", "unrelated", true],
  ])("checks all cited details against later turns: %s", async (current, stance, kept) => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const text = "Pilot in five stores.";
    const sources = [src("CFO", 1), src("CEO", 1), ...(stance === "full" ? [src("CEO", 2)] : [])];
    script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) => {
        if (who === "CEO" || who === "CFO") return fauxAssistantMessage(n === 1 ? text : who === "CEO" ? current : "Review payroll.");
      },
      synthesis: { ...WRITER_REPLY, consensus: [
        { text, sources, stances: ["full", "full", "unrelated", stance] },
        { text, sources, stances: ["full", "full"] },
        { text, sources, stances: ["full", "unrelated", "unrelated", "unrelated"] },
      ] },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "Run a pilot?" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.find((e: Ev) => e.type === "synthesis").data.consensus).toEqual(kept ? [{ text, sources }] : []);
  });

  it("drops consensus without a recorded turn from each Persona and keeps documented agreement", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const agreement = { text: "Check costs.", sources: [src("CFO", 1), src("CEO", 2)] };
    script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) => {
        if (who === "CFO") return fauxAssistantMessage(n === 1 ? "Check costs. Run a pilot." : "Run a pilot.");
        if (who === "CEO") return fauxAssistantMessage(n === 1 ? "Skip the cost review." : "I now agree to check costs.");
      },
      synthesis: {
        ...WRITER_REPLY,
        consensus: [
          { text: "Run a pilot.", stances: ["full", "full", "full", "unrelated"], sources: [src("CFO", 1), src("CFO", 2), src("CEO", 3)] },
          { ...agreement, stances: ["full", "oppose", "unrelated", "full"] },
        ],
      },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.find((e: Ev) => e.type === "synthesis").data.consensus).toEqual([agreement]);
  });

  it("gives the writer both reserve alternatives and the latest pilot objection without inviting a compromise", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const turns = {
      CFO: ["I support a pilot.", "I withdraw support. Keep six months of reserves intact."],
      CEO: ["I support a pilot.", "Spend the reserve on the pilot."],
    };
    const sides = [
      { position: "Reject the pilot.", argument: "Keep six months intact.", sources: [src("CFO", 2)] },
      { position: "Run the pilot.", argument: "Use the reserve.", sources: [src("CEO", 2)] },
    ];
    const alternatives = {
      consensus: [],
      disagreements: [{ topic: "Pilot", sides }],
    };
    const seen = script(faux, [summary(), summary({ continue: false })], {
      synthesis: {
        ...WRITER_REPLY, ...alternatives,
        recommendation: {
          actions: sides.map(side => ({ alternative: side.position, when: "now", text: side.position, sources: side.sources })),
          conditions: sides.map(side => ({ alternative: side.position, when: "now", text: side.argument, sources: side.sources })),
        },
      },
      reply: (who, n) => {
        if (who === "CFO" || who === "CEO") return fauxAssistantMessage(turns[who][n - 1]);
      },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.find((e: Ev) => e.type === "synthesis").data).toMatchObject({
      ...alternatives,
      recommendation: {
        actions: sides.map(side => ({ text: `${side.position} (now): ${side.position}`, sources: side.sources })),
        conditions: sides.map(side => ({ text: `${side.position} (now): ${side.argument}`, sources: side.sources })),
      },
    });
    const writer = seen.find(s => s.role === "synthesis")!;
    for (const [name, lines] of Object.entries(turns)) {
      lines.forEach((text, i) => expect(writer.prompt).toContain(`[Round ${i + 1}] **${name}**: ${text}`));
    }
    expect(writer.system).toMatch(/every Persona.*same conditions/i);
    expect(writer.system).toMatch(/silence.*majority.*conditional/i);
    expect(writer.system).toMatch(/changes of position.*objection.*pilot/i);
    expect(writer.system).toMatch(/incompatible.*separate.*compromise/i);
    expect(writer.system).toMatch(/six months.*intact.*spend/i);
  });

  it("cuts the items beyond each section's maximum", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const side = { position: "p", argument: "a", sources: [] };
    script(faux, [summary(), summary({ continue: false })], {
      synthesis: {
        consensus: many(7, [src("CFO", 1), src("CEO", 1)]).map(item => ({ ...item, stances: openingSupport })),
        disagreements: Array.from({ length: 6 }, (_, i) => ({ topic: `d${i + 1}`, sides: [side, side, side, side, side] })),
        risks: many(8),
        open_questions: many(6),
        unverified: many(5),
        recommendation: { actions: many(9).map(item => ({ ...pilot, ...item })), conditions: many(4).map(item => ({ ...pilot, ...item })) },
      },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    const s = events.find((e: Ev) => e.type === "synthesis").data;
    expect(s.consensus.map((x: { text: string }) => x.text)).toEqual(["item 1", "item 2", "item 3", "item 4", "item 5"]);
    expect(s.disagreements).toHaveLength(4);
    expect(s.disagreements[0].sides).toHaveLength(3);
    expect(s.risks).toHaveLength(5);
    expect(s.open_questions).toHaveLength(4);
    expect(s.unverified).toHaveLength(3);
    expect(s.recommendation.actions).toHaveLength(5);
    expect(s.recommendation.conditions).toHaveLength(2);
  });

  it.each([
    ["an unsourced action", { ...pilot, text: "Pilot first." }],
    ["a missing alternative", { when: "now", text: "Pilot first.", sources: [src("CFO", 1)] }],
    ["blank timing", { ...pilot, when: " ", text: "Pilot first.", sources: [src("CFO", 1)] }],
  ] as const)("retries the entire Synthesis for %s and saves the corrected recommendation", async (_, action) => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const invalid = { ...WRITER_REPLY, recommendation: { ...WRITER_REPLY.recommendation, actions: [action] } };
    const seen = script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) => who === "synthesis" && n === 1 ? fauxAssistantMessage(JSON.stringify(invalid)) : undefined,
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events, session: stored } = await finished(app, cookie, session.id);
    expect(seen.filter(s => s.role === "synthesis")).toHaveLength(2);
    expect(events.filter((e: Ev) => e.type === "synthesis")).toMatchObject([{ data: { ...SYNTHESIS, header: { cost: stored.cost } } }]);
    expect(costs(events).at(-1).total).toBe(stored.cost);
  });

  it("charges both rejected conditions, keeps the turns and allows recovery", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const invalid = structuredClone(WRITER_REPLY);
    invalid.recommendation.conditions[0].sources[0].round = 9;
    const seen = script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) => who === "synthesis" ? fauxAssistantMessage(JSON.stringify(n <= 2 ? invalid : WRITER_REPLY)) : undefined,
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events, session: stored } = await finished(app, cookie, session.id);
    expect(seen.filter(s => s.role === "synthesis")).toHaveLength(2);
    expect(events.some((e: Ev) => e.type === "synthesis")).toBe(false);
    expect(events.filter((e: Ev) => e.type === "turn")).toHaveLength(4);
    expect(costs(events).at(-1).total).toBe(stored.cost);
    const again = await call(app, "POST", `/api/sessions/${session.id}/synthesis`, undefined, cookie);
    expect(again.status).toBe(200);
    const after = await finished(app, cookie, session.id);
    expect(after.events.find((e: Ev) => e.type === "synthesis").data).toMatchObject(SYNTHESIS);
    const charge = after.session.cost - stored.cost;
    expect(charge).toBeGreaterThan(0);
    expect(stored.cost - costs(events).at(-2).total).toBeCloseTo(2 * charge, 10);
  });

  it("keeps only sources that point to a recorded turn", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })], {
      synthesis: {
        ...WRITER_REPLY,
        recommendation: {
          actions: [{ ...pilot, text: "Pilot first.", sources: [null, {}, src("Bob", 1), src(" cFo ", 1), src("CFO", 1)] }],
          conditions: [{ ...pilot, text: "Unless cash doubles.", sources: [src("CEO", 3), src("CEO", 1)] }],
        },
        // Round 3 never ran, nobody is called Bob; "cfo" is the CFO, written loosely, then again.
        consensus: [{ text: "x", stances: ["full", "full", "full", "unrelated"], sources: [src("CFO", 1), src("CEO", 3), src("Bob", 1), src("cfo", 2), src("CFO", 2), src("CEO", 1)] }],
      },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.find((e: Ev) => e.type === "synthesis")?.data.recommendation).toEqual(SYNTHESIS.recommendation);
    expect(events.find((e: Ev) => e.type === "synthesis").data.consensus[0].sources).toEqual([src("CFO", 1), src("CFO", 2), src("CEO", 1)]);
  });

  it("comes with a header built by the app: Topic, date, Personas, Rounds, end reason and total cost", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary(), summary({ new_arguments: [] })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "Open a store in Chile?" }, cookie));
    const { events, session: done } = await finished(app, cookie, session.id);
    const { header } = events.find((e: Ev) => e.type === "synthesis").data;
    expect(header).toEqual({
      topic: "Open a store in Chile?",
      date: session.createdAt,
      personas: [
        { name: "CFO", role: "CFO", model: { provider: "faux", model: "faux-strong" } },
        { name: "CEO", role: "CEO", model: { provider: "faux", model: "faux-strong" } },
      ],
      rounds: 3,
      reason: "no_new_arguments",
      cost: done.cost,
      costUnknown: false,
    });
    expect(header.cost).toBeGreaterThan(0);
  });
});

describe("the export", () => {
  async function synthesized(faux: Parameters<typeof script>[0], app: App, cookie: string) {
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "Open a store in Chile?" }, cookie));
    await finished(app, cookie, session.id);
    return session.id as string;
  }

  it("is the header and the Synthesis in Markdown, in the interface language, without the transcript by default", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const id = await synthesized(faux, app, cookie);
    const res = await call(app, "GET", `/api/sessions/${id}/export?lang=pt-BR`, undefined, cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/markdown");
    expect(res.headers.get("content-disposition")).toContain('attachment; filename="open-a-store-in-chile.md"');
    const md = await res.text();
    expect(md).toMatch(/^# Open a store in Chile\?\n/);
    expect(md).toContain("Rodadas: 2 · o Moderador encerrou as Rodadas");
    expect(md).toContain("- **CFO**: CFO · faux-strong");
    expect(md).toContain("## O que fazer agora\n\n1. Pilot (now): Pilot first. (CFO · Rodada 1)");
    expect(md).toContain("### O que mudaria a decisão\n\n- Pilot (now): Unless cash doubles. (CEO · Rodada 1)\n");
    expect(md).toContain("## Onde concordam\n\n- Wait a quarter (CFO · Rodada 1; CEO · Rodada 1)");
    expect(md).toContain("### Spend\n\n- **Cut**: Cash is short (CFO · Rodada 2)\n- **Grow**: The market will not wait (CEO · Rodada 2)");
    for (const h of ["## Riscos", "## Perguntas em aberto", "## Não verificado"]) expect(md).toContain(h);
    expect(md).not.toContain("CFO says something");
    expect(md).not.toContain("](#");
  });

  it("keeps model text as text: no raw HTML, one line per list item", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })], {
      synthesis: { ...WRITER_REPLY, risks: [{ text: "Cash <img src=x onerror=alert(1)>\nruns out", sources: [] }] },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    await finished(app, cookie, session.id);
    const md = await (await call(app, "GET", `/api/sessions/${session.id}/export`, undefined, cookie)).text();
    expect(md).toContain("- Cash &lt;img src=x onerror=alert(1)> runs out\n");
  });

  it("adds the turns by Round and the Moderator's summaries when asked; sources become internal anchors", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const id = await synthesized(faux, app, cookie);
    const md = await (await call(app, "GET", `/api/sessions/${id}/export?lang=en&transcript=1`, undefined, cookie)).text();
    expect(md).toContain("1. Pilot (now): Pilot first. ([CFO · Round 1](#turn-1-0))");
    expect(md).toContain("- Pilot (now): Unless cash doubles. ([CEO · Round 1](#turn-1-1))");
    // Turns go in the order they arrived, which varies.
    expect(md).toContain("## Transcript\n\n### Round 1 · Opening\n\n<a id=");
    expect(md).toContain('<a id="turn-1-0"></a>**CFO** · faux-strong\n\nCFO says something about round 1.');
    expect(md).toContain('<a id="turn-2-1"></a>**CEO** · faux-strong\n\nCEO says something about round 2.');
    expect(md).toContain("**Moderator**\n\n- CFO: cut costs\n- CEO: grow\n\nClashes:\n\n- CFO x CEO: spend\n\n> What if the budget were half?");
  });

  it("needs a Synthesis, and stays private", async () => {
    const { app, db, cookie, faux } = await appWithFaux();
    const id = await synthesized(faux, app, cookie);
    const other = await addAccount(app, db, "bob@example.com");
    expect((await call(app, "GET", `/api/sessions/${id}/export`, undefined, other)).status).toBe(404);
    expect((await call(app, "GET", `/api/sessions/${id}/export`, undefined)).status).toBe(401);

    const table = await leadership(app, cookie);
    script(faux, [summary()], { reply: (who) => (who === "synthesis" ? failed() : undefined) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    await finished(app, cookie, session.id);
    expect((await call(app, "GET", `/api/sessions/${session.id}/export`, undefined, cookie)).status).toBe(409);
  });

  it("can be deleted once ended: the Session and its events go, only for its owner and its events, only for its owner", async () => {
    const { app, db, cookie, faux } = await appWithFaux();
    const id = await synthesized(faux, app, cookie);
    const other = await addAccount(app, db, "bob@example.com");
    expect((await call(app, "DELETE", `/api/sessions/${id}`, undefined, other)).status).toBe(404);

    expect((await call(app, "DELETE", `/api/sessions/${id}`, undefined, cookie)).status).toBe(200);
    expect((await call(app, "GET", `/api/sessions/${id}`, undefined, cookie)).status).toBe(404);
    expect((await json(await call(app, "GET", "/api/sessions", undefined, cookie))).sessions).toEqual([]);
    expect(db.select().from(sessionEvent).all()).toEqual([]);
  });

  it("cannot be deleted while running", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    let open!: () => void;
    script(faux, [summary()], { gate: new Promise<void>((r) => (open = r)) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    expect((await call(app, "DELETE", `/api/sessions/${session.id}`, undefined, cookie)).status).toBe(409);
    open();
    await finished(app, cookie, session.id);
  });
});

// Personas on faux-strong ($3 in / $15 out per million). A 4000-character turn is 1000 output tokens: $0.015.
// The Synthesis estimate (faux-strong, 6000-token output cap) alone is $0.09.
describe("the Spending limit", () => {
  it("wins over the mandatory Round 2", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie, { spendingLimit: 0.1 });
    script(faux, [summary()], { turnChars: 4000 });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    // After the Opening: ~$0.03 spent + ~$0.03 for the next Round + ~$0.1 for the Synthesis > $0.10.
    expect(rounds(events)).toEqual([1]);
    expect(ended(events)).toBe("spending_limit");
    expect(events.some((e: Ev) => e.type === "synthesis")).toBe(true);
    expect(costs(events).at(-1).total).toBeLessThanOrEqual(0.1);
  });

  it("ends the Rounds in the middle when the next one would not fit", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie, { spendingLimit: 0.18 });
    script(faux, [summary()], { turnChars: 4000 }); // the Moderator always wants more
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    // Before Round 2: ~$0.03 + $0.03 + ~$0.096 fits. Before Round 3: ~$0.06 + $0.03 + ~$0.102 does not.
    expect(rounds(events)).toEqual([1, 2]);
    expect(ended(events)).toBe("spending_limit");
    expect(costs(events).at(-1).total).toBeLessThanOrEqual(0.18);
  });

  it("counts only priced models: with none, only the Round maximum stops", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const router = { provider: "faux", model: "faux-router" }; // price 0 and not :free: unknown cost
    await call(app, "POST", "/api/admin/models", { ...router, enabled: true }, cookie);
    const table = await leadership(app, cookie, { spendingLimit: 0.01, moderatorModel: router, synthesisModel: router });
    for (const p of table.personas) await call(app, "PUT", `/api/personas/${p.id}`, { name: p.name, role: p.role, stake: p.stake, model: router }, cookie);
    const seen = script(faux, [summary()], {
      turnChars: 4000,
      reply: (who, n) => who === "CFO" && n === 1 ? fauxAssistantMessage(" ") : undefined,
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events, session: stored } = await finished(app, cookie, session.id);
    expect(seen.filter(s => s.name === "CFO")).toHaveLength(5);
    expect(stored).toMatchObject({ cost: 0, costUnknown: true });
    expect(rounds(events)).toEqual([1, 2, 3, 4]);
    expect(ended(events)).toBe("max_rounds");
    expect(costs(events).at(-1)).toMatchObject({ total: 0, costUnknown: true });
  });
});

describe("the live cost", () => {
  it("counts an empty reply and its successful retry once each", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const opening = async (retry: boolean) => {
      // Equal-length replies have the same price with the faux provider.
      const seen = script(faux, [summary(), summary({ continue: false })], {
        reply: (who, n) => who === "CFO" ? fauxAssistantMessage(retry && n === 1 ? "    " : "Wait") : undefined,
      });
      const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
      const result = await finished(app, cookie, session.id);
      expect(seen.filter(s => s.name === "CFO")).toHaveLength(retry ? 3 : 2);
      expect(costs(result.events).at(-1).total).toBe(result.session.cost);
      return result;
    };
    const control = await opening(false);
    const retried = await opening(true);
    const first = control.events.find((e: Ev) => e.type === "turn" && e.data.name === "CFO");
    expect(first.data.cost).toBeGreaterThan(0);
    expect(retried.session.cost).toBeCloseTo(control.session.cost + first.data.cost, 10);
  });

  it("updates after every call, estimates the next Round plus the Synthesis, and is recorded on the Session", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })], { turnChars: 4000 });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const body = await finished(app, cookie, session.id);
    const seen = costs(body.events);
    // Totals only grow: two turns of ~$0.015 each, then the Moderator.
    expect(seen[0].total).toBeGreaterThan(0.015);
    expect(seen[1].total).toBeGreaterThan(0.03);
    expect(seen.map((c) => c.total)).toEqual([...seen.map((c) => c.total)].sort((a, b) => a - b));
    // After the Opening: next Round ~$0.03 + Synthesis ~$0.096.
    expect(seen[2].estimate).toBeGreaterThan(0.12);
    expect(seen[2].estimate).toBeLessThan(0.14);
    expect(body.session).toMatchObject({ cost: seen.at(-1).total, costUnknown: false });
    const listed = (await json(await call(app, "GET", "/api/sessions", undefined, cookie))).sessions[0];
    expect(listed.cost).toBe(seen.at(-1).total);
  });
});

describe("End and synthesize", () => {
  it("lets the Round in progress finish, then the Synthesis comes out", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    let open!: () => void;
    script(faux, [summary()], { gate: new Promise<void>((r) => (open = r)) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const stop = await call(app, "POST", `/api/sessions/${session.id}/stop`, undefined, cookie);
    expect(stop.status).toBe(202);
    open();
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1]);
    expect(events.filter((e: Ev) => e.type === "turn")).toHaveLength(2); // the Round in progress finished
    expect(events.some((e: Ev) => e.type === "synthesis")).toBe(true);
    expect(ended(events)).toBe("stopped_by_user");
    // Only while it runs.
    expect((await call(app, "POST", `/api/sessions/${session.id}/stop`, undefined, cookie)).status).toBe(409);
  });
});

const failed = (message = "boom") => fauxAssistantMessage([], { stopReason: "error", errorMessage: message });

describe("failures", () => {
  it("retries a failing Persona twice, then the Round goes on without her", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const seen = script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) => (who === "CFO" && n <= 3 ? failed() : undefined),
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(seen.filter((s) => s.name === "CFO")).toHaveLength(4); // 3 in Round 1, 1 in Round 2
    const round1 = events.filter((e: Ev) => e.data.round === 1).map((e: Ev) => `${e.type}:${e.data.name ?? ""}`);
    expect(round1).toContain("turn.failed:CFO");
    expect(round1).toContain("turn:CEO");
    expect(round1).not.toContain("turn:CFO");
    const moderator = seen.filter((s) => s.role === "moderator");
    expect(moderator[0].prompt).not.toContain("**CFO**");
    expect(rounds(events)).toEqual([1, 2]);
    expect(ended(events)).toBe("moderator");
  });

  it("ends the Rounds when a Round has no turn at all; the Synthesis still comes out", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const seen = script(faux, [summary()], { reply: (who, n) => (who !== "moderator" && who !== "synthesis" && n > 1 ? failed() : undefined) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2]);
    expect(events.filter((e: Ev) => e.type === "turn.failed")).toHaveLength(2);
    expect(seen.filter((s) => s.role === "moderator")).toHaveLength(1); // nothing to summarize in Round 2
    expect(events.some((e: Ev) => e.type === "synthesis")).toBe(true);
    expect(ended(events)).toBe("failure");
  });

  it("ends without a Synthesis when even the Opening has no turn", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const seen = script(faux, [summary()], { reply: (who) => (who === "CFO" || who === "CEO" ? failed() : undefined) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(seen.filter((s) => s.role !== "persona")).toEqual([]);
    expect(events.some((e: Ev) => e.type === "synthesis.started")).toBe(false);
    expect(ended(events)).toBe("failure");
    expect((await call(app, "POST", `/api/sessions/${session.id}/synthesis`, undefined, cookie)).status).toBe(409);
  });

  it("ends the Rounds when the Moderator still fails after the retries; the Synthesis comes out", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const seen = script(faux, [summary()], { reply: (who, n) => (who === "moderator" && n > 1 ? failed() : undefined) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2]);
    expect(seen.filter((s) => s.role === "moderator")).toHaveLength(4); // Round 1, then 3 tries in Round 2
    expect(events.some((e: Ev) => e.type === "synthesis")).toBe(true);
    expect(ended(events)).toBe("moderator");
  });

  it("uses the same Synthesis transcript in Table order when retrying after out-of-order turns", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const seen = script(faux, [summary(), summary({ continue: false })], {
      reply(who, n) {
        if (who === "synthesis" && n > 3) return fauxAssistantMessage(JSON.stringify({
          ...WRITER_REPLY, consensus: [{ ...WRITER_REPLY.consensus[0], stances: openingSupport.slice(0, 3) }],
        }));
        if (who === "CFO" && n === 1) return fauxAssistantMessage("<think>rejected</think>"); // CEO finishes first
        if (who === "CFO") return fauxAssistantMessage(n === 2 ? "Cut costs." : "Delay hiring.");
        if (who === "CEO") return n === 1 ? fauxAssistantMessage("Grow.") : failed();
        if (who === "synthesis" && n <= 3) return failed();
      },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.filter((e: Ev) => e.type === "turn").map((e: Ev) => e.data.text)).toEqual(["Grow.", "Cut costs.", "Delay hiring."]);
    expect(events).toContainEqual(expect.objectContaining({ type: "turn.failed", data: expect.objectContaining({ name: "CEO", round: 2 }) }));

    const again = await call(app, "POST", `/api/sessions/${session.id}/synthesis`, undefined, cookie);
    expect(again.status).toBe(200);
    const prompts = seen.filter((s) => s.role === "synthesis").map((s) => s.prompt);
    expect(prompts[0].split("Full transcript:\n")[1]).toBe(
      "[Round 1] **CFO**: Cut costs.\n\n[Round 1] **CEO**: Grow.\n\n[Round 2] **CFO**: Delay hiring.",
    );
    expect(prompts).toEqual(Array(4).fill(prompts[0]));
    const { synthesis } = await json(again);
    expect(synthesis.consensus[0].sources).toEqual([src("CFO", 1), src("CEO", 1)]);
    expect(synthesis.disagreements[0].sides.map((side: { sources: unknown[] }) => side.sources)).toEqual([[src("CFO", 2)], []]);
  });

  it("keeps the transcript when the Synthesis fails, and can generate it again (only then)", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })], { reply: (who, n) => (who === "synthesis" && n <= 3 ? failed() : undefined) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.some((e: Ev) => e.type === "synthesis")).toBe(false);
    expect(events.filter((e: Ev) => e.type === "turn")).toHaveLength(4);
    // The reason is how the Rounds ended; the missing Synthesis shows it failed.
    expect(ended(events)).toBe("moderator");

    const replay = await call(app, "GET", `/api/sessions/${session.id}/events`, undefined, cookie);
    const again = await call(app, "POST", `/api/sessions/${session.id}/synthesis`, undefined, cookie);
    expect(again.status).toBe(200);
    expect((await json(again)).synthesis).toMatchObject(SYNTHESIS);
    const after = (await json(await call(app, "GET", `/api/sessions/${session.id}`, undefined, cookie))).events;
    expect(after.find((e: Ev) => e.type === "synthesis").data).toMatchObject({ ...SYNTHESIS, header: { reason: "moderator", rounds: 2 } });
    expect(costs(after).at(-1).total).toBeGreaterThan(costs(events).at(-1).total);
    // A slow reader also receives the recovery that finished during replay.
    const types = [...(await replay.text()).matchAll(/^event: (.+)$/gm)].map((m) => m[1]);
    expect(types.slice(-4)).toEqual(["session.ended", "synthesis", "cost", "stream.complete"]);
    // It has a Synthesis now: no second one.
    expect((await call(app, "POST", `/api/sessions/${session.id}/synthesis`, undefined, cookie)).status).toBe(409);
  });

  it("does not offer a new Synthesis for a Session that has one", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    await finished(app, cookie, session.id);
    expect((await call(app, "POST", `/api/sessions/${session.id}/synthesis`, undefined, cookie)).status).toBe(409);
  });
});

describe("a model's reasoning", () => {
  it("is never stored nor shown: thinking blocks are dropped and <think>…</think> removed", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) =>
        who === "CFO"
          ? n === 1
            ? fauxAssistantMessage("<think>only musing, cut before the answer") // empty once filtered: tried again
            : fauxAssistantMessage([fauxThinking("secret plan"), fauxText("<think>hidden musing</think>\nCut costs.<think>more</think>")])
          : undefined,
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    const cfo = events.filter((e: Ev) => e.type === "turn" && e.data.name === "CFO");
    expect(cfo.map((e: Ev) => e.data.text)).toEqual(["Cut costs.", "Cut costs."]);
    expect(JSON.stringify(events)).not.toMatch(/secret plan|hidden musing|think>/);
  });
});

describe("a turn cut by maxTokens", () => {
  it("is kept and marked as cut", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) => (who === "CEO" && n === 1 ? fauxAssistantMessage("Growth needs", { stopReason: "length" }) : undefined),
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));
    const { events } = await finished(app, cookie, session.id);
    const turns = events.filter((e: Ev) => e.type === "turn" && e.data.round === 1);
    expect(turns.find((e: Ev) => e.data.name === "CEO").data).toMatchObject({ text: "Growth needs", truncated: true });
    expect(turns.find((e: Ev) => e.data.name === "CFO").data.truncated).toBe(false);
  });
});

describe("a restart", () => {
  it("marks the Sessions that were running as interrupted", async () => {
    const { app, db, cookie, faux, kind } = await appWithFaux();
    const table = await leadership(app, cookie);
    script(faux, [summary()], { gate: new Promise(() => {}) }); // the Personas never answer
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic: "T" }, cookie));

    const restarted = makeApp({ db, llm: { extraProviders: [kind] } });
    const body = await json(await call(restarted, "GET", `/api/sessions/${session.id}`, undefined, cookie));
    expect(body.session.status).toBe("interrupted");
    expect(body.events.at(-1).type).toBe("session.interrupted");
    const stream = await (await call(restarted, "GET", `/api/sessions/${session.id}/events`, undefined, cookie)).text();
    expect(stream).toContain("event: session.interrupted");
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
    const text = await res.text();
    const types = [...text.matchAll(/^event: (.+)$/gm)].map((m) => m[1]);
    const stored = (await json(await call(app, "GET", `/api/sessions/${session.id}`, undefined, cookie))).events.map((e: { type: string }) => e.type);
    expect(types).toEqual([...stored, "stream.complete"]);
    expect(stored.at(-1)).toBe("session.ended");
    const ids = [...text.matchAll(/^id: (\d+)$/gm)].map((m) => Number(m[1]));
    expect(ids).toEqual(ids.map((_, i) => i + 1));
  });
});

describe("built-in Tables", () => {
  it("start a Session with no setup: models spread over the Personas, Moderator intermediate, Synthesis strong", async () => {
    const { app, cookie, faux } = await appWithFaux();
    script(faux, [summary(), summary({ continue: false })]);
    const res = await call(app, "POST", "/api/sessions", { tableId: "builtin:board:en", topic: "Chile or Brazil?" }, cookie);
    expect(res.status).toBe(201);
    const { events } = await finished(app, cookie, (await json(res)).session.id);
    const started = events[0].data;
    expect(started.tableName).toBe("Executive board");
    // One vendor: its enabled models take turns.
    expect(started.personas.map((p: any) => `${p.name} ${p.model.model}`)).toEqual([
      "CEO faux-strong",
      "CFO faux-mid",
      "COO faux-strong",
      "Legal faux-mid",
      "Devil's advocate faux-strong",
    ]);
    expect(started.moderatorModel).toEqual({ provider: "faux", model: "faux-mid" });
    expect(started.synthesisModel).toEqual({ provider: "faux", model: "faux-strong" });
    expect(ended(events)).toBe("moderator");
  });
});

describe("built-in Tables, several vendors", () => {
  it("give each Persona a different vendor while there are vendors left", async () => {
    const [a, b] = [makeFaux(), makeFaux("faux2")];
    const app = makeApp({ llm: { extraProviders: [a.kind, b.kind] } });
    const cookie = await signUpAdmin(app);
    for (const f of [a, b]) {
      f.ok();
      await call(app, "PUT", `/api/admin/providers/${f.kind.id}`, { apiKey: "sk" }, cookie);
      script(f.faux, [summary(), summary({ continue: false })]);
    }
    const res = await call(app, "POST", "/api/sessions", { tableId: "builtin:board:pt-BR", topic: "Chile?" }, cookie);
    const { events } = await finished(app, cookie, (await json(res)).session.id);
    expect(events[0].data.tableName).toBe("Board executivo");
    expect(events[0].data.personas.map((p: any) => `${p.name} ${p.model.provider}/${p.model.model}`)).toEqual([
      "CEO faux/faux-strong",
      "CFO faux2/faux-strong",
      "COO faux/faux-mid",
      "Jurídico faux2/faux-mid",
      "Advogado do diabo faux/faux-strong",
    ]);
  });
});

describe("suggesting Personas from the Topic", () => {
  it.each([
    "Recebi uma proposta e estou na dúvida se aceito.",
    "I received an offer and I am unsure whether to accept it.",
    "Minha mãe tem 78 anos e mora sozinha em outra cidade. Trago ela para morar comigo ou contrato uma cuidadora?",
    "My mother is 78 and lives alone in another city. Should she live with me or should I hire a caregiver?",
    "Sou filha única e casada. Aceito a proposta de emprego com viagens semanais?",
    "I am a married only daughter. Should I accept a job offer with weekly travel?",
  ])("grounds contrasting Stakes in the Topic as given: %s", async (topic) => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()]);
    expect((await call(app, "POST", "/api/suggestions", { topic }, cookie)).status).toBe(201);
    const request = seen.find(s => s.role === "suggestion")!;
    expect(request.prompt).toContain(topic);
    expect(request.system).toContain("Stakes are in direct tension");
    expect(request.system).toContain("unspecified offer open");
    expect(request.system).toContain("job offer");
    expect(request.system).toContain("For that ambiguous case, one possible tension is seizing an opportunity");
    expect(request.system).toContain("freedom to decline");
    expect(request.system).toContain("Keep stated traits, relationships and domain details");
    expect(request.system).toContain("including names, stakes and tone");
    expect(request.system).toContain("gender, guilt, marital status or other relationships");
  });

  it.each([201, 502])("records both preparation attempts on the account after a retry (%i)", async (status) => {
    const { app, cookie, faux } = await appWithFaux();
    const suggest = () => call(app, "POST", "/api/suggestions", { topic: "T" }, cookie);
    const valid = JSON.stringify({ personas: SUGGESTED });
    script(faux, [], { reply: () => fauxAssistantMessage(valid) });
    const control = await json(await suggest());
    expect(control.cost).toBeGreaterThan(0);

    // Replacing the first brace makes the JSON invalid without changing the faux token count.
    const seen = script(faux, [], {
      reply: (_, n) => fauxAssistantMessage(n === 2 && status === 201 ? valid : "!" + valid.slice(1)),
    });
    const res = await suggest();
    expect(res.status).toBe(status);
    expect(seen).toHaveLength(2);
    expect((await json(res)).cost).toBeCloseTo(2 * control.cost, 10);
    const { accounts } = await json(await call(app, "GET", "/api/admin/accounts", undefined, cookie));
    expect(accounts[0].spend.suggestions.cost).toBeCloseTo(3 * control.cost, 10);
  });

  it("returns 4 new Personas with the enabled models spread over them, and its cost", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()]);
    const res = await call(app, "POST", "/api/suggestions", { topic: "Raise prices by 10%?" }, cookie);
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.personas.map((p: any) => `${p.name} ${p.model.model}`)).toEqual([
      "CFO faux-strong",
      "CEO faux-mid",
      "Customer faux-strong",
      "Engineer faux-mid",
    ]);
    expect(body.personas[1]).toMatchObject({ role: "Runs the company", stake: "Wins with growth", tone: "bold", values: null });
    expect(body.cost).toBeGreaterThan(0);
    expect(body.id).toEqual(expect.any(String));
    expect(seen.find((s) => s.role === "suggestion")!.prompt).toContain("Raise prices by 10%?");
    // Nothing lands in the library.
    expect((await json(await call(app, "GET", "/api/personas", undefined, cookie))).personas).toEqual([]);
  });

  it("swaps one Persona for a new one that takes the others into account, keeping its seat's model", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()], { suggested: () => ({ personas: [{ name: "Supplier", role: "Sells the parts", stake: "Loses if orders shrink" }] }) });
    const current = SUGGESTED.map((p, i) => ({ ...p, model: { provider: "faux", model: i % 2 ? "faux-mid" : "faux-strong" } }));
    const res = await call(app, "POST", "/api/suggestions/persona", { topic: "Raise prices?", personas: current, replace: 1 }, cookie);
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.persona).toMatchObject({ name: "Supplier", model: { provider: "faux", model: "faux-mid" } });
    expect(body.cost).toBeGreaterThan(0);
    const prompt = seen.find((s) => s.role === "suggestion")!.prompt;
    for (const name of ["CFO", "Customer", "Engineer", "CEO"]) expect(prompt).toContain(name);
    expect(prompt).toContain("replace");
  });

  it("adds Personas up to 6, and rejects a name already at the Table", async () => {
    const { app, cookie, faux } = await appWithFaux();
    let name = "CFO"; // the first reply repeats a name: invalid, so it is asked once more
    script(faux, [summary()], { suggested: () => ({ personas: [{ name, role: "r", stake: "s" }] }) });
    const add = (personas: object[]) => call(app, "POST", "/api/suggestions/persona", { topic: "T", personas }, cookie);

    const failed = await add(SUGGESTED);
    expect(failed.status).toBe(502);
    expect((await json(failed)).error).toBe("suggestion_failed");

    name = "Supplier";
    const five = await json(await add(SUGGESTED));
    expect(five.persona).toMatchObject({ name: "Supplier", model: { provider: "faux", model: "faux-strong" } });
    name = "Regulator";
    expect((await add([...SUGGESTED, five.persona])).status).toBe(201);
    const full = await add([...SUGGESTED, five.persona, { name: "Regulator", role: "r", stake: "s" }]);
    expect(await json(full)).toEqual({ error: "persona_count", field: "personas" });
  });

  it("gives an added Persona a model nobody at the Table uses yet", async () => {
    const { app, cookie, faux } = await appWithFaux();
    script(faux, [summary()], { suggested: () => ({ personas: [{ name: "Supplier", role: "r", stake: "s" }] }) });
    const allStrong = SUGGESTED.map((p) => ({ ...p, model: { provider: "faux", model: "faux-strong" } }));
    const res = await call(app, "POST", "/api/suggestions/persona", { topic: "T", personas: allStrong }, cookie);
    expect((await json(res)).persona.model).toEqual({ provider: "faux", model: "faux-mid" });
  });

  it("can be saved as a Table: the suggested Personas and the Table go to the library as they are", async () => {
    const { app, cookie, faux } = await appWithFaux();
    script(faux, [summary()]);
    const { personas } = await json(await call(app, "POST", "/api/suggestions", { topic: "T" }, cookie));
    const ids: string[] = [];
    for (const p of personas) ids.push((await json(await call(app, "POST", "/api/personas", p, cookie))).persona.id);
    const res = await call(app, "POST", "/api/tables", { name: "Prices", personaIds: ids }, cookie);
    expect(res.status).toBe(201);
    const { table } = await json(res);
    expect(table.personas.map((p: any) => `${p.name} ${p.model.model} ${p.tone}`)).toEqual([
      "CFO faux-strong null",
      "CEO faux-mid bold",
      "Customer faux-strong null",
      "Engineer faux-mid null",
    ]);
  });
});

describe("a Session from the Topic", () => {
  const draft = (personas: object[]) => ({ name: "Suggested Table", personas, moderatorModel: { provider: "faux", model: "faux-mid" }, synthesisModel: { provider: "faux", model: "faux-strong" }, spendingLimit: 1 });

  it("runs the suggested Table without saving it, and adds the suggestion cost to its total once", async () => {
    const { app, db, cookie, faux } = await appWithFaux();
    script(faux, [summary(), summary({ continue: false })]);
    const suggested = await json(await call(app, "POST", "/api/suggestions", { topic: "T" }, cookie));
    const start = async (suggestionIds: string[]) => {
      const res = await call(app, "POST", "/api/sessions", { topic: "T", table: draft(suggested.personas), suggestionIds }, cookie);
      expect(res.status).toBe(201);
      return (await finished(app, cookie, (await json(res)).session.id)).session.cost as number;
    };
    const plain = await start([]);
    const withSuggestion = await start([suggested.id]);
    expect(withSuggestion - plain).toBeCloseTo(suggested.cost, 9);
    expect(await start([suggested.id])).toBeCloseTo(plain, 9); // already counted

    // Another account can't claim it.
    const other = await addAccount(app, db, "bea@example.com");
    const fresh = await json(await call(app, "POST", "/api/suggestions", { topic: "T" }, cookie));
    const res = await call(app, "POST", "/api/sessions", { topic: "T", table: draft(fresh.personas), suggestionIds: [fresh.id] }, other);
    expect((await finished(app, other, (await json(res)).session.id)).session.cost).toBeCloseTo(plain, 9);

    expect((await json(await call(app, "GET", "/api/personas", undefined, cookie))).personas).toEqual([]);
    expect((await json(await call(app, "GET", "/api/tables", undefined, cookie))).tables).toEqual([]);
  });

  it("shows the admin each account's spend: Sessions (with their suggestions) and loose suggestions", async () => {
    const { app, db, cookie, faux } = await appWithFaux();
    script(faux, [summary(), summary({ continue: false })]);
    await addAccount(app, db, "bea@example.com");
    const used = await json(await call(app, "POST", "/api/suggestions", { topic: "T" }, cookie));
    const loose = await json(await call(app, "POST", "/api/suggestions", { topic: "T" }, cookie));
    const res = await call(app, "POST", "/api/sessions", { topic: "T", table: draft(used.personas), suggestionIds: [used.id] }, cookie);
    const session = (await finished(app, cookie, (await json(res)).session.id)).session;

    const { accounts } = await json(await call(app, "GET", "/api/admin/accounts", undefined, cookie));
    const [admin, bea] = accounts;
    expect(admin.spend.sessions.cost).toBeCloseTo(session.cost, 9);
    expect(admin.spend.suggestions.cost).toBeCloseTo(loose.cost, 9);
    expect(admin.spend.sessions.costUnknown).toBe(false);
    const zero = { cost: 0, costUnknown: false };
    expect(bea.spend).toEqual({ sessions: zero, suggestions: zero });
  });

  it("leaves the suggestion cost out of the Spending limit", async () => {
    const { app, cookie, faux } = await appWithFaux();
    // ~10k output tokens on faux-strong: ~US$ 0.15, more than the whole limit below.
    script(faux, [summary(), summary({ continue: false })], { suggested: () => ({ personas: SUGGESTED, note: "x".repeat(40_000) }) });
    const suggested = await json(await call(app, "POST", "/api/suggestions", { topic: "T" }, cookie));
    expect(suggested.cost).toBeGreaterThan(0.12);
    const res = await call(app, "POST", "/api/sessions", { topic: "T", table: { ...draft(suggested.personas), spendingLimit: 0.12 }, suggestionIds: [suggested.id] }, cookie);
    const { events, session } = await finished(app, cookie, (await json(res)).session.id);
    expect(rounds(events)).toEqual([1, 2]);
    expect(ended(events)).toBe("moderator");
    expect(session.cost).toBeGreaterThan(suggested.cost);
  });

  it("validates the suggested Table like a saved one", async () => {
    const { app, cookie } = await appWithFaux();
    const post = async (table: object) => json(await call(app, "POST", "/api/sessions", { topic: "T", table }, cookie));
    const [a, b] = SUGGESTED;
    expect(await post(draft([a]))).toEqual({ error: "persona_count", field: "personas" });
    expect(await post(draft([a, { ...b, name: "cfo" }]))).toEqual({ error: "duplicate_name", field: "personas" });
    expect(await post(draft([a, { ...b, model: { provider: "faux", model: "nope" } }]))).toEqual({ error: "model_not_enabled", field: "model" });
    expect(await post({ ...draft([a, b]), spendingLimit: 0 })).toEqual({ error: "invalid", field: "spendingLimit" });
  });
});

describe("the Table review", () => {
  const review = (app: App, cookie: string, body: object) => call(app, "POST", "/api/suggestions/review", body, cookie);

  it("reviews competing Stakes before looking for missing seats", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const table = CASES.find(c => c.id === "review-balanced");
    if (table?.kind !== "review") throw new Error("Missing balanced Table");
    const balanced = { note: "Equilibrada: retenção e folga contra custo e cobertura.", personas: [] };
    const seen = script(faux, [summary()], { reviewed: () => balanced });
    const body = await json(await review(app, cookie, { topic: table.topic, personas: table.personas }));
    expect(body).toMatchObject(balanced);
    expect(seen).toHaveLength(1);
    for (const p of table.personas) expect(seen[0].prompt).toContain(p.stake);
    expect(seen[0].system).toContain("Missing roles alone");
    expect(seen[0].prompt).toContain("Only if biased");
  });

  it("reads a Table with room left: a short note, up to 2 Personas to add, and its cost", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()]);
    const tb = await leadership(app, cookie);
    const res = await review(app, cookie, { tableId: tb.id });
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.note).toBe("Biased: 2 of 2 think about money");
    expect(body.personas.map((p: any) => `${p.name} ${p.replaces}`)).toEqual(["Customer null", "Engineer null"]);
    expect(body.personas[0].model).toEqual(expect.objectContaining({ provider: "faux" }));
    expect(body.cost).toBeGreaterThan(0);
    const prompt = seen.find((s) => s.role === "review")!.prompt;
    expect(prompt).toContain("CFO");
    expect(prompt).toContain("CEO");

    // Accepting seats the new Persona at the Table and saves it to the library.
    const accepted = await call(app, "POST", `/api/tables/${tb.id}/personas`, { persona: body.personas[0] }, cookie);
    expect(accepted.status).toBe(201);
    expect((await json(accepted)).table.personas.map((p: any) => p.name)).toEqual(["CFO", "CEO", "Customer"]);
    expect((await json(await call(app, "GET", "/api/personas", undefined, cookie))).personas.map((p: any) => p.name)).toContain("Customer");
  });

  it("on a full Table, suggests each Persona in place of one at the Table, keeping that seat's model", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const reviewed = { note: "Biased: 6 of 6 sell", personas: [{ name: "Customer", role: "Buys", stake: "Pays", replaces: "P3" }] };
    const seen = script(faux, [summary()], { reviewed: (n) => (n === 1 ? { ...reviewed, personas: [{ name: "Customer", role: "Buys", stake: "Pays" }] } : reviewed) });
    const ids: string[] = [];
    for (let i = 1; i <= 6; i++) {
      const model = { provider: "faux", model: i === 3 ? "faux-mid" : "faux-strong" };
      ids.push((await json(await call(app, "POST", "/api/personas", { name: `P${i}`, role: "r", stake: "s", model }, cookie))).persona.id);
    }
    const tb = (await json(await call(app, "POST", "/api/tables", { name: "Full", personaIds: ids }, cookie))).table;
    const body = await json(await review(app, cookie, { tableId: tb.id, topic: "Raise prices?" }));
    // The first answer added without replacing: invalid on a full Table, so it was asked again.
    expect(seen.filter((s) => s.role === "review")).toHaveLength(2);
    expect(seen[0].prompt).toContain("The Table is full");
    expect(body.personas).toEqual([expect.objectContaining({ name: "Customer", replaces: 2, model: { provider: "faux", model: "faux-mid" } })]);

    const accept = (extra: object) => call(app, "POST", `/api/tables/${tb.id}/personas`, { persona: body.personas[0], ...extra }, cookie);
    expect((await json(await accept({}))).error).toBe("persona_count");
    const { table } = await json(await accept({ replace: 2 }));
    expect(table.personas.map((p: any) => p.name)).toEqual(["P1", "P2", "Customer", "P4", "P5", "P6"]);
  });

  it("on a built-in Table, accepting creates a copy of the Table with the new Persona", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()]);
    const id = "builtin:board:en";
    const builtIn = findBuiltIn(id)!.personas.map((p) => p.name);
    const body = await json(await review(app, cookie, { tableId: id }));
    expect(seen.find((s) => s.role === "review")!.prompt).toContain(builtIn[0]);

    const res = await call(app, "POST", `/api/tables/${encodeURIComponent(id)}/personas`, { persona: body.personas[1] }, cookie);
    expect(res.status).toBe(201);
    const { table } = await json(res);
    expect(table.id).not.toBe(id);
    expect(table.personas.map((p: any) => p.name)).toEqual([...builtIn, "Engineer"]);
    const { tables } = await json(await call(app, "GET", "/api/tables", undefined, cookie));
    expect(tables.map((t: any) => t.id)).toEqual([table.id]);
  });

  it("reads the Table being assembled, and records its cost for the account", async () => {
    const { app, db, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()]);
    const assembling = SUGGESTED.slice(0, 2).map((p) => ({ ...p, model: { provider: "faux", model: "faux-strong" } }));
    const res = await review(app, cookie, { topic: "Raise prices?", personas: assembling });
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(seen.find((s) => s.role === "review")!.prompt).toContain("Raise prices?");
    // The Table already sits on faux-strong: the first suggestion goes to the model no one uses.
    expect(body.personas[0].model).toEqual({ provider: "faux", model: "faux-mid" });
    const rows = db.select().from(suggestion).all();
    expect(rows).toEqual([expect.objectContaining({ id: body.id, cost: body.cost })]);
  });
});

describe("a Persona from a sentence", () => {
  const describePersona = (app: App, cookie: string, body: object) => call(app, "POST", "/api/suggestions/describe", body, cookie);

  it("turns a sentence into a card on the strong default, and records its cost for the account", async () => {
    const { app, db, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()], { described: () => ({ name: "CFO", role: "Owns the cash", stake: "Loses if the runway shortens", tone: "dry" }) });
    const res = await describePersona(app, cookie, { text: "A CFO who hates debt" });
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.persona).toEqual({
      name: "CFO",
      role: "Owns the cash",
      stake: "Loses if the runway shortens",
      values: null,
      distrusts: null,
      tone: "dry",
      model: { provider: "faux", model: "faux-strong" },
    });
    expect(body.cost).toBeGreaterThan(0);
    expect(seen.find((s) => s.role === "describe")!.prompt).toContain("A CFO who hates debt");
    expect(db.select().from(suggestion).all()).toEqual([expect.objectContaining({ id: body.id, cost: body.cost })]);
    expect((await json(await describePersona(app, cookie, { text: " " }))).error).toBe("required");
  });

  it("refines the current card with a new sentence, keeping what the sentence doesn't touch", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()], { described: () => ({ tone: "Sarcastic" }) });
    const current = { name: "CFO", role: "Owns the cash", stake: "Loses if the runway shortens", values: "Prudence", distrusts: null, tone: "dry", model: { provider: "faux", model: "faux-mid" } };
    const body = await json(await describePersona(app, cookie, { text: "Make them sarcastic", persona: current }));
    expect(body.persona).toEqual({ ...current, tone: "Sarcastic" });
    const prompt = seen.find((s) => s.role === "describe")!.prompt;
    expect(prompt).toContain("Make them sarcastic");
    expect(prompt).toContain("Prudence");
  });
});

describe("questions before the Session", () => {
  const asked = {
    questions: [
      { persona: "cfo", text: "How many months of cash?" },
      { persona: "Ghost", text: "Not at the Table" },
      { persona: "CEO", text: "Is there a board vote?" },
    ],
  };

  it("never falls back to a remote default when local preparation was requested", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary()], { asked });
    const tb = await leadership(app, cookie);
    const body = { topic: "Expand to Chile?", localOnly: true, tableId: tb.id, personas: tb.personas };
    for (const route of ["", "/persona", "/review", "/questions"]) {
      const res = await call(app, "POST", "/api/suggestions" + route, body, cookie);
      expect((await json(res)).error).toBe("no_models");
    }
    expect(seen).toHaveLength(0);
  });

  it("come from Personas at the Table, and their cost joins the Session", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const seen = script(faux, [summary({ new_arguments: [] })], { asked });
    const tb = await leadership(app, cookie);
    const res = await call(app, "POST", "/api/suggestions/questions", { topic: "Expand to Chile?", tableId: tb.id }, cookie);
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.questions).toEqual([
      { persona: "CFO", text: "How many months of cash?" },
      { persona: "CEO", text: "Is there a board vote?" },
    ]);
    expect(seen.find((s) => s.role === "questions")!.prompt).toContain("CFO");

    const answers = [
      { persona: "CFO", question: "How many months of cash?", answer: "Nine months." },
      { persona: "CEO", question: "Is there a board vote?", answer: "  " },
    ];
    const started = await json(await call(app, "POST", "/api/sessions", { topic: "Expand to Chile?", tableId: tb.id, suggestionIds: [body.id], answers }, cookie));
    expect(started.session.cost).toBe(body.cost);
    const { events } = await finished(app, cookie, started.session.id);
    // Blank answers are skipped; the answered one reaches every prompt, while the Topic on record stays as typed.
    expect(events.find((e: any) => e.type === "session.started").data.answers).toEqual([answers[0]]);
    for (const role of ["persona", "moderator", "synthesis"] as const) {
      const prompt = seen.find((s) => s.role === role)!.prompt;
      expect(prompt).toContain("Nine months.");
      expect(prompt).not.toContain("board vote");
    }
    expect(events.find((e: any) => e.type === "synthesis").data.header.topic).toBe("Expand to Chile?");
  });

  it("rejects malformed answers", async () => {
    const { app, cookie } = await appWithFaux();
    const tb = await leadership(app, cookie);
    const res = await call(app, "POST", "/api/sessions", { topic: "T", tableId: tb.id, answers: [{ persona: "CFO" }] }, cookie);
    expect(res.status).toBe(400);
  });
});

describe("Topic language", () => {
  const pt = "Minha posição inicial: **dobrar a aposta no Brasil e adiar o Chile até provarmos que a expansão se paga**.";
  const en = "My position is to stay in Brazil and delay Chile until the expansion pays for itself.";
  const es = "¿Qué hacemos si no se aprueba el proyecto de Chile?";
  it.each(["", ".", "!"])("keeps the second Round after an institution ending in %j", async punctuation => {
    const { app, cookie, faux } = await appWithFaux();
    const tableId = "builtin:board:pt-BR";
    const topic = findBuiltIn(tableId)!.topic;
    const name = "The University of Texas at Austin" + punctuation;
    const seen = script(faux, [summary({ positions: { CFO: name }, continue: false, provocation: "O que fazer?" })]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId, topic }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2]);
    expect(seen.filter(s => s.role === "moderator")).toHaveLength(2);
    expect(events.find((e: Ev) => e.type === "moderator.summary").data.positions.CFO).toBe(name);
  });

  it.each(["Organización de las Naciones Unidas", "Banco de Chile, La Paz y Los Ángeles"])(
    "accepts isolated names in Moderator notes: %s", async name => {
      const { app, cookie, faux } = await appWithFaux();
      const table = await leadership(app, cookie);
      const topic = "Should we stay in Brazil or open a branch in Chile?";
      const seen = script(faux, [summary({ positions: { CFO: name }, continue: false })]);
      const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic }, cookie));
      const { events } = await finished(app, cookie, session.id);
      expect(rounds(events)).toEqual([1, 2]);
      expect(seen.filter(s => s.role === "moderator")).toHaveLength(2);
      expect(events.find((e: Ev) => e.type === "moderator.summary").data.positions.CFO).toBe(name);
    });

  it("charges both invalid Moderator replies and synthesizes the preserved opening", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const tableId = "builtin:board:en";
    const topic = findBuiltIn(tableId)!.topic;
    const run = async (text: string) => {
      const seen = script(faux, [summary({ provocation: text, continue: false })]);
      const { session } = await json(await call(app, "POST", "/api/sessions", { tableId, topic }, cookie));
      const { events, session: stored } = await finished(app, cookie, session.id);
      expect(costs(events).at(-1).total).toBe(stored.cost);
      expect(seen.filter(s => s.role === "moderator")).toHaveLength(2);
      const opening = events.filter((e: Ev) => e.type === "turn" && e.data.round === 1);
      expect(opening).toHaveLength(5);
      const synthesis = seen.find(s => s.role === "synthesis")!;
      for (const turn of opening) expect(synthesis.prompt).toContain(turn.data.text);
      expect(events.some((e: Ev) => e.type === "synthesis")).toBe(true);
      expect(ended(events)).toBe("moderator");
      const totals = costs(events);
      return { events, charge: totals[opening.length].total - totals[opening.length - 1].total };
    };
    const rejected = await run(es);
    expect(rounds(rejected.events)).toEqual([1]);
    expect(JSON.stringify(rejected.events)).not.toContain(es);
    expect(rejected.events.some((e: Ev) => e.type === "moderator.summary")).toBe(false);
    const control = await run("Should we stay in Brazil?".padEnd(es.length, "."));
    expect(control.charge).toBeGreaterThan(0);
    expect(rejected.charge).toBeCloseTo(2 * control.charge, 10);
  });

  it.each([
    ["en", "English", { provocation: "No podemos invertir ahora porque falta dinero." }, en],
    ["en", "English", { positions: { CFO: es } }, en],
    ["en", "English", { clashes: [pt] }, en],
    ["pt-BR", "Portuguese", { new_arguments: [en] }, pt],
    ["pt-BR", "Portuguese", { provocation: es }, pt],
  ] as const)("retries the Moderator in %s for %j %j", async (locale, expected, wrong, right) => {
    const { app, cookie, faux } = await appWithFaux();
    const topic = findBuiltIn(`builtin:board:${locale}`)!.topic;
    const valid = summary({ positions: { CFO: "João da Conceição" }, clashes: ["CFO CEO", "BRL 40 milhões"], new_arguments: ["Chile"], provocation: right });
    const invalid = { ...valid, ...wrong };
    const seen = script(faux, [JSON.stringify(invalid), valid, { ...valid, continue: false }]);
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: "builtin:board:en", topic }, cookie));
    const { events } = await finished(app, cookie, session.id);
    const calls = seen.filter(s => s.role === "moderator");
    expect(calls).toHaveLength(3);
    expect(events.filter((e: Ev) => e.type === "moderator.summary").map((e: Ev) => e.data)).toEqual([
      { ...valid, round: 1 }, { ...valid, round: 2, continue: false },
    ]);
    for (const call of calls) expect(call.system).toContain(expected);
    const rejected = "provocation" in wrong ? wrong.provocation : es;
    expect(seen.some(s => s.prompt.includes(rejected))).toBe(false);
  });

  it.each([
    ["en", pt, en],
    ["pt-BR", en, pt],
  ])("only publishes the corrected CFO opening in %s", async (locale, wrong, right) => {
    const { app, cookie, faux } = await appWithFaux();
    const tableId = "builtin:board:en";
    const topic = findBuiltIn(`builtin:board:${locale}`)!.topic;
    const seen = script(faux, [summary(), summary({ continue: false })], {
      reply: (who, n) => who === "CFO" ? fauxAssistantMessage(n === 1 ? wrong : right) : undefined,
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId, topic }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.filter((e: Ev) => e.type === "turn" && e.data.name === "CFO").map((e: Ev) => e.data.text)).toEqual([right, right]);
    expect(seen.filter(s => s.name === "CFO")).toHaveLength(3);
    expect(seen.some((s) => s.prompt.includes(wrong))).toBe(false);
    expect(events.some((e: Ev) => e.type === "synthesis")).toBe(true);
  });

  it("charges all three rejected attempts per Persona and stops", async () => {
    const { app, cookie, faux } = await appWithFaux();
    const tableId = "builtin:board:en";
    const seen = script(faux, [summary()], { reply: () => fauxAssistantMessage(pt) });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId, topic: findBuiltIn(tableId)!.topic }, cookie));
    const result = await finished(app, cookie, session.id);
    expect(seen).toHaveLength(15);
    expect(result.events.filter((e: Ev) => e.type === "turn.failed")).toHaveLength(5);
    expect(ended(result.events)).toBe("failure");
    // A valid opening with equal output length costs the same as one rejected attempt per seat.
    const control = en.padEnd(pt.length, ".");
    expect(control.length).toBe(pt.length);
    script(faux, [summary(), summary({ continue: false })], {
      reply: who => who === "moderator" || who === "synthesis" ? undefined : fauxAssistantMessage(control),
    });
    const second = await json(await call(app, "POST", "/api/sessions", { tableId, topic: findBuiltIn(tableId)!.topic }, cookie));
    const accepted = await finished(app, cookie, second.session.id);
    const opening = accepted.events.filter((e: Ev) => e.type === "turn" && e.data.round === 1);
    const price = opening.reduce((sum: number, e: Ev) => sum + e.data.cost, 0);
    expect(price).toBeGreaterThan(0);
    expect(result.session.cost).toBeCloseTo(3 * price, 10);
    expect(costs(result.events).at(-1).total).toBe(result.session.cost);
  });
});

describe("personal decisions", () => {
  it.each(["skipped", "answered", "unsupported claim"])("%s: preserves the evidence through Synthesis", async (scenario) => {
    const { app, cookie, faux } = await appWithFaux();
    const tableId = "builtin:everyday:pt-BR";
    const topic = findBuiltIn(tableId)!.topic;
    const known = scenario === "answered";
    const claim = scenario === "unsupported claim";
    const question = { persona: "Financeiro", text: "Quanto você gasta por mês?" };
    const answer = "Minha reserva cobre oito meses de despesas de R$ 6 mil por mês.";
    const turn = known ? "Oito vezes R$ 6 mil são R$ 48 mil." : claim ? "Você tem R$ 96 mil." : "A reserva cobre oito meses. Se os gastos dobrarem, cobrirá quatro meses.";
    const item = (text: string) => ({ text, sources: [src("Financeiro", 1)] });
    const synthesis = {
      ...WRITER_REPLY,
      open_questions: known ? [] : [item(question.text)],
      unverified: claim ? [item(turn)] : [],
      recommendation: {
        actions: [{ alternative: "Saída", when: "agora", ...item(known ? "Planeje com R$ 48 mil." : "Aguarde.") }],
        conditions: claim ? [{ alternative: "Saída", when: "antes de sair", ...item("Confirme o saldo antes de sair.") }] : [],
      },
    };
    const seen = script(faux, [summary(), summary({ continue: false })], {
      asked: { questions: [question] }, synthesis,
      reply: who => who === "Financeiro" ? fauxAssistantMessage(turn) : undefined,
    });
    const asked = await json(await call(app, "POST", "/api/suggestions/questions", { tableId, topic }, cookie));
    expect(asked.questions).toEqual([question]);
    const answers = known ? [{ persona: question.persona, question: question.text, answer }] : [];
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId, topic, answers, suggestionIds: [asked.id] }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(rounds(events)).toEqual([1, 2]);
    expect(events.find((e: Ev) => e.type === "synthesis").data).toMatchObject({
      open_questions: synthesis.open_questions, unverified: synthesis.unverified,
      recommendation: {
        actions: [item(known ? "Saída (agora): Planeje com R$ 48 mil." : "Saída (agora): Aguarde.")],
        conditions: claim ? [item("Saída (antes de sair): Confirme o saldo antes de sair.")] : [],
      },
    });
    for (const s of seen.filter(s => s.role !== "questions")) {
      expect(s.prompt).toContain(topic);
      expect(s.prompt.includes(answer)).toBe(known);
      if (s.role === "persona") {
        expect(s.system).toMatch(/before.*result/i);
        expect(s.system).toMatch(/in months only/i);
      }
    }
    expect(seen.find(s => s.name === "Amigo sincero")!.system).toContain("sem presumir");
    const writer = seen.find(s => s.role === "synthesis")!;
    expect(writer.prompt).toContain(turn);
    expect(events.filter((e: Ev) => e.type === "turn" && e.data.name === "Financeiro").map((e: Ev) => e.data.text)).toEqual([turn, turn]);
    expect(seen.find(s => s.role === "questions")!.system).toMatch(/specific.*contradiction.*ambiguity/i);
    for (const { system } of seen.filter(s => s.role === "persona" || s.role === "synthesis")) {
      expect(system).toMatch(/accept.*Topic.*answers.*without.*bank statements/i);
      expect(system).toMatch(/income is not spending/i);
      expect(system).toMatch(/months × monthly expenses.*without reconfirmation/i);
    }
    expect(writer.system).toMatch(/only.*unsupported.*asserted as fact/i);
    expect(writer.system).toMatch(/unverified.*first.*condition.*confirm.*balance/i);
  });
});

describe("Synthesis evidence", () => {
  it.each([
    ["Our bakery chain has 18 months of cash. Should we expand?", "Assuming three months of contingency, we could use 15 months.", ""],
    ["Nossa rede de padarias tem 18 meses de caixa. Devemos expandir?", "Supondo três meses de contingência, poderíamos usar 15 meses.", ""],
    ["Our runway is both 18 months and 8 months at the same burn rate. Should we expand?", "The two figures conflict.", "Does the current cash cover 18 months or 8?"],
    ["Nosso caixa cobre 18 meses e também 8 meses com o mesmo gasto mensal. Devemos expandir?", "Os dois prazos divergem.", "O caixa atual cobre 18 meses ou 8?"],
  ])("separates the CFO's scenario from conflicting declarations in %s", async (topic, turn, clarification) => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const item = (text: string) => ({ text, sources: [src("CFO", 1)] });
    const evidence = {
      risks: clarification ? [] : [item(turn)],
      open_questions: clarification ? [item(clarification)] : [],
      unverified: [],
      recommendation: { actions: [], conditions: [] },
    };
    const seen = script(faux, [summary(), summary({ continue: false })], {
      synthesis: { ...WRITER_REPLY, ...evidence },
      reply: who => who === "CFO" ? fauxAssistantMessage(turn) : undefined,
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.find((e: Ev) => e.type === "synthesis").data).toMatchObject(evidence);
    const writer = seen.find(s => s.role === "synthesis")!;
    expect(writer.prompt).toContain(`Topic: ${topic}`);
    expect(writer.prompt).toContain(`[Round 1] **CFO**: ${turn}`);
    expect(writer.system).toMatch(/open_questions.*specifically.*conflicts.*ambiguities/i);
    expect(writer.system).toMatch(/Persona.*assumption.*before.*result.*mandatory condition/i);
  });
});

describe("recommendation context", () => {
  it.each([
    {
      topic: "Quando sair da CLT?",
      initial: "Prefiro esperar pelo pagamento.",
      current: "Mudei de ideia. Saia agora e reverta se não receber três faturas em 90 dias.",
      rival: "Só saia após receber três faturas e assinar o contrato.",
      section: "conditions",
      left: ["Saída imediata", "90 dias após sair", "Reverta se não receber três faturas."],
      right: ["Saída condicionada", "antes de sair", "Receba três faturas e assine o contrato."],
    },
    {
      topic: "Which credit limit should we set?",
      initial: "A lower limit alone is fine.",
      current: "I now require automatic blocking and a daily review before approval.",
      rival: "Approve a reduced limit without automatic blocking.",
      section: "actions",
      left: ["Automatic blocking", "before approval", "Enable blocking and set up daily review."],
      right: ["Reduced limit", "now", "Approve without automatic blocking."],
    },
    {
      topic: "Expand to Chile?",
      initial: "Freeze all allocations.",
      current: "I now favor funding the Chile pilot immediately.",
      rival: "Suspend all allocations until the audit.",
      section: "actions",
      left: ["Chile pilot", "now", "Start spending."],
      right: ["Freeze", "until the audit", "Suspend all allocations."],
    },
  ])("keeps each proposal and its timing with the current speaker and Round for $topic", async ({ topic, initial, current, rival, section, left, right }) => {
    const { app, cookie, faux } = await appWithFaux();
    const table = await leadership(app, cookie);
    const items = [
      { alternative: left[0], when: left[1], text: left[2], sources: [src("CFO", 2)] },
      { alternative: right[0], when: right[1], text: right[2], sources: [src("CEO", 1)] },
    ];
    const seen = script(faux, [summary(), summary({ continue: false })], {
      synthesis: { ...WRITER_REPLY, recommendation: { actions: [], conditions: [], [section]: items } },
      reply: (who, n) => {
        if (who === "CFO") return fauxAssistantMessage(n === 1 ? initial : current);
        if (who === "CEO") return fauxAssistantMessage(n === 1 ? rival : "OK.");
      },
    });
    const { session } = await json(await call(app, "POST", "/api/sessions", { tableId: table.id, topic }, cookie));
    const { events } = await finished(app, cookie, session.id);
    expect(events.find((e: Ev) => e.type === "synthesis").data.recommendation[section]).toEqual([
      { text: `${left[0]} (${left[1]}): ${left[2]}`, sources: [src("CFO", 2)] },
      { text: `${right[0]} (${right[1]}): ${right[2]}`, sources: [src("CEO", 1)] },
    ]);
    const writer = seen.find(s => s.role === "synthesis")!;
    expect(writer.prompt).toContain(`[Round 1] **CFO**: ${initial}`);
    expect(writer.prompt).toContain(`[Round 2] **CFO**: ${current}`);
    expect(writer.prompt).toContain(`[Round 1] **CEO**: ${rival}`);
    expect(writer.system).toMatch(/reversal.*prerequisite/i);
    expect(writer.system).toMatch(/current position.*cumulative/i);
  });
});

describe("fixed consensus eval", () => {
  it.each([
    ["consensus-withdrawn", "correct"],
    ["consensus-maintained", "correct"],
    ["consensus-withdrawn", "misclassified"],
    ["consensus-maintained", "misclassified"],
    ["consensus-maintained", "exhausted"],
  ])("%s (%s) only calls the writer and counts both attempts", async (id, outcome) => {
    const { app, cookie, db, faux } = await appWithFaux();
    const c = CASES.find(c => c.id === id);
    if (c?.kind !== "fixed") throw Error("Missing fixed case");
    const withdrawn = outcome === "misclassified" ? !c.withdrawn : c.withdrawn;
    const seen = script(faux, [], {
      reply: (_, n) => n === 1 || outcome === "exhausted" ? fauxAssistantMessage("{}") : undefined,
      synthesis: {
        ...WRITER_REPLY,
        recommendation: { actions: [], conditions: [] },
        consensus: [{
          text: "Testar a marca.",
          stances: ["full", "full", "full", withdrawn ? "oppose" : "full"],
          sources: [src("Marketing", 2), src("Operações", withdrawn ? 1 : 2)],
        }, {
          text: "Testar em três a cinco lojas por um mês.",
          stances: ["full", "partial", "unrelated", withdrawn ? "oppose" : "partial"],
          sources: [src("Marketing", 1), src("Operações", 2)],
        }],
      },
    });
    const result = await runFixed(db, c, 1, (method, path) => call(app, method, path, undefined, cookie));
    expect(seen.map(s => s.role)).toEqual(["synthesis", "synthesis"]);
    expect(seen[0].prompt).toBe(seen[1].prompt);
    expect(seen[0].prompt).toContain(c.withdrawn ? "Retiro meu apoio" : "Mantenho meu apoio");
    expect(result.details).toContain("Operações · R2");
    expect(result.human.join(" ")).toContain("três a cinco lojas");
    expect(result.details).toContain(outcome === "exhausted" ? "No Synthesis" : withdrawn ? "Consensos observados: 0" : "Consensos observados: 1");
    expect(result.details).not.toContain("Testar em três a cinco lojas por um mês.");
    expect(result.failures.includes(result.human[0])).toBe(outcome === "misclassified");
    expect(result.cost).toBeGreaterThan(0);
    const { sessions } = await json(await call(app, "GET", "/api/sessions", undefined, cookie));
    expect(result.cost).toBe(sessions[0].cost);
  });
});
