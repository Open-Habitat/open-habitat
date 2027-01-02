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
import { MarkSlots } from "./icon";
import { Shell } from "./shell";
import { Samples } from "./strip";
import { end, paceOf, paces } from "./pace";
import {
	actions,
	cases,
	langs,
	type Lang,
	next,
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
	stripSnapshot,
	moment,
	stop,
	seek,
} from "./movement";
import "./round.css";
export const title = "Pudotus ja sana · 5";
export const check = {
	ready: ".stage",
	clicks: [
		["#start", "#slow", "#old", "#start", "#old", "#reduce", "#reduce"],
		["#all", "#row", "#header", "#strip", "#theme"],
		["#start", "#slow", "#theme", "#go"],
		["#second", "#go", "#start", "#all", "#go"],
	],
};
const names = ["Seuraus", "Putous", "Tahti", "Hiljaa"];
const axes = [
	"Kuvake ensin, rauhassa. Kun merkki on pystyssä, nimen alle tulee ”odottaa”. Muut paikat eivät liiku.",
	"Yksi putous ilman taukoja: pisteet ja sana tulevat alas yhdessä, ja alemmat paikat väistyvät sanan tieltä.",
	"Kaksi iskua: kumpikin piste tuo pudotessaan kirjaimia, keskeltä ulospäin. Muut paikat eivät liiku.",
	"Sana ja väri ensin, huomaamatta. Sitten kuvake saa katseen yksin ja kaikkein hitaimmin. Muut paikat eivät liiku.",
];
const places = {
	strip: "Painike",
	all: "Sovellus",
	row: "Rivi",
	header: "Otsikko",
};
const seconds = (ms: number) =>
	(ms / 1000).toLocaleString("fi", { maximumFractionDigits: 1 });
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const base: Options = {
	v: 1,
	place: (params.get("place") as Options["place"]) || "strip",
	w: params.has("w")
		? Number(params.get("w")) || 0
		: innerWidth >= 620 && innerWidth <= 800
			? 900
			: 0,
	at: (params.get("at") as At) || "other",
	old: params.get("old") === "1",
	lang: (params.get("lang") as Lang) || "fi",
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
	// A press never waits for the movement and never cuts the button's own.
	if ("page" in patch || "current" in patch || "waits" in patch) {
		run++;
		stop("row", "header");
	}
	if (patch.mine && scene.waits.length && patch.page === scene.page)
		return transition(patch);
	draw(patch);
}
const render = (patch: Partial<Scene>) => flushSync(() => draw(patch));
function transition(patch: Partial<Scene>) {
	const moments = moment(),
		from = scene.waits[0] || 0;
	// Another request moves only the rows. What the button and the header are
	// doing is the same wait, and goes on.
	if (from && patch.waits?.[0]) stop("row");
	else stop();
	const before = snapshot(),
		buttons = stripSnapshot();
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
	change(scene, before, buttons, moments, from, scene.waits[0] || 0);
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
	if (place === "all" || place === "strip") return;
	const target = q(
		place === "row" ? "[data-testid=rail-yours]" : ".ah-agent-topline",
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
		(scene.place === "row" ||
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
async function replay(rate = 1, patch: Partial<Scene> = {}, hold = 320) {
	cancel();
	const id = run;
	const s = { ...scene, ...patch };

	const second = s.at === "two" && !s.page;
	const target = second ? 2 : s.page || 1;
	render({
		...patch,
		rate,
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
function proceed(rate = scene.rate) {
	if (!scene.waits.length) return;
	run++;
	transition({ waits: [], rate });
}
/** The agent asks again, from wherever the way back is. */
function again(rate = scene.rate) {
	if (scene.waits.length || scene.mine) return;
	run++;
	transition({
		waits: [scene.page || 1],
		at: !["before", "gone", "back", "two"].includes(scene.at) ? scene.at : "other",
		returned: [],
		gone: [],
		rate,
	});
}
function second() {
	if (scene.waits[0] !== 1 || scene.page) return;
	run++;
	transition({ at: "two", waits: [2] });
}
async function restart(opts: Partial<Options>, animate = true) {
	cancel();
	const { v, w, at, old, lang, reduce, theme, place } = { ...scene, ...opts };
	const initial = start({ v, w, at, old, lang, reduce, theme, place });
	revision++;
	const data = { ...initial, drafts: scene.drafts, sent: scene.sent };
	if (animate && initial.waits.length) return replay(1, data);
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
			place === "strip"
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
					<select
						aria-label="Painikkeen kieli"
						id="lang"
						value={s.lang}
						onChange={(e) => restart({ lang: e.target.value as Lang })}
					>
						{Object.entries(langs).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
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
						id="old"
						aria-pressed={s.old}
						onClick={() => replay(1, { old: !s.old })}
					>
						Kierros 4 (0,4 s)
					</button>
				</div>
				<div className="tools">
					<button id="start" onClick={() => replay()}>
						Toista
					</button>
					<button id="slow" onClick={() => replay(0.5)}>
						Puolet hitaammin ½×
					</button>
					<button
						id="go"
						aria-disabled={s.mine}
						onClick={() => (s.waits.length ? proceed() : again())}
					>
						{s.waits.length ? "Agentti jatkaa" : "Agentti pyytää"}
					</button>
					<button
						id="second"
						aria-disabled={!!s.page || s.waits[0] !== 1}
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
							: s.old
								? "Vertailu: kierroksen 4 tahti. Koko teksti vaihtuu kerralla ja alemmat paikat siirtyvät."
								: s.at === "two"
									? "Salin varaus korvaa painon pyynnön. Yhteinen merkki jää."
									: s.place === "row" || s.place === "header"
										? "Sama kaikissa neljässä: kuvake liukuu paikalleen valmiina, kuten kierroksessa 4."
										: `${axes[s.v - 1]} Kesto ${seconds(end(paces[s.v - 1]))}\u00a0s, paluu ${seconds(paces[s.v - 1].back)}\u00a0s.`}
					</span>
				</div>
			</header>
			<div
				className="stage"
				data-room={paceOf(s).push ? undefined : "own"}
				data-old={s.old || undefined}
				data-still={still || undefined}
				data-crop={s.place === "row" || s.place === "header" ? s.place : undefined}
			>
				{s.place === "strip" && (
					<Samples
						s={s}
						phone={width <= 800}
						open={() => actions({ s, set: update }).open(s.mine ? s.page : next(s))}
						explain={() =>
							draw({ hint: "Tässä kokeillaan vain Selain-painiketta." })
						}
					/>
				)}
				<div
					hidden={s.place === "strip"}
					className="product"
					style={{ width, zoom: scale }}
					data-phone={width <= 800 || undefined}
					data-still={still || undefined}
				>
					<MarkSlots s={s} dot={railDot(s)} pace={paceOf(s)} />
					<Shell key={revision} s={s} set={update} width={width} />
				</div>
			</div>
			<div role="status" aria-atomic="true" className="sr">
				{s.waits.map((i) => tasks[i].title + " odottaa sinua selaimessa.")}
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
		else void replay(1, { v, old: v === scene.v && scene.old });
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
		again,
		seek,
		langs,
		paces,
		arrive: (rate = 1) => replay(rate, {}, 0),
		slow: () => replay(0.5, {}, 0),
		state: () => structuredClone(scene),
		async show(opts: Partial<Options> = {}) {
			requested = { ...base, ...opts };
			picker.querySelectorAll("button")[requested.v! - 1].click();
			for (let i = 0; i < 7; i++) await frame();
			return structuredClone(scene);
		},
	},
});
