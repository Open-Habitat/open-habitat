import { useMemo, useState } from "react";
import { type Db, type Item, makeDb, nearest, type Pair, type Use } from "./models";

export const OPUS = "claude-bridge/claude-opus-5-5";
export const NEW_OPUS = "claude-bridge/claude-opus-5-6";
export const SONNET = "claude-bridge/claude-sonnet-5-5";
export const FABLE = "claude-bridge/claude-fable-5-2";
export const HAIKU = "claude-bridge/claude-haiku-5-5";
export const SOL = "openai-codex/gpt-6.1-sol";
export const ASTRA = "openai-codex/gpt-6.1-astra";
export const LUNA = "openai-codex/gpt-6.1-luna";
export const K3 = "kimi-coding/k3";
export const HAIKU_KEY = "anthropic/claude-haiku-5-5";

export type Said = { text: string; undo?: () => void };
export type News = { fresh: string; old: string; swap: () => void; both: () => void; keep: () => void };
/** The one list every place reads, and what an editor can do to it. */
export type World = {
  direction: number;
  db: Db;
  /** In the order the picker shows. */
  list: (Item & { level: string })[];
  uses: Use[];
  has: (key: string) => boolean;
  levelOf: (key: string) => string;
  setLevel: (key: string, level: string) => void;
  add: (key: string, use?: Use) => void;
  drop: (key: string) => void;
  replace: (old: string, key: string) => void;
  move: (from: number, to: number) => void;
  moveUse: (from: number, to: number) => void;
  /** What uses the model now, whatever the list says. */
  usedBy: (key: string) => string | undefined;
  news?: News;
  said?: Said;
  fresh: boolean;
  edit: () => void;
};
export type Start = "usual" | "day1" | "month" | "barred" | "long";

const it = (use: Use, ...models: string[]): Item[] => models.map((model) => ({ model, use }));
const usual = [...it("everyday", SONNET), ...it("hard", OPUS), ...it("everyday", SOL), ...it("small", LUNA)];
function begin(direction: number, start: Start, basic: string[]): Item[] {
  if (start === "day1")
    return direction === 2 ? [...it("everyday", SONNET), ...it("hard", OPUS), ...it("small", LUNA)] : it("everyday", ...basic);
  if (start === "barred") return [...usual, ...it("everyday", K3), ...it("small", HAIKU_KEY)];
  if (start === "long")
    return [...usual, ...it("hard", ASTRA, FABLE), ...it("small", HAIKU), ...it("everyday", K3, "kimi-coding/k3-turbo"), ...it("hard", "anthropic/claude-opus-5-5"), ...it("small", HAIKU_KEY), ...it("everyday", "openai-codex/gpt-5.4-mini")];
  return usual;
}
const shift = <T,>(l: T[], from: number, to: number) => { const c = [...l]; c.splice(to, 0, ...c.splice(from, 1)); return c; };

export function useWorld(direction: number, start: Start, edit: () => void): World {
  const db = useMemo(() => makeDb({
    providers: ["openai-codex", "claude-bridge", "kimi-coding", ...(start === "day1" ? [] : ["anthropic"])],
    later: start === "month",
    paused: start === "barred" ? ["anthropic"] : [],
  }), [start]);
  const [items, setItems] = useState(() => begin(direction, start, db.basic));
  const [uses, setUses] = useState<Use[]>(["everyday", "hard", "small"]);
  const [levels, setLevels] = useState<Record<string, string>>(start === "day1" ? {} : { [OPUS]: "high", [LUNA]: "low", [HAIKU]: "low", [HAIKU_KEY]: "low", [K3]: "high", [ASTRA]: "high" });
  const [said, setSaid] = useState<Said>();
  const [told, setTold] = useState(false);
  const [fresh, setFresh] = useState(start === "day1");
  const levelOf = (key: string) => nearest(db.row(key), levels[key] ?? "medium");
  const ordered = direction === 2 ? uses.flatMap((u) => items.filter((i) => i.use === u)) : items;
  const name = (key: string) => db.row(key).label;
  const usedBy = (key: string) => ({ [LUNA]: "ajastus Kuukausikooste", [SOL]: "työtilan kotisivu oletus" })[key];
  /** Every change saves at once, so what it was stays one press away. */
  const change = (next: Item[], text?: string) => {
    setItems(next);
    setFresh(false);
    setSaid(text ? { text, undo: () => { setItems(items); setLevels(levels); setTold(told); setSaid(undefined); } } : undefined);
  };
  const swapIn = (old: string, key: string) => {
    setLevels({ ...levels, [key]: levelOf(old) });
    return items.map((i) => (i.model === old ? { ...i, model: key } : i));
  };
  const useOf = (key: string) => items.find((i) => i.model === key)?.use ?? "everyday";
  return {
    direction, db, uses, levelOf, usedBy, said, fresh, edit,
    list: ordered.map((i) => ({ ...i, level: levelOf(i.model) })),
    has: (key) => items.some((i) => i.model === key),
    setLevel: (key, level) => { setSaid(undefined); setLevels({ ...levels, [key]: level }); },
    add: (key, use = "everyday") => change([...items, { model: key, use }]),
    drop: (key) => {
      const user = usedBy(key);
      change(items.filter((i) => i.model !== key), `${name(key)} poistui listalta.${user ? ` Sitä käyttää yhä ${user}.` : ""}`);
    },
    replace: (old, key) => change(items.map((i) => (i.model === old ? { ...i, model: key } : i)), `${name(key)} tuli tilalle. ${name(old)} poistui.`),
    move: (from, to) => change(shift(ordered, from, to)),
    moveUse: (from, to) => { setFresh(false); setUses(shift(uses, from, to)); },
    news: start === "month" && !told && items.some((i) => i.model === OPUS) ? {
      fresh: NEW_OPUS, old: OPUS,
      swap: () => { change(swapIn(OPUS, NEW_OPUS), `${name(NEW_OPUS)} tuli ${name(OPUS)}:n tilalle samalla tasolla.`); setTold(true); },
      both: () => { const at = items.findIndex((i) => i.model === OPUS); setLevels({ ...levels, [NEW_OPUS]: levelOf(OPUS) }); change([...items.slice(0, at + 1), { model: NEW_OPUS, use: useOf(OPUS) }, ...items.slice(at + 1)], `${name(NEW_OPUS)} on nyt listalla ${name(OPUS)}:n alla.`); setTold(true); },
      keep: () => { setTold(true); setSaid({ text: `${name(OPUS)} pysyy. Uusi löytyy kaikista malleista.`, undo: () => { setTold(false); setSaid(undefined); } }); },
    } : undefined,
  };
}
export type { Pair };
