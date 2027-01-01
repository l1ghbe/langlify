import { ApiError } from "./api/client";
import type { createTranslator } from "./i18n";

export const MIN_PASSWORD = 8;

/** What the server said, in words. */
export function explain(error: unknown, t: ReturnType<typeof createTranslator>["t"]): string {
  const code = error instanceof ApiError ? error.code : null;
  if (code === "wrong_password")
    return t(error instanceof ApiError && error.status === 401 ? "wrongPassword" : "wrongCurrent");
  if (code === "email_taken") return t("emailTaken");
  if (code === "google_again") return t("googleAgain");
  if (code === "too_many_requests") return t("tooManyRequests");
  if (code === "too_many_failures") return t("tooManyFailures");
  return t("loadFailed");
}
