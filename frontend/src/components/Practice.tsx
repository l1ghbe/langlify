import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, type Exercise } from "../api/client";
import { useI18n } from "../i18n";
import { EndingExercise } from "./EndingExercise";
import { Notice } from "./Notice";
import { RuleDialog } from "./RuleDialog";
import { RulePage } from "./RulePage";
import { Skeleton } from "./Skeleton";

/** Mistakes that are due come first, then the phrases not seen yet. */
export function buildQueue(exercises: Exercise[]): string[] {
  const idsIn = (state: Exercise["state"]) =>
    exercises.filter((exercise) => exercise.state === state).map((exercise) => exercise.id);
  return [...idsIn("due"), ...idsIn("new")];
}

export function Practice({ skillCode }: { skillCode: string }) {
  const { t, plural, language } = useI18n();
  const queryClient = useQueryClient();
  const skill = useQuery({
    queryKey: ["skill", skillCode, language],
    queryFn: () => api.skill(skillCode),
    // When the language changes, the old texts stay until the new ones arrive.
    placeholderData: keepPreviousData,
  });
  // Set when practice starts, so that saved answers do not reorder the phrases underneath.
  // Only a mistake changes it: the phrase is added to the end, until it is answered correctly.
  const [started, setStarted] = useState<{ queue: string[]; index: number } | null>(null);

  const [isIntroRead, setIsIntroRead] = useState(false);
  const [isRuleOpen, setIsRuleOpen] = useState(false);
  const ruleDialog = isRuleOpen && (
    <RuleDialog skillCode={skillCode} onClose={() => setIsRuleOpen(false)} />
  );

  if (skill.data && !started) setStarted({ queue: buildQueue(skill.data.exercises), index: 0 });

  if (skill.isPending || (skill.data && !started)) return <Skeleton />;
  if (skill.isError) {
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => skill.refetch()} />;
  }

  const { exercises, title } = skill.data;
  const { queue, index } = started ?? { queue: [], index: 0 };

  // The first visit to a topic starts with its rule.
  if (!isIntroRead && exercises.every((exercise) => exercise.state === "new")) {
    return (
      <>
        <RulePage skillCode={skillCode} />
        <div className="rule-start">
          <button type="button" className="primary" onClick={() => setIsIntroRead(true)}>
            {t("startPractice")}
          </button>
        </div>
      </>
    );
  }

  const current = exercises.find((exercise) => exercise.id === queue[index]);

  if (!current) {
    const waiting = exercises.filter((exercise) => exercise.state === "waiting").length;
    return (
      <>
        <Notice
          title={t("doneTitle")}
          text={waiting ? plural("waiting", waiting) : t("doneClean")}
          action={t("again")}
          onAction={() => setStarted({ queue: exercises.map((exercise) => exercise.id), index: 0 })}
        >
          <button type="button" className="secondary" onClick={() => setIsRuleOpen(true)}>
            {t("rule")}
          </button>
        </Notice>
        {ruleDialog}
      </>
    );
  }

  const next = async (isCorrect: boolean) => {
    const nextQueue = isCorrect ? queue : [...queue, current.id];
    const isDone = index + 1 === nextQueue.length;
    if (isDone) await queryClient.invalidateQueries({ queryKey: ["skill", skillCode] });
    setStarted({ queue: nextQueue, index: index + 1 });
  };

  return (
    <>
      <div className="topic">
        <span key={title} className="swap">
          {title}
        </span>
        <span key={`${language}-${queue.length - index}`} className="swap">
          {plural("left", queue.length - index)}
        </span>
      </div>
      <EndingExercise
        key={`${current.id}-${index}`}
        exercise={current}
        isLast={index + 1 === queue.length}
        onNext={next}
        onOpenRule={() => setIsRuleOpen(true)}
      />
      {ruleDialog}
    </>
  );
}
