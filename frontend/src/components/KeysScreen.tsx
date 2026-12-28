import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { api, type FoundKey, type KeyPair, type LanguageKey } from "../api/client";
import { useI18n } from "../i18n";
import { burst } from "../motion";
import { HOME, Link } from "../router";
import { playSound } from "../sound";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { MarkedText } from "./MarkedText";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

/** For styles.css: the longest line, without the brackets around the marks. */
const fit = (...lines: string[]) =>
  ({ "--letters": Math.max(...lines.map((line) => line.replace(/[[\]]/g, "").length)) }) as CSSProperties;

function Pair({ pair, known }: { pair: KeyPair; known: string }) {
  return (
    <>
      <MarkedText text={pair.word} />
      <span className="key-meaning">
        <span aria-hidden="true">= </span>
        <MarkedText text={pair.meaning} lang={known} />
      </span>
    </>
  );
}

interface KeyGameProps {
  item: LanguageKey;
  known: string;
  /** The next key to find. None: all of them are found. */
  next: LanguageKey | undefined;
  onFound: (code: string, found: FoundKey) => void;
  onNext: (code: string) => void;
}

/** Three pairs, a guess, and only then the rule. */
function KeyGame({ item, known, next, onFound, onNext }: KeyGameProps) {
  const { t } = useI18n();
  const answers = useRef<HTMLDivElement>(null);
  const reason = useRef<HTMLDivElement>(null);
  const guess = useMutation({
    mutationFn: (answer: string) => api.guessKey(item.code, answer),
    onSuccess: (result) => {
      playSound(result.is_right ? "right" : "wrong");
      onFound(item.code, result.found);
    },
  });
  const { found } = item;
  const lines = item.pairs.flatMap(({ word, meaning }) => [word, `= ${meaning}`]);
  const isAnswered = guess.isSuccess;
  const isRight = guess.data?.is_right;
  useEffect(() => {
    if (!isAnswered) return;
    reason.current?.focus({ preventScroll: true });
    reason.current?.scrollIntoView?.({ block: "nearest" });
    if (!isRight) return;
    // Only now everything stands where it stays: the rule has appeared, and the page has moved to it.
    const pressed = answers.current?.querySelector('[aria-pressed="true"]');
    const isSeen = pressed && pressed.getBoundingClientRect().top >= 0;
    burst(isSeen ? pressed : (reason.current?.querySelector(".key-verdict") ?? null));
  }, [isAnswered, isRight]);

  return (
    <div className="key-game">
      <div className="key-side">
        <ol className="key-pairs" style={fit(...lines)}>
          {item.pairs.map((pair) => (
            <li key={pair.word}>
              <Pair pair={pair} known={known} />
            </li>
          ))}
        </ol>
      </div>
      <div className="key-guess">
        <p>{t("keyQuestion")}</p>
        <p className="key-word" style={fit(item.word)}>
          <MarkedText text={item.word} />
        </p>
        <div ref={answers} className="key-options">
          {item.options.map((option) => (
            <button
              key={option}
              type="button"
              lang={known}
              aria-pressed={guess.variables === option && !guess.isError}
              data-result={found && (found.answer === option ? "right" : guess.variables === option ? "wrong" : "other")}
              disabled={guess.isPending || found !== null}
              onClick={() => guess.mutate(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {guess.isError && (
          <p className="exam-notice" role="alert">
            {t("examCheckFailed")}
          </p>
        )}
      </div>
      {found && (
        <div ref={reason} className="key-rule" tabIndex={-1}>
          {guess.data && (
            <p className="key-verdict" role="status">
              {guess.data.is_right ? t("keyRight") : t("keyWrong", { answer: found.answer })}
            </p>
          )}
          <h2>{found.title}</h2>
          <p>{found.rule}</p>
          <h3>{t("keyOpens")}</h3>
          <ul className="key-opens">
            {found.opens.map((pair) => (
              <li key={pair.word}>
                <Pair pair={pair} known={known} />
              </li>
            ))}
          </ul>
          <h3>{t("keyExceptions")}</h3>
          <p className="key-limit">{found.limit}</p>
          {found.exceptions.length > 0 && (
            <ul className="key-opens key-exceptions">
              {found.exceptions.map((pair) => (
                <li key={pair.word}>
                  <Pair pair={pair} known={known} />
                </li>
              ))}
            </ul>
          )}
          {next ? (
            <button type="button" className="primary" onClick={() => onNext(next.code)}>
              {t("keyNext")}
            </button>
          ) : (
            <Link className="primary" href={HOME}>
              {t("keysDone")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function Keys({ keys, known }: { keys: LanguageKey[]; known: string }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(() => (keys.find((item) => !item.found) ?? keys[0])?.code);
  const index = Math.max(0, keys.findIndex((item) => item.code === open));
  const current = keys[index];
  if (!current) return null;
  // The nearest one after this, or one that was skipped.
  const next = [...keys.slice(index + 1), ...keys.slice(0, index)].find((item) => !item.found);
  const goTo = (code: string) => {
    setOpen(code);
    window.scrollTo({ top: 0 });
  };
  return (
    <section className="map keys" aria-labelledby="screen-title">
      <BackLink href={HOME} title={t("myWay")} />
      <Title id="screen-title" className="screen-title" text={t("keys")} />
      <p className="screen-about">{t("keysAbout")}</p>
      <div className="key-shelf" role="group" aria-label={t("keys")}>
        {keys.map((item, place) => (
          <button
            key={item.code}
            type="button"
            aria-pressed={item === current}
            aria-label={
              item.found
                ? item.found.title
                : t("keyHidden", { count: place + 1, total: keys.length })
            }
            data-found={item.found !== null}
            onClick={() => setOpen(item.code)}
          >
            <span lang={language}>{item.found?.sign ?? "?"}</span>
          </button>
        ))}
      </div>
      <KeyGame
        key={current.code}
        item={current}
        known={known}
        next={next}
        onNext={goTo}
        onFound={(code, found) =>
          queryClient.setQueryData<LanguageKey[]>(["keys", known], (old) =>
            old?.map((item) => (item.code === code ? { ...item, found } : item)),
          )
        }
      />
    </section>
  );
}

/** Patterns that open many words at once. `known`: the language that the user already has. */
export function KeysScreen({ known }: { known: string }) {
  const { t } = useI18n();
  const query = useQuery({ queryKey: ["keys", known], queryFn: api.keys });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;
  return <Keys keys={query.data} known={known} />;
}
