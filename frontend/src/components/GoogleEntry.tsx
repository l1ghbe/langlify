import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { explain } from "../account";
import { api, ApiError, type Me } from "../api/client";
import { googleAddress } from "../google";
import { useI18n } from "../i18n";
import { Field } from "./Field";

/** The sign and its colours belong to Google and must stay as they are. */
function GoogleSign() {
  return (
    <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function GoogleButton() {
  const { t, language } = useI18n();
  return (
    <>
      <a className="entry-google" href={googleAddress(language)}>
        <GoogleSign />
        {t("googleContinue")}
      </a>
      <p className="entry-or">{t("googleOr")}</p>
    </>
  );
}

interface Props {
  onSignedIn: (me: Me) => void;
  onBack: () => void;
}

/** The email from Google already has an account here. Its password is asked for once. */
export function GoogleJoin({ onSignedIn, onBack }: Props) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [isChecked, setIsChecked] = useState(false);
  const join = useMutation({ mutationFn: api.joinGoogle, onSuccess: onSignedIn });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsChecked(true);
    if (password && !join.isPending) join.mutate(password);
  };
  return (
    <>
      <h2 id="auth-question">{t("googleJoinTitle")}</h2>
      <p className="entry-about">{t("googleJoinAbout")}</p>
      <form className="form" noValidate onSubmit={submit}>
        <Field
          label={t("password")}
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          maxLength={128}
          required
          value={password}
          error={
            join.isError
              ? join.error instanceof ApiError && join.error.code === "wrong_password"
                ? t("wrongCurrent")
                : explain(join.error, t)
              : isChecked && !password
                ? t("passwordNeeded")
                : null
          }
          onChange={(value) => {
            setPassword(value);
            join.reset();
          }}
        />
        <button type="submit" className="entry-send" aria-disabled={join.isPending}>
          {t("signIn")}
        </button>
        <p className="entry-other">
          <button type="button" className="quiet" onClick={onBack}>
            {t("googleOtherWay")}
          </button>
        </p>
      </form>
    </>
  );
}
