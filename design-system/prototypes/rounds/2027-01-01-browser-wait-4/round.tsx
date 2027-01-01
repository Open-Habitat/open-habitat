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
import { MarkSlots, Samples } from "./icon";
import { Shell } from "./shell";
import {
	cases,
	railDot,
	start,
	type Options,
	type Scene,
	type At,
	tasks,
} from "./model";

import {
	change,
	q,
	strip,
	header,
	row,
	snapshot,
	stop,
	seek,
} from "./movement";
import "./round.css";
export const title = "Miten selain kutsuu? · 4";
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
		["#icon", "#strip", "#row", "#header", "#all", "#theme"],
		["#start", "#slow", "#theme", "#go"],
		["#icon", "#start", "#slow", "#go", "#all"],
	],
};
const names = ["Pudotus", "Kaihdin", "Piste", "Käsi"];
const axes = [
	"Yläpalkin kaksi pistettä putoavat sivulle huutomerkiksi.",
	"Ikkuna täyttyy yläpalkista alas. Huutomerkki jää näkyviin.",
	"Käynnissä olevan selaimen vihreästä pisteestä kasvaa huutomerkki.",
	"Käsi nousee ikkunan kulmaan ja painaa kerran.",
];
const places = {
	all: "Kaikki",
	icon: "Kuvake",
	strip: "Painike",
	row: "Rivi",
	header: "Otsikko",
};
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const base: Options = {
	v: 1,
	place: (params.get("place") as Options["place"]) || "all",
	w: params.has("w")
		? Number(params.get("w")) || 0
		: innerWidth >= 620 && innerWidth <= 800
			? 900
			: 0,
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

const frame = () => new Promise(requestAnimationFrame);
let run = 0;
const reduced = media("(prefers-reduced-motion: reduce)");
function draw(patch: Partial<Scene>) {
	scene = { ...scene, ...patch };
	if (previous !== scene.w) {
		previous = scene.w;
		for (const { r, query } of rules)
			r.media.mediaText = queryAt(query, scene.w);
	}
	html.dataset.theme = scene.theme;
	root.render(<Round s={scene} />);
}
function cancel() {
	run++;
	stop();
}
function update(patch: Partial<Scene>) {
	if ("page" in patch || "current" in patch || "waits" in patch) cancel();
	if (patch.mine && scene.waits.length && patch.page === scene.page)
		return transition({ ...patch, slow: false });
	draw(patch);
}
const render = (patch: Partial<Scene>) => flushSync(() => draw(patch));
function transition(patch: Partial<Scene>) {
	stop();
	const before = snapshot(),
		from = scene.waits[0] || 0;
	const focused = document.activeElement;
	const item = focused
		?.closest("[data-testid^=agent-item]")
		?.getAttribute("data-testid");
	render(patch);
	if (item && !focused?.isConnected)
		q(`[data-testid=${item}] a`)?.focus({ preventScroll: true });
	else if (focused && !focused.isConnected)
		(q(strip)?.offsetWidth ? q(strip) : q(".ah-composer textarea"))?.focus({
			preventScroll: true,
		});
	change(scene, before, from, scene.waits[0] || 0);
}
function crop() {
	const product = document.querySelector<HTMLElement>(".product")!,
		stage = product.parentElement!;
	const { place } = scene;
	product.style.transform = "";
	product.style.clipPath = "";
	for (const node of product.querySelectorAll<HTMLElement>("[data-masked]")) {
		node.inert = false;
		delete node.dataset.masked;
	}
	if (place === "all" || place === "icon") return;
	const target = q(
		place === "strip"
			? strip
			: place === "row"
				? "[data-testid=rail-yours]"
				: ".ah-agent-topline",
	);
	if (!target?.offsetWidth) return;
	for (const el of product.querySelectorAll<HTMLElement>(
		"button,a,textarea,select,input,[tabindex]",
	)) {
		if (
			el.inert ||
			el.contains(target) ||
			target.contains(el) ||
			(place === "row" && el.closest(".ah-now"))
		)
			continue;
		el.inert = true;
		el.dataset.masked = "";
	}
	const b = target.getBoundingClientRect(),
		p = product.getBoundingClientRect();
	const x = b.x - p.x,
		y = b.y - p.y;
	const w = place === "header" ? Math.min(b.width, 550) : b.width;
	const h =
		place === "row"
			? Math.min(
					p.height - y,
					scene.at === "quiet" || scene.at === "two" ? 380 : 260,
				)
			: place === "strip"
				? Math.max(72, b.height)
				: b.height;
	const z = Math.min(
		3.6,
		(stage.clientWidth - 24) / (w + 16),
		(stage.clientHeight - 24) / (h + 20),
	);
	const cx = place === "header" ? x + b.width - w / 2 : x + w / 2;
	product.style.clipPath = `inset(${Math.max(0, y - 10)}px ${Math.max(0, p.width - x - b.width - 6)}px ${Math.max(0, p.height - y - h - 8)}px ${Math.max(0, cx - w / 2 - 6)}px round 8px)`;
	product.style.transform = `translate(${stage.clientWidth / 2 - z * cx}px,${stage.clientHeight / 2 - z * (y + h / 2)}px) scale(${z})`;
}
async function prepare(id: number) {
	await frame();
	await frame();
	if (id !== run) return;
	const mobile = (scene.w || innerWidth) <= 800;
	const menu =
		mobile &&
		(scene.place === "strip" ||
			scene.place === "row" ||
			(scene.place === "all" && scene.at === "menu"));
	if (
		mobile &&
		menu !== !!q(".ah-mobile-open") &&
		(menu || scene.place === "header")
	) {
		q(menu ? "[data-testid=navigation-open]" : ".ah-mobile-close")?.click();
		await frame();
		await frame();
	}
	if (id === run) {
		// Start the drawer at Your turn rather than at the selected quiet conversation.
		const list = q(".ah-rail-regions");
		if (menu && list) list.scrollTop = 0;
		crop();
	}
}
async function replay(slow = false, patch: Partial<Scene> = {}, hold = 320) {
	cancel();
	const id = run;
	const s = { ...scene, ...patch };

	const second = s.at === "two" && !s.page;
	const target = second ? 2 : s.page || 1;
	render({
		...patch,
		slow,
		at: s.page
			? "open"
			: s.at === "before" || s.at === "gone" || s.at === "back"
				? "other"
				: s.at,
		mine: false,
		finished: false,
		returned: [],
		gone: [],
		hint: "",
		waits: second ? [1] : [],
	});
	await prepare(id);
	if (hold) await new Promise((r) => setTimeout(r, hold));
	if (id === run) {
		transition({ waits: [target] });
	}
}
function proceed(slow = false) {
	if (!scene.waits.length) return;
	cancel();
	transition({ waits: [], slow });
}
function second() {
	if (scene.waits[0] !== 1 || scene.page || scene.place === "icon") return;
	cancel();
	transition({ at: "two", waits: [2] });
}
async function restart(opts: Partial<Options>, animate = true) {
	cancel();
	const { v, w, at, now, reduce, theme, place } = { ...scene, ...opts };
	const initial = start({ v, w, at, now, reduce, theme, place });
	revision++;
	const data = { ...initial, drafts: scene.drafts, sent: scene.sent };
	if (animate && initial.waits.length) return replay(false, data);
	render(data);
	await prepare(run);
}
function Round({ s }: { s: Scene }) {
	const width = s.w || innerWidth,
		scale = s.place === "all" ? Math.min(1, innerWidth / width) : 1;
	const still = s.reduce || reduced.matches;
	useLayoutEffect(() => {
		const product = document.querySelector<HTMLElement>(".product")!;
		const resize = () => {
			product.style.height =
				(s.place === "all"
					? product.parentElement!.clientHeight / scale
					: 820) + "px";
			crop();
		};
		resize();
		const watch = new ResizeObserver(resize);
		watch.observe(product.parentElement!);
		return () => watch.disconnect();
	}, [scale, s.place, width]);
	useLayoutEffect(() => {
		if (!s.hint) return;
		const timer = setTimeout(() => draw({ hint: "" }), 2800);
		return () => clearTimeout(timer);
	}, [s.hint]);
	function select(place: Options["place"]) {
		const at =
			s.mine ||
			s.at === "fold" ||
			s.at === "open" ||
			(place !== "row" && s.at === "two") ||
			place === "icon"
				? "other"
				: s.at;
		restart({
			place,
			at: at === "before" ? "other" : at,
			w: s.w,
		});
	}
	return (
		<>
			<header className="review">
				<div className="tools">
					<select
						aria-label="Tilanne"
						id="case"
						value={s.at}
						onChange={(e) => {
							const at = e.target.value as At;
							restart({
								at,
								place: "all",
								w: at === "menu" ? 390 : at === "fold" ? 900 : s.w,
							});
						}}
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
						onChange={(e) => restart({ w: +e.target.value })}
					>
						<option value={0}>Ikkuna</option>
						{widths.map((w) => (
							<option key={w} value={w}>
								{w} px
							</option>
						))}
					</select>
					<button
						id="theme"
						title="Vaihda teemaa: päivä, korkea kontrasti, yö"
						onClick={() =>
							draw({
								theme:
									s.theme === "dark"
										? "light"
										: s.theme === "light"
											? "contrast"
											: "dark",
							})
						}
					>
						{s.theme === "contrast"
							? "Kontrasti"
							: s.theme === "dark"
								? "Yö"
								: "Päivä"}
					</button>
					<button
						id="reduce"
						aria-pressed={s.reduce}
						onClick={() => {
							cancel();
							draw({ reduce: !s.reduce });
						}}
					>
						Liike pois
					</button>
					<button
						id="now"
						aria-pressed={s.now}
						onClick={() => replay(false, { now: !s.now })}
					>
						Nykyinen lippu
					</button>
				</div>
				<div className="tools">
					<button id="start" onClick={() => replay()}>
						Toista
					</button>
					<button id="slow" onClick={() => replay(true)}>
						Hitaasti ¼×
					</button>
					<button
						id="go"
						aria-disabled={!s.waits.length}
						onClick={() => proceed(s.slow)}
					>
						Agentti jatkaa
					</button>
					<button
						id="second"
						aria-disabled={!!s.page || s.waits[0] !== 1 || s.place === "icon"}
						onClick={second}
					>
						Toinen pyyntö
					</button>
				</div>
				<div className="events">
					{Object.entries(places).map(([key, label]) => (
						<button
							key={key}
							id={key}
							aria-pressed={s.place === key}
							onClick={() => select(key as Options["place"])}
						>
							{label}
						</button>
					))}
					<span>
						{still
							? "Liike on pois käytöstä."
							: s.now
								? "Nykyinen: kaikki vaihtuu kerralla."
								: s.at === "two"
									? "Salin varaus korvaa painon pyynnön. Yhteinen merkki jää."
									: axes[s.v - 1]}
					</span>
				</div>
			</header>
			<div
				className="stage"
				data-crop={s.place === "all" ? undefined : s.place}
			>
				{s.place === "icon" && <Samples s={s} />}
				<div
					hidden={s.place === "icon"}
					className="product"
					style={{ width, zoom: scale }}
					data-phone={width <= 800 || undefined}
					data-still={still || undefined}
				>
					<MarkSlots s={s} dot={railDot(s)} />
					<Shell key={revision} s={s} set={update} width={width} />
					<div role="status" aria-atomic="true" className="sr">
						{s.waits.map((i) => tasks[i].title + " odottaa sinua selaimessa.")}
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
		if (requested) {
			const opts = requested;
			requested = undefined;
			void restart(opts, false);
		} else if (!revision) void restart({ v });
		else void replay(false, { v, now: v === scene.v && scene.now });
	},
};
document.addEventListener("keydown", (e) => {
	if (
		e.target instanceof Element &&
		e.target.closest("[role=separator],[role=menu],.ah-nsp")
	)
		e.stopImmediatePropagation();
});
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);

window.addEventListener("resize", () => {
	cancel();
	draw({});
});
reduced.addEventListener("change", () => {
	cancel();
	draw({});
});
Object.assign(window, {
	browserWait: {
		cases,
		widths,
		places,
		second,
		proceed,
		seek,
		arrive: (slow = false) => replay(slow, {}, 0),
		slow: () => replay(true, {}, 0),
		state: () => structuredClone(scene),
		async show(opts: Partial<Options> = {}) {
			requested = { ...base, ...opts };
			picker.querySelectorAll("button")[requested.v! - 1].click();
			for (let i = 0; i < 7; i++) await frame();
			return structuredClone(scene);
		},
	},
});
