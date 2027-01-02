import "./offline";
import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { clear, setSpeed, speed, wait } from "./clock";
import { go, hands, listen, noPointer, pointer, press, pullAway } from "./hands";
import { close, due, hand, list, onFree, plan, sections, shown, start } from "./list";
import { advance, busy, change, manual, motion, respeed, rowOf, settle, watch } from "./motion";
import { code, type Mix, type Moment, moments, order, parse, recommended, same, type Way, ways } from "./pace";
import { archive, restore, Shell } from "./shell";
import * as story from "./story";
import "./round.css";

export const title = "Sivupalkki liikkeessä · 1";
export const check = {
	ready: ".product .ah-cbox",
	clicks: [
		["#settings", "#arrive", "#wake", "#settings"],
		["#settings", "#sixty", "#finish", "#settings"],
		["#settings", "#name", "#theme", "#settings", "#recommended"],
	],
};
const names = [1, 2, 3].map((w) => ways[w].name);
const widths = [390, 760, 900, 1280, 1920];
const html = document.documentElement;
const params = new URLSearchParams(location.search);
setPersonalLanguage("fi");

type Place = "list" | "new" | "typed";
type Look = { theme: string; w: number; reduce: boolean; settings: boolean; hint: string; mix: Mix; folded: boolean; live: boolean; now?: Moment | "all" };
let look: Look = {
	theme: initialTheme(),
	w: widths.includes(+(params.get("w") ?? 0)) ? +params.get("w")! : 0,
	reduce: params.get("reduce") === "1",
	settings: false,
	hint: "",
	mix: parse(params.get("mix")) ?? same(1),
	folded: params.get("folded") === "1",
	live: false,
};

// One document: the shell's width rules follow the chosen preview size, and a
// phone shows what a touch screen shows.
const media = window.matchMedia.bind(window);
const rules: { r: CSSMediaRule; query: string }[] = [];
const collect = (list: CSSRuleList) => {
	for (const r of list)
		if (r instanceof CSSMediaRule) {
			if (/width|hover/.test(r.conditionText)) rules.push({ r, query: r.conditionText });
			collect(r.cssRules);
		}
};
collect(document.styleSheets[0].cssRules);
const yes = "(min-width:0px)",
	no = "(max-width:0px)";
const queryAt = (query: string, w: number, phone: boolean) =>
	(w ? query.replace(/\((min|max)-width:\s*([\d.]+)px\)/g, (_, side, n) => ((side === "max" ? w <= +n : w >= +n) ? yes : no)) : query).replace(/\(hover:\s*(hover|none)\)/g, (m, h) => (phone ? (h === "none" ? yes : no) : m));
window.matchMedia = (query) => media(queryAt(query, look.w, false));
const reduced = media("(prefers-reduced-motion: reduce)");
let fitted = "";
const wide = () => look.w || (document.querySelector<HTMLElement>(".stage")?.clientWidth ?? innerWidth);

const root = createRoot(document.getElementById("root")!);
function draw() {
	const phone = wide() <= 800;
	if (fitted !== `${look.w}${phone}`) {
		fitted = `${look.w}${phone}`;
		for (const { r, query } of rules) r.media.mediaText = queryAt(query, look.w, phone);
	}
	hands.phone = phone;
	html.dataset.theme = look.theme;
	list.still = look.reduce || reduced.matches;
	list.mix = look.mix;
	flushSync(() => root.render(<Round look={look} s={story.scene} />));
}
let said = "";
/** What a screen reader hears: once, in words, whatever moves. */
function say(cue: story.Cue, was: story.Scene) {
	const c = (id?: string) => (id ? story.get(id) : undefined);
	const name = (id?: string) => c(id)?.name ?? story.newName;
	const parts: string[] = [];
	if (cue.archived) parts.push(look.mix[2] === 3 ? `Arkistoitu: ${name(cue.archived)}. Palauta on rivillä.` : "");
	if (cue.restored) parts.push(`Palautettu: ${name(cue.restored)}`);
	if (cue.named) parts.push(`Keskustelun nimi: ${name(cue.named[0])}`);
	if (was.revision === story.scene.revision)
		for (const x of story.scene.convs) {
			const old = was.convs.find((o) => o.id === x.id);
			if (!old && !x.draft) parts.push(`Uusi keskustelu: ${x.name}`);
			else if (old && !old.draft && old.section !== x.section && x.section === "yours") parts.push(`${x.name ?? story.newName}: odottaa sinua`);
		}
	const text = parts.filter(Boolean).join(". ");
	if (text) said = text;
}
let before = story.scene;
function listener(cue: story.Cue) {
	say(cue, before);
	before = story.scene;
	change(() => {
		plan(cue);
		draw();
	}, cue);
}
story.onChange(listener);
onFree(() => {
	if (due())
		change(() => {
			close();
			draw();
		});
});
const view = (patch: Partial<Look>) => {
	look = { ...look, ...patch };
	draw();
};
/** Changes what is compared; nothing is on its way after it. */
const reset = (patch: Partial<Look>) => {
	settle();
	look = { ...look, ...patch };
	list.mix = look.mix;
	start();
	change(draw);
	settle();
};
const frame = () => new Promise(requestAnimationFrame);

// ---- replays --------------------------------------------------------------------
let show = 0;
let latest: Moment | "all" | undefined;
/** The person's own act ends a replay; the list goes on from there. */
function own() {
	show++;
	noPointer();
	if (speed() !== 1) {
		setSpeed(1);
		respeed();
	}
	if (look.now) view({ now: undefined });
}
function scene(place: Place, keep?: 10 | 60) {
	settle();
	clear();
	hand.reset();
	const w = look.mix;
	// A new scene is put in place without moving.
	list.still = true;
	story.onChange(() => {});
	story.begin(place, keep);
	story.onChange(listener);
	before = story.scene;
	look = { ...look, mix: w };
	start();
	said = "";
	change(draw);
	settle();
}
const drawerOpen = () => !!document.querySelector(".product .ah-mobile-open");
async function drawer(on: boolean) {
	if (!hands.phone || drawerOpen() === on) return;
	const el = document.querySelector<HTMLElement>(on ? '.product [data-testid="navigation-open"]' : '.product [data-testid="close-navigation"]');
	el?.click();
	await frame();
	await frame();
}
const quiets = () => shown.quiet.filter((x) => x.phase === "here").map((x) => x.id);
const button = (id: string) => rowOf(id)?.querySelector<HTMLElement>("[data-testid=rail-archive-conversation]");
async function replay(what: Moment | "all", rate = 1, hold = 450) {
	const mine = ++show;
	latest = what;
	const goes = () => mine === show;
	noPointer();
	await drawer(false);
	scene(what === 14 || what === "all" ? "new" : "list");
	setSpeed(rate);
	view({ now: what });
	const on = async (ms: number) => {
		await wait(ms);
		return goes();
	};
	const product = () => document.querySelector<HTMLElement>(".product")!;
	if (what !== 14 && what !== "all") await drawer(true);
	await frame();
	if (!(await on(hold))) return;
	if (what === 14 || what === "all") {
		for (let i = 2; i < story.first.length + 2; i += 2) {
			story.write(story.first.slice(0, i));
			if (!(await on(26))) return;
		}
		if (!(await on(350))) return;
		story.send();
		if (!(await on(story.nameAfter + 1500))) return;
		await drawer(true);
		if (what === 14) {
			if (!(await on(2200))) return;
			return own();
		}
	}
	const p = product(),
		rest = { x: Math.min(p.offsetWidth - 40, 560), y: p.offsetHeight * 0.45 };
	if (what === 2 || what === "all") {
		pointer(rest.x, rest.y);
		const ids = quiets().slice(1, 4);
		if (hands.phone) rowOf(ids[2] ?? ids[0])?.scrollIntoView({ block: "nearest" });
		for (const [i, id] of ids.entries()) {
			if (hands.phone) {
				if (i === 2) break;
				const row = rowOf(id)!;
				if (!(await go(row, i ? 260 : 420, goes))) return;
				if (!(await pullAway(id, goes))) return;
				if (!(await on(330))) return;
			} else {
				if (!(await go(button(id), i ? 240 : 560, goes))) return;
				if (!(await press(goes, () => archive(id)))) return;
				if (!(await on(130))) return;
			}
			// Elsewhere an agent finishes while the hand is still at it.
			if (i === 1 && what === "all") story.finish();
		}
		if (!(await on(hands.phone ? 200 : 260))) return;
		const last = story.scene.notice!;
		if (look.mix[2] === 3) {
			if (!(await go(rowOf(last)?.querySelector(".sm-undo"), 260, goes))) return;
			if (!(await press(goes, () => restore(last)))) return;
			if (!(await on(450))) return;
			if (!(await go(rest, 420, goes))) return;
		} else {
			if (!(await go(rest, 420, goes))) return;
			if (!(await on(500))) return;
			if (hands.phone) await drawer(false);
			if (!(await go(document.querySelector(".product [data-testid=restore-notice]"), 420, goes))) return;
			if (!(await press(goes, () => restore(last)))) return;
			await drawer(true);
		}
		if (!(await on(hands.phone ? 2700 : 1100))) return;
	}
	if (what === 1 || what === "all") {
		noPointer();
		if (hands.phone) rowOf(story.scene.convs.find((c) => c.section === "yours" && !c.archived)?.id ?? "")?.scrollIntoView({ block: "center" });
		story.arrive();
		if (!(await on(1200))) return;
		story.finish();
		if (!(await on(1300))) return;
		if (!hands.phone) {
			// One more comes while the hand is in the list.
			pointer(rest.x, rest.y);
			if (!(await go(rowOf(quiets()[1]), 420, goes))) return;
			story.arrive();
			if (!(await on(900))) return;
			if (!(await go(rest, 380, goes))) return;
			if (!(await on(1000))) return;
		}
	}
	own();
}
const choose = (mix: Mix, again = true) => {
	show++;
	noPointer();
	reset({ mix, now: undefined });
	if (again && latest) void replay(latest);
};
async function alive() {
	const turns = [story.wake, story.finish, story.arrive, story.finish];
	for (let i = 0; look.live; i++) {
		await wait(1500);
		if (look.live) turns[i % turns.length]();
	}
}

// ---- the page -------------------------------------------------------------------
const line = (mix: Mix) => {
	const c = code(mix);
	const one = order.every((m) => mix[m] === mix[1]) ? ways[mix[1]].name : c === code(recommended) ? "suositus" : "oma";
	return `Yhdistelmä ${c} · ${one}`;
};
const explain = () => view({ hint: "Tämä osa ei ole mukana kokeilussa." });
function Round({ look: l, s }: { look: Look; s: story.Scene }) {
	const [stage, measure] = useState(innerWidth);
	const width = l.w || stage,
		k = Math.min(1, stage / width),
		phone = width <= 800;
	useLayoutEffect(() => {
		const el = document.querySelector(".stage")!;
		const size = new ResizeObserver(() => {
			measure(el.clientWidth);
			if (!look.w && hands.phone !== el.clientWidth <= 800) queueMicrotask(draw);
		});
		size.observe(el);
		const product = document.querySelector<HTMLElement>(".product")!;
		watch(product);
		return () => size.disconnect();
	}, []);
	useLayoutEffect(() => listen(document.querySelector<HTMLElement>(".product")!), []);
	useLayoutEffect(() => {
		if (!l.hint) return;
		const timer = setTimeout(() => view({ hint: "" }), 2600);
		return () => clearTimeout(timer);
	}, [l.hint]);
	const still = l.reduce || reduced.matches;
	const uniform = (w: Way) => order.every((m) => l.mix[m] === w);
	const act = (fn: () => void) => () => {
		own();
		fn();
	};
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
					<button type="button" id="today" aria-pressed={uniform(0)} onClick={() => choose(same(uniform(0) ? 1 : 0))}>
						Nykyinen
					</button>
					<button type="button" id="settings" aria-expanded={l.settings} onClick={() => view({ settings: !l.settings })}>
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
								{[1, 2, 3, 0, 4].map((w) => (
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
						<button type="button" id="arrive" onClick={act(story.arrive)}>
							Uusi rivi
						</button>
						<button type="button" id="finish" onClick={act(() => story.finish())}>
							Agentti valmistuu
						</button>
						<button type="button" id="wake" onClick={act(() => story.wake())}>
							Hiljainen herää
						</button>
						<button type="button" id="name" onClick={act(() => story.name())}>
							Agentti nimeää
						</button>
						<button type="button" id="live" aria-pressed={l.live} onClick={act(() => {
							view({ live: !look.live });
							if (look.live) void alive();
						})}>
							Lista elää itsestään
						</button>
						<button type="button" id="sixty" aria-pressed={story.size === 60} onClick={act(() => scene("list", story.size === 60 ? 10 : 60))}>
							60 keskustelua
						</button>
						<button type="button" id="folded" aria-pressed={l.folded} disabled={phone} onClick={act(() => reset({ folded: !look.folded }))}>
							Sivupalkki kapeana
						</button>
						<select id="width" aria-label="Leveys" value={l.w} onChange={(e) => {
							own();
							reset({ w: +e.target.value });
						}}>
							<option value={0}>Ikkunan leveys</option>
							{widths.map((w) => (
								<option key={w} value={w}>
									{w} px
								</option>
							))}
						</select>
						<button type="button" id="theme" onClick={() => view({ theme: l.theme === "dark" ? "light" : "dark" })}>
							{l.theme === "dark" ? "Yö" : "Päivä"}
						</button>
						<button type="button" id="reduce" aria-pressed={still} onClick={() => reset({ reduce: !l.reduce })}>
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
						onPointerDownCapture={(e) => e.nativeEvent.isTrusted && own()}
						onKeyDownCapture={(e) => e.nativeEvent.isTrusted && own()}
					>
						<Shell key={`${s.revision}-${phone}`} s={s} shown={shown} width={width} folded={l.folded} fold={() => reset({ folded: !look.folded })} explain={explain} mix={l.mix} still={still} />
					</div>
				</div>
			</div>
			<span className="sr" role="status" id="said">
				{said}
			</span>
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
			const at = params.get("at") as Place | null;
			scene(at && ["list", "new", "typed"].includes(at) ? at : "list", params.get("rows") === "60" ? 60 : 10);
			if (params.get("drawer") === "1") void frame().then(() => drawer(true));
			return;
		}
		// Another direction takes the same moment again; ↻ and R too.
		const again = code(look.mix) === code(same(v as Way));
		choose(same(v as Way));
		if (again && !latest) void replay("all");
	},
};
draw();
new Function("stage", "variants", "history", pickerSource)(stage, names.map((_, i) => () => i + 1), { replaceState() {} });
// In a joined page the chip is the page's own and the room for it is not needed.
if (getComputedStyle(picker).display === "none") html.dataset.joined = "";

reduced.addEventListener("change", () => {
	settle();
	draw();
});
Object.assign(window, {
	sidebarMotion: {
		ways,
		moments,
		widths,
		recommended: code(recommended),
		/** "1-3-2" or 132: one direction for each of the moments 1, 2 and 14. */
		mix(text?: string) {
			const mix = parse(text);
			if (text && !mix) throw new Error("mix is three digits from 0 to 4");
			if (mix) reset({ mix });
			return code(look.mix);
		},
		play: (what: Moment | "all" = "all", rate = 1, hold = 450) => replay(what, rate, hold),
		async show(o: { mix?: string; at?: Place; w?: number; theme?: string; reduce?: boolean; rows?: 10 | 60; folded?: boolean; drawer?: boolean } = {}) {
			own();
			const { mix, at = "list", rows, drawer: open, ...rest } = o;
			settle();
			look = { ...look, live: false, ...rest, mix: parse(mix) ?? look.mix };
			draw();
			await frame();
			scene(at, rows);
			await frame();
			await drawer(!!open);
			return this.state();
		},
		write: story.write,
		send: (text?: string) => story.send(text),
		startNew: () => story.startNew(),
		open: story.open,
		archive,
		restore,
		arrive: story.arrive,
		finish: story.finish,
		wake: story.wake,
		name: story.name,
		nameAfter: story.setNameAfter,
		drawer,
		hand,
		pointer: { put: pointer, off: noPointer, go: (to: string | { x: number; y: number }, ms: number) => go(typeof to === "string" ? document.querySelector(to) : to, ms, () => true), press: (fn = () => {}) => press(() => true, fn), pullAway: (id: string) => pullAway(id, () => true) },
		/** Movements and the clock wait for step(ms). */
		hold: (on = true) => manual(on),
		step: advance,
		speed(r: number) {
			setSpeed(r);
			respeed();
		},
		state: () => ({
			mix: code(look.mix),
			now: look.now,
			moving: busy(),
			passes: motion.passes,
			hand: hand.state(),
			open: story.scene.open,
			notice: story.scene.notice,
			said,
			drawer: drawerOpen(),
			rows: Object.fromEntries(sections.map((x) => [x, shown[x].map((r) => `${r.id}${r.phase === "here" ? "" : `:${r.phase}`}`)])),
			titles: Object.fromEntries(story.scene.convs.map((c) => [c.id, c.name])),
		}),
	},
});
