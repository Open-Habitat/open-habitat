// The times of each direction, and the presets the review panel offers.

/** `tell` at or past this: the explanation never comes by itself. */
export const NEVER = 3050;
export type Times = {
  /** Pointer on the control -> its name. */
  name: number;
  /** Pointer on the control -> its explanation. */
  tell: number;
  /** Pointer gone -> the box closes. */
  leave: number;
  /** Direction 3: how long the neighbours still answer at once. */
  warm: number;
  /** How long the box takes to grow from the name to the explanation. */
  grow: number;
  /** Finger down -> the explanation. */
  press: number;
};
export type Key = keyof Times;

export const PRESETS: { name: string; times: Times }[][] = [
  [
    { name: "Ehdotus", times: { name: 250, tell: 1100, leave: 300, warm: 0, grow: 180, press: 500 } },
    { name: "Nopea", times: { name: 150, tell: 650, leave: 250, warm: 0, grow: 140, press: 400 } },
    { name: "Rauhallinen", times: { name: 400, tell: 1800, leave: 400, warm: 0, grow: 240, press: 600 } },
  ],
  [
    { name: "Ehdotus", times: { name: 100, tell: NEVER, leave: 400, warm: 0, grow: 160, press: 500 } },
    { name: "Nykyinen viive", times: { name: 250, tell: NEVER, leave: 400, warm: 0, grow: 160, press: 500 } },
    { name: "Myös odottamalla", times: { name: 100, tell: 2000, leave: 400, warm: 0, grow: 160, press: 500 } },
  ],
  [
    { name: "Ehdotus", times: { name: 250, tell: 1300, leave: 300, warm: 700, grow: 120, press: 500 } },
    { name: "Nopea", times: { name: 150, tell: 800, leave: 200, warm: 500, grow: 100, press: 400 } },
    { name: "Pitkään lämmin", times: { name: 250, tell: 1600, leave: 400, warm: 2000, grow: 120, press: 600 } },
  ],
];

export const SLIDERS: { key: Key; label: string; min: number; max: number; step: number; only?: number }[] = [
  { key: "name", label: "Nimi tulee", min: 0, max: 800, step: 25 },
  { key: "tell", label: "Selitys tulee", min: 300, max: NEVER, step: 50 },
  { key: "leave", label: "Pysyy lähdön jälkeen", min: 0, max: 1000, step: 50 },
  { key: "warm", label: "Pysyy lämpimänä", min: 0, max: 3000, step: 100, only: 2 },
  { key: "grow", label: "Kasvu kestää", min: 0, max: 500, step: 20 },
  { key: "press", label: "Pitkä painallus", min: 300, max: 1000, step: 50 },
];

/** Fixed parts of the behaviour, the same in every direction. */
/** After one name the next comes at once for this long, as today (React Aria). */
export const NAME_WARM = 500;
/** A name alone goes this long after the pointer, as today. */
export const NAME_LEAVE = 100;
/** An explanation does not come in the middle of a movement. */
export const STILL = 150;
/** Direction 3, warm: a control only passed over does not answer. */
export const HOT = 60;
/** On the way to the box, a control in between waits this long. */
export const AIM = 120;
/** Direction 2: the ? of a control whose name is already in sight. */
export const LABELLED = 600;

export const show = (key: Key, ms: number) => (key === "tell" && ms >= NEVER ? "ei itsestään" : `${ms} ms`);
export const asText = (v: number, name: string, t: Times) =>
  `${name}: ${SLIDERS.filter((s) => s.only === undefined || s.only === v).map((s) => `${s.label.toLowerCase()} ${show(s.key, t[s.key])}`).join(", ")}`;
