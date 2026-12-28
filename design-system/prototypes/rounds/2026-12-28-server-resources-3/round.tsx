import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
	address,
	start,
	moments,
	type Scene,
	type Props,
	type Moment,
} from "./model";
import { Panel } from "./panel";
import { Shell } from "./shell";
import "../2026-12-28-server-resources-2/round.css";
import "../2026-12-28-server-resources-2/panel.css";
import "../2026-12-28-server-resources-2/board.css";
import "./round.css";

export const title = "Palvelin työtilassa · 3";
export const check = {
	ready: ".review",
	clicks: [
		[".prompt", "#history", "#day", "#now", "#role", ".return"],
		[".prompt", ".more", "#history", "#day", "#now", ".less", ".return"],
		[
			".prompt",
			".more",
			"#history",
			"#day",
			"#now",
			"[data-testid=close-view]",
		],
	],
};
function Round({ s, set }: Props) {
	function reset(change: Partial<Scene>) {
		const at = change.at ?? s.at;
		set({
			...start({
				v: s.v,
				at,
				admin: s.admin,
				draft: s.draft,
				sent: s.sent,
				open: at === "history" || s.open,
				glance: s.glance,
				...change,
			}),
			selected: undefined,
			confirm: undefined,
			inner: undefined,
			since: change.at ? undefined : s.since,
		});
	}
	return (
		<>
			<section className="review" aria-label="Kokeilun valinnat">
				<div className="tools">
					<select
						aria-label="Tilanne"
						value={s.at}
						onChange={(e) => reset({ at: e.target.value as Moment })}
					>
						{Object.entries(moments).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<button
						id="role"
						onClick={() =>
							reset({ admin: !s.admin, tick: s.tick, stopped: s.stopped })
						}
					>
						{s.admin ? "Ylläpitäjä" : "Käyttäjä"} ⇄
					</button>
					<button
						onClick={() => {
							html.dataset.theme =
								html.dataset.theme === "dark" ? "light" : "dark";
						}}
					>
						Teema
					</button>
				</div>
				<div className="route">
					{s.open ? (
						<button onClick={() => set({ open: false })}>← Takaisin</button>
					) : (
						<span>
							Paina <b>Palvelin</b>.
						</span>
					)}{" "}
					<code>{address(s)}</code>
				</div>
			</section>
			<div className="product" data-v={s.v} data-at={s.at} data-open={s.open}>
				<Shell key={revision} s={s} set={set}>
					<Panel s={s} set={set} />
				</Shell>
			</div>
		</>
	);
}
setPersonalLanguage("fi");
const html = document.documentElement;
html.lang = "fi";
html.dataset.theme = initialTheme(["light", "dark"]);
const params = new URLSearchParams(location.search);
let scene = start({
	at: (params.get("at") || "own") as Moment,
	admin: params.get("role") === "admin",
	open: params.has("open"),
	glance: !params.has("full"),
});
let revision = 0;
const root = createRoot(document.getElementById("root")!);
function render(change: Partial<Scene>) {
	const wasOpen = scene.open;
	scene = { ...scene, ...change };
	if (!scene.open)
		Object.assign(scene, {
			terminal: false,
			selected: undefined,
			confirm: undefined,
			history: false,
			glance: scene.v !== 1,
			width: 410,
		});
	flushSync(() => root.render(<Round s={scene} set={draw} />));
	if (wasOpen && !scene.open)
		document
			.querySelector<HTMLElement>("[data-testid=message-input]")
			?.focus({ preventScroll: true });
}
// One visit, including changes in density, is one Back step. Don't navigate the host.
function draw(change: Partial<Scene>) {
	if (change.at && change.at !== scene.at) restartClock();
	// A host page can add its own entries while a view is open. Never drive
	// the joint history backwards from a panel button; reuse our own slot.
	if (change.open !== undefined && change.open !== scene.open) {
		const entry = { visit: true, server: change.open };
		if (history.state?.visit) history.replaceState(entry, "");
		else if (change.open) history.pushState(entry, "");
	}
	render(change);
}
addEventListener("popstate", (e) => render({ open: !!e.state?.server }));
const names = ["Yksi sivu", "Kasvava kortti", "Rinnakkain"];
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
const measure = new ResizeObserver(([entry]) =>
	html.style.setProperty("--picker-top", `${entry.target.clientHeight - 44}px`),
);
let requested: Scene | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		revision++;
		restartClock();
		scene =
			requested ??
			start({
				v,
				at: scene.at,
				admin: scene.admin,
				open: scene.open,
				draft: scene.draft,
				sent: scene.sent,
				glance: !params.has("full") || revision > 1,
				tick: v === scene.v ? 0 : scene.tick,
			});
		render({});
		requested = undefined;
		measure.observe(document.querySelector(".review")!);
	},
};
// The production separator owns its arrow keys.
document.addEventListener("keydown", (e) => {
	if (
		e.defaultPrevented &&
		e.target instanceof Element &&
		e.target.matches("[role=separator]")
	)
		e.stopImmediatePropagation();
});
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
Object.assign(window, {
	resources: {
		moments,
		state: () => ({ ...scene }),
		show(change: Partial<Scene> = {}) {
			requested = start(change);
			picker.querySelectorAll("button")[requested.v - 1].click();
			return new Promise((resolve) =>
				requestAnimationFrame(() => resolve({ ...scene })),
			);
		},
	},
});
// Give the first sample its full two seconds, even after a replay or video cut.
let clock: number | undefined;
function restartClock() {
	window.clearInterval(clock);
	clock = window.setInterval(() => {
		if (scene.live && scene.at !== "silent" && scene.at !== "busy")
			draw({ tick: scene.tick + 1 });
	}, 2000);
}
