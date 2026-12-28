import type { Language } from "./i18n";

interface Phrase {
  text: string;
  meaning: Record<Language, string>;
}

/** What the server tells about a language is enough for a house. */
export interface Neighbour {
  code: string;
  name: string;
  hello: string;
  title?: Record<Language, string>;
}

/** The first languages of the server. Shown until its list has come, so the street does not jump. */
export const FIRST_NEIGHBOURS: Neighbour[] = [
  { code: "pl", name: "polski", hello: "Cześć!" },
  { code: "de", name: "Deutsch", hello: "Hallo!" },
  { code: "es", name: "español", hello: "¡Hola!" },
];

/** What a pressed house says after its greeting. A language without phrases only says hello. */
export const PHRASES: Partial<Record<string, Phrase[]>> = {
  pl: [
    { text: "Kawa czy herbata?", meaning: { ru: "Кофе или чай?", en: "Coffee or tea?" } },
    { text: "Miło cię poznać!", meaning: { ru: "Приятно познакомиться!", en: "Nice to meet you!" } },
  ],
  de: [
    { text: "Wie geht’s?", meaning: { ru: "Как дела?", en: "How are you?" } },
    { text: "Bis morgen!", meaning: { ru: "До завтра!", en: "See you tomorrow!" } },
  ],
  es: [
    { text: "¿Qué tal?", meaning: { ru: "Как дела?", en: "How are you?" } },
    { text: "¡Hasta mañana!", meaning: { ru: "До завтра!", en: "See you tomorrow!" } },
  ],
};

const COMMAS: Partial<Record<string, string>> = { ja: "、", zh: "，" };

/** "Cześć!" and "Анна" make "Cześć, Анна!". */
export function helloTo({ code, hello }: Neighbour, name: string) {
  if (!name) return hello;
  const [, words, end] = /^(.*?)([\s!！.。]*)$/.exec(hello)!;
  return `${words}${COMMAS[code] ?? ", "}${name}${end!.replace(" ", "\u00a0")}`;
}

const LONGEST = 14;

/** "Анна Мария Ковальская" is called "Анна": neighbours do not read out the whole passport. */
export function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.length > LONGEST ? `${first.slice(0, LONGEST - 1)}…` : first;
}
