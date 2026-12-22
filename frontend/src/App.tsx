import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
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
  const language = me.data?.ui_language ?? "ru";
  const i18n = useMemo(() => createTranslator(language), [language]);
  const { t } = i18n;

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
          {me.data && (
            <Select
              label={t("languageLabel")}
              value={me.data.base_language}
              options={LANGUAGES}
              onChange={(code) => setLanguage.mutate(code)}
            />
          )}
        </header>
        <main>
          {me.isPending && <Skeleton />}
          {me.isError && (
            <Notice text={t("loadFailed")} action={t("retry")} onAction={() => me.refetch()} />
          )}
          {me.data && <Practice skillCode="pl.case.accusative" />}
        </main>
      </div>
    </I18nContext>
  );
}
