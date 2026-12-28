import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { api, type HomeData, type Story, type StoryCard, type StoryStep } from "../api/client";
import { useI18n } from "../i18n";
import { storiesPath } from "../map";
import { useOptionKeys } from "../optionKeys";
import { codePath, Link } from "../router";
import { playSound } from "../sound";
import { useTargetLanguage } from "../targetLanguage";
import { useWordHelp } from "../words";
import { BackLink } from "./BackLink";
import { ListenButton } from "./ListenButton";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";
import { TypedInput } from "./TypedInput";
import { WordTip } from "./WordTip";

/** The tab with all stories. */
export function Stories({ stories }: { stories: StoryCard[] }) {
  const { t } = useI18n();
  return (
    <section className="map" aria-labelledby="screen-title">
      <Title id="screen-title" className="screen-title" text={t("stories")} />
      <p className="screen-about">{t("storiesAbout")}</p>
      <ul className="topics">
        {stories.map((story) => (
          <li key={story.code}>
            <Link
              className="topic-item story-item"
              href={codePath(story.code)}
              opens={{ name: story.title }}
            >
              <span className="story-title">{story.title}</span>
              <span className="topic-state">
                {story.step > 0 && story.step < story.total
                  ? t("storyStep", { count: story.step, total: story.total })
                  : story.is_completed && t("storyRead")}
              </span>
              <span className="topic-question">{story.about}</span>
              <span className="topic-levels">
                <span className="level-chip">{story.level}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Phrase({ step, isNow }: { step: StoryStep; isNow: boolean }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const help = useWordHelp();
  const isMine = step.kind === "answer";
  const speaker = isMine ? t("storyYou") : step.speaker;
  return (
    <li className="story-line" data-by={isMine ? "me" : step.speaker ? "other" : "story"} data-now={isNow}>
      {speaker && (
        <span className="story-speaker" lang={isMine ? undefined : language}>
          {speaker}
        </span>
      )}
      <span {...help} className="story-text" lang={language}>
        {step.text}
      </span>
      <span className="story-translation">{step.translation}</span>
      {step.text && <ListenButton text={step.text} />}
    </li>
  );
}

interface AnswerProps {
  code: string;
  number: number;
  step: StoryStep;
  onDone: (text: string) => void;
}

function Answer({ code, number, step, onDone }: AnswerProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const [typed, setTyped] = useState("");
  const next = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const attempt = useMutation({ mutationFn: (text: string) => api.answerStory(code, number, text) });
  const result = attempt.data;
  useOptionKeys(step.options.length, !result && !attempt.isPending, (index) => {
    const option = step.options[index];
    if (option !== undefined) attempt.mutate(option);
  });
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() && !result) attempt.mutate(typed);
  };
  useEffect(() => {
    if (!result) return;
    playSound(result.verdict === "correct" ? "right" : "wrong");
    next.current?.focus({ preventScroll: true });
    // The reason has pushed the button down. The bottom margin is in styles.css.
    next.current?.scrollIntoView?.({ block: "nearest" });
  }, [result]);
  // The word can be typed at once.
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  const right = result?.text.slice(step.before.length, result.text.length - step.after.length);

  return (
    <div className="story-answer">
      <p className="story-prompt">{step.prompt}</p>
      <p className="story-mine" lang={language}>
        {step.before}
        <span className="mark" data-empty={right === undefined || right === ""}>
          {right === undefined ? "?" : right || "–"}
        </span>
        {step.after}
      </p>
      {step.options.length > 0 ? (
        <div
          className="story-options"
          // Longer than an ending: a whole word needs a wider button.
          data-words={step.options.some((option) => option.length > 5)}
        >
          {step.options.map((option, index) => (
            <button
              key={option}
              type="button"
              lang={language}
              data-key={index + 1}
              aria-keyshortcuts={String(index + 1)}
              aria-label={option || t("storyNoEnding")}
              aria-pressed={attempt.variables === option && !attempt.isError}
              data-result={result && (option === right ? "right" : attempt.variables === option ? "wrong" : "other")}
              disabled={attempt.isPending || Boolean(result)}
              onClick={() => attempt.mutate(option)}
            >
              {option || "–"}
            </button>
          ))}
        </div>
      ) : (
        <form className="story-form" onSubmit={send}>
          <TypedInput
            inputRef={field}
            className="exam-input"
            aria-label={t("examTyped")}
            maxLength={200}
            value={typed}
            disabled={Boolean(result)}
            data-result={result && (result.verdict === "correct" ? "right" : "wrong")}
            onChange={setTyped}
          />
          {!result && (
            <button type="submit" className="primary" disabled={!typed.trim() || attempt.isPending}>
              {t("examCheck")}
            </button>
          )}
        </form>
      )}
      <div aria-live="polite">
        {attempt.isError && <p className="exam-notice">{t("examCheckFailed")}</p>}
        {result && (
          <p className="story-why">
            <strong>
              {t(
                result.verdict === "correct"
                  ? "correct"
                  : result.verdict === "missing_marks"
                    ? "storyMarks"
                    : "examWrong",
              )}
            </strong>{" "}
            {result.why}
          </p>
        )}
      </div>
      {result && (
        <button ref={next} type="button" className="primary" onClick={() => onDone(result.text)}>
          {t("next")}
        </button>
      )}
    </div>
  );
}

function Reading({ story, home }: { story: Story; home: HomeData }) {
  const { t } = useI18n();
  const [step, setStep] = useState(story.step);
  // What has been said in this visit. The server sends the text only of the steps behind.
  const [said, setSaid] = useState<Record<number, string>>({});
  const end = useRef<HTMLDivElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const isFirst = useRef(true);
  const save = useMutation({
    scope: { id: story.code },
    mutationFn: (count: number) => api.saveStory(story.code, count),
  });
  // Enter goes on through the whole story.
  useEffect(() => go.current?.focus({ preventScroll: true }), [step]);
  const goTo = (count: number) => {
    setStep(count);
    save.mutate(count);
  };
  useEffect(() => {
    // A story opened again starts where it was left.
    if (isFirst.current && step === 0) {
      isFirst.current = false;
      return;
    }
    isFirst.current = false;
    end.current?.scrollIntoView?.({ block: "end" });
  }, [step]);

  const current = story.steps[step];
  const isOver = step >= story.steps.length;
  const place = home.stories.findIndex((item) => item.code === story.code);
  const following = home.stories[place + 1];
  // A line is shown as soon as it is its turn. An answer appears in the list once it is given.
  const shown = story.steps.slice(0, current?.kind === "line" ? step + 1 : step);

  return (
    <article className="story" aria-labelledby="screen-title">
      <BackLink href={storiesPath(home)} title={t("stories")} />
      <Title id="screen-title" className="screen-title" text={story.title} />
      <progress
        className="story-progress"
        aria-label={t("storyStep", { count: step, total: story.total })}
        value={step}
        max={story.total}
      />
      <WordTip />
      <ol className="story-lines">
        {shown.map((item, number) => (
          <Phrase key={number} step={{ ...item, text: said[number] ?? item.text }} isNow={number === step} />
        ))}
      </ol>
      {current?.kind === "answer" ? (
        <Answer
          key={step}
          code={story.code}
          number={step}
          step={current}
          onDone={(text) => {
            setSaid({ ...said, [step]: text });
            goTo(step + 1);
          }}
        />
      ) : isOver ? (
        <div className="story-end">
          <h2>{t("storyEnd")}</h2>
          <div className="exam-player">
            {following ? (
              <Link className="primary" href={codePath(following.code)}>
                {t("storyNext")} {following.title}
              </Link>
            ) : (
              <Link className="primary" href={storiesPath(home)}>
                {t("storyAll")}
              </Link>
            )}
            <button type="button" className="secondary" onClick={() => goTo(0)}>
              {t("storyAgain")}
            </button>
          </div>
        </div>
      ) : (
        <button ref={go} type="button" className="primary story-go" onClick={() => goTo(step + 1)}>
          {t(step + 1 === story.steps.length ? "finish" : "next")}
        </button>
      )}
      {save.isError && (
        <p className="exam-notice" role="alert">
          {t("storyNotSaved")}
        </p>
      )}
      <div ref={end} className="story-bottom" />
    </article>
  );
}

export function StoryScreen({ card, home }: { card: StoryCard; home: HomeData }) {
  const { t, language } = useI18n();
  const query = useQuery({
    queryKey: ["story", card.code, language],
    queryFn: () => api.story(card.code),
    // The saved step changes while the story is read, so an old copy is never shown.
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;
  return <Reading story={query.data} home={home} />;
}
