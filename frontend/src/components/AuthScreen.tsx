import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { explain, MIN_PASSWORD } from "../account";
import { api, ApiError, type Me } from "../api/client";
import { hadAccount } from "../device";
import { useI18n } from "../i18n";
import { FIRST_LANGUAGES, firstName, helloTo, PHRASES } from "../greetings";
import type { Mouth as Engine } from "../mouth";
import { isMotionOn, openWithCurtain } from "../motion";
import { HOME, navigate } from "../router";
import { Field } from "./Field";
import { useLanguages } from "./LanguageChoice";
import { type Line, Mouth, Said } from "./Mouth";
import { Title } from "./Title";
import "../auth.css";

const EMPTY = { name: "", email: "", password: "" };
type Values = typeof EMPTY;

/** The mouth goes through the greetings by itself this many times, and then waits to be pressed. */
const ROUNDS = 2;
const REST = 3400;

/** The only screen before signing in. The address stays, so the user gets where they wanted. */
export function AuthScreen({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const { t, language } = useI18n();
  const [isKnown] = useState(hadAccount);
  const form = useRef<HTMLFormElement>(null);
  const box = useRef<HTMLElement>(null);
  const mouth = useRef<Engine>(null);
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
      if (!box.current) return enter();
      mouth.current?.gape();
      void openWithCurtain(box.current, t("helloName", { name: firstName(me.name) }), language, enter, "mouth");
    },
    onError: () => complain(),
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

  // All greetings come first, then the phrases, one of each language at a time.
  const lines = [
    ...spoken.map((one) => ({ text: helloTo(one, name), lang: one.code, caption: one.name })),
    ...[0, 1].flatMap((round) =>
      spoken.flatMap(({ code }) => {
        const phrase = PHRASES[code]?.[round];
        return phrase ? [{ text: phrase.text, lang: code, caption: phrase.meaning[language] }] : [];
      }),
    ),
  ];
  const [turn, setTurn] = useState(0);
  const [round, setRound] = useState({ left: ROUNDS * FIRST_LANGUAGES.length, isTyping: false });
  const [said, setSaid] = useState<Line>({ ...lines[0]!, turn: 0 });
  const [isSecret, setIsSecret] = useState(false);
  const isFirst = useRef(true);

  const say = (next: number) => {
    const line = lines[next % lines.length]!;
    setTurn(next % lines.length);
    setSaid({ ...line, turn: said.turn + 1 });
    mouth.current?.say(line.text);
  };

  // The first word comes when the mouth has opened.
  useEffect(() => {
    if (!isMotionOn()) return;
    const timer = setTimeout(() => {
      isFirst.current = false;
      say(0);
    }, 900);
    return () => clearTimeout(timer);
  }, []);

  // A visitor who writes the name is greeted after the last letter. Then the next language follows.
  useEffect(() => {
    if (isSecret || isFirst.current || round.left <= 0 || document.hidden) return;
    const timer = setTimeout(
      () => {
        setRound({ left: round.left - 1, isTyping: false });
        say((turn + 1) % spoken.length);
      },
      round.isTyping ? 420 : REST,
    );
    return () => clearTimeout(timer);
  });

  const typeName = (value: string) => {
    set("name")(value);
    if (value.length > values.name.length) mouth.current?.repeat(value.at(-1)!);
    if (isMotionOn()) setRound({ left: spoken.length, isTyping: true });
    else if (firstName(value) !== name) setSaid({ ...said, text: helloTo(spoken[0]!, firstName(value)) });
  };

  const focus = (isPassword: boolean) => {
    setIsSecret(isPassword);
    mouth.current?.feel(isPassword ? "sealed" : "relaxed");
  };
  const complain = () => {
    mouth.current?.feel("upset");
    setTimeout(() => mouth.current?.feel(document.activeElement?.getAttribute("name") === "password" ? "sealed" : "relaxed"), 1300);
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
    if (!wrong) return send.mutate(values);
    form.current?.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus();
    complain();
  };

  const change = (toNew: boolean) => {
    setIsNew(toNew);
    setIsChecked(false);
    send.reset();
  };

  return (
    <div className="auth" data-known={isKnown}>
      <div className="auth-words">
        <Title className="auth-title" text={t("welcomeTitle")} />
        <p className="auth-about">{t("welcomeAbout")}</p>
        <Said line={said} mouth={box} />
      </div>
      <Mouth
        ref={mouth}
        box={box}
        labelledBy="auth-question"
        label={t("mouth")}
        onPress={() => {
          setRound({ left: 0, isTyping: false });
          say(turn + 1);
        }}
      >
        <h2 id="auth-question">{t(isNew ? "signUpTitle" : "signInTitle")}</h2>
        <form
          ref={form}
          className="form"
          noValidate
          onSubmit={submit}
          onFocus={({ target }) => focus((target as Element).getAttribute("name") === "password")}
          onBlur={() => focus(false)}
        >
          {isNew && (
            <Field
              label={t("name")}
              name="name"
              autoComplete="name"
              maxLength={60}
              required
              value={values.name}
              error={isChecked ? errors.name : null}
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
          <button type="submit" className="auth-send" aria-disabled={send.isPending}>
            {t(isNew ? "signUp" : "signIn")}
          </button>
          <p className="auth-other">
            {t(isNew ? "haveAccount" : "noAccount")}{" "}
            <button type="button" className="quiet" onClick={() => change(!isNew)}>
              {t(isNew ? "signIn" : "signUp")}
            </button>
          </p>
        </form>
      </Mouth>
    </div>
  );
}
