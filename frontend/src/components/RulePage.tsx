import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api, type EndingRow, type Rule, type RulePoint, type SignalWord } from "../api/client";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";
import { Example, keepEndings } from "./Example";
import { MarkedText } from "./MarkedText";
import { Notice } from "./Notice";
import { Skeleton } from "./Skeleton";
import { LetterList } from "./LetterList";
import { WordList } from "./WordList";
import { widestWord } from "./Title";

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
  noteLang?: string;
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
              {keepEndings(row.who)}
              {row.note && (
                <span className="row-note" lang={noteLang}>
                  {keepEndings(row.note)}
                </span>
              )}
            </th>
            <td>
              <span className="forms">
                {row.base && (
                  <span className="form-base" lang={language}>
                    {row.base}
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

/** When do I need this, and what do I change? The parts are described in SPEC, "Rule pages". */
function RuleArticle({ rule }: { rule: Rule }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const verbs = rule.signals.filter((signal) => signal.kind === "verb");
  const prepositions = rule.signals.filter((signal) => signal.kind === "preposition");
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
          <Example example={rule.idea.example} />
        </div>
      </header>
      <section>
        <h2>{t("ruleWhen")}</h2>
        <Points points={rule.when} />
      </section>
      <section>
        <h2>{t("ruleEndings")}</h2>
        <div>
          {rule.singular.length > 0 && (
            <Endings caption={t("ruleSingular")} rows={rule.singular} />
          )}
          {rule.plural.length > 0 && <Endings caption={t("rulePlural")} rows={rule.plural} />}
          {rule.verbs.map((table) => (
            <Endings
              key={table.verb}
              caption={
                <>
                  <span lang={language}>{table.verb}</span>{" "}
                  <span className="meaning">{table.meaning}</span>
                  <span className="caption-note">{keepEndings(table.note)}</span>
                </>
              }
              rows={table.rows}
              noteLang={language}
            />
          ))}
          {rule.tables.map((table) => (
            <Endings
              key={table.title}
              caption={
                <>
                  {table.title}
                  {table.note && (
                    <span className="caption-note">{keepEndings(table.note)}</span>
                  )}
                </>
              }
              rows={table.rows}
              isWide
            />
          ))}
        </div>
      </section>
      {verbs.length > 0 && (
        <section>
          <h2>{t("ruleVerbs")}</h2>
          <Signals signals={verbs} />
        </section>
      )}
      {prepositions.length > 0 && (
        <section>
          <h2>{t("rulePrepositions")}</h2>
          <Signals signals={prepositions} />
        </section>
      )}
      <section>
        <h2>{t("ruleTraps")}</h2>
        <Points points={rule.traps} />
      </section>
    </article>
  );
}

/** What to read before the exercises: a rule, a word list or letters. */
export function RulePage({ skillCode }: { skillCode: string }) {
  const { t, language } = useI18n();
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
  return <RuleArticle rule={query.data} />;
}
