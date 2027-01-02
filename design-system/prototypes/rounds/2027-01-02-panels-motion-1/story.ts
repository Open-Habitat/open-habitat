import { flushSync } from "react-dom";
import { after as later, clear } from "./clock";
import { motion } from "./motion";
import { answer as times } from "./pace";

// What is open, and the rules for opening and closing it. A press changes this
// at once; motion.ts shows afterwards how it came about.
export type Item = "a" | "b" | "c" | "questions";
export type Area = "slot" | "sheet" | "dock";
export type Question = { id: string; text: string; options: string[]; effects: string[]; best: number; more: string; draft: string; field?: "ask" | "answer"; answer?: string };
export type Scene = {
	/** The right side, what lies under first. */
	slot: Item[];
	/** What the right side held before, for today's own way back. */
	prev?: Item;
	/** Questions in their own place over the message field. */
	sheet: boolean;
	dock: boolean;
	dockH: number;
	/** The open areas, the newest last: Escape and Back go by this. */
	opened: Area[];
	menu: boolean;
	dialog: boolean;
	width?: number;
	expanded: boolean;
	questions: Question[];
	page?: string;
	draft: string;
	title: string;
	toast: string;
	/** The reading place the scene starts from. */
	read: "end" | "middle";
	revision: number;
};
export const space = "retki";
export const names: Record<Item, string> = {
	a: "Metsäretken ohjelma",
	b: "Lammenkierroksen kartta",
	c: "Editori",
	questions: "Avoimet kysymykset",
};
const asked = (): Question[] => [
	{ id: "q1", text: "Mihin aikaan lähdetään?", options: ["Kello 9", "Kello 10"], effects: ["Laavulla ennen muita", "Aamujuna ehtii"], best: 1, more: "Aamujuna tulee 9.35. Jos lähtö on kello 9, junalla tulevat jäävät pois tai heidät pitää hakea asemalta.", draft: "" },
	{ id: "q2", text: "Näkyykö sadereitti sivulla?", options: ["Kyllä", "Ei"], effects: ["Vaihto napista", "Sivu on lyhyempi"], best: 0, more: "Sadereitti kiertää pitkospuut. Sen voi näyttää omana valintana, jolloin sivulla on kaksi aikataulua.", draft: "" },
	{ id: "q3", text: "Kuka ottaa ensiapulaukun?", options: ["Retken vetäjä", "Jokainen omansa"], effects: ["Yksi yhteinen", "Useampi pieni"], best: 0, more: "Yhteinen laukku riittää kahdeksalle. Se kulkee viimeisenä kävelijänä.", draft: "" },
];
const fresh = (): Scene => ({ slot: [], sheet: false, dock: false, dockH: 240, opened: [], menu: false, dialog: false, expanded: false, questions: [], draft: "", title: "Metsäretken suunnittelu", toast: "", read: "end", revision: 0 });
export let scene: Scene = fresh();
/** How the page is laid out now: round.tsx keeps these true. */
export const layout = motion.layout;

let draw = () => {};
export const onDraw = (fn: () => void) => {
	draw = fn;
};
export function set(patch: Partial<Scene>) {
	scene = { ...scene, ...patch };
	draw();
}
/** A change that moves something: measured, drawn at once, then shown. */
export function move(patch: Partial<Scene>, from?: Element | null) {
	const was = scene;
	const talk = ["slot", "sheet", "dock", "questions", "expanded"].some((k) => k in patch);
	const hangs = patch.dock && motion.mix.T === 2 && !layout.dockCover;
	const seen = motion.before({ from, talk, covered: hangs ? scene.dockH : 0 });
	flushSync(() => set(patch));
	motion.after(seen, was, scene, openerOf);
}

// ---- where questions live, and what replaces what ------------------------------
export const inSheet = () => !layout.cover && (motion.mix.K === 1 || motion.mix.K === 2);
/** The pile keeps what is under it; the others change what the side holds. */
const piles = (item: Item) => (layout.cover ? motion.mix.F : item === "questions" ? motion.mix.K : motion.mix.P) === 4;
/** In the divided room questions take the lower half and the view stays. */
export const halves = (s = scene) => !layout.cover && motion.mix.K === 3 && s.slot.length > 1 && s.slot.at(-1) === "questions";
const openers = new Map<string, HTMLElement | null>();
export const openerOf = (id: string) => openers.get(id);
const visible = (el?: Element | null): el is HTMLElement => !!el?.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
const product = <T extends HTMLElement>(s: string) => document.querySelector<T>(`.product ${s}`);
const field = () => product<HTMLTextAreaElement>(".ah-cbox-field");
/** Focus goes in with what opened and comes back to what opened it. */
function focusIn(area: Area) {
	const s = scene;
	const el =
		area === "dock"
			? product(".pm-shell-in")
			: area === "sheet"
				? product(".pm-sheet .ah-view-title")
				: product(`[data-item="${s.slot.at(-1)}"] h2`);
	if (el && area !== "dock") el.tabIndex = -1;
	el?.focus({ preventScroll: true });
}
function focusBack(id: string) {
	const el = openers.get(id);
	const top = scene.opened.at(-1);
	if (visible(el)) el.focus({ preventScroll: true });
	else if (top) focusIn(top);
	else field()?.focus({ preventScroll: true });
}
const without = (area: Area) => scene.opened.filter((x) => x !== area);

export function open(item: Item, from?: HTMLElement | null) {
	openers.set(item, from ?? null);
	if (item === "questions" && inSheet()) {
		move({ sheet: true, opened: [...without("sheet"), "sheet"] }, from);
		return focusIn("sheet");
	}
	const rest = scene.slot.filter((x) => x !== item), top = rest.at(-1);
	let slot: Item[], prev: Item | undefined;
	if (piles(item)) slot = [...rest, item];
	else if (item === "questions" && motion.mix.K === 3 && !layout.cover) slot = [...rest.filter((x) => x !== "questions").slice(-1), item];
	else if (item !== "questions" && top === "questions" && motion.mix.K === 3 && !layout.cover) slot = [item, "questions"];
	else {
		slot = [item];
		prev = top ?? scene.prev;
		if (prev === item) prev = undefined;
	}
	move({ slot, prev, opened: [...without("slot"), "slot"], expanded: scene.expanded && !layout.cover }, from);
	focusIn("slot");
}
/** What is open stays open when the directions or the width change. */
export function fit() {
	const asking = scene.sheet || scene.slot.includes("questions"), sheet = asking && inSheet();
	let slot = scene.slot.filter((x) => x !== "questions");
	if (!piles("a")) slot = slot.slice(-1);
	if (asking && !sheet) slot = piles("questions") || (motion.mix.K === 3 && !layout.cover) ? [...slot, "questions"] : ["questions"];
	const on = { slot: !!slot.length, sheet, dock: scene.dock };
	const opened = (["dock", "slot", "sheet"] as Area[]).filter((x) => on[x]);
	if (String(slot) !== String(scene.slot) || sheet !== scene.sheet) set({ slot, sheet, opened, prev: undefined });
}
export const isOpen = (item: Item) => (item === "questions" && scene.sheet) || scene.slot.at(-1) === item || (halves() && scene.slot[0] === item);
export function toggle(item: Item, from?: HTMLElement | null) {
	if (isOpen(item)) close(item);
	else open(item, from);
}
/** Closes one thing; under a pile the next one shows. */
export function close(item: Item, also: Partial<Scene> = {}) {
	if (item === "questions" && scene.sheet) {
		move({ ...also, sheet: false, page: undefined, opened: without("sheet") });
		return focusBack(item);
	}
	const slot = scene.slot.filter((x) => x !== item);
	const split = halves();
	const rest = piles(item) || split || (scene.slot.at(-1) !== item) ? slot : [];
	const left = rest.length ? scene.opened : without("slot");
	move({ ...also, slot: rest, prev: rest.length ? scene.prev : undefined, opened: left, expanded: rest.length ? scene.expanded : false, page: item === "questions" ? undefined : scene.page });
	if (rest.length && !split) focusIn("slot");
	else focusBack(item);
}
/** Back to something lower in the pile, or to what today's link names. */
export function goBack(item?: Item) {
	if (item && scene.slot.includes(item)) {
		const slot = scene.slot.slice(0, scene.slot.indexOf(item) + 1);
		move({ slot });
		return focusIn("slot");
	}
	if (!item && layout.cover && motion.mix.F === 4) return closeSlot();
	const to = item ?? scene.prev;
	if (to) {
		const from = openers.get(to);
		open(to, from);
		set({ prev: undefined });
	}
}
export function closeSlot() {
	const top = scene.slot.at(-1);
	if (!top) return;
	move({ slot: [], prev: undefined, opened: without("slot"), expanded: false, page: undefined });
	focusBack(top);
}
export function toggleDock(from?: HTMLElement | null, on = !scene.dock) {
	if (on === scene.dock) return;
	if (on) openers.set("dock", from ?? null);
	move({ dock: on, opened: on ? [...without("dock"), "dock"] : without("dock") }, from);
	if (on) focusIn("dock");
	else focusBack("dock");
}
export function expand(on = !scene.expanded) {
	move({ expanded: on });
}
export function menu(on: boolean) {
	if (on !== scene.menu) move({ menu: on });
}
export function dialog(on: boolean) {
	if (on === scene.dialog) return;
	move({ dialog: on, menu: false });
	if (!on) product("[data-testid=pm-menu]")?.focus({ preventScroll: true });
}
let toasts = 0;
export function say(text: string) {
	const mine = ++toasts;
	move({ toast: text });
	later(2600, () => mine === toasts && scene.toast && move({ toast: "" }));
}
export function rename(title: string) {
	const name = title.trim();
	dialog(false);
	if (!name || name === scene.title) return;
	set({ title: name });
	say("Nimi vaihdettu");
}
/** Escape and the device's Back close the newest thing first. */
export function last(key?: "Escape", target?: Element | null): boolean {
	if (scene.menu) return menu(false), true;
	if (scene.dialog) return dialog(false), true;
	if (motion.drawer.isOpen()) return motion.drawer.close(), true;
	const area = scene.opened.at(-1);
	if (!area) return false;
	// Today only a key pressed inside the panel itself closes it, and a
	// terminal keeps its own Escape in every direction.
	const way = area === "dock" ? motion.mix.T : area === "sheet" ? motion.mix.K : layout.cover ? motion.mix.F : scene.slot.at(-1) === "questions" ? motion.mix.K : motion.mix.P;
	if (key && target?.closest(".ah-terminal-dock")) return false;
	if (key && !way && !target?.closest(".ah-view-slot")) return false;
	if (area === "dock") toggleDock(null, false);
	else close(area === "sheet" ? "questions" : scene.slot.at(-1)!);
	return true;
}

// ---- questions --------------------------------------------------------------------
export function ask() {
	if (!scene.questions.length) move({ questions: asked() });
}
const edit = (id: string, patch: Partial<Question>) => scene.questions.map((q) => (q.id === id ? { ...q, ...patch } : q));
export const write = (id: string, patch: Partial<Question>) => set({ questions: edit(id, patch) });
export function answer(id: string, text: string) {
	if (scene.questions.find((q) => q.id === id)?.answer !== undefined) return;
	const s = scene.revision;
	move({ questions: edit(id, { answer: text, draft: "", field: undefined }) });
	// The agent has taken the answer: its question leaves, and after the last
	// one the whole surface goes.
	later(times.stay, () => {
		if (s !== scene.revision) return;
		const inside = !!document.activeElement?.closest(".pm-questions") || document.activeElement === document.body;
		const questions = scene.questions.filter((q) => q.id !== id);
		if (!questions.length && (scene.sheet || scene.slot.includes("questions"))) {
			close("questions", { questions });
			if (inside && !layout.phone) field()?.focus({ preventScroll: true });
			return;
		}
		move({ questions, page: scene.page === id ? undefined : scene.page });
		if (questions.length && inside) product<HTMLElement>(".pm-questions [data-testid=open-question-choice]:not(:disabled)")?.focus({ preventScroll: true });
	});
}

// ---- places a replay starts from -----------------------------------------------
export const places = {
	start: "Keskustelu",
	middle: "Lukija kesken tekstin",
	view: "Näkymä auki",
	notice: "Kysymyksiä odottaa",
	questions: "Näkymä ja kysymykset",
	terminal: "Pääte auki",
	menu: "Valikko auki",
	dialog: "Ikkuna auki",
	all: "Kaikki päällekkäin",
	drawer: "Puhelimen valikko auki",
} as const;
export type Place = keyof typeof places;
export function start(read: Scene["read"] = "end") {
	clear();
	openers.clear();
	toasts++;
	scene = { ...fresh(), read, revision: scene.revision + 1 };
	draw();
}
export const card = (id: string) => product<HTMLElement>(`[data-pm-card="${id}"] .ah-offer-hit`);
export const button = (name: "menu" | "terminal" | "editor") => product<HTMLElement>(`[data-testid=pm-${name}]`);
export const noticeButton = () => product<HTMLElement>("[data-testid=open-questions-notice]");
export function arrange(place: Place) {
	if (["notice", "questions", "all"].includes(place)) ask();
	if (["view", "questions", "all", "menu", "dialog"].includes(place)) open("a", card("a"));
	if (place === "questions" || place === "all") open("questions", noticeButton());
	if (place === "terminal" || place === "all") toggleDock(button("terminal"), true);
	if (place === "menu") menu(true);
	if (place === "dialog" || place === "all") dialog(true);
	if (place === "drawer") motion.drawer.open();
}
