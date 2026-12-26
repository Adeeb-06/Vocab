const OPTION_COUNT = 4;

function normalize(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function hash(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  }
  return result >>> 0;
}

export function configuredClozeHint(config: unknown) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return null;
  const hint = (config as Record<string, unknown>).hint;
  return typeof hint === "string" && hint.trim() ? hint.trim() : null;
}

export function clozeHint(
  pattern: string,
  config: unknown,
  sense: { partOfSpeech: string; meaningEn?: string; meaningBn?: string },
  answerText: string,
) {
  const storedHint = configuredClozeHint(config);
  if (pattern === "synonym_blank") {
    return storedHint || [
      sense.meaningEn ? `Meaning: ${sense.meaningEn}` : null,
      sense.meaningBn ? `বাংলা: ${sense.meaningBn}` : null,
      sense.partOfSpeech ? `Part of speech: ${sense.partOfSpeech}` : null,
    ].filter(Boolean).join(" · ") || null;
  }

  const firstLetter = answerText.trim().charAt(0);
  if (pattern === "first_letter") {
    return [
      sense.partOfSpeech ? `Part of speech: ${sense.partOfSpeech}` : null,
      firstLetter ? `Starts with “${firstLetter.toLocaleUpperCase()}”` : null,
    ].filter(Boolean).join(" · ") || null;
  }

  if (pattern === "meaning_blank") {
    return storedHint || [
      sense.partOfSpeech ? `Part of speech: ${sense.partOfSpeech}` : null,
      firstLetter ? `Starts with “${firstLetter.toLocaleUpperCase()}”` : null,
    ].filter(Boolean).join(" · ") || null;
  }

  return null;
}

export function clozeOptions(answer: string, acceptedAnswers: string[], candidates: string[], seed: string) {
  const correctValues = new Set([answer, ...acceptedAnswers].map(normalize).filter(Boolean));
  const uniqueCandidates = new Map<string, string>();
  for (const candidate of candidates) {
    const value = candidate.trim();
    const key = normalize(value);
    if (key && !correctValues.has(key) && !uniqueCandidates.has(key)) uniqueCandidates.set(key, value);
  }

  const distractors = [...uniqueCandidates.entries()]
    .sort(([left], [right]) => hash(`${seed}:candidate:${left}`) - hash(`${seed}:candidate:${right}`) || left.localeCompare(right))
    .slice(0, OPTION_COUNT - 1)
    .map(([, value]) => value);

  return [answer.trim(), ...distractors]
    .sort((left, right) => hash(`${seed}:option:${normalize(left)}`) - hash(`${seed}:option:${normalize(right)}`) || left.localeCompare(right));
}

/** Build choices using vocabulary entries only. Keep free typing for phrase answers. */
export function clozeWordOptions(answer: string, acceptedAnswers: string[], words: string[], seed: string) {
  const singleWord = (value: string) => /^\p{L}[\p{L}\p{M}'’\-]*$/u.test(value.trim());
  if (!singleWord(answer)) return [];
  const options = clozeOptions(answer, acceptedAnswers, words.filter(singleWord), seed);
  return options.length === OPTION_COUNT ? options : [];
}

export const CLOZE_CHOICE_PATTERNS = new Set([
  "multiple_choice", "collocation_blank", "sentence_blank", "synonym_blank", "meaning_blank",
]);

export function clozeOptionsForPattern(pattern: string, answer: string, acceptedAnswers: string[], words: string[], seed: string) {
  if (!CLOZE_CHOICE_PATTERNS.has(pattern)) return [];
  if (pattern === "synonym_blank" || pattern === "meaning_blank") {
    return clozeWordOptions(answer, acceptedAnswers, words, seed);
  }
  return clozeOptions(answer, acceptedAnswers, words, seed);
}

export function clozeDistractorTerms(words: Array<{
  word: string;
  senses: Array<{ synonyms: string[]; antonyms: string[]; collocations: string[] }>;
  clozes: Array<{ answerText: string; acceptedAnswers: string[] }>;
}>) {
  return words.flatMap((word) => [
    word.word,
    ...word.senses.flatMap((sense) => [...sense.synonyms, ...sense.antonyms, ...sense.collocations]),
    ...word.clozes.flatMap((cloze) => [cloze.answerText, ...cloze.acceptedAnswers]),
  ]);
}
