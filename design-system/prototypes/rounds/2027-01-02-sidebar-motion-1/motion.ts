// The movements. React puts everything in its final place first; then each row
// is run there from where it was seen, so a press, a key or the agent never
// waits for a picture and the next movement starts from what is visible. A
// row's place moves with `translate`, its lifting and laying with `transform`.
import { speed, tick, byHand } from "./clock";
import { type Cue, get } from "./story";
import { count, list, sections, slot, waiting } from "./list";
import { fall, message, type Moment, out, pace, room, type Way } from "./pace";
import { controlClassName } from "../../../../web/src/components/ControlElements";

export const motion = { passes: 0, manual: false };
const way = (m: Moment): Way => list.mix[m];
let product: HTMLElement | null = null;
export const watch = (el: HTMLElement | null) => {
	product = el;
};
const q = (s: string) => product?.querySelector<HTMLElement>(s) ?? null;
const all = (s: string) => [...(product?.querySelectorAll<HTMLElement>(s) ?? [])];
const scale = () => product!.getBoundingClientRect().width / product!.offsetWidth || 1;
export const rowOf = (id: string) => q(`.ah-rail li[data-testid="agent-item-${id}"]`);
const skin = (li: HTMLElement) => li.querySelector<HTMLElement>(".ah-now-row, .ah-now-dot") ?? li;
const idOf = (li: HTMLElement) => li.dataset.testid!.slice(11);

// ---- playing ---------------------------------------------------------------
type Span = readonly [number, number];
type Play = { ease?: string; pseudo?: string; hold?: boolean; done?: () => void };
const active = new Map<Animation, { el: Element; name: string; done?: () => void }>();
function find(el: Element | null | undefined, name: string) {
	for (const [a, x] of active) if (x.el === el && x.name === name) return a;
}
function drop(a?: Animation) {
	const x = a && active.get(a);
	if (!x) return;
	active.delete(a);
	a.cancel();
	x.done?.();
}
function play(el: Element | null | undefined, name: string, frames: Keyframe[], [at, ms]: Span, o: Play = {}) {
	if (!el || list.still) return o.done?.(), undefined;
	drop(find(el, name));
	const a = el.animate(frames, { id: `sm-${name}`, delay: at, duration: Math.max(1, ms), easing: o.ease ?? out, fill: o.hold ? "both" : "backwards", pseudoElement: o.pseudo });
	a.playbackRate = speed();
	if (motion.manual) {
		a.pause();
		a.currentTime = 0;
	}
	active.set(a, { el, name, done: o.done });
	const end = () => {
		if (active.delete(a)) o.done?.();
	};
	a.onfinish = end;
	a.oncancel = end;
	return a;
}
/** The product's own movements (today's rail) keep the same speed. */
const own = () => document.getAnimations().filter((a) => !a.id.startsWith("sm-") && (a.effect as KeyframeEffect | null)?.target?.closest?.(".ah-rail"));
export function respeed() {
	if (motion.manual) return;
	for (const a of active.keys()) a.updatePlaybackRate(speed());
	if (speed() !== 1) for (const a of own()) a.playbackRate = speed();
}
export function manual(on: boolean) {
	motion.manual = on;
	byHand(on);
	for (const a of active.keys()) on ? a.pause() : a.play();
}
export function advance(ms: number) {
	for (const a of [...active.keys()]) {
		const t = Number(a.currentTime) + ms * speed(),
			whole = Number(a.effect!.getComputedTiming().endTime);
		if (t < whole) a.currentTime = t;
		else if (a.effect!.getTiming().fill === "both") {
			// What is held stays as it ended until its owner takes it away.
			const x = active.get(a);
			active.delete(a);
			a.currentTime = whole;
			x?.done?.();
		} else drop(a);
	}
	tick(ms);
}
export const busy = () => active.size;
const marks = new Set<HTMLElement>();
/** Everything stands in its final place at once. */
export function settle() {
	for (const a of [...active.keys()]) drop(a);
	for (const m of marks) m.remove();
	marks.clear();
}

// ---- lifted and laid ---------------------------------------------------------
const shade = (el: Element, name: string, frames: Keyframe[], time: Span) => play(el, `${name}-shade`, frames, time, { pseudo: "::after", ease: "linear" });
/** Falls a short way and stops at the table. */
function lay(el: HTMLElement | null | undefined, time: Span, power = 1, name = "act") {
	if (!el) return;
	play(
		el,
		name,
		[
			{ opacity: 0, transform: `translateY(${-13 * power}px) scale(${1 + 0.035 * power})`, zIndex: 3, easing: fall },
			{ opacity: 1, offset: 0.34, zIndex: 3, easing: fall },
			{ transform: "translateY(0) scale(1)", offset: 0.66, zIndex: 3, easing: "ease-out" },
			{ transform: `translateY(${1.5 * power}px) scale(${1 - 0.006 * power})`, offset: 0.8, zIndex: 3, easing: "ease-in-out" },
			{ opacity: 1, transform: "none", zIndex: 3 },
		],
		time,
		{ ease: "linear" },
	);
	shade(el, name, [{ opacity: 0 }, { opacity: 1, offset: 0.34 }, { opacity: 0, offset: 0.72 }, { opacity: 0 }], time);
}
/** The same movement backwards, and quicker: picked up, its shade opens, gone. */
function lift(el: HTMLElement | null | undefined, ms: number, x = 0) {
	if (!el) return;
	const at = (y: number, s: number) => `translate(${x}px,${y}px) scale(${s})`;
	play(
		el,
		"act",
		[
			{ opacity: 1, transform: at(0, 1), visibility: "visible", zIndex: 3, easing: "ease-out" },
			{ opacity: 1, transform: at(-6, 1.025), visibility: "visible", zIndex: 3, offset: 0.55, easing: "ease-in" },
			{ opacity: 0, transform: at(-11, 1.035), visibility: "visible", zIndex: 3 },
		],
		[0, ms],
		{ ease: "linear" },
	);
	shade(el, "act", [{ opacity: 0, visibility: "visible" }, { opacity: 1, visibility: "visible", offset: 0.5 }, { opacity: 0.6, visibility: "visible" }], [0, ms]);
}
/** One row, picked up where it was and laid where it now belongs. */
function relay(el: HTMLElement, dy: number, up: number, [at, ms]: Span) {
	const all = at + ms,
		p = (t: number) => t / all,
		fallAt = (x: number) => p(at + ms * x);
	play(
		el,
		"act",
		[
			{ opacity: 1, transform: `translateY(${dy}px)`, zIndex: 3, easing: "ease-out" },
			{ opacity: 1, transform: `translateY(${dy - 6}px) scale(1.025)`, zIndex: 3, offset: p(up * 0.55), easing: "ease-in" },
			{ opacity: 0, transform: `translateY(${dy - 11}px) scale(1.035)`, zIndex: 3, offset: p(up), easing: "steps(1)" },
			{ opacity: 0, transform: "translateY(-13px) scale(1.035)", zIndex: 3, offset: p(at), easing: fall },
			{ opacity: 1, offset: fallAt(0.34), zIndex: 3, easing: fall },
			{ transform: "translateY(0) scale(1)", offset: fallAt(0.66), zIndex: 3, easing: "ease-out" },
			{ transform: "translateY(1.5px) scale(.994)", offset: fallAt(0.8), zIndex: 3, easing: "ease-in-out" },
			{ opacity: 1, transform: "none", zIndex: 3 },
		],
		[0, all],
		{ ease: "linear" },
	);
	shade(el, "act", [{ opacity: 0 }, { opacity: 1, offset: p(up * 0.5) }, { opacity: 0.6, offset: p(up) }, { opacity: 0, offset: p(at) }, { opacity: 1, offset: fallAt(0.34) }, { opacity: 0, offset: fallAt(0.72) }, { opacity: 0 }], [0, all]);
}
const hollow = (li: HTMLElement | null, frames: Keyframe[], time: Span, hold = false) => play(li, "hollow", frames, time, { pseudo: "::before", ease: "ease-out", hold });
/** Opens with the list, waits, and closes when the row has touched it. */
const receive = (li: HTMLElement, [at, ms]: Span, from = 0) => {
	const whole = at + ms + 100 - from;
	hollow(li, [{ opacity: 0 }, { opacity: 1, offset: 90 / whole }, { opacity: 1, offset: (at + ms * 0.66 - from) / whole }, { opacity: 0 }], [from, whole]);
};

// ---- names --------------------------------------------------------------------
type Word = { el: HTMLElement; text: string; copy: HTMLElement };
const nameSpots = (id: string): Record<string, HTMLElement | null> => ({
	row: rowOf(id)?.querySelector<HTMLElement>(".ah-nav-label") ?? null,
	header: q(".sm-talk [data-testid=workspace-title]"),
	bar: q(".ah-mobile-title"),
});
function readNames(ids: string[] = []) {
	const seen = new Map<string, Word>();
	for (const id of ids)
		for (const [key, el] of Object.entries(nameSpots(id)))
			if (el?.offsetWidth) {
				const { font, letterSpacing, color } = getComputedStyle(el);
				const copy = el.cloneNode(true) as HTMLElement;
				for (const n of [copy, ...copy.querySelectorAll("*")]) for (const x of ["id", "data-testid", "href"]) n.removeAttribute(x);
				Object.assign(copy.style, { font, letterSpacing, color });
				seen.set(`${id}:${key}`, { el, text: el.textContent ?? "", copy });
			}
	return seen;
}
/** A mask over the name, for what was written there and for the caret. */
function mask(el: HTMLElement, room = 0) {
	const host = el.closest<HTMLElement>(".ah-now-row") ?? el.parentElement!,
		k = scale(),
		b = el.getBoundingClientRect(),
		h = host.getBoundingClientRect();
	if (getComputedStyle(host).position === "static") host.style.position = "relative";
	const m = document.createElement("span");
	m.className = "sm-mask";
	m.setAttribute("aria-hidden", "true");
	Object.assign(m.style, { left: `${(b.left - h.left) / k}px`, top: `${(b.top - h.top) / k - room}px`, width: `${b.width / k + 3}px`, height: `${b.height / k + 2 * room}px`, paddingBlock: `${room}px` });
	host.append(m);
	marks.add(m);
	return m;
}
const unmask = (m: HTMLElement) => () => {
	m.remove();
	marks.delete(m);
};
/** Where each letter of a one-line text ends, in the product's pixels. */
function stops(el: HTMLElement) {
	const k = scale(),
		left = el.getBoundingClientRect().left,
		most = el.clientWidth || el.offsetWidth,
		found = [0];
	const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
		r = document.createRange();
	for (let n = walk.nextNode(); n; n = walk.nextNode())
		for (let i = 1; i <= n.textContent!.length; i++) {
			r.setStart(n, i - 1);
			r.setEnd(n, i);
			found.push(Math.min(most, (r.getBoundingClientRect().right - left) / k));
		}
	return found;
}
function type(el: HTMLElement, old: HTMLElement | undefined, t: { key: number; most: number }) {
	const at = stops(el),
		n = at.length - 1,
		ms = Math.min(t.most, n * t.key);
	const step = (fn: (x: number, last: boolean) => Keyframe) => at.map((x, i) => ({ ...fn(x, i === n), offset: i / n, easing: "steps(1)" }));
	play(el, "name", step((x, last) => ({ clipPath: last ? "inset(-4px -4px -4px 0)" : `inset(-4px calc(100% - ${x}px) -4px 0)` })), [0, ms], { ease: "linear" });
	const m = mask(el);
	if (old) {
		m.append(old);
		play(old, "old", step((x, last) => ({ clipPath: last ? "inset(0 0 0 100%)" : `inset(-4px 0 -4px ${x}px)` })), [0, ms], { ease: "linear", hold: true, done: () => old.remove() });
	}
	const bar = document.createElement("i");
	bar.className = "sm-caret";
	m.append(bar);
	play(bar, "caret", step((x) => ({ transform: `translateX(${x}px)` })), [0, ms], { ease: "linear", hold: true });
	play(bar, "blink", [{ opacity: 1 }, { opacity: 1, offset: ms / (ms + 260) }, { opacity: 0 }], [0, ms + 260], { ease: "ease-in", hold: true, done: unmask(m) });
}
function rename(was: Word, w: Way) {
	const { el } = was;
	if (!w || !el.offsetWidth || el.textContent === was.text) return;
	if (w === 1) {
		const m = mask(el, 8),
			t = pace[1].name;
		m.append(was.copy);
		play(was.copy, "old", [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }], [0, t.off], { ease: "ease-out", hold: true, done: unmask(m) });
		play(el, "name", [{ opacity: 0, transform: "translateY(-7px)", easing: fall }, { opacity: 1, transform: "translateY(0)", offset: 0.66, easing: "ease-out" }, { transform: "translateY(1px)", offset: 0.82, easing: "ease-in-out" }, { opacity: 1, transform: "none" }], t.on, { ease: "linear" });
	}
	if (w === 2) type(el, was.el.closest("[data-unnamed]") || was.copy.dataset.blank !== undefined ? undefined : was.copy, pace[2].name);
	if (w === 3) type(el, was.copy, pace[3].name);
	if (w === 4) {
		const m = mask(el),
			to = el.cloneNode(true) as HTMLElement,
			time: Span = [0, pace[4].name];
		m.classList.add("sm-roll");
		Object.assign(to.style, { font: was.copy.style.font, letterSpacing: was.copy.style.letterSpacing, color: was.copy.style.color });
		m.append(was.copy, to);
		play(el, "name", [{ opacity: 0 }, { opacity: 0 }], time);
		play(was.copy, "old", [{ transform: "none" }, { transform: "translateY(-110%)" }], time, { hold: true });
		play(to, "new", [{ transform: "translateY(110%)" }, { transform: "none" }], time, { hold: true, done: unmask(m) });
	}
}

// ---- before and after -----------------------------------------------------------
type Row = { top: number; home: string; phase: string; x: number };
type Seen = { rows: Map<string, Row>; heads: Map<string, number>; names: Map<string, Word>; field?: number };
const moved = (el: HTMLElement) => (find(el, "room") ? Number.parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0") || 0 : 0);
const headKey = (el: HTMLElement) => el.closest<HTMLElement>("section[data-testid]")?.dataset.testid ?? "";
const rowsNow = () => all('.ah-rail li[data-testid^="agent-item-"]');
/** Where things are seen now, in the product's pixels, without lifting. */
function look(cue?: Cue): Seen {
	const k = scale(),
		base = product!.getBoundingClientRect().top;
	const rows: Seen["rows"] = new Map();
	for (const li of rowsNow()) {
		const b = li.getBoundingClientRect(),
			el = skin(li);
		if (!b.width) continue;
		const sx = Number.parseFloat(el.dataset.swipe ?? "0");
		rows.set(idOf(li), { top: (b.top - base) / k + moved(el), home: li.closest<HTMLElement>("[data-testid^=rail-]")?.dataset.testid ?? "", phase: li.dataset.phase ?? "here", x: sx });
	}
	const heads: Seen["heads"] = new Map();
	for (const el of all(".ah-rail .ah-rail-section-head")) heads.set(headKey(el), (el.getBoundingClientRect().top - base) / k + moved(el));
	const box = q(".ah-composer-stack .ah-cbox");
	return { rows, heads, names: readNames(cue?.named), field: box ? (box.getBoundingClientRect().top - base) / k : undefined };
}
const scroller = () => all(".ah-rail-convs, .ah-rail-content").find((el) => el.scrollHeight > el.clientHeight + 1);

/** What the product does not draw: an empty place, the undo on a row, the
 * counts that are true already and the rows that wait. */
function dress() {
	for (const li of rowsNow()) {
		const id = idOf(li),
			phase = slot(id)?.phase ?? "here",
			c = get(id),
			el = skin(li);
		li.dataset.phase = phase;
		li.toggleAttribute("data-hollow", list.mix[2] === 2 && phase === "gone");
		li.toggleAttribute("data-draft", !!c?.draft);
		li.toggleAttribute("data-unnamed", list.mix[14] === 2 && !!c && !c.name && !c.draft);
		el.inert = phase === "gone";
		const link = li.querySelector<HTMLElement>(".ah-list-row-content");
		if (link) link.inert = phase !== "here";
		const undo = li.querySelector(".sm-undo");
		if (phase === "done" && !undo) {
			const b = document.createElement("button");
			b.type = "button";
			b.className = `${controlClassName({ variant: "quiet", size: "inline" })} sm-undo`;
			b.textContent = "Palauta";
			b.setAttribute("aria-label", `Palauta ${c?.name ?? "keskustelu"}`);
			b.dataset.undo = id;
			el.append(b);
		} else if (phase !== "done") undo?.remove();
	}
	for (const s of sections) {
		const head = q(`[data-testid=rail-${s}] .ah-rail-section-head`),
			n = count(s),
			el = q(`[data-testid=rail-${s}-count]`);
		if (el) {
			if (el.textContent !== String(n)) el.dataset.smCount = n ? String(n) : "";
			else delete el.dataset.smCount;
		}
		const wait = list.mix[1] === 3 ? waiting(s) : 0;
		let note = head?.querySelector<HTMLElement>(".sm-new") ?? null;
		if (wait && head) {
			if (!note) {
				note = document.createElement("span");
				note.className = "sm-new";
				note.setAttribute("aria-hidden", "true");
				(el ?? head.firstElementChild!).after(note);
				lay(note, [0, 260], 0.5);
			}
			note.textContent = wait === 1 ? "1 uusi" : `${wait} uutta`;
		} else note?.remove();
	}
	q(".sm-talk")?.toggleAttribute("data-unnamed", list.mix[14] === 2 && !!q(".sm-talk[data-nameless]"));
	q(".ah-mobile-title")?.toggleAttribute("data-unnamed", list.mix[14] === 2 && !!q(".sm-talk[data-nameless]"));
}
function glide(el: HTMLElement, dy: number, w: Way, at = 0, ms?: number) {
	const [usual, ease] = room[w];
	if (!usual || Math.abs(dy) < 0.6) return drop(find(el, "room"));
	play(el, "room", [{ translate: `0 ${dy}px` }, { translate: "0 0" }], [at, ms ?? usual], { ease });
}
/** The first message goes to its place in the conversation (message round, 2). */
function sent(was: Seen) {
	const li = all(".sm-talk .ah-feed > li[data-kind=user]").at(-1),
		said = li?.querySelector<HTMLElement>(".ah-message");
	lay(said, message.send);
	const strip = q(".sm-talk .ah-turn-strip, .sm-talk .ah-turn-working");
	lay(strip, message.strip, 0.5);
	const box = q(".ah-composer-stack .ah-cbox");
	if (was.field !== undefined && box) {
		const k = scale(),
			base = product!.getBoundingClientRect().top,
			now = (box.getBoundingClientRect().top - base) / k;
		play(box, "field", [{ translate: `0 ${was.field - now}px` }, { translate: "0 0" }], [0, message.field]);
	}
}

/** Runs one commit and then its movement. */
export function change(commit: () => void, cue: Cue = {}) {
	motion.passes++;
	if (list.still || !product?.isConnected) {
		settle();
		commit();
		dress();
		return;
	}
	const was = look(cue);
	const scrolls = scroller(),
		stood = scrolls && scrolls.scrollTop > 0 ? anchor(scrolls, was) : undefined;
	commit();
	dress();
	if (stood && scrolls?.isConnected) {
		const li = rowOf(stood);
		if (li) {
			const k = scale(),
				top = (li.getBoundingClientRect().top - product.getBoundingClientRect().top) / k;
			const d = top - was.rows.get(stood)!.top;
			if (Math.abs(d) > 0.5) scrolls.scrollTop += d;
		}
	}
	const now = look();
	const lead: Moment = cue.sent ? 14 : cue.restored || [...was.rows.values()].some((r) => r.phase !== "here") || cue.archived ? 2 : 1;
	const w = way(lead);
	// A row that changes its section is off the table before the others move.
	const moves = way(1) > 0 && way(1) < 4 && [...now.rows].some(([id, n]) => n.phase === "here" && was.rows.has(id) && was.rows.get(id)!.home !== n.home);
	const pause = moves ? pace.clear : 0;
	// Everything that was in the list and has another place now.
	for (const [id, n] of now.rows) {
		const o = was.rows.get(id),
			li = rowOf(id)!,
			el = skin(li),
			kind: Moment = id === cue.sent ? 14 : id === cue.restored ? 2 : 1;
		if (!o) {
			if (was.rows.size) enter(li, el, get(id)?.draft ? 14 : kind);
			continue;
		}
		const dy = o.top - n.top;
		if (o.phase !== n.phase) turn(li, el, o, n.phase);
		if (id === cue.sent && way(14) === 3) {
			// Its own row from the start: only the mark begins to work.
			play(li.querySelector(".ah-row-mark, .ah-now-dot-ring"), "mark", [{ transform: "scale(1.5)", opacity: 0, easing: fall }, { transform: "scale(.9)", opacity: 1, offset: 0.62, easing: "ease-out" }, { transform: "none", opacity: 1 }], pace[3].first, { ease: "linear" });
		}
		if (o.home !== n.home && n.phase === "here") {
			const m = way(1);
			if (!m) continue;
			drop(find(el, "room"));
			if (m === 4) {
				play(el, "room", [{ translate: `0 ${dy}px`, zIndex: 3 }, { translate: "0 0", zIndex: 3 }], [0, pace[4].move]);
				continue;
			}
			if (m === 2) receive(li, pace[2].move, pause);
			relay(el, dy, m === 1 ? 150 : m === 2 ? pace[2].lift : 150, pace[m].move);
			continue;
		}
		glide(el, dy, w, pause);
	}
	for (const el of all(".ah-rail .ah-rail-section-head")) {
		const o = was.heads.get(headKey(el));
		if (o !== undefined) glide(el, o - now.heads.get(headKey(el))!, w, pause);
	}
	if (cue.sent && way(14)) sent(was);
	for (const word of was.names.values()) rename(word, way(14));
	if (speed() !== 1 && !motion.manual) for (const a of own()) a.playbackRate = speed();
}
/** A row that stays and is in sight holds the reader's place in a long list. */
function anchor(box: HTMLElement, was: Seen) {
	const k = scale(),
		top = (box.getBoundingClientRect().top - product!.getBoundingClientRect().top) / k + 20;
	for (const [id, r] of was.rows) if (r.top >= top && r.phase === "here" && !get(id)?.archived) return id;
}
function enter(li: HTMLElement, el: HTMLElement, kind: Moment) {
	const w = way(kind);
	if (!w) return;
	const t = w === 4 ? (kind === 14 ? pace[4].first : kind === 2 ? pace[4].backNew : pace[4].arrive) : kind === 2 ? pace[w].backNew : kind === 14 && w !== 3 ? pace[w].first : pace[w].arrive;
	if (w === 4) {
		play(el, "act", [{ opacity: 0, transform: kind === 2 ? "translateX(-40%)" : "translateY(-16px)" }, { opacity: 1, transform: "none" }], t);
		return;
	}
	if (w === 2) receive(li, t);
	lay(el, t);
}
/** The row stays where it is and becomes something else. */
function turn(li: HTMLElement, el: HTMLElement, o: Row, phase: string) {
	const w = way(2),
		parts = [li.querySelector(".ah-list-row-indicator"), li.querySelector(".ah-list-row-content")];
	if (!w) return;
	if (phase === "gone") {
		if (w === 4) play(el, "act", [{ opacity: 1, transform: `translateX(${o.x}px)`, visibility: "visible" }, { opacity: 0, transform: `translateX(${o.x - 110}px)`, visibility: "visible" }], [0, pace[4].leave], { ease: "ease-out" });
		else if (o.phase === "done") {
			// What was dimmed is picked up dimmed.
			for (const p of parts) play(p, "dim", [{ opacity: 0.42, visibility: "visible" }, { opacity: 0.42, visibility: "visible" }], [0, pace[3].lift]);
			lift(el, pace[3].lift);
		} else lift(el, w === 3 ? pace[3].lift : pace[w].lift, o.x);
		if (w === 2) hollow(li, [{ opacity: o.x ? 1 : 0 }, { opacity: 1 }], [20, 110]);
		return;
	}
	if (phase === "done") {
		for (const p of parts) play(p, "dim", [{ opacity: 1 }, { opacity: 0.42 }], [0, pace[3].dim], { ease: "ease-out" });
		if (o.x) play(el, "act", [{ transform: `translateX(${o.x}px)` }, { transform: "none" }], [0, 200]);
		else play(el, "act", [{ transform: "none" }, { transform: "translateY(1.5px) scale(.994)", offset: 0.4 }, { transform: "none" }], [0, 220], { ease: "ease-in-out" });
		lay(li.querySelector<HTMLElement>(".sm-undo"), pace[3].undo, 0.45);
		return;
	}
	if (w === 3) {
		for (const p of parts) play(p, "dim", [{ opacity: 0.42 }, { opacity: 1 }], pace[3].back, { ease: "ease-out" });
		play(el, "act", [{ transform: "none" }, { transform: "translateY(1.5px) scale(.994)", offset: 0.4 }, { transform: "none" }], pace[3].back, { ease: "ease-in-out" });
	} else if (w === 4) play(el, "act", [{ opacity: 0, transform: "translateX(-40%)" }, { opacity: 1, transform: "none" }], pace[4].back);
	else {
		if (w === 2) hollow(li, [{ opacity: 1 }, { opacity: 1, offset: 0.66 }, { opacity: 0 }], [0, pace[2].back[1] + 100]);
		lay(el, pace[w].back);
	}
}
/** A swipe that was not meant goes back. */
export const unswipe = (el: HTMLElement, x: number, ms: number) => play(el, "act", [{ transform: `translateX(${x}px)` }, { transform: "none" }], [0, ms]);
