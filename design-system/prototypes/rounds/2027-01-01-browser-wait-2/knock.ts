import type { Scene } from "./model";

// Snapshot the visible route at arrival. Opening the menu, moving a row or
// closing the browser later must not replay a pending request.
export function knock(s: Scene) {
	const motion = matchMedia("(prefers-reduced-motion: reduce)");
	if (motion.matches || s.reduce || !s.pulse || !s.waits.length) return;
	const product = document.querySelector(".product")!;
	const bounds = product.getBoundingClientRect();
	function visible(selector: string) {
		const el = product.querySelector<HTMLElement>(selector);
		if (!el || el.closest("[inert]") || !el.checkVisibility()) return;
		const box = el.getBoundingClientRect();
		if (
			box.width &&
			box.height &&
			box.left >= bounds.left - 1 &&
			box.right <= bounds.right + 1 &&
			box.top >= bounds.top &&
			box.bottom <= bounds.bottom &&
			el.contains(
				document.elementFromPoint(
					box.x + box.width / 2,
					box.y + box.height / 2,
				),
			)
		)
			return el;
	}
	const second = s.waits.length > 1;
	const strip = visible(".ah-nsp-place:has(.knock)");
	const row = visible(
		`a[href="/c/${s.waits.at(-1)}"] .sb-rowmark[data-state=ask]`,
	);
	const head = visible(".door") ?? visible(".here");
	const route = [strip, row, head].filter((el): el is HTMLElement => !!el);
	const animations: Animation[] = [];
	function play(
		el: Element,
		id: string,
		frames: Keyframe[],
		delay: number,
		duration: number,
		iterations = 1,
	) {
		const a = el.animate(frames, {
			id: `wait-${id}`,
			delay,
			duration,
			iterations,
			easing: id === "land" ? "ease-out" : "linear",
			fill: id === "land" ? "backwards" : "none",
		});
		a.playbackRate = s.slow ? 0.25 : 1;
		animations.push(a);
	}
	function swing(el: Element, delay: number, iterations: number) {
		play(
			el.querySelector("svg")!,
			"swing",
			[
				{ transform: "none", easing: "ease-out" },
				{
					offset: 0.36,
					transform: "translateY(-3px) rotate(-13deg) scale(1.13)",
					easing: "ease-in",
				},
				{ offset: 0.68, transform: "rotate(8deg)", easing: "ease-out" },
				{ transform: "none" },
			],
			delay,
			280,
			iterations,
		);
	}
	for (const el of route) {
		if (second && el !== row) continue;
		play(
			el === strip ? el.querySelector(".knock")! : el,
			"land",
			[{ transform: "translateX(-9px)" }, { transform: "none" }],
			el === row ? 90 : el.matches(".door") ? 180 : 0,
			240,
		);
	}
	if (!s.now) {
		const targets =
			second && route.length > 1 ? route.filter((el) => el !== strip) : route;
		if (s.v === 1) {
			for (const el of targets) swing(el, 440, 2);
		} else if (s.v === 2) {
			for (const el of targets)
				play(
					el,
					"edge",
					[
						{ transform: "none", easing: "ease-out" },
						{ offset: 0.4, transform: "translateX(6px)", easing: "ease-in" },
						{ offset: 0.7, transform: "none" },
						{ transform: "none" },
					],
					440,
					250,
					2,
				);
		} else if (s.v === 3) {
			route.forEach((el, i) => swing(el, 440 + 220 * i, 1));
		} else if (head || row || strip) {
			play(
				(head ?? row ?? strip)!,
				"near",
				[
					{ boxShadow: "inset 0 0 var(--ah-turn)", easing: "ease-in" },
					{
						offset: 0.3,
						boxShadow: "inset 5px 0 var(--ah-turn)",
						easing: "ease-out",
					},
					{ boxShadow: "inset 0 0 var(--ah-turn)" },
				],
				440,
				260,
				2,
			);
		}
	}
	function cancel() {
		animations.forEach((a) => a.cancel());
		motion.removeEventListener("change", cancel);
	}
	motion.addEventListener("change", cancel);
	return cancel;
}
