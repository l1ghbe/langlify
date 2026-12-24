import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { api, type Section, type Tenses, type Topic } from "../api/client";
import { useI18n } from "../i18n";
import { useIsPhone } from "../phone";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { ListenButton } from "./ListenButton";
import { MarkedText } from "./MarkedText";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

/** The stops of the line, in order. "would" never happened, so it stands after a gap. */
const PLACES = [
  { code: "past", title: "tensesPast" },
  { code: "now", title: "tensesNow" },
  { code: "future", title: "tensesFuture" },
  { code: "would", title: "tensesWould" },
] as const;

/** One form, or two of them: "czytałem" and "czytałam". */
function Forms({ forms }: { forms: string[] }) {
  return forms.map((form) => (
    <span key={form} className="tense-form">
      <MarkedText text={form} />
    </span>
  ));
}

interface DetailsProps {
  page: Tenses;
  verb: number;
  tense: number;
  person: number;
  topics: Topic[];
  onPerson: (person: number) => void;
}

/** The chosen tense: when it is used, all persons, and a phrase. */
function Details({ page, verb, tense, person, topics, onPerson }: DetailsProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const about = page.tenses[tense];
  const shown = page.verbs[verb]?.tenses[tense];
  if (!about || !shown) return null;
  const practised = topics.filter((item) => item.code === about.topic && item.total > 0);
  return (
    <div className="tense-details" id="tense-details">
      <div>
        <h2>
          {about.title} <span lang={language}>{about.name}</span>
        </h2>
        <p>{about.when}</p>
        <p className="tense-signals">
          {t("tensesSignals")} <strong lang={language}>{about.signals}</strong>
        </p>
        <div className="tense-example">
          <p>
            <MarkedText text={shown.text} />
          </p>
          <ListenButton text={shown.text.replace(/[[\]]/g, "")} />
          <p className="tense-translation">{shown.translation}</p>
        </div>
        {practised.map((topic) => (
          <Link key={topic.code} className="secondary compare-practice" href={codePath(topic.code)}>
            {t("comparePractice")} <span lang={language}>{topic.name}</span>
          </Link>
        ))}
      </div>
      <ul className="tense-persons">
        {page.persons.map((item, index) => (
          <li key={item.word}>
            <button type="button" aria-pressed={index === person} onClick={() => onPerson(index)}>
              <span className="tense-person">
                <span lang={language}>{item.word}</span>
                <span>{item.meaning}</span>
              </span>
              <span className="tense-forms">
                <Forms forms={shown.forms[index] ?? []} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface ScreenProps {
  section: Section;
  /** Every topic of the language: a tense may be practised in another section. */
  topics: Topic[];
}

function Line({ page, section, topics }: ScreenProps & { page: Tenses }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const isPhone = useIsPhone();
  const [verb, setVerb] = useState(0);
  const [person, setPerson] = useState(0);
  const [tense, setTense] = useState(() =>
    Math.max(0, page.tenses.findIndex((item) => item.place === "now")),
  );
  // The details above close when a tense below opens. The pressed button stays under the finger.
  const pressed = useRef<{ button: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!pressed.current) return;
    const { button, top } = pressed.current;
    pressed.current = null;
    window.scrollBy({ top: button.getBoundingClientRect().top - top, behavior: "instant" });
  }, [tense]);
  const shown = page.verbs[verb];
  if (!shown) return null;
  const details = (
    <Details
      key={tense}
      page={page}
      verb={verb}
      tense={tense}
      person={person}
      topics={topics}
      onPerson={setPerson}
    />
  );
  return (
    <section className="map tenses" aria-labelledby="screen-title">
      <BackLink href={codePath(section.code)} title={section.title} />
      <Title id="screen-title" className="screen-title sheet-title" text={page.title} />
      <p className="screen-about">{page.about}</p>
      <div className="tense-choice" role="group" aria-label={t("tensesVerb")}>
        {page.verbs.map((item, index) => (
          <button
            key={item.verb}
            type="button"
            lang={language}
            aria-pressed={index === verb}
            onClick={() => setVerb(index)}
          >
            {item.verb}
          </button>
        ))}
      </div>
      <p className="tense-note">
        <strong>{shown.meaning}.</strong> {shown.note}
      </p>
      <div className="tense-choice" role="group" aria-label={t("tensesPerson")}>
        {page.persons.map((item, index) => (
          <button
            key={item.word}
            type="button"
            lang={language}
            aria-pressed={index === person}
            onClick={() => setPerson(index)}
          >
            {item.word}
          </button>
        ))}
      </div>
      <ol className="tense-line">
        {PLACES.map((place) => (
          <li key={place.code} className="tense-stop" data-place={place.code}>
            <h2>{t(place.title)}</h2>
            {page.tenses.map((item, index) => {
              if (item.place !== place.code) return null;
              const isOpen = index === tense;
              return (
                <div key={item.name}>
                  <button
                    type="button"
                    className="tense"
                    aria-pressed={isOpen}
                    aria-controls="tense-details"
                    onClick={({ currentTarget: button }) => {
                      pressed.current = { button, top: button.getBoundingClientRect().top };
                      setTense(index);
                    }}
                  >
                    <span className="tense-title">{item.title}</span>
                    {/* A new key starts the movement of the endings again. */}
                    <span key={`${verb}-${person}`} className="tense-forms">
                      <Forms forms={shown.tenses[index]?.forms[person] ?? []} />
                    </span>
                    <span className="tense-name" lang={language}>
                      {item.name}
                    </span>
                  </button>
                  {/* On a phone the line goes down, so the details open right under the tense. */}
                  {isPhone && isOpen && details}
                </div>
              );
            })}
          </li>
        ))}
      </ol>
      {!isPhone && details}
    </section>
  );
}

/** All tenses at once: one verb on a line from yesterday to tomorrow. */
export function TensesScreen({ section, topics }: ScreenProps) {
  const { t, language } = useI18n();
  const query = useQuery({
    queryKey: ["tenses", section.code, language],
    queryFn: () => api.tenses(section.code),
    placeholderData: keepPreviousData,
  });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;
  return <Line key={section.code} page={query.data} section={section} topics={topics} />;
}
