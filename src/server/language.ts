// Count distinct cues so repeating a term cannot decide a turn's language.
const english = new Set("the of in to and or on for with from by is are should would will can we our i my you your it this that if at have has next until but not an".split(" "));
const portuguese = new Set("da das dos em na nas ou com são até não eu minha meu você sua seu nossa devemos tenho uma um ao os há".split(" "));
// These occur in Spanish or English too. Only use them to corroborate Portuguese.
const shared = new Set("de do no nos e para por que é se mas podemos as".split(" "));

export function language(text: string) {
  let en = 0;
  let pt = 0;
  let ambiguous = 0;
  for (const word of new Set(text.normalize("NFC").toLowerCase().match(/\p{L}+/gu))) {
    if (english.has(word)) en++;
    if (portuguese.has(word) || /[ãõ]/u.test(word)) pt++;
    if (shared.has(word)) ambiguous++;
  }
  const score = en - (pt ? pt + ambiguous : 0);
  return score >= 3 ? "English" : score <= -3 ? "Portuguese" : undefined;
}

export function wrongLanguage(expected: ReturnType<typeof language>, text: string) {
  const actual = expected && language(text);
  return actual !== undefined && actual !== expected;
}

// Require several distinct cues before identifying Spanish in generated notes.
// Topic detection stays limited to English and Portuguese.
const spanish = new Set("el la las los un una en del al es son hay están más sin pero con qué cómo cuándo dónde quién cuál si su sus y muy ya sean debe deben tiene tienen hacer debemos riesgo abriría mejor proyecto requiere ahora todavía hoy mañana después mientras aunque invertir dinero costos plazo presupuesto oficina pagos fondos ahorros pérdidas ganancias deuda ingresos".split(" "));

// In all caps, title casing cannot distinguish institutions from short statements.
// Use predicates as supporting evidence only after the language threshold is met.
const predicates = new Set("exige exigem requer requerem depende dependem precisa precisam implica implicam permite permitem custa custam aumenta aumentam reduz reduzem deve devem será serão".split(" "));

/** null for metadata, undefined for prose that needs human review. */
export function proseLanguage(text: string, moderator = false) {
  // Only generated prose counts. Ignore isolated amounts, acronyms and title-cased names.
  const prose = text.normalize("NFC")
    .replace(/(?:R\$|US\$|BRL|USD|\$)\s*[\d.,]+(?:\s+(?:milhões|milhão|mil|million|thousand))?/giu, " ");
  const tokens = prose.match(/\p{L}+/gu) ?? [];
  if (!tokens.length) return null;
  const connector = moderator ? /^(da|de|do|dos|das|e|del|el|la|las|los|y|of|and|the|at|for|in)$/iu : /^(da|de|do|dos|das)$/iu;
  const name = tokens.every(word => /^\p{Lu}/u.test(word) || connector.test(word));
  // In mixed prose a multiword name can supply all the Portuguese cues by itself.
  const evidence = moderator && !name
    ? prose.replace(/(?<!\p{L})\p{Lu}\p{Ll}+(?:\s+(?:(?:da|das|do|dos|de|of|at|and)\s+)?\p{Lu}\p{Ll}+)+/gu, match => /[ãõ]/u.test(match) ? " " : match)
    : prose;
  const actual = language(evidence);
  // Long uppercase words can be a fragment rather than a list of initials.
  const fragment = moderator && prose === prose.toUpperCase() && tokens.length > 1 && tokens.some(w => w.length > 3);
  if (moderator) {
    // Articles in place names (Viña del Mar, Los Andes) are not sentence evidence.
    const words = new Set(tokens.map(w => w.toLowerCase()));
    const cues = [...words].filter(w => spanish.has(w) || /[cs]i(ones|ón)$/u.test(w));
    if ((words.size >= 3 || cues.length > 0) && /[¿¡]/u.test(prose)) return "Spanish";
    // Connectors and noun suffixes alone can describe an institution or a list of places.
    const independent = cues.filter(w => !connector.test(w) && !/[cs]i(ones|ón)$/u.test(w));
    if (name && !independent.length && actual === "English" &&
        [...words].every(w => !english.has(w) || connector.test(w))) return fragment ? undefined : null;
    if (!actual && independent.length >= 2 && [...words].some(w => shared.has(w))) return "Spanish";
    if (independent.length >= 3) return "Spanish";
    if (!actual && cues.length >= 3 && (!name || independent.length) &&
        cues.some(w => !/^(el|la|las|los|del)$/.test(w))) return "Spanish";
  }
  // Names such as João da Conceição can reach the threshold on nasal vowels alone.
  // Check for independent sentence cues before ignoring a possible name in capitals.
  if (name && (moderator || !/[?!]/.test(prose))) {
    const hasConnector = tokens.some(word => connector.test(word));
    const statement = moderator && prose === prose.toUpperCase() && (
      /^(A|O|AS|OS|UMA|UM)$/.test(tokens[0]!) || tokens.some(word => predicates.has(word.toLowerCase()))
    );
    const sentence = statement || tokens.some((word, i) => /^não$/iu.test(word) || (moderator && (
      /^é$/iu.test(word) || (/^são$/iu.test(word) && /ç(ões|ão)$/iu.test(tokens[i - 1] ?? "")) ||
      (portuguese.has(word.toLowerCase()) && !/^(da|das|dos|são)$/iu.test(word))
    )));
    if (fragment && !sentence && actual !== "English") return undefined;
    if ((moderator || hasConnector) && !sentence && actual === "Portuguese" && (moderator || !language(prose.replace(/[ãõ]/giu, "a")))) return null;
    if (!actual && !/[.?!]/.test(prose)) {
      if (moderator && (sentence || tokens.some(word => english.has(word.toLowerCase()) && !connector.test(word)))) return undefined;
      return null;
    }
  }
  return actual;
}
