import type { CSSProperties } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type LearnedLanguage, type Me } from "../api/client";
import { useMeasured, widthOf } from "../fit";
import { useI18n } from "../i18n";
import { openWithCurtain } from "../motion";
import { HOME } from "../router";
import { BackLink } from "./BackLink";
import { Flag } from "./Flag";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

/** The list hardly ever changes, so every screen shares it. */
export const useLanguages = () =>
  useQuery({ queryKey: ["languages"], queryFn: api.languages, staleTime: Number.POSITIVE_INFINITY });

/** As large as its card allows. */
function Hello({ item }: { item: LearnedLanguage }) {
  const width = useMeasured(() => widthOf(item.hello));
  return (
    <span className="learn-hello" lang={item.code} style={{ "--width": width } as CSSProperties}>
      {item.hello}
    </span>
  );
}

interface Props {
  /** null: a new user, and this is the first question. */
  current: string | null;
  onChosen: (me: Me) => void;
}

/** What to learn. Each language says hello, and the pressed one fills the screen. */
export function LanguageChoice({ current, onChosen }: Props) {
  const { t, language } = useI18n();
  const languages = useLanguages();
  const learn = useMutation({ mutationFn: api.learn });
  if (languages.isError)
    return (
      <Notice text={t("loadFailed")} action={t("retry")} onAction={() => languages.refetch()} />
    );
  if (!languages.data) return <HomeSkeleton />;

  const choose = async (item: LearnedLanguage, card: Element) => {
    if (learn.isPending) return;
    try {
      const me = await learn.mutateAsync(item.code);
      await openWithCurtain(card, item.hello, item.code, () => onChosen(me));
    } catch {
      // The message is under the cards.
    }
  };
  return (
    <section className="start" aria-labelledby="learn-title">
      {current && <BackLink href={HOME} title={t("myWay")} />}
      <Title id="learn-title" className="screen-title" text={t("learnTitle")} />
      <p className="screen-about">{t(current ? "learnAgain" : "learnAbout")}</p>
      <ul className="learn-cards">
        {languages.data.map((item) => (
          <li key={item.code}>
            <button
              type="button"
              className="learn-card"
              aria-pressed={item.code === current}
              onClick={(event) => void choose(item, event.currentTarget)}
            >
              <span className="learn-title">
                <Flag flag={item.flag} />
                {item.title[language]}
              </span>
              <Hello item={item} />
              <span className="learn-fact">{item.fact[language]}</span>
              <span className="learn-about">{item.about[language]}</span>
              {item.code === current && <span className="learn-now">{t("learnNow")}</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="form-error" role="alert">
        {learn.isError && t("loadFailed")}
      </p>
    </section>
  );
}
