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

  // The dialog leaves smoothly, and only then is taken off the page.
  const leave = async () => {
    const running = dialog.current?.getAnimations?.() ?? [];
    await Promise.allSettled(running.map((animation) => animation.finished));
    onClose();
  };

  return (
    <dialog ref={dialog} className="rule-dialog" aria-label={t("rule")} onClose={leave}>
      <div className="rule-close">
        {/* close() also returns focus to the button that opened the rule. */}
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
          {t("close")}
        </button>
      </div>
      <RulePage skillCode={skillCode} />
    </dialog>
  );
}
