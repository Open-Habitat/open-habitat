import { byUse, FIVE, ordinary, seen, useOf, type World } from "./data";

// What is kept of a person's own choice, and what the buttons then show.
// Directions 1 and 3 keep the places: some held, some kept away, the others
// filled by use. Direction 2 keeps one ordered list, or none at all.

export const BUTTONS = 0, LIST = 1, SPACE = 2;
export type Choice = {
  /** The buttons as they last stood. Use changes only those not held. */
  places: string[];
  held: string[];
  away: string[];
  home?: string;
  /** Direction 2: the person's list. The first is the default. */
  list?: string[];
  /** Direction 2: workspaces whose offer has been answered. */
  passed: string[];
};
export const none = (world: World): Choice => ({ places: FIVE.filter((id) => seen(world).includes(id) && useOf(world, id).last !== undefined), held: [], away: [], passed: [] });

const less = (all: string[], id?: string) => all.filter((x) => x !== id);
const more = (all: string[], id: string) => [...less(all, id), id];
const MOST = 5;

export type News = { id: string; was: string };
type Filled = { at: (string | undefined)[]; news: News[] };
/** Use fills what is free, and takes a place that is not held only when its
 * workspace is no longer an ordinary one. So nothing moves back and forth. */
function fill(world: World, c: Choice): Filled {
  const all = seen(world);
  const free = (id: string) => !at.includes(id) && !c.away.includes(id);
  const at: Filled["at"] = c.places.slice(0, MOST).map((id) => (all.includes(id) && !c.away.includes(id) ? id : undefined));
  const comer = () => ordinary(world).find(free);
  const next = () => comer() ?? [...all].sort(byUse(world)).find((id) => free(id) && (useOf(world, id).days > 0 || all.length <= MOST));
  at.forEach((id, i) => { if (!id) at[i] = next(); });
  while (at.length < MOST) { const id = next(); if (!id) break; at.push(id); }
  const news: News[] = [];
  for (let id = comer(); id; id = comer()) {
    const tired = at.filter((x): x is string => !!x && !c.held.includes(x) && useOf(world, x).days < 3).sort(byUse(world)).at(-1);
    if (!tired) break;
    at[at.indexOf(tired)] = id;
    news.push({ id, was: tired });
  }
  return { at, news };
}
const there = (at: Filled["at"]) => at.filter((id): id is string => !!id);

export const quick = (world: World, c: Choice, v: number) => (v === LIST && c.list ? c.list.filter((id) => seen(world).includes(id)).slice(0, MOST) : there(fill(world, c).at));
/** All that come first in every list: the buttons, and the rest of a list
 * that is longer than the buttons. */
export const firsts = (world: World, c: Choice, v: number) => (v === LIST && c.list ? c.list.filter((id) => seen(world).includes(id)) : quick(world, c, v));
export const news = (world: World, c: Choice, v: number) => (v === LIST && c.list ? [] : fill(world, c).news);
/** The present buttons become the ones to start from. A held one that is out
 * of sight for now keeps its place, unless its stand-in is what is `touched`. */
export const settle = (world: World, c: Choice, touched?: string): Choice => {
  const { at } = fill(world, c);
  const lost = (id?: string) => !!id && c.held.includes(id) && !seen(world).includes(id);
  const places = there(Array.from({ length: Math.max(at.length, c.places.length) }, (_, i) => (lost(c.places[i]) && at[i] !== touched ? c.places[i] : at[i])));
  return { ...c, places, held: c.held.filter((id) => places.includes(id) || !lost(id)) };
};

/** The one the person has named, also when it is out of sight. */
export const named = (c: Choice, v: number) => (v === LIST ? c.list?.[0] : c.home);
export const usual = (world: World, c?: Choice) => { const all = [...seen(world)].sort(byUse(world)); return all.find((id) => !c?.away.includes(id)) ?? all[0]; };
/** What a new conversation suggests when no workspace is open. */
export const homeOf = (world: World, c: Choice, v: number): { id: string; own: boolean } => {
  const own = v === LIST ? c.list?.find((id) => seen(world).includes(id)) : c.home && seen(world).includes(c.home) ? c.home : undefined;
  return own ? { id: own, own: true } : { id: usual(world, c), own: false };
};
export const touched = (c: Choice, v: number) => (v === LIST ? !!c.list : !!(c.held.length || c.away.length || c.home));

/* ---------- Directions 1 and 3 ---------- */

export const hold = (world: World, c: Choice, id: string): Choice => { const s = settle(world, c, id); return { ...s, held: more(s.held, id) }; };
/** The default is always a held one, so letting it go ends both. */
export const release = (world: World, c: Choice, id: string): Choice => { const s = settle(world, c, id); return { ...s, held: less(s.held, id), away: less(s.away, id), home: s.home === id ? undefined : s.home }; };
export const out = (world: World, c: Choice, id: string): Choice => { const r = release(world, c, id); return settle(world, { ...r, away: more(r.away, id) }); };
/** `x` comes to the very button of `slot`; two buttons change places. */
export function replace(world: World, c: Choice, slot: string, x: string): Choice {
  const s = settle(world, c, slot), swap = s.places.includes(x);
  return { ...s, places: s.places.map((id) => (id === slot ? x : id === x ? slot : id)), away: less(s.away, x), held: more(swap ? s.held : less(s.held, slot), x), home: !swap && s.home === slot ? undefined : s.home };
}
/** Undefined when every button is held: then the person says which gives way. */
export function bring(world: World, c: Choice, id: string): Choice | undefined {
  const s = settle(world, { ...c, away: less(c.away, id) });
  if (s.places.includes(id)) return hold(world, s, id);
  if (quick(world, s, BUTTONS).includes(id)) return hold(world, s, id);
  if (s.places.length < MOST) return hold(world, { ...s, places: [...s.places, id] }, id);
  const weak = s.places.filter((x) => !s.held.includes(x) && x !== usual(world)).sort(byUse(world)).at(-1) ?? s.places.find((x) => !s.held.includes(x));
  return weak ? replace(world, s, weak, id) : undefined;
}
/** The default does not move a button. Direction 3 has no order of its own,
 * so there the default and the first one change places. */
export function setHome(world: World, c: Choice, v: number, id?: string): Choice | undefined {
  if (!id) return { ...settle(world, c), home: undefined };
  const b = bring(world, c, id);
  if (!b) return;
  return { ...b, home: id, places: v === SPACE ? b.places.map((x, i) => (i === 0 ? id : x === id ? b.places[0] : x)) : b.places };
}

/* ---------- Direction 2 ---------- */

/** The list as the editor opens it: the default first. */
export function listed(world: World, c: Choice): string[] {
  if (c.list) return c.list.filter((id) => world.workspaces.some((w) => w.workspace_id === id));
  return first(quick(world, c, LIST), usual(world, c));
}
export const first = (all: string[], id: string) => { const i = all.indexOf(id); return i < 1 ? all : all.map((x, n) => (n === 0 ? id : n === i ? all[0] : x)); };
/** A new one takes the last button; what stood there comes right after it. */
export const add = (all: string[], id: string) => (all.length < MOST ? [...all, id] : [...all.slice(0, MOST - 1), id, ...all.slice(MOST - 1)]);
export const move = (all: string[], from: number, to: number) => { const next = [...all]; next.splice(to, 0, ...next.splice(from, 1)); return next; };

/** Back to use alone: the most used ones, in the order of use. */
export const back = (world: World): Choice => ({ places: [...seen(world)].sort(byUse(world)).filter((id, _, all) => useOf(world, id).days > 0 || all.length <= MOST).slice(0, MOST), held: [], away: [], passed: [] });
