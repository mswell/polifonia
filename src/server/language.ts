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
