import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import type { LearnedLanguage } from "../api/client";
import { useI18n } from "../i18n";
import { isMotionOn, swell } from "../motion";
import { TRY_WORDS } from "../tryWords";
import { Flag } from "./Flag";

interface Props {
  languages: LearnedLanguage[];
  /** The visitor has tried all words and wants an account. */
  onStart: () => void;
}

/** The app itself in one minute, before anybody has to sign up. Nothing is saved or sent. */
export function TryIt({ languages, onStart }: Props) {
  const { t, language } = useI18n();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const word = useRef<HTMLParagraphElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const hasMoved = useRef(false);

  const item = TRY_WORDS[index]!;
  /** undefined: not answered yet. */
  const isRight = answers[item.code];
  const isAnswered = isRight !== undefined;
  const nextIndex = TRY_WORDS.findIndex(({ code }) => answers[code] === undefined);

  useLayoutEffect(() => {
    if (word.current && isMotionOn()) return swell(word.current);
  }, [index]);

  // The pressed button is gone, so the keyboard goes on from the one that has replaced it.
  useLayoutEffect(() => {
    if (!hasMoved.current) return;
    (isAnswered ? next : first).current?.focus({ preventScroll: true });
  }, [index, isAnswered]);

  const open = (place: number) => {
    hasMoved.current = false;
    setIndex(place);
  };
  const choose = (option: string) => {
    hasMoved.current = true;
    setAnswers({ ...answers, [item.code]: option === item.meaning[language] });
  };
  const goOn = () => {
    if (nextIndex < 0) return onStart();
    hasMoved.current = true;
    setIndex(nextIndex);
  };

  return (
    <section className="try" aria-labelledby="try-title">
      <h1 id="try-title">{t("tryTitle")}</h1>
      <div className="try-languages" role="group" aria-label={t("tryLanguages")}>
        {TRY_WORDS.map(({ code }, place) => {
          const learned = languages.find((one) => one.code === code);
          if (!learned) return null;
          return (
            <button
              key={code}
              type="button"
              aria-pressed={place === index}
              onClick={() => open(place)}
            >
              <Flag flag={learned.flag} />
              {learned.title[language]}
            </button>
          );
        })}
      </div>

      <p
        ref={word}
        className="try-word"
        lang={item.code}
        style={{ "--letters": Math.max(item.word.length, 5) } as CSSProperties}
      >
        <span className="visually-hidden">{item.word}</span>
        <span aria-hidden="true">
          {[...item.word].map((letter, place) => (
            // oxlint-disable-next-line react/no-array-index-key -- the same letter comes twice
            <span key={`${index}-${place}`} className="letter" data-letter={letter}>
              {letter}
            </span>
          ))}
        </span>
      </p>

      <div className="try-answer" aria-live="polite">
        {isAnswered ? (
          <div key="answer" className="try-result">
            <p className="try-verdict">
              {t(isRight ? "tryRight" : "tryWrong", { meaning: item.meaning[language] })}
            </p>
            <p className="try-kin">{item.kin[language]}</p>
            <p className="try-note">{item.note[language]}</p>
            <button ref={next} type="button" className="try-next" onClick={goOn}>
              {t(nextIndex < 0 ? "tryStart" : "tryNext")}
            </button>
          </div>
        ) : (
          <div key="question">
            <p className="try-question">{t("tryQuestion")}</p>
            <div className="try-options">
              {item.options[language].map((option, place) => (
                <button
                  key={option}
                  ref={place === 0 ? first : undefined}
                  type="button"
                  onClick={() => choose(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
