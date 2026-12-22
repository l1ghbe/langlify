import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { api } from "./api/client";
import { Notice } from "./components/Notice";
import { Practice } from "./components/Practice";
import { Select, type SelectOption } from "./components/Select";
import { Skeleton } from "./components/Skeleton";
import { createTranslator, I18nContext, type Language } from "./i18n";

const LANGUAGES: SelectOption<Language>[] = [
  { value: "ru", name: "Русский", lang: "ru" },
  { value: "en", name: "English", lang: "en" },
];

export function App() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const setLanguage = useMutation({
    mutationFn: api.setLanguage,
    onSuccess: (updated) => queryClient.setQueryData(["me"], updated),
  });
  // Remembered in this browser only: it is a place in the app, not progress.
  const [topic, setTopic] = useState(() => localStorage.getItem("topic"));
  const language = me.data?.ui_language ?? "ru";
  const i18n = useMemo(() => createTranslator(language), [language]);
  const { t } = i18n;
  const skills = useQuery({
    queryKey: ["skills", language],
    queryFn: api.skills,
    placeholderData: keepPreviousData,
  });
  const current = skills.data?.find((skill) => skill.code === topic) ?? skills.data?.[0];
  const failed = [me, skills].filter((query) => query.isError);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const productName = me.data?.product_name;
  useEffect(() => {
    if (productName) document.title = productName;
  }, [productName]);

  return (
    <I18nContext value={i18n}>
      <div className="page">
        <header>
          <span className="brand">{productName}</span>
          <div className="settings">
            {me.data && current && (
              <Select
                label={t("topicLabel")}
                value={current.code}
                options={(skills.data ?? []).map(({ code, name }) => ({ value: code, name, lang: "pl" }))}
                onChange={(code) => {
                  localStorage.setItem("topic", code);
                  setTopic(code);
                }}
              />
            )}
            {me.data && (
              <Select
                label={t("languageLabel")}
                value={me.data.base_language}
                options={LANGUAGES}
                onChange={(code) => setLanguage.mutate(code)}
              />
            )}
          </div>
        </header>
        <main>
          {failed.length > 0 ? (
            <Notice
              text={t("loadFailed")}
              action={t("retry")}
              onAction={() => failed.forEach((query) => query.refetch())}
            />
          ) : me.data && current ? (
            <Practice key={current.code} skillCode={current.code} />
          ) : (
            <Skeleton />
          )}
        </main>
      </div>
    </I18nContext>
  );
}
