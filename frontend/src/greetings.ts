import type { Language } from "./i18n";

/** What the server tells about a language is enough to say hello in it. */
export interface Spoken {
  code: string;
  name: string;
  hello: string;
  title?: Record<Language, string>;
}

/** Said until the list of the server has come. */
export const FIRST_LANGUAGES: Spoken[] = [
  { code: "pl", name: "polski", hello: "Cześć!" },
  { code: "de", name: "Deutsch", hello: "Hallo!" },
  { code: "es", name: "español", hello: "¡Hola!" },
  { code: "fr", name: "français", hello: "Bonjour !" },
];

const COMMAS: Partial<Record<string, string>> = { ja: "、", zh: "，" };

/** "Cześć!" and "Анна" make "Cześć, Анна!". */
export function helloTo({ code, hello }: Spoken, name: string) {
  if (!name) return hello;
  const [, words, end] = /^(.*?)([\s!！.。]*)$/.exec(hello)!;
  return `${words}${COMMAS[code] ?? ", "}${name}${end!.replace(" ", "\u00a0")}`;
}

const LONGEST = 14;

/** "Анна Мария Ковальская" is called "Анна": nobody reads out the whole passport. */
export function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.length > LONGEST ? `${first.slice(0, LONGEST - 1)}…` : first;
}
