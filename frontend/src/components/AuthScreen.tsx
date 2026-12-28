import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { explain, MIN_PASSWORD } from "../account";
import { api, ApiError, type Me } from "../api/client";
import { hadAccount } from "../device";
import { useI18n } from "../i18n";
import { openWithCurtain } from "../motion";
import { FIRST_NEIGHBOURS, firstName, helloTo } from "../neighbours";
import { useIsPhone } from "../phone";
import { HOME, navigate } from "../router";
import { Field } from "./Field";
import { useLanguages } from "./LanguageChoice";
import { FarRoofs, Roof, Street } from "./Street";
import { Title, widestWord } from "./Title";

const EMPTY = { name: "", email: "", password: "" };
type Values = typeof EMPTY;

/** The only screen before signing in. The address stays, so the user gets where they wanted. */
export function AuthScreen({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const { t, language } = useI18n();
  const [isKnown] = useState(hadAccount);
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
      const enter = () => {
        // A new user begins with the first question, and it is on the home screen.
        if (isNew) navigate(HOME);
        onSignedIn(me);
      };
      const door = form.current?.querySelector(".door");
      if (door) void openWithCurtain(door, t("helloName", { name: firstName(me.name) }), language, enter);
      else enter();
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
  // The keyboard of a phone hides the street, so there the form itself says hello, and every
  // right answer brings the next language.
  const isPhone = useIsPhone();
  const languages = useLanguages().data;
  const neighbours = languages?.length ? languages : FIRST_NEIGHBOURS;
  const name = isNew ? firstName(values.name) : "";
  const rightAnswers = errors.email ? 0 : errors.password ? 1 : 2;
  const hello = isPhone && name ? (neighbours[rightAnswers % neighbours.length] ?? null) : null;
  const title = hello ? helloTo(hello, name) : t(isNew ? "signUpTitle" : "signInTitle");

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

  return (
    <div className="auth" data-known={isKnown} data-named={Boolean(name)}>
      <FarRoofs />
      <div className="auth-intro">
        <Title className="auth-title" text={t("welcomeTitle")} />
        <p>{t("welcomeAbout")}</p>
      </div>
      <Street name={name} />
      {/* The fourth house of the street is yours. Every right answer lights a window. */}
      <section className="house" aria-labelledby="house-title">
        <Roof />
        <h2 id="house-title">
          <span key={hello?.code} lang={hello?.code} data-hello={Boolean(hello)} style={widestWord(title)}>
            {title}
          </span>
        </h2>
        <form ref={form} className="form" noValidate onSubmit={submit}>
          {isNew && (
            <Field
              label={t("name")}
              name="name"
              autoComplete="name"
              maxLength={60}
              required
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
            required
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
            minLength={isNew ? MIN_PASSWORD : undefined}
            maxLength={128}
            required
            value={values.password}
            hint={isNew ? t("passwordHint", { count: MIN_PASSWORD }) : undefined}
            error={isChecked ? errors.password : null}
            onChange={set("password")}
          />
          <p className="form-error" role="alert">
            {send.isError && !isTaken && explain(send.error, t)}
          </p>
          <button type="submit" className="door" aria-disabled={send.isPending}>
            {t(isNew ? "signUp" : "signIn")}
            <i aria-hidden="true" />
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
