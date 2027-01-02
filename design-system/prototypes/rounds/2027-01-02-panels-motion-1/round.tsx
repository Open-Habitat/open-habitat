import "./offline";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { setSpeed, speed, wait } from "./clock";
import { advance, busy, finger, motion, respeed, settle, watch } from "./motion";
import { code, type Kind, kinds, type Mix, order, pace, parse, recommended, same, type Way, ways } from "./pace";
import { copyCSS, copyOf } from "./pages";
import { Shell } from "./shell";
import * as story from "./story";
import "./round.css";

export const title = "Paneelit ja ikkunat liikkeessä · 1";
export const check = {
	ready: ".product .ah-cbox",
	clicks: [
		["#kP", "#settings", "#theme", "#settings"],
		["#kK", "#recommended", "#today"],
		["#kT", "#settings", "#middle", "#settings"],
		["#kV", "#settings", "#reduce", "#settings"],
	],
};
const names = ways.slice(1).map((w) => w.name);
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");

type What = Kind | "all";
type Look = { theme: string; w: number; reduce: boolean; settings: boolean; hint: string; mix: Mix; now?: What };
let look: Look = {
	theme: initialTheme(),
	w: widths.includes(+(params.get("w") ?? 0)) ? +params.get("w")! : 0,
	reduce: params.get("reduce") === "1",
	settings: false,
	hint: "",
	mix: parse(params.get("mix")) ?? same(1),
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
function draw() {
	if (fitted !== look.w) {
		fitted = look.w;
		for (const { r, query } of rules) r.media.mediaText = queryAt(query, look.w);
	}
	html.dataset.theme = look.theme;
	motion.still = look.reduce || reduced.matches;
	motion.mix = look.mix;
	root.render(<Round look={look} s={story.scene} />);
}
story.onDraw(draw);
const change = (patch: Partial<Look>) => {
	look = { ...look, ...patch };
	draw();
};
const frame = () => new Promise(requestAnimationFrame);
const stageWidth = () => document.querySelector(".stage")?.clientWidth ?? innerWidth;
const phoneNow = () => (look.w || stageWidth()) <= 800;

// ---- replays --------------------------------------------------------------------
let show = 0;
let latest: What | undefined;
/** The person's own act ends a replay; the scene goes on from there. */
function own() {
	show++;
	if (speed() !== 1) {
		setSpeed(1);
		respeed();
	}
	if (look.now) change({ now: undefined });
}
async function scene(place: story.Place, read: "end" | "middle" = place === "middle" ? "middle" : "end") {
	settle();
	if (motion.drawer.isOpen()) motion.drawer.close();
	story.start(read);
	for (let i = 0; i < 3; i++) await frame();
	const pane = document.querySelector<HTMLElement>(".product .ah-conversation-stream")!;
	pane.scrollTop = read === "end" ? pane.scrollHeight : pane.scrollHeight * 0.2;
	for (let i = 0; i < 2; i++) await frame();
	story.arrange(place);
	await frame();
	settle();
	await frame();
}
/** Everyday sequences. Every step is the same call a press makes. */
const steps: Record<What, [story.Place, [number, () => void][]]> = {
	all: [
		"start",
		[
			[0, () => story.open("a", story.card("a"))],
			[1100, () => story.open("b", story.card("b"))],
			[1100, () => story.ask()],
			[800, () => story.open("questions", story.noticeButton())],
			[1100, () => story.answer("q1", "Kello 10")],
			[1250, () => story.answer("q2", "Kyllä")],
			[1250, () => story.answer("q3", "Retken vetäjä")],
			[1700, () => story.last()],
			[900, () => story.last()],
		],
	],
	P: [
		"start",
		[
			[0, () => story.open("a", story.card("a"))],
			[1000, () => story.open("b", story.card("b"))],
			[1000, () => (motion.mix.P === 4 ? story.last() : story.goBack())],
			[900, () => story.closeSlot()],
		],
	],
	K: [
		"view",
		[
			[0, () => story.ask()],
			[800, () => story.open("questions", story.noticeButton())],
			[1000, () => story.answer("q1", "Kello 10")],
			[1250, () => story.answer("q2", "Kyllä")],
			[1250, () => story.answer("q3", "Retken vetäjä")],
		],
	],
	T: [
		"start",
		[
			[0, () => story.toggleDock(story.button("terminal"), true)],
			[1100, () => story.toggleDock(null, false)],
		],
	],
	V: [
		"start",
		[
			[0, () => story.menu(true)],
			[800, () => story.menu(false)],
			[500, () => story.menu(true)],
			[500, () => story.menu(false)],
		],
	],
	I: [
		"start",
		[
			[0, () => story.menu(true)],
			[600, () => story.dialog(true)],
			[1100, () => story.rename("Lauantain metsäretki")],
		],
	],
	F: [
		"start",
		[
			[0, () => story.open("a", story.card("a"))],
			[900, () => story.last()],
			[700, () => motion.drawer.open()],
			[900, () => motion.drawer.close()],
			[700, () => story.toggleDock(story.button("terminal"), true)],
			[900, () => story.toggleDock(null, false)],
		],
	],
};
async function replay(what: What, rate = 1, hold = 450) {
	const mine = ++show;
	latest = what;
	if (what === "F" && !phoneNow()) change({ w: 390 });
	else if (what !== "F" && what !== "all" && look.w === 390 && stageWidth() > 800) change({ w: 0 });
	await frame();
	const [place, moves] = steps[what];
	await scene(place);
	if (mine !== show) return;
	setSpeed(rate);
	change({ now: what });
	await new Promise((ok) => setTimeout(ok, hold));
	for (const [ms, act] of moves) {
		if (ms) await wait(ms);
		if (mine !== show) return;
		act();
	}
	await wait(1500);
	if (mine === show) own();
}
const choose = (mix: Mix, again = true) => {
	show++;
	settle();
	change({ mix });
	story.fit();
	if (again && latest) void replay(latest);
};

// ---- the page -------------------------------------------------------------------
const uniform = (mix: Mix) => order.every((k) => mix[k] === mix.P);
const line = (mix: Mix) => {
	const c = code(mix);
	return `Yhdistelmä ${c} · ${uniform(mix) ? ways[mix.P].name : c === code(recommended) ? "suositus" : "oma"}`;
};
function Round({ look: l, s }: { look: Look; s: story.Scene }) {
	const [stage, measure] = useState(innerWidth);
	const [total, room] = useState(0);
	const width = l.w || stage,
		k = Math.min(1, stage / width),
		phone = width <= 800;
	// A hidden rail or a narrow window decides what covers and what stands
	// beside, as the product's own rules do.
	motion.layout.phone = phone;
	motion.layout.total = total || width - 300;
	motion.layout.cover = motion.layout.total < 680;
	motion.layout.dockCover = width <= 760;
	const cover = motion.layout.cover;
	useLayoutEffect(() => {
		const el = document.querySelector(".stage")!;
		const size = new ResizeObserver(() => measure(el.clientWidth));
		size.observe(el);
		return () => size.disconnect();
	}, []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new layout has its own rules for what lies where.
	useEffect(() => {
		settle();
		story.fit();
	}, [cover, width]);
	// After the product's own effects, so that this one has the last word.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new scene has a new reading place.
	useEffect(() => watch(document.querySelector<HTMLElement>(".product")!), [s.revision, width]);
	useEffect(() => finger(document.querySelector<HTMLElement>(".product")!), []);
	useLayoutEffect(() => {
		if (!l.hint) return;
		const timer = setTimeout(() => change({ hint: "" }), 2600);
		return () => clearTimeout(timer);
	}, [l.hint]);
	const explain = useCallback(() => change({ hint: "Tämä osa ei ole mukana kokeilussa." }), []);
	const still = l.reduce || reduced.matches;
	const back = s.menu || s.dialog || s.opened.length > 0;
	return (
		<>
			<header className="review">
				<div className="tools">
					<button type="button" id="all" className="main" onClick={() => replay("all")}>
						Toista<span className="wide"> arki</span>
					</button>
					<button type="button" id="slow" onClick={() => replay(latest ?? "all", 0.25)}>
						¼×
					</button>
					<output id="mix">{line(l.mix)}</output>
					<button type="button" id="back" disabled={!back && !phone} title="Laitteen oma takaisin-ele" aria-label="Takaisin" onClick={() => {
						own();
						story.last();
					}}>
						‹<span className="wide"> Takaisin</span>
					</button>
					<button type="button" id="recommended" onClick={() => choose(recommended)}>
						Suositus
					</button>
					<button type="button" id="today" aria-pressed={uniform(l.mix) && !l.mix.P} onClick={() => choose(uniform(l.mix) && !l.mix.P ? same(1) : same(0))}>
						Nykyinen
					</button>
					<button type="button" id="settings" aria-expanded={l.settings} onClick={() => change({ settings: !l.settings })}>
						Säädöt
					</button>
				</div>
				<div className="moments">
					{order.map((m) => (
						<fieldset key={m} data-now={l.now === m || undefined}>
							<legend className="sr">{kinds[m]}</legend>
							<button type="button" id={`k${m}`} title={`Toista: ${kinds[m]}`} onClick={() => replay(m)}>
								{kinds[m]}
							</button>
							<select id={`way${m}`} aria-label={`${kinds[m]}: suunta`} value={l.mix[m]} onChange={(e) => {
								latest = m;
								choose({ ...look.mix, [m]: +e.target.value as Way });
							}}>
								{[1, 2, 3, 4, 0].map((w) => (
									<option key={w} value={w}>
										{w} {ways[w].name}
									</option>
								))}
							</select>
						</fieldset>
					))}
				</div>
				{l.settings ? (
					<div className="settings">
						<select id="place" aria-label="Tilanne" value="" onChange={(e) => {
							own();
							void scene(e.target.value as story.Place);
						}}>
							<option value="">Avaa tilanne…</option>
							{Object.entries(story.places).map(([id, name]) => (
								<option key={id} value={id}>
									{name}
								</option>
							))}
						</select>
						<select id="width" aria-label="Leveys" value={l.w} onChange={(e) => {
							own();
							settle();
							change({ w: +e.target.value });
						}}>
							<option value={0}>Ikkunan leveys</option>
							{widths.map((w) => (
								<option key={w} value={w}>
									{w} px
								</option>
							))}
						</select>
						<button type="button" id="middle" onClick={() => {
							own();
							void scene("middle");
						}}>
							Lue keskeltä
						</button>
						<button type="button" id="ask" onClick={() => {
							own();
							story.ask();
						}}>
							Agentti kysyy
						</button>
						<button type="button" id="theme" onClick={() => change({ theme: l.theme === "dark" ? "light" : "dark" })}>
							{l.theme === "dark" ? "Yö" : "Päivä"}
						</button>
						<button type="button" id="reduce" aria-pressed={still} onClick={() => change({ reduce: !l.reduce })}>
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
						data-cover={cover || undefined}
						data-pm-dock={s.dock ? (motion.layout.dockCover ? "cover" : "beside") : undefined}
						data-dockcover={motion.layout.dockCover || undefined}
						{...Object.fromEntries(order.map((m) => [`data-${m.toLowerCase()}`, l.mix[m]]))}
						style={{ width, height: `${100 / k}%`, transform: k < 1 ? `scale(${k})` : undefined, ...({ "--pm-dock": s.dock && !motion.layout.dockCover && l.mix.T !== 2 ? `${s.dockH}px` : "0px" } as object) }}
						onPointerDownCapture={(e) => e.isTrusted && own()}
						onKeyDownCapture={(e) => e.isTrusted && own()}
					>
						<Shell key={`${s.revision}-${phone}`} s={s} width={width} explain={explain} onMeasure={room} />
						<div className="pm-layer pm-top" aria-hidden="true" inert />
					</div>
				</div>
			</div>
			{l.hint ? <output className="hint">{l.hint}</output> : null}
		</>
	);
}
// Escape closes the newest thing. A surface that answered it itself has said so.
document.addEventListener("keydown", (e) => {
	if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
	if (story.last("Escape", e.target as Element)) e.preventDefault();
});
motion.onSwipe = (what) => (what === "slot" ? story.closeSlot() : what === "dock" ? story.toggleDock(null, false) : motion.drawer.close());

const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
let opened = false;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		if (!opened) {
			opened = true;
			if (!parse(params.get("mix"))) look.mix = same(v as Way);
			draw();
			const at = params.get("at") as story.Place | null;
			void frame().then(() => scene(at && at in story.places ? at : "start"));
			return;
		}
		// Another direction takes the same moment again; ↻ and R too.
		const again = code(look.mix) === code(same(v as Way));
		choose(same(v as Way), true);
		if (again && !latest) void replay("all");
	},
};
new Function("stage", "variants", "history", pickerSource)(stage, names.map((_, i) => () => i + 1), { replaceState() {} });
// In a joined page the chip is the page's own and the room for it is not needed.
if (getComputedStyle(picker).display === "none") html.dataset.joined = "";
// The device's own Back does what the button does, where the page owns its
// history: one entry stands for "something is open".
if (window.top === window) {
	try {
		history.pushState({ pm: 1 }, "");
		addEventListener("popstate", () => {
			own();
			if (story.last()) history.pushState({ pm: 1 }, "");
		});
	} catch {
		// A page without a history of its own has the button.
	}
}

reduced.addEventListener("change", () => {
	settle();
	draw();
});
Object.assign(window, {
	panelsMotion: {
		ways,
		kinds,
		pace,
		places: story.places,
		widths,
		recommended: code(recommended),
		copyOf,
		copyCSS,
		/** "1-2-1-2-4-1" or 121241: panel, questions, terminal, menu, dialog, phone. */
		mix(text?: string) {
			const mix = parse(text);
			if (text && !mix) throw new Error("mix is six digits from 0 to 4");
			if (mix) choose(mix, false);
			return code(look.mix);
		},
		play: (what: What = "all", rate = 1, hold = 450) => replay(what, rate, hold),
		async show(o: { mix?: string; at?: story.Place; w?: number; theme?: string; reduce?: boolean; read?: "end" | "middle" } = {}) {
			own();
			const { mix, at = "start", read, ...rest } = o;
			settle();
			look = { ...look, ...rest, mix: parse(mix) ?? look.mix };
			draw();
			await frame();
			await frame();
			await scene(at, read);
			return this.state();
		},
		open: (item: story.Item) => story.open(item, item === "questions" ? story.noticeButton() : item === "c" ? story.button("editor") : story.card(item)),
		close: story.close,
		closeSlot: story.closeSlot,
		back: () => story.last(),
		goBack: story.goBack,
		ask: story.ask,
		answer: story.answer,
		dock: (on: boolean) => story.toggleDock(story.button("terminal"), on),
		menu: story.menu,
		dialog: story.dialog,
		rename: story.rename,
		say: story.say,
		drawer: (on: boolean) => (on ? motion.drawer.open() : motion.drawer.close()),
		width: (width?: number) => story.set({ width }),
		/** The height of the terminal. */
		height: (dockH: number) => story.set({ dockH }),
		/** Movements wait for step(ms); speed(0.25) slows them and the agent. */
		hold(on = true) {
			motion.manual = on;
		},
		step: advance,
		speed(r: number) {
			setSpeed(r);
			respeed();
		},
		state: () => ({ mix: code(look.mix), moving: busy(), passes: motion.passes, slot: story.scene.slot, sheet: story.scene.sheet, dock: story.scene.dock, menu: story.scene.menu, dialog: story.scene.dialog, opened: story.scene.opened, questions: story.scene.questions.length, title: story.scene.title, toast: story.scene.toast, drawer: motion.drawer.isOpen(), layout: { ...motion.layout }, now: look.now }),
	},
});
