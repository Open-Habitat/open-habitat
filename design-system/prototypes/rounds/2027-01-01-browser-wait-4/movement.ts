import type { Scene } from "./model";
import { ease, parts, type Dot, type Part } from "./icon";

export const strip = "[data-testid=place-browser]",
	header = ".sb-wait-header",
	row = (i: number) => `[data-testid=agent-item-${i}]`;
export const q = (sel: string) =>
	document.querySelector<HTMLElement>(".product " + sel);
const active = new Set<Animation>();
export function stop() {
	for (const a of active) a.cancel();
	active.clear();
	document.querySelectorAll(".ghost").forEach((el) => el.remove());
}
export function seek(ms: number) {
	for (const a of active) {
		a.pause();
		a.currentTime = ms;
	}
}
// The way back runs all parts at once, straight to the ordinary window. Only a
// part that travels keeps its path; a bounce belongs to an arrival.
function back({ frames, path }: Part) {
	return (path ? frames : [frames[0], frames[frames.length - 1]])
		.map(({ easing, offset, ...look }, i) => ({
			...look,
			offset: 1 - (typeof offset === "number" ? offset : i ? 1 : 0),
		}))
		.reverse();
}
const title = ".ah-agent-topline .ah-title-row";
const below = ["resources", "search", "server"].map(
	(id) => `[data-testid=place-${id}]`,
);
const heads = [
	"[data-testid=rail-running] h2",
	".ah-quiet h2",
	".ah-quiet-pills",
	".ah-header-activity",
];
const selectors = [
	strip,
	strip + " .ah-nsp-pic",
	header,
	title,
	".sb-says",
	"[data-testid=rail-yours-empty]",
	...heads,
	...below,
	...Array.from({ length: 7 }, (_, i) => row(i)),
];
export function snapshot() {
	const map = new Map<string, { rect: DOMRect; copy: HTMLElement }>();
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

export function change(
	s: Scene,
	old: ReturnType<typeof snapshot>,
	from: number,
	to: number,
) {
	if (
		s.now ||
		s.reduce ||
		matchMedia("(prefers-reduced-motion:reduce)").matches
	)
		return;
	const root = q(".ah-app-shell")!,
		scale = root.getBoundingClientRect().width / root.offsetWidth;
	const drawer = q(".ah-mobile-open"),
		phone = !!root.closest("[data-phone]");
	const visible = (place: string) =>
		(s.place === "all" || s.place === place) &&
		(place === "header" ? !drawer : !phone || !!drawer);
	const times = s.slow ? 4 : 1;
	// Backwards fill keeps the real, already live destination under the picture.
	function play(
		el: Element | null | undefined,
		frames: Keyframe[],
		start: number,
		duration: number,
		name: string,
		easing = ease,
	) {
		if (!el) return;
		const a = el.animate(frames, {
			id: "wait-" + name,
			delay: start * times,
			duration: duration * times,
			fill: el.classList.contains("ghost") ? "both" : "backwards",
			easing,
		});
		active.add(a);
		a.onfinish = () => {
			active.delete(a);
			if (
				el.classList.contains("ghost") &&
				(!el.classList.contains("flying") || name === "flight")
			)
				el.remove();
		};
	}
	function ghost(key: string, parent: HTMLElement | null, source = old) {
		const before = source.get(key);
		if (!before || !parent) return;
		const { copy, rect } = before;
		copy.inert = true;
		copy.setAttribute("aria-hidden", "true");
		copy.classList.add("ghost");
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
		const box = base.getBoundingClientRect();
		Object.assign(copy.style, {
			left: (rect.x - box.x) / scale + base.scrollLeft - base.clientLeft + "px",
			top: (rect.y - box.y) / scale + base.scrollTop - base.clientTop + "px",
			width: rect.width / scale + "px",
			height: rect.height / scale + "px",
		});
		return copy;
	}
	// Clip and translate pictures, not hit areas. Keyboard focus can expose
	// the real control at any time, even at frame zero.
	const after = snapshot();
	function picture(key: string, until: number) {
		const node = q(key);
		if (!node?.offsetWidth) return null;
		const copy = ghost(key, node.parentElement, after);
		if (!copy) return node;
		play(node, [{ opacity: 0 }, { opacity: 0 }], 0, until, "target");
		return copy;
	}
	const edge = 110,
		list = 0,
		top = 200,
		duration = 310;
	const swap = !!from && !!to;
	function slide(el: HTMLElement | null, t: number) {
		if (el?.offsetWidth)
			play(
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
	const fade = [{ opacity: 1 }, { opacity: 0 }];
	function depart(el: HTMLElement | undefined, t = 0) {
		play(
			el,
			[{ opacity: 1 }, { opacity: 0, transform: "translateY(-8px)" }],
			t,
			190,
			"leave",
		);
	}
	function morph(root: Element, t: number) {
		const svg = root.querySelector<SVGElement>(".window-mark") ?? root;
		const table = parts(s.v, (svg as SVGElement).dataset.dot as Dot);
		for (const [name, part] of Object.entries(table))
			play(
				svg.querySelector("." + name),
				to ? part.frames : back(part),
				to ? t + part.at : 0,
				to ? part.ms : 200,
				name,
				// The frames carry their own easing.
				to ? "linear" : part.path ? "ease-in-out" : ease,
			);
		const box = root.closest(".sample,.ah-nsp-place");
		const paint = [
			{ backgroundColor: "transparent", color: "var(--ah-ink-2)" },
			{ backgroundColor: "var(--ah-turn-soft)", color: "var(--ah-turn)" },
		];
		if (box?.matches(".ah-nsp-place")) {
			Object.assign(paint[0], { boxShadow: "inset 3px 0 transparent" });
			Object.assign(paint[1], { boxShadow: "inset 3px 0 var(--ah-turn)" });
		}
		play(box, to ? paint : paint.reverse(), t, to ? 220 : 200, "colour");
	}
	if (s.place === "icon") {
		if (!swap)
			document
				.querySelectorAll(".samples .window-mark")
				.forEach((el) => morph(el, 0));
		return;
	}
	function shift(key: string, t: number, ms: number, node = q(key)) {
		const before = old.get(key);
		if (!node || !before) return;
		const r = node.getBoundingClientRect(),
			x = (before.rect.x - r.x) / scale,
			y = (before.rect.y - r.y) / scale;
		if (Math.abs(x) + Math.abs(y) > 0.5)
			play(
				node,
				[{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }],
				t,
				ms,
				"room",
			);
	}
	if (visible("strip") && !swap) {
		const el = q(strip);
		const t = to ? edge : 0;
		if (el) {
			const prior = ghost(strip, el.parentElement);
			prior?.classList.add("old-label");
			play(prior, fade, t, 110, "prior");
			morph(el, t);
			shift(strip + " .ah-nsp-pic", t, 220);
			for (const label of el.querySelectorAll(
				".ah-nsp-name,.ah-nsp-state,.ah-nsp-dot",
			))
				play(label, [...fade].reverse(), t, 180, "label");
		}
		for (const key of below) shift(key, t, 280);
	}
	if (visible("header") && !swap) {
		const bar = q(".ah-agent-topline");
		const delay = to ? top : 0;
		const name = q(title);
		if (
			name &&
			Math.abs(
				(old.get(title)?.rect.width ?? 0) - name.getBoundingClientRect().width,
			) > 1
		) {
			const prior = ghost(title, bar);
			// Wipe only the changing end of the name on one-line headers.
			if (!phone && prior) {
				const diff = Math.abs(prior.offsetWidth - name.offsetWidth);
				const cut = (width: number) => `inset(0 ${width}px 0 0)`;
				play(
					prior,
					[
						{ clipPath: cut(0) },
						{ clipPath: cut(to ? diff + 32 : 32), opacity: 0 },
					],
					delay,
					230,
					"shorten",
				);
				play(
					name,
					[{ clipPath: cut(to ? 32 : diff + 32) }, { clipPath: cut(0) }],
					delay + 80,
					200,
					"title",
				);
			} else {
				play(prior, fade, delay, 160, "shorten");
				play(name, [...fade].reverse(), delay + 50, 160, "title");
			}
		}
		shift(".ah-header-activity", delay, 260);
		if (to) slide(picture(header, top + 60 + duration), top + 60);
		else depart(ghost(header, bar));
	}
	if (
		visible("header") &&
		s.page &&
		!(to ? q(header)?.offsetWidth : old.has(header))
	) {
		// In the full-page viewer, use its existing request rather than a fourth flag.
		if (to) slide(q(".sb-says"), 0);
		else depart(ghost(".sb-says", q(".sb-frame")?.parentElement ?? null));
	}
	if (!visible("row")) return;
	const delay = to ? list : 0;
	const empty = "[data-testid=rail-yours-empty]";
	if (to && !from)
		play(
			ghost(empty, q("[data-testid=rail-yours] h2")),
			fade,
			delay,
			120,
			"empty",
		);
	if (to && !from && old.has(empty))
		play(
			q("[data-testid=rail-yours-count]"),
			[...fade].reverse(),
			delay + 100,
			150,
			"count",
		);
	if (!to) play(q(empty), [...fade].reverse(), 90, 150, "empty");
	for (const key of heads.slice(0, -1)) shift(key, delay, 280);
	for (let i = 0; i < 7; i++) {
		const key = row(i),
			node = q(key);
		if (!node) {
			if (i === from) depart(ghost(key, q("[data-testid=rail-yours]")));
			continue;
		}
		if (i === 0 || (i !== from && i !== to)) {
			shift(key, delay, 280);
			continue;
		}
		const arriving = i === to;
		const t = arriving ? delay : 0;
		const oldRow = ghost(key, node.parentElement);
		if (!arriving && !oldRow) continue;
		const durationRow = arriving ? 530 : 305;
		const flying = picture(key, t + durationRow) ?? node;
		const badge = flying.querySelector<HTMLElement>(".sb-rowmark");
		// The mark can finish later than the row itself.
		if (flying !== node) {
			flying.classList.add("flying");
			play(
				flying,
				[{ visibility: "visible" }, { visibility: "visible" }],
				0,
				t + durationRow,
				"flight",
			);
		}
		shift(key, t, arriving ? 440 : 300, flying);
		play(oldRow, fade, t, 90, "lift");
		if (arriving) slide(badge, t + 220);
	}
}
