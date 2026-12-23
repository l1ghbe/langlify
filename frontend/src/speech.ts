import { useEffect, useRef, useState } from "react";
import type { ExamLine } from "./api/client";

/** Only voices of the device: a voice from the network would send the text away. */
const localVoices = (language: string) =>
  "speechSynthesis" in window
    ? speechSynthesis
        .getVoices()
        .filter((voice) => voice.localService && voice.lang.toLowerCase().startsWith(language))
    : [];

/** Browsers read the list of voices only when they are asked, so a screen with a button asks early. */
export function warmUpVoices() {
  if ("speechSynthesis" in window) speechSynthesis.getVoices();
}

/** Reads the lines aloud. Without a voice for the language `hasVoice` is false. */
export function useSpeech(language: string, lines: ExamLine[]) {
  const [voices, setVoices] = useState(() => localVoices(language));
  const [isPlaying, setIsPlaying] = useState(false);
  // Events of a reading that was stopped must not end the next one.
  const reading = useRef(0);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    // Browsers load the list of voices later than the page.
    const update = () => setVoices(localVoices(language));
    update();
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => {
      speechSynthesis.removeEventListener("voiceschanged", update);
      reading.current += 1;
      speechSynthesis.cancel();
    };
  }, [language]);

  const stop = () => {
    reading.current += 1;
    speechSynthesis.cancel();
    setIsPlaying(false);
  };

  const play = (rate: number) => {
    stop();
    const current = reading.current;
    const finish = () => {
      if (reading.current === current) setIsPlaying(false);
    };
    const speakers = [...new Set(lines.map((line) => line.speaker))];
    lines.forEach((line, index) => {
      const speaker = speakers.indexOf(line.speaker);
      const utterance = new SpeechSynthesisUtterance(line.text);
      const voice = voices[speaker % voices.length];
      utterance.voice = voice ?? null;
      utterance.lang = voice?.lang ?? language;
      utterance.rate = rate;
      // One voice plays both people, so the second one sounds lower.
      utterance.pitch = speaker > 0 && voices.length === 1 ? 0.7 : 1;
      if (index === lines.length - 1) utterance.onend = finish;
      utterance.onerror = finish;
      speechSynthesis.speak(utterance);
    });
    setIsPlaying(true);
  };

  return { hasVoice: voices.length > 0, isPlaying, play, stop };
}
