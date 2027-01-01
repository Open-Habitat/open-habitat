import { useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { Shell } from "./shell";
import {
	cases,
	start,
	type Options,
	type Scene,
	type At,
	tasks,
} from "./model";
import { knock } from "./knock";
import "./round.css";

export const title = "Miten lippu koputtaa? · 2";
export const check = {
	ready: ".product",
	clicks: [
		[
			"#start",
			"#slow",
			"#now",
			"#start",
			"#now",
			"#reduce",
			"#start",
			"#reduce",
		],
		[
			"[data-testid=place-browser]:visible, [data-door]:visible >> nth=0",
			"#take",
			"#do",
			"[data-testid=browser-done]",
			"#theme",
		],
		[
			"[data-testid=place-browser]:visible, [data-door]:visible >> nth=0",
			"#take",
			"#do",
			"[data-testid=browser-done]",
			"#theme",
		],
		[
			"[data-testid=place-browser]:visible, [data-door]:visible >> nth=0",
			"#take",
			"#do",
			"[data-testid=browser-done]",
			"#theme",
		],
	],
};
const names = ["Ikkuna", "Reuna", "Viesti", "Lähellä"];
const axes = [
	"Ikkunat heilahtavat kahdesti yhtä aikaa.",
	"Liput kopauttavat vasenta reunaa kahdesti.",
	"Koputus kulkee lipulta toiselle.",
	"Vain lähimmän lipun viiva koputtaa.",
];
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const base: Options = {
	v: 1,
	w: Number(params.get("w")) || 0,
	at: (params.get("at") as At) || "other",
	now: params.get("now") === "1",
	reduce: params.get("reduce") === "1",
	theme: initialTheme(["light", "dark", "contrast"]),
};
let scene = start(base),
	revision = 0;
const root = createRoot(document.getElementById("root")!);
const media = window.matchMedia.bind(window);
// One document, no embedded browsing context. Re-evaluate the shell's width
// breakpoints at the chosen preview size, leaving device preferences intact.
const rules = Array.from(document.styleSheets[0].cssRules)
	.filter(
		(r): r is CSSMediaRule =>
			r instanceof CSSMediaRule && r.conditionText.includes("width"),
	)
	.map((r) => ({ r, query: r.conditionText }));
function queryAt(query: string, w: number) {
	if (!w) return query;
	return query.replace(/\((min|max)-width:\s*([\d.]+)px\)/g, (_, side, n) =>
		(side === "max" ? w <= +n : w >= +n)
			? "(min-width:0px)"
			: "(max-width:0px)",
	);
}
window.matchMedia = (query) => media(queryAt(query, scene.w));
let previous = -1;
function draw(change: Partial<Scene>) {
	const cancel = ["waits", "page", "w", "reduce", "current"].some(
		(key) => key in change,
	);
	scene = { ...scene, pulse: cancel ? 0 : scene.pulse, ...change };
	if (previous !== scene.w) {
		previous = scene.w;
		for (const { r, query } of rules)
			r.media.mediaText = queryAt(query, scene.w);
	}
	html.dataset.theme = scene.theme;
	root.render(<Round s={scene} />);
}
function restart(change: Partial<Options>) {
	revision++;
	const { v, w, at, now, reduce, theme } = { ...scene, ...change };
	const initial = start({ v, w, at, now, reduce, theme });
	draw({ ...initial, pulse: at === "hour" ? 0 : 1 });
}
function arrive(slow = false) {
	if (scene.mine) return;
	const waits =
		scene.at === "two" ? [1, 2] : [scene.page || scene.waits[0] || 1];
	draw({
		waits,
		returned: [],
		gone: [],
		pulse: scene.pulse + 1,
		slow,
		finished: false,
		at:
			scene.at === "ring" || scene.at === "two"
				? scene.at
				: scene.page
					? "open"
					: scene.current === 1
						? "same"
						: "other",
	});
}
function second() {
	if (
		scene.mine ||
		scene.page ||
		scene.waits.length !== 1 ||
		scene.waits[0] !== 1
	)
		return;
	draw({
		at: "two",
		waits: [1, 2],
		gone: [],
		returned: [],
		slow: false,
		pulse: scene.pulse + 1,
	});
}
function proceed() {
	const id = scene.waits.includes(scene.page) ? scene.page : scene.waits[0];
	if (!id) return;
	const restore = document.activeElement?.closest("[data-door],#take,#go");
	if (restore)
		requestAnimationFrame(() =>
			document
				.querySelector<HTMLElement>(
					scene.page ? "[data-testid=browser-bar-title]" : "#start",
				)
				?.focus(),
		);
	draw({
		gone: [...scene.gone, id],
		waits: scene.waits.filter((n) => n !== id),
		hint: `${tasks[id].title}: agentti jatkoi ilman sinua.`,
	});
}
function Round({ s }: { s: Scene }) {
	useLayoutEffect(() => knock(s), [revision, s.pulse]);
	const width = s.w || innerWidth,
		scale = Math.min(1, innerWidth / width);
	useLayoutEffect(() => {
		const main = document.querySelector<HTMLElement>(".product")!;
		const size = () => {
			main.style.height = `${main.parentElement!.clientHeight / scale}px`;
		};
		size();
		const watch = new ResizeObserver(size);
		watch.observe(main.parentElement!);
		return () => watch.disconnect();
	}, [scale]);
	useLayoutEffect(() => {
		if (!s.hint) return;
		const timer = setTimeout(() => draw({ hint: "" }), 3200);
		return () => clearTimeout(timer);
	}, [s.hint]);
	useLayoutEffect(() => {
		if (s.at !== "ring") return;
		const product = document.querySelector<HTMLElement>(".product")!;
		const ring = document.createElement("span");
		ring.className = "ah-explain-ring sample-ring";
		product.append(ring);
		function place() {
			const target = product.querySelector(
				width <= 800 ? "[data-door]" : "[data-testid=place-browser]",
			);
			ring.hidden = !target;
			if (!target) return;
			const a = target.getBoundingClientRect(),
				p = product.getBoundingClientRect();
			Object.assign(ring.style, {
				left: `${(a.left - p.left) / scale + 2}px`,
				top: `${(a.top - p.top) / scale}px`,
				width: `${a.width / scale - 4}px`,
				height: `${a.height / scale}px`,
			});
		}
		const frame = requestAnimationFrame(place);
		document.addEventListener("scroll", place, true);
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("scroll", place, true);
			ring.remove();
		};
	}, [s, width, scale]);
	return (
		<>
			<header className="review">
				<div className="tools">
					<select
						aria-label="Tilanne"
						id="case"
						value={s.at}
						onChange={(e) => restart({ at: e.target.value as At })}
					>
						{Object.entries(cases).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<select
						aria-label="Leveys"
						id="width"
						value={s.w}
						onChange={(e) =>
							draw({
								w: +e.target.value,
								pulse:
									scene.waits.length && scene.at !== "hour"
										? scene.pulse + 1
										: 0,
							})
						}
					>
						<option value={0}>Ikkuna</option>
						{widths.map((w) => (
							<option key={w} value={w}>
								{w} px
							</option>
						))}
					</select>
					<button
						id="now"
						aria-pressed={s.now}
						onClick={() =>
							draw({
								now: !s.now,
								slow: false,
								pulse: s.waits.length && s.at !== "hour" ? s.pulse + 1 : 0,
							})
						}
					>
						Pelkkä lippu
					</button>
					<button
						id="theme"
						onClick={() =>
							draw({ theme: s.theme === "dark" ? "light" : "dark" })
						}
					>
						Teema
					</button>
					<button
						id="reduce"
						aria-pressed={s.reduce}
						onClick={() => draw({ reduce: !s.reduce })}
					>
						Liike pois
					</button>
				</div>
				<div className="events">
					<button id="start" disabled={s.mine} onClick={() => arrive()}>
						Toista
					</button>
					<button id="slow" disabled={s.mine} onClick={() => arrive(true)}>
						Hitaasti ¼×
					</button>
					<button
						id="second"
						disabled={!!s.page || s.waits.length !== 1 || s.waits[0] !== 1}
						onClick={second}
					>
						Toinen pyyntö
					</button>
					<button id="go" disabled={!s.waits.length} onClick={proceed}>
						Agentti jatkaa
					</button>
					<span>
						{s.reduce || media("(prefers-reduced-motion: reduce)").matches
							? "Liike on pois käytöstä."
							: s.at === "hour"
								? "Ei uutta koputusta. Toista näyttää saapumisen."
								: s.at === "before"
									? "Paina Toista, niin pyyntö saapuu."
									: s.now
										? "Lippu saapuu ilman koputusta."
										: s.at === "ring"
											? "Vihreä rajaus osoittaa paikan."
											: axes[s.v - 1]}
					</span>
				</div>
			</header>
			<div className="stage">
				<div
					className="product"
					style={{ width, zoom: scale }}
					data-v={s.v}
					data-still={s.reduce || !s.pulse || undefined}
					data-phone={width <= 800 || undefined}
				>
					<Shell key={`${revision}-${s.w}`} s={s} set={draw} width={width} />
					<div role="status" aria-atomic="true" className="sr">
						{s.waits
							.map((i) => `${tasks[i].title} odottaa sinua selaimessa.`)
							.join(" ")}
					</div>
				</div>
			</div>
			{s.hint && <output className="hint">{s.hint}</output>}
		</>
	);
}
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
let requested: Partial<Options> | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		flushSync(() => {
			if (!revision || requested) restart({ v, ...requested });
			else if (v === scene.v && !scene.mine) arrive();
			else
				draw({
					v,
					now: false,
					slow: false,
					pulse:
						scene.waits.length && scene.at !== "hour" ? scene.pulse + 1 : 0,
				});
		});
		requested = undefined;
	},
};
document.addEventListener("keydown", (e) => {
	if (
		e.target instanceof Element &&
		e.target.closest("[role=separator],[role=menu]")
	)
		e.stopImmediatePropagation();
});
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
window.addEventListener("resize", () => draw({}));
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
Object.assign(window, {
	browserWait: {
		cases,
		widths,
		arrive,
		slow: () => arrive(true),
		second,
		proceed,
		state: () => structuredClone(scene),
		async show(change: Partial<Options> = {}) {
			requested = { ...base, ...change };
			picker.querySelectorAll("button")[requested.v! - 1].click();
			await frame();
			await frame();
			await frame();
			return structuredClone(scene);
		},
	},
});
