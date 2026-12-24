import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { formatDates } from "../dates";
import { useI18n } from "../i18n";
import { HOME } from "../router";
import { BackLink } from "./BackLink";
import { Flag } from "./Flag";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

/** Who speaks the language, where it comes from and what it is famous for. */
export function LanguageScreen({ code }: { code: string }) {
  const { t, language } = useI18n();
  const query = useQuery({
    queryKey: ["language", code, language],
    queryFn: () => api.language(code),
    placeholderData: keepPreviousData,
  });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;

  const page = query.data;
  return (
    <article className="map language-page" aria-labelledby="screen-title">
      <BackLink href={HOME} title={t("myWay")} />
      <Flag flag={page.flag} className="flag flag-wide" />
      <Title id="screen-title" className="screen-title" text={page.title} />
      <p className="screen-about">{page.lead}</p>

      <ul className="language-numbers">
        {page.numbers.map((item) => (
          <li key={item.label}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>

      <section className="language-part">
        <h2>{t("languageWords")}</h2>
        <ul className="language-words">
          {page.words.map((item) => (
            <li key={item.word}>
              <strong lang={page.code}>{item.word}</strong>
              <b>{item.meaning}</b>
              <p>{item.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="language-part">
        <h2>{t("languagePlaces")}</h2>
        <dl>
          {page.places.map((item) => (
            <div key={item.name}>
              <dt>{item.name}</dt>
              <dd>{item.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="language-part">
        <h2>{t("languageHistory")}</h2>
        <ol className="language-history">
          {page.history.map((item) => (
            <li key={item.when}>
              <strong>{item.when}</strong>
              <p>{item.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="language-part">
        <h2>{t("languageFamous")}</h2>
        <dl>
          {page.famous.map((item) => (
            <div key={item.title}>
              <dt>{item.title}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="language-part">
        <h2>{t("languageSources")}</h2>
        <div>
          <ul className="exam-links">
            {page.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noreferrer">
                  {link.title}
                </a>
              </li>
            ))}
          </ul>
          <p>{t("languageChecked", { date: formatDates(language, page.checked_on) })}</p>
        </div>
      </section>
    </article>
  );
}
