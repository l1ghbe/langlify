import { useMemo } from "react";
import { useI18n } from "../i18n";
import { useSpeech } from "../speech";
import { useTargetLanguage } from "../targetLanguage";

/** Reads a phrase aloud with a voice of the device. Without such a voice there is no button. */
export function ListenButton({ text }: { text: string }) {
  const { t } = useI18n();
  const language = useTargetLanguage() ?? "";
  const lines = useMemo(() => [{ speaker: null, text }], [text]);
  const { hasVoice, isPlaying, play, stop } = useSpeech(language, lines);
  if (!language || !hasVoice) return null;
  return (
    <button
      type="button"
      className="secondary listen"
      aria-label={t(isPlaying ? "stopListening" : "listen")}
      data-playing={isPlaying}
      onClick={() => (isPlaying ? stop() : play(0.9))}
    >
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path d="M3 9v6h4l5 5V4L7 9z" fill="currentColor" />
        <path
          className="listen-waves"
          d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </svg>
    </button>
  );
}
