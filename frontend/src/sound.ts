/**
 * Two short sounds after an answer. They are made by the browser, so there are no files to load.
 * Like motion, the switch belongs to the device: on a phone in a bus it may be off.
 */
const KEY = "sound";

export function isSoundOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    // Storage can be closed by the browser. The app works without it.
    return true;
  }
}

export function setSound(isOn: boolean) {
  try {
    localStorage.setItem(KEY, isOn ? "on" : "off");
  } catch {
    // Nothing to keep it in: the sounds stay on.
  }
}

interface Note {
  /** Hertz. */
  pitch: number;
  /** Seconds from the start. */
  start: number;
  length: number;
}

const SOUNDS = {
  /** Up by a fifth, like a small "yes": C and G. */
  right: [
    { pitch: 523.25, start: 0, length: 0.45 },
    { pitch: 783.99, start: 0.1, length: 0.7 },
  ],
  /** One low, soft note. It tells, and does not scold. */
  wrong: [{ pitch: 233.08, start: 0, length: 0.4 }],
} satisfies Record<string, Note[]>;
export type SoundName = keyof typeof SOUNDS;

const LOUDNESS = 0.14;
/** The second voice of a note, an octave higher, makes it warm like a wooden bar. */
const VOICES = [
  { times: 1, loudness: 1 },
  { times: 2, loudness: 0.22 },
];

let context: AudioContext | null = null;
let playing: GainNode | null = null;
let isSpeechOn = false;

/** Browsers allow sound only after a press, and an answer comes back from the server later. */
export function startSounds() {
  const wake = () => {
    if (!isSoundOn() || typeof AudioContext === "undefined") return;
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => undefined);
  };
  window.addEventListener("pointerdown", wake);
  window.addEventListener("keydown", wake);
}

/** Puts a sound together. The tests of loudness use it with a context without speakers. */
export function compose(to: BaseAudioContext, name: SoundName) {
  const out = to.createGain();
  out.gain.value = LOUDNESS;
  out.connect(to.destination);
  for (const note of SOUNDS[name]) {
    const start = to.currentTime + note.start;
    for (const voice of VOICES) {
      const tone = to.createOscillator();
      const shape = to.createGain();
      tone.frequency.value = note.pitch * voice.times;
      // A soft start and a long fall. Without them there is a click.
      shape.gain.setValueAtTime(0, start);
      shape.gain.linearRampToValueAtTime(voice.loudness, start + 0.015);
      shape.gain.exponentialRampToValueAtTime(0.0001, start + note.length);
      tone.connect(shape).connect(out);
      tone.start(start);
      tone.stop(start + note.length);
    }
  }
  return out;
}

function hush() {
  if (!context || !playing) return;
  playing.gain.setTargetAtTime(0, context.currentTime, 0.02);
  playing = null;
}

export function playSound(name: SoundName) {
  // A phrase that is being read is more important.
  if (!isSoundOn() || isSpeechOn || context?.state !== "running") return;
  hush();
  playing = compose(context, name);
}

/** The reading of a phrase tells when it starts and ends, so that nothing sounds over it. */
export function setSpeaking(isOn: boolean) {
  isSpeechOn = isOn;
  if (isOn) hush();
}
