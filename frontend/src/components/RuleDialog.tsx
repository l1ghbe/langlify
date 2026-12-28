import { useEffect, useRef } from "react";
import { useI18n } from "../i18n";
import { RulePage } from "./RulePage";

/** The rule on top of practice: the phrase underneath stays as it is. The browser handles Escape. */
export function RuleDialog({ skillCode, onClose }: { skillCode: string; onClose: () => void }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="rule-dialog" aria-label={t("rule")} onClose={onClose}>
      <div className="rule-close">
        {/* close() also returns focus to the button that opened the rule. */}
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
          {t("close")}
        </button>
      </div>
      {/* After a mistake somebody looks for one word, so nothing is folded. */}
      <RulePage skillCode={skillCode} isWhole />
    </dialog>
  );
}
