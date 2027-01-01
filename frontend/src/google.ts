import type { Language } from "./i18n";

/** What the server adds to the address when Google did not open the account at once. */
const ANSWERS = ["password", "cancelled", "unconfirmed", "taken", "failed"] as const;
export type GoogleAnswer = (typeof ANSWERS)[number];

export function googleAnswer(): GoogleAnswer | null {
  const said = new URLSearchParams(location.search).get("google");
  return ANSWERS.find((answer) => answer === said) ?? null;
}

/** The answer is for one time: after a reload the screen is an ordinary one again. */
export function forgetGoogleAnswer() {
  if (googleAnswer()) history.replaceState(history.state, "", location.pathname);
}

/** A page of the server, not a request: it sends the browser on to Google. */
export const googleAddress = (language: Language) =>
  `/api/auth/google?${new URLSearchParams({ language, to: location.pathname })}`;
