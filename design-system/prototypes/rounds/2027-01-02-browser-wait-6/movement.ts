import { both, ease, type Dot, type Part, parts, path } from "./icon";
import type { Scene } from "./model";
import { end, home, type Pace, paceOf, strokes, type Typing } from "./pace";

export const strip = "[data-testid=place-browser]",
	header = ".sb-wait-header",
	row = (i: number) => `[data-testid=agent-item-${i}]`;
export const q = (sel: string) =>
	document.querySelector<HTMLElement>(".product " + sel);

type Group = "strip" | "header" | "row";
const active = new Map<Animation, Group>();
/** Stop some movements, or all. What is stopped stands in its final place. */
export function stop(...groups: Group[]) {
	const hit = (g?: string) => !groups.length || groups.includes(g as Group);
	for (const [a, group] of active)
		if (hit(group)) {
			a.cancel();
			active.delete(a);
		}
	for (const el of document.querySelectorAll<HTMLElement>(".ghost"))
		if (hit(el.dataset.group)) el.remove();
}
export function seek(ms: number) {
	for (const a of active.keys()) {
		a.pause();
		a.currentTime = ms;
	}
}

// Backwards fill keeps the real, already live destination under the picture.
function play(
	group: Group,
	el: Element | null | undefined,
	frames: Keyframe[],
	delay: number,
	duration: number,
	name: string,
	easing = ease,
	pseudoElement?: string,
) {
	if (!el || !duration) return;
	const ghost = el.closest<HTMLElement>(".ghost");
	const a = el.animate(frames, {
		id: "wait-" + name,
		delay,
		duration,
		fill: ghost ? "both" : "backwards",
		easing,
		pseudoElement,
	});
	active.set(a, group);
	a.onfinish = () => {
		active.delete(a);
		if (
			ghost === el &&
			!el.classList.contains("label-ghost") &&
			(!el.classList.contains("flying") || name === "flight")
		)
			el.remove();
	};
	return a;
}
type Before = { rect: DOMRect; copy: HTMLElement };
function ghost(group: Group, before: Before | undefined, parent: Element | null) {
	if (!before || !parent) return;
	const { copy, rect } = before;
	copy.inert = true;
	copy.setAttribute("aria-hidden", "true");
	copy.classList.add("ghost");
	copy.dataset.group = group;
	for (const node of [copy, ...copy.querySelectorAll("*")]) {
		node.removeAttribute("id");
		node.removeAttribute("data-testid");
		node.removeAttribute("href");
	}
	parent.append(copy);
	const base = copy.offsetParent as HTMLElement;
	if (!base) {
		copy.remove();
		return;
	}
	const box = base.getBoundingClientRect(),
		scale = box.width / base.offsetWidth;
	Object.assign(copy.style, {
		left: (rect.x - box.x) / scale + base.scrollLeft - base.clientLeft + "px",
		top: (rect.y - box.y) / scale + base.scrollTop - base.clientTop + "px",
		width: rect.width / scale + "px",
		height: rect.height / scale + "px",
	});
	return copy;
}

// ---------------------------------------------------------------------------
// The button. Its whole arrival is one clock, and the way back is the same
// clock backwards and faster. Whatever happens in the middle, the next
// movement starts from the moment that is on the screen.

type Run = { clock: Animation; to: boolean; total: number; pace: Pace };
type Now = { p: number; ink: string; ground: string; line: string; pace: Pace };
const runs = new WeakMap<Element, Run>();
const buttons = () =>
	[...document.querySelectorAll<HTMLElement>(strip)].filter(
		(el) => el.offsetWidth,
	);
/** Where each button is on its way, 0 ordinary – 1 calling. Read before stop. */
export function moment() {
	const map = new Map<Element, Now>();
	for (const el of buttons()) {
		const run = runs.get(el);
		if (!run || !active.has(run.clock)) continue;
		const t = Math.min(1, Number(run.clock.currentTime) / run.total);
		const tile = getComputedStyle(el, "::before");
		map.set(el, {
			p: run.to ? t : 1 - t,
			pace: run.pace,
			ink: getComputedStyle(el).color,
			ground: tile.backgroundColor,
			line: tile.boxShadow,
		});
	}
	return map;
}
const neighbours = (el: Element) => {
	const list: HTMLElement[] = [];
	for (let n = el.nextElementSibling; n; n = n.nextElementSibling)
		if (!n.classList.contains("ghost")) list.push(n as HTMLElement);
	return list;
};
export function stripSnapshot() {
	return new Map(
		buttons().map((el) => [
			el,
			{
				rect: el.getBoundingClientRect(),
				copy: el.cloneNode(true) as HTMLElement,
				pic: el.querySelector(".ah-nsp-pic")!.getBoundingClientRect().y,
				name: el.querySelector(".ah-nsp-name")!.getBoundingClientRect().y,
				below: neighbours(el).map((n) => n.getBoundingClientRect().y),
			},
		]),
	);
}
/** A key is down or it is not: the value stays until the next moment. */
const hold = "steps(1)";
/** From the end of the name to the line below it, before the next key. */
const newline = 90;
/** A drawer's row has the whole label where its state was. The row's own name is
 * another and stays, so nothing is erased: the label is typed in one go. */
const inRow = (p: Pace, rows: boolean): Pace =>
	rows && p.name && !("fade" in p.word)
		? {
				...p,
				caret: p.caret && { ...p.caret, from: p.name.type.at - 120 },
				word: { at: p.name.type.at, ms: p.word.at + p.word.ms - p.name.type.at },
			}
		: p;
const turned = (easing: string) => {
	if (easing === hold) return "steps(1, start)";
	const m = /cubic-bezier\(([^)]*)\)/.exec(easing);
	if (!m) return easing;
	const [a, b, c, d] = m[1].split(",").map(Number);
	return `cubic-bezier(${1 - c},${1 - d},${1 - a},${1 - b})`;
};
/** The same movement seen backwards, in a clock of `total`. */
export function backwards(part: Part, total: number): Part {
	const n = part.frames.length;
	return {
		...part,
		at: total - part.at - part.ms,
		frames: part.frames
			.map((f, i) => ({
				...f,
				offset: 1 - Number(f.offset ?? (i === n - 1 ? 1 : 0)),
				easing: i ? turned(String(part.frames[i - 1].easing ?? "linear")) : "linear",
			}))
			.reverse(),
	};
}
function moveButton(
	s: Scene,
	riff: Pace,
	el: HTMLElement,
	old: NonNullable<ReturnType<ReturnType<typeof stripSnapshot>["get"]>>,
	to: boolean,
	now?: Now,
) {
	// From rest the way back has a table of its own. A turn in the middle goes
	// on in the table that is on the screen, whichever way it runs.
	const rows = !!el.closest(".ah-nsp-rows");
	const pace = now?.pace ?? inRow(to ? riff : home(riff), rows);
	const n = (to ? el : old.copy).querySelectorAll(".wait-word .letter").length;
	const total = end(pace, n),
		times = 1 / s.rate,
		k = to ? times : (pace.back / total) * times;
	const rect = el.getBoundingClientRect(),
		scale = rect.width / el.offsetWidth;
	const group = el.parentElement!;
	const from = (now ? (to ? now.p : 1 - now.p) : 0) * total * k;
	function run(
		target: Element | null | undefined,
		part: Part | undefined,
		name: string,
		pseudo?: string,
	) {
		if (!target || !part) return;
		const t = to ? part : backwards(part, total);
		const a = play("strip", target, t.frames, t.at * k, t.ms * k, name, "linear", pseudo);
		if (a) a.currentTime = from;
		return a;
	}
	const clock = play("strip", el, [{}, {}], 0, total * k, "clock", "linear")!;
	clock.currentTime = from;
	runs.set(el, { clock, to, total: total * k, pace });

	// What leaves on the way in, and what arrived on the way back, is a picture
	// of the old label. The parts that stay are never doubled.
	const copy = !to || rows ? ghost("strip", old, group) : undefined;
	copy?.classList.add("label-ghost");
	clock.addEventListener("finish", () => copy?.remove());
	const ordinary = to ? copy : el,
		calling = to ? el : copy;
	const simple = (
		[at, ms]: readonly [number, number],
		a: Keyframe,
		b: Keyframe,
		easing = both,
	): Part => ({ at, ms, frames: [{ ...a, easing }, { ...b }] as Part["frames"] });

	// The icon.
	const svg = el.querySelector<SVGElement>(".window-mark");
	if (svg) {
		const table = parts(pace, svg.dataset.dot as Dot);
		for (const [name, part] of Object.entries(table))
			run(svg.querySelector("." + name), part, name);
	}
	// The colour says at once that something is wanted here. On the way back it
	// fades over the whole movement, from wherever it is.
	{
		const plain = { ink: "var(--ah-ink-2)", ground: "transparent", line: "inset 3px 0 transparent" };
		const blue = { ink: "var(--ah-turn)", ground: "var(--ah-turn-soft)", line: "inset 3px 0 var(--ah-turn)" };
		const a = now ?? (to ? plain : blue),
			b = to ? blue : plain;
		const [at, ms] = to ? pace.colour : [0, total * 0.8];
		const t = now ? 0 : at * k;
		for (const node of [el, copy])
			play("strip", node, [{ color: a.ink }, { color: b.ink }], t, ms * k, "colour");
		play(
			"strip",
			el,
			[
				{ backgroundColor: a.ground, boxShadow: a.line },
				{ backgroundColor: b.ground, boxShadow: b.line },
			],
			t,
			ms * k,
			"ground",
			ease,
			"::before",
		);
	}
	// Room. Both ends are known: the element stands in one of them already.
	const shift = (before: number, after: number, here = true): Part | undefined => {
		const d = (before - after) / scale;
		if (Math.abs(d) < 0.3) return;
		// From the calling place to the ordinary one. An element stands in the
		// one that its layout is for: the page's own in the new, a picture in the old.
		const span = to ? d : -d;
		const [a, b] = here === to ? [span, 0] : [0, -span];
		return simple(
			pace.room,
			{ transform: `translateY(${a}px)` },
			{ transform: `translateY(${b}px)` },
		);
	};
	const name = el.querySelector(".ah-nsp-name")!;
	run(el.querySelector(".ah-nsp-pic"), shift(old.pic, el.querySelector(".ah-nsp-pic")!.getBoundingClientRect().y), "room");
	if (!rows) {
		const y = name.getBoundingClientRect().y;
		run(name, shift(old.name, y), "room");
		if (!to) run(copy?.querySelector(".ah-nsp-name"), shift(old.name, y, false), "room");
	}
	neighbours(el).forEach((n, i) => {
		if (old.below[i] !== undefined)
			run(n, shift(old.below[i], n.getBoundingClientRect().y), "room");
	});
	const top = (old.rect.top - rect.top) / scale,
		bottom = (rect.bottom - old.rect.bottom) / scale;
	if (!rows && Math.abs(top) + Math.abs(bottom) > 0.3) {
		if (to) {
			// The new, larger box takes presses only where it is already drawn.
			const cut = (a: number, b: number) => ({
				clipPath: `inset(${a}px 0px ${b}px 0px round 0px var(--ah-r-md) var(--ah-r-md) 0px)`,
			});
			run(el, simple(pace.room, cut(top, bottom), cut(0, 0)), "box");
		} else
			run(
				el,
				simple(pace.room, { top: "0px", bottom: "0px" }, { top: `${top}px`, bottom: `${bottom}px` }),
				"box",
				"::before",
			);
	}
	// The label.
	const shown = { opacity: 1 },
		gone = { opacity: 0 };
	const word = calling?.querySelector(".wait-word .w");
	const typed = (root: Element | null | undefined, keys: Keys) => {
		root?.querySelectorAll(".letter").forEach((el, i) => run(el, keys.letter(i), "key"));
		root?.querySelectorAll(".caret").forEach((el, i) => run(el, keys.caret(i), "caret"));
	};
	if (rows) {
		// What stood there is gone before a caret or a letter takes its place.
		const at =
			"fade" in pace.word
				? pace.word.fade[0] + 60
				: (pace.caret?.from ?? pace.word.at);
		run(
			ordinary?.querySelector(".ah-nsp-state"),
			simple([Math.max(0, at - 180), 180], shown, gone, ease),
			"prior",
		);
	} else if (pace.name) {
		// The name is half erased on the way: it is one text with the word, and
		// the finished ordinary one waits behind it.
		const name = calling?.querySelector(".wait-name .w");
		typed(name, keyed(name?.querySelectorAll(".letter").length ?? 0, pace, pace.name));
		if (!to) {
			copy?.classList.add("whole");
			play("strip", el.querySelector(".ah-nsp-name"), [gone, gone], 0, total * k, "behind");
		}
	}
	if ("fade" in pace.word)
		run(
			word,
			simple(
				pace.word.fade,
				{ ...gone, transform: "translateY(-4px)" },
				{ ...shown, transform: "translateY(0px)" },
				ease,
			),
			"word",
		);
	else typed(word, keyed(n, pace, { type: pace.word }));
}

type Keys = { letter: (i: number) => Part | undefined; caret: (i: number) => Part | undefined };
/** The keys of one text of `n` strokes: erased from its end, typed, or both. */
function keyed(
	n: number,
	pace: Pace,
	{ erase, type }: { erase?: Typing; type?: Typing },
): Keys {
	// A letter and its caret count the same moment on clocks of different
	// lengths. Between two milliseconds no frame can fall on the seam of them.
	const keys = (t: Typing) => strokes(t, n).map((at) => at + 0.3);
	// A name of one key goes at the end of the erasing, not at its start.
	const away = erase ? (n > 1 ? keys(erase) : [erase.at + erase.ms]) : [],
		come = type ? keys(type) : [];
	// The caret stands at stop i, after i letters, from one moment to another.
	const stops = Array.from({ length: n + 1 }, () => [] as [number, number][]);
	if (pace.caret && n) {
		const first = pace.caret.from;
		if (erase)
			away.forEach((at, i) => stops[n - i].push([i ? away[i - 1] : first, at]));
		if (type) {
			// Under a name that was typed, the caret comes down from its end.
			const down = pace.name && !erase ? come[0] - newline : first;
			come.forEach((at, i) =>
				stops[i].push([i ? come[i - 1] : erase ? away[n - 1] : down, at]),
			);
			const last = come[n - 1];
			if (erase && !("fade" in pace.word)) stops[n].push([last, pace.word.at - newline]);
			else {
				let on = last;
				pace.caret.blink.forEach((ms, i) => {
					if (i % 2) on = last + ms;
					else stops[n].push([on, last + ms]);
				});
			}
		}
	}
	return {
		letter: (i) =>
			path(
				[0, { opacity: erase ? 1 : 0 }, hold],
				...(erase ? [[away[n - 1 - i], { opacity: 0 }, hold] as [number, Part["frames"][number], string]] : []),
				...(type ? [[come[i], { opacity: 1 }] as [number, Part["frames"][number]]] : []),
			),
		caret: (i) =>
			stops[i]?.length
				? path(
						[0, { opacity: 0 }, hold],
						...stops[i].flatMap(([on, off]): [number, Part["frames"][number], string][] => [
							[on, { opacity: 1 }, hold],
							[off, { opacity: 0 }, hold],
						]),
					)
				: undefined,
	};
}

// ---------------------------------------------------------------------------
// The row and the header: round 3's Siirto, with the icon finished.

const title = ".ah-agent-topline .ah-title-row";
const heads = [
	"[data-testid=rail-running] h2",
	".ah-quiet h2",
	".ah-quiet-pills",
	".ah-header-activity",
];
const selectors = [
	header,
	title,
	".sb-says",
	"[data-testid=rail-yours-empty]",
	...heads,
	...Array.from({ length: 7 }, (_, i) => row(i)),
];
export function snapshot() {
	const map = new Map<string, Before>();
	for (const key of selectors) {
		const node = q(key);
		if (node?.offsetWidth)
			map.set(key, {
				rect: node.getBoundingClientRect(),
				copy: node.cloneNode(true) as HTMLElement,
			});
	}
	return map;
}
const top = 200,
	duration = 310;
const fade = [{ opacity: 1 }, { opacity: 0 }];
const show = [...fade].reverse();

export function change(
	s: Scene,
	old: ReturnType<typeof snapshot>,
	oldButtons: ReturnType<typeof stripSnapshot>,
	moments: ReturnType<typeof moment>,
	from: number,
	to: number,
) {
	if (s.reduce || matchMedia("(prefers-reduced-motion:reduce)").matches)
		return;
	const swap = !!from && !!to;
	// Another request changes nothing in the button: a movement that is under
	// way goes on, and one that has ended does not start again.
	if (!swap && (s.place === "all" || s.place === "strip"))
		for (const el of buttons()) {
			const before = oldButtons.get(el);
			if (before) moveButton(s, paceOf(s), el, before, !!to, moments.get(el));
		}
	if (s.place === "strip") return;
	const root = q(".ah-app-shell")!,
		scale = root.getBoundingClientRect().width / root.offsetWidth;
	const drawer = q(".ah-mobile-open"),
		phone = !!root.closest("[data-phone]");
	const times = 1 / s.rate;
	const act = (
		group: Group,
		el: Element | null | undefined,
		frames: Keyframe[],
		start: number,
		ms: number,
		name: string,
	) => play(group, el, frames, start * times, ms * times, name);
	// Clip and translate pictures, not hit areas. Keyboard focus can expose
	// the real control at any time, even at frame zero.
	const after = snapshot();
	function picture(group: Group, key: string, until: number) {
		const node = q(key);
		if (!node?.offsetWidth) return null;
		const copy = ghost(group, after.get(key), node.parentElement);
		if (!copy) return node;
		act(group, node, [{ opacity: 0 }, { opacity: 0 }], 0, until, "target");
		return copy;
	}
	function slide(group: Group, el: HTMLElement | null, t: number) {
		if (el?.offsetWidth)
			act(
				group,
				el,
				[
					{ opacity: 0, transform: "translateX(18px)" },
					{ opacity: 1, transform: "none" },
				],
				t,
				duration,
				"slide",
			);
	}
	function depart(group: Group, el: HTMLElement | undefined) {
		act(
			group,
			el,
			[{ opacity: 1 }, { opacity: 0, transform: "translateY(-8px)" }],
			0,
			190,
			"leave",
		);
	}
	function shift(group: Group, key: string, t: number, ms: number, node = q(key)) {
		const before = old.get(key);
		if (!node || !before) return;
		const r = node.getBoundingClientRect(),
			x = (before.rect.x - r.x) / scale,
			y = (before.rect.y - r.y) / scale;
		if (Math.abs(x) + Math.abs(y) > 0.5)
			act(
				group,
				node,
				[{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }],
				t,
				ms,
				"shift",
			);
	}
	const visible = (place: string) => s.place === "all" || s.place === place;
	if (visible("header") && !drawer && !swap) {
		const bar = q(".ah-agent-topline");
		const delay = to ? top : 0;
		const name = q(title);
		if (
			name &&
			Math.abs(
				(old.get(title)?.rect.width ?? 0) - name.getBoundingClientRect().width,
			) > 1
		) {
			const prior = ghost("header", old.get(title), bar);
			// Wipe only the changing end of the name on one-line headers.
			if (!phone && prior) {
				const diff = Math.abs(prior.offsetWidth - name.offsetWidth);
				const cut = (width: number) => `inset(0 ${width}px 0 0)`;
				act(
					"header",
					prior,
					[
						{ clipPath: cut(0) },
						{ clipPath: cut(to ? diff + 32 : 32), opacity: 0 },
					],
					delay,
					230,
					"shorten",
				);
				act(
					"header",
					name,
					[{ clipPath: cut(to ? 32 : diff + 32) }, { clipPath: cut(0) }],
					delay + 80,
					200,
					"title",
				);
			} else {
				act("header", prior, fade, delay, 160, "shorten");
				act("header", name, show, delay + 50, 160, "title");
			}
		}
		shift("header", ".ah-header-activity", delay, 260);
		if (to) slide("header", picture("header", header, top + 60 + duration), top + 60);
		else depart("header", ghost("header", old.get(header), bar));
	}
	if (
		visible("header") &&
		!drawer &&
		s.page &&
		!(to ? q(header)?.offsetWidth : old.has(header))
	) {
		// In the full-page viewer, use its existing request rather than a fourth mark.
		if (to) slide("header", q(".sb-says"), 0);
		else
			depart(
				"header",
				ghost("header", old.get(".sb-says"), q(".sb-frame")?.parentElement ?? null),
			);
	}
	if (!visible("row") || (phone && !drawer)) return;
	const empty = "[data-testid=rail-yours-empty]";
	if (to && !from) {
		act(
			"row",
			ghost("row", old.get(empty), q("[data-testid=rail-yours] h2")),
			fade,
			0,
			120,
			"empty",
		);
		if (old.has(empty))
			act("row", q("[data-testid=rail-yours-count]"), show, 100, 150, "count");
	}
	if (!to) act("row", q(empty), show, 90, 150, "empty");
	for (const key of heads.slice(0, -1)) shift("row", key, 0, 280);
	for (let i = 0; i < 7; i++) {
		const key = row(i),
			node = q(key);
		if (!node) {
			if (i === from)
				depart("row", ghost("row", old.get(key), q("[data-testid=rail-yours]")));
			continue;
		}
		if (i === 0 || (i !== from && i !== to)) {
			shift("row", key, 0, 280);
			continue;
		}
		const arriving = i === to;
		const oldRow = ghost("row", old.get(key), node.parentElement);
		if (!arriving && !oldRow) continue;
		const durationRow = arriving ? 530 : 305;
		const flying = picture("row", key, durationRow) ?? node;
		const badge = flying.querySelector<HTMLElement>(".sb-rowmark");
		// The mark can finish later than the row itself.
		if (flying !== node) {
			flying.classList.add("flying");
			act(
				"row",
				flying,
				[{ visibility: "visible" }, { visibility: "visible" }],
				0,
				durationRow,
				"flight",
			);
		}
		shift("row", key, 0, arriving ? 440 : 300, flying);
		act("row", oldRow, fade, 0, 90, "lift");
		if (arriving) slide("row", badge, 220);
	}
}
