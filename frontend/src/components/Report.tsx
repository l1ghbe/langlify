import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { useI18n } from "../i18n";

/** "Something is wrong here": about the exercise itself and not about the user's answer. */
export function Report({ exerciseId, isHidden = false }: { exerciseId: string; isHidden?: boolean }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [comment, setComment] = useState("");
  const report = useMutation({
    mutationFn: () => api.report(exerciseId, comment.trim()),
    onSuccess: () => dialog.current?.close(),
  });
  // The button that opened the dialog is gone, so the keyboard goes on from the thanks.
  const thanks = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (report.isSuccess) thanks.current?.focus({ preventScroll: true });
  }, [report.isSuccess]);
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (comment.trim() && !report.isPending) report.mutate();
  };
  return (
    <div className={isHidden ? "report hidden" : "report"}>
      {report.isSuccess ? (
        <p ref={thanks} role="status" tabIndex={-1}>{t("reportThanks")}</p>
      ) : (
        <button type="button" className="quiet" onClick={() => dialog.current?.showModal()}>
          {t("report")}
        </button>
      )}
      {/* The browser keeps the focus inside, closes on Escape and returns the focus. */}
      <dialog ref={dialog} className="report-dialog" aria-labelledby="report-title">
        <form className="form" onSubmit={send}>
          <h2 id="report-title">{t("reportTitle")}</h2>
          <label>
            {t("reportAbout")}
            <textarea
              rows={4}
              maxLength={500}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          <p className="form-error" role="alert">
            {report.isError && t("reportFailed")}
          </p>
          <div className="form-actions">
            <button type="submit" className="primary" disabled={!comment.trim()}>
              {t("reportSend")}
            </button>
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
              {t("close")}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
