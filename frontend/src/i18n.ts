import { createContext, useContext } from "react";
import en from "./locales/en.json";
import ru from "./locales/ru.json";

export type Language = "ru" | "en";
type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
type Messages = typeof en;
type KeysOf<Value> = {
  [Key in keyof Messages]: Messages[Key] extends Value ? Key : never;
}[keyof Messages];

const messages: Record<Language, Record<keyof Messages, string | Plural>> = { en, ru };

export function createTranslator(language: Language) {
  const rules = new Intl.PluralRules(language);
  return {
    language,
    t: (key: KeysOf<string>, values: Record<string, number | string> = {}) =>
      Object.entries(values).reduce(
        (text, [name, value]) => text.replace(`{${name}}`, () => String(value)),
        messages[language][key] as string,
      ),
    /** Russian needs three forms: 1 фраза, 2 фразы, 5 фраз. */
    plural: (key: KeysOf<Plural>, count: number) => {
      const forms = messages[language][key] as Plural;
      return (forms[rules.select(count)] ?? forms.other).replace("{count}", String(count));
    },
  };
}

export const I18nContext = createContext(createTranslator("ru"));
export const useI18n = () => useContext(I18nContext);
