import { useLayoutEffect, useRef } from "react";
import type { Scene } from "./model";
import type { Pace } from "./pace";

// The form and the change are one table. A part's first frame is the ordinary
// window, its last frame the calling one; a still icon is drawn from the same
// two frames, so reduced motion and the end of the movement cannot differ.
type Look = Keyframe & React.CSSProperties;
export type Part = {
	at: number;
	ms: number;
	/** Where the scaling happens, in the 24 × 24 drawing. */
	origin?: string;
	/** Each frame's easing leads to the next one. */
	frames: Look[];
};
export type Dot = "agent" | "person" | undefined;

export const ease = "cubic-bezier(.22,.7,.25,1)";
export const fall = "cubic-bezier(.5,0,.8,.5)";
export const both = "cubic-bezier(.6,0,.3,1)";
// The product's dot of a running browser, in this drawing: 8 px across at the
// lower right corner of a 20 px picture.
const dotAt = [22.8, 21.6] as const,
	dotR = 4.8;
const move = (x: number, y: number) => `translate(${x}px,${y}px)`;
const settle = 90;

/** Frames given at their own moments. Two equal ones in a row are a pause. */
export function path(...list: [t: number, look: Look, easing?: string][]): Part {
	const at = list[0][0],
		ms = list[list.length - 1][0] - at;
	return {
		at,
		ms,
		frames: list.map(([t, look, easing = "linear"]) => ({
			...look,
			offset: (t - at) / ms,
			easing,
		})),
	};
}

export function parts(p: Pace, dot: Dot): Record<string, Part> {
	const [right, left] = p.roll,
		[first, second] = p.drop;
	const over = (s: readonly [number, number]) => s[0] + s[1];
	const simple = (
		[at, ms]: readonly [number, number],
		from: Look,
		to: Look,
		easing = both,
		origin?: string,
	): Part => ({
		at,
		ms,
		origin,
		frames: [
			{ ...from, easing },
			{ ...to },
		],
	});
	const small = { strokeWidth: 1.8 },
		full = { strokeWidth: 2.8 },
		round = { strokeDasharray: "0.01 9" };
	return {
		run: simple(
			[p.colour[0], Math.min(200, p.colour[1])],
			{ transform: `scale(${dot ? 1 : 0})` },
			{ transform: "scale(0)" },
			ease,
			`${dotAt[0]}px ${dotAt[1]}px`,
		),
		window: simple(
			p.grow,
			{ transform: "scale(1)" },
			{ transform: "scale(1.13)" },
			both,
			"12px 12px",
		),
		bar: simple(
			p.bar,
			{ transform: "translateY(0px)" },
			{ transform: "translateY(-1.3px)" },
		),
		// The right dot leads and stays a dot; the left one lands above it and
		// stands up. Both roll to the middle of the bar before they drop.
		point: path(
			[right[0], { transform: move(-3, -10.7), ...small }, both],
			[over(right), { transform: move(0, -10.9), ...small }],
			[first[0], { transform: move(0, -10.9), ...small }, fall],
			[over(first), { transform: move(0, 0.5), ...full }, ease],
			[over(first) + settle, { transform: move(0, 0), ...full }],
		),
		stem: path(
			[left[0], { transform: move(-5.8, -7), ...small, ...round }, both],
			[over(left), { transform: move(0, -7.2), ...small, ...round }],
			[second[0], { transform: move(0, -7.2), ...small, ...round }, fall],
			[over(second), { transform: move(0, 0.3), ...full, ...round }, ease],
			[
				p.stand[0] + p.stand[1] * 0.58,
				{ transform: move(0, 0), ...full, strokeDasharray: "3.5 9" },
				both,
			],
			[
				over(p.stand),
				{ transform: move(0, 0), ...full, strokeDasharray: "2.9 9" },
			],
		),
	};
}

export function WindowMark({
	pace,
	waiting,
	dot,
	size = 20,
}: {
	pace: Pace;
	waiting: boolean;
	dot?: Dot;
	size?: number;
}) {
	const table = parts(pace, dot);
	const at = (name: string) => {
		const { frames, origin } = table[name];
		const { easing, offset, ...style } =
			frames[waiting ? frames.length - 1 : 0];
		return { className: name, style: { ...style, transformOrigin: origin } };
	};
	return (
		<svg
			className="window-mark"
			data-wait={waiting || undefined}
			data-dot={dot}
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<g {...at("window")}>
				<rect x="3" y="4.5" width="18" height="15" rx="2.5" />
				<path {...at("bar")} d="M3 9.5h18" />
			</g>
			<path {...at("stem")} d="M12 14v-4" />
			<path {...at("point")} d="M12 17.7h.01" />
			<g {...at("run")} stroke="none">
				<circle className="halo" cx={dotAt[0]} cy={dotAt[1]} r={dotR + 2.4} />
				<circle className="light" cx={dotAt[0]} cy={dotAt[1]} r={dotR} />
			</g>
		</svg>
	);
}

// Production renders the flag internally, without an icon slot. Populate only
// those slots, including ones mounted later when opening the phone drawer.
export function MarkSlots({
	s,
	dot,
	pace,
}: {
	s: Scene;
	dot: Dot;
	pace: Pace;
}) {
	const template = useRef<HTMLSpanElement>(null);
	// Another request is the same wait for the button: its icon stays, with
	// whatever movement it is in.
	const waiting = !!s.waits.length;
	useLayoutEffect(() => {
		const root = template.current!.parentElement!;
		const fill = () => {
			for (const slot of root.querySelectorAll(
				".sb-wait-flag:not(.ghost *, .ghost)",
			))
				if (!slot.querySelector(".window-mark"))
					slot.prepend(template.current!.firstElementChild!.cloneNode(true));
		};
		fill();
		const observer = new MutationObserver(fill);
		observer.observe(root, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
			root
				.querySelectorAll(".sb-wait-flag .window-mark")
				.forEach((el) => el.remove());
		};
	}, [waiting, dot, pace]);
	return (
		<span hidden ref={template}>
			<WindowMark pace={pace} waiting size={16} dot={dot} />
		</span>
	);
}
