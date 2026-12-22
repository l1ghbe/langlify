import { useI18n } from "../i18n";

export interface Counts {
  total: number;
  answered: number;
  due: number;
}

/** The state in words: colour and shape are never the only sign. */
export function Progress({ of }: { of: Counts }) {
  const { t, plural } = useI18n();
  if (!of.total) return t("soon");
  if (of.due) return <strong>{plural("topicDue", of.due)}</strong>;
  if (!of.answered) return t("newTopic");
  return t("progress", { answered: of.answered, total: of.total });
}

export const isDone = (counts: Counts) => counts.total > 0 && counts.answered === counts.total;
