import type { SelectOption } from "./components/Select";
import type { Language } from "./i18n";

export const LANGUAGES: SelectOption<Language>[] = [
  { value: "ru", name: "Русский", lang: "ru" },
  { value: "en", name: "English", lang: "en" },
];

/** Until the user is known, the browser tells which language is easier to read. */
export function guessLanguage(): Language {
  return /^(ru|uk|be|kk)\b/.test(navigator.language) ? "ru" : "en";
}
