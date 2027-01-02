import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, type Exercise } from "../api/client";
import { useI18n } from "../i18n";
import { useIsPhone } from "../phone";
import { HOME, Link } from "../router";
import { warmUpVoices } from "../speech";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { EndingExercise } from "./EndingExercise";
import { Finish, type Learned } from "./Finish";
import { Notice } from "./Notice";
import { PhoneBack } from "./PhoneTop";
import { ReplyExercise } from "./ReplyExercise";
import { RuleDialog } from "./RuleDialog";
import { SentenceExercise } from "./SentenceExercise";
import { Skeleton } from "./Skeleton";
import { TopicButton } from "./TopicButton";

/** Phrases that are due come first, then the phrases not seen yet, and today's mistakes at the end. */
export function buildQueue(exercises: Exercise[]): string[] {
  const idsIn = (state: Exercise["state"]) =>
    exercises.filter((exercise) => exercise.state === state).map((exercise) => exercise.id);
  return [...idsIn("due"), ...idsIn("new"), ...idsIn("again")];
}

/** One minute: enough for a day without time, and enough to remember yesterday. */
export const MINUTE_SIZE = 5;

/** What is due comes first, then the next new phrases. */
async function fetchMinute(): Promise<Exercise[]> {
  const due = await api.due();
  if (due.length >= MINUTE_SIZE) return due.slice(0, MINUTE_SIZE);
  const { next_topic: next } = await api.home();
  const fresh = next ? (await api.skill(next.code)).exercises : [];
  return [...due, ...fresh.filter(({ state }) => state === "new")].slice(0, MINUTE_SIZE);
}

/** The last words of a topic are written from memory at once. */
const TYPED_WORDS = 3;

/** A word is chosen the first time. It is written when it comes back, or stands near the end of a
 * list of words: by then the other words are familiar. */
export function isFromMemory(exercise: Exercise, exercises: Exercise[], isRepeated: boolean) {
  if (exercise.kind !== "word") return false;
  if (exercise.state !== "new" || isRepeated) return true;
  const words = exercises.filter(({ kind, skill }) => kind === "word" && skill === exercise.skill);
  const isLate = words.slice(-TYPED_WORDS).some(({ id }) => id === exercise.id);
  // Somebody at the very start has not seen enough words yet.
  return exercise.page === "words" && words.length > 2 * TYPED_WORDS && isLate;
}

/** "Piję kaw", "ę", "." and the solution "Piję kawę." make "Piję kaw[ę]." */
export function learnedFrom(exercise: Exercise, solution: string): Learned | null {
  const { before, after, options, translation } = exercise;
  const isPhrase = exercise.kind === "ending" || exercise.kind === "word";
  if (!isPhrase || !solution.startsWith(before) || !solution.endsWith(after)) return null;
  const right = solution.slice(before.length, solution.length - after.length);
  return { text: `${before}[${right}]${after}`, translation, others: options };
}

/** How many optional phrases come at once: thirty words in a row are too many. */
export const MORE_SIZE = 10;

/** The next phrases in their order. When all of them are known, any ten. */
function pick(ids: string[], isMixed: boolean) {
  const start = isMixed ? Math.floor(Math.random() * ids.length) : 0;
  return [...ids.slice(start), ...ids.slice(0, start)].slice(0, MORE_SIZE);
}

interface Props {
  /** null: what is due, from all topics. */
  skillCode: string | null;
  /** Only a few phrases: what is due, and new ones. */
  isShort?: boolean;
  /** The optional phrases of the topic, a few at a time. */
  isMore?: boolean;
  back?: { href: string; title: string } | undefined;
  following?: { href: string; title: string; name: string } | undefined;
  /** A story to read afterwards. */
  story?: { href: string; title: string } | undefined;
}

export function Practice({ skillCode, isShort = false, isMore = false, back, following, story }: Props) {
  const { t, plural, language } = useI18n();
  const targetLanguage = useTargetLanguage();
  const queryClient = useQueryClient();
  const isPhone = useIsPhone();
  useEffect(warmUpVoices, []);
  const practice = useQuery({
    queryKey: ["practice", skillCode, isShort, isMore, language],
    queryFn: async () =>
      skillCode
        ? (isMore ? api.moreOf : api.skill)(skillCode)
        : { title: null, exercises: await (isShort ? fetchMinute() : api.due()) },
    // When the language changes, the old texts stay until the new ones arrive.
    placeholderData: keepPreviousData,
    // The states are out of date after the first answer, so they are not kept for the next visit.
    gcTime: 0,
  });
  // Set when practice starts, so that saved answers do not reorder the phrases underneath.
  // Only a mistake changes it: the phrase is added to the end, until it is answered correctly.
  const [started, setStarted] = useState<{
    queue: string[];
    index: number;
    exercises: Exercise[];
  } | null>(null);

  // For the finish: a mistake that was corrected is worth more than a phrase that was easy.
  const [learned, setLearned] = useState<{ item: Learned; wasMistake: boolean } | null>(null);
  const [openRule, setOpenRule] = useState<string | null>(null);
  const ruleDialog = openRule && (
    <RuleDialog skillCode={openRule} onClose={() => setOpenRule(null)} />
  );

  if (practice.data && !started) {
    const { exercises } = practice.data;
    const queue = buildQueue(exercises);
    // Somebody opens a finished topic to go through it once more.
    const all = skillCode && queue.length === 0 ? exercises.map((exercise) => exercise.id) : queue;
    setStarted({ queue: isMore ? pick(all, !queue.length) : all, index: 0, exercises });
  }

  if (practice.isPending || (practice.data && !started)) return <Skeleton />;
  if (practice.isError) {
    return (
      <Notice text={t("loadFailed")} action={t("retry")} onAction={() => practice.refetch()} />
    );
  }

  const { exercises, title } = practice.data;
  const { queue, index, exercises: atStart } = started ?? { queue: [], index: 0, exercises: [] };
  const toHome = (className: string) => (
    <Link className={className} href={HOME}>
      {t("toHome")}
    </Link>
  );

  // A mistake that has just been corrected is not due any more, so a new list may not have it.
  const isCurrent = (exercise: Exercise) => exercise.id === queue[index];
  const current = exercises.find(isCurrent) ?? atStart.find(isCurrent);

  if (!current && !skillCode && !queue.length) {
    return (
      <Notice title={t("doneTitle")} text={t("doneClean")}>
        {/* Nothing to repeat is not the end: the way goes on from here. */}
        {following && <TopicButton {...following} action={t("nextTopic")} />}
        {toHome(following ? "quiet" : "primary")}
      </Notice>
    );
  }

  if (!current) {
    // A phrase with a mistake is in the queue more than once.
    const total = new Set(queue).size;
    // Some mistakes were made before a reload.
    const mistakes = new Set([
      ...queue.filter((id, place) => queue.indexOf(id) !== place),
      ...atStart.filter(({ id, state }) => state === "again" && queue.includes(id)).map(({ id }) => id),
    ]).size;
    return (
      <>
        <Finish
          topic={title}
          isShort={isShort}
          learned={learned?.item ?? null}
          total={total}
          mistakes={mistakes}
        >
          {following && <TopicButton {...following} action={t("nextTopic")} />}
          {skillCode && !isMore && (
            <>
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  setLearned(null);
                  setStarted({ queue: exercises.map(({ id }) => id), index: 0, exercises });
                }}
              >
                {t("again")}
              </button>
              <button type="button" className="quiet" onClick={() => setOpenRule(skillCode)}>
                {t(exercises[0]?.page ?? "rule")}
              </button>
            </>
          )}
          {(isShort || isMore) && (
            <button
              type="button"
              className={isMore && following ? "secondary" : "primary"}
              // The next phrases are here already: they were asked for after the last answer.
              disabled={practice.isFetching}
              onClick={() => {
                setLearned(null);
                setStarted(null);
              }}
            >
              {t(isMore ? "moreTen" : "minuteMore")}
            </button>
          )}
          {story && (
            <Link className="quiet" href={story.href}>
              {t("storyOffer", { title: story.title })}
            </Link>
          )}
          {/* Whatever comes next, there is always a way out. */}
          {toHome(following || isShort || isMore ? "quiet" : "primary")}
        </Finish>
        {ruleDialog}
      </>
    );
  }

  const next = async (isCorrect: boolean, solution: string) => {
    const item = isCorrect ? learnedFrom(current, solution) : null;
    const wasMistake = queue.indexOf(current.id) < index;
    if (item && (wasMistake || !learned?.wasMistake)) setLearned({ item, wasMistake });
    const nextQueue = isCorrect ? queue : [...queue, current.id];
    const isDone = index + 1 === nextQueue.length;
    if (isDone) {
      await queryClient.invalidateQueries({ queryKey: ["practice", skillCode] });
      // The next topic depends on what has just been finished.
      void queryClient.invalidateQueries({ queryKey: ["home"] });
    }
    setStarted({ queue: nextQueue, index: index + 1, exercises: atStart });
  };

  const key = `${current.id}-${index}`;
  const shared = {
    exercise: current,
    isLast: index + 1 === queue.length,
    onNext: next,
    onOpenRule: () => setOpenRule(current.skill),
  };

  return (
    <>
      {back && (
        <div className="practice-head">
          {isPhone ? (
            // The rule opens over the exercise, so the cross leads straight home.
            <PhoneBack href={HOME} title={t("myWay")} isCross />
          ) : (
            <BackLink href={back.href} title={skillCode ? t(current.page) : back.title} />
          )}
          <progress
            className="story-progress"
            aria-label={plural("left", queue.length - index)}
            value={index}
            max={queue.length}
          />
          {isPhone && (
            <b className="practice-left" aria-hidden="true">
              {queue.length - index}
            </b>
          )}
        </div>
      )}
      <div className="topic">
        {title ? (
          <span key={title} className="swap">
            {title}
          </span>
        ) : (
          <span key={current.topic} className="swap" lang={targetLanguage}>
            {current.topic}
          </span>
        )}
        <span key={`${language}-${queue.length - index}`} className="swap">
          {plural("left", queue.length - index)}
        </span>
      </div>
      {current.kind === "ending" || current.kind === "word" || current.kind === "sound" ? (
        <EndingExercise
          {...shared}
          key={key}
          isTyped={isFromMemory(current, atStart, queue.indexOf(current.id) < index)}
        />
      ) : current.kind === "reply" ? (
        <ReplyExercise {...shared} key={key} />
      ) : (
        <SentenceExercise {...shared} key={key} />
      )}
      {ruleDialog}
    </>
  );
}
