import "./offline";
import { useCallback, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { after, hold, setSpeed, speed, step, tend } from "./clock";
import { busy, change as moving, motion, settle, watch } from "./motion";
import { type Act, type Way, ways } from "./pace";
import { Shell } from "./shell";
import * as story from "./story";
import "./round.css";

export const title = "Jatkumo yhtenä liikkeenä · 1";
export const check = {
	ready: ".product .ah-cbox",
	clicks: [
		["#d500", "#settings", "#theme", "#settings"],
		["#d500", "#sameRow"],
		["#d500", "#today", "#today"],
		["#d500", "#settings", "#reduce", "#settings"],
	],
};
const names = ways.slice(1).map((w) => w.name);
const delays = { 500: "0,5 s", 3000: "3 s", 10000: "10 s" };
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");

type Look = { theme: string; w: number; reduce: boolean; settings: boolean; hint: string; way: Way; today: boolean; sameRow: boolean };
let look: Look = {
	theme: initialTheme(),
	w: widths.includes(+(params.get("w") ?? 0)) ? +params.get("w")! : 0,
	reduce: params.get("reduce") === "1",
	settings: false,
	hint: "",
	way: 1,
	today: params.get("today") === "1",
	sameRow: params.get("row") === "same",
};

// One document: the shell's width rules follow the chosen preview size.
const media = window.matchMedia.bind(window);
const rules = [...document.styleSheets[0].cssRules]
	.filter((r): r is CSSMediaRule => r instanceof CSSMediaRule && r.conditionText.includes("width"))
	.map((r) => ({ r, query: r.conditionText }));
const queryAt = (query: string, w: number) =>
	w ? query.replace(/\((min|max)-width:\s*([\d.]+)px\)/g, (_, side, n) => ((side === "max" ? w <= +n : w >= +n) ? "(min-width:0px)" : "(max-width:0px)")) : query;
window.matchMedia = (query) => media(queryAt(query, look.w));
const reduced = media("(prefers-reduced-motion: reduce)");
let fitted = -1;

const root = createRoot(document.getElementById("root")!);
const q = (s: string) => document.querySelector<HTMLElement>(s);
const way = (): Way => (look.today ? 0 : look.way);
const oneRow = () => way() === 3 || (way() > 0 && look.sameRow);
function commit() {
	if (fitted !== look.w) {
		fitted = look.w;
		for (const { r, query } of rules) r.media.mediaText = queryAt(query, look.w);
	}
	html.dataset.theme = look.theme;
	motion.still = look.reduce || reduced.matches;
	motion.way = way();
	motion.sameRow = look.sameRow;
	flushSync(() => root.render(<Round look={look} s={story.scene} />));
}
let typed = false;
function draw(act?: Act) {
	const from = document.activeElement as HTMLElement | null,
		inProduct = !!from?.closest(".product") || from === document.body;
	moving(commit, act);
	if (!act || !inProduct) return;
	// Today the focus is lost with the button until the new one is open.
	if (act === "press" && !way()) return from?.blur();
	// The pressed button is gone: the field is the one thing that stays.
	const field = q(".product [data-testid=message-input]");
	const start = q("[data-testid=handoff-start]");
	if (act === "fail") {
		if (!typed) start?.focus({ preventScroll: true });
	} else if (act === "back") q("[data-testid=archived-foot-successor]")?.focus({ preventScroll: true });
	else if (document.activeElement !== field) field?.focus({ preventScroll: true });
	if (act === "press") typed = false;
}
story.onDraw(draw);
const change = (patch: Partial<Look>) => {
	look = { ...look, ...patch };
	commit();
};
const frame = () => new Promise(requestAnimationFrame);
let run = 0,
	played = false;
function open(place: story.Place, keep?: Partial<story.Scene>) {
	run++;
	settle();
	commit();
	story.open(place, keep);
	settle();
	tend();
}
/** From the offer: a short look at it, then the press. */
async function replay(rate = speed(), pause = 500, keep: Partial<story.Scene> = {}) {
	open("offer", keep);
	const mine = run;
	played = true;
	setSpeed(rate);
	await frame();
	after(pause * rate, () => mine === run && story.press());
}

function Round({ look: l, s }: { look: Look; s: story.Scene }) {
	const [stage, measure] = useState(innerWidth);
	const width = l.w || stage,
		k = Math.min(1, stage / width),
		phone = width <= 800;
	useLayoutEffect(() => {
		const el = document.querySelector(".stage")!;
		const size = new ResizeObserver(() => measure(el.clientWidth));
		size.observe(el);
		return () => size.disconnect();
	}, []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new scene has new elements.
	useLayoutEffect(() => watch(q(".product")), [s.revision, width]);
	useLayoutEffect(() => {
		if (!l.hint) return;
		const timer = setTimeout(() => change({ hint: "" }), 2600);
		return () => clearTimeout(timer);
	}, [l.hint]);
	const explain = useCallback(() => change({ hint: "Tämä osa ei ole mukana kokeilussa." }), []);
	const still = l.reduce || reduced.matches;
	const w = l.today ? 0 : l.way;
	return (
		<>
			<header className="review">
				<div className="tools">
					{Object.entries(delays).map(([ms, name]) => (
						<button key={ms} type="button" id={`d${ms}`} className={s.delay === +ms ? "main" : undefined} title={`Uusi keskustelu käynnistyy ${name}`} onClick={() => replay(1, 500, { delay: +ms })}>
							{name}
						</button>
					))}
					<button type="button" id="slow" onClick={() => replay(0.25)}>
						¼×
					</button>
					<select
						id="case"
						aria-label="Mitä tapahtuu"
						value={s.case}
						onChange={(e) => {
							played = false;
							open("offer", { case: e.target.value as story.Case });
						}}
					>
						{Object.entries(story.cases).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<button type="button" id="today" aria-pressed={l.today} onClick={() => {
						look = { ...look, today: !look.today };
						void replay();
					}}>
						Nykyinen
					</button>
					<button type="button" id="sameRow" aria-pressed={w === 3 || l.sameRow} disabled={w === 3 || w === 0} onClick={() => {
						look = { ...look, sameRow: !look.sameRow };
						void replay();
					}}>
						Sama rivi listassa
					</button>
					<button type="button" id="settings" aria-expanded={l.settings} onClick={() => change({ settings: !l.settings })}>
						Säädöt
					</button>
					<span className="idea">{ways[w].idea}</span>
				</div>
				{l.settings ? (
					<div className="settings">
						<select id="place" aria-label="Avaa tilanne" value="" onChange={(e) => open(e.target.value as story.Place)}>
							<option value="">Avaa tilanne…</option>
							{Object.entries(story.places).map(([id, name]) => (
								<option key={id} value={id}>
									{name}
								</option>
							))}
						</select>
						<select id="width" aria-label="Leveys" value={l.w} onChange={(e) => {
							settle();
							change({ w: +e.target.value });
						}}>
							<option value={0}>Ikkunan leveys</option>
							{widths.map((x) => (
								<option key={x} value={x}>
									{x} px
								</option>
							))}
						</select>
						<button type="button" id="theme" onClick={() => change({ theme: l.theme === "dark" ? "light" : "dark" })}>
							{l.theme === "dark" ? "Yö" : "Päivä"}
						</button>
						<button type="button" id="reduce" aria-pressed={still} onClick={() => {
							settle();
							change({ reduce: !l.reduce });
						}}>
							Liike pois
						</button>
					</div>
				) : null}
			</header>
			<div className="stage" data-still={still || undefined}>
				<div className="fit" style={{ width: width * k }}>
					<div
						className="product"
						data-phone={phone || undefined}
						style={{ width, height: `${100 / k}%`, transform: k < 1 ? `scale(${k})` : undefined }}
						onKeyDownCapture={(e) => {
							if (e.key.length === 1) typed = true;
						}}
					>
						<Shell key={`${s.revision}-${phone}`} s={s} way={w} width={width} explain={explain} sameRow={oneRow()} />
					</div>
				</div>
			</div>
			<div role="status" aria-atomic="true" className="sr">
				{s.mode === "open" ? `Jatkuu uudessa keskustelussa: ${story.next}` : s.mode === "back" ? `Edellinen keskustelu: ${story.past}` : s.mode === "wait" && s.long ? "Avataan jatkoa…" : ""}
			</div>
			{l.hint ? <output className="hint">{l.hint}</output> : null}
		</>
	);
}

const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
let opened = false;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		look = { ...look, way: v as Way };
		if (!opened) {
			opened = true;
			const at = params.get("at") as story.Place | null;
			open(at && at in story.places ? at : "offer", { delay: +(params.get("delay") ?? 3000) });
			return;
		}
		look.today = false;
		// Another direction takes the same moment again; ↻ and R too.
		if (played) void replay();
		else open("offer");
	},
};
new Function("stage", "variants", "history", pickerSource)(stage, names.map((_, i) => () => i + 1), { replaceState() {} });
// In a joined page the chip is the page's own and the room for it is not needed.
if (getComputedStyle(picker).display === "none") html.dataset.joined = "";
reduced.addEventListener("change", () => {
	settle();
	commit();
});
const api = {
	ways,
	places: story.places,
	cases: story.cases,
	widths,
	/** Opens a moment as it stands. v 0 is today's transition. */
	show(o: { v?: Way; at?: story.Place; w?: number; theme?: string; reduce?: boolean; row?: "same" | "own"; delay?: number; case?: story.Case; draft?: string } = {}) {
		const { v, at = "offer", row, delay, draft, ...rest } = o;
		const { case: which, ...plain } = rest;
		look = { ...look, ...plain, ...(v === undefined ? {} : v ? { way: v, today: false } : { today: true }), ...(row ? { sameRow: row === "same" } : {}) };
		const keep: Partial<story.Scene> = {};
		if (delay !== undefined) keep.delay = delay;
		if (which) keep.case = which;
		if (draft !== undefined) keep.draft = draft;
		open(at, keep);
		return api.state();
	},
	play: (rate = 1, pause = 500) => replay(rate, pause),
	press: story.press,
	confirm: story.confirm,
	back: story.back,
	forward: story.forward,
	send: story.send,
	speed: setSpeed,
	/** Time stands still until step(ms); any moment is then drawn the same way. */
	hold,
	step,
	state: () => ({ v: way(), moving: busy(), ...structuredClone(story.scene) }),
};
Object.assign(window, { handoffMotion: api });
