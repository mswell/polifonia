import { language, wrongLanguage } from "../src/server/language.ts";
// The rules that fail an eval case (docs/v1.md §13). Pure functions over what the app stored.

type Event = { type: string; data: Record<string, any> };
type Item = { text: string; sources: { persona: string }[] };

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
  const failures: string[] = [];
  const expected = language(events.find(e => e.type === "session.started")?.data.topic ?? "");
  for (const e of events) {
    if (e.type === "turn" && wrongLanguage(expected, e.data.text)) failures.push(`Wrong language in ${e.data.name}'s turn (Round ${e.data.round}), expected ${expected}.`);
    if (e.type === "turn" && leaked(e.data.text)) failures.push(`Leaked reasoning in ${e.data.name}'s turn (Round ${e.data.round}).`);
    if (e.type === "moderator.summary") {
      const texts = [e.data.provocation, ...Object.values(e.data.positions ?? {}), ...(e.data.clashes ?? [])];
      if (texts.some((t) => typeof t === "string" && leaked(t))) failures.push(`Leaked reasoning in the Moderator's summary (Round ${e.data.round}).`);
    }
  }

  const s = events.findLast((e) => e.type === "synthesis")?.data;
  if (!s) return [...failures, "No Synthesis: it failed or came back outside the schema."];

  const items: Item[] = [...s.consensus, ...s.risks, ...s.open_questions, ...s.unverified, ...s.recommendation.actions, ...s.recommendation.conditions];
  const sides: (Item & { position: string; argument: string })[] = s.disagreements.flatMap((d: { sides: unknown[] }) => d.sides);
  const texts = [...items.map((i) => i.text), ...s.disagreements.map((d: { topic: string }) => d.topic), ...sides.flatMap((x) => [x.position, x.argument])];

  const long = texts.filter((t) => t.length > MAX_TEXT_CHARS).length;
  if (long) failures.push(`Synthesis has ${long} text(s) over ${MAX_TEXT_CHARS} characters.`);
  const total = texts.reduce((n, t) => n + words(t), 0);
  if (total < WORDS.min || total > WORDS.max) failures.push(`Synthesis has ${total} words, outside ${WORDS.min}-${WORDS.max} (600-700 ±30%).`);
  if (texts.some(leaked)) failures.push("Leaked reasoning in the Synthesis.");

  const twoSided = s.disagreements.some((d: { sides: Item[] }) => new Set(d.sides.flatMap((x) => x.sources.map((src) => src.persona))).size >= 2);
  if (!twoSided) failures.push("No Disagreement has sources from 2 or more Personas.");
  return failures;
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
