import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, type EndingRow, type Example as ExampleData, type RulePoint, type SignalWord } from "../api/client";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";
import { MarkedText } from "./MarkedText";
import { Notice } from "./Notice";
import { Skeleton } from "./Skeleton";

/** Keeps "-ę" on one line: an invisible joiner after the hyphen forbids the break. */
const keepEndings = (text: string) => text.replace(/(?<!\p{L})-(?=\p{L})/gu, "-\u2060");

function Example({ example }: { example: ExampleData }) {
  return (
    <p className="example">
      <span className="example-text">
        <MarkedText text={example.text} />
      </span>
      <span className="example-translation">{example.translation}</span>
    </p>
  );
}

function Points({ points }: { points: RulePoint[] }) {
  return (
    <ul className="points">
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

function Endings({ caption, rows }: { caption: string; rows: EndingRow[] }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  return (
    <table className="endings-table">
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
              <span className="row-note">{keepEndings(row.note)}</span>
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
export function RulePage({ skillCode }: { skillCode: string }) {
  const { t, language: baseLanguage } = useI18n();
  const language = useTargetLanguage();
  const query = useQuery({
    queryKey: ["rule", skillCode, baseLanguage],
    queryFn: () => api.rule(skillCode),
    placeholderData: keepPreviousData,
  });

  if (query.isPending) return <Skeleton />;
  if (query.isError) {
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  }

  const rule = query.data;
  const verbs = rule.signals.filter((signal) => signal.kind === "verb");
  const prepositions = rule.signals.filter((signal) => signal.kind === "preposition");
  return (
    <article className="rule">
      <header className="rule-idea">
        <h1>
          <span className="rule-name" lang={language}>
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
          <Endings caption={t("ruleSingular")} rows={rule.singular} />
          <Endings caption={t("rulePlural")} rows={rule.plural} />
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
