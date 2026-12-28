import { useContext, useState } from "react";
import { useI18n } from "../i18n";
import { GlossaryContext, knowsWordHelp } from "../words";

/** Says that words can be pressed, until the first one has been. */
export function WordTip() {
  const { t } = useI18n();
  const hasGlossary = useContext(GlossaryContext);
  const [isKnown] = useState(knowsWordHelp);
  return hasGlossary && !isKnown ? <p className="word-tip">{t("wordTip")}</p> : null;
}
