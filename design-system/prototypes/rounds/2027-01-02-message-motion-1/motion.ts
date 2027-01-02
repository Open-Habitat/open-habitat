// The movements. One observer watches the conversation: after every commit it
// compares where things stand with where they stood, before the browser paints.
// React has then already put everything in its final place, so a press, a key
// or the agent never waits for a picture, and the next movement starts from
// what is visible. Only transform, translate, opacity and clip-path are
// animated, with Web Animations; layout is read once for each commit.
import { speed } from "./clock";
import { size } from "./offline";
import { both, fall, type Mix, type Moment, out, pace, recommended, room, type Way } from "./pace";

export const motion = {
	mix: recommended as Mix,
	/** No movement at all: reduced motion. */
	still: false,
	/** Only one of the five moves, for its own replay. */
	only: undefined as Moment | undefined,
	/** Puts a following reader at the end before anything is measured. */
	pin: () => {},
	/** The clock is stepped by hand (checks and the video). */
	manual: false,
	passes: 0,
};
const way = (m: Moment): Way =>
	motion.still || (motion.only && motion.only !== m) ? 0 : motion.mix[m];

type Box = { x: number; y: number; w: number; h: number };
type Frame = Keyframe;
type Copy = { el: HTMLElement; box: Box; copy: HTMLElement };
let product: HTMLElement | null = null;
const q = (s: string) => product?.querySelector<HTMLElement>(s) ?? null;
const all = (s: string) => [...(product?.querySelectorAll<HTMLElement>(s) ?? [])];
const layer = () => q(".mm-layer")!;

/** Where an element stands in the product, whatever moves on top of it. */
function flat(el: HTMLElement): Box {
	let x = 0,
		y = 0;
	for (let e: HTMLElement | null = el; e && e !== product; ) {
		x += e.offsetLeft + (e === el ? 0 : e.clientLeft);
		y += e.offsetTop + (e === el ? 0 : e.clientTop);
		const up = e.offsetParent as HTMLElement | null;
		if (up && up !== product) {
			x -= up.scrollLeft;
			y -= up.scrollTop;
		}
		e = up;
	}
	return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}
const scale = () => product!.getBoundingClientRect().width / product!.offsetWidth || 1;

// ---- playing ---------------------------------------------------------------
const active = new Map<Animation, { el: Element; name: string; done?: () => void }>();
function find(el: Element | undefined | null, name: string) {
	for (const [a, x] of active) if (x.el === el && x.name === name) return a;
}
/** Ends at once: the browser tells of a cancelled animation only later. */
function drop(a?: Animation) {
	const x = a && active.get(a);
	if (!x) return;
	active.delete(a);
	a.cancel();
	x.done?.();
}
function play(
	el: Element | null | undefined,
	name: string,
	frames: Frame[],
	[at, ms]: readonly [number, number],
	o: { ease?: string; pseudo?: string; hold?: boolean; after?: boolean; done?: () => void } = {},
) {
	if (!el) return o.done?.(), undefined;
	drop(find(el, name));
	const a = el.animate(frames, {
		id: `mm-${name}`,
		delay: at,
		duration: Math.max(1, ms),
		easing: o.ease ?? out,
		fill: o.hold ? "both" : o.after ? "forwards" : "backwards",
		pseudoElement: o.pseudo,
	});
	a.playbackRate = speed();
	if (motion.manual) {
		a.pause();
		a.currentTime = 0;
	}
	active.set(a, { el, name, done: o.done });
	const end = () => {
		if (!active.delete(a)) return;
		o.done?.();
	};
	a.onfinish = end;
	a.oncancel = end;
	return a;
}
export function advance(ms: number) {
	for (const a of [...active.keys()]) {
		const t = Number(a.currentTime) + ms * speed();
		const whole = Number(a.effect!.getComputedTiming().endTime);
		if (t >= whole) {
			const x = active.get(a);
			active.delete(a);
			if (a.effect!.getTiming().fill !== "backwards") a.currentTime = whole;
			else a.cancel();
			x?.done?.();
		} else a.currentTime = t;
	}
}
export const busy = () => active.size;
/** A change of speed reaches what is already moving. */
export function respeed() {
	if (!motion.manual) for (const a of active.keys()) a.updatePlaybackRate(speed());
}
const progress = (a?: Animation) => Number(a?.effect?.getComputedTiming().progress ?? 1);
function start(a: Animation | undefined, part: number) {
	if (a) a.currentTime = part * Number(a.effect!.getComputedTiming().endTime);
}
/** Everything stands in its final place at once. */
export function settle() {
	for (const a of [...active.keys()]) drop(a);
	followers.clear();
	layer()?.replaceChildren();
	release();
}

// ---- pictures of what left or is on its way ---------------------------------
const clean = (n: Element) => {
	for (const x of ["id", "data-testid", "href", "name"]) n.removeAttribute(x);
};
/** The element with its ancestors' rules but not their boxes. */
function picture(el: HTMLElement): HTMLElement {
	let copy = el.cloneNode(true) as HTMLElement;
	const real = el.querySelectorAll("textarea");
	copy.querySelectorAll("textarea").forEach((t, i) => (t.value = real[i].value));
	for (const n of [copy, ...copy.querySelectorAll("*")]) clean(n);
	copy.classList.add("mm-copy");
	for (let p = el.parentElement; p && !p.classList.contains("ah-state"); p = p.parentElement) {
		const up = p.cloneNode(false) as HTMLElement;
		clean(up);
		up.removeAttribute("style");
		up.classList.add("mm-chain");
		up.append(copy);
		copy = up;
	}
	return copy;
}
const take = (el: HTMLElement | null): Copy | undefined =>
	el ? { el, box: flat(el), copy: picture(el) } : undefined;
function place(box: Box, child: HTMLElement | undefined, edge?: number) {
	const clip = document.createElement("div"),
		pos = document.createElement("div");
	const area = flat(q(".ah-conversation-frame")!);
	const bottom = edge ?? area.y + area.h;
	clip.className = "mm-clip";
	pos.className = "mm-pos";
	Object.assign(clip.style, {
		left: `${area.x}px`,
		top: `${area.y}px`,
		width: `${area.w}px`,
		height: `${bottom - area.y}px`,
	});
	Object.assign(pos.style, {
		left: `${box.x - area.x}px`,
		top: `${box.y - area.y}px`,
		width: `${box.w}px`,
		height: `${box.h}px`,
	});
	if (child) pos.append(child);
	clip.append(pos);
	layer().append(clip);
	return pos;
}
const remove = (pos: HTMLElement) => {
	followers.delete(pos);
	pos.parentElement?.remove();
};
function leave(c: Copy | undefined, frames: Frame[], time: readonly [number, number], o: { edge?: number; ease?: string } = {}) {
	if (!c) return;
	const pos = place(c.box, c.copy, o.edge);
	play(pos, "leave", frames, time, { ease: o.ease ?? "ease-out", hold: true, done: () => remove(pos) });
	return pos;
}
// A picture that belongs to something in the page goes where that goes.
const followers = new Map<HTMLElement, { el: HTMLElement; box: Box }>();
function follow(el: HTMLElement) {
	const box = flat(el);
	const pos = place(box, undefined);
	followers.set(pos, { el, box });
	return pos;
}
const shown = { opacity: 1 },
	gone = { opacity: 0 };
const fade = (el: Element | null | undefined, name: string, time: readonly [number, number]) =>
	play(el, name, [gone, shown], time, { ease: "ease-out" });
const unfade = (c: Copy | undefined, ms: number, at = 0) => leave(c, [shown, gone], [at, ms]);

// ---- 2: laid down -----------------------------------------------------------
function lay(el: HTMLElement | null | undefined, name: string, time: readonly [number, number], power = 1) {
	if (!el) return;
	play(
		el,
		name,
		[
			{ opacity: 0, transform: `translateY(${-14 * power}px) scale(${1 + 0.055 * power})`, easing: fall },
			{ opacity: 1, offset: 0.34, easing: fall },
			{ transform: "translateY(0) scale(1)", offset: 0.66, easing: "ease-out" },
			{ transform: `translateY(${1.5 * power}px) scale(${1 - 0.008 * power})`, offset: 0.8, easing: "ease-in-out" },
			{ opacity: 1, transform: "none" },
		],
		time,
		{ ease: "linear" },
	);
	play(el, `${name}-shade`, [gone, { opacity: 1, offset: 0.34 }, { opacity: 0, offset: 0.74 }, gone], time, {
		pseudo: "::after",
		ease: "linear",
	});
}
const stamp = (el: Element | null | undefined, name: string, time: readonly [number, number], from = 1.9) =>
	play(
		el,
		name,
		[
			{ opacity: 0, transform: `scale(${from})`, easing: fall },
			{ opacity: 1, offset: 0.35, easing: fall },
			{ transform: "scale(.88)", offset: 0.62, easing: "ease-out" },
			{ opacity: 1, transform: "none" },
		],
		time,
		{ ease: "linear" },
	);

// ---- 3: written -------------------------------------------------------------
type Line = { x0: number; x1: number; y0: number; y1: number };
function lines(el: HTMLElement): Line[] {
	const base = el.getBoundingClientRect(),
		k = scale(),
		found: Line[] = [];
	const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
	for (let n = walk.nextNode(); n; n = walk.nextNode()) {
		const r = document.createRange();
		r.selectNodeContents(n);
		for (const b of r.getClientRects()) {
			if (b.width < 1) continue;
			const l = {
				x0: (b.left - base.left) / k,
				x1: (b.right - base.left) / k,
				y0: (b.top - base.top) / k,
				y1: (b.bottom - base.top) / k,
			};
			if (l.y0 > el.offsetHeight - 4) continue;
			const mate = found.find((f) => Math.abs((f.y0 + f.y1) / 2 - (l.y0 + l.y1) / 2) < 6);
			if (mate) {
				mate.x0 = Math.min(mate.x0, l.x0);
				mate.x1 = Math.max(mate.x1, l.x1);
			} else found.push(l);
		}
	}
	return found.sort((a, b) => a.y0 - b.y0);
}
function write(el: HTMLElement | null | undefined, name: string, [at, ms]: readonly [number, number], caret = true) {
	if (!el) return;
	const L = lines(el);
	if (!L.length) return fade(el, name, [at, 80]);
	const whole = L.reduce((s, l) => s + l.x1 - l.x0, 0);
	const W = el.offsetWidth + 8,
		H = el.offsetHeight + 8;
	const n = Math.min(40, Math.max(4, Math.round(ms / 15)));
	const clip: Frame[] = [],
		move: Frame[] = [];
	for (let s = 0; s <= n; s++) {
		let d = (whole * s) / n,
			i = 0;
		while (i < L.length - 1 && d > L[i].x1 - L[i].x0) d -= L[i].x1 - L[i++].x0;
		const l = L[i],
			x = l.x0 + d,
			top = i ? l.y0 : -8,
			bottom = i === L.length - 1 && s === n ? H : l.y1 + 1,
			right = s === n ? W : x;
		clip.push({
			clipPath: `polygon(-8px -8px,${W}px -8px,${W}px ${top}px,${right}px ${top}px,${right}px ${bottom}px,-8px ${bottom}px)`,
			easing: "steps(1)",
		});
		move.push({ transform: `translate(${x + 1}px,${l.y0}px)`, easing: "steps(1)" });
	}
	play(el, name, clip, [at, ms], { ease: "linear" });
	if (!caret) return;
	const pos = follow(el),
		bar = document.createElement("i");
	bar.className = "mm-caret";
	bar.style.height = `${L[0].y1 - L[0].y0}px`;
	pos.append(bar);
	play(bar, "caret", move, [at, ms], { ease: "linear", hold: true });
	// It blinks once after the last letter and goes.
	const end = ms + 330,
		p = (t: number) => (ms + t) / end;
	play(
		bar,
		"blink",
		[
			{ opacity: 1, easing: "steps(1)" },
			{ opacity: 0, offset: p(110), easing: "steps(1)" },
			{ opacity: 1, offset: p(210), easing: "steps(1)" },
			{ opacity: 0 },
		],
		[at, end],
		{ ease: "linear", after: true, done: () => remove(pos) },
	);
}
/** What is written is erased from its end. */
const erase = (c: Copy | undefined, ms: number) =>
	leave(c, [{ clipPath: "inset(-4px 0 -4px -12px)" }, { clipPath: "inset(-4px 100% -4px -12px)" }], [0, ms], {
		ease: `steps(${Math.max(4, Math.round(ms / 15))})`,
	});

// ---- 1: out of the field ------------------------------------------------------
type Source = { box: Box; text: { x: number; y: number }; size: number; tall?: boolean; copy?: HTMLElement; words: string };
/** The box itself leaves, shrinks to the message and carries the real text. */
function fly(target: HTMLElement, text: HTMLElement, from: Source, ms: number, bare = false) {
	const to = flat(target),
		tt = flat(text);
	const pos = follow(target);
	const r = (b: Box) => ({ x: b.x - to.x, y: b.y - to.y, w: b.w, h: b.h });
	const a = r(from.box),
		b = r(to);
	const u = {
		x: Math.min(a.x, b.x),
		y: Math.min(a.y, b.y),
		r: Math.max(a.x + a.w, b.x + b.w),
		d: Math.max(a.y + a.h, b.y + b.h),
	};
	const inset = (c: Box, by: number, round: number) =>
		`inset(${c.y - u.y + by}px ${u.r - c.x - c.w + by}px ${u.d - c.y - c.h + by}px ${c.x - u.x + by}px round ${round - by}px)`;
	// The same curve and time as the conversation that makes room: the gap above
	// the box closes evenly and the box never covers what stands there.
	const lift = out;
	for (const by of [0, 1]) {
		const plate = document.createElement("div");
		plate.className = "mm-plate";
		Object.assign(plate.style, { left: `${u.x}px`, top: `${u.y}px`, width: `${u.r - u.x}px`, height: `${u.d - u.y}px` });
		pos.append(plate);
		const ink = by ? ["var(--ah-surface)", "var(--ah-surface-2)"] : ["var(--ah-line-strong)", bare ? "var(--ah-surface-2)" : "var(--ah-line)"];
		play(
			plate,
			"plate",
			[
				{ clipPath: inset(a, by, 14), backgroundColor: ink[0] },
				{ clipPath: inset(b, by, 10), backgroundColor: ink[1] },
			],
			[0, ms],
			{ ease: lift, hold: true },
		);
	}
	const dx = from.text.x - tt.x,
		dy = from.text.y - tt.y;
	if (from.tall && from.copy) {
		// A long draft shows its end and the message its beginning: the field's
		// own picture goes with the box and gives way to the message.
		const old = document.createElement("div");
		old.className = "mm-old";
		Object.assign(old.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${a.w}px`, height: `${a.h}px` });
		old.append(from.copy);
		pos.append(old);
		const area = from.copy.querySelector("textarea");
		if (area) area.scrollTop = area.scrollHeight;
		play(old, "old", [shown, gone], [0, ms * 0.4], { hold: true });
		play(old, "old-move", [{ transform: "none" }, { transform: `translate(${b.x - a.x}px,${b.y - a.y}px)` }], [0, ms], { ease: lift, hold: true });
	}
	const copy = picture(target),
		body = copy.querySelector<HTMLElement>(".mm-copy") ?? copy;
	body.classList.add("mm-bare");
	// The real width, not the rounded one: a pixel less would wrap a line.
	body.style.setProperty("width", `${target.getBoundingClientRect().width / scale()}px`, "important");
	pos.append(copy);
	const size = from.size / (Number.parseFloat(getComputedStyle(text).fontSize) || from.size);
	body.style.transformOrigin = `${tt.x - to.x}px ${tt.y - to.y}px`;
	play(body, "text", [{ transform: `translate(${dx}px,${dy}px) scale(${size})` }, { transform: "none" }], [0, ms], { ease: lift, hold: true });
	if (from.tall) play(body, "text-in", [gone, shown], [ms * 0.12, ms * 0.4], { hold: true });
	for (const el of body.querySelectorAll("header, .ah-cq-kind, .ah-cq-when")) play(el, "head", [gone, shown], pace[1].head, { hold: true });
	play(target, "hide", [gone, gone], [0, ms], { done: () => remove(pos) });
}

// ---- what stands on the screen ------------------------------------------------
type Row = { el: HTMLElement; words: string; source: Source };
type Snap = {
	els: Map<HTMLElement, Box & { in?: HTMLElement }>;
	mine: Set<HTMLElement>;
	stop?: Copy;
	mode?: Copy;
	chips: Map<string, Copy>;
	rows: Row[];
	cq?: HTMLElement | null;
	cards: Set<HTMLElement>;
	strip?: Copy;
	label?: Copy & { text: string };
	stages: Set<HTMLElement>;
	replies: Set<HTMLElement>;
	stopped: Set<HTMLElement>;
	stream: Box;
	field: Box;
};
const words = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const feed = ".ah-timeline .ah-feed > li";
function snap(): Snap | undefined {
	const stream = q(".ah-conversation-stream"),
		box = q(".ah-cbox");
	if (!stream || !box) return;
	const sb = flat(stream),
		els: Snap["els"] = new Map();
	const rows = all(feed);
	for (let i = rows.length - 1; i >= 0; i--) {
		const li = rows[i],
			b = flat(li);
		if (b.y + b.h < sb.y - sb.h) break;
		els.set(li, b);
		for (const part of li.querySelectorAll<HTMLElement>(":scope > .ah-agent-turn > *"))
			els.set(part, { ...flat(part), in: li });
	}
	for (const el of all(".ah-composer > :not(.ah-cbox), .ah-crow > :not(.ah-crow-lz), .ah-composer-model"))
		if (el.offsetWidth) els.set(el, flat(el));
	const label = all(`${feed}:last-child .ah-turn-reply:last-of-type .ah-message > header > strong`).at(-1);
	return {
		els,
		mine: new Set(all(`${feed}[data-kind=user]`)),
		stop: take(q("[data-testid=composer-stop]")),
		mode: take(q("[data-testid=composer-mode]")),
		chips: new Map(
			all(".ah-attachment-chips-draft > li").map((el, i) => [`${i}:${el.querySelector(".ah-attachment-name")?.textContent}`, take(el)!]),
		),
		rows: all(".ah-cq-row").map((el) => {
			const text = el.querySelector<HTMLElement>(".ah-cq-text")!,
				t = flat(text);
			return {
				el,
				words: words(text.textContent),
				source: { box: flat(el), text: t, size: Number.parseFloat(getComputedStyle(text).fontSize), words: words(text.textContent) },
			};
		}),
		cq: q(".ah-cq"),
		cards: new Set(all(`${feed} .ah-offer`)),
		strip: take(q(".ah-turn-working")),
		label: label ? { ...take(label)!, text: label.textContent ?? "" } : undefined,
		stages: new Set(all(".ah-turn-stage")),
		replies: new Set(all(".ah-turn-reply")),
		stopped: new Set(all(".ah-turn-stopped")),
		stream: sb,
		field: flat(box),
	};
}
let last: Snap | undefined;
let typed: Source | undefined;
/** The draft as it stands, read while it is still in the field. */
export function note() {
	const field = q(".ah-cbox-field") as HTMLTextAreaElement | null,
		box = q(".ah-cbox");
	if (!field || !box || !field.value) return;
	const style = getComputedStyle(field),
		b = flat(field);
	const tall = field.scrollHeight > field.clientHeight + 4 || b.h > 200;
	typed = {
		box: flat(box),
		text: { x: b.x + Number.parseFloat(style.paddingLeft), y: b.y + Number.parseFloat(style.paddingTop) },
		size: Number.parseFloat(style.fontSize),
		words: words(field.value),
		tall,
		copy: tall ? picture(field) : undefined,
	};
}
/** Where things stand now is where they have been: nothing is to be moved. */
export const record = () => {
	if (!product) return;
	note();
	last = snap();
};

// ---- room --------------------------------------------------------------------
const offset = (el: Element) => {
	if (!find(el, "room")) return { x: 0, y: 0 };
	const [x, y] = getComputedStyle(el).translate.split(" ").map(Number.parseFloat);
	return { x: x || 0, y: y || 0 };
};
/** Room for what leaves waits for it, or goes at its speed. */
let roomTime: { at?: number; ms?: number } = {};
function glide(el: HTMLElement, x: number, y: number, w: Way) {
	const [usual, ease] = room[w],
		ms = usual && (roomTime.ms ?? usual);
	if (!ms || (Math.abs(x) < 0.6 && Math.abs(y) < 0.6)) return drop(find(el, "room"));
	play(el, "room", [{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], [roomTime.at ?? 0, ms], { ease });
}
// While the conversation climbs out of the way of a grown footer, the place it
// leaves must still be drawn: the stream reaches under the footer until then.
let under = 0;
function release() {
	const stream = q(".ah-conversation-stream");
	if (!under || !stream) return;
	under = 0;
	stream.style.marginBottom = stream.style.paddingBottom = "";
}
function reach(by: number, ms: number) {
	const stream = q(".ah-conversation-stream")!;
	drop(find(stream, "reach"));
	release();
	const pad = Number.parseFloat(getComputedStyle(stream).paddingBottom);
	under = by;
	stream.style.marginBottom = `${-by}px`;
	stream.style.paddingBottom = `${pad + by}px`;
	play(stream, "reach", [{}, {}], [0, ms], { done: release });
}
function makeRoom(was: Snap, now: Snap, w: Way, side: Way) {
	let moved = 0;
	for (const [el, n] of now.els) {
		const o = was.els.get(el);
		if (!o) continue;
		const row = !!el.closest(".ah-crow");
		const d = offset(el);
		if (row) {
			glide(el, o.x + d.x - n.x, 0, side);
			continue;
		}
		// A part of a turn moves only as much as it moves inside the turn.
		const oi = n.in && was.els.get(n.in),
			ni = n.in && now.els.get(n.in);
		const y = o.y - (oi?.y ?? 0) + d.y - (n.y - (ni?.y ?? 0));
		if (Math.abs(y) > now.stream.h * 0.95) continue;
		if (!n.in && el.closest(".ah-feed")) moved = Math.max(moved, y);
		glide(el, 0, y, w);
	}
	for (const [pos, f] of followers) {
		const n = flat(f.el),
			d = offset(pos);
		glide(pos, 0, f.box.y + d.y - n.y, w);
	}
	const grown = was.stream.y + was.stream.h - (now.stream.y + now.stream.h);
	if (grown > 1 && moved > 1 && room[w][0]) reach(grown, room[w][0]);
}
/** Pictures on their way land where their target now is. */
function retarget() {
	const area = flat(q(".ah-conversation-frame")!);
	for (const [pos, f] of followers) {
		if (!f.el.isConnected) {
			remove(pos);
			continue;
		}
		const n = flat(f.el);
		pos.style.left = `${n.x - area.x}px`;
		pos.style.top = `${n.y - area.y}px`;
		f.box = n;
	}
}

// ---- the five moments ----------------------------------------------------------
function enterStrip(strip: HTMLElement | undefined, w: Way, now: Snap) {
	if (!strip || !w) return;
	play(strip.parentElement, "rail", [gone, shown], [w === 3 ? pace[3].strip[0] : pace[w].strip[0], w === 3 ? 1 : 160], { pseudo: "::before" });
	if (w === 1)
		play(
			strip,
			"strip",
			[{ opacity: 0, transform: `translateY(${now.stream.y + now.stream.h - flat(strip).y}px)` }, { opacity: 1, offset: 0.5 }, { opacity: 1, transform: "none" }],
			pace[1].strip,
		);
	if (w === 2) lay(strip, "strip", pace[2].strip, 0.5);
	if (w === 3) {
		fade(strip, "strip", [pace[3].strip[0], 1]);
		write(strip.querySelector<HTMLElement>(".ah-turn-status-name"), "strip-words", pace[3].strip);
	}
	if (w === 4) fade(strip, "strip", pace[4].strip);
}
function send(li: HTMLElement, was: Snap, now: Snap, w: Way) {
	const bubble = li.querySelector<HTMLElement>(".ah-message"),
		text = li.querySelector<HTMLElement>("[data-testid=user-content]");
	if (!bubble || !text || !w) return;
	const said = words(text.textContent);
	const row = was.rows.find((r) => r.words === said && !now.rows.some((x) => x.words === said));
	const from = row?.source ?? (typed && typed.words === said ? typed : undefined);
	deliver(bubble, text, from, was, w, !row);
}
/** One message goes to its place: a bubble, or a row of the queue. */
function deliver(el: HTMLElement, text: HTMLElement, from: Source | undefined, was: Snap, w: Way, fresh: boolean, row = false) {
	const field = q(".ah-cbox");
	const images = el.querySelectorAll<HTMLElement>(".ah-attachment-thumb");
	if (w === 1) {
		if (from) fly(el, text, from, pace[1].send, row);
		else play(el, "in", [{ opacity: 0, transform: "translateY(40px)" }, { opacity: 1, transform: "none" }], [0, pace[1].send]);
		if (fresh) {
			play(field, "field", [{ opacity: 0.2, transform: "translateY(26px)" }, { opacity: 1, transform: "none" }], [0, pace[1].field]);
			[...was.chips.values()].forEach((c, i) => {
				const to = images[i] && flat(images[i]);
				if (to)
					leave(c, [shown, { opacity: 0, transform: `translate(${to.x - c.box.x}px,${to.y - c.box.y}px)` }], [0, pace[1].send * 0.75], {});
				else unfade(c, 160);
			});
		}
	}
	if (w === 2) {
		lay(el, "in", pace[2].send, row ? 0.4 : 1);
		if (fresh) for (const c of was.chips.values()) unfade(c, pace[2].field);
	}
	if (w === 3) {
		const [at, base, per, most] = pace[3].send;
		const ms = Math.min(most, base + per * (from?.words.length ?? 30));
		fade(el, "in", [at - 30, 1]);
		write(text, "words", [at, ms]);
		if (fresh) {
			fade(el.querySelector(".ah-attachment-chips"), "thumbs", [at + ms, 1]);
			for (const c of was.chips.values()) erase(c, pace[3].field);
		}
	}
	if (w === 4) {
		fade(el, "in", pace[4].send);
		if (fresh) for (const c of was.chips.values()) unfade(c, 80);
	}
}
let goingStop: HTMLElement | undefined;
function stopIn(now: Snap, w: Way) {
	const el = now.stop!.el,
		mode = now.mode?.el,
		sep = q(".ah-crow-sep"),
		sendAt = flat(q("[data-testid=send]")!);
	const back = goingStop && 1 - progress(find(goingStop, "leave"));
	if (goingStop) drop(find(goingStop, "leave"));
	goingStop = undefined;
	if (!w) return;
	let a: Animation | undefined;
	if (w === 1) {
		const d = sendAt.x - now.stop!.box.x;
		a = play(el, "stop", [{ transform: `translateX(${d}px) scale(.7)` }, { transform: "none" }], [0, pace[1].stop], { ease: both });
		// A neck joins the two until it gives.
		el.style.setProperty("--mm-neck", `${d}px`);
		play(
			el,
			"neck",
			[
				{ transform: "scale(0,1)", opacity: 1 },
				{ transform: "scale(.6,.8)", opacity: 1, offset: 0.4 },
				{ transform: "scale(.95,.28)", opacity: 1, offset: 0.66 },
				{ transform: "scale(.2,.1)", opacity: 1, offset: 0.8 },
				{ transform: "scale(0,.1)", opacity: 0 },
			],
			[0, pace[1].stop],
			{ pseudo: "::before", ease: "linear" },
		);
		play(mode, "mode", [{ opacity: 0, transform: "translateX(24px)" }, { opacity: 1, transform: "none" }], pace[1].mode);
	}
	if (w === 2) {
		a = stamp(el, "stop", [0, pace[2].stop], 1.5);
		lay(mode, "mode", pace[2].mode, 0.4);
	}
	if (w === 3) {
		a = fade(el, "stop", [0, 40]);
		const t = pace[3].stop;
		const at = (x: number, o: number, s: number) => ({ transform: `scaleX(${x})`, opacity: o, offset: s, easing: "steps(1)" });
		play(el.querySelector("rect"), "glyph", [at(0.14, 1, 0), at(0.14, 0, 0.3), at(0.14, 1, 0.48), at(0.42, 1, 0.66), at(0.72, 1, 0.8), at(1, 1, 1)], [0, t], { ease: "linear" });
		fade(mode, "mode", [t, 1]);
	}
	if (w === 4) {
		a = fade(el, "stop", [0, pace[4].stop]);
		fade(mode, "mode", pace[4].mode);
	}
	fade(sep, "sep", [w === 1 ? 240 : 60, 120]);
	if (back !== undefined && back > 0 && back < 1) start(a, back);
}
function stopOut(was: Snap, w: Way) {
	const c = was.stop!;
	const p = progress(find(c.el, "stop"));
	unfade(was.mode, w ? 110 : 1);
	if (!w) return;
	const d = flat(q("[data-testid=send]")!).x - c.box.x;
	if (w === 1)
		goingStop = leave(c, [{ opacity: 1, transform: "none" }, { opacity: 1, offset: 0.7 }, { opacity: 0, transform: `translateX(${d}px) scale(.6)` }], [0, pace[1].stopBack], { ease: both });
	if (w === 2) goingStop = leave(c, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px) scale(1.22)" }], [0, pace[2].stopBack]);
	if (w === 3) {
		goingStop = leave(c, [shown, { ...shown, offset: 0.75 }, gone], [0, pace[3].stopBack], { ease: "linear" });
		play(goingStop?.querySelector("rect"), "glyph", [{ transform: "scaleX(1)" }, { transform: "scaleX(.14)" }], [0, pace[3].stopBack * 0.75], { ease: "steps(3)", hold: true });
	}
	if (w === 4) goingStop = unfade(c, pace[4].stopBack);
	if (p > 0 && p < 1) start(find(goingStop, "leave"), 1 - p);
	if (w === 1)
		play(q("[data-testid=send]"), "gulp", [{ transform: "none" }, { transform: "scale(1.1)", offset: 0.45 }, { transform: "none" }], [pace[1].stopBack - 60, 220], { ease: "ease-out" });
}
function chipIn(c: Copy, first: boolean, now: Snap, w: Way) {
	const el = first ? (c.el.parentElement as HTMLElement) : c.el;
	if (w === 1) play(el, "chip", [{ transform: `translateY(${now.field.y - c.box.y}px)` }, { transform: "none" }], [0, pace[1].chip]);
	if (w === 2) {
		lay(c.el, "chip", pace[2].chip, 0.9);
		play(q(".ah-cbox"), "dip", [{ transform: "none" }, { transform: "translateY(2px)", offset: 0.4 }, { transform: "none" }], [pace[2].chip[0] + pace[2].chip[1] * 0.62, pace[2].dip], { ease: "ease-in-out" });
	}
	if (w === 3) {
		fade(c.el, "chip", [0, 1]);
		write(c.el.querySelector<HTMLElement>(".ah-attachment-name"), "chip-name", pace[3].chip);
	}
	if (w === 4) fade(c.el, "chip", [0, pace[4].chip]);
}
function chipOut(c: Copy, now: Snap, w: Way) {
	if (w === 1) leave(c, [{ transform: "none" }, { transform: `translateY(${now.field.y - c.box.y}px)` }], [0, pace[1].chipBack], { edge: now.field.y + 1, ease: out });
	if (w === 2) leave(c, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-8px) scale(1.05)" }], [0, pace[2].chipBack]);
	if (w === 3) erase(c, pace[3].chipBack);
	if (w === 4) unfade(c, pace[4].chipBack);
}
function card(el: HTMLElement, now: Snap, w: Way) {
	const mark = el.querySelector(".ah-view-offer-mark");
	if (w === 1) {
		const y = now.stream.y + now.stream.h - flat(el).y;
		play(el, "card", [{ transform: `translateY(${y}px)` }, { transform: "none" }], [0, pace[1].card]);
		play(mark, "mark", [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1.1)", offset: 0.6 }, { opacity: 1, transform: "none" }], pace[1].mark);
	}
	if (w === 2) {
		lay(el, "card", pace[2].card);
		stamp(mark, "mark", pace[2].mark, 1.6);
	}
	if (w === 3) {
		fade(el, "card", [0, 60]);
		write(el.querySelector<HTMLElement>(".ah-offer-title"), "title", pace[3].card);
		write(el.querySelector<HTMLElement>(".ah-offer-facts"), "facts", pace[3].facts, false);
		fade(mark, "mark", [pace[3].mark, 1]);
	}
	if (w === 4) fade(el, "card", [0, pace[4].card]);
}
function ready(was: Snap, now: Snap, w: Way, cut: boolean) {
	const row = [...now.stages].find((x) => !was.stages.has(x)),
		end = [...now.stopped].find((x) => !was.stopped.has(x));
	const label = !cut && now.label && was.label?.el === now.label.el && was.label.text !== now.label.text ? now.label.el : undefined;
	const tick = label?.querySelector("svg"),
		time = label?.parentElement?.querySelector(".ah-message-when, time");
	if (!w) return;
	if (w === 1) {
		const t = pace[1];
		unfade(was.strip, 160);
		for (const el of [row, end]) fade(el, "row", t.row);
		if (label) {
			unfade(was.label, 120);
			play(label, "label", [{ opacity: 0, transform: "translateY(9px)" }, { opacity: 1, transform: "none" }], [60, t.label]);
			play(tick, "tick", [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1.2)", offset: 0.6 }, { opacity: 1, transform: "none" }], t.tick);
			fade(time, "time", t.tick);
			light(was, now);
		}
	}
	if (w === 2) {
		const t = pace[2];
		leave(was.strip, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-7px)" }], [0, t.away]);
		for (const el of [row, end]) lay(el, "row", t.row, 0.5);
		if (label) {
			unfade(was.label, t.label);
			fade(label, "label", [t.label * 0.6, t.label]);
			stamp(tick, "tick", t.tick, 2.4);
			fade(time, "time", [t.tick[0] + 120, 160]);
		}
	}
	if (w === 3) {
		const t = pace[3];
		erase(was.strip, t.erase);
		for (const el of [row?.querySelector<HTMLElement>(":scope > button"), end?.querySelector<HTMLElement>(".ah-turn-stopped-text")]) write(el, "row", t.row, !!end);
		if (label) {
			erase(was.label, t.erase);
			write(label, "label", t.label);
			play(tick, "tick", [{ opacity: 1, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }], t.tick, { ease: both });
			fade(time, "time", [t.tick[0], 1]);
		}
	}
	if (w === 4) {
		unfade(was.strip, pace[4].ready);
		for (const el of [row, end]) fade(el, "row", [0, pace[4].ready]);
		if (label) {
			unfade(was.label, pace[4].ready);
			fade(label, "label", [0, pace[4].ready]);
			fade(time, "time", [0, pace[4].ready]);
		}
	}
}
/** The turn's own light runs down its line into the field, and the field answers. */
function light(was: Snap, now: Snap) {
	if (!was.strip) return;
	const top = Math.max(now.stream.y + 4, was.strip.box.y + 7),
		x = was.strip.box.x + 6;
	const pos = place({ x, y: top, w: 10, h: 10 }, undefined);
	pos.classList.add("mm-light");
	play(pos, "light", [{ transform: "none" }, { transform: `translateY(${now.field.y - top - 5}px)` }], [0, pace[1].light], {
		ease: "cubic-bezier(.5,0,.6,1)",
		hold: true,
		done: () => remove(pos),
	});
	const ring = follow(q(".ah-cbox")!);
	ring.classList.add("mm-ring");
	const at = x + 5 - now.field.x;
	play(
		ring,
		"ring",
		[
			{ opacity: 1, clipPath: `circle(0px at ${at}px 0px)` },
			{ opacity: 1, clipPath: `circle(${now.field.w * 1.05}px at ${at}px 0px)`, offset: 0.6 },
			{ opacity: 0, clipPath: `circle(${now.field.w * 1.1}px at ${at}px 0px)` },
		],
		pace[1].ring,
		{ ease: "ease-out", hold: true, done: () => remove(ring) },
	);
}

// ---- one commit -----------------------------------------------------------------
let quiet = true;
/** The next commit opens a scene and is not a movement. */
export function jump() {
	quiet = true;
	typed = undefined;
	settle();
}
function pass() {
	if (!product?.isConnected || !q(".ah-cbox")) return;
	motion.passes++;
	size(document.querySelectorAll<HTMLImageElement>(".product .ah-feed .ah-attachment-thumb img"));
	motion.pin();
	const was = last,
		now = snap();
	last = now;
	if (!was || !now || quiet) {
		quiet = false;
		return;
	}
	const mine = [...now.mine].filter((x) => !was.mine.has(x));
	const rows = now.rows.filter((r) => !was.rows.some((x) => x.el === r.el));
	const chips = [...now.chips].filter(([k]) => !was.chips.has(k)),
		away = [...was.chips].filter(([k]) => !now.chips.has(k));
	const cards = [...now.cards].filter((x) => !was.cards.has(x));
	const stopped = [...now.stopped].some((x) => !was.stopped.has(x));
	const ended = !!was.strip && !now.strip;
	const began = !!now.strip && now.strip.el !== was.strip?.el;
	const stop = !!now.stop !== !!was.stop;
	const sent = mine.length || rows.length;
	const cause: Moment | undefined = sent ? 3 : ended ? 7 : cards.length ? 6 : chips.length || away.length ? 5 : stop || began ? 4 : undefined;
	// The first words of an answer take their place like the answer's end.
	const replies = [...now.replies].filter((x) => !was.replies.has(x));
	const by = cause ?? (replies.length || was.strip?.box.h !== now.strip?.box.h ? 7 : undefined);
	const shut = cause === 5 && !chips.length;
	roomTime = shut ? { 0: {}, 1: { ms: pace[1].chipBack }, 2: { at: 100 }, 3: { at: 130 }, 4: { at: 70 } }[way(5)] : {};
	if (by && !motion.still) makeRoom(was, now, way(by), way(4));
	roomTime = {};
	retarget();
	if (motion.still) return;
	const w3 = way(3);
	if (sent && w3 && !rows.length) layer(); // the field is already empty and usable
	for (const li of mine) send(li, was, now, w3);
	if (began && (mine.length || cause === 4)) enterStrip(now.strip!.el, w3, now);
	if (rows.length && w3) {
		if (!was.cq) fade(now.cq, "queue", [0, w3 === 3 ? 1 : 160]);
		for (const r of rows) deliver(r.el, r.el.querySelector<HTMLElement>(".ah-cq-text")!, typed?.words === r.words ? typed : undefined, was, w3, true, true);
	}
	if (now.stop && !was.stop) stopIn(now, way(4));
	if (was.stop && !now.stop) stopOut(was, way(4));
	if (!sent) {
		for (const [, c] of chips) chipIn(c, !was.chips.size, now, way(5));
		for (const [, c] of away) chipOut(c, now, way(5));
	}
	for (const el of cards) card(el, now, way(6));
	if (ended) ready(was, now, way(7), stopped);
	if (way(7)) for (const el of replies) fade(el.firstElementChild, "reply", [0, 140]);
	if (sent) typed = undefined;
}
export function watch(el: HTMLElement) {
	product = el;
	last = undefined;
	quiet = true;
	const seen = new MutationObserver((list) => {
		if (list.some((m) => !(m.target as Element).closest?.(".mm-layer"))) pass();
	});
	seen.observe(el, { childList: true, subtree: true });
	const moved = () => record();
	el.addEventListener("scroll", moved, true);
	// A growing field moves the conversation as it is typed, without a movement.
	const sizes = new ResizeObserver(() => {
		motion.pin();
		record();
		retarget();
	});
	const stream = () => {
		const s = q(".ah-conversation-stream");
		if (s) sizes.observe(s);
		// What grows without a commit, such as a picture that loads late.
		const list = q(".ah-timeline");
		if (list) sizes.observe(list);
	};
	stream();
	return () => {
		seen.disconnect();
		sizes.disconnect();
		el.removeEventListener("scroll", moved, true);
		settle();
	};
}
