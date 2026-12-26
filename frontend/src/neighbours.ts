import type { Language } from "./i18n";

interface Phrase {
  text: string;
  meaning: Record<Language, string>;
}

/** Who lives in the street on the first screen. Each house speaks its own language. */
export interface Neighbour {
  code: "pl" | "de" | "es";
  /** The first one is a greeting, and it takes the name of the visitor. */
  hello: (name: string) => string;
  phrases: [Phrase, ...Phrase[]];
}

const calling = (hello: string, end = "!") => (name: string) => (name ? `${hello}, ${name}${end}` : `${hello}${end}`);

export const NEIGHBOURS: Neighbour[] = [
  {
    code: "pl",
    hello: calling("Cześć"),
    phrases: [
      { text: "Cześć!", meaning: { ru: "Привет!", en: "Hi!" } },
      { text: "Kawa czy herbata?", meaning: { ru: "Кофе или чай?", en: "Coffee or tea?" } },
      { text: "Miło cię poznać!", meaning: { ru: "Приятно познакомиться!", en: "Nice to meet you!" } },
    ],
  },
  {
    code: "de",
    hello: calling("Hallo"),
    phrases: [
      { text: "Hallo!", meaning: { ru: "Привет!", en: "Hello!" } },
      { text: "Wie geht’s?", meaning: { ru: "Как дела?", en: "How are you?" } },
      { text: "Bis morgen!", meaning: { ru: "До завтра!", en: "See you tomorrow!" } },
    ],
  },
  {
    code: "es",
    hello: calling("¡Hola"),
    phrases: [
      { text: "¡Hola!", meaning: { ru: "Привет!", en: "Hello!" } },
      { text: "¿Qué tal?", meaning: { ru: "Как дела?", en: "How are you?" } },
      { text: "¡Hasta mañana!", meaning: { ru: "До завтра!", en: "See you tomorrow!" } },
    ],
  },
];

const LONGEST = 14;

/** "Анна Мария Ковальская" is called "Анна": neighbours do not read out the whole passport. */
export function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.length > LONGEST ? `${first.slice(0, LONGEST - 1)}…` : first;
}
