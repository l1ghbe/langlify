import { useMutation } from "@tanstack/react-query";
import { type CSSProperties, type FormEvent, useLayoutEffect, useRef, useState } from "react";
import { api, type Exercise } from "../api/client";
import { useMeasured, widthOf } from "../fit";
import { useI18n } from "../i18n";
import { useOptionKeys } from "../optionKeys";
import { useIsPhone } from "../phone";
import { useTargetLanguage } from "../targetLanguage";
import { useWordHelp } from "../words";
import { Feedback, NextActions } from "./Answered";
import { ListenButton } from "./ListenButton";
import { Translation } from "./Translation";
import { TypedInput } from "./TypedInput";
import { WordTip } from "./WordTip";

/** An average letter of the phrase, in font sizes. */
const LETTER = 0.46;
/** The space around the letters on the block, and the narrowest block: .slot in styles.css. */
const slotWidth = (letters: number) => 0.04 + Math.max(0.52, letters + 0.1);

interface Props {
  exercise: Exercise;
  /** The word is remembered and typed, not chosen. */
  isTyped?: boolean;
  isLast: boolean;
  onNext: (isCorrect: boolean, solution: string) => void;
  onOpenRule: () => void;
}

export function EndingExercise({ exercise, isTyped = false, isLast, onNext, onOpenRule }: Props) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const help = useWordHelp();
  const slot = useRef<HTMLSpanElement>(null);
  const endings = useRef<HTMLDivElement>(null);
  /** Where the buttons were: a phone takes them away when the answer comes. */
  const places = useRef<DOMRect[]>([]);
  const [typed, setTyped] = useState("");
  // Somebody without the letters of this language on the keyboard is not stuck.
  const [isChoosing, setIsChoosing] = useState(!isTyped);
  const attempt = useMutation({ mutationFn: (ending: string) => api.answer(exercise.id, ending) });
  const result = attempt.data;
  const isWord = exercise.kind === "word";
  const isSound = exercise.kind === "sound";
  const isCorrect = result?.verdict === "correct";
  const shown = result?.accepted;

  const choose = (option: string) => {
    places.current = [...(endings.current?.children ?? [])].map((button) => button.getBoundingClientRect());
    attempt.mutate(option);
  };

  useOptionKeys(exercise.options.length, isChoosing && !result && !attempt.isPending, (index) => {
    const option = exercise.options[index];
    if (option !== undefined) choose(option);
  });

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() && !result && !attempt.isPending) attempt.mutate(typed);
  };

  // The right ending flies into the word from its own button. The movement itself is in styles.css;
  // here we only measure where it starts.
  useLayoutEffect(() => {
    if (shown === undefined || !slot.current) return;
    const from = places.current[exercise.options.indexOf(shown)];
    if (!from) return;
    const to = slot.current.getBoundingClientRect();
    const { style } = slot.current;
    style.setProperty("--from-x", `${from.x + from.width / 2 - (to.x + to.width / 2)}px`);
    style.setProperty("--from-y", `${from.y + from.height / 2 - (to.y + to.height / 2)}px`);
    style.setProperty("--from-scale", `${from.height / (to.height || 1)}`);
  }, [shown, exercise.options]);

  // The word that changes gets its own line; the rest of the phrase stays above it.
  const split = exercise.before.lastIndexOf(" ") + 1;
  const longest = Math.max(...exercise.options.map((option) => option.length));
  // Letters stand in a row, whole words one under another.
  const isStacked = isWord || (isSound && longest > 3);
  // A long start takes two lines, and whole words as answers take three. The letters are smaller
  // then, and everything stays on the screen.
  const startLetters = isStacked ? (split > 14 ? 12 : 10) : split > 9 ? 10 : 0;
  // A question or a call looks like one. A full stop would only take space.
  const after = exercise.after === "." ? "" : exercise.after;
  // The longest line that cannot be broken decides how large the letters may be. Every option is
  // measured, so the size is the same before and after the answer.
  const option = useMeasured(() => Math.max(...exercise.options.map(widthOf)));
  // A phone breaks the phrase at any space, so only the word with the gap has to fit in a line.
  // A long phrase gets smaller letters, and it takes about three lines.
  const tail = after.split(" ")[0] ?? "";
  const isPhone = useIsPhone();
  const width = useMeasured(() => {
    if (isPhone) {
      const word = widthOf(exercise.before.slice(split)) + slotWidth(option) + widthOf(tail);
      const rest = `${exercise.before.slice(0, split)}${after.slice(tail.length)}`;
      return Math.max(word, (word + widthOf(rest)) / 2.6, ...rest.split(" ").map(widthOf));
    }
    return Math.max(
      widthOf(exercise.before.slice(split)) + slotWidth(option) + widthOf(after),
      startLetters * LETTER,
      ...exercise.before.slice(0, split).split(" ").map(widthOf),
    );
  });

  return (
    <section className="exercise">
      <div className="phrase-side">
        <Translation exercise={exercise} isAnswered={Boolean(result)} />
        <h1 {...help} className="phrase" lang={language} style={{ "--width": width, "--slot": option } as CSSProperties}>
          <span className="line line-start">{exercise.before.slice(0, split)}</span>
          <span className="line">
            <span className="line-word">
              {exercise.before.slice(split)}
              <span
                ref={slot}
                className={result ? `slot slot-filled ${isCorrect ? "slot-right" : "slot-calm"}` : "slot"}
              >
                {shown === "" ? "–" : shown ?? <span aria-label={t(isWord ? "emptyWord" : "emptyEnding")}>?</span>}
              </span>
              {tail}
            </span>
            {after.slice(tail.length)}
          </span>
        </h1>
        <WordTip />
        {/* After the answer the same button stands next to "Next". */}
        {exercise.say && !result && <ListenButton text={exercise.say} />}
      </div>

      <div className="answer-side" data-answer={result && (result.verdict === "correct" ? "right" : "wrong")}>
        <Feedback
          result={result}
          isError={attempt.isError}
          task={t(
            isSound ? "chooseAnswer" : !isChoosing ? "typeWord" : isWord ? "chooseWord" : "chooseEnding",
          )}
          wrong={t(isSound ? "wrongSound" : isWord ? "wrongWord" : "wrong")}
        />

        {!isChoosing && (
          <form className="typed" onSubmit={send}>
            <TypedInput
              // The only thing to do on this screen is to type.
              autoFocus
              aria-label={t("typeWord")}
              maxLength={100}
              value={typed}
              disabled={Boolean(result)}
              data-wrong={result && !isCorrect}
              onChange={setTyped}
            />
            {!result && (
              <>
                <button type="submit" className="primary" disabled={!typed.trim() || attempt.isPending}>
                  {t("check")}
                </button>
                <button type="button" className="secondary" onClick={() => setIsChoosing(true)}>
                  {t("showOptions")}
                </button>
              </>
            )}
          </form>
        )}

        {isChoosing && <div className={isStacked ? "endings endings-words" : "endings"} ref={endings} style={{ "--width": option } as CSSProperties}>
          {exercise.options.map((ending, index) => (
            <button
              key={ending}
              type="button"
              lang={language}
              // "–" alone says nothing to a screen reader.
              aria-label={ending || t("storyNoEnding")}
              className="ending"
              data-key={index + 1}
              aria-keyshortcuts={String(index + 1)}
              aria-pressed={attempt.variables === ending && !attempt.isError}
              data-result={result && (ending === shown ? "right" : attempt.variables === ending ? "wrong" : "other")}
              disabled={attempt.isPending || Boolean(result)}
              onClick={() => choose(ending)}
            >
              {ending || "–"}
            </button>
          ))}
        </div>}

        <NextActions
          exercise={exercise}
          result={result}
          isLast={isLast}
          onNext={onNext}
          onOpenRule={onOpenRule}
        />
      </div>
    </section>
  );
}
