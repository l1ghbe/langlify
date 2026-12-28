import { afterEach, beforeEach, expect, test, vi } from "vitest";

const tones: number[] = [];
class FakeContext {
  state = "suspended";
  currentTime = 0;
  destination = {};
  resume = () => {
    this.state = "running";
    return Promise.resolve();
  };
  private gain = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
  });
  createGain = () => ({ gain: this.gain(), connect: (next: unknown) => next });
  createOscillator = () => {
    const frequency = { value: 0 };
    return {
      frequency,
      connect: (next: unknown) => next,
      start: () => tones.push(frequency.value),
      stop: vi.fn(),
    };
  };
}

beforeEach(() => {
  tones.length = 0;
  localStorage.clear();
  vi.resetModules();
  vi.stubGlobal("AudioContext", FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

const press = () => window.dispatchEvent(new Event("pointerdown"));

test("a sound waits for the first press of the user", async () => {
  const { playSound, startSounds } = await import("./sound");
  startSounds();
  playSound("right");
  expect(tones).toEqual([]);
  press();
  playSound("right");
  expect(Math.max(...tones)).toBeGreaterThan(700);
});

test("the switch turns the sounds off and is remembered", async () => {
  const { isSoundOn, playSound, setSound, startSounds } = await import("./sound");
  startSounds();
  press();
  setSound(false);
  playSound("wrong");
  expect(tones).toEqual([]);
  expect(isSoundOn()).toBe(false);
  setSound(true);
  playSound("wrong");
  expect(tones.length).toBeGreaterThan(0);
});

test("nothing sounds over a phrase that is being read", async () => {
  const { playSound, setSpeaking, startSounds } = await import("./sound");
  startSounds();
  press();
  setSpeaking(true);
  playSound("right");
  expect(tones).toEqual([]);
  setSpeaking(false);
  playSound("right");
  expect(tones.length).toBeGreaterThan(0);
});
