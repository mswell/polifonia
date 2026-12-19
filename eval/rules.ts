import type { ModeratorNotes, Synthesis } from "../src/server/session.ts";
import { language } from "../src/server/language.ts";
// The rules that fail an eval case (docs/v1.md §13). Pure functions over what the app stored.

type Event = { type: string; data: Record<string, any> };


/**
 * Mirrors SYNTHESIS_SYSTEM in prompts.ts: each text about 300 characters, the whole around 600-700 words (±30%).
 * Item counts need no rule: session.ts drops whatever is past each limit before storing.
 */
const MAX_TEXT_CHARS = Math.round(300 * 1.3);
const WORDS = { min: Math.round(600 * 0.7), max: Math.round(700 * 1.3) };

/**
 * Reasoning that got past llm.ts: think tags anywhere, or a text that opens by planning its own answer.
 * ponytail: a heuristic on the opening words; widen the patterns when a leak gets through.
 */
const PLANNING = [
  // English
  /^(?:okay|ok|alright|hmm)[,.]?\s+(?:so\b|let me|let's|i need|i should|the user)/,
  /^let me (?:think|consider|draft)\b/,
  /^i (?:need|should) to (?:respond|write|answer|argue) as\b/,
  /^the user (?:wants|is asking|asked|said)\b/,
  // Portuguese
  /^(?:ok|certo|bem|hum+)[,.]?\s+(?:então|vou|preciso|o usuário)/,
  /^(?:vou|deixa eu) (?:pensar|considerar|rascunhar)\b/,
  /^(?:preciso|devo) (?:responder|escrever|argumentar) como\b/,
  /^o usuário (?:quer|pediu|está pedindo|perguntou)\b/,
];

export function leaked(text: string) {
  if (/<\/?think>/i.test(text)) return true;
  const start = text.trimStart().toLowerCase();
  return PLANNING.some((p) => p.test(start));
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function sessionFailures(events: Event[]) {
  return sessionChecks(events).failures;
}

export function sessionChecks(events: Event[]) {
  const failures: string[] = [];
  const human = [
    "No Persona invents facts about the person who asked.",
    "The cited turns support the recommendation.",
    "The Synthesis preserves relevant disagreements.",
    "The Synthesis distinguishes facts from assumptions.",
  ];
  const expected = language(events.find(e => e.type === "session.started")?.data.topic ?? "");
  const result = { failures, human, expected };
  function check(origin: string, text: string) {
    // Only generated prose counts. Ignore isolated amounts, acronyms and title-cased names.
    const prose = text.normalize("NFC")
      .replace(/(?:R\$|US\$|BRL|USD|\$)\s*[\d.,]+(?:\s+(?:milhões|milhão|mil|million|thousand))?/giu, " ");
    const tokens = prose.match(/\p{L}+/gu) ?? [];
    if (!tokens.length) return;
    const name = tokens.every(word => /^\p{Lu}/u.test(word) || /^(da|de|do|dos|das)$/.test(word));
    // Names such as João da Conceição can reach the threshold on nasal vowels alone.
    // Check for independent sentence cues before ignoring a possible name in capitals.
    const actual = language(prose);
    if (name && !/[?!]/.test(prose)) {
      const hasConnector = tokens.some(word => /^(da|de|do|dos|das)$/i.test(word));
      const negated = tokens.some(word => /^não$/iu.test(word));
      if (hasConnector && !negated && actual === "Portuguese" && !language(prose.replace(/[ãõ]/giu, "a"))) return;
      if (!actual && !prose.includes(".")) return;
    }
    const detail = `${origin}, expected ${expected ?? "Topic language"}: ${text.replace(/\s+/g, " ")}`;
    if (!actual || !expected) human.push(`Check language in ${detail}`);
    else if (actual !== expected) failures.push(`Wrong language in ${detail}`);
  }
  for (const e of events) {
    if (e.type === "turn") check(`${e.data.name}'s turn (Round ${e.data.round})`, e.data.text);
    if (e.type === "turn" && leaked(e.data.text)) failures.push(`Leaked reasoning in ${e.data.name}'s turn (Round ${e.data.round}).`);
    if (e.type === "moderator.summary") {
      const notes = e.data as ModeratorNotes;
      const fields = new Map<string, string>([["provocation", notes.provocation]]);
      for (const [name, value] of Object.entries(notes.positions)) fields.set(`positions.${name}`, value);
      for (const key of ["clashes", "new_arguments"] as const) {
        notes[key].forEach((text, i) => fields.set(`${key}[${i + 1}]`, text));
      }
      for (const [key, text] of fields) check(`Moderator (Round ${e.data.round}) ${key}`, text);
      if ([...fields.values()].some(leaked)) failures.push(`Leaked reasoning in the Moderator's summary (Round ${e.data.round}).`);
    }
  }

  const s = events.findLast((e) => e.type === "synthesis")?.data as Synthesis | undefined;
  if (!s) {
    failures.push("No Synthesis: it failed or came back outside the schema.");
    return result;
  }

  const texts: string[] = [];
  function section(key: string, text: string) {
    texts.push(text);
    check(`Synthesis ${key}`, text);
  }
  for (const key of ["consensus", "risks", "open_questions", "unverified"] as const) {
    s[key].forEach(({ text }, i) => section(`${key}[${i + 1}]`, text));
  }
  for (const key of ["actions", "conditions"] as const) {
    s.recommendation[key].forEach(({ text }, i) => section(`recommendation.${key}[${i + 1}]`, text));
  }
  s.disagreements.forEach((d, i) => {
    const key = `disagreements[${i + 1}]`;
    section(`${key}.topic`, d.topic);
    d.sides.forEach((side, j) => {
      section(`${key}.sides[${j + 1}].position`, side.position);
      section(`${key}.sides[${j + 1}].argument`, side.argument);
    });
  });

  const long = texts.filter((t) => t.length > MAX_TEXT_CHARS).length;
  if (long) failures.push(`Synthesis has ${long} text(s) over ${MAX_TEXT_CHARS} characters.`);
  const total = texts.reduce((n, t) => n + words(t), 0);
  if (total < WORDS.min || total > WORDS.max) failures.push(`Synthesis has ${total} words, outside ${WORDS.min}-${WORDS.max} (600-700 ±30%).`);
  if (texts.some(leaked)) failures.push("Leaked reasoning in the Synthesis.");

  const twoSided = s.disagreements.some((d) => new Set(d.sides.flatMap((x) => x.sources.map((src) => src.persona))).size >= 2);
  if (!twoSided) failures.push("No Disagreement has sources from 2 or more Personas.");
  return result;
}

export type ReviewKind = "balanced" | "cost" | "two";

/** The Table review must call the balanced Table balanced and the cost Table biased; the 2-Persona one only informs. */
export function reviewFailures(kind: ReviewKind, note: string, suggested = 0) {
  const failures: string[] = [];
  if (leaked(note)) failures.push("Leaked reasoning in the review note.");
  if (kind === "balanced" && !/^\s*(balanced|equilibrad|balancead)/i.test(note)) failures.push(`Balanced Table read as: "${note}"`);
  else if (kind === "balanced" && suggested > 0) failures.push("Balanced Table received suggestions despite a balanced verdict.");
  if (kind === "cost" && !/^\s*(biased|enviesad|tendencios)/i.test(note)) failures.push(`Cost-biased Table read as: "${note}"`);
  return failures;
}
