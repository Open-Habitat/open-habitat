import "./offline";
import { useLayoutEffect } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "../../lib/picker.css";
import pickerSource from "../../lib/picker.js?raw";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
	all,
	type At,
	cases,
	type Options,
	repos,
	type Scene,
	start,
} from "./model";
import { Shell } from "./shell";
import "./round.css";

export const title = "Missä uusi repo tulee vastaan? · 1";
export const check = {
	ready: ".product",
	clicks: [
		["#now", "#now", "#new", "[data-testid=new-place]", "#theme"],
		["#now", "#now", "[data-testid=terminal-start]", "#talk", "#theme"],
		["#now", "#now", "#new", "#talk", "#theme"],
	],
};
const names = ["Keskustelu", "Pääte", "Sivupalkki"];
const lines = [
	"Uusi repo on omalla rivillään työtilanappien alla, kun aloitat keskustelua.",
	"Kun kloonaus valmistuu, päätteen yläreunaan tulee rivi, josta keskustelu alkaa.",
	"Uusi repo on sivupalkissa, kunnes sen ensimmäinen keskustelu alkaa.",
];
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const base: Options = {
	v: 1,
	at: (params.get("at") as At) in cases ? (params.get("at") as At) : "clone",
	page: (params.get("page") as Options["page"]) || undefined,
	w: Number(params.get("w")) || 0,
	now: params.get("now") === "1",
	theme: initialTheme(["light", "dark", "contrast"]),
};
let scene = start(base);
let revision = 0;
let typing: { name: string; id: number } | undefined;
let finish: (() => void) | undefined;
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
async function restart(opts: Partial<Options>) {
	typing = undefined;
	finish?.();
	finish = undefined;
	revision++;
	flushSync(() =>
		draw(
			start({
				v: scene.v,
				at: scene.at,
				w: scene.w,
				now: scene.now,
				theme: scene.theme,
				...opts,
			}),
		),
	);
	await settle();
	// On a phone the sidebar is behind its button.
	if (scene.at === "menu" && (scene.w || innerWidth) <= 800) {
		document
			.querySelector<HTMLElement>("[data-testid=navigation-open]")
			?.click();
		await settle();
	}
}
function cloned(name: string) {
	draw({
		cloning: "",
		fresh: [name, ...scene.fresh.filter((n) => n !== name)],
		cloned: [...scene.cloned, name],
	});
	finish?.();
	finish = undefined;
}
/** Plays the next clone in the terminal; resolves when it has ended. */
async function clone() {
	if (scene.cloning && typing) return;
	let name = repos.find((n) => !all(scene).includes(n));
	if (!name || scene.at === "cloning" || !scene.chats.some((c) => c.id === "0")) {
		await restart({ at: "before", page: undefined });
		name = repos[0];
	}
	if (scene.page !== "talk" || scene.current !== "0" || !scene.term)
		flushSync(() => draw({ page: "talk", current: "0", term: true }));
	const end = new Promise<void>((r) => {
		finish = r;
	});
	typing = { name, id: (typing?.id ?? 0) + 1 + Math.random() };
	draw({ hint: "" });
	await end;
}

function Round({ s }: { s: Scene }) {
	const width = s.w || innerWidth;
	const scale = Math.min(1, innerWidth / width);
	useLayoutEffect(() => {
		const product = document.querySelector<HTMLElement>(".product")!;
		const stage = product.parentElement!;
		const resize = () => {
			product.style.height = `${stage.clientHeight / scale}px`;
			// Production lists are placed by the window, and the product stands
			// inside a smaller frame here.
			const b = product.getBoundingClientRect();
			product.style.setProperty("--px", `${-b.left}px`);
			product.style.setProperty("--pt", `${-b.top}px`);
			product.style.setProperty("--pb", `${innerHeight - b.bottom}px`);
		};
		resize();
		const watch = new ResizeObserver(resize);
		watch.observe(stage);
		return () => watch.disconnect();
	}, [scale, width]);
	useLayoutEffect(() => {
		if (!s.hint) return;
		const timer = setTimeout(() => draw({ hint: "" }), 4000);
		return () => clearTimeout(timer);
	}, [s.hint]);
	const line = s.now
		? "Nykyinen: uusi repo on Työtilat-sivulla eikä näy muualla erikseen."
		: lines[s.v - 1];
	return (
		<>
			<header className="review">
				<p className="what" data-testid="direction-line">
					<b>{s.now ? "Nykyinen" : names[s.v - 1]}.</b>{" "}
					{s.now ? line.replace("Nykyinen: u", "U") : line}
				</p>
				<div className="tools">
					<select
						aria-label="Tilanne"
						id="case"
						value={s.at}
						onChange={(e) => {
							const at = e.target.value as At;
							void restart({
								at,
								page: undefined,
								w:
									at === "menu"
										? 390
										: at === "fold" && (s.w || innerWidth) <= 800
											? 900
											: s.w,
							});
						}}
					>
						{Object.entries(cases).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<button type="button" id="clone" onClick={() => void clone()}>
						Kloonaa
					</button>
					<button
						type="button"
						id="talk"
						aria-pressed={s.page === "talk"}
						disabled={!s.chats.length}
						onClick={() =>
							draw({
								page: "talk",
								current: s.chats.some((c) => c.id === "0") ? "0" : s.current,
								term: true,
							})
						}
					>
						Avaa pääte
					</button>
					<button
						type="button"
						id="new"
						aria-pressed={s.page === "new"}
						onClick={() => draw({ page: "new", from: undefined })}
					>
						Avaa uusi
					</button>
					<button
						type="button"
						id="now"
						aria-pressed={s.now}
						onClick={() => draw({ now: !s.now })}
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
					className="product"
					style={{ width, zoom: scale, ["--z" as string]: scale }}
					data-phone={width <= 800 || undefined}
				>
					<Shell
						key={revision}
						s={s}
						set={draw}
						width={width}
						typing={typing}
						onCloned={cloned}
					/>
				</div>
			</div>
			<output className="hint" hidden={!s.hint}>
				{s.hint}
			</output>
		</>
	);
}

const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);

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
		e.target.closest("[role=separator],[role=menu],[role=tab],.ah-nsp,.ncp-five,.ncp-dialog")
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
	terminalClone: {
		cases,
		widths,
		names,
		clone,
		state: () => structuredClone(scene),
		async show(opts: Partial<Options> = {}) {
			requested = { ...base, page: undefined, ...opts };
			picker.querySelectorAll("button")[requested.v! - 1].click();
			await settle(2);
			await shown;
			await settle();
			return structuredClone(scene);
		},
	},
});
