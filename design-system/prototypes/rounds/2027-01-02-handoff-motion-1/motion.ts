// The movements. React puts everything in its final place first; then each
// part runs there from where it was seen, so a press, a key or the server never
// waits for a picture and a new movement starts from what is visible. Only
// transform, opacity and clip-path move.
import { tend } from "./clock";
import { type Act, both, out, pace, rail, type Span, type Way } from "./pace";

export const motion = { way: 1 as Way, still: false, sameRow: false };
let root: HTMLElement | null = null;
const q = (s: string) => root?.querySelector<HTMLElement>(s) ?? null;
const all = (s: string) => [...(root?.querySelectorAll<HTMLElement>(s) ?? [])];
const ours = new Set<Animation>();
const ghosts = new Set<HTMLElement>();
function play(el: Element | null | undefined, frames: Keyframe[], [delay, ms, easing = out]: Span, done?: () => void, pseudoElement?: string) {
	if (!el) return done?.();
	const a = el.animate(frames, { delay, duration: Math.max(1, ms), easing, fill: done ? "both" : "backwards", pseudoElement });
	ours.add(a);
	const end = () => {
		if (ours.delete(a)) done?.();
	};
	a.onfinish = end;
	a.oncancel = end;
}
export function settle() {
	for (const a of [...ours]) a.cancel();
	ours.clear();
	for (const g of ghosts) g.remove();
	ghosts.clear();
}
export const busy = () => ours.size;
const scale = () => root!.getBoundingClientRect().width / root!.offsetWidth || 1;
type Box = { x: number; y: number; w: number; h: number };
function box(el: Element | null | undefined): Box | undefined {
	if (!el || !root) return;
	const b = el.getBoundingClientRect(),
		o = root.getBoundingClientRect(),
		k = scale();
	return b.width ? { x: (b.x - o.x) / k, y: (b.y - o.y) / k, w: b.width / k, h: b.height / k } : undefined;
}
const clean = (el: HTMLElement) => {
	for (const n of [el, ...el.querySelectorAll("*")]) for (const x of ["id", "data-testid", "href", "name", "data-part"]) n.removeAttribute(x);
	el.setAttribute("aria-hidden", "true");
	el.inert = true;
	return el;
};
/** A picture of what left, above the conversation. */
function ghost(el: HTMLElement, at: Box, host = q(".hm-layer")!) {
	const g = clean(el.cloneNode(true) as HTMLElement),
		o = box(host)!;
	g.classList.add("hm-ghost");
	Object.assign(g.style, { left: `${at.x - o.x}px`, top: `${at.y - o.y}px`, width: `${at.w}px`, height: `${at.h}px` });
	host.append(g);
	ghosts.add(g);
	return g;
}
const drop = (g: HTMLElement) => () => {
	g.remove();
	ghosts.delete(g);
};

/** The words as they look here, for a copy that stands elsewhere. */
function dressed(el: HTMLElement) {
	const copy = el.cloneNode(true) as HTMLElement,
		{ font, letterSpacing } = getComputedStyle(el);
	// The names are all in ink; the token follows a change of theme.
	Object.assign(copy.style, { font, color: "var(--ah-ink)", letterSpacing });
	return copy;
}

// ---- what is seen before and after a change -------------------------------------
type Seen = {
	parts: Map<string, { transform: string; opacity: string; clipPath: string; visibility: string }>;
	rows: Map<string, { el: HTMLElement; box: Box; list: HTMLElement; html: HTMLElement }>;
	card?: { box: Box; copy: HTMLElement; title: Box };
	names: Map<string, { text: string; box: Box; copy: HTMLElement }>;
	foot?: Box;
	seam?: number;
	first?: number;
};
const nameOf = { header: ".hm-pane:not([data-off]) [data-testid=workspace-title]", bar: ".ah-mobile-title", row: "[data-testid=agent-item-work] .ah-nav-label, [data-testid=agent-item-work] .ah-nav-link" };
function look(): Seen {
	const parts: Seen["parts"] = new Map();
	for (const el of all("[data-part]")) {
		const { transform, opacity, clipPath, visibility } = getComputedStyle(el);
		parts.set(el.dataset.part!, { transform, opacity, clipPath, visibility });
	}
	const rows: Seen["rows"] = new Map();
	for (const el of all(".ah-rail li[data-testid^=agent-item-], .ah-rail .ah-rail-section-head")) {
		const b = box(el),
			key = el.dataset.testid ?? `${el.closest<HTMLElement>("section[data-testid]")?.dataset.testid}:head`;
		if (b) rows.set(key, { el, box: b, list: el.parentElement!, html: el.cloneNode(true) as HTMLElement });
	}
	const names: Seen["names"] = new Map();
	for (const [key, s] of Object.entries(nameOf)) {
		const el = q(s),
			b = box(el);
		if (el && b) names.set(key, { text: el.textContent ?? "", box: b, copy: dressed(el) });
	}
	const card = q("[data-testid=handoff-card]"),
		title = box(card?.querySelector(".ah-handoff-title"));
	return {
		parts,
		rows,
		names,
		card: card && title ? { box: box(card)!, copy: card.cloneNode(true) as HTMLElement, title } : undefined,
		foot: box(q(".hm-foot")),
		seam: box(q(".hm-seam"))?.y,
		first: box(q(".hm-past .ah-feed > :first-child"))?.y,
	};
}
/** The list makes room, a new row lands in it, an old one slides away. */
function moveRows(was: Seen, now: Seen) {
	const left = [...was.rows.keys()].some((key) => !key.endsWith(":head") && !now.rows.has(key));
	for (const [key, n] of now.rows) {
		const o = was.rows.get(key);
		if (!o) {
			if (key.endsWith(":head")) continue;
			play(n.el, [{ opacity: 0, transform: "translateY(-16px)" }, { opacity: 1, transform: "none" }], rail.arrive);
			continue;
		}
		const dy = o.box.y - n.box.y;
		if (Math.abs(dy) < 0.6) continue;
		const moved = o.list !== n.list;
		play(n.el, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], [left ? rail.pause : 0, moved ? rail.travel : rail.room]);
		if (moved) n.el.animate([{ zIndex: 2, position: "relative" }, { zIndex: 2, position: "relative" }], rail.travel);
	}
	for (const [key, o] of was.rows) {
		if (now.rows.has(key) || key.endsWith(":head") || !o.list.isConnected) continue;
		o.list.style.position = "relative";
		const g = ghost(o.html, o.box, o.list);
		play(g, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-40%)" }], [0, rail.leave, "ease-out"], drop(g));
	}
}
/** The same place says another name: the old one leaves upwards, the new one
 * comes after it from below, or the other way round when one goes back. */
function roll(was: Seen, time: Span, up: boolean, only?: string) {
	for (const [key, s] of Object.entries(nameOf)) {
		if (only && key !== only) continue;
		const el = q(s),
			o = was.names.get(key);
		if (!el || !o || !el.offsetWidth || o.text === el.textContent) continue;
		const host = el.parentElement!,
			b = box(el)!,
			hb = box(host)!;
		const mask = document.createElement("span");
		mask.className = "hm-mask";
		mask.setAttribute("aria-hidden", "true");
		Object.assign(mask.style, { left: `${b.x - hb.x}px`, top: `${b.y - hb.y}px`, width: `${Math.max(b.w, o.box.w)}px`, height: `${b.h}px` });
		if (getComputedStyle(host).position === "static") host.style.position = "relative";
		const from = clean(o.copy),
			to = clean(dressed(el));
		mask.append(from, to);
		host.append(mask);
		ghosts.add(mask);
		const d = up ? 1 : -1;
		play(el, [{ opacity: 0 }, { opacity: 0 }], time);
		play(from, [{ transform: "none" }, { transform: `translateY(${-110 * d}%)` }], time);
		play(to, [{ transform: `translateY(${110 * d}%)` }, { transform: "none" }], time, drop(mask));
	}
}
const letters = (el: HTMLElement | null, [at, per]: Span) => {
	const n = Math.max(1, el?.textContent?.length ?? 1);
	play(el, [{ clipPath: "inset(-4px 100% -4px 0)" }, { clipPath: "inset(-4px 0 -4px 0)" }], [at, n * per, `steps(${n})`]);
	return at + n * per;
};
const rect = (b: Box, in_: Box, round: number) =>
	`inset(${b.y - in_.y}px ${in_.x + in_.w - b.x - b.w}px ${in_.y + in_.h - b.y - b.h}px ${b.x - in_.x}px round ${round}px ${round}px ${round}px ${round}px)`;

function act(name: Act, was: Seen, now: Seen) {
	const way = motion.way;
	if (!way) return;
	const t = pace[way][name];
	for (const el of all("[data-part]")) {
		const key = el.dataset.part!,
			o = was.parts.get(key),
			n = now.parts.get(key)!;
		if (!o || !t[key]) continue;
		const from: Keyframe = { ...o },
			to: Keyframe = { ...n };
		// The new page comes out of the card and goes back into the place it had.
		if (way === 1 && key === "next") {
			const desk = box(el)!;
			if (name === "press" && was.card) from.clipPath = rect(was.card.box, desk, 12);
			if (name === "forward" && was.foot) from.clipPath = rect({ ...was.foot, y: desk.y + desk.h - 8, h: 8 }, desk, 12);
			if (name === "fail" && now.card) to.clipPath = rect({ ...now.card.box, y: Math.min(now.card.box.y, desk.y + desk.h - 30), h: 30 }, desk, 12);
			if (name === "back") to.clipPath = rect({ x: desk.x + 16, w: desk.w - 32, y: desk.y + desk.h - 6, h: 6 }, desk, 12);
		}
		if (o.transform === to.transform && o.opacity === to.opacity && from.clipPath === to.clipPath && o.visibility === n.visibility) continue;
		for (const f of [from, to]) for (const p of ["clipPath", "transform"] as const) if (from[p] === to[p]) delete f[p];
		play(el, [from, to], t[key]);
	}
	if (t.card && was.card && (name === "press" ? way !== 3 : name === "open" && way === 3)) {
		const g = ghost(was.card.copy, was.card.box);
		if (way === 1) g.classList.add("hm-bare");
		play(g, [{ opacity: 1 }, { opacity: 0 }], [t.card[0], t.card[1], "ease-out"], drop(g));
	}
	if (t.card && name === "fail") play(q("[data-testid=handoff-card]"), [{ opacity: 0 }, { opacity: 1 }], [120, 200, "ease-out"]);
	if (way === 1 && name === "press" && was.card) {
		const el = q(".hm-next [data-testid=workspace-title]"),
			to = box(el);
		if (el && to) {
			const k = Number.parseFloat(getComputedStyle(q(".hm-layer")!).fontSize) / Number.parseFloat(getComputedStyle(el).fontSize);
			const g = ghost(dressed(el), to);
			play(g, [{ transform: `translate(${was.card.title.x - to.x}px,${was.card.title.y - to.y}px) scale(${k})` }, { transform: "none" }], t.title, drop(g));
			play(el, [{ opacity: 0 }, { opacity: 0 }], t.title);
		}
		play(q(".hm-next .ah-conversation-stream"), [{ opacity: 0 }, { opacity: 1 }], [t.words[0], t.words[1], "ease-out"]);
		play(q(".hm-next .ah-agent-topline"), [{ opacity: 0 }, { opacity: 1 }], [t.head[0], t.head[1], "ease-out"]);
	}
	// The sheet has an edge only against something darker or lighter than itself.
	if (way === 1 && (name === "back" || name === "forward")) {
		const dim: Keyframe = { opacity: document.documentElement.dataset.theme === "dark" ? 0.13 : 0.32, visibility: "visible" },
			bare: Keyframe = { opacity: 0, visibility: "visible" };
		play(q(".hm-shade"), name === "back" ? [dim, bare] : [bare, { ...dim, offset: 0.4 }, dim], t.shade);
	}
	if (way === 3 && t.name) roll(was, t.name, name !== "back");
	else if (motion.sameRow && name === "open") roll(was, pace[3].open.name, true, "row");
	if (way !== 3 && way !== 4 && (name === "open" || name === "back" || name === "forward")) roll(was, pace[3].open.name, name !== "back", "bar");
	if (way === 4) {
		if (name === "press") {
			play(q(".hm-seam"), [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], t.rule, undefined, "::before");
			const end = letters(q(".hm-seam h2"), t.write);
			play(q(".hm-seam-state"), [{ opacity: 0 }, { opacity: 1 }], [end, 200, "ease-out"]);
		}
		const feed = q(".hm-past .ah-feed");
		const dy = name === "fail" || was.seam === undefined || now.seam === undefined ? (was.first ?? 0) - (now.first ?? 0) : was.seam - now.seam;
		if (t.paper && Math.abs(dy) > 0.6) play(feed, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], t.paper);
		if (name === "open") {
			for (const key of ["header", "bar"] as const) {
				const el = q(nameOf[key]),
					o = was.names.get(key);
				if (!el || !o || !el.offsetWidth) continue;
				const g = ghost(o.copy, o.box);
				const n = o.text.length;
				play(g, [{ clipPath: "inset(-4px 0 -4px 0)" }, { clipPath: "inset(-4px 100% -4px 0)" }], [t.erase[0], t.erase[1], `steps(${n})`], drop(g));
				letters(el, t.rewrite);
			}
			play(q(".hm-fresh"), [{ opacity: 0 }, { opacity: 1 }], [t.words[0], t.words[1], "ease-out"]);
		}
	}
}
/** Runs one commit and then its movement. */
export function change(commit: () => void, name?: Act) {
	if (motion.still || !root?.isConnected || !motion.way) {
		settle();
		commit();
		return;
	}
	const was = look();
	// A page on its way is taken from where it is seen; the list and the names
	// go on by themselves unless this change is theirs too.
	commit();
	const moving = [...ours];
	if (name) settle();
	else for (const a of moving) if ((a.effect as KeyframeEffect).target?.closest?.(".ah-rail")) a.cancel();
	const now = look();
	moveRows(was, now);
	if (name) act(name, was, now);
	tend();
}
export const watch = (el: HTMLElement | null) => {
	root = el;
};
export { both };
