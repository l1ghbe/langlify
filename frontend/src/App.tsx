import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  type ExamGoal,
  type HomeData,
  type Me,
  type MeChanges,
  SIGNED_OUT,
  type Start,
  type Topic,
} from "./api/client";
import { forgetDrafts, rememberAccount } from "./device";
import { AccountMenu } from "./components/AccountMenu";
import { AuthScreen } from "./components/AuthScreen";
import { Brand } from "./components/Brand";
import { Flag } from "./components/Flag";
import { ComparisonScreen } from "./components/ComparisonScreen";
import { ExamPractice } from "./components/ExamPractice";
import { ExamScreen } from "./components/ExamScreen";
import { ExamTest } from "./components/ExamTest";
import { Home } from "./components/Home";
import { LanguageChoice, useLanguages } from "./components/LanguageChoice";
import { LanguageScreen } from "./components/LanguageScreen";
import { KeysScreen } from "./components/KeysScreen";
import { LevelPrompt, LevelScreen } from "./components/LevelScreen";
import { LevelTest } from "./components/LevelTest";
import type { Learn } from "./components/Plan";
import { Notice } from "./components/Notice";
import { OtherLanguage } from "./components/OtherLanguage";
import { Practice } from "./components/Practice";
import { ProfileScreen } from "./components/ProfileScreen";
import { SectionScreen, TopicScreen, TopicsScreen } from "./components/SectionScreen";
import { Select } from "./components/Select";
import { SettingsScreen } from "./components/SettingsScreen";
import { SheetScreen } from "./components/SheetScreen";
import { HomeSkeleton, mayHaveTabs, Skeleton, TabsSkeleton } from "./components/Skeleton";
import { Stories, StoryScreen } from "./components/Stories";
import { type Tab, Tabs } from "./components/Tabs";
import { TensesScreen } from "./components/TensesScreen";
import { TopicStart } from "./components/TopicStart";
import { createTranslator, I18nContext, type Language, useI18n } from "./i18n";
import { guessLanguage, LANGUAGES } from "./languages";
import { findScreen, nextStory, partPath, placesByCode, type Screen, storiesPath, topicsOf, topicsPath } from "./map";
import { useIsPhone } from "./phone";
import { codePath, HOME, LEARN, Link, navigate, usePath } from "./router";
import { LettersContext, TargetLanguageContext } from "./targetLanguage";
import { GlossaryContext } from "./words";
import { WordHelp } from "./components/WordHelp";

/** Where a topic was opened: the list of its parts, or its section. */
function backFrom(home: HomeData, topic: Topic) {
  if (topic.parts.length > 1) return { href: codePath(topic.code), title: topic.name };
  const section = home.sections.find((item) => item.topics.includes(topic));
  return section ? { href: codePath(section.code), title: section.title } : undefined;
}

/** What to do after a topic, if there is anything else. */
function following(home: HomeData, code: string) {
  const next = home.next_topic?.code === code ? null : home.next_topic;
  const place = next && placesByCode(home).get(next.code);
  return place ? { href: partPath(place.topic, place.part), title: place.part.title ?? place.topic.title, name: place.topic.name } : undefined;
}

function storyLink(home: HomeData, me: Me) {
  const story = nextStory(home, me.level);
  return story && { href: codePath(story.code), title: story.title };
}

interface ContentProps {
  home: HomeData;
  screen: Screen;
  me: Me;
  onStart: (start: Start) => void;
  onGoal: (goal: ExamGoal) => void;
  onChange: (changes: MeChanges) => Promise<unknown>;
  onDeleted: () => void;
  onLearn: Learn;
}

function Content({ home, screen, me, onStart, onGoal, onChange, onDeleted, onLearn }: ContentProps) {
  const { t } = useI18n();
  const isPhone = useIsPhone();
  switch (screen.kind) {
    case "home":
      return <Home home={home} me={me} onStart={onStart} onLearn={onLearn} />;
    case "section":
      return (
        <SectionScreen
          key={screen.section.code}
          section={screen.section}
          level={me.level}
          back={isPhone ? { href: topicsPath(home), title: t("topics") } : undefined}
        />
      );
    case "topics":
      return <TopicsScreen home={home} />;
    case "comparison":
      return <ComparisonScreen section={screen.section} />;
    case "sheet":
      return <SheetScreen section={screen.section} />;
    case "tenses":
      return <TensesScreen section={screen.section} topics={topicsOf(home)} />;
    case "keys":
      return <KeysScreen key={me.base_language} known={me.base_language} />;
    case "language":
      return <LanguageScreen code={home.language} />;
    case "stories":
      return <Stories stories={home.stories} />;
    case "story":
      return <StoryScreen key={screen.story.code} card={screen.story} home={home} />;
    case "level":
      return <LevelScreen key={screen.level.code} level={screen.level} home={home} />;
    case "levelTest":
      return <LevelTest key={screen.level.code} level={screen.level} home={home} />;
    case "levelPrompt":
      return (
        <LevelPrompt key={screen.prompt} level={screen.level} home={home} promptId={screen.prompt} />
      );
    case "exam":
      return <ExamScreen exam={screen.exam} home={home} me={me} onGoal={onGoal} />;
    case "examPart":
      return <ExamPractice exam={screen.exam} part={screen.part} taskId={screen.task} />;
    case "examTest":
      return <ExamTest key={screen.test} exam={screen.exam} test={screen.test} />;
    case "topic":
      return <TopicScreen topic={screen.topic} />;
    case "today":
      return (
        <Practice
          key="today"
          skillCode={null}
          back={{ href: HOME, title: t("myWay") }}
          following={following(home, "")}
          story={storyLink(home, me)}
        />
      );
    case "minute":
      return (
        <Practice
          key="minute"
          skillCode={null}
          isShort
          back={{ href: HOME, title: t("myWay") }}
          story={storyLink(home, me)}
        />
      );
    case "part":
      return (
        <TopicStart
          key={screen.part.code}
          topic={screen.topic}
          part={screen.part}
          back={backFrom(home, screen.topic)}
        />
      );
    case "practice":
      return (
        <Practice
          key={screen.part.code}
          skillCode={screen.part.code}
          back={{ href: partPath(screen.topic, screen.part), title: t("rule") }}
          following={following(home, screen.part.code)}
        />
      );
    case "more":
      return (
        <Practice
          key={`${screen.part.code}-more`}
          skillCode={screen.part.code}
          isMore
          back={{ href: partPath(screen.topic, screen.part), title: t("rule") }}
          following={following(home, screen.part.code)}
        />
      );
    case "profile":
      return <ProfileScreen me={me} home={home} onStart={onStart} />;
    case "settings":
      return <SettingsScreen me={me} onChange={onChange} onDeleted={onDeleted} />;
    case "learn":
      return <LanguageChoice current={me.target_language} onChosen={onLearn} />;
    case "unknown":
      return (
        <OtherLanguage current={home.language} onLearn={onLearn}>
          <Notice title={t("notFoundTitle")} text={t("notFound")}>
            <Link className="primary" href={HOME}>
              {t("toHome")}
            </Link>
          </Notice>
        </OtherLanguage>
      );
  }
}

/** The tab that an address belongs to. A topic is inside its section. */
function openTab(home: HomeData, screen: Screen, isPhone: boolean): string | null {
  if (screen.kind === "topics") return topicsPath(home);
  if (isPhone && ["section", "comparison", "topic"].includes(screen.kind)) return topicsPath(home);
  if (screen.kind === "home") return HOME;
  if (screen.kind === "section" || screen.kind === "comparison")
    return codePath(screen.section.code);
  if (screen.kind === "stories") return storiesPath(home);
  if (screen.kind === "exam") return codePath(screen.exam.code);
  if (screen.kind !== "topic") return null;
  const section = home.sections.find((item) => item.topics.includes(screen.topic));
  return section ? codePath(section.code) : null;
}

/** A phone has four links under the thumb. A wider screen has a tab for every section. */
function tabsOf(home: HomeData, isPhone: boolean, names: Record<"way" | "topics" | "stories" | "exam", string>): Tab[] {
  const stories = home.stories.length ? [{ href: storiesPath(home), title: names.stories, icon: "stories" as const }] : [];
  const sections = home.sections.map(({ code, title }) => ({ href: codePath(code), title }));
  return [
    { href: HOME, title: names.way, icon: "way" },
    ...(isPhone ? [{ href: topicsPath(home), title: names.topics, icon: "topics" as const }] : sections),
    ...stories,
    ...home.exams.map(({ code, title }) => ({
      href: codePath(code),
      title: isPhone ? names.exam : title,
      icon: "exam" as const,
    })),
  ];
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

interface SignedInProps {
  me: Me;
  onSignedOut: () => void;
  /** Another language: other sections, levels and mistakes. */
  onLearn: Learn;
}

/** Everything after signing in. */
function SignedIn({ me, onSignedOut, onLearn }: SignedInProps) {
  const queryClient = useQueryClient();
  const path = usePath();
  const change = useMutation({
    mutationFn: api.setMe,
    onSuccess: (updated) => queryClient.setQueryData(["me"], updated),
  });
  const signOut = useMutation({ mutationFn: api.signOut, onSuccess: onSignedOut });
  const setStart = useMutation({
    mutationFn: (start: Start) => api.setStart(start, me.target_language),
    onError: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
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
  const { t } = useI18n();
  const home = useQuery({
    queryKey: ["home", me.target_language, me.base_language, me.ui_language],
    enabled: me.target_language !== null,
    queryFn: api.home,
    placeholderData: keepPreviousData,
  });

  const isPhone = useIsPhone();
  const learned = useLanguages().data?.find((item) => item.code === me.target_language);
  const productName = me.product_name;
  const screen: Screen = home.data ? findScreen(home.data, path) : { kind: "unknown" };
  const screenName =
    screen.kind === "today" || screen.kind === "minute" || screen.kind === "topics" || screen.kind === "profile" || screen.kind === "settings" || screen.kind === "learn" || screen.kind === "keys"
      ? t(screen.kind)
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
                : "level" in screen
                  ? screen.level.code
                  : screen.kind === "language"
                    ? t("languageAbout")
                : home.data && screen.kind === "unknown"
                  ? t("notFoundTitle")
                  : null;
  useEffect(() => {
    document.title = screenName ? `${screenName} · ${productName}` : productName;
  }, [productName, screenName]);

  const tabs = home.data
    ? tabsOf(home.data, isPhone, {
        way: t(isPhone ? "wayShort" : "myWay"),
        topics: t("topics"),
        stories: t("stories"),
        exam: t("examShort"),
      })
    : [];
  const tab = home.data ? openTab(home.data, screen, isPhone) : null;
  // The first question has the screen to itself, and so has practice.
  const isFirstVisit = me.level === null && screen.kind === "home";
  const hasTabs = tab !== null && !isFirstVisit;
  // The button under a rule counts the phrases that are left.
  const showsProgress = screen.kind === "part";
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
    if (hasTabs || showsProgress) void queryClient.invalidateQueries({ queryKey: ["home"] });
  }, [path, hasTabs, showsProgress, queryClient]);

  return (
    <TargetLanguageContext value={home.data?.language}>
      <LettersContext value={home.data?.letters ?? ""}>
      <GlossaryContext value={home.data?.has_glossary ?? false}>
      <div className="page">
        <header>
          {isPhone && learned ? (
            <Link className="learned" href={LEARN}>
              <Flag flag={learned.flag} />
              {learned.title[me.ui_language]}
              {me.level && <span className="learned-level">{me.level}</span>}
            </Link>
          ) : (
            <Link className="brand" href={HOME}>
              <Brand name={productName} />
            </Link>
          )}
          <AccountMenu
            name={me.name}
            learned={learned && { title: learned.title[me.ui_language], flag: learned.flag }}
            onSignOut={() => signOut.mutate()}
          />
        </header>
        {signOut.isError && (
          <p className="form-error" role="alert">
            {t("signOutFailed")}
          </p>
        )}
        {hasTabs && <Tabs key={String(isPhone)} tabs={tabs} current={tab} isBar={isPhone} />}
        {home.isLoading && me.level !== null && mayHaveTabs(path) && <TabsSkeleton />}
        {home.data?.has_glossary && <WordHelp language={home.data.language} />}
        <main ref={main} tabIndex={-1} data-from={direction}>
          {me.target_language === null ? (
            <LanguageChoice current={null} onChosen={onLearn} />
          ) : home.isError ? (
            <Notice
              text={t("loadFailed")}
              action={t("retry")}
              onAction={() => void home.refetch()}
            />
          ) : home.data ? (
            <Content
              home={home.data}
              screen={screen}
              me={me}
              onStart={(start) => setStart.mutate(start)}
              onGoal={(goal) => setGoal.mutate(goal)}
              onChange={change.mutateAsync}
              onDeleted={onSignedOut}
              onLearn={onLearn}
            />
          ) : mayHaveTabs(path) ? (
            <HomeSkeleton />
          ) : (
            <Skeleton />
          )}
        </main>
      </div>
      </GlossaryContext>
      </LettersContext>
    </TargetLanguageContext>
  );
}

interface SignedOutProps {
  language: Language;
  onLanguage: (language: Language) => void;
  onSignedIn: (me: Me) => void;
}

function SignedOut({ language, onLanguage, onSignedIn }: SignedOutProps) {
  const { t } = useI18n();
  const app = useQuery({ queryKey: ["app"], queryFn: api.app });
  const productName = app.data?.product_name;
  useEffect(() => {
    if (productName) document.title = productName;
  }, [productName]);
  return (
    <div className="page">
      <header>
        <span className="brand">
          <Brand name={productName} />
        </span>
        <Select
          label={t("languageLabel")}
          value={language}
          options={LANGUAGES}
          onChange={onLanguage}
        />
      </header>
      <main>
        <AuthScreen onSignedIn={onSignedIn} />
      </main>
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  // Another tab may have changed the language.
  const me = useQuery({ queryKey: ["me"], queryFn: api.me, refetchOnWindowFocus: true });
  // Chosen or guessed before the account tells it.
  const [guess, setGuess] = useState(guessLanguage);
  const language = me.data?.ui_language ?? guess;
  const i18n = useMemo(() => createTranslator(language), [language]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const isSignedIn = Boolean(me.data);
  useEffect(() => {
    if (isSignedIn) rememberAccount();
  }, [isSignedIn]);

  /** Nothing of one user may stay on the screen of the next one. */
  const setUser = useCallback(
    (user: Me | null) => {
      queryClient.removeQueries({ predicate: (query) => !["me", "languages"].includes(String(query.queryKey[0])) });
      queryClient.setQueryData(["me"], user);
    },
    [queryClient],
  );

  useEffect(() => {
    const onSignedOut = () => setUser(null);
    window.addEventListener(SIGNED_OUT, onSignedOut);
    return () => window.removeEventListener(SIGNED_OUT, onSignedOut);
  }, [setUser]);

  return (
    <I18nContext value={i18n}>
      {me.data ? (
        <SignedIn
          key={`${me.data.email}-${me.data.target_language}`}
          me={me.data}
          onLearn={(updated, path = HOME) => {
            navigate(path);
            setUser(updated);
          }}
          onSignedOut={() => {
            setGuess(language);
            forgetDrafts();
            navigate(HOME);
            setUser(null);
          }}
        />
      ) : me.data === null ? (
        <SignedOut language={language} onLanguage={setGuess} onSignedIn={setUser} />
      ) : (
        <div className="page">
          <header />
          <main>
            {me.isError ? (
              <Notice
                text={i18n.t("loadFailed")}
                action={i18n.t("retry")}
                onAction={() => void me.refetch()}
              />
            ) : (
              <HomeSkeleton />
            )}
          </main>
        </div>
      )}
    </I18nContext>
  );
}
