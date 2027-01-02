import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api } from "../api/client";
import { useI18n } from "../i18n";
import { HOME, Link } from "../router";
import { useLanguages } from "./LanguageChoice";
import { Notice } from "./Notice";
import type { Learn } from "./Plan";

interface Props {
  current: string;
  onLearn: Learn;
  /** What to show when the address belongs to no language. */
  children: ReactNode;
}

/** A link to another language is not a mistake. It only needs the language to be changed. */
export function OtherLanguage({ current, onLearn, children }: Props) {
  const { t, language } = useI18n();
  const learn = useMutation({ mutationFn: api.learn });
  const path = window.location.pathname;
  const code = path.split("/")[1];
  const other = useLanguages().data?.find((item) => item.code === code && code !== current);
  if (!other) return children;
  const name = other.title[language];
  return (
    <Notice
      title={name}
      text={t(learn.isError ? "loadFailed" : "otherLanguage")}
      action={t("otherLanguageOpen", { name })}
      onAction={() => learn.mutate(other.code, { onSuccess: (me) => onLearn(me, path) })}
    >
      <Link className="secondary" href={HOME}>
        {t("toHome")}
      </Link>
    </Notice>
  );
}
