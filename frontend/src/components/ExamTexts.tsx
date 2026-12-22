import type { ExamTask } from "../api/client";
import { useI18n } from "../i18n";
import { useSpeech } from "../speech";
import { useTargetLanguage } from "../targetLanguage";

const SLOW = 0.75;

export function TaskText({ task }: { task: ExamTask }) {
  const language = useTargetLanguage();
  return (
    <div className="exam-text" lang={language}>
      {task.lines.map((line) => (
        <p key={line.text}>
          {line.speaker && <strong>{line.speaker}: </strong>}
          {line.text}
        </p>
      ))}
    </div>
  );
}

interface RecordingProps {
  task: ExamTask;
  isChecked: boolean;
  /** How many more times it may be played, as at the exam. By default there is no limit. */
  playsLeft?: number;
  onPlay?: () => void;
}

/** The text stays hidden until the answers are checked, unless there is no voice to read it. */
export function Recording({ task, isChecked, playsLeft, onPlay }: RecordingProps) {
  const { t } = useI18n();
  const { hasVoice, isPlaying, play, stop } = useSpeech(useTargetLanguage() ?? "", task.lines);
  return (
    <>
      {hasVoice ? (
        <div className="exam-player">
          {playsLeft !== undefined ? (
            <>
              <button
                type="button"
                className="primary"
                disabled={isPlaying || playsLeft === 0}
                onClick={() => {
                  play(1);
                  onPlay?.();
                }}
              >
                {t(isPlaying ? "playing" : "listen")}
              </button>
              <p>{t("playsLeft", { count: playsLeft })}</p>
            </>
          ) : isPlaying ? (
            <button type="button" className="primary" onClick={stop}>
              {t("stop")}
            </button>
          ) : (
            <>
              <button type="button" className="primary" onClick={() => play(1)}>
                {t("listen")}
              </button>
              <button type="button" className="secondary" onClick={() => play(SLOW)}>
                {t("listenSlowly")}
              </button>
            </>
          )}
        </div>
      ) : (
        <p className="exam-notice">{t("noVoice")}</p>
      )}
      {(isChecked || !hasVoice) && <TaskText task={task} />}
    </>
  );
}
