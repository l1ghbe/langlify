import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, type Exercise } from "../api/client";
import { useI18n } from "../i18n";
import { HOME, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { EndingExercise } from "./EndingExercise";
import { Notice } from "./Notice";
import { RuleDialog } from "./RuleDialog";
import { RulePage } from "./RulePage";
import { SentenceExercise } from "./SentenceExercise";
import { Skeleton } from "./Skeleton";

/** Mistakes that are due come first, then the phrases not seen yet. */
export function buildQueue(exercises: Exercise[]): string[] {
  const idsIn = (state: Exercise["state"]) =>
    exercises.filter((exercise) => exercise.state === state).map((exercise) => exercise.id);
  return [...idsIn("due"), ...idsIn("new")];
}

interface Props {
  /** null: mistakes that are due, from all topics. */
  skillCode: string | null;
  back?: { href: string; title: string } | undefined;
  following?: { href: string; name: string } | undefined;
}

export function Practice({ skillCode, back, following }: Props) {
  const { t, plural, language } = useI18n();
  const targetLanguage = useTargetLanguage();
  const queryClient = useQueryClient();
  const practice = useQuery({
    queryKey: ["practice", skillCode, language],
    queryFn: async () =>
      skillCode ? api.skill(skillCode) : { title: null, exercises: await api.due() },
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

  const [isIntroRead, setIsIntroRead] = useState(false);
  const [openRule, setOpenRule] = useState<string | null>(null);
  const ruleDialog = openRule && (
    <RuleDialog skillCode={openRule} onClose={() => setOpenRule(null)} />
  );

  if (practice.data && !started) {
    const { exercises } = practice.data;
    setStarted({ queue: buildQueue(exercises), index: 0, exercises });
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

  // The first visit to a topic starts with its rule.
  if (skillCode && !isIntroRead && exercises.every((exercise) => exercise.state === "new")) {
    return (
      <>
        {back && (
          <div className="practice-head">
            <Link className="practice-back" href={back.href}>
              ← {back.title}
            </Link>
          </div>
        )}
        <RulePage skillCode={skillCode} />
        <div className="rule-start">
          <button type="button" className="primary" onClick={() => setIsIntroRead(true)}>
            {t("startPractice")}
          </button>
        </div>
      </>
    );
  }

  // A mistake that has just been corrected is not due any more, so a new list may not have it.
  const isCurrent = (exercise: Exercise) => exercise.id === queue[index];
  const current = exercises.find(isCurrent) ?? atStart.find(isCurrent);

  if (!current && !skillCode) {
    return (
      <Notice title={t("doneTitle")} text={t(queue.length ? "mistakesRepeated" : "doneClean")}>
        {toHome("primary")}
      </Notice>
    );
  }

  if (!current) {
    const waiting = exercises.filter((exercise) => exercise.state === "waiting").length;
    return (
      <>
        <Notice title={t("doneTitle")} text={waiting ? plural("waiting", waiting) : t("doneClean")}>
          {following ? (
            <Link className="primary" href={following.href}>
              {t("nextTopic")} <span lang={targetLanguage}>{following.name}</span>
            </Link>
          ) : (
            toHome("primary")
          )}
          <button
            type="button"
            className="secondary"
            onClick={() =>
              setStarted({ queue: exercises.map((exercise) => exercise.id), index: 0, exercises })
            }
          >
            {t("again")}
          </button>
          <button type="button" className="secondary" onClick={() => setOpenRule(skillCode)}>
            {t(exercises[0]?.page ?? "rule")}
          </button>
        </Notice>
        {ruleDialog}
      </>
    );
  }

  const next = async (isCorrect: boolean) => {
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
          <Link className="practice-back" href={back.href}>
            ← {back.title}
          </Link>
          <progress
            className="story-progress"
            aria-label={plural("left", queue.length - index)}
            value={index}
            max={queue.length}
          />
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
      {current.kind === "ending" || current.kind === "word" ? (
        <EndingExercise
          {...shared}
          key={key}
          // A word is chosen the first time. When it comes back, it has to be remembered.
          isTyped={
            current.kind === "word" &&
            (current.state !== "new" || queue.indexOf(current.id) < index)
          }
        />
      ) : (
        <SentenceExercise {...shared} key={key} />
      )}
      {ruleDialog}
    </>
  );
}
