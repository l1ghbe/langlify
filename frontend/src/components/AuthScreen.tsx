import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { explain, MIN_PASSWORD } from "../account";
import { api, ApiError, type Me } from "../api/client";
import { hadAccount } from "../device";
import { forgetGoogleAnswer, type GoogleAnswer, googleAnswer } from "../google";
import { useI18n } from "../i18n";
import { FIRST_LANGUAGES, firstName, helloTo } from "../greetings";
import { flowFrom, openWithCurtain, setMotion, useMotion } from "../motion";
import { HOME, navigate } from "../router";
import { Field } from "./Field";
import { GoogleButton, GoogleJoin } from "./GoogleEntry";
import { useLanguages } from "./LanguageChoice";
import { LanguageRow } from "./LanguageRow";
import { LetterCloud } from "./LetterCloud";
import "../auth.css";

const EMPTY = { name: "", email: "", password: "" };
type Values = typeof EMPTY;

const ANSWER_TEXTS = {
  cancelled: "googleCancelled",
  unconfirmed: "googleUnconfirmed",
  taken: "googleTaken",
  failed: "googleFailed",
} as const satisfies Record<Exclude<GoogleAnswer, "password">, string>;

/** Every greeting stays for so long. A pressed language stays longer, to be read in peace. */
const READING = 3000;
const PRESSED = 9000;

/** The only screen before signing in. The address stays, so the user gets where they wanted. */
export function AuthScreen({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const { t, language } = useI18n();
  const [isKnown] = useState(hadAccount);
  const form = useRef<HTMLFormElement>(null);
  const entry = useRef<HTMLElement>(null);
  /** Moves the parts of the form from their old places after sign-in and sign-up have changed. */
  const flow = useRef<(() => void) | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [isNew, setIsNew] = useState(!isKnown);
  const [values, setValues] = useState<Values>(EMPTY);
  const [isChecked, setIsChecked] = useState(false);
  /** A field is checked after the visitor has left it, not while it is being filled in. */
  const [left, setLeft] = useState<Partial<Record<keyof Values, boolean>>>({});

  const hasGoogle = useQuery({ queryKey: ["app"], queryFn: api.app }).data?.has_google;
  const [answer, setAnswer] = useState(googleAnswer);
  useEffect(forgetGoogleAnswer, []);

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
  const [time, setTime] = useState(READING);
  const [isHeld, setIsHeld] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const hasMotion = useMotion();
  const isPlaying = hasMotion && !isPaused;
  const current = spoken[place % spoken.length]!;
  const hello = helloTo(current, name);

  // Round and round, through as many languages as the server has.
  useEffect(() => {
    if (!isPlaying || isHeld || spoken.length < 2) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setTime(READING);
      setPlace((place + 1) % spoken.length);
    }, time);
    // Every typed letter starts the time again, so nothing changes under the hands.
    return () => clearInterval(timer);
  }, [place, time, isHeld, isPlaying, name, spoken.length]);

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
    if (!wrong) return send.mutate(values);
    form.current?.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus();
  };

  useLayoutEffect(() => {
    flow.current?.();
    flow.current = null;
  }, [isNew]);

  const change = (toNew: boolean) => {
    setAnswer(null);
    if (entry.current) flow.current = flowFrom(entry.current);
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
        <LanguageRow
          label={t("welcomeLanguages")}
          languages={spoken}
          current={current.code}
          onHold={setIsHeld}
          onChange={(index) => {
            setTime(PRESSED);
            setPlace(index);
          }}
        />
        {/* The system may ask for less motion, and then the word stands still. Here it can be started. */}
        <button
          type="button"
          className="auth-motion"
          onClick={() => {
            setIsPaused(isPlaying);
            if (isPlaying) return;
            setMotion("on");
            setTime(READING);
            // The answer to the click is seen at once.
            setPlace((place + 1) % spoken.length);
          }}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">
            <path d={isPlaying ? "M3 2h4v12H3zM9 2h4v12H9z" : "M4 1.5v13l10-6.5z"} />
          </svg>
          {t(isPlaying ? "motionPause" : "motionStart")}
        </button>
      </section>
      <section className="entry" ref={entry} aria-labelledby="auth-question">
        {answer === "password" ? (
          <GoogleJoin onSignedIn={onSignedIn} onBack={() => setAnswer(null)} />
        ) : (
          <>
            <h2 id="auth-question">{t(isNew ? "signUpTitle" : "signInTitle")}</h2>
            <p className="entry-about">{t(isNew ? "welcomeAbout" : "welcomeBack")}</p>
            {answer && (
              <p className="entry-answer" role="alert">
                {t(ANSWER_TEXTS[answer])}
              </p>
            )}
            {hasGoogle && <GoogleButton />}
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
          </>
        )}
      </section>
    </div>
  );
}
