import { useState } from "react";
import type { Exercise } from "../api/client";
import { useI18n } from "../i18n";

interface Props {
  exercise: Exercise;
  isAnswered: boolean;
}

/** What the phrase means. If that gives the answer away, it opens only on request. */
export function Translation({ exercise, isAnswered }: Props) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  if (exercise.is_translation_hidden && !isAnswered && !isOpen) {
    return (
      <p className="translation">
        <button type="button" className="quiet translation-open" onClick={() => setIsOpen(true)}>
          {t("showTranslation")}
        </button>
      </p>
    );
  }
  return (
    <p key={exercise.translation} className="translation swap">
      {exercise.translation}
    </p>
  );
}
