import type { Scene } from "./model";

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
	) {
		if (!el) return;
		const a = el.animate(frames, {
			id: "wait-" + name,
			delay: start * times,
			duration: duration * times,
			fill: el.classList.contains("ghost") ? "both" : "backwards",
			easing:
				name === "line" || name === "ink"
					? "linear"
					: "cubic-bezier(.22,.7,.25,1)",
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
	const [edge, list, top] =
		s.v === 1 ? [0, 90, 180] : s.v === 2 ? [110, 0, 200] : [0, 0, 0];
	const swap = !!from && !!to;
	const duration = s.v === 1 ? 490 : s.v === 2 ? 310 : 520;
	function flag(el: HTMLElement | null, t: number) {
		if (!el?.offsetWidth) return;
		const svg = el.querySelector(".sb-wait-flag svg");
		if (s.v === 1) {
			// Draw the existing three-pixel border first; reveal the rest from it.
			const line = "inset(0 calc(100% - 3px) 0 0)";
			play(
				el,
				[
					{ clipPath: "inset(100% calc(100% - 3px) 0 0)" },
					{ clipPath: line, offset: 0.34, easing: "ease-out" },
					{ clipPath: "inset(0 0 0 0)" },
				],
				t,
				490,
				"line",
			);
		} else if (s.v === 2) {
			const button = el.matches(".ah-nsp-place");
			play(
				el,
				[
					{
						opacity: 0,
						transform: button ? "translateY(12px)" : "translateX(18px)",
					},
					{ opacity: 1, transform: "none" },
				],
				t,
				310,
				"slide",
			);
		} else {
			const center = svg?.getBoundingClientRect(),
				rect = el.getBoundingClientRect();
			const x = center ? (center.x + center.width / 2 - rect.x) / scale : 12;
			play(
				el,
				[
					{ clipPath: `circle(0px at ${x}px 50%)` },
					{
						clipPath: `circle(14px at ${x}px 50%)`,
						offset: 0.4,
						easing: "ease-out",
					},
					{
						clipPath: `circle(${el.offsetWidth + el.offsetHeight}px at ${x}px 50%)`,
					},
				],
				t,
				520,
				"ink",
			);
			play(
				svg,
				[
					{ transform: "scale(.3)" },
					{ transform: "scale(1.32)", offset: 0.65 },
					{ transform: "scale(1)" },
				],
				t,
				270,
				"stamp",
			);
		}
	}
	const fade = [{ opacity: 1 }, { opacity: 0 }];
	function depart(el: HTMLElement | undefined, t = 0) {
		const end =
			s.v === 1
				? { clipPath: "inset(0 100% 0 0)" }
				: s.v === 2
					? { transform: "translateY(-8px)" }
					: { transform: "scale(.7)" };
		play(el, [{ opacity: 1 }, { opacity: 0, ...end }], t, 190, "leave");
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
		depart(ghost(strip, el?.parentElement ?? null), to ? edge : 0);
		for (const key of below) shift(key, to ? edge : 0, 280);
		if (to) flag(picture(strip, edge + duration), edge);
		else play(el, [...fade].reverse(), 40, 170, "grey");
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
		if (to) flag(picture(header, top + 60 + duration), top + 60);
		else depart(ghost(header, bar));
	}
	if (
		visible("header") &&
		s.page &&
		!(to ? q(header)?.offsetWidth : old.has(header))
	) {
		// In the full-page viewer, use its existing request rather than a fourth flag.
		if (to) flag(q(".sb-says"), 0);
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
		const durationRow = arriving ? (s.v === 2 ? 530 : 100 + duration) : 305;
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
		if (s.v === 2) {
			// Keep the title legible in transit; only its status changes.
			shift(key, t, arriving ? 440 : 300, flying);
			play(oldRow, fade, t, 90, "lift");
			if (arriving) flag(badge, t + 220);
		} else {
			const inset = s.v === 1 ? "inset(0 0 0 100%)" : "inset(50% 0 50% 0)";
			play(
				oldRow,
				[
					{ opacity: 1, clipPath: "inset(0)" },
					{ opacity: 0, clipPath: inset },
				],
				t,
				175,
				"out",
			);
			play(
				flying,
				[
					{ opacity: 0, clipPath: inset },
					{ opacity: 1, clipPath: "inset(0)" },
				],
				t + 105,
				arriving ? 310 : 200,
				"in",
			);
			if (arriving) flag(badge, t + 100);
		}
	}
}
