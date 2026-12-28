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
import { start, moments, type Scene, type Props, type Moment } from "./model";
import { Panel } from "./panel";
import { Shell } from "./shell";
import "./round.css";
import "./panel.css";
import "./board.css";

export const title = "Palvelimen tila · 2";
export const check = {
	ready: ".review",
	clicks: [
		["#history", "#day", "#now", "#role"],
		["#history", "#day", "#now", "#role"],
		["#history", "#day", "#now", "#role"],
	],
};
function Round({ s, set }: Props) {
	const reset = (patch: Partial<Scene>) =>
		set({
			...start({
				v: s.v,
				at: s.at,
				admin: s.admin,
				people: s.people,
				privateInfo: s.privateInfo,
				draft: s.draft,
				sent: s.sent,
				...patch,
			}),
			selected: undefined,
			confirm: undefined,
			since: patch.at ? undefined : s.since,
			copy: undefined,
			inner: undefined,
		});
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
							reset({
								admin: !s.admin,
								people: false,
								privateInfo: false,
								tick: s.tick,
								stopped: s.stopped,
							})
						}
					>
						{s.admin ? "Ylläpitäjä" : "Käyttäjä"} ⇄
					</button>
					<button
						id="privacy"
						aria-pressed={s.admin ? s.privateInfo : s.people}
						onClick={() =>
							s.admin
								? set({ privateInfo: !s.privateInfo, filter: "" })
								: reset({ people: !s.people, tick: s.tick, stopped: s.stopped })
						}
					>
						{s.admin ? "Muiden komennot" : "Kaikkien tilit"}
					</button>
					<button
						onClick={() => {
							const el = document.documentElement;
							el.dataset.theme = el.dataset.theme === "dark" ? "light" : "dark";
						}}
					>
						Teema
					</button>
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
	at: (params.get("at") || "demo") as Moment,
	admin: params.get("role") === "admin",
});
let revision = 0;
const root = createRoot(document.getElementById("root")!);
function draw(change: Partial<Scene>) {
	scene = { ...scene, ...change };
	flushSync(() => root.render(<Round s={scene} set={draw} />));
}
const names = ["Kortti", "Työpuu", "Seuranta"];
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
		scene =
			requested ??
			start({
				v,
				at: scene.at,
				admin: scene.admin,
				people: scene.people,
				privateInfo: scene.privateInfo,
				draft: scene.draft,
				sent: scene.sent,
				tick: v === scene.v ? 0 : scene.tick,
			});
		draw({});
		requested = undefined;
		measure.observe(document.querySelector(".review")!);
	},
};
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

setInterval(() => {
	if (scene.live && scene.at !== "silent" && scene.at !== "busy")
		draw({ tick: scene.tick + 1 });
}, 2000);
