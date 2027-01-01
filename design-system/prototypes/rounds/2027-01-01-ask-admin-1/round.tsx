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
import "../../../../web/src/components/Settings.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { Outside } from "./ask";
import {
	type At,
	allows,
	cases,
	type Ms,
	type Options,
	type Scene,
	start,
} from "./model";
import { Shell } from "./shell";
import "./round.css";

export const title = "Milloin viesti pääkäyttäjälle annetaan? · 1";
export const check = {
	ready: ".product",
	clicks: [
		["#now", "#now", "[data-testid=ask-open]", "[data-testid=ask-copy]", "[data-testid=ask-back]", "#theme"],
		["#now", "#now", "[data-testid=cancel]", "[data-testid=ask-open]", "[data-testid=ask-copy]", "[data-testid=ask-done]", "#theme"],
		["#now", "#now", "[data-testid=cancel]", "[data-testid=integration-tile-microsoft] [data-testid=integration-connect-open]", "[data-testid=ask-open]", "[data-testid=ask-copy]", "#theme"],
	],
};
const names = ["Koodin alla", "Sivun kortti", "Tason alla"];
const lines = [
	"Viesti löytyy koodin alta, kun kirjautuminen odottaa. Sama rivi näkyy, jos kirjautuminen ei onnistu.",
	"Kesken jäänyt kirjautuminen jää sivulle omaksi kortikseen. Siitä saa viestin ja pääsee myöhemmin jatkamaan.",
	"Viestin voi avata jo tasoa valitessa, ennen kirjautumista. Se vaihtuu valitun tason mukana.",
];
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const pick = <T extends string>(name: string, of: object, other: T) =>
	(params.get(name) ?? "") in of ? (params.get(name) as T) : other;
const base: Options = {
	v: 1,
	at: pick<At>("at", cases, "code"),
	level: pick<Ms>("level", allows, "drafts"),
	w: Number(params.get("w")) || 0,
	now: params.get("now") === "1",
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
/** A step that Microsoft's reply takes; another scene cancels it. */
function later(run: () => void) {
	const at = revision;
	setTimeout(() => {
		if (at === revision && scene.stage === "starting") run();
	}, 500);
}
async function restart(opts: Partial<Options>) {
	revision++;
	flushSync(() =>
		draw(
			start({
				v: scene.v,
				at: scene.at,
				level: scene.base,
				w: scene.w,
				now: scene.now,
				theme: scene.theme,
				...opts,
			}),
		),
	);
	await settle(4);
	// Show the part the moment is about.
	if (scene.page === "settings" && scene.stage === "none")
		document
			.querySelector(
				"[data-testid=ask-card],[data-testid=integration-account-microsoft],[data-testid=integration-tile-microsoft]",
			)
			?.scrollIntoView({ block: "center" });
	else
		document
			.querySelector(
				"[data-testid=ask-stale],.aa-before[data-open],[data-testid=ask-line]",
			)
			?.scrollIntoView({ block: "nearest" });
	await settle(2);
}

function Round({ s }: { s: Scene }) {
	const width = s.w || innerWidth;
	const scale = Math.min(1, innerWidth / width);
	// The shell's dialogs and slots look the product up while they render, so it
	// is drawn only once the product is in the document, also the first time.
	const [product, setProduct] = useState<HTMLElement | null>(null);
	useLayoutEffect(() => {
		if (!product) return;
		const stage = product.parentElement!;
		const resize = () => {
			product.style.height = `${stage.clientHeight / scale}px`;
			product.style.setProperty("--aa-height", product.style.height);
		};
		resize();
		const watch = new ResizeObserver(resize);
		watch.observe(stage);
		return () => watch.disconnect();
	}, [product, scale]);
	useLayoutEffect(() => {
		if (!s.hint) return;
		const timer = setTimeout(() => draw({ hint: "" }), 4000);
		return () => clearTimeout(timer);
	}, [s.hint]);
	return (
		<>
			{/* The dialog's focus and outside presses leave these controls alone. */}
			<header className="review" data-react-aria-top-layer="">
				<p className="what" data-testid="direction-line">
					<b>{s.now ? "Nykyinen" : names[s.v - 1]}.</b>{" "}
					{s.now
						? "Näin tuote toimii nyt. Linkin saa vain, kun Microsoft kertoo syyn."
						: lines[s.v - 1]}
				</p>
				<div className="tools">
					<select
						aria-label="Tilanne"
						id="case"
						value={s.at}
						onChange={(e) => void restart({ at: e.target.value as At })}
					>
						{Object.entries(cases).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<select
						aria-label="Pyydetty taso"
						id="level"
						value={s.base}
						onChange={(e) => void restart({ level: e.target.value as Ms })}
					>
						<option value="full">Täysi</option>
						<option value="nosend">Ei lähetystä</option>
						<option value="drafts">Luonnokset</option>
						<option value="read">Vain luku</option>
					</select>
					<button
						type="button"
						id="approve"
						aria-pressed={s.approved}
						onClick={() => draw({ approved: !s.approved })}
					>
						Hyväksyntä annettu
					</button>
					<button
						type="button"
						id="expire"
						disabled={s.stage !== "code"}
						onClick={() =>
							draw({ stage: "failed", failure: "expired", message: false })
						}
					>
						Vanhenna koodi
					</button>
					<button
						type="button"
						id="now"
						aria-pressed={s.now}
						onClick={() => void restart({ now: !s.now })}
					>
						Nykyinen
					</button>
					<select
						aria-label="Leveys"
						id="width"
						value={s.w}
						onChange={(e) => {
							revision++;
							draw({ w: +e.target.value });
						}}
					>
						<option value={0}>Ikkuna</option>
						{widths.map((w) => (
							<option key={w} value={w}>
								{w} px
							</option>
						))}
					</select>
					<button
						type="button"
						id="theme"
						onClick={() =>
							draw({ theme: s.theme === "light" ? "dark" : "light" })
						}
					>
						Teema
					</button>
				</div>
			</header>
			<div className="stage">
				<div
					ref={setProduct}
					className="product"
					style={{ width, zoom: scale }}
					data-dir={s.now ? 0 : s.v}
					data-panel={
						(s.message && (s.v !== 3 || s.stage === "failed")) || undefined
					}
					data-left={(s.left && !s.connected) || undefined}
				>
					{product ? (
						<Shell
							key={revision}
							s={s}
							set={draw}
							width={width}
							later={later}
						/>
					) : null}
				</div>
				{s.outside ? <Outside s={s} set={draw} /> : null}
			</div>
			<output className="hint" hidden={!s.hint}>
				{s.hint}
			</output>
		</>
	);
}

const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.dataset.reactAriaTopLayer = "";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
// An open dialog holds the focus and closes on a press beside it. The
// review's own controls are beside the product, not in it.
for (const type of ["focusin", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend"])
	window.addEventListener(
		type,
		(e) => {
			if (
				e.target instanceof Element &&
				e.target.closest(".review, .proto-picker, .outside")
			)
				e.stopPropagation();
		},
		true,
	);

let requested: Partial<Options> | undefined;
let shown: Promise<void> = Promise.resolve();
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		const opts = requested ?? { v };
		requested = undefined;
		shown = restart(opts);
	},
};
// The picker's arrows and digits leave the product's own widgets alone.
document.addEventListener("keydown", (e) => {
	if (
		e.target instanceof Element &&
		e.target.closest(
			"[role=separator],[role=menu],[role=tab],[role=radiogroup],.s-search",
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
	askAdmin: {
		cases,
		widths,
		names,
		levels: Object.keys(allows),
		state: () => structuredClone(scene),
		async show(opts: Partial<Options> = {}) {
			requested = { ...base, ...opts };
			picker.querySelectorAll("button")[requested.v! - 1].click();
			await settle(2);
			await shown;
			await settle();
			return structuredClone(scene);
		},
	},
});
