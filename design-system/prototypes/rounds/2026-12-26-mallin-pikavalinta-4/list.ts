import { useMemo, useState } from "react";
import { modelFamily } from "../../../../web/src/components/modelPresentation";
import { type Db, makeDb, nearest } from "../2026-12-26-mallin-pikavalinta-3/models";
import { ASTRA, FABLE, HAIKU, HAIKU_KEY, K3, LUNA, NEW_OPUS, OPUS, SOL, SONNET, type Start } from "../2026-12-26-mallin-pikavalinta-3/world";
import type { Texts } from "./texts";

// Round 3's list and sample models; only what it says and how a new version
// comes differ. One list, read by the page and by the picker.
export type Entry = { model: string; level: string };
export type List = {
  /** How little is said: 0 Karsittu, 1 Valitusta, 2 Poikkeava. */
  q: number;
  t: Texts;
  db: Db;
  list: Entry[];
  has: (key: string) => boolean;
  levelOf: (key: string) => string;
  /** The level most models start with; anything else is worth a word. */
  usual: (key: string, level: string) => boolean;
  setLevel: (key: string, level: string) => void;
  add: (key: string) => void;
  drop: (key: string) => boolean;
  move: (from: number, to: number) => void;
  news?: { fresh: string; old: string; swap: () => void; keep: () => void };
  said?: { text: string; undo?: () => void };
};
const usual = [SONNET, OPUS, SOL, LUNA];
const start0 = (start: Start, basic: string[]) =>
  start === "day1" ? basic
    : start === "barred" ? [...usual, K3, HAIKU_KEY]
      : start === "long" ? [...usual, ASTRA, FABLE, HAIKU, K3, "kimi-coding/k3-turbo", "anthropic/claude-opus-5-5", HAIKU_KEY, "openai-codex/gpt-5.4-mini"]
        : usual;

export function useList(q: number, start: Start, t: Texts): List {
  const db = useMemo(() => makeDb({
    providers: ["openai-codex", "claude-bridge", "kimi-coding", ...(start === "day1" ? [] : ["anthropic"])],
    later: start === "month",
    paused: start === "barred" ? ["anthropic"] : [],
  }), [start]);
  const [keys, setKeys] = useState(() => start0(start, db.basic));
  const [levels, setLevels] = useState<Record<string, string>>(start === "day1" ? {} : { [OPUS]: "high", [LUNA]: "low", [HAIKU]: "low", [HAIKU_KEY]: "low", [K3]: "high", [ASTRA]: "high" });
  const [told, setTold] = useState(false);
  const [said, setSaid] = useState<List["said"]>();
  const levelOf = (key: string) => nearest(db.row(key), levels[key] ?? "medium");
  const name = (key: string) => db.row(key).label;
  const undo = () => { setKeys(keys); setLevels(levels); setTold(told); setSaid(undefined); };
  const usedBy: Record<string, string> = { [LUNA]: t.schedule, [SOL]: t.workspace };
  const pending = start === "month" && !told && keys.includes(OPUS) && !keys.includes(NEW_OPUS);
  return {
    q, t, db, levelOf, said,
    list: keys.map((model) => ({ model, level: levelOf(model) })),
    has: (key) => keys.includes(key),
    usual: (key, level) => level === nearest(db.row(key), "medium"),
    setLevel: (key, level) => { setSaid(undefined); setLevels({ ...levels, [key]: level }); },
    add: (key) => { setSaid(undefined); setKeys([...keys, key]); },
    drop: (key) => {
      // An empty list would mean every model in Pi, so the last one stays.
      if (keys.length < 2) { setSaid({ text: t.last }); return false; }
      setKeys(keys.filter((k) => k !== key));
      setSaid({ text: t.dropped(name(key), usedBy[key]), undo });
      return true;
    },
    move: (from, to) => { setSaid(undefined); const l = [...keys]; l.splice(to, 0, ...l.splice(from, 1)); setKeys(l); },
    news: pending ? {
      fresh: NEW_OPUS, old: OPUS,
      swap: () => { setLevels({ ...levels, [NEW_OPUS]: levelOf(OPUS) }); setKeys(keys.map((k) => (k === OPUS ? NEW_OPUS : k))); setSaid({ text: t.swapped(name(NEW_OPUS)), undo }); },
      keep: () => { setTold(true); setSaid({ text: t.kept(name(OPUS)), undo }); },
    } : undefined,
  };
}
/** The two ends of a supplier's own range; everything between is ordinary. */
export function extreme(l: List, key: string) {
  const f = modelFamily(l.db.row(key).id);
  const cost = l.db.facts(key)?.cost;
  return !f ? undefined : cost === 4 ? (l.db.metered(key) ? l.t.priciest : l.t.most) : cost === 1 ? l.t.for[f] : undefined;
}
export const goodFor = (l: List, key: string) => { const f = modelFamily(l.db.row(key).id); return f && l.t.for[f]; };
/** A subscription is the ordinary way, so its supplier's name is enough. */
export const supplier = (l: List, key: string) => ({ "openai-codex": "ChatGPT", "claude-bridge": "Claude" })[key.split("/")[0]] ?? l.db.routeName(key);
export const barred = (l: List, key: string) => (l.db.paused(key) ? cap(l.t.paused) : l.db.barred(key) ? l.t.refused : undefined);
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
