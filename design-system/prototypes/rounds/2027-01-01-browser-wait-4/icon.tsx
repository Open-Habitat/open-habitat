import { useLayoutEffect, useRef } from "react";
import { Icon } from "../../../../web/src/components/Icon";
import { BrowserWaitFlag } from "../../../../web/src/components/BrowserWaitFlag";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import type { Scene } from "./model";

// The form and the change are one table. A part's first frame is the ordinary
// window, its last frame the calling one; a still icon is drawn from the same
// two frames, so reduced motion and the end of the movement cannot differ.
type Look = Keyframe & React.CSSProperties;
export type Part = {
	at: number;
	ms: number;
	/** Where the scaling or turning happens, in the 24 × 24 drawing. */
	origin?: string;
	frames: Look[];
	/** The frames are a path, which the way back follows too. */
	path?: true;
};
export type Dot = "agent" | "person" | undefined;

export const ease = "cubic-bezier(.22,.7,.25,1)";
const ground = "var(--ah-turn-soft)";
const out = ease,
	fall = "cubic-bezier(.5,0,.8,.5)",
	both = "cubic-bezier(.6,0,.3,1)";
// The product's dot of a running browser, in this drawing: 8 px across at the
// lower right corner of a 20 px picture.
const dotAt = [22.8, 21.6] as const,
	dotR = 4.8;
const move = (x: number, y: number, scale = 1) =>
	`translate(${x}px,${y}px) scale(${scale})`;

export function parts(v: number, dot: Dot): Record<string, Part> {
	// The gap around the dot keeps the colour of whatever is behind it.
	const halo: Part = {
		at: 0,
		ms: 220,
		frames: [
			{ fill: "var(--ah-rail)", easing: out },
			{ fill: ground },
		],
	};
	const gone: Part = {
		at: 0,
		ms: 110,
		origin: `${dotAt[0]}px ${dotAt[1]}px`,
		frames: [
			{ transform: `scale(${dot ? 1 : 0})`, easing: out },
			{ transform: "scale(0)" },
		],
	};
	const step: Part = {
		at: 0,
		ms: 200,
		origin: "12px 12px",
		frames: [
			{ transform: "scale(1)", easing: both },
			{ transform: "scale(1.13)" },
		],
	};
	if (v === 1)
		return {
			halo,
			run: gone,
			window: step,
			bar: {
				at: 150,
				ms: 150,
				frames: [
					{ transform: "translateY(0px)", easing: both },
					{ transform: "translateY(-1.3px)" },
				],
			},
			// The right dot leads and stays a dot; the left one lands on top of it
			// and stands up. Both roll to the middle of the bar before they drop.
			point: {
				at: 30,
				ms: 250,
				path: true,
				frames: [
					{ transform: move(-3, -10.7), strokeWidth: 1.8, easing: both },
					{
						transform: move(0, -10.9),
						strokeWidth: 1.8,
						offset: 0.4,
						easing: fall,
					},
					{
						transform: move(0, 0.5),
						strokeWidth: 2.8,
						offset: 0.82,
						easing: out,
					},
					{ transform: move(0, 0), strokeWidth: 2.8 },
				],
			},
			stem: {
				at: 90,
				ms: 330,
				path: true,
				frames: [
					{
						transform: move(-5.8, -7),
						strokeWidth: 1.8,
						strokeDasharray: "0.01 9",
						easing: both,
					},
					{
						transform: move(0, -7.2),
						strokeWidth: 1.8,
						strokeDasharray: "0.01 9",
						offset: 0.34,
						easing: fall,
					},
					{
						transform: move(0, 0.3),
						strokeWidth: 2.8,
						strokeDasharray: "0.01 9",
						offset: 0.62,
						easing: out,
					},
					{
						transform: move(0, 0),
						strokeWidth: 2.8,
						strokeDasharray: "3.5 9",
						offset: 0.84,
						easing: out,
					},
					{
						transform: move(0, 0),
						strokeWidth: 2.8,
						strokeDasharray: "2.9 9",
					},
				],
			},
		};
	if (v === 2)
		return {
			halo,
			run: gone,
			window: step,
			fill: {
				at: 0,
				ms: 110,
				frames: [{ opacity: 0 }, { opacity: 1 }],
			},
			dots: {
				at: 0,
				ms: 110,
				frames: [{ stroke: "currentColor" }, { stroke: ground }],
			},
			gap: {
				at: 60,
				ms: 110,
				frames: [{ opacity: 0 }, { opacity: 1 }],
			},
			blind: {
				at: 70,
				ms: 210,
				origin: "12px 8.6px",
				frames: [
					{ transform: "scaleY(0)", easing: both },
					{ transform: "scaleY(1)" },
				],
			},
			stem: {
				at: 190,
				ms: 130,
				frames: [
					{ strokeDasharray: "0 9", opacity: 0 },
					{ strokeDasharray: "0.01 9", opacity: 1, offset: 0.1 },
					{ strokeDasharray: "2.9 9", opacity: 1 },
				],
			},
			point: {
				at: 290,
				ms: 150,
				origin: "12px 17.5px",
				frames: [
					{ transform: "scale(0)", easing: out },
					{ transform: "scale(1.25)", offset: 0.6, easing: both },
					{ transform: "scale(1)" },
				],
			},
		};
	if (v === 3)
		return {
			halo,
			disc: {
				at: 0,
				ms: 300,
				origin: "17.6px 16.6px",
				frames: [
					{
						transform: move(
							dotAt[0] - 17.6,
							dotAt[1] - 16.6,
							dot ? dotR / 6.6 : 0,
						),
						color: dot === "person" ? "var(--ah-ink)" : "var(--ah-ok)",
						easing: both,
					},
					{
						transform: move(0, 0, 1.2),
						color: "var(--ah-turn)",
						offset: 0.62,
						easing: both,
					},
					{ transform: move(0, 0, 1), color: "var(--ah-turn)" },
				],
			},
			sign: {
				at: 110,
				ms: 190,
				origin: "17.6px 16.6px",
				frames: [
					{ transform: "scale(0)", easing: out },
					{ transform: "scale(1.15)", offset: 0.65, easing: both },
					{ transform: "scale(1)" },
				],
			},
		};
	return {
		halo,
		run: gone,
		// The window makes room, and gives way a little under the finger.
		window: {
			at: 0,
			ms: 420,
			frames: [
				{ transform: move(0, 0), easing: out },
				{ transform: move(-1, -2), offset: 0.45, easing: both },
				{ transform: move(-0.7, -1.3), offset: 0.64, easing: both },
				{ transform: move(-1, -2) },
			],
		},
		hand: {
			at: 30,
			ms: 390,
			origin: "12px 11px",
			frames: [
				{ transform: move(4, 9), opacity: 0, easing: out },
				{ transform: move(1, 2.2), opacity: 1, offset: 0.3, easing: out },
				{ transform: move(0, 0), opacity: 1, offset: 0.45, easing: both },
				{ transform: move(0, 0.4, 0.88), opacity: 1, offset: 0.64, easing: both },
				{ transform: move(0, 0), opacity: 1 },
			],
		},
	};
}

const sign = { strokeWidth: 2.8 };
// The index finger is long and the other three are only knuckles: that much
// survives at 16 px.
const hand =
	"M10.3 12.3a1.75 1.75 0 0 1 3.5 0v3.1a1.3 1.3 0 0 1 2.5.3a1.3 1.3 0 0 1 2.5.5a1.25 1.25 0 0 1 2.4.6v2.9q0 1.7-.7 3.1l-.6 1.2h-7.2l-.6-1q-.5-.8-1.4-1.6l-3.1-2.8a1.5 1.5 0 0 1 1.9-2.3l.8.6Z";

export function WindowMark({
	v,
	waiting,
	dot,
	size = 20,
}: {
	v: number;
	waiting: boolean;
	dot?: Dot;
	size?: number;
}) {
	const table = parts(v, dot);
	const at = (name: string) => {
		const { frames, origin } = table[name];
		const { easing, offset, ...style } =
			frames[waiting ? frames.length - 1 : 0];
		return { className: name, style: { ...style, transformOrigin: origin } };
	};
	const frame = <rect x="3" y="4.5" width="18" height="15" rx="2.5" />;
	const title = <path d="M3 9.5h18M6.2 7h.01M9 7h.01" />;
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
			{v === 1 ? (
				<>
					<g {...at("window")}>
						{frame}
						<path {...at("bar")} d="M3 9.5h18" />
					</g>
					<path {...at("stem")} d="M12 14v-4" />
					<path {...at("point")} d="M12 17.7h.01" />
				</>
			) : v === 2 ? (
				<>
					<g {...at("window")}>
						{frame}
						<path d="M3 9.5h18" />
						<path
							{...at("fill")}
							fill="currentColor"
							stroke="none"
							d="M3 9.5V7A2.5 2.5 0 0 1 5.5 4.5h13A2.5 2.5 0 0 1 21 7v2.5Z"
						/>
						<path
							{...at("blind")}
							fill="currentColor"
							stroke="none"
							d="M3 8.6h18V17a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17Z"
						/>
						<path
							{...at("gap")}
							stroke={ground}
							strokeLinecap="butt"
							d="M1.8 8.7h20.4"
						/>
						<path {...at("dots")} d="M6.2 6.5h.01M9 6.5h.01" />
					</g>
					<path {...at("stem")} {...sign} stroke={ground} d="M12 11.9v4" />
					<path {...at("point")} {...sign} stroke={ground} d="M12 18.2h.01" />
				</>
			) : v === 3 ? (
				<>
					{frame}
					{title}
					<g {...at("disc")} stroke="none">
						<circle {...at("halo")} cx="17.6" cy="16.6" r="8.3" />
						<circle cx="17.6" cy="16.6" r="6.6" fill="currentColor" />
						<g {...at("sign")} stroke={ground}>
							<path d="M17.6 13.2v2.7" strokeWidth="2.3" />
							<path d="M17.6 19.9h.01" strokeWidth="2.5" />
						</g>
					</g>
				</>
			) : (
				<>
					<g {...at("window")}>
						{frame}
						{title}
					</g>
					<g {...at("hand")}>
						<path d={hand} fill={ground} stroke={ground} strokeWidth="3.6" />
						<path d={hand} fill="currentColor" strokeWidth=".5" />
					</g>
				</>
			)}
			{table.run && (
				<g {...at("run")} stroke="none">
					<circle {...at("halo")} cx={dotAt[0]} cy={dotAt[1]} r={dotR + 2.4} />
					<circle className="light" cx={dotAt[0]} cy={dotAt[1]} r={dotR} />
				</g>
			)}
		</svg>
	);
}

// Production renders the flag internally, without an icon slot. Populate only
// those slots, including ones mounted later when opening the phone drawer.
export function MarkSlots({ s, dot }: { s: Scene; dot: Dot }) {
	const template = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const root = template.current!.parentElement!;
		const fill = () => {
			for (const slot of root.querySelectorAll(
				".sb-wait-flag:not(.ghost *, .ghost)",
			)) {
				const existing = slot.querySelector(".window-mark");
				if (s.now) existing?.remove();
				else if (!existing)
					slot.prepend(template.current!.firstElementChild!.cloneNode(true));
			}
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
	}, [s.v, s.now, s.waits]);
	return (
		<span hidden ref={template}>
			<WindowMark v={s.v} waiting size={16} dot={dot} />
		</span>
	);
}

export function Samples({ s }: { s: Scene }) {
	const waiting = !!s.waits.length;
	const mark = (size: number) =>
		s.now && waiting ? (
			<BrowserWaitFlag />
		) : (
			<WindowMark v={s.v} size={size} waiting={waiting} dot="agent" />
		);
	return (
		<section className="samples" aria-label="Selaimen kuvake">
			<div className="sizes">
				{[16, 20].map((size) => (
					<div
						key={size}
						style={{ "--sample-size": size + "px" } as React.CSSProperties}
					>
						<div className="pair">
							<span className="sample" data-ask={waiting || undefined}>
								{mark(size)}
							</span>
							<strong>{size} px</strong>
						</div>
						<div className="sample big" data-ask={waiting || undefined}>
							{mark(size * 7)}
						</div>
					</div>
				))}
			</div>
			<div className="neighbours">
				<span data-ask>
					<span className="sample" data-ask>
						{s.now ? (
							<BrowserWaitFlag />
						) : (
							<WindowMark v={s.v} waiting size={20} />
						)}
					</span>
					Kutsuu
				</span>
				<span>
					<i className="ah-nsp-pic">
						{placeIcon("browser")}
						<i className="ah-nsp-dot" />
					</i>
					Käynnissä
				</span>
				<span>
					<i className="ah-nsp-pic">
						{placeIcon("shares")}
						<i className="ah-nsp-count">3</i>
					</i>
					Tuotokset
				</span>
				<span>
					<i className="ah-nsp-pic">
						{placeIcon("server")}
						<i className="alarm-dot" />
					</i>
					Palvelin
				</span>
				<span>
					<Icon name="shieldAsk" width={20} height={20} />
					Lupapyyntö
				</span>
				<span>
					<i className="pointed">{placeIcon("browser")}</i>Näytetty paikka
				</span>
			</div>
		</section>
	);
}
