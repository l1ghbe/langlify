import type { Language } from "./i18n";

/** A word of a language that nobody has taught yet, and the known word that gives it away. */
export interface TryWord {
  code: string;
  word: string;
  options: Record<Language, [string, string, string]>;
  meaning: Record<Language, string>;
  /** What makes it familiar, in large letters. */
  kin: Record<Language, string>;
  note: Record<Language, string>;
}

export const TRY_WORDS: TryWord[] = [
  {
    code: "pl",
    word: "szkoła",
    options: { ru: ["стекло", "школа", "скала"], en: ["glass", "school", "rock"] },
    meaning: { ru: "школа", en: "school" },
    kin: { ru: "sz = ш", en: "sz = sh" },
    note: {
      ru: "Польские sz это один звук. Прочитай вслух, и слово узнаётся.",
      en: "Polish sz is one sound. Say it aloud, and you know the word.",
    },
  },
  {
    code: "de",
    word: "Wochenende",
    options: { ru: ["выходные", "вокзал", "обед"], en: ["weekend", "station", "lunch"] },
    meaning: { ru: "выходные", en: "weekend" },
    kin: { ru: "week + end", en: "week + end" },
    note: {
      ru: "Woche это неделя, Ende это конец. Немецкий складывает слова, как кубики.",
      en: "Woche is a week, Ende is the end. German builds words from blocks.",
    },
  },
  {
    code: "es",
    word: "azul",
    options: { ru: ["кислый", "старый", "синий"], en: ["sour", "old", "blue"] },
    meaning: { ru: "синий", en: "blue" },
    kin: { ru: "лазурь", en: "azure" },
    note: {
      ru: "Azul и «лазурь» выросли из одного слова.",
      en: "Azul and azure grew from the same word.",
    },
  },
];
