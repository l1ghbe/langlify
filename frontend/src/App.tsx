import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { api, type HomeData } from "./api/client";
import { Home } from "./components/Home";
import { Notice } from "./components/Notice";
import { Practice } from "./components/Practice";
import { Select, type SelectOption } from "./components/Select";
import { HomeSkeleton, Skeleton } from "./components/Skeleton";
import { createTranslator, I18nContext, type Language, useI18n } from "./i18n";
import { HOME, Link, TODAY, topicPath, usePath } from "./router";
import { TargetLanguageContext } from "./targetLanguage";

const LANGUAGES: SelectOption<Language>[] = [
  { value: "ru", name: "Русский", lang: "ru" },
  { value: "en", name: "English", lang: "en" },
];

const findTopic = (home: HomeData | undefined, path: string) =>
  home?.sections
    .flatMap((section) => section.topics)
    .find((topic) => topic.total > 0 && topicPath(topic.code) === path);

function Screen({ home, path }: { home: HomeData; path: string }) {
  const { t } = useI18n();
  const topic = findTopic(home, path);
  if (path === HOME) return <Home home={home} />;
  if (path === TODAY) return <Practice key={path} skillCode={null} />;
  if (topic) return <Practice key={path} skillCode={topic.code} />;
  return (
    <Notice text={t("notFound")}>
      <Link className="primary" href={HOME}>
        {t("toHome")}
      </Link>
    </Notice>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const path = usePath();
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const setLanguage = useMutation({
    mutationFn: api.setLanguage,
    onSuccess: (updated) => queryClient.setQueryData(["me"], updated),
  });
  const language = me.data?.ui_language ?? "ru";
  const i18n = useMemo(() => createTranslator(language), [language]);
  const { t } = i18n;
  const home = useQuery({
    queryKey: ["home", language],
    queryFn: api.home,
    placeholderData: keepPreviousData,
  });
  const failed = [me, home].filter((query) => query.isError);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const productName = me.data?.product_name;
  const topicName = findTopic(home.data, path)?.name;
  const screenName = path === TODAY ? t("today") : topicName;
  useEffect(() => {
    if (productName) document.title = screenName ? `${screenName} · ${productName}` : productName;
  }, [productName, screenName]);

  // The link that was pressed is gone with its screen, so the keyboard goes on from the new one.
  const main = useRef<HTMLElement>(null);
  const shownPath = useRef(path);
  useEffect(() => {
    if (shownPath.current === path) return;
    shownPath.current = path;
    main.current?.focus({ preventScroll: true });
    // Answers given on the last screen have changed the progress.
    if (path === HOME) void queryClient.invalidateQueries({ queryKey: ["home"] });
  }, [path, queryClient]);

  return (
    <I18nContext value={i18n}>
      <TargetLanguageContext value={home.data?.language}>
        <div className="page">
          <header>
            <Link className="brand" href={HOME}>
              {productName}
            </Link>
            {me.data && (
              <Select
                label={t("languageLabel")}
                value={me.data.base_language}
                options={LANGUAGES}
                onChange={(code) => setLanguage.mutate(code)}
              />
            )}
          </header>
          <main ref={main} tabIndex={-1}>
            {failed.length > 0 ? (
              <Notice
                text={t("loadFailed")}
                action={t("retry")}
                onAction={() => failed.forEach((query) => query.refetch())}
              />
            ) : me.data && home.data ? (
              <Screen home={home.data} path={path} />
            ) : path === HOME ? (
              <HomeSkeleton />
            ) : (
              <Skeleton />
            )}
          </main>
        </div>
      </TargetLanguageContext>
    </I18nContext>
  );
}
