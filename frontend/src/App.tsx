import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, type ExamGoal, type HomeData, type Me, type Start } from "./api/client";
import { ComparisonScreen } from "./components/ComparisonScreen";
import { ExamPractice } from "./components/ExamPractice";
import { ExamScreen } from "./components/ExamScreen";
import { ExamTest } from "./components/ExamTest";
import { Home } from "./components/Home";
import { Notice } from "./components/Notice";
import { Practice } from "./components/Practice";
import { Select, type SelectOption } from "./components/Select";
import { SectionScreen, TopicScreen } from "./components/SectionScreen";
import { HomeSkeleton, Skeleton } from "./components/Skeleton";
import { Stories, StoryScreen } from "./components/Stories";
import { Tabs } from "./components/Tabs";
import { createTranslator, I18nContext, type Language, useI18n } from "./i18n";
import { findScreen, type Screen, storiesPath } from "./map";
import { codePath, HOME, Link, usePath } from "./router";
import { TargetLanguageContext } from "./targetLanguage";

const LANGUAGES: SelectOption<Language>[] = [
  { value: "ru", name: "Русский", lang: "ru" },
  { value: "en", name: "English", lang: "en" },
];

interface ContentProps {
  home: HomeData;
  screen: Screen;
  me: Me;
  onStart: (start: Start) => void;
  onGoal: (goal: ExamGoal) => void;
}

function Content({ home, screen, me, onStart, onGoal }: ContentProps) {
  const { t } = useI18n();
  switch (screen.kind) {
    case "home":
      return <Home home={home} me={me} onStart={onStart} />;
    case "section":
      return <SectionScreen section={screen.section} />;
    case "comparison":
      return <ComparisonScreen section={screen.section} />;
    case "stories":
      return <Stories stories={home.stories} />;
    case "story":
      return <StoryScreen key={screen.story.code} card={screen.story} home={home} />;
    case "exam":
      return <ExamScreen exam={screen.exam} home={home} me={me} onGoal={onGoal} />;
    case "examPart":
      return <ExamPractice exam={screen.exam} part={screen.part} taskId={screen.task} />;
    case "examTest":
      return <ExamTest exam={screen.exam} />;
    case "topic":
      return <TopicScreen topic={screen.topic} />;
    case "today":
      return <Practice key="today" skillCode={null} />;
    case "part":
      return <Practice key={screen.part.code} skillCode={screen.part.code} />;
    case "unknown":
      return (
        <Notice text={t("notFound")}>
          <Link className="primary" href={HOME}>
            {t("toHome")}
          </Link>
        </Notice>
      );
  }
}

/** The tab that an address belongs to. A topic is inside its section. */
function openTab(home: HomeData, screen: Screen): string | null {
  if (screen.kind === "home") return HOME;
  if (screen.kind === "section" || screen.kind === "comparison")
    return codePath(screen.section.code);
  if (screen.kind === "stories") return storiesPath(home);
  if (screen.kind === "exam") return codePath(screen.exam.code);
  if (screen.kind !== "topic") return null;
  const section = home.sections.find((item) => item.topics.includes(screen.topic));
  return section ? codePath(section.code) : null;
}

/** Which side the content comes from: the same as the tab that was pressed. */
function useDirection(index: number) {
  const [last, setLast] = useState({ index, direction: "none" });
  if (last.index !== index) {
    const isBoth = last.index >= 0 && index >= 0;
    setLast({ index, direction: !isBoth ? "none" : index > last.index ? "right" : "left" });
  }
  return last.direction;
}

export function App() {
  const queryClient = useQueryClient();
  const path = usePath();
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const setLanguage = useMutation({
    mutationFn: api.setLanguage,
    onSuccess: (updated) => queryClient.setQueryData(["me"], updated),
  });
  const setStart = useMutation({
    mutationFn: api.setStart,
    onSuccess: (updated) => {
      queryClient.setQueryData(["me"], updated);
      // The next topic follows the level.
      return queryClient.invalidateQueries({ queryKey: ["home"] });
    },
  });
  const setGoal = useMutation({
    mutationFn: api.setGoal,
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
  const screen: Screen = home.data ? findScreen(home.data, path) : { kind: "unknown" };
  const screenName =
    screen.kind === "today"
      ? t("today")
      : "section" in screen
        ? screen.section.title
        : "exam" in screen
          ? screen.exam.title
          : "topic" in screen
            ? screen.topic.name
            : screen.kind === "stories"
              ? t("stories")
              : screen.kind === "story"
                ? screen.story.title
                : null;
  useEffect(() => {
    if (productName) document.title = screenName ? `${screenName} · ${productName}` : productName;
  }, [productName, screenName]);

  const tabs = home.data
    ? [
        { href: HOME, title: t("myWay") },
        ...home.data.sections.map(({ code, title }) => ({ href: codePath(code), title })),
        ...(home.data.stories.length > 0 ? [{ href: storiesPath(home.data), title: t("stories") }] : []),
        ...home.data.exams.map(({ code, title }) => ({ href: codePath(code), title })),
      ]
    : [];
  const tab = home.data ? openTab(home.data, screen) : null;
  // The first question has the screen to itself, and so has practice.
  const isFirstVisit = me.data?.level === null && screen.kind === "home";
  const hasTabs = tab !== null && !isFirstVisit;
  const direction = useDirection(tabs.findIndex((item) => item.href === tab));

  // The link that was pressed is gone with its screen, so the keyboard goes on from the new one.
  const main = useRef<HTMLElement>(null);
  const shownPath = useRef(path);
  useEffect(() => {
    if (shownPath.current === path) return;
    shownPath.current = path;
    // A tab is still there after it was pressed, and keeps the focus.
    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
    // Answers given on the last screen have changed the progress.
    if (hasTabs) void queryClient.invalidateQueries({ queryKey: ["home"] });
  }, [path, hasTabs, queryClient]);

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
          {hasTabs && <Tabs tabs={tabs} current={tab} />}
          <main ref={main} tabIndex={-1} data-from={direction}>
            {failed.length > 0 ? (
              <Notice
                text={t("loadFailed")}
                action={t("retry")}
                onAction={() => failed.forEach((query) => query.refetch())}
              />
            ) : me.data && home.data ? (
              <Content
                home={home.data}
                screen={screen}
                me={me.data}
                onStart={(start) => setStart.mutate(start)}
                onGoal={(goal) => setGoal.mutate(goal)}
              />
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
