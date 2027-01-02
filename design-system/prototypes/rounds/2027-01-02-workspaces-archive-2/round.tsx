import "./offline";
import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "../../lib/picker.css";
import pickerSource from "../../lib/picker.js?raw";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { about, archived, type At, cases, type Options, type Scene, start, targets, wayTo } from "./model";
import { Shell } from "./shell";
import "./round.css";

export const title = "Työtilat: mitä arkistosta aukeaa · 2";
export const check = {
	ready: ".product .ah-app-shell",
	clicks: [
		["#theme", "[data-testid='fold-archive:lastWeek']", "[data-testid='fold-archive:y2025']", "[data-testid='fold-archive:m2025-3']", "#now"],
		["#theme", "[data-testid=scale-older]", "[data-testid='bar-m2025-3']", "[data-testid=scale-newer]", "#now"],
		["#theme", "[data-testid='cal-d12-29']", "[data-testid='cal-m2026-10']", "[data-testid='cal-m2025-3']", "#now"],
		["#theme", "[data-testid='fold-archive:lastWeek']", "[data-testid='fold-archive:m2026-10']", "[data-testid='fold-archive:y2025']", "#now"],
	],
};
const names = ["Sisäkkäin", "Asteikko", "Kalenteri", "Sisältö"];
const lines = [
	"Jaksot ovat kiinni yhtenä luettelona. Vuosi aukeaa kuukausiksi ja kuukausi viikoiksi, ja avatut pysyvät auki.",
	"Koko aika on yhtenä asteikkona. Painallus tai veto vie luettelon siihen kohtaan, ja asteikko pysyy paikallaan.",
	"Tämä viikko on auki. Viime viikosta näkyvät päivät ja vuosista kuukaudet, ja jokaiseen on yksi painallus.",
	"Suljettu jakso kertoo, missä työtiloissa silloin tehtiin tavallista enemmän. Se aukeaa työtiloiksi.",
];
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const base: Options = {
	v: 1,
	now: params.get("now") === "1",
	at: (params.get("at") ?? "") in cases ? (params.get("at") as At) : "open",
	w: Number(params.get("w")) || 0,
	theme: initialTheme(["light", "dark", "contrast"]),
};
let scene = start(base);
let revision = 0;
const root = createRoot(document.getElementById("root")!);
const media = window.matchMedia.bind(window);
// One document: the shell's width breakpoints are read at the chosen preview
// width, and the device's own preferences stay as they are.
const rules: { r: CSSMediaRule; query: string }[] = [];
const collect = (list: CSSRuleList) => {
	for (const r of Array.from(list)) {
		if (r instanceof CSSMediaRule && r.conditionText.includes("width"))
			rules.push({ r, query: r.conditionText });
		if ("cssRules" in r) collect(r.cssRules as CSSRuleList);
	}
};
collect(document.styleSheets[0].cssRules);
const truth = (yes: boolean) => (yes ? "(min-width:0px)" : "(max-width:0px)");
const less = (a: number, op: string, b: number) =>
	op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b;
function queryAt(query: string, w: number) {
	if (!w) return query;
	return query
		.replace(/\((min|max)-width:\s*([\d.]+)px\)/g, (_, side, n) =>
			truth(side === "max" ? w <= +n : w >= +n),
		)
		.replace(
			/\(([\d.]+)px\s*([<>]=?)\s*width(?:\s*([<>]=?)\s*([\d.]+)px)?\)/g,
			(_, a, x, y, b) => truth(less(+a, x, w) && (!y || less(w, y, +b))),
		)
		.replace(/\(width\s*([<>]=?)\s*([\d.]+)px\)/g, (_, y, b) =>
			truth(less(w, y, +b)),
		);
}
window.matchMedia = (query) => media(queryAt(query, scene.w));
let previous = -1;
const frame = () => new Promise(requestAnimationFrame);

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
async function settle(n = 4) {
	for (let i = 0; i < n; i++) await frame();
}
/** A moment begins as it was first seen: what was opened since is forgotten. */
async function restart({ keep, ...opts }: Partial<Options> & { keep?: boolean }) {
	const { opened } = scene;
	revision++;
	const next = start({ v: scene.v, now: scene.now, at: scene.at, w: scene.w, theme: scene.theme, ...opts });
	next.back = undefined;
	flushSync(() => draw(keep ? { ...next, opened } : next));
	await settle(4);
	if (scene.at !== "back" && !(scene.at in targets)) return;
	// The row that was looked for is in sight, and after a visit in focus.
	const row = document.querySelector<HTMLElement>(`.cw [data-testid="line-${targets[scene.at === "back" ? "november" : (scene.at as keyof typeof targets)]}"]`);
	const main = document.getElementById("main");
	if (!row || !main) return;
	const box = main.getBoundingClientRect();
	main.scrollTop += row.getBoundingClientRect().top - box.top - box.height * 0.6;
	if (scene.at === "back") row.focus({ preventScroll: true });
}

function Round({ s }: { s: Scene }) {
	const width = s.w || innerWidth;
	const scale = Math.min(1, innerWidth / width);
	const [product, setProduct] = useState<HTMLElement | null>(null);
	useLayoutEffect(() => {
		if (!product) return;
		const stage = product.parentElement!;
		const resize = () => {
			product.style.height = `${stage.clientHeight / scale}px`;
		};
		resize();
		const watch = new ResizeObserver(resize);
		watch.observe(stage);
		return () => watch.disconnect();
	}, [product, scale]);
	useLayoutEffect(() => {
		if (!s.hint) return;
		const timer = setTimeout(() => draw({ hint: "" }), 3000);
		return () => clearTimeout(timer);
	}, [s.hint]);
	return (
		<>
			<header className="review" data-react-aria-top-layer="">
				<p className="what" data-testid="direction-line">
					{s.now ? <><b>Kierros 1.</b> Arkisto sellaisena kuin se oli ensimmäisellä kierroksella: viikot ja sitten kaikki kuukaudet.</> : <><b>{names[s.v - 1]}.</b> {lines[s.v - 1]}</>}
				</p>
				<div className="tools">
					<select aria-label="Tilanne" id="case" value={s.at} onChange={(e) => void restart({ at: e.target.value as At })}>
						{Object.entries(cases).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
					</select>
					<button type="button" id="now" aria-pressed={s.now} onClick={() => void restart({ now: !s.now })}>Kierros 1</button>
					<select aria-label="Leveys" id="width" value={s.w} onChange={(e) => { revision++; draw({ w: +e.target.value }); }}>
						<option value={0}>Ikkuna</option>
						{widths.map((w) => <option key={w} value={w}>{w} px</option>)}
					</select>
					<button type="button" id="theme" onClick={() => draw({ theme: s.theme === "light" ? "dark" : "light" })}>Teema</button>
					<span className="now" data-testid="moment-line">{about[s.at]}</span>
				</div>
			</header>
			<div className="stage">
				<div ref={setProduct} className="product" style={{ width, zoom: scale }} data-dir={s.now ? 0 : s.v}>
					{product ? <Shell key={revision} s={s} set={draw} width={width} /> : null}
				</div>
			</div>
			<output className="hint" hidden={!s.hint}>{s.hint}</output>
		</>
	);
}

const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.dataset.reactAriaTopLayer = "";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
// Beside its video the round is shown without its own picker, and then needs
// no room for it.
window.addEventListener("load", () => {
	if (getComputedStyle(picker).display === "none") document.getElementById("root")!.style.paddingBottom = "0";
});
// An open dialog holds the focus and closes on a press beside it. The
// review's own controls are beside the product, not in it.
for (const type of ["focusin", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend"])
	window.addEventListener(
		type,
		(e) => {
			if (
				e.target instanceof Element &&
				e.target.closest(".review, .proto-picker")
			)
				e.stopPropagation();
		},
		true,
	);

let requested: (Partial<Options> & { keep?: boolean }) | undefined = base.now ? { ...base, v: Number(params.get("v")) || 1 } : undefined;
let shown: Promise<void> = Promise.resolve();
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		const opts = requested ?? { v, now: false };
		requested = undefined;
		shown = restart(opts);
	},
};
// The picker's arrows and digits leave the product's own widgets alone.
document.addEventListener("keydown", (e) => {
	if (
		e.target instanceof Element &&
		e.target.closest(
			"[role=slider],[role=separator],[role=menu],[role=tab],[role=radiogroup],.s-search",
		)
	)
		e.stopImmediatePropagation();
});
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
window.addEventListener("resize", () => draw({}));

Object.assign(window, {
	workspacesArchive: {
		cases,
		widths,
		names,
		state: () => ({ ...scene, data: undefined }),
		/** The controls a person presses to come to a conversation. */
		way(v: number, which: keyof typeof targets) {
			const t = archived(scene.data).find((x) => x.title === targets[which]);
			return t ? [...wayTo(v, scene.data, t).map(([, id]) => id), `line-${t.title}`] : [];
		},
		async show(opts: Partial<Options> & { keep?: boolean } = {}) {
			requested = { ...base, now: false, ...opts };
			picker.querySelectorAll("button")[requested.v! - 1].click();
			await settle(2);
			await shown;
			await settle();
			return { ...scene, data: undefined };
		},
	},
});
