import type { CSSProperties } from "react";

// The chosen picture's one table of times (design-system/prototypes,
// 2027-01-02-browser-wait-6, Kohdistin). The icon, the colour, the room, the
// word and the way back read it, so they cannot drift apart.

export type Span = readonly [at: number, ms: number];

export type Typing = {
  at: number;
  ms: number;
  /** A person's hands: the relative wait before the 2nd, 3rd … stroke. */
  hands?: readonly number[];
};

export type Caret = {
  /** When it appears before the first key. */
  from: number;
  /** After the last stroke: on until, off until, … and then gone for good. */
  blink: readonly number[];
};

export type Pace = {
  colour: Span;
  /** The window grows around its middle to make the mark legible. */
  grow: Span;
  /** The line under the title bar closes the room that the dots left. */
  bar: Span;
  /** The right dot leads and the left one follows; so in `drop`. */
  roll: readonly [Span, Span];
  drop: readonly [Span, Span];
  stand: Span;
  /** The button makes room for the second line. */
  room: Span;
  /** The typed word. */
  word: Typing;
  caret: Caret;
  /** The whole way back. */
  back: number;
};

/** A long text takes longer rather than run faster than keys can go. */
const fastest = 45;

/** The moment of each stroke. However many there are, the word takes its time. */
export function strokes(t: Typing, n: number) {
  const gaps = Array.from({ length: Math.max(0, n - 1) }, (_, i) =>
    t.hands ? t.hands[i % t.hands.length] : 1,
  );
  const sum = gaps.reduce((a, b) => a + b, 0) || 1,
    ms = Math.max(t.ms, gaps.length * fastest);
  let at = t.at;
  const times = [at];
  for (const gap of gaps) {
    at += (gap / sum) * ms;
    times.push(Math.round(at));
  }
  return times;
}

const icon = {
  colour: [0, 300] as Span,
  grow: [0, 460] as Span,
  roll: [
    [80, 420],
    [320, 440],
  ] as const,
  drop: [
    [560, 260],
    [820, 260],
  ] as const,
  bar: [860, 260] as Span,
  stand: [1080, 320] as Span,
};

/** The mark stands, a caret waits beneath it, the word is typed evenly. */
export const pace: Pace = {
  ...icon,
  room: [1000, 300],
  caret: { from: 1300, blink: [120, 240, 400] },
  word: { at: 1420, ms: 400 },
  back: 640,
};

/** The way back from rest asks nothing: the word is erased evenly and slower,
 * the name stays, and the mark returns to its dots. */
export const home: Pace = {
  ...icon,
  room: [1060, 300],
  caret: { from: 1300, blink: [80] },
  word: { at: 1400, ms: 600 },
  back: 640,
};

/** When everything stands, for a word of `n` strokes. */
export function end(p: Pace, n = 7) {
  const over = ([at, ms]: Span) => at + ms;
  const strokesAt = strokes(p.word, n);
  const last = strokesAt[strokesAt.length - 1] ?? p.word.at;
  const word = last + (p.caret.blink[p.caret.blink.length - 1] ?? 0);
  return Math.max(over(p.stand), over(p.room), word);
}

export type Look = Keyframe & CSSProperties;

export type Part = {
  at: number;
  ms: number;
  /** Where the scaling happens, in the 24 × 24 drawing. */
  origin?: string;
  /** Each frame's easing leads to the next one. */
  frames: Look[];
};

export type Dot = "agent" | "person" | undefined;

export const ease = "cubic-bezier(.22,.7,.25,1)";
export const fall = "cubic-bezier(.5,0,.8,.5)";
export const both = "cubic-bezier(.6,0,.3,1)";
// The product's dot of a running browser, in this drawing: 8 px across at the
// lower right corner of a 20 px picture.
const dotAt = [22.8, 21.6] as const,
  _dotR = 4.8;
const move = (x: number, y: number) => `translate(${x}px,${y}px)`;
const settle = 90;

/** Frames given at their own moments. Two equal ones in a row are a pause. */
export function path(
  ...list: [t: number, look: Look, easing?: string][]
): Part {
  const at = list[0][0],
    ms = list[list.length - 1][0] - at;
  return {
    at,
    ms,
    frames: list.map(([t, look, easing = "linear"]) => ({
      ...look,
      offset: (t - at) / ms,
      easing,
    })),
  };
}

export function parts(p: Pace, dot: Dot): Record<string, Part> {
  const [right, left] = p.roll,
    [first, second] = p.drop;
  const over = (s: readonly [number, number]) => s[0] + s[1];
  const simple = (
    [at, ms]: readonly [number, number],
    from: Look,
    to: Look,
    easing = both,
    origin?: string,
  ): Part => ({
    at,
    ms,
    origin,
    frames: [{ ...from, easing }, { ...to }],
  });
  const small = { strokeWidth: 1.8 },
    full = { strokeWidth: 2.8 },
    round = { strokeDasharray: "0.01 9" };
  return {
    run: simple(
      [p.colour[0], Math.min(200, p.colour[1])],
      { transform: `scale(${dot ? 1 : 0})` },
      { transform: "scale(0)" },
      ease,
      `${dotAt[0]}px ${dotAt[1]}px`,
    ),
    window: simple(
      p.grow,
      { transform: "scale(1)" },
      { transform: "scale(1.13)" },
      both,
      "12px 12px",
    ),
    bar: simple(
      p.bar,
      { transform: "translateY(0px)" },
      { transform: "translateY(-1.3px)" },
    ),
    // The right dot leads and stays a dot; the left one lands above it and
    // stands up. Both roll to the middle of the bar before they drop.
    point: path(
      [right[0], { transform: move(-3, -10.7), ...small }, both],
      [over(right), { transform: move(0, -10.9), ...small }],
      [first[0], { transform: move(0, -10.9), ...small }, fall],
      [over(first), { transform: move(0, 0.5), ...full }, ease],
      [over(first) + settle, { transform: move(0, 0), ...full }],
    ),
    stem: path(
      [left[0], { transform: move(-5.8, -7), ...small, ...round }, both],
      [over(left), { transform: move(0, -7.2), ...small, ...round }],
      [second[0], { transform: move(0, -7.2), ...small, ...round }, fall],
      [over(second), { transform: move(0, 0.3), ...full, ...round }, ease],
      [
        p.stand[0] + p.stand[1] * 0.58,
        { transform: move(0, 0), ...full, strokeDasharray: "3.5 9" },
        both,
      ],
      [
        over(p.stand),
        { transform: move(0, 0), ...full, strokeDasharray: "2.9 9" },
      ],
    ),
  };
}

export function backwards(part: Part, total: number): Part {
  const n = part.frames.length;
  const turned = (easing: string) => {
    if (easing === "steps(1)") return "steps(1, start)";
    const m = /cubic-bezier\(([^)]*)\)/.exec(easing);
    if (!m) return easing;
    const [a, b, c, d] = m[1].split(",").map(Number);
    return `cubic-bezier(${1 - c},${1 - d},${1 - a},${1 - b})`;
  };
  return {
    ...part,
    at: total - part.at - part.ms,
    frames: part.frames
      .map((f, i) => ({
        ...f,
        offset: 1 - Number(f.offset ?? (i === n - 1 ? 1 : 0)),
        easing: i
          ? turned(String(part.frames[i - 1].easing ?? "linear"))
          : "linear",
      }))
      .reverse(),
  };
}

/** What one key press brings. An alphabet comes letter by letter. Japanese and
 * Chinese are composed first and land in the text a word at a time, and a
 * place's name is one such word. */
export function pressed(
  text: string,
  language: string,
  name = false,
): string[] {
  if (/^(ja|zh)/.test(language))
    return name
      ? [text]
      : [
          ...new Intl.Segmenter(language, { granularity: "word" }).segment(
            text,
          ),
        ].map((part) => part.segment);
  return Array.from(text);
}

/** The name stays where it is and only the rest of the waiting text arrives.
 * Every catalog's waiting label begins with the place's ordinary name. */
export function waitWords(
  name: string,
  flag: string,
  language: string,
  rows: boolean,
) {
  const rest = flag.startsWith(name) ? flag.slice(name.length).trim() : "";
  const whole =
    rows || !rest
      ? [
          ...pressed(name, language, true),
          ...(rest ? pressed(flag.slice(name.length), language) : []),
        ]
      : [];
  return {
    rest,
    nameKeys: pressed(name, language, true),
    restKeys: rest ? pressed(rest, language) : [],
    wholeKeys: whole,
    /** The label is one typed word instead of the name and a second line. */
    whole: whole.length > 0,
  };
}

/** The strokes of one text of `n` keys: erased from its end, typed, or both. */
export function keyed(
  n: number,
  p: Pace,
  { erase, type }: { erase?: Typing; type?: Typing },
): {
  letter: (i: number) => Part | undefined;
  caret: (i: number) => Part | undefined;
} {
  const hold = "steps(1)";
  // A letter and its caret count the same moment on clocks of different
  // lengths. Between two milliseconds no frame can fall on the seam of them.
  const keys = (t: Typing) => strokes(t, n).map((at) => at + 0.3);
  // A name of one key goes at the end of the erasing, not at its start.
  const away = erase ? (n > 1 ? keys(erase) : [erase.at + erase.ms]) : [],
    come = type ? keys(type) : [];
  // The caret stands at stop i, after i letters, from one moment to another.
  const stops = Array.from({ length: n + 1 }, () => [] as [number, number][]);
  if (p.caret && n) {
    const first = p.caret.from;
    if (erase)
      for (const [i, at] of away.entries())
        stops[n - i].push([i ? away[i - 1] : first, at]);
    if (type) {
      const down = first;
      for (const [i, at] of come.entries())
        stops[i].push([i ? come[i - 1] : erase ? away[n - 1] : down, at]);
      const last = come[n - 1];
      if (erase) stops[n].push([last, p.word.at - 90]);
      else {
        let on = last;
        p.caret.blink.forEach((ms, i) => {
          if (i % 2) on = last + ms;
          else stops[n].push([on, last + ms]);
        });
      }
    }
  }
  return {
    letter: (i) =>
      path(
        [0, { opacity: erase ? 1 : 0 }, hold],
        ...(erase
          ? [[away[n - 1 - i], { opacity: 0 }, hold] as [number, Look, string]]
          : []),
        ...(type ? [[come[i], { opacity: 1 }] as [number, Look]] : []),
      ),
    caret: (i) =>
      stops[i]?.length
        ? path(
            [0, { opacity: 0 }, hold],
            ...stops[i].flatMap(([on, off]): [number, Look, string][] => [
              [on, { opacity: 1 }, hold],
              [off, { opacity: 0 }, hold],
            ]),
          )
        : undefined,
  };
}
