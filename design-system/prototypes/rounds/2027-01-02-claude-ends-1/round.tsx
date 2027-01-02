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
import "../../../../web/src/components/Schedules.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
	about,
	type At,
	cases,
	type Options,
	type Other,
	others,
	type Page,
	pages,
	type Scene,
	type Stage,
	stages,
	start,
	type Use,
	uses,
} from "./model";
import { CODE, resetServer } from "./offline";
import { Shell } from "./shell";
import "./round.css";

export const title = "Claude-kirjautuminen päättyy pian · 1";
export const check = {
	ready: ".product .ah-app-shell",
	clicks: [
		["#theme", ".product [data-testid=status-bell]", "[data-testid=ends-renew]", "[data-testid=sign-in-cancel]", "[data-testid=direction-line]"],
		["#theme", "[data-testid=ends-renew]", "[data-testid=sign-in-cancel]", "[data-testid=ends-later]", "#runs"],
		["#theme", "[data-testid=ends-renew]", "[data-testid=sign-in-cancel]", "[data-testid=ends-later]", "#runs"],
	],
};
const names = ["Kello", "Käyttöpaikka", "Koko sivuston rivi"];
const lines = [
	"Yläpalkin kello kertoo viikkoa ennen. Kaksi päivää ennen se sanoo asian sanoina. Mitään ei tarvitse kuitata.",
	"Asia kerrotaan vain siellä, missä Claudea käytetään: kentän yllä Claude-keskustelussa ja ajastuksessa, jota se koskee.",
	"Yksi rivi näkyy joka sivun yläreunassa. Siitä voi kirjautua heti tai siirtää asian myöhemmäksi.",
];
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const pick = <T extends string>(name: string, of: object, other: T) =>
	(params.get(name) ?? "") in of ? (params.get(name) as T) : other;
const maybe = <T extends string>(name: string, of: object) =>
	(params.get(name) ?? "") in of ? (params.get(name) as T) : undefined;
const base: Options = {
	v: 1,
	at: pick<At>("at", cases, "days"),
	stage: maybe<Stage>("stage", stages),
	page: maybe<Page>("page", pages),
	use: maybe<Use>("use", uses),
	other: maybe<Other>("other", others),
	runs: params.has("runs") ? params.get("runs") === "1" : undefined,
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
/** A new moment forgets what the person chose in the last one. */
async function restart(opts: Partial<Options>) {
	revision++;
	const next = start({ v: scene.v, at: scene.at, w: scene.w, theme: scene.theme, ...opts });
	resetServer(next.stage === "ended");
	flushSync(() => draw(next));
	await settle(4);
	if (next.window) {
		for (let i = 0; i < 300 && !document.querySelector("[data-testid=claude-sign-in-link]"); i++)
			await new Promise((r) => setTimeout(r, 20));
		await settle(2);
	}
}
/** The chosen facts of this moment, for changing one of them. */
const facts = (): Partial<Options> => ({
	at: scene.at,
	stage: scene.stage,
	page: scene.page,
	use: scene.use,
	other: scene.other,
	runs: scene.runs,
});
/** Back from Claude's page; the code is pasted for the person here. */
function back(withCode: boolean) {
	draw({
		outside: false,
		hint: withCode ? "Kokeilu liitti koodin kenttään puolestasi." : "",
	});
	requestAnimationFrame(() => {
		const input = document.querySelector<HTMLInputElement>(
			".product .ah-modal [data-testid=claude-code-input], .product [data-testid=claude-code-input]",
		);
		if (!input) return;
		if (withCode) {
			Object.getOwnPropertyDescriptor(
				HTMLInputElement.prototype,
				"value",
			)?.set?.call(input, CODE);
			input.dispatchEvent(new Event("input", { bubbles: true }));
		}
		input.focus();
	});
}
function Outside() {
	return (
		<div className="outside" data-testid="outside" data-react-aria-top-layer="">
			<section>
				<small>Kuvitus Clauden sivusta, ei tuotetta</small>
				<h2
					tabIndex={-1}
					ref={(e) => e?.focus()}
					data-testid="outside-title"
				>
					Kopioi koodi
				</h2>
				<p>Olet kirjautunut Claudeen. Liitä tämä koodi Open Habitatiin.</p>
				<p>
					<code>{CODE}</code>
				</p>
				<div className="outside-row">
					<button type="button" data-testid="outside-cancel" onClick={() => back(false)}>
						Palaa ilman koodia
					</button>
					<button type="button" data-testid="outside-copy" onClick={() => back(true)}>
						Kopioi koodi ja palaa
					</button>
				</div>
			</section>
		</div>
	);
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
			product.style.setProperty("--ce-height", product.style.height);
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
					<b>{names[s.v - 1]}.</b> {lines[s.v - 1]}
				</p>
				<p className="now" data-testid="moment-line">
					<b>Tänään {s.today || stages[s.stage]}</b> {about(s)}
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
					{(
						[
							["page", "Sivu", pages],
							["use", "Käyttö", uses],
							["other", "Muut ilmoitukset", others],
						] as const
					).map(([key, name, of]) => (
						<select
							key={key}
							id={key}
							aria-label={name}
							value={s[key]}
							onChange={(e) =>
								void restart({ ...facts(), [key]: e.target.value })
							}
						>
							{Object.entries(of).map(([id, text]) => (
								<option key={id} value={id}>
									{text}
								</option>
							))}
						</select>
					))}
					<button
						type="button"
						id="runs"
						aria-pressed={s.runs}
						onClick={() => void restart({ ...facts(), runs: !s.runs })}
					>
						Ajastus 15.3.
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
					data-dir={s.v}
					data-soft={
						(s.v === 1 &&
							s.stage !== "ended" &&
							(s.page === "talk" || s.other === "none" || s.other === "question")) ||
						undefined
					}
				>
					{product ? (
						<Shell
							key={revision}
							s={s}
							set={draw}
							width={width}
						/>
					) : null}
				</div>
				{s.outside ? <Outside /> : null}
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
	claudeEnds: {
		cases,
		stages,
		pages,
		uses,
		others,
		widths,
		names,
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
