// What the list shows. Names, marks and counts follow the truth at once. The
// places of the rows do not change while the hand is at work in the list: a
// row that left keeps its place, and what comes waits.
import { after } from "./clock";
import { type Mix, pace, patience, type Way } from "./pace";
import * as story from "./story";
import type { Section } from "./story";

/** gone: the place is kept and empty. done: archived, still on its own row. */
export type Slot = { id: string; phase: "here" | "gone" | "done" };
export type Shown = Record<Section, Slot[]>;
export const sections: Section[] = ["yours", "running", "quiet"];
export let shown: Shown = { yours: [], running: [], quiet: [] };
export const list = { mix: { 1: 1, 2: 1, 14: 1 } as Mix, still: false };

const wanted = (): Shown => {
	const of = (s: Section) =>
		story.scene.convs.filter((c) => c.section === s && !c.archived && (!c.draft || list.mix[14] === 3)).map((c): Slot => ({ id: c.id, phase: "here" }));
	return { yours: of("yours"), running: of("running"), quiet: of("quiet") };
};
const every = () => sections.flatMap((s) => shown[s]);
export const slot = (id: string) => every().find((x) => x.id === id);
export const count = (s: Section) => wanted()[s].filter((x) => !story.get(x.id)?.draft).length;
/** New rows that wait for the hand to go. */
export const waiting = (s: Section) => wanted()[s].filter((x) => !slot(x.id)).length;

// ---- the hand ------------------------------------------------------------------
type Kind = "mouse" | "touch" | "keys";
let inside = false,
	down = false,
	kind: Kind = "mouse";
let stop: (() => void) | undefined;
let least: (() => void) | undefined;
let settle = () => {};
/** Called when the hand has gone and the list may move. */
export const onFree = (fn: () => void) => {
	settle = fn;
};
const left = () => every().some((x) => x.phase !== "here");
const way = (): Way => (left() ? list.mix[2] : list.mix[1]);
function rest() {
	stop?.();
	stop = undefined;
	const ms = patience[way()][kind];
	if (ms === Number.POSITIVE_INFINITY) return;
	stop = after(ms, () => {
		stop = undefined;
		free();
	});
}
export const held = () => down || !!stop || !!least || (inside && kind === "mouse" && patience[way()].mouse === Number.POSITIVE_INFINITY);
function free() {
	if (!held()) settle();
}
export const hand = {
	move(k: Kind = "mouse") {
		inside = true;
		kind = k;
		rest();
	},
	press(k: Kind) {
		inside = down = true;
		kind = k;
		rest();
	},
	up() {
		if (!down) return;
		down = false;
		if (kind === "touch") inside = false;
		if (inside || kind === "touch") rest();
		else free();
	},
	leave() {
		if (!inside) return;
		inside = false;
		if (down) return;
		stop?.();
		stop = undefined;
		free();
	},
	/** A key acts on a row: the list waits as if a hand had been there. */
	key() {
		if (inside) return;
		kind = "keys";
		rest();
	},
	reset() {
		stop?.();
		least?.();
		stop = least = undefined;
		inside = down = false;
	},
	state: () => ({ inside, down, kind, held: held() }),
};

// ---- places ---------------------------------------------------------------------
/** Everything in its place at once. */
export function start() {
	hand.reset();
	shown = wanted();
}
export function plan(cue: story.Cue) {
	const w2 = list.mix[2];
	// A row that leaves is seen to leave before the list closes.
	if (cue.archived && slot(cue.archived)) {
		if (!w2) {
			shown = wanted();
			return;
		}
		const ms = list.still ? 0 : w2 === 4 ? pace[4].leave - 100 : w2 === 3 ? 0 : pace[w2].lift;
		least?.();
		least = ms
			? after(ms, () => {
					least = undefined;
					free();
				})
			: undefined;
		if (!inside && !down && !stop) hand.key();
		else rest();
	}
	if (!held()) {
		shown = wanted();
		return;
	}
	const now = (x: Slot): Slot => {
		const c = story.get(x.id);
		if (!c) return { ...x, phase: "gone" };
		if (!c.archived) return { ...x, phase: "here" };
		return x.phase === "here" ? { ...x, phase: w2 === 3 ? "done" : "gone" } : x;
	};
	shown = { yours: shown.yours.map(now), running: shown.running.map(now), quiet: shown.quiet.map(now) };
}
/** The hand has gone. True when rows are still to be picked up first. */
export function close() {
	if (every().some((x) => x.phase === "done")) {
		shown = Object.fromEntries(sections.map((s) => [s, shown[s].map((x) => (x.phase === "done" ? { ...x, phase: "gone" } : x))])) as Shown;
		const ms = list.still ? 0 : pace[3].lift;
		least = after(ms, () => {
			least = undefined;
			free();
		});
		return true;
	}
	shown = wanted();
	return false;
}
/** The list would stand otherwise: there is something to settle. */
export const due = () => JSON.stringify(shown) !== JSON.stringify(wanted());
