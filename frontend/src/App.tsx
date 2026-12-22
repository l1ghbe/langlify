import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { api } from "./api/client";
import { Notice } from "./components/Notice";
import { Practice } from "./components/Practice";
import { createTranslator, I18nContext, type Language } from "./i18n";

const LANGUAGES: { code: Language; name: string }[] = [
  { code: "ru", name: "Русский" },
  { code: "en", name: "English" },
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
            <label className="language">
              <span className="visually-hidden">{t("languageLabel")}</span>
              <select
                value={me.data.base_language}
                onChange={(event) => setLanguage.mutate(event.target.value as Language)}
              >
                {LANGUAGES.map(({ code, name }) => (
                  <option key={code} value={code} lang={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </header>
        <main>
          {me.isPending && <Notice text={t("loading")} />}
          {me.isError && (
            <Notice text={t("loadFailed")} action={t("retry")} onAction={() => me.refetch()} />
          )}
          {me.data && <Practice skillCode="pl.case.accusative" />}
        </main>
      </div>
    </I18nContext>
  );
}
