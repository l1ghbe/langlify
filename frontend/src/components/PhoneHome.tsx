import { type ReactNode, useState } from "react";
import type { HomeData, Me } from "../api/client";
import { useI18n } from "../i18n";
import { nextStory, partPath, type Place, practicePath } from "../map";
import { codePath, Link, MINUTE, TODAY } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { HookLink, KeysLink, LanguageLink, Roadmap } from "./Home";
import { PhraseTitle } from "./PhoneTop";
import { isDone } from "./Progress";
import { Step } from "./Step";

interface TopProps {
  home: HomeData;
  next: Place | undefined;
}

/** One thing to do now. What comes back waits in the row under it. */
function Now({ home, next }: TopProps) {
  const { t, plural } = useI18n();
  const language = useTargetLanguage();
  if (!next) {
    return (
      <>
        <h1 className="top-phrase" data-size="middle">
          {home.due ? plural("topicDue", home.due) : t("doneTitle")}
        </h1>
        <p>{t(home.due ? "dueAbout" : "allDone")}</p>
        {home.due > 0 && (
          <Link className="primary" href={TODAY}>
            {t("repeatMistakes")}
          </Link>
        )}
      </>
    );
  }
  const { topic, part } = next;
  const isStarted = Boolean(home.next_topic?.is_started);
  return (
    <>
      <PhraseTitle example={topic.example} />
      <p>
        <b lang={language}>{topic.name}</b>
        <span className="top-question">{part.title ?? topic.title}</span>
      </p>
      <Link className="primary" href={(isStarted ? practicePath : partPath)(topic, part)}>
        {isStarted ? t("continueLeft", { count: part.total - part.answered }) : t("startTopic")}
      </Link>
    </>
  );
}

const ICONS = {
  again: "M20 11a8 8 0 0 0-14.3-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.3 4l1.7-2M20 20v-5h-5",
  story: "M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  minute: "M12 8v4.5l3 2M12 4a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM9.5 1.5h5",
} as const;

function Short({ href, icon, text, label }: { href: string; icon: keyof typeof ICONS; text: string; label: string }) {
  return (
    <Link className="short" href={href} aria-label={label}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d={ICONS[icon]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{text}</span>
    </Link>
  );
}

/** Two short ways off the path: what comes back, and a story. */
function Shorts({ home, level }: { home: HomeData; level: string }) {
  const { t, plural } = useI18n();
  const story = nextStory(home, level);
  const hasAnswers = home.sections.some(({ topics }) => topics.some(({ answered }) => answered > 0));
  return (
    <div className="shorts">
      {home.due > 0 ? (
        <Short href={TODAY} icon="again" text={plural("duePhrases", home.due)} label={`${t("repeatMistakes")}: ${plural("duePhrases", home.due)}`} />
      ) : (
        hasAnswers && <Short href={MINUTE} icon="minute" text={t("minute")} label={t("minuteStart")} />
      )}
      {story && <Short href={codePath(story.code)} icon="story" text={story.title} label={`${t("stories")}: ${story.title}`} />}
    </div>
  );
}

interface PathProps {
  home: HomeData;
  places: Map<string, Place>;
  next: Place | undefined;
}

/** The steps of the stage that is open now. */
function Path({ home, places, next }: PathProps) {
  const { t } = useI18n();
  const code = next?.part.code;
  const stage = home.levels.flatMap(({ stages }) => stages).find(({ parts }) => code && parts.includes(code));
  if (!stage) return null;
  const steps = stage.parts.flatMap((item) => places.get(item) ?? []);
  const done = steps.filter(({ part }) => isDone(part)).length;
  return (
    <section aria-labelledby="stage-now">
      <div className="stage-head">
        <h2 id="stage-now">{stage.title}</h2>
        <span>{t("stageProgress", { done, total: steps.length })}</span>
      </div>
      <ol className="steps">
        {steps.map(({ topic, part }) => (
          <Step
            key={part.code}
            name={topic.name}
            question={part.title ?? topic.title}
            counts={part}
            href={part.total ? partPath(topic, part) : null}
            isNext={part.code === code}
          />
        ))}
      </ol>
    </section>
  );
}

interface Props {
  home: HomeData;
  me: Me & { level: string };
  places: Map<string, Place>;
  /** The level is done: the step that comes before the next topic. */
  checkpoint: ReactNode;
  goal: ReactNode;
  onChoose: () => void;
}

/** The home screen of a phone: one thing to do, the steps around it, and the whole way on request. */
export function PhoneHome({ home, me, places, checkpoint, goal, onChoose }: Props) {
  const { t } = useI18n();
  const next = home.next_topic ? places.get(home.next_topic.code) : undefined;
  const [isWhole, setIsWhole] = useState(!next || Boolean(checkpoint));
  return (
    <div className="home phone-home">
      <section className="top">{checkpoint ?? <Now home={home} next={next} />}</section>
      <div className="top-sheet">
        <Shorts home={home} level={me.level} />
        {isWhole ? (
          <section aria-labelledby="roadmap">
            <div className="stage-head">
              <h2 id="roadmap">{t("roadmap")}</h2>
              <button type="button" className="quiet" onClick={onChoose}>
                {t("changeLevel")}
              </button>
            </div>
            <Roadmap key={me.level} home={home} places={places} level={me.level} />
          </section>
        ) : (
          <>
            <Path home={home} places={places} next={next} />
            <button type="button" className="secondary whole-way" onClick={() => setIsWhole(true)}>
              {t("roadmap")}
            </button>
          </>
        )}
        {goal}
        <div className="home-links">
          <HookLink home={home} places={places} />
          <KeysLink home={home} />
          <LanguageLink home={home} />
        </div>
      </div>
    </div>
  );
}
