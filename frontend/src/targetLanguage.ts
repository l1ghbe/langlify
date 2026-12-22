import { createContext, useContext } from "react";

/** The language being learned, for the `lang` attribute: screen readers choose the voice by it. */
export const TargetLanguageContext = createContext<string | undefined>(undefined);
export const useTargetLanguage = () => useContext(TargetLanguageContext);

/** Letters of that language that a usual keyboard does not have. */
export const LettersContext = createContext("");
export const useLetters = () => useContext(LettersContext);
