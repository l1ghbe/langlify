import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api, type HomeData, type LanguagePlan, type Me } from "../api/client";
import { useI18n } from "../i18n";
import { plannedPath } from "../map";
import { openWithCurtain } from "../motion";
import { HOME, Link, TODAY } from "../router";
import { Flag } from "./Flag";
import { useLanguages } from "./LanguageChoice";

/** Opens another language, and there the screen with this address. */
export type Learn = (me: Me, path?: string) => void;

interface TaskProps {
  /** null: nothing to open from here. */
  onOpen: string | ((row: Element) => void) | null;
  what: ReactNode;
  note: string;
}

function Task({ onOpen, what, note }: TaskProps) {
  const content = (
    <>
      <span className="plan-what">{what}</span>
      <span className="plan-note">{note}</span>
    </>
  );
  return (
    <li>
      {typeof onOpen === "string" ? (
        <Link className="plan-task" href={onOpen}>
          {content}
        </Link>
      ) : onOpen ? (
        <button type="button" className="plan-task" onClick={(event) => onOpen(event.currentTarget)}>
          {content}
        </button>
      ) : (
        <p>{content}</p>
      )}
    </li>
  );
}

interface Props {
  home: HomeData;
  onLearn: Learn;
}

/** Today in words, for every language with answers. It has an end, and nothing is ever overdue. */
export function Plan({ home, onLearn }: Props) {
  const { t, plural, language: shown } = useI18n();
  const languages = useLanguages().data;
  const learn = useMutation({ mutationFn: api.learn });
  if (!home.plan.length) return null;

  const tasks = (item: LanguagePlan) => {
    const isOpen = item.language === home.language;
    const hello = languages?.find(({ code }) => code === item.language)?.hello ?? "";
    /** A task of another language first changes the language. */
    const open = (path: string) =>
      isOpen
        ? path
        : async (row: Element) => {
            if (learn.isPending) return;
            try {
              const me = await learn.mutateAsync(item.language);
              await openWithCurtain(row, hello, item.language, () => onLearn(me, path));
            } catch {
              // The message is under the plan.
            }
          };
    const next = item.next_topic;
    // The open language has this step at the top of the screen already.
    const isLevelDone = isOpen ? home.checkpoint !== null : item.is_level_done;
    return (
      <ul className="plan-tasks">
        {item.due > 0 && (
          <Task
            onOpen={open(TODAY)}
            what={plural("topicDue", item.due_now)}
            note={item.due_topics.join(" · ")}
          />
        )}
        {isLevelDone ? (
          <Task
            onOpen={isOpen ? null : open(HOME)}
            what={t("planLevelDone", { level: item.level ?? "" })}
            note={t("planLevelNext")}
          />
        ) : next ? (
          <Task
            onOpen={open(plannedPath(next))}
            what={<span lang={item.language}>{next.name}</span>}
            note={next.is_started ? plural("left", next.left) : t("planNew")}
          />
        ) : (
          item.due === 0 && <Task onOpen={null} what={t("doneTitle")} note={t("allDone")} />
        )}
      </ul>
    );
  };

  return (
    <section className="plan" aria-labelledby="plan">
      <h2 id="plan">{t("plan")}</h2>
      <ul className="plan-languages">
        {home.plan.map((item) => {
          const learned = languages?.find(({ code }) => code === item.language);
          return (
            <li key={item.language}>
              <h3>
                {learned && <Flag flag={learned.flag} />}
                {learned?.title[shown]}
                {item.level && <span className="plan-level">{item.level}</span>}
              </h3>
              {item.is_enough && <p className="plan-done">{t("planMore")}</p>}
              {tasks(item)}
              {item.done > 0 && <p className="plan-done">{plural("planDone", item.done)}</p>}
            </li>
          );
        })}
      </ul>
      <p className="form-error" role="alert">
        {learn.isError && t("loadFailed")}
      </p>
    </section>
  );
}
