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
import "./round.css";

export const title = "Selain odottaa sinua · 1";
export const check = {
	ready: ".product",
	clicks: [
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
const names = ["Koputus", "Pyyntö", "Lippu"];
const axes = [
	"Selain koputtaa kahdesti ja jää siniseksi.",
	"Selain avautuu kertomaan, mitä pitää tehdä.",
	"Sama sininen lippu näkyy reunassa, keskustelurivillä ja otsikossa.",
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
	scene = { ...scene, ...change };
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
	draw(start({ v, w, at, now, reduce, theme }));
}
function arrive() {
	if (scene.mine) return;
	const waits = scene.at === "two" ? [1, 2] : [scene.page || 1];
	draw({
		waits,
		returned: [],
		gone: [],
		pulse: scene.pulse + 1,
		finished: false,
		at:
			scene.at === "two"
				? "two"
				: scene.page
					? "open"
					: scene.current === 1
						? "same"
						: "other",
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
						onChange={(e) => draw({ w: +e.target.value })}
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
						onClick={() => draw({ now: !s.now })}
					>
						Nykyinen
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
					<button id="start" disabled={s.mine} onClick={arrive}>
						Pyyntö saapuu
					</button>
					<button id="go" disabled={!s.waits.length} onClick={proceed}>
						Agentti jatkaa
					</button>
					<span>
						{s.now
							? "Nykyinen: pieni piste vaihtaa väriä."
							: s.at === "ring"
								? "Vihreä rajaus osoittaa paikan. Sininen merkki kertoo odotuksesta."
								: axes[s.v - 1]}
					</span>
				</div>
			</header>
			<div className="stage">
				<div
					className="product"
					style={{ width, zoom: scale }}
					data-v={s.now ? 0 : s.v}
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
			if (!revision || requested || v === scene.v) restart({ v, ...requested });
			else draw({ v, now: false });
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
