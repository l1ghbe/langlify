import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type EndingsSheet, type Section } from "../api/client";
import { useI18n } from "../i18n";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { MarkedText } from "./MarkedText";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

const NUMBERS = ["singular", "plural"] as const;

/** "kaw[ę]" shows "-ę" and the word under it. "dom[]" has no ending. */
function Form({ text }: { text: string }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const ending = text.match(/\[(.*)\]/)?.[1];
  return (
    <span className="sheet-form" lang={language}>
      <strong aria-hidden="true">{ending ? `-${ending}` : "–"}</strong>
      <span>
        <MarkedText text={text} />
        {!ending && <span className="visually-hidden">{t("sheetNoEnding")}</span>}
      </span>
    </span>
  );
}

function Sheet({ sheet, section }: { sheet: EndingsSheet; section: Section }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const [number, setNumber] = useState<(typeof NUMBERS)[number]>("singular");
  const [isTest, setIsTest] = useState(false);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  return (
    <section className="map sheet" aria-labelledby="screen-title">
      <BackLink href={codePath(section.code)} title={section.title} />
      <Title id="screen-title" className="screen-title sheet-title" text={sheet.title} />
      <p className="screen-about">{sheet.about}</p>
      <div className="sheet-tools">
        <div className="sheet-numbers" role="group" aria-label={t("sheetNumber")}>
          {NUMBERS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === number}
              onClick={() => setNumber(item)}
            >
              {t(item === "singular" ? "ruleSingular" : "rulePlural")}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setIsTest(!isTest);
            setOpened(new Set());
          }}
        >
          {t(isTest ? "sheetShow" : "sheetTest")}
        </button>
      </div>
      <table className="sheet-table">
        <thead>
          <tr>
            {sheet.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        {sheet.rows.map((row) => {
          const topic = section.topics.find((item) => item.code === row.code);
          return (
            <tbody key={row.code}>
              <tr>
                <th scope="rowgroup" colSpan={sheet.columns.length}>
                  <Link className="sheet-name" href={codePath(row.code)} lang={language}>
                    {topic?.name}
                  </Link>{" "}
                  <span>{topic?.title}</span>
                </th>
              </tr>
              <tr>
                {row[number].map((form, index) => {
                  const key = `${number} ${row.code} ${index}`;
                  return (
                    <td key={key}>
                      {isTest && !opened.has(key) ? (
                        <button
                          type="button"
                          className="sheet-hidden"
                          aria-label={`${t("sheetOpen")}: ${topic?.name}, ${sheet.columns[index]}`}
                          onClick={() => setOpened(new Set([...opened, key]))}
                        >
                          ?
                        </button>
                      ) : (
                        <Form text={form} />
                      )}
                    </td>
                  );
                })}
              </tr>
              {!isTest && (
                <tr>
                  <td className="sheet-notes" colSpan={sheet.columns.length}>
                    <p lang={language}>{row.signals}</p>
                    <p>{row.tip}</p>
                  </td>
                </tr>
              )}
            </tbody>
          );
        })}
      </table>
    </section>
  );
}

/** Every ending on one screen: to look through before an exam, or to test oneself. */
export function SheetScreen({ section }: { section: Section }) {
  const { t, language } = useI18n();
  const query = useQuery({
    queryKey: ["comparison", section.code, language],
    queryFn: () => api.comparison(section.code),
    placeholderData: keepPreviousData,
  });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;
  return query.data.sheet && <Sheet sheet={query.data.sheet} section={section} />;
}
