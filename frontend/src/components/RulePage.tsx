import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
import { api, type EndingRow, type Rule, type RulePoint, type SignalWord } from "../api/client";
import { useI18n } from "../i18n";
import { useIsPhone } from "../phone";
import { useTargetLanguage } from "../targetLanguage";
import { Example, keepEndings } from "./Example";
import { ListenButton } from "./ListenButton";
import { MarkedText } from "./MarkedText";
import { Notice } from "./Notice";
import { PhraseTitle } from "./PhoneTop";
import { Phrases } from "./Phrases";
import { Skeleton } from "./Skeleton";
import { LetterList } from "./LetterList";
import { WordList } from "./WordList";
import { widestWord } from "./Title";
import { WordTip } from "./WordTip";

function Points({ points }: { points: RulePoint[] }) {
  return (
    <ul className="points" data-long={points.some(({ example }) => example.text.length > 34)}>
      {points.map((point) => (
        <li key={point.example.text}>
          <p>{keepEndings(point.text)}</p>
          <Example example={point.example} />
        </li>
      ))}
    </ul>
  );
}

function Signals({ signals }: { signals: SignalWord[] }) {
  const language = useTargetLanguage();
  return (
    <ul className="points">
      {signals.map((signal) => (
        <li key={signal.word}>
          <h3>
            <span className="signal" lang={language}>
              {signal.word}
            </span>{" "}
            <span className="meaning">{keepEndings(signal.meaning)}</span>
          </h3>
          <Example example={signal.example} />
          {signal.contrast && (
            <div className="contrast">
              <p>{keepEndings(signal.contrast.text)}</p>
              <Example example={signal.contrast.example} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

interface EndingsProps {
  caption: ReactNode;
  rows: (Omit<EndingRow, "note"> & { note: string | null })[];
  /** Set when the notes are words of the language that is learned. */
  noteLang?: string | undefined;
  /** Rows of any length: a year in words does not fit on one line. */
  isWide?: boolean;
}

function Endings({ caption, rows, noteLang, isWide }: EndingsProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  return (
    <table className={isWide ? "endings-table wide-table" : "endings-table"}>
      <caption>{caption}</caption>
      <thead className="visually-hidden">
        <tr>
          <th scope="col">{t("ruleWho")}</th>
          <th scope="col">{t("ruleForms")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.form}>
            <th scope="row">
              {/* "ich" is what is learned here, so it comes before "I". */}
              {noteLang && row.note ? (
                <span className="row-person">
                  <span lang={noteLang}>{row.note}</span> <span className="meaning">{row.who}</span>
                </span>
              ) : (
                <>
                  {keepEndings(row.who)}
                  {row.note && <span className="row-note">{keepEndings(row.note)}</span>}
                </>
              )}
            </th>
            <td>
              <span className="forms">
                {row.base && (
                  <span className="form-base" lang={language}>
                    <MarkedText text={row.base} />
                  </span>
                )}{" "}
                <MarkedText text={row.form} />
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A long list to look something up in. Closed, it still names everything inside. */
function Fold({ title, lang, isOpen, children }: { title: string; lang?: string | undefined; isOpen: boolean; children: ReactNode }) {
  return (
    <details className="fold" open={isOpen}>
      <summary>
        <span lang={lang}>{title}</span>
        <svg className="chevron" viewBox="0 0 12 8" width="14" height="9" aria-hidden="true">
          <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </summary>
      {children}
    </details>
  );
}

/** One idea fits into two tables. The rest is for looking up. */
const SHOWN_TABLES = 2;

interface TableToShow {
  key: string;
  title: string;
  lang?: string | undefined;
  caption: ReactNode;
  table: Omit<EndingsProps, "caption">;
}

interface ArticleProps {
  rule: Rule;
  isWhole: boolean;
}

/** All tables of a rule. The first ones are open, and the rest is for looking up. */
function Tables({ rule, isWhole }: ArticleProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const tables: TableToShow[] = [
    { key: "one", title: t("ruleSingular"), caption: t("ruleSingular"), table: { rows: rule.singular } },
    { key: "many", title: t("rulePlural"), caption: t("rulePlural"), table: { rows: rule.plural } },
    ...rule.verbs.map((verb) => ({
      key: verb.verb,
      title: verb.verb,
      lang: language,
      caption: (
        <>
          <span lang={language}>{verb.verb}</span> <span className="meaning">{verb.meaning}</span>
          <span className="caption-note">{keepEndings(verb.note)}</span>
        </>
      ),
      table: { rows: verb.rows, noteLang: language },
    })),
    ...rule.tables.map((table) => ({
      key: table.title,
      title: table.title,
      caption: (
        <>
          {table.title}
          {table.note && <span className="caption-note">{keepEndings(table.note)}</span>}
        </>
      ),
      table: { rows: table.rows, isWide: true },
    })),
  ].filter(({ table }) => table.rows.length > 0);
  return (
    <div>
      {tables.slice(0, SHOWN_TABLES).map(({ key, caption, table }) => (
        <Endings key={key} caption={caption} {...table} />
      ))}
      {tables.slice(SHOWN_TABLES).map(({ key, title, lang, caption, table }) => (
        <Fold key={key} title={title} lang={lang} isOpen={isWhole}>
          <Endings caption={caption} {...table} />
        </Fold>
      ))}
    </div>
  );
}

/** The words that ask for this form. */
function SignalSections({ rule, isWhole }: ArticleProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const groups = [
    { title: t("ruleVerbs"), signals: rule.signals.filter(({ kind }) => kind === "verb") },
    { title: t("rulePrepositions"), signals: rule.signals.filter(({ kind }) => kind === "preposition") },
  ].filter(({ signals }) => signals.length > 0);
  return groups.map(({ title, signals }) => (
    <section key={title}>
      <h2>{title}</h2>
      <Fold title={signals.map(({ word }) => word).join(", ")} lang={language} isOpen={isWhole}>
        <Signals signals={signals} />
      </Fold>
    </section>
  ));
}

/** On a phone a rule has four short parts instead of five screens one under another. */
function PhoneRule({ rule }: { rule: Rule }) {
  const { t } = useI18n();
  const id = useId();
  const [open, setOpen] = useState(0);
  const { example } = rule.idea;
  const parts = [
    {
      name: t("partIdea"),
      content: (
        <>
          <section>
            <h2>{rule.title}</h2>
            <p>{keepEndings(rule.idea.text)}</p>
            <WordTip />
          </section>
          <section>
            <h2>{t("ruleWhen")}</h2>
            <Points points={rule.when} />
          </section>
          <SignalSections rule={rule} isWhole={false} />
        </>
      ),
    },
    { name: t("partEndings"), content: <Tables rule={rule} isWhole={false} /> },
    { name: t("partTraps"), content: <Points points={rule.traps} /> },
    ...(rule.phrases.length ? [{ name: t("partPhrases"), content: <Phrases phrases={rule.phrases} /> }] : []),
  ];
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = (open + step + parts.length) % parts.length;
    setOpen(next);
    (event.currentTarget.children[next] as HTMLElement | undefined)?.focus();
  };
  return (
    <article className="rule phone-rule">
      <div className="top">
        <div className="parts-tabs" role="tablist" aria-label={rule.name} onKeyDown={move}>
          {parts.map(({ name }, index) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`${id}-tab-${index}`}
              aria-selected={index === open}
              aria-controls={`${id}-panel`}
              tabIndex={index === open ? 0 : -1}
              onClick={() => setOpen(index)}
            >
              {name}
            </button>
          ))}
        </div>
        <PhraseTitle example={example} />
        <div className="top-say">
          <p>{example.translation}</p>
          <ListenButton text={example.text.replace(/[[\]]/g, "")} />
        </div>
      </div>
      <div className="top-sheet" key={open} role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${open}`} tabIndex={0}>
        {parts[open]?.content}
      </div>
    </article>
  );
}

/** When do I need this, and what do I change? The parts are described in SPEC, "Rule pages". */
function RuleArticle({ rule, isWhole }: ArticleProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  return (
    <article className="rule">
      <header className="rule-idea">
        <h1>
          <span className="rule-name" lang={language} style={widestWord(rule.name)}>
            {rule.name}
          </span>{" "}
          <span className="rule-title">{rule.title}</span>
        </h1>
        <div>
          <p>{keepEndings(rule.idea.text)}</p>
          <div>
            <Example example={rule.idea.example} />
            <WordTip />
          </div>
        </div>
      </header>
      <section>
        <h2>{t("ruleWhen")}</h2>
        <Points points={rule.when} />
      </section>
      <section>
        <h2>{t("ruleEndings")}</h2>
        <Tables rule={rule} isWhole={isWhole} />
      </section>
      <SignalSections rule={rule} isWhole={isWhole} />
      <section>
        <h2>{t("ruleTraps")}</h2>
        <Points points={rule.traps} />
      </section>
      <Phrases phrases={rule.phrases} />
    </article>
  );
}

/** What to read before the exercises: a rule, a word list or letters. */
export function RulePage({ skillCode, isWhole = false }: { skillCode: string; isWhole?: boolean }) {
  const { t, language } = useI18n();
  const isPhone = useIsPhone();
  const query = useQuery({
    queryKey: ["rule", skillCode, language],
    queryFn: () => api.rule(skillCode),
    placeholderData: keepPreviousData,
  });

  if (query.isPending) return <Skeleton />;
  if (query.isError) {
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  }

  if (query.data.kind === "words") return <WordList list={query.data} />;
  if (query.data.kind === "letters") return <LetterList page={query.data} />;
  // Over an exercise the whole rule is open: somebody looks for one word there.
  if (isPhone && !isWhole) return <PhoneRule key={skillCode} rule={query.data} />;
  return <RuleArticle rule={query.data} isWhole={isWhole} />;
}
