/**
 * The mouth of the first screen. Every part of it hangs on a spring, and a spring only knows where it
 * wants to be: a letter opens the lips, the next one closes them, and what is between looks alive.
 * Nothing is drawn while the springs rest.
 */

/** Any alphabet that has no line here gets the shape of the next vowel in turn. */
const SHAPES: [letters: string, open: number, wide: number][] = [
  ["aаяàáâäą", 1, 0.45],
  ["eеэєëèéê", 0.62, 0.85],
  ["iиыйyії", 0.3, 1],
  ["oоёö", 0.8, 0.12],
  ["uуюwü", 0.42, 0],
  ["mbpмбп", 0, 0.5],
  ["fvфв", 0.12, 0.7],
  ["szcxsśźżčzcсзцчшщж", 0.2, 0.95],
  ["ltdnrлтднр", 0.42, 0.6],
  ["kghkjкгхґ", 0.5, 0.5],
];
const VOWELS = [SHAPES[0]!, SHAPES[1]!, SHAPES[3]!];

/** How far the lips are open and how wide, from 0 to 1. Null for a space or a comma. */
export function shapeOf(letter: string): { open: number; wide: number } | null {
  if (!/\p{L}/u.test(letter)) return null;
  const small = letter.toLowerCase();
  const plain = small.normalize("NFD")[0]!;
  const [, open, wide] =
    SHAPES.find(([letters]) => letters.includes(small) || letters.includes(plain)) ??
    VOWELS[small.codePointAt(0)! % VOWELS.length]!;
  return { open, wide };
}

/** The time of one letter, in milliseconds. */
export const PACE = 92;

const RELAXED = { open: 0.5, wide: 0.6, smile: 0.35 };
const MOODS = {
  relaxed: RELAXED,
  /** A password is nobody's business. */
  sealed: { open: 0, wide: 0.3, smile: 0.6 },
  upset: { open: 0.22, wide: 0.35, smile: -1 },
};
export type Mood = keyof typeof MOODS;

const STIFF = {
  open: [420, 24],
  wide: [300, 22],
  smile: [170, 17],
  out: [58, 11.5],
  sway: [60, 5],
} as const;
type Part = keyof typeof STIFF;
const PARTS = Object.keys(STIFF) as Part[];

export interface MouthParts {
  /** The box around the mouth and the tongue. */
  box: HTMLElement;
  tongue: HTMLElement;
}

const round = (value: number) => Math.round(value * 10) / 10;

/** All lines of the mouth in a box of 600 by 300. */
export function linesOfMouth(open: number, wide: number, smile: number) {
  const half = 208 + wide * 58;
  const x = [300 - half, 300 + half] as const;
  const corner = 142 - smile * 26;
  const top = 128 - open * 76;
  const bottom = 176 + open * 46;
  // Lips that are pressed or rounded are thicker.
  const thick = 40 - wide * 8 + (1 - open) * 8;
  const peak = half * 0.3;
  const inner = `M${round(x[0] + 26)} ${round(corner)}Q${round(300 - half * 0.52)} ${round(top)} 300 ${round(top + 4)}Q${round(300 + half * 0.52)} ${round(top)} ${round(x[1] - 26)} ${round(corner)}`;
  const upperEdge =
    `M${round(x[0])} ${round(corner)}` +
    `C${round(x[0] + half * 0.25)} ${round(corner - 22)} ${round(300 - peak * 1.7)} ${round(top - thick - 12)} ${round(300 - peak)} ${round(top - thick - 12)}` +
    `Q${round(300 - peak * 0.35)} ${round(top - thick - 12)} 300 ${round(top - thick + 6)}` +
    `Q${round(300 + peak * 0.35)} ${round(top - thick - 12)} ${round(300 + peak)} ${round(top - thick - 12)}` +
    `C${round(300 + peak * 1.7)} ${round(top - thick - 12)} ${round(x[1] - half * 0.25)} ${round(corner - 22)} ${round(x[1])} ${round(corner)}`;
  return {
    hole: `${inner}Q${round(300 + half * 0.6)} ${round(bottom + 14)} 300 ${round(bottom + 14)}Q${round(300 - half * 0.6)} ${round(bottom + 14)} ${round(x[0] + 26)} ${round(corner)}Z`,
    lower:
      `M${round(x[0])} ${round(corner)}` +
      `Q${round(300 - half * 0.72)} ${round(bottom + 58)} 300 ${round(bottom + 58)}` +
      `Q${round(300 + half * 0.72)} ${round(bottom + 58)} ${round(x[1])} ${round(corner)}Z`,
    upper:
      `${upperEdge}L${round(x[1] - 26)} ${round(corner)}` +
      `Q${round(300 + half * 0.52)} ${round(top)} 300 ${round(top + 4)}` +
      `Q${round(300 - half * 0.52)} ${round(top)} ${round(x[0] + 26)} ${round(corner)}Z`,
    /** The teeth hang on the upper jaw and never move against it. */
    teeth: round(top),
  };
}

const ROOT = 128;
/** The back of the tongue is round too. */
const HUMP = 26;

/** The outline of the tongue: narrow in the mouth, as wide as the form under it, and a round tip. */
export function outlineOfTongue(width: number, height: number, root: number, sway: number, time: number) {
  const tip = Math.min(150, width * 0.36);
  const left: string[] = [];
  const right: string[] = [];
  const middle: string[] = [];
  const count = 72;
  for (let index = 0; index <= count; index++) {
    // Close together at both ends, where the line is round.
    const y = (height * (1 - Math.cos((Math.PI * index) / count))) / 2;
    const near = Math.min(1, y / ROOT);
    let half = (root + (width - root) * near * near * (3 - 2 * near)) / 2;
    if (y < HUMP) half *= 0.72 + 0.28 * Math.sqrt(1 - (1 - y / HUMP) ** 2);
    const rest = Math.max(0, (y - (height - tip)) / tip);
    half *= Math.sqrt(Math.max(0, 1 - rest ** 2.3));
    const side = width / 2 + sway * Math.sin(y / 95 - time * 7) * near;
    left.push(`${round(side - half)} ${round(y)}`);
    right.push(`${round(side + half)} ${round(y)}`);
    if (y > 24 && y < 78) middle.push(`${round(side)} ${round(y)}`);
  }
  return { body: `M${left.join("L")}L${right.reverse().join("L")}Z`, line: `M${middle.join("L")}` };
}

export function createMouth({ box, tongue }: MouthParts, isAlive: boolean) {
  const find = (name: string) => box.querySelector<SVGElement>(`[data-part="${name}"]`)!;
  const [hole, lower, upper, teeth, gap, body, line] = ["hole", "lower", "upper", "teeth", "gap", "body", "line"].map(find);
  let mood: Mood = "relaxed";
  const now: Record<Part, number> = isAlive
    ? { open: 0, wide: 1, smile: 0.8, out: 0, sway: 0 }
    : { ...RELAXED, out: 1, sway: 0 };
  const speed: Record<Part, number> = { open: 0, wide: 0, smile: 0, out: 0, sway: 0 };
  const goal: Record<Part, number> = { ...now };
  let size = { width: 0, height: 0, root: 0 };
  let frame = 0;
  let last = 0;
  let timers: number[] = [];

  const draw = (time: number) => {
    const open = Math.max(0, now.open);
    const lines = linesOfMouth(open, now.wide, now.smile);
    hole!.setAttribute("d", lines.hole);
    lower!.setAttribute("d", lines.lower);
    upper!.setAttribute("d", lines.upper);
    gap!.setAttribute("d", lines.hole);
    teeth!.setAttribute("transform", `translate(0 ${lines.teeth})`);
    if (!size.height) return;
    const out = Math.max(0.02, now.out);
    const outline = outlineOfTongue(size.width, size.height * out, size.root, now.sway, time / 1000);
    body!.setAttribute("d", outline.body);
    line!.setAttribute("d", out > 0.4 ? outline.line : "M0 0");
    // The form is printed on the tongue, so it comes out with it.
    tongue.style.setProperty("--in", `${out >= 0.995 && goal.out === 1 ? -20 : Math.round((1 - out) * 100)}%`);
  };

  const tick = (time: number) => {
    // A tab that slept for a minute must not explode.
    let left = Math.min(0.05, (time - (last || time)) / 1000);
    last = time;
    for (; left > 0; left -= 0.008) {
      const step = Math.min(0.008, left);
      for (const part of PARTS) {
        const [stiffness, damping] = STIFF[part];
        speed[part] += ((goal[part] - now[part]) * stiffness - speed[part] * damping) * step;
        now[part] += speed[part] * step;
      }
    }
    const isResting = PARTS.every((part) => Math.abs(speed[part]) < 0.02 && Math.abs(goal[part] - now[part]) < 0.004);
    if (isResting) for (const part of PARTS) [now[part], speed[part]] = [goal[part], 0];
    draw(time);
    frame = isResting ? 0 : requestAnimationFrame(tick);
    if (isResting) last = 0;
  };
  const wake = () => {
    if (!isAlive) Object.assign(now, goal);
    if (!isAlive) draw(0);
    else frame ||= requestAnimationFrame(tick);
  };
  const later = (run: () => void, time: number) => timers.push(window.setTimeout(run, time));
  const hush = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  const settle = () => {
    Object.assign(goal, MOODS[mood]);
    wake();
  };

  const letter = (sign: string) => {
    const shape = shapeOf(sign);
    if (!isAlive || !shape) return;
    Object.assign(goal, shape);
    speed.sway += (Math.random() < 0.5 ? -1 : 1) * 16;
    wake();
  };

  return {
    /** Called again when the form has become longer or the window narrower. */
    measure() {
      const { width, height } = tongue.getBoundingClientRect();
      size = { width, height, root: box.clientWidth * 0.52 };
      box.querySelector(".tongue-shape")!.setAttribute("viewBox", `0 0 ${Math.max(1, width)} ${Math.max(1, height)}`);
      if (isAlive && frame) return;
      draw(0);
    },
    /** Opens for the first time and puts out the tongue. */
    begin() {
      if (!isAlive) return wake();
      later(() => {
        Object.assign(goal, { open: 1, wide: 0.7, smile: 0.5 });
        wake();
      }, 180);
      later(() => {
        goal.out = 1;
        speed.sway = 60;
        wake();
      }, 420);
      later(settle, 1150);
    },
    say(text: string) {
      hush();
      // Speaking may begin before the mouth has opened.
      goal.out = 1;
      [...text].forEach((sign, index) => later(() => letter(sign), index * PACE));
      later(settle, [...text].length * PACE + 60);
    },
    /** One typed letter. */
    repeat(sign: string) {
      hush();
      goal.out = 1;
      letter(sign);
      later(settle, 190);
    },
    feel(next: Mood) {
      if (next === mood) return;
      mood = next;
      hush();
      goal.out = 1;
      if (next === "upset") speed.sway += 70;
      settle();
    },
    /** Before the screen is swallowed. */
    gape() {
      hush();
      Object.assign(goal, { open: 1.25, wide: 0.6, smile: 0.4 });
      wake();
    },
    stop() {
      hush();
      cancelAnimationFrame(frame);
    },
  };
}
export type Mouth = ReturnType<typeof createMouth>;
