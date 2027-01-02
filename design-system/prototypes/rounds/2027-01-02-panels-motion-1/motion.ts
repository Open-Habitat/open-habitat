// The movements. story.move() measures, lets React put everything in its final
// place, and then asks this file to show how it came about. A press, a key or
// a word being read never waits for a picture. Each surface has one number, how
// open it is, so a movement that is cut short goes on from what is visible.
// Only transform, opacity and clip-path are animated, with Web Animations.
// What is heavy (a page, the editor, a terminal) gets its size once and is then
// only carried or uncovered.
import { speed } from "./clock";
import { answer as times, type Kind, type Mix, out, pace, recommended, type Way } from "./pace";
import type { Item, Scene } from "./story";

type Box = { x: number; y: number; w: number; h: number };
type Part = { el: Element; pose: (p: number) => Keyframe; n?: number; pseudo?: string };
type Mover = { parts: Part[]; runs: Animation[]; from: number; to: number; end: () => void };
type Line = { at: () => number | undefined; y: number };
type Ghost = { el: HTMLElement; box: Box };
export type Seen = {
	line?: Line;
	end: boolean;
	from?: Box;
	talk?: { frame: Box; stream: Box; col: Box; stack: Box; field: Box; header: Box };
	pics: Partial<Record<"stream" | "stack" | "header" | "sheet" | "pane", HTMLElement>>;
	sheet?: Box;
	menu?: HTMLElement;
	dialog?: HTMLElement;
	toast?: HTMLElement;
	notice?: Ghost;
	cards: Map<HTMLElement, { box: Box; words: Map<string, Box> }>;
	scroll: number;
};
export const motion = {
	mix: recommended as Mix,
	/** No movement at all: reduced motion. */
	still: false,
	/** The clock is stepped by hand (checks and the video). */
	manual: false,
	/** Set by round.tsx: what the widths make of the page. */
	layout: { cover: false, dockCover: false, phone: false, total: 0 },
	passes: 0,
	before,
	after,
	drawer: {
		isOpen: () => !!q(".ah-mobile-open"),
		open: () => q("[data-testid=navigation-open]")?.click(),
		close: () => q("[data-testid=close-navigation]")?.click(),
	},
	/** Called when a finger has carried a surface far enough. */
	onSwipe: (_what: "slot" | "dock" | "drawer") => {},
};
let product: HTMLElement | null = null;
const q = (s: string) => product?.querySelector<HTMLElement>(s) ?? null;
const all = (s: string) => [...(product?.querySelectorAll<HTMLElement>(s) ?? [])];
const way = (k: Kind): Way => (motion.still ? 0 : motion.mix[k]);
const px = (n: number) => `${Math.round(n * 100) / 100}px`;
const scale = () => product!.getBoundingClientRect().width / product!.offsetWidth || 1;
/** Where something is seen now, in the product's own pixels. */
function seen(el: Element | Range): Box {
	const o = product!.getBoundingClientRect(), r = el.getBoundingClientRect(), k = scale();
	return { x: (r.x - o.x) / k, y: (r.y - o.y) / k, w: r.width / k, h: r.height / k };
}
const bottom = (b: Box) => b.y + b.h;
const right = (b: Box) => b.x + b.w;

// ---- playing ---------------------------------------------------------------
const movers = new Map<string, Mover>();
function now(key: string): number | undefined {
	const m = movers.get(key);
	if (!m?.runs.length) return undefined;
	const t = Number(m.runs[0].effect?.getComputedTiming().progress ?? 1);
	return m.from + (m.to - m.from) * t;
}
function drop(key: string) {
	const m = movers.get(key);
	if (!m) return;
	movers.delete(key);
	for (const a of m.runs) a.cancel();
	m.end();
}
function run(key: string, parts: Part[], to: 0 | 1, ms: number, ease: string, o: { from?: number; delay?: number; end?: () => void } = {}) {
	const from = o.from ?? now(key) ?? 1 - to;
	drop(key);
	const end = o.end ?? (() => {});
	if (!parts.length || ms <= 0 || from === to) return end();
	// A movement turned back half-way has half the way to go.
	const length = ms * Math.max(0.35, Math.abs(to - from));
	const m: Mover = { parts, from, to, runs: [], end };
	for (const { el, pose, n = 1, pseudo } of parts) {
		const frames = Array.from({ length: n + 1 }, (_, i) => pose(from + ((to - from) * i) / n));
		const a = el.animate(frames, { id: `mm-${key}`, delay: o.delay ?? 0, duration: length, easing: ease, fill: "both", pseudoElement: pseudo });
		a.playbackRate = speed();
		if (motion.manual) {
			a.pause();
			a.currentTime = 0;
		}
		m.runs.push(a);
	}
	movers.set(key, m);
	m.runs[0].onfinish = () => movers.get(key) === m && drop(key);
}
export function advance(ms: number) {
	for (const [key, m] of [...movers]) {
		const t = Number(m.runs[0].currentTime) + ms * speed();
		if (t >= Number(m.runs[0].effect!.getComputedTiming().endTime)) drop(key);
		else for (const a of m.runs) a.currentTime = t;
	}
	// The product's own transitions go by the same clock.
	for (const a of document.getAnimations())
		if (a instanceof CSSTransition) {
			if (a.playState === "running") {
				a.pause();
				a.currentTime = 0;
			}
			const t = Number(a.currentTime) + ms * speed();
			if (t >= Number(a.effect!.getComputedTiming().endTime)) a.finish();
			else a.currentTime = t;
		}
}
export const busy = () => movers.size;
export function respeed() {
	if (!motion.manual) for (const m of movers.values()) for (const a of m.runs) a.updatePlaybackRate(speed());
}
export function settle() {
	for (const key of [...movers.keys()]) drop(key);
	for (const s of [".pm-low", ".pm-high", ".pm-top"]) q(s)?.replaceChildren();
}

// ---- pictures of what is leaving -------------------------------------------
/** The element as it stands, for under or over the page that has changed. */
function copyOf(el: HTMLElement | null): HTMLElement | undefined {
	if (!el) return undefined;
	const moving = new Set([...movers.values()].flatMap((m) => m.parts.filter((x) => !x.pseudo).map((x) => x.el)));
	const copy = el.cloneNode(true) as HTMLElement;
	const a = el.querySelectorAll<HTMLElement>("*"), b = copy.querySelectorAll<HTMLElement>("*");
	const marks: [HTMLElement, number][] = el.scrollTop ? [[copy, el.scrollTop]] : [];
	a.forEach((e, i) => {
		if (e.scrollTop) marks.push([b[i], e.scrollTop]);
		if (moving.has(e)) {
			const c = getComputedStyle(e);
			Object.assign(b[i].style, { transform: c.transform, opacity: c.opacity, clipPath: c.clipPath });
		}
		if (e instanceof HTMLTextAreaElement) (b[i] as HTMLTextAreaElement).value = e.value;
	});
	for (const n of [copy, ...b]) for (const x of ["id", "data-testid", "href", "name", "data-pm-card", "data-item"]) n.removeAttribute(x);
	scrolls.set(copy, marks);
	copy.classList.add("pm-copy");
	return copy;
}
const scrolls = new WeakMap<HTMLElement, [HTMLElement, number][]>();
/** Puts a picture into a layer, inside the same kind of parents. */
function put(layer: string, copy: HTMLElement, box: Box, area: Box = box) {
	const o = seen(q(layer)!);
	const clip = document.createElement("div"), pos = document.createElement("div");
	clip.className = "pm-clip";
	pos.className = "pm-pos ah-conversation-frame ah-reading-view";
	Object.assign(clip.style, { left: px(area.x - o.x), top: px(area.y - o.y), width: px(area.w), height: px(area.h) });
	Object.assign(pos.style, { left: px(box.x - area.x), top: px(box.y - area.y), width: px(box.w), height: px(box.h) });
	pos.append(copy);
	clip.append(pos);
	q(layer)!.append(clip);
	for (const [el, top] of scrolls.get(copy) ?? []) el.scrollTop = top;
	return { clip, pos };
}
/** A removed element itself is its best picture. */
function keep(el: HTMLElement, box?: Box) {
	el.inert = true;
	el.setAttribute("aria-hidden", "true");
	for (const n of [el, ...el.querySelectorAll("[id],[data-testid]")]) {
		n.removeAttribute("id");
		n.removeAttribute("data-testid");
	}
	if (box) Object.assign(el.style, { position: "absolute", left: px(box.x), top: px(box.y), width: px(box.w), height: px(box.h), margin: "0", boxSizing: "border-box" });
	q(".pm-top")!.append(el);
}

// ---- the line being read ------------------------------------------------------
const pane = () => q(".ah-view-conversation .ah-conversation-stream");
const atEnd = (p: HTMLElement) => p.scrollHeight - p.scrollTop - p.clientHeight < 6;
function letter(node: Node, i: number) {
	const r = document.createRange();
	r.setStart(node, i);
	r.setEnd(node, i + 1);
	return r;
}
/** The pressed card, or the line a third of the way down. */
function reading(from?: Element | null, covered = 0): Line | undefined {
	const p = pane();
	if (!p) return undefined;
	const card = from && p.contains(from) ? (from.closest<HTMLElement>(".ah-offer") ?? from) : undefined;
	if (card) return { at: () => (card.isConnected ? seen(card).y : undefined), y: seen(card).y };
	const s = seen(p), goal = s.y + Math.max(s.h / 3, covered + 8);
	for (const el of p.querySelectorAll<HTMLElement>(".pm-said, .ah-feed p, .ah-offer")) {
		if (bottom(seen(el)) <= goal) continue;
		const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
			const size = n.data.trimEnd().length;
			if (!size || seen(letter(n, size - 1)).y < goal - 2) continue;
			let a = 0, b = size - 1;
			while (a < b) {
				const mid = (a + b) >> 1;
				if (seen(letter(n, mid)).y < goal - 2) a = mid + 1;
				else b = mid;
			}
			const text = n, at = a;
			return { at: () => (text.isConnected ? seen(letter(text, at)).y : undefined), y: seen(letter(text, at)).y };
		}
		return { at: () => (el.isConnected ? seen(el).y : undefined), y: seen(el).y };
	}
	return undefined;
}
let wanted = 0;
let held: { line?: Line; end: boolean } | undefined;
function pin(h = held) {
	const p = pane();
	if (!p || !h) return;
	if (h.line) {
		const y = h.line.at();
		if (y !== undefined && Math.abs(y - h.line.y) > 0.5) p.scrollTop += y - h.line.y;
	} else if (h.end) p.scrollTop = p.scrollHeight;
	wanted = p.scrollTop;
}

// ---- measuring ------------------------------------------------------------------
const field = () => q(".ah-view-conversation .ah-composer-stack .ah-cbox");
function measure(): Seen["talk"] {
	const frame = q(".ah-view-conversation .ah-conversation-frame"), p = pane(), stack = q(".ah-view-conversation .ah-composer-stack");
	if (!frame || !p?.clientHeight || !stack?.clientHeight) return undefined;
	return { frame: seen(frame), stream: seen(p), col: seen(p.querySelector(".ah-timeline")!), stack: seen(stack), field: seen(field()!), header: seen(frame.querySelector(".ah-agent-header")!) };
}
const noticeEl = () => q(".ah-view-conversation .ah-composer-stack > .ah-questions-notice");
function before(o: { from?: Element | null; covered?: number; talk?: boolean } = {}): Seen {
	const p = pane();
	const end = !!p && atEnd(p);
	const card = o.from && p?.contains(o.from);
	const s: Seen = { end, scroll: p?.scrollTop ?? 0, pics: {}, cards: new Map() };
	if (o.talk) {
		s.line = end && !card ? undefined : reading(o.from, o.covered);
		if (o.from?.isConnected && o.from.getClientRects().length) s.from = seen(o.from.closest(".ah-offer") ?? o.from);
		if (!motion.still) {
			s.talk = measure();
			if (s.talk) {
				s.pics = { stream: copyOf(p), stack: copyOf(q(".ah-view-conversation .ah-composer-stack")), header: copyOf(q(".ah-view-conversation .ah-agent-header")) };
				const sheet = q(".pm-sheet[data-open]");
				if (sheet) {
					s.sheet = seen(sheet);
					s.pics.sheet = copyOf(sheet);
				}
			}
		}
		const n = noticeEl();
		if (n) s.notice = { el: n, box: seen(n) };
		for (const li of all(".pm-questions .ah-question-item"))
			s.cards.set(li, { box: seen(li), words: new Map([...li.querySelectorAll("[data-testid=open-question-choice] strong")].map((e) => [e.textContent ?? "", seen(e)])) });
	}
	// React Aria waits for an element's animations before it lets go of it.
	for (const [key, sel] of [["menu", ".pm-menu"], ["dialog", ".pm-dialog"], ["toast", ".pm-toast"]] as const) {
		const el = all(sel).find((e) => !e.closest(".pm-top"));
		if (!el) continue;
		s[key] = el;
		const at = now(key);
		if (at !== undefined) {
			drop(key);
			cut.set(key, at);
		}
	}
	return s;
}
const cut = new Map<string, number>();
const from = (key: string) => {
	const at = cut.get(key);
	cut.delete(key);
	return at;
};

// ---- the movements themselves ----------------------------------------------------
const slide = (el: Element, x: number, y: number): Part => ({ el, pose: (p) => ({ transform: `translate(${px(x * (1 - p))}, ${px(y * (1 - p))})` }) });
const inset = (el: Element, t: number, r: number, b: number, l: number, round = 0): Part => ({
	el,
	pose: (p) => ({ clipPath: `inset(${[t, r, b, l].map((n) => px(n * (1 - p))).join(" ")} round ${px(round * (1 - p))})` }),
});
/** Laid down: a short fall onto what is there; the shade goes at the touch. */
const lay = (el: Element, by = 14, shade = true): Part[] => [
	{ el, n: 4, pose: (p) => ({ transform: `translateY(${px(-by * (1 - p))})`, opacity: Math.min(1, p * 2.2) }) },
	...(shade ? [{ el, pseudo: "::after", pose: (p: number) => ({ opacity: 1 - p }) }] : []),
];
/** From the edge of what opened it: a slit at its height that widens. */
function grow(el: HTMLElement, src: Box | undefined, side: boolean): Part {
	const b = seen(el), w = el.offsetWidth, h = el.offsetHeight;
	const s = src ?? { x: b.x, y: b.y + h / 3, w: 0, h: 60 };
	const t = Math.min(h - 24, Math.max(0, s.y - b.y)), low = Math.min(h - 24 - t, Math.max(0, h - (s.y + s.h - b.y)));
	const l = Math.min(w - 4, Math.max(0, s.x - b.x)), r = Math.max(0, w - (s.x + s.w - b.x));
	return side && s.x + s.w <= b.x + 8 ? inset(el, t, w, low, 0, 10) : inset(el, t, r, low, l, 10);
}
const openerBox = (el?: Element | null) => (el?.isConnected && el.getClientRects().length ? seen(el.closest(".ah-offer") ?? el) : undefined);
const mark = (el: HTMLElement | null, name: string, on = true) => {
	if (el) el.toggleAttribute(`data-${name}`, on);
};

let carried: { what: string; parts: Part[]; p: number } | undefined;
const taken = (what: string) => {
	const c = carried?.what === what ? carried : undefined;
	if (c) carried = undefined;
	return c;
};

/** The right side as a whole: opens beside the conversation, or over it. */
function side(open: boolean, k: Kind, item: Item, s: Seen, opener?: Element | null) {
	const el = q(".ah-view-slot")!, split = q(".ah-view-split")!;
	const cover = motion.layout.cover, w = way(k), t = pace[k][w];
	const c = taken("slot");
	if (!w && !c) return drop("slot");
	const W = el.offsetWidth, H = el.offsetHeight;
	const src = (open ? s.from : undefined) ?? openerBox(opener);
	let parts: Part[] = [];
	if (c) parts = c.parts;
	else if (cover) parts = coverParts(item, w, src);
	else if (w === 1) parts = [slide(el, W, 0)];
	else if (w === 2) parts = [grow(el, src, true)];
	else if (w === 3) {
		const edge = document.createElement("div"), b = seen(el), o = seen(q(".pm-high")!);
		edge.className = "pm-edge";
		Object.assign(edge.style, { left: px(right(b) - o.x), top: px(b.y - o.y), height: px(H) });
		drop("slot-edge");
		q(".pm-high")!.append(edge);
		run("slot-edge", [{ el: edge, pose: (p) => ({ transform: `translateX(${px(-W * p)})` }) }], open ? 1 : 0, open ? t.in : t.out, open ? t.ease : t.back, { from: now("slot"), end: () => edge.remove() });
		parts = [inset(el, 0, 0, 0, W)];
	} else parts = lay(el);
	const at = c?.p ?? now("slot");
	run("slot", parts, open ? 1 : 0, open ? t.in || 260 : t.out || 200, open ? t.ease : c ? out : t.back, {
		from: at,
		end: () => {
			mark(el, "moving", false);
			mark(split, "moving", false);
		},
	});
	if (movers.has("slot")) {
		mark(el, "moving");
		mark(split, "moving");
		split.dataset.over = cover && w === 3 ? "talk" : "slot";
	}
}
function coverParts(item: Item, w: Way, src?: Box, finger = false): Part[] {
	const el = q(".ah-view-slot")!, W = el.offsetWidth, H = el.offsetHeight, up = item === "questions";
	if (w === 2) return [grow(el, src ?? { x: 16, y: H * 0.6, w: W - 32, h: 60 }, false)];
	if (w === 3) return [q(".ah-view-conversation")!, q(".ah-mobile-toolbar")].filter((e) => e !== null).map((e) => ({ el: e, pose: (p: number) => ({ transform: up ? `translateY(${px(-H * p)})` : `translateX(${px(-W * p)})` }) }));
	if (w === 4) return finger ? [slide(el, 0, H)] : lay(el, 18);
	return [up ? slide(el, 0, H) : slide(el, W, 0)];
}
/** One thing for another inside the open right side. */
function inside(was: Scene, is: Scene, s: Seen, k: Kind, opener?: Element | null) {
	const w = way(k), a = was.slot.at(-1)!, b = is.slot.at(-1)!;
	const el = (i: Item) => q(`[data-item="${i}"]`)!;
	for (const key of [...movers.keys()]) if (key.startsWith("in-") && key !== `in-${a}` && key !== `in-${b}`) drop(key);
	if (!w) return;
	const t = pace[k][w];
	// The pile, or the lower half, gives back what is under it.
	const backwards = was.slot.includes(b) && !is.slot.includes(a);
	const top = backwards ? a : b, other = backwards ? b : a;
	const e = el(top), W = e.offsetWidth, H = e.offsetHeight;
	const src = (backwards ? undefined : s.from) ?? openerBox(opener);
	let parts: Part[];
	if (w === 1) parts = [motion.layout.cover && top === "questions" ? slide(e, 0, H) : slide(e, W, 0)];
	else if (w === 2) parts = [grow(e, src, !motion.layout.cover)];
	else if (w === 3) parts = top === "questions" && !motion.layout.cover ? [inset(e, H, 0, 0, 0)] : [inset(e, 0, 0, 0, W)];
	else parts = lay(e);
	mark(e, "held");
	mark(el(other), "held");
	e.style.zIndex = "9";
	run(`in-${top}`, parts, backwards ? 0 : 1, backwards ? t.out : t.in, backwards ? t.back : t.ease, {
		end: () => {
			mark(e, "held", false);
			mark(el(other), "held", false);
			e.style.zIndex = "";
			halve();
		},
	});
}
/** The view over the questions gets its new height once, when they are in. */
function halve() {
	for (const e of all(".pm-res")) mark(e, "half", e.hasAttribute("data-above") && !movers.has("in-questions"));
}
function dock(open: boolean, s: Seen, opener?: Element | null) {
	const el = q(".pm-dock"), frame = q(".ah-view-conversation .ah-conversation-frame")!;
	if (!el) return;
	const cover = motion.layout.dockCover, k: Kind = cover ? "F" : "T", w = way(k), t = pace[k][w];
	const c = taken("dock");
	if (!w && !c) return drop("dock");
	const H = el.offsetHeight;
	let parts: Part[];
	if (c) parts = c.parts;
	else if (cover) parts = dockCoverParts(w, (open ? s.from : undefined) ?? openerBox(opener));
	else if (w === 1) parts = [slide(el, 0, H)];
	else if (w === 2) parts = [grow(el, (open ? s.from : undefined) ?? openerBox(opener), false)];
	else if (w === 3) parts = [inset(el, H, 0, 0, 0)];
	else parts = lay(el);
	run("dock", parts, open ? 1 : 0, open ? t.in || 260 : t.out || 200, open ? t.ease : c ? out : t.back, {
		from: c?.p,
		end: () => {
			mark(el, "moving", false);
			mark(frame, "moving", false);
		},
	});
	if (movers.has("dock")) {
		mark(el, "moving");
		mark(frame, "moving");
		frame.dataset.over = cover && w === 3 ? "talk" : "dock";
	}
}
function dockCoverParts(w: Way, src?: Box, finger = false): Part[] {
	const el = q(".pm-dock")!, H = el.offsetHeight;
	if (w === 2) return [grow(el, src, false)];
	if (w === 3) return [pane()!, q(".ah-view-conversation .ah-composer-stack")!].map((e) => ({ el: e, pose: (p: number) => ({ transform: `translateY(${px(-H * p)})` }) }));
	if (w === 4) return finger ? [slide(el, 0, H)] : lay(el, 18);
	return [slide(el, 0, H)];
}
function sheet(open: boolean) {
	const el = q(".pm-sheet"), w = way("K"), t = pace.K[w];
	if (!el) return;
	if (!w) return drop("sheet");
	const H = el.offsetHeight;
	run("sheet", [w === 1 ? slide(el, 0, H) : inset(el, H, 0, 0, 0)], open ? 1 : 0, open ? t.in : t.out, open ? t.ease : t.back, { end: () => mark(el, "moving", false) });
	if (movers.has("sheet")) mark(el, "moving");
}

/** The conversation makes room. The left edge of its text and the line being
 * read travel; the old line breaks are seen until the new ones take over, so
 * nothing wraps on the way. */
function talk(s: Seen, k: Kind, opens: boolean) {
	const b = s.talk, a = measure(), w = way(k);
	const shade = now("swap");
	const older = all(".pm-low > [data-swap]");
	drop("talk");
	if (!b || !a || !w) return drop("swap");
	const t = pace[k][w], ms = opens ? t.in : t.out, ease = opens ? t.ease : t.back;
	const line = s.line?.at();
	const dx = b.col.x - a.col.x, dy = s.line && line !== undefined ? s.line.y - line : bottom(b.col) - bottom(a.col);
	const fx = b.field.x - a.field.x, fy = bottom(b.field) - bottom(a.field);
	const wraps = Math.abs(b.col.w - a.col.w) > 1, wide = Math.abs(b.frame.w - a.frame.w) > 1;
	const moved = [dx, dy, fx, fy, b.stream.y - a.stream.y, b.stream.h - a.stream.h].some((n) => Math.abs(n) > 0.5);
	if (!moved && !wraps && !wide) return;
	drop("swap");
	const made: HTMLElement[] = [], fading: HTMLElement[] = [];
	const go: Part[] = [];
	const carry = (el: Element | null, x: number, y: number) => el && (x || y) && go.push(slide(el, x, y));
	const follow = (el: Element, x: number, y: number) => go.push({ el, pose: (p) => ({ transform: `translate(${px(-x * p)}, ${px(-y * p)})` }) });
	carry(pane()!.querySelector(".ah-timeline"), dx, dy);
	carry(q(".ah-view-conversation .ah-composer-stack"), fx, fy);
	// The old view of the text, cut at the field that moves over it.
	const top = Math.min(a.stream.y, b.stream.y), low = Math.max(bottom(a.stream), bottom(b.stream));
	const area = { x: Math.min(a.stream.x, b.stream.x), y: top, w: Math.max(a.stream.w, b.stream.w), h: low - top };
	if (s.pics.stream) {
		const { clip, pos } = put(".pm-low", s.pics.stream, b.stream, area);
		made.push(clip);
		follow(pos, dx, dy);
		go.push({ el: clip, pose: (p) => ({ clipPath: `inset(${px(b.stream.y + (a.stream.y - b.stream.y) * p - top)} 0px ${px(Math.max(0, low - (a.stack.y + fy * (1 - p))))} 0px)` }) });
		if (wraps) fading.push(clip);
	}
	if (wide) {
		if (s.pics.stack) {
			const { clip, pos } = put(".pm-low", s.pics.stack, b.stack);
			made.push(clip);
			fading.push(clip);
			follow(pos, fx, fy);
		}
		if (s.pics.header) {
			const { clip } = put(".pm-low", s.pics.header, b.header);
			made.push(clip);
			fading.push(clip);
		}
		if (s.pics.sheet && s.sheet && q(".pm-sheet[data-open]")) {
			const { clip, pos } = put(".pm-low", s.pics.sheet, s.sheet);
			made.push(clip);
			fading.push(clip);
			follow(pos, fx, 0);
		}
		// In the divided room the conversation's far side stays until the edge
		// has passed it.
		if (w === 3) {
			const o = opens ? b : a, slot = seen(q(".ah-view-slot")!);
			const far = copyOf(opens ? null : pane()) ?? s.pics.stream?.cloneNode(true);
			if (far instanceof HTMLElement) {
				if (opens && s.pics.stream) scrolls.set(far, [[far, s.scroll]]);
				const room = { x: slot.x, y: o.stream.y, w: slot.w, h: o.stream.h };
				const { clip, pos } = put(".pm-low", far, o.stream, room);
				made.push(clip);
				if (opens) follow(pos, dx, dy);
				else go.push(slide(pos, dx, dy));
			}
		}
	}
	const clean = () => {
		for (const e of made) if (!e.hasAttribute("data-swap")) e.remove();
	};
	for (const e of fading) e.setAttribute("data-swap", "");
	run("talk", go, 1, ms, ease, { from: 0, end: clean });
	if (fading.length) {
		// Turned back half-way, the picture that was coming in is the one
		// that now leaves, as strong as it was.
		const strength = shade === undefined ? 1 : 1 - shade;
		run("swap", fading.map((el) => ({ el, pose: (p) => ({ opacity: p }) })), 0, t.swap[1], "linear", {
			from: Math.max(0.02, strength),
			delay: shade === undefined ? t.swap[0] : 0,
			end: () => fading.forEach((e) => e.remove()),
		});
	}
	for (const e of older) if (!fading.includes(e)) e.remove();
}

// ---- small surfaces ---------------------------------------------------------------
function small(key: "menu" | "dialog" | "toast", open: boolean, el: HTMLElement | undefined, old: HTMLElement | undefined) {
	const k: Kind = key === "menu" ? "V" : "I", w = way(k), t = pace[k][w];
	const at = now(key) ?? from(key);
	drop(key);
	const target = open ? el : old;
	if (!w || !target) return;
	if (!open) {
		if (target.isConnected && !target.closest(".pm-top")) return;
		keep(target);
	}
	const box = key === "dialog" ? target.querySelector<HTMLElement>(".ah-modal")! : target;
	const r = seen(box), parts: Part[] = [];
	const b = q("[data-testid=pm-menu]"), src = b && seen(b);
	const origin = src ? `${px(src.x + src.w / 2 - r.x)} ${px(src.y + src.h / 2 - r.y)}` : "100% 0";
	if (key === "dialog") parts.push({ el: target, pseudo: "::before", n: 4, pose: (p) => ({ opacity: w === 3 ? Math.min(1, p * 2) : p }) });
	const shown = (p: number) => Math.min(1, p * 2);
	if (w === 1) {
		if (key === "menu") {
			const up = target.dataset.placement === "top", h = r.h + 24;
			parts.push({ el: box, pose: (p) => ({ clipPath: up ? `inset(${px(h * (1 - p))} -24px -24px -24px)` : `inset(-24px -24px ${px(h * (1 - p) - 24)} -24px)` }) });
		} else if (key === "dialog") parts.push(slide(box, 0, -bottom(r) - 20));
		else parts.push(slide(box, product!.offsetWidth - r.x + 20, 0));
	} else if (w === 2)
		parts.push({ el: box, n: 4, pose: (p) => ({ transformOrigin: key === "toast" ? "100% 100%" : origin, transform: `scale(${key === "menu" ? 0.86 + 0.14 * p : 0.72 + 0.28 * p})`, opacity: shown(p) }) });
	else if (w === 3) parts.push({ el: box, n: 4, pose: (p) => ({ opacity: key === "dialog" ? Math.max(0, p * 2 - 1) : p }) });
	else parts.push({ el: box, n: 4, pose: (p) => ({ transform: `translateY(${px(-12 * (1 - p))}) scale(${1.03 - 0.03 * p})`, opacity: shown(p) }) });
	// The way is counted from where it stood when it was pressed again.
	run(key, parts, open ? 1 : 0, open ? t.in : t.out, open ? t.ease : t.back, { from: at, end: () => !open && target.remove() });
	if (!open && !movers.has(key)) target.remove();
}
function notice(open: boolean, s: Seen) {
	const w = way("K"), t = pace.K[w];
	drop("notice");
	const el = open ? noticeEl() : s.notice?.el;
	if (!w || !el) return;
	if (!open) {
		if (el.isConnected) return;
		keep(el, s.notice!.box);
	}
	const h = el.offsetHeight;
	const parts = w === 1 ? [slide(el, 0, h)] : w === 2 ? [inset(el, h, 0, 0, 0)] : w === 3 ? [{ el, pose: (p: number) => ({ opacity: p }) }] : lay(el, 12, false);
	run("notice", parts, open ? 1 : 0, open ? t.in : t.out, open ? t.ease : t.back, { delay: open && w === 3 ? 120 : 0, end: () => !open && el.remove() });
}
/** The chosen word settles under its question; an answered question leaves and
 * the rest close the gap. */
function cards(s: Seen) {
	const w = way("K");
	if (!w || !s.cards.size) return;
	let i = 0;
	for (const [li, was] of s.cards) {
		const key = `card-${i++}`;
		if (li.isConnected) {
			const dy = was.box.y - (drop(key), seen(li).y);
			if (Math.abs(dy) > 0.5 && was.box.h) run(key, [slide(li, 0, dy)], 1, times.close, out, { from: 0 });
			const word = li.querySelector(".ah-question-swap-pane[data-open] .ah-question-done strong"), old = word && was.words.get(word.textContent ?? "");
			if (word && old) {
				const at = seen(word);
				const rest = li.querySelectorAll(".ah-question-done > svg, .ah-question-done > span > span");
				run(`word-${i}`, [slide(word, old.x - at.x, old.y - at.y), ...[...rest].map((el) => ({ el, pose: (p: number) => ({ opacity: p }) }))], 1, times.settle, out, { from: 0 });
			}
		} else if (was.box.h) {
			const body = q(".pm-questions .ah-question-panel-body");
			if (!body) continue;
			const b = seen(body);
			keep(li, { ...was.box, x: was.box.x - b.x, y: was.box.y - b.y + body.scrollTop });
			body.append(li);
			if (!q(".pm-questions .ah-question-panel-body[data-open]")) {
				run(`gone-${li.textContent}`, [{ el: li, pose: () => ({ opacity: 1 }) }], 0, 400, "linear", { from: 1, end: () => li.remove() });
				continue;
			}
			const parts: Part[] = w === 2 ? [inset(li, 0, 0, was.box.h, 0, 10)] : w === 3 ? [{ el: li, pose: (p) => ({ opacity: p }) }] : [{ el: li, pose: (p) => ({ transform: `translateY(${px((w === 1 ? 28 : -14) * (1 - p))})`, opacity: p }) }];
			run(`gone-${li.textContent}`, parts, 0, times.leave, "ease-in", { from: 1, end: () => li.remove() });
		}
	}
}

function after(s: Seen, was: Scene, is: Scene, opener?: (id: string) => Element | null | undefined) {
	motion.passes++;
	const changed = was.slot !== is.slot || was.sheet !== is.sheet || was.dock !== is.dock || was.questions !== is.questions || was.expanded !== is.expanded;
	if (changed) {
		const k: Kind = was.dock !== is.dock ? "T" : was.sheet !== is.sheet || was.questions !== is.questions || (is.slot.length ? is : was).slot.at(-1) === "questions" ? "K" : "P";
		// Places are read without what moves on top of them.
		const shift = movers.get("talk");
		for (const a of shift?.runs ?? []) a.cancel();
		if (motion.mix[k] || was.questions !== is.questions) {
			held = { line: s.line, end: s.end };
			pin();
		}
		const a = was.slot.at(-1), b = is.slot.at(-1);
		const slotKind: Kind = motion.layout.cover ? "F" : (b ?? a) === "questions" || (was.slot.length > is.slot.length && a === "questions" && b) ? "K" : "P";
		if (!a !== !b) {
			for (const key of [...movers.keys()]) if (key.startsWith("in-")) drop(key);
			side(!!b, slotKind, (b ?? a)!, s, opener?.((b ?? a)!));
		} else if (a && b && was.slot !== is.slot && a !== b) inside(was, is, s, slotKind, opener?.(was.slot.length > is.slot.length ? a : b));
		if (was.dock !== is.dock) dock(is.dock, s, opener?.("dock"));
		if (was.sheet !== is.sheet) sheet(is.sheet);
		if (!was.questions.length !== !is.questions.length) notice(is.questions.length > 0, s);
		if (was.questions !== is.questions) cards(s);
		const over = (was.slot !== is.slot && motion.layout.cover) || (was.dock !== is.dock && motion.layout.dockCover);
		if (!over) talk(s, k, is.opened.length > was.opened.length || was.questions !== is.questions);
		halve();
	}
	if (was.menu !== is.menu) small("menu", is.menu, all(".pm-menu").find((e) => !e.closest(".pm-top")), s.menu);
	if (was.dialog !== is.dialog) small("dialog", is.dialog, all(".pm-dialog").find((e) => !e.closest(".pm-top")), s.dialog);
	if (was.toast !== is.toast) small("toast", !!is.toast, all(".pm-toast").find((e) => !e.closest(".pm-top")), s.toast);
	cut.clear();
}

// ---- the phone's menu --------------------------------------------------------------
function drawerParts(w: Way): Part[] {
	const el = q(".ah-rail-slot")!, W = el.offsetWidth, H = el.offsetHeight, scrim = { el: q(".pm-scrim")!, pose: (p: number) => ({ opacity: p }) };
	if (w === 2) {
		const b = q("[data-testid=navigation-open]"), s = b ? seen(b) : { x: 8, y: 8, w: 40, h: 40 }, o = seen(el);
		return [scrim, inset(el, s.y - o.y, W - (s.x + s.w - o.x), H - (s.y + s.h - o.y), s.x - o.x, 10)];
	}
	if (w === 3) return [{ el: q("#main")!, pose: (p) => ({ transform: `translateX(${px(W * p)})` }) }, { el: scrim.el, pose: (p) => ({ opacity: p, transform: `translateX(${px(W * p)})` }) }];
	if (w === 4) return [scrim, ...lay(el, 16)];
	return [scrim, slide(el, -W, 0)];
}
function drawer(open: boolean) {
	const el = q(".ah-rail-slot")!, w = way("F"), t = pace.F[w], c = taken("drawer");
	const scrim = q(".pm-scrim")!, main = q("#main")!;
	mark(scrim, "on", open);
	if (!w && !c) return drop("drawer");
	mark(el, "moving");
	const end = () => {
		mark(el, "moving", false);
		// In the divided room the page stands aside for as long as it is open.
		const aside = way("F") === 3 && motion.drawer.isOpen();
		main.style.transform = scrim.style.transform = aside ? `translateX(${px(el.offsetWidth)})` : "";
	};
	main.style.transform = scrim.style.transform = "";
	run("drawer", c?.parts ?? drawerParts(w), open ? 1 : 0, open ? t.in || 260 : t.out || 200, open ? t.ease : c ? out : t.back, { from: c?.p, end });
}

// ---- the finger ----------------------------------------------------------------------
type Touch = { what: "slot" | "dock" | "drawer"; axis: "x" | "y"; sign: 1 | -1; x: number; y: number; on: boolean; parts: Part[]; size: number; p: number; last: [number, number]; speed: number; opens: boolean };
let touch: Touch | undefined;
const style = (parts: Part[], p: number | undefined) => {
	for (const { el, pose, pseudo } of parts) if (!pseudo) for (const [k, v] of Object.entries(p === undefined ? { transform: "", opacity: "", clipPath: "" } : pose(p))) (el as HTMLElement).style.setProperty(k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), String(v));
};
export function finger(root: HTMLElement) {
	const down = (e: PointerEvent) => {
		if (!e.isPrimary || e.button || motion.still) return;
		const t = e.target as Element, o = product!.getBoundingClientRect(), x = (e.clientX - o.x) / scale();
		const begin = (what: Touch["what"], axis: Touch["axis"], sign: Touch["sign"], size: number, opens = false) => {
			touch = { what, axis, sign, x: e.clientX, y: e.clientY, on: false, parts: [], size, p: opens ? 0 : 1, last: [e.timeStamp, axis === "x" ? e.clientX : e.clientY], speed: 0, opens };
			// A mouse would fall into the page below the bar it holds.
			root.setAttribute("data-finger", "");
		};
		const w = way("F");
		if (motion.drawer.isOpen()) {
			if (t.closest(".ah-rail-slot, .ah-mobile-scrim")) begin("drawer", "x", -1, q(".ah-rail-slot")!.offsetWidth);
			return;
		}
		const slot = q(".ah-view-slot")!, dockOn = q("[data-pm-dock=cover] .pm-dock");
		const sideways = w === 1 || w === 3 || w === 0;
		if (motion.layout.cover && !slot.hidden && slot.contains(t)) {
			const up = slot.dataset.top === "questions" || !sideways;
			const grip = t.closest(up ? ".ah-editor-header, .pm-grip" : ".ah-editor-header, .pm-grip, .pm-hem");
			if (grip) begin("slot", up ? "y" : "x", 1, up ? slot.offsetHeight : slot.offsetWidth);
		} else if (dockOn?.contains(t) && t.closest(".ah-terminal-bar")) begin("dock", "y", 1, dockOn.offsetHeight);
		else if (motion.layout.phone && x < 24 && !dockOn) begin("drawer", "x", 1, 316, true);
	};
	const move = (e: PointerEvent) => {
		if (!touch) return;
		const dx = e.clientX - touch.x, dy = e.clientY - touch.y, along = touch.axis === "x" ? dx : dy, across = touch.axis === "x" ? dy : dx;
		if (!touch.on) {
			if (Math.abs(across) > 10 && Math.abs(across) > Math.abs(along)) return void (touch = undefined);
			if (along * touch.sign < 8) return;
			touch.on = true;
			// A mouse standing in for a finger would mark text on its way.
			root.style.userSelect = "none";
			getSelection()?.removeAllRanges();
			try {
				root.setPointerCapture(e.pointerId);
			} catch {
				// A scripted finger has no pointer to hold.
			}
			const w = way("F") || 1;
			if (touch.opens) {
				quiet = true;
				motion.drawer.open();
				drop("drawer");
				mark(q(".ah-rail-slot"), "moving");
			}
			drop(touch.what === "drawer" ? "drawer" : touch.what);
			q("#main")!.style.transform = "";
			touch.parts = touch.what === "drawer" ? drawerParts(w) : touch.what === "dock" ? dockCoverParts(w, undefined, true) : coverParts(q(".ah-view-slot")!.dataset.top as Item, w, openerBox(q(".ah-offer[data-open]")), true);
			const host = touch.what === "dock" ? q(".ah-view-conversation .ah-conversation-frame")! : q(".ah-view-split")!;
			if (touch.what !== "drawer") {
				mark(host, "moving");
				host.dataset.over = w === 3 ? "talk" : touch.what;
			}
		}
		const part = Math.max(0, (along * touch.sign - 8) / scale()) / touch.size;
		touch.p = Math.min(1, Math.max(0, touch.opens ? part : 1 - part));
		const at = touch.axis === "x" ? e.clientX : e.clientY, dt = e.timeStamp - touch.last[0];
		if (dt > 0) touch.speed = ((at - touch.last[1]) / dt) * touch.sign;
		touch.last = [e.timeStamp, at];
		style(touch.parts, touch.p);
	};
	const up = (e: PointerEvent) => {
		const t = touch;
		touch = undefined;
		root.removeAttribute("data-finger");
		if (!t?.on) return;
		root.style.userSelect = "";
		getSelection()?.removeAllRanges();
		e.stopPropagation();
		const gone = e.type === "pointerup" && (t.speed > 0.45 || (t.speed > -0.2 && (t.opens ? t.p > 0.4 : t.p < 0.6)));
		swallow = performance.now();
		style(t.parts, undefined);
		carried = { what: t.what, parts: t.parts, p: t.p };
		if (t.opens ? !gone : gone) motion.onSwipe(t.what);
		else if (t.what === "drawer") return drawer(true);
		else if (carried) {
			const c = carried, host = t.what === "dock" ? q(".ah-view-conversation .ah-conversation-frame") : q(".ah-view-split");
			carried = undefined;
			run(t.what, c.parts, 1, 220, out, { from: c.p, end: () => mark(host, "moving", false) });
		}
		// The menu's own state changes a moment later and takes this then.
		if (t.what !== "drawer") carried = undefined;
	};
	let swallow = -1e9;
	const click = (e: MouseEvent) => {
		if (e.isTrusted && performance.now() - swallow < 60) {
			e.preventDefault();
			e.stopPropagation();
		}
	};
	root.addEventListener("pointerdown", down, true);
	root.addEventListener("pointermove", move, true);
	root.addEventListener("pointerup", up, true);
	root.addEventListener("pointercancel", up, true);
	root.addEventListener("click", click, true);
	const drag = (e: Event) => touch && e.preventDefault();
	root.addEventListener("dragstart", drag, true);
	return () => {
		root.removeEventListener("pointerdown", down, true);
		root.removeEventListener("pointermove", move, true);
		root.removeEventListener("pointerup", up, true);
		root.removeEventListener("pointercancel", up, true);
		root.removeEventListener("click", click, true);
		root.removeEventListener("dragstart", drag, true);
	};
}
let quiet = false;

/** Keeps the reading place while the width is dragged, and sees the phone's
 * menu, whose state is the product's own. */
export function watch(el: HTMLElement) {
	product = el;
	movers.clear();
	const layer = (name: string, host: HTMLElement | null) => {
		if (!host || q(`.${name}`)) return;
		const e = document.createElement("div");
		e.className = `pm-layer ${name}`;
		e.inert = true;
		e.setAttribute("aria-hidden", "true");
		host.append(e);
	};
	layer("pm-low", q(".ah-view-split"));
	layer("pm-high", q(".ah-view-split"));
	layer("pm-scrim", q(".ah-shell-body"));
	// A letter typed while the old field is still fading is seen at once.
	const typed = () => all(".pm-low .ah-composer-stack").forEach((e) => e.closest(".pm-clip")?.remove());
	el.addEventListener("input", typed);
	const p = pane(), body = q(".ah-shell-body");
	if (!p || !body) return () => {};
	held = { line: atEnd(p) ? undefined : reading(), end: atEnd(p) };
	let timer = 0, width = p.clientWidth;
	const note = () => {
		clearTimeout(timer);
		timer = window.setTimeout(() => {
			if (!movers.has("talk")) held = { line: atEnd(p) ? undefined : reading(), end: atEnd(p) };
		}, 70);
	};
	p.addEventListener("scroll", note, { passive: true });
	const size = new ResizeObserver(() => {
		if (!p.clientWidth || p.clientWidth === width) return;
		width = p.clientWidth;
		if (!motion.mix.P) return;
		if (movers.has("talk")) p.scrollTop = wanted;
		else pin();
	});
	size.observe(p);
	let open = motion.drawer.isOpen();
	const menu = new MutationObserver(() => {
		if (open === motion.drawer.isOpen()) return;
		open = !open;
		if (quiet && open) {
			quiet = false;
			mark(q(".pm-scrim"), "on");
			return;
		}
		quiet = false;
		drawer(open);
	});
	menu.observe(body, { attributes: true, attributeFilter: ["class"] });
	return () => {
		clearTimeout(timer);
		el.removeEventListener("input", typed);
		p.removeEventListener("scroll", note);
		size.disconnect();
		menu.disconnect();
	};
}
