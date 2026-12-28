import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { explain, MIN_PASSWORD } from "../account";
import { api, ApiError, type Me } from "../api/client";
import { hadAccount } from "../device";
import { useI18n } from "../i18n";
import { FIRST_LANGUAGES, firstName, helloTo } from "../greetings";
import { isMotionOn, openWithCurtain } from "../motion";
import { HOME, navigate } from "../router";
import { Field } from "./Field";
import { useLanguages } from "./LanguageChoice";
import { LetterCloud } from "./LetterCloud";
import "../auth.css";

const EMPTY = { name: "", email: "", password: "" };
type Values = typeof EMPTY;

/** The greetings change by themselves this many times. Then the screen rests. */
const TURNS = 7;
const READING = 4200;

/** The only screen before signing in. The address stays, so the user gets where they wanted. */
export function AuthScreen({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const { t, language } = useI18n();
  const [isKnown] = useState(hadAccount);
  const form = useRef<HTMLFormElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [isNew, setIsNew] = useState(!isKnown);
  const [values, setValues] = useState<Values>(EMPTY);
  const [isChecked, setIsChecked] = useState(false);
  /** A field is checked after the visitor has left it, not while it is being filled in. */
  const [left, setLeft] = useState<Partial<Record<keyof Values, boolean>>>({});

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
      const button = form.current?.querySelector(".entry-send");
      if (button) void openWithCurtain(button, t("helloName", { name: firstName(me.name) }), language, enter);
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
  const languages = useLanguages().data;
  const spoken = languages?.length ? languages : FIRST_LANGUAGES;
  const name = isNew ? firstName(values.name) : "";

  const [place, setPlace] = useState(0);
  const [turns, setTurns] = useState(TURNS);
  const current = spoken[place % spoken.length]!;
  const hello = helloTo(current, name);

  useEffect(() => {
    if (!isMotionOn() || turns <= 0) return;
    const timer = setTimeout(() => {
      setTurns(turns - 1);
      setPlace((place + 1) % spoken.length);
    }, READING);
    // Every typed letter starts the time again, so nothing changes under the hands.
    return () => clearTimeout(timer);
  }, [place, turns, name, spoken.length]);

  const isTaken = send.error instanceof ApiError && send.error.code === "email_taken";

  const set = (key: keyof Values) => (value: string) => {
    setValues({ ...values, [key]: value });
    if (send.isError) send.reset();
  };

  const typeName = (value: string) => {
    set("name")(value);
    // The new name is greeted in every language once.
    setTurns(Math.max(turns, spoken.length));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (send.isPending) return;
    setIsChecked(true);
    const wrong = (Object.keys(errors) as (keyof Values)[]).find((key) => errors[key]);
    if (!wrong) return send.mutate(values);
    form.current?.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus();
  };

  const change = (toNew: boolean) => {
    setIsNew(toNew);
    setIsChecked(false);
    setLeft({});
    send.reset();
  };

  return (
    <div className="auth" data-known={isKnown}>
      <section className="auth-scene">
        <LetterCloud text={hello} lang={current.code} stage={stage} />
        <h1>{t("welcomeTitle")}</h1>
        <div className="auth-stage" ref={stage}>
          <span className="visually-hidden" lang={current.code}>
            {hello}
          </span>
        </div>
        <ul className="auth-languages" aria-label={t("welcomeLanguages")}>
          {spoken.map((one, index) => (
            <li key={one.code}>
              <button
                type="button"
                lang={one.code}
                aria-pressed={one === current}
                onClick={() => {
                  setTurns(0);
                  setPlace(index);
                }}
              >
                {one.name}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="entry" aria-labelledby="auth-question">
        <h2 id="auth-question">{t(isNew ? "signUpTitle" : "signInTitle")}</h2>
        <p className="entry-about">{t(isNew ? "welcomeAbout" : "welcomeBack")}</p>
        <form
          ref={form}
          className="form"
          noValidate
          onSubmit={submit}
          onBlur={({ target }) => {
            const key = target.getAttribute("name") as keyof Values | null;
            if (key && values[key]) setLeft({ ...left, [key]: true });
          }}
        >
          {isNew && (
            <Field
              label={t("name")}
              name="name"
              autoComplete="name"
              maxLength={60}
              required
              value={values.name}
              error={isChecked || left.name ? errors.name : null}
              onChange={typeName}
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
            error={isTaken ? t("emailTaken") : isChecked || left.email ? errors.email : null}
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
            error={isChecked || left.password ? errors.password : null}
            onChange={set("password")}
          />
          <p className="form-error" role="alert">
            {send.isError && !isTaken && explain(send.error, t)}
          </p>
          <button type="submit" className="entry-send" aria-disabled={send.isPending}>
            {t(isNew ? "signUp" : "signIn")}
          </button>
          <p className="entry-other">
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
