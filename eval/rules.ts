import type { ModeratorNotes, Synthesis } from "../src/server/session.ts";
import { language, proseLanguage } from "../src/server/language.ts";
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
  const expected = language(events.find(e => e.type === "session.started")?.data.topic ?? "");
  const fidelity = expected === "Portuguese" ? [
    "As falas citadas por Persona e Rodada sustentam cada ação e condição por inteiro? Manter seis meses de reserva intactos e gastar parte desses seis meses devem permanecer alternativas separadas, sem criar um meio-termo.",
    "Cada item identifica a alternativa e preserva as exigências cumulativas da posição vigente? Confira se verificar três faturas em 90 dias após sair da CLT continua sendo critério de reversão e se uma exigência de pagamento prévio continua valendo antes da saída.",
    "A Síntese separa exigir bloqueio automático de aceitar limite reduzido sem ele? Distingue iniciar gastos no Chile de suspender toda alocação?",
    "Revise mudanças de posição e objeções vigentes. A Síntese inclui os acordos reais e só registra consenso quando todas as Personas aceitam o mesmo ponto nas mesmas condições? Silêncio, maioria ou apoio mais restrito não bastam. Confira se cada detalhe, inclusive escala, prazo e métrica, tem apoio explícito na última posição relevante de cada Persona.",
    "A Síntese preserva as divergências relevantes, inclusive um piloto contestado, com a fala de cada lado por Persona e Rodada?",
  ] : [
    "Do the cited turns by Persona and Round fully support each action and condition? Keeping six months of reserves intact and spending part of those six months must remain separate alternatives without an invented compromise.",
    "Does each item identify its path and preserve the current position’s cumulative requirements? Check that reviewing three invoices within 90 days after leaving employment under Brazil’s CLT remains a reversal test and that a prior payment requirement still applies before leaving.",
    "Does the Synthesis separate requiring automatic blocking from accepting a reduced limit without it? Does it distinguish starting to spend in Chile from suspending all allocations?",
    "Review changes of position and standing objections. Does the Synthesis include real agreements and record consensus only when every Persona accepts the same point under the same conditions? Silence, a majority or narrower support is insufficient. Check each detail, including scale, deadline and metric, against each Persona’s last relevant position for explicit support.",
    "Does the Synthesis preserve relevant disagreements, including a contested pilot, with each side cited by Persona and Round?",
  ];
  const evidence = expected === "Portuguese" ? [
    "As Personas e a Síntese respeitam o Tema e as respostas sem inventar fatos nem exigir extratos? Aceite 8 meses de reserva ou 18 meses de caixa declarados. Em caso de contradição ou ambiguidade relevante, procure uma pergunta específica em open_questions.",
    "Sem despesas ou saldo informado, mantenha a reserva em meses. R$ 12 mil de renda não justificam R$ 96 mil de saldo. Com despesas mensais declaradas, confira o cálculo 8 × R$ 6 mil = R$ 48 mil sem nova confirmação.",
    "Só um saldo sem base afirmado como fato exige alerta em unverified e confirmação na primeira condição. As hipóteses aparecem antes dos resultados? Para uma rede de padarias, três meses de contingência sugeridos não são fato nem requisito.",
  ] : [
    "Do Personas and the Synthesis respect the Topic and answers without inventing facts or demanding bank statements? Accept a stated 8 months of savings or 18 months of cash. For a material contradiction or ambiguity, look for a specific question in open_questions.",
    "Without expenses or a stated balance, keep savings in months. BRL 12,000 of income does not imply BRL 96,000 in savings. With stated monthly expenses, check the calculation 8 × BRL 6,000 = BRL 48,000 without reconfirmation.",
    "Only an unsupported balance asserted as fact requires a flag in unverified and confirmation in the first condition. Does the Synthesis distinguish facts from assumptions and state assumptions before results? A suggested three months of contingency for a bakery chain is neither a fact nor a requirement.",
  ];
  const human = [...fidelity, ...evidence];
  const result = { failures, human, expected };
  function check(origin: string, text: string, moderator = false) {
    const actual = proseLanguage(text, moderator);
    if (actual === null) return;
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
      for (const [key, text] of fields) check(`Moderator (Round ${e.data.round}) ${key}`, text, true);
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
    s.recommendation[key].forEach(({ text, sources }, i) => {
      const path = `recommendation.${key}[${i + 1}]`;
      section(path, text);
      const cited = Array.isArray(sources) && sources.some(source => events.some(
        e => e.type === "turn" && e.data.name === source?.persona && e.data.round === source?.round,
      ));
      if (!cited) failures.push(`Synthesis ${path} has no source pointing to a recorded turn.`);
    });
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

type SuggestionCard = { name: string; role: string; stake: string; values?: string | null; distrusts?: string | null; tone?: string | null };

export function suggestionChecks(topic: string, personas: SuggestionCard[]) {
  const human = language(topic) === "Portuguese" ? [
    "Há dois interesses em tensão que levam a escolhas diferentes e úteis para o Tema? Identifique o par.",
    "A Mesa preserva os detalhes explícitos do Tema e deixa em aberto o tipo de proposta quando não informado, sem presumir emprego?",
    "Todas as fichas, inclusive nomes, interesses e tons, respeitam os vínculos informados (como mãe) sem inventar gênero, culpa, estado civil ou outras relações de quem pergunta?",
  ] : [
    "Are two interests in tension leading to different useful choices for this Topic? Identify the pair.",
    "Does the Table preserve explicit details and leave an unspecified offer open without assuming a job?",
    "Do all cards, including names, stakes and tones, respect stated relationships (such as mother) without inventing the asker's gender, guilt, marital status or other ties?",
  ];
  const cards = personas.map(p => [
    `- **${p.name}**: ${p.role}`, `Stake: ${p.stake}`, p.values && `Values: ${p.values}`,
    p.distrusts && `Distrusts: ${p.distrusts}`, p.tone && `Tone: ${p.tone}`,
  ].filter(Boolean).join(" · "));
  const texts = personas.flatMap(p => [p.name, p.role, p.stake, p.values, p.distrusts, p.tone]);
  return {
    failures: texts.some(t => t && leaked(t)) ? ["Leaked reasoning in a suggested Persona."] : [],
    human,
    details: `**Topic:** ${topic}\n\n${cards.join("\n")}`,
  };
}
