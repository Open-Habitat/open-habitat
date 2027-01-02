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
import {
	type Act,
	type At,
	answers,
	type Answer,
	cases,
	focus,
	levelNames,
	type Ms,
	type Options,
	type Scene,
} from "./model";
import { setNow } from "./offline";
import { Outside } from "./settings";
import { Shell } from "./shell";
import { beat, merge, said, start, take, task } from "./story";
import "./round.css";

export const title = "Agentti hoitaa pääkäyttäjän hyväksynnän · 2";
export const check = {
	ready: ".product",
	clicks: [
		["#now", "#now", "[data-testid=agent-take]", "[data-testid=open-questions-notice]", "[data-testid=open-question-choice]:first-child", "#theme"],
		["#now", "#now", "#theme", "#theme"],
		["#now", "#now", "[data-testid=cancel]", "[data-testid=agent-take]", "[data-testid=open-question-choice]:first-child", "#theme"],
	],
};
const names = ["Ikkunasta", "Keskustelussa", "Kortilla"];
const lines = [
	"Kirjautumisikkunassa on painike Anna agentin hoitaa. Se avaa uuden keskustelun, ja ikkunan voi unohtaa.",
	"Agentti huomaa puuttuvan tilin kesken työn. Koko asia hoituu samassa keskustelussa, ja työ jatkuu siitä.",
	"Kesken jäänyt yhteys on korttina asetuksissa. Kortti näyttää, missä agentti on, ja kysyy sen kysymykset.",
];
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");
const pick = <T extends string>(name: string, of: object, other: T) =>
	(params.get(name) ?? "") in of ? (params.get(name) as T) : other;
const base: Options = {
	v: 1,
	at: pick<At>("at", cases, "start"),
	level: pick<Ms>("level", levelNames, "drafts"),
	w: Number(params.get("w")) || 0,
	now: params.get("now") === "1",
	mail: params.get("mail") !== "0",
	answer: pick<Answer>("answer", answers, "reply"),
	panel: params.get("panel") === "1",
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
let day = "";
const frame = () => new Promise(requestAnimationFrame);

function draw(patch: Partial<Scene>) {
	scene = { ...scene, ...patch };
	if (previous !== scene.w) {
		previous = scene.w;
		for (const { r, query } of rules)
			r.media.mediaText = queryAt(query, scene.w);
	}
	if (day !== scene.day) {
		day = scene.day;
		setNow(day === "monday" ? "2027-01-11T09:12:00" : "2027-01-07T13:05:00");
	}
	html.dataset.theme = scene.theme;
	root.render(<Round s={scene} act={act} />);
}
async function settle(n = 4) {
	for (let i = 0; i < n; i++) await frame();
}
/** Something that takes a moment; another scene cancels it. */
function later(run: () => void, wait = 500) {
	const at = revision;
	setTimeout(() => {
		if (at === revision) run();
	}, wait);
}
const act: Act = {
	set: draw,
	later: (run) => later(() => scene.stage === "starting" && run()),
	go(step, words, patch) {
		const s = { ...scene, ...patch };
		if (step === "ask" && s.v !== 2) {
			// The press itself sends the task; the agent then answers.
			const full = take(s, step);
			draw({ ...full, log: full.log.slice(0, 1), q: undefined, step: s.step, busy: true, typed: "" });
			if (s.v === 1) focus("[data-testid=message-input]");
			return later(() => {
				draw({ log: full.log, q: full.q, step, busy: false });
			}, 1100);
		}
		const next = words?.text ? said(s, words) : s;
		draw({ ...next, busy: true, open: false, typed: "", signing: false });
		later(() => {
			draw({ ...merge(scene, beat(scene, step)), step, busy: false });
			// A question answered on the card leads to the next thing there.
			if (scene.page === "settings" && scene.q)
				focus(".aa-card-question [data-testid=open-question-choice]");
		}, 1000);
	},
	answer(text) {
		const s = scene;
		const words = { text };
		const back = s.page === "talk" ? "[data-testid=message-input]" : "[data-testid=card-talk]";
		focus(back);
		switch (s.q?.id) {
			case "expired":
				return text === "Pyysi" ? act.go("ask", words) : act.go("start", words);
			case "who":
				if (text === "Minä itse") return act.go("self", words);
				if (text === "Hoidan pyynnön itse") return act.go("manual", words);
				return act.go("draft", words, { who: text === "En tiedä" ? "" : text });
			case "send":
				if (text === "Odotetaan vielä")
					return act.go("sent", words, { bySelf: true });
				return act.go("sent", words, {
					bySelf: text !== "Lähetä",
					day: s.day,
				});
			case "outcome":
				return act.go(
					text === "Hyväksyi"
						? "reply"
						: text === "Haluaa suppeamman tason"
							? "narrow"
							: text === "Ei vastannut"
								? "noreply"
								: "refused",
					words,
				);
			case "connect":
				if (text === "Myöhemmin") return draw({ open: false });
				return act.go("code", words);
		}
	},
	say(text) {
		const s = scene;
		const words = { text, quote: "" };
		if (s.busy) return;
		if (!s.log.length) return draw({ hint: "Kokeilussa agentti ei vastaa tähän." });
		if (s.v === 2 && ["start", "back"].includes(s.step)) return act.go("ask", words);
		if (s.q?.id === "who" && !/\?$/.test(text))
			return /^min|itse/i.test(text)
				? act.go("self", words)
				: act.go("draft", words, { who: text.replace(/[.!]$/, "") });
		if (s.q?.id === "send" && /^(joo|kyllä|ok|lähet)/i.test(text))
			return act.go("sent", words);
		if (s.wake && /hyväksy|ok|valmis/i.test(text)) return act.go("reply", words, { mail: false });
		if (s.q?.id === "connect" || /yhdist/i.test(text)) return act.go("code", words);
		draw({ hint: "Kokeilussa agentti osaa jatkaa vain tarinan mukaan. Katso avoin kysymys." });
	},
};
/** Monday comes: the agent wakes, and the administrator has answered as chosen. */
function monday() {
	const step: At = scene.mail ? scene.answer : "nomailback";
	draw({ day: "monday", busy: true, open: false });
	later(() => {
		const s = { ...scene, step: "sent" as const };
		draw({ ...merge(s, beat(s, step)), step, busy: false });
	}, 500);
}
async function restart(opts: Partial<Options>) {
	revision++;
	flushSync(() =>
		draw(
			start({
				v: scene.v,
				at: scene.at,
				level: scene.chosen,
				w: scene.w,
				now: scene.now,
				mail: scene.wanted,
				answer: scene.answer,
				panel: false,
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
				"[data-testid=ask-line]",
			)
			?.scrollIntoView({ block: "nearest" });
	await settle(2);
}

function Round({ s, act }: { s: Scene; act: Act }) {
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
					<b>{s.now ? "Vertailu: Koodin alla" : names[s.v - 1]}.</b>{" "}
					{s.now
						? "Kierroksen 1 ehdotus ilman agenttia. Ihminen kopioi viestin itse."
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
					<button
						type="button"
						id="monday"
						disabled={!s.wake || s.day === "monday" || s.busy}
						onClick={monday}
					>
						Siirry maanantaihin
					</button>
					<select
						aria-label="Pääkäyttäjän vastaus"
						id="answer"
						value={s.answer}
						onChange={(e) => draw({ answer: e.target.value as Answer })}
					>
						{Object.entries(answers).map(([id, name]) => (
							<option key={id} value={id}>
								Pääkäyttäjä {name}
							</option>
						))}
					</select>
					<button
						type="button"
						id="mail"
						aria-pressed={s.mail}
						disabled={s.at.startsWith("nomail")}
						onClick={() => void restart({ mail: !s.wanted })}
					>
						Toinen posti yhdistetty
					</button>
					<button
						type="button"
						id="now"
						aria-pressed={s.now}
						onClick={() => void restart({ now: !s.now, at: "start" })}
					>
						Vertaa: Koodin alla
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
					data-panel={s.message || undefined}
					data-left={(s.left && !s.connected) || undefined}
				>
					{product ? (
						<Shell
							key={revision}
							s={s}
							act={act}
							width={width}
						/>
					) : null}
				</div>
				{s.outside ? <Outside s={s} act={act} /> : null}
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
			"[role=separator],[role=menu],[role=tab],[role=radiogroup],.s-search,input,textarea",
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
	askAgent: {
		cases,
		widths,
		names,
		levels: Object.keys(levelNames),
		answers,
		monday,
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
