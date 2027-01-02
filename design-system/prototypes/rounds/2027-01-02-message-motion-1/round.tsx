import "./offline";
import { useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { setSpeed, speed, wait } from "./clock";
import { advance, busy, jump, motion, respeed, settle, watch } from "./motion";
import { code, type Mix, type Moment, moments, parse, recommended, same, type Way, ways } from "./pace";
import { Shell } from "./shell";
import * as story from "./story";
import "./round.css";

export const title = "Viesti liikkeessä · 1";
export const check = {
	ready: ".product .ah-cbox",
	clicks: [
		["#m3", "#settings", "#theme", "#settings"],
		["#m5", "#recommended", "#today"],
		["#m6", "#settings", "#lines", "#settings"],
		["#m7", "#settings", "#reduce", "#settings"],
	],
};
const names = ways.slice(1).map((w) => w.name);
const order = [3, 4, 5, 6, 7] as Moment[];
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");

type Look = { theme: string; w: number; reduce: boolean; keyboard: boolean; settings: boolean; hint: string; mix: Mix; now?: Moment | "all" };
let look: Look = {
	theme: initialTheme(),
	w: widths.includes(+(params.get("w") ?? 0)) ? +params.get("w")! : 0,
	reduce: params.get("reduce") === "1",
	keyboard: params.get("keyboard") === "1",
	settings: false,
	hint: "",
	mix: parse(params.get("mix")) ?? same(1),
};
if (params.get("long") === "1") story.set({ long: true });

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

// ---- replays --------------------------------------------------------------------
let show = 0;
let latest: Moment | "all" | undefined;
/** The person's own act ends a replay; the conversation goes on from there. */
function own() {
	show++;
	motion.only = undefined;
	if (speed() !== 1) {
		setSpeed(1);
		respeed();
	}
	if (look.now) change({ now: undefined });
}
async function scene(place: story.Place, keep?: Partial<story.Scene>) {
	jump();
	story.open(place, keep);
	// Motion has put the first commit of a new scene in place before this.
	await frame();
	await frame();
	settle();
}
const type = async (text: string, mine: number, every = 34) => {
	for (let i = 2; i < text.length + 2; i += 2) {
		if (mine !== show) return;
		story.set({ draft: text.slice(0, i) + (story.scene.draft.match(/\n!?\[[^\]]*\]\(\/api[\s\S]*$/)?.[0] ?? "") });
		await wait(every);
	}
};
async function replay(what: Moment | "all", rate = 1, hold = 450) {
	const mine = ++show;
	latest = what;
	const kept = story.scene.draft.trim() ? { draft: story.scene.draft } : undefined;
	await scene(what === 7 ? "reply" : what === 6 ? "working" : what === "all" ? "start" : "typed", what === 3 || what === 4 ? kept : undefined);
	if (mine !== show) return;
	setSpeed(rate);
	motion.only = what === "all" ? undefined : what;
	change({ now: what });
	const on = async (ms: number) => {
		await wait(ms);
		return mine === show;
	};
	await new Promise((ok) => setTimeout(ok, hold));
	if (mine !== show) return;
	if (what === "all") {
		await type(story.sample, mine);
		if (!(await on(250))) return;
		await story.attach();
		if (!(await on(1000))) return;
		story.send();
		while (story.working()) if (!(await on(60))) return;
		if (!(await on(1100))) return;
		await type(story.second, mine, 26);
		if (!(await on(300))) return;
	}
	if (what === 3 || what === 4) story.send();
	if (what === 4) {
		if (!(await on(1100))) return;
		story.stop();
	}
	if (what === 5) {
		await story.attach();
		if (!(await on(1700))) return;
		document.querySelector<HTMLElement>(".product [data-testid=attachment-remove]")?.click();
	}
	if (what === 6) {
		story.act.card();
		story.act.goOn();
	}
	if (what === 7) story.act.ready();
	// The agent goes on at the same speed until its turn ends.
	if (!(await on(1300))) return;
	motion.only = undefined;
	while (story.working()) if (!(await on(100))) return;
	if (await on(900)) own();
}
const choose = (mix: Mix, again = true) => {
	show++;
	settle();
	change({ mix });
	if (again && latest) void replay(latest);
};

// ---- the page -------------------------------------------------------------------
const line = (mix: Mix) => {
	const c = code(mix);
	const one = order.every((m) => mix[m] === mix[3]) ? ways[mix[3]].name : c === code(recommended) ? "suositus" : "oma";
	return `Yhdistelmä ${c} · ${one}`;
};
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
	useLayoutEffect(() => watch(document.querySelector<HTMLElement>(".product")!), [s.revision, width]);
	useLayoutEffect(() => {
		if (!l.hint) return;
		const timer = setTimeout(() => change({ hint: "" }), 2600);
		return () => clearTimeout(timer);
	}, [l.hint]);
	const explain = () => change({ hint: "Tämä osa ei ole mukana kokeilussa." });
	const still = l.reduce || reduced.matches;
	const uniform = order.every((m) => l.mix[m] === l.mix[3]);
	return (
		<>
			<header className="review">
				<div className="tools">
					<button type="button" id="all" className="main" onClick={() => replay("all")}>
						Toista kaikki
					</button>
					<button type="button" id="slow" onClick={() => replay(latest ?? "all", 0.25)}>
						¼×
					</button>
					<output id="mix">{line(l.mix)}</output>
					<button type="button" id="recommended" onClick={() => choose(recommended)}>
						Suositus
					</button>
					<button type="button" id="today" aria-pressed={uniform && !l.mix[3]} onClick={() => choose(uniform && !l.mix[3] ? same(1) : same(0))}>
						Nykyinen
					</button>
					<button type="button" id="settings" aria-expanded={l.settings} onClick={() => change({ settings: !l.settings })}>
						Säädöt
					</button>
				</div>
				<div className="moments">
					{order.map((m) => (
						<fieldset key={m} data-now={l.now === m || undefined}>
							<legend className="sr">{moments[m]}</legend>
							<button type="button" id={`m${m}`} title={`Toista ${moments[m]}`} onClick={() => replay(m)}>
								<b>{m}</b> {moments[m]}
							</button>
							<select id={`way${m}`} aria-label={`${moments[m]}: suunta`} value={l.mix[m]} onChange={(e) => {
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
							void scene(e.target.value as story.Place).then(() => {
								if (["working", "queue"].includes(e.target.value)) story.act.work();
							});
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
							jump();
							change({ w: +e.target.value });
						}}>
							<option value={0}>Ikkunan leveys</option>
							{widths.map((w) => (
								<option key={w} value={w}>
									{w} px
								</option>
							))}
						</select>
						<button type="button" id="long" aria-pressed={s.long} onClick={() => story.set({ long: !s.long })}>
							Pitkä vastaus
						</button>
						<button type="button" id="lines" onClick={() => {
							own();
							story.set({ draft: story.twenty });
						}}>
							20 riviä kenttään
						</button>
						<button type="button" id="picture" onClick={() => {
							own();
							void story.attach();
						}}>
							Kuva kenttään
						</button>
						<button type="button" id="keyboard" aria-pressed={l.keyboard} disabled={!phone} onClick={() => change({ keyboard: !l.keyboard })}>
							Puhelimen näppäimistö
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
						style={{ width, height: `calc(${100 / k}% - ${phone && l.keyboard ? 291 : 0}px)`, transform: k < 1 ? `scale(${k})` : undefined }}
						onPointerDownCapture={() => own()}
						onKeyDownCapture={() => own()}
					>
						<Shell key={`${s.revision}-${phone}`} s={s} width={width} explain={explain} />
						<div className="mm-layer" aria-hidden="true" inert />
					</div>
					{phone && l.keyboard ? (
						<div className="keyboard" aria-hidden="true" style={{ zoom: k }}>
							{["qwertyuiopå", "asdfghjklöä", "zxcvbnm"].map((row) => (
								<div key={row}>
									{[...row].map((x) => (
										<i key={x}>{x}</i>
									))}
								</div>
							))}
							<div>
								<i className="space" />
							</div>
						</div>
					) : null}
				</div>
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
		if (!opened) {
			opened = true;
			if (!parse(params.get("mix"))) look.mix = same(v as Way);
			const at = params.get("at") as story.Place | null;
			void scene(at && at in story.places ? at : "start");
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

reduced.addEventListener("change", () => {
	settle();
	draw();
});
Object.assign(window, {
	messageMotion: {
		ways,
		moments,
		places: story.places,
		widths,
		recommended: code(recommended),
		/** "1-2-1-2-3" or 12123: one direction for each moment from 3 to 7. */
		mix(text?: string) {
			const mix = parse(text);
			if (text && !mix) throw new Error("mix is five digits from 0 to 4");
			if (mix) {
				settle();
				change({ mix });
			}
			return code(look.mix);
		},
		play: (what: Moment | "all" = "all", rate = 1, hold = 450) => replay(what, rate, hold),
		async show(o: { mix?: string; at?: story.Place; w?: number; theme?: string; reduce?: boolean; keyboard?: boolean; long?: boolean; draft?: string } = {}) {
			own();
			const { mix, at = "start", long, draft, ...rest } = o;
			jump();
			look = { ...look, ...rest, mix: parse(mix) ?? look.mix };
			if (long !== undefined) story.set({ long });
			draw();
			await frame();
			await scene(at, draft === undefined ? undefined : { draft });
			return this.state();
		},
		/** What stands in the field, as if typed. */
		draft: (draft: string) => story.set({ draft }),
		send: () => story.send(),
		stop: story.stop,
		attach: () => story.attach(),
		remove: () => document.querySelector<HTMLElement>(".product [data-testid=attachment-remove]")?.click(),
		card: story.act.card,
		ready: story.act.ready,
		work: story.act.work,
		/** Movements wait for step(ms); speed(0.25) slows them and the agent. */
		hold(on = true) {
			motion.manual = on;
		},
		step: advance,
		speed(r: number) {
			setSpeed(r);
			respeed();
		},
		only(m?: Moment) {
			motion.only = m;
		},
		state: () => ({ mix: code(look.mix), moving: busy(), passes: motion.passes, working: story.working(), draft: story.scene.draft, queue: [...story.scene.steer, ...story.scene.queue], follow: story.scene.follow, now: look.now, messages: story.scene.msgs.length }),
	},
});
