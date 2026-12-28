import { useEffect, useRef, useState } from "react";
import { setSpeaking } from "./sound";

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

interface SpokenLine {
  speaker: string | null;
  text: string;
  /** Set when the text itself is a secret until the answer. */
  src?: string | undefined;
}

const recordingOf = (language: string, text: string) =>
  `/api/speech/${language}?text=${encodeURIComponent(text)}`;

/** Reads the lines aloud: a recording, or a voice of the device if there is none.
 * `hasVoice` becomes false when there is neither. */
export function useSpeech(language: string, lines: SpokenLine[]) {
  const [hasVoice, setHasVoice] = useState(Boolean(language));
  const [isPlaying, setIsPlaying] = useState(false);
  // What is being played now. Events of a reading that was stopped must not end the next one.
  const reading = useRef<{ audio?: HTMLAudioElement } | null>(null);

  const silence = () => {
    if (reading.current) setSpeaking(false);
    reading.current?.audio?.pause();
    if (reading.current && "speechSynthesis" in window) speechSynthesis.cancel();
    reading.current = null;
  };
  // Leaving the screen stops the voice.
  useEffect(() => silence, []);

  const stop = () => {
    silence();
    setIsPlaying(false);
  };

  const play = (rate: number) => {
    silence();
    const current: { audio?: HTMLAudioElement } = {};
    reading.current = current;
    const speakers = [...new Set(lines.map((line) => line.speaker))];

    const say = (index: number) => {
      if (reading.current !== current) return;
      const line = lines[index];
      if (!line) return stop();
      const next = () => say(index + 1);
      const audio = new Audio(line.src ?? recordingOf(language, line.text));
      current.audio = audio;
      audio.playbackRate = rate;
      audio.onended = next;
      let hasFailed = false;
      const useDevice = () => {
        if (hasFailed || reading.current !== current) return;
        hasFailed = true;
        const voices = line.text ? localVoices(language) : [];
        if (!voices.length) {
          stop();
          setHasVoice(false);
          return;
        }
        const speaker = speakers.indexOf(line.speaker);
        const utterance = new SpeechSynthesisUtterance(line.text);
        const voice = voices[speaker % voices.length];
        utterance.voice = voice ?? null;
        utterance.lang = voice?.lang ?? language;
        utterance.rate = rate;
        // One voice plays both people, so the second one sounds lower.
        utterance.pitch = speaker > 0 && voices.length === 1 ? 0.7 : 1;
        utterance.onend = next;
        utterance.onerror = () => reading.current === current && stop();
        speechSynthesis.speak(utterance);
      };
      audio.onerror = useDevice;
      audio.play().catch(useDevice);
    };
    setIsPlaying(true);
    setSpeaking(true);
    say(0);
  };

  return { hasVoice, isPlaying, play, stop };
}
