import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { explain, MIN_PASSWORD } from "../account";
import { api, ApiError, type Me } from "../api/client";
import { hadAccount } from "../device";
import { useI18n } from "../i18n";
import { HOME, navigate } from "../router";
import { Field } from "./Field";
import { useLanguages } from "./LanguageChoice";
import { TryIt } from "./TryIt";

const EMPTY = { name: "", email: "", password: "" };
type Values = typeof EMPTY;

/** The only screen before signing in. The address stays, so the user gets where they wanted. */
export function AuthScreen({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const { t, language } = useI18n();
  const [isKnown] = useState(hadAccount);
  const languages = useLanguages().data ?? [];
  const form = useRef<HTMLFormElement>(null);
  const [isNew, setIsNew] = useState(!isKnown);
  const [values, setValues] = useState<Values>(EMPTY);
  const [isChecked, setIsChecked] = useState(false);

  const send = useMutation({
    mutationFn: ({ name, email, password }: Values) =>
      isNew
        ? api.signUp({ name, email, password, base_language: language })
        : api.signIn({ email, password }),
    onSuccess: (me) => {
      // A new user begins with the first question, and it is on the home screen.
      if (isNew) navigate(HOME);
      onSignedIn(me);
    },
  });

  const errors = {
    name: isNew && !values.name.trim() ? t("nameNeeded") : null,
    email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim()) ? null : t("emailNeeded"),
    password: !values.password
      ? t("passwordNeeded")
      : isNew && values.password.length < MIN_PASSWORD
        ? t("passwordShort", { count: MIN_PASSWORD })
        : null,
  };
  const isTaken = send.error instanceof ApiError && send.error.code === "email_taken";

  const set = (key: keyof Values) => (value: string) => {
    setValues({ ...values, [key]: value });
    if (send.isError) send.reset();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (send.isPending) return;
    setIsChecked(true);
    const wrong = (Object.keys(errors) as (keyof Values)[]).find((key) => errors[key]);
    if (wrong) form.current?.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus();
    else send.mutate(values);
  };

  const change = (toNew: boolean) => {
    setIsNew(toNew);
    setIsChecked(false);
    send.reset();
  };

  const start = () => {
    change(true);
    // The name field may not be on the page yet.
    requestAnimationFrame(() => form.current?.querySelector("input")?.focus());
  };

  return (
    // On a phone one is above the other: a new visitor tries first, others get the form at once.
    <div className="auth" data-known={isKnown}>
      <TryIt languages={languages} onStart={start} />
      <section className="auth-account" aria-labelledby="auth-title">
        <h2 id="auth-title">{t(isNew ? "signUpTitle" : "signInTitle")}</h2>
        <p>{t(isNew ? "signUpAbout" : "signInAbout")}</p>
      <form ref={form} className="form" noValidate onSubmit={submit}>
        {isNew && (
          <Field
            label={t("name")}
            name="name"
            autoComplete="name"
            maxLength={60}
            value={values.name}
            error={isChecked ? errors.name : null}
            onChange={set("name")}
          />
        )}
        <Field
          label={t("email")}
          name="email"
          type="email"
          autoComplete={isNew ? "email" : "username"}
          maxLength={254}
          value={values.email}
          error={isTaken ? t("emailTaken") : isChecked ? errors.email : null}
          onChange={set("email")}
        />
        <Field
          key={isNew ? "new" : "current"}
          label={t("password")}
          name="password"
          type="password"
          autoComplete={isNew ? "new-password" : "current-password"}
          maxLength={128}
          value={values.password}
          hint={isNew ? t("passwordHint", { count: MIN_PASSWORD }) : undefined}
          error={isChecked ? errors.password : null}
          onChange={set("password")}
        />
        <p className="form-error" role="alert">
          {send.isError && !isTaken && explain(send.error, t)}
        </p>
        <button type="submit" className="primary" aria-disabled={send.isPending}>
          {t(isNew ? "signUp" : "signIn")}
        </button>
        <p className="auth-other">
          {t(isNew ? "haveAccount" : "noAccount")}{" "}
          <button type="button" className="quiet" onClick={() => change(!isNew)}>
            {t(isNew ? "signIn" : "signUp")}
          </button>
        </p>
      </form>
      </section>
    </div>
  );
}
