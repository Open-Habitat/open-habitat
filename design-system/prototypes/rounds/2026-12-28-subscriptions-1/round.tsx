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
import { start, moments, type Scene, type Moment } from "./model";
import { Shell } from "./shell";
import "./round.css";
export const title = "Kenen tilaus? · 1";
export const check = {
	ready: ".review",
	clicks: [
		["#next", "#review", "#save", "#payer"],
		[
			"#next",
			'[data-move="0"]',
			'[data-move="1"]',
			"#review",
			"#save",
			"#payer",
		],
		[
			"#next",
			'[data-id="1"]',
			'[data-id="1"]',
			'[data-id="0"]',
			"#save",
			"#payer",
		],
	],
};
setPersonalLanguage("fi");
const html = document.documentElement;
html.lang = "fi";
html.dataset.theme = initialTheme(["light", "dark"]);
const params = new URLSearchParams(location.search);
const names = ["Työtila", "Tilaus", "Kysymys"];
const lines = [
	"Valitset tilauksen työtilan asetuksissa. Nimi näkyy yläpalkissa.",
	"Siirrät työtiloja tilaukselta toiselle. Näet jäljellä olevan käytön viestin vieressä.",
	"Habitat kysyy kerran työtilaa kohti. Näet tilauksen mallin vieressä.",
];
const root = createRoot(document.getElementById("root")!);
let revision = 0;
const initial = params.get("at") as Moment;
let s = start(1, Object.hasOwn(moments, initial) ? initial : "add");
function draw(change: Partial<Scene>) {
	if (change.index !== undefined && change.index !== s.index) {
		s.drafts[s.index] = s.draft;
		s.threads[s.index] = s.sent;
		s.draft = s.drafts[change.index] || "";
		s.sent = s.threads[change.index] || [];
	}
	s = { ...s, ...change };
	flushSync(() =>
		root.render(
			<>
				<section className="review" aria-label="Kokeilun valinnat">
					<div>
						<select
							aria-label="Tilanne"
							value={s.at}
							onChange={(e) => {
								revision++;
								draw(start(s.v, e.target.value as Moment));
							}}
						>
							{Object.entries(moments).map(([id, name]) => (
								<option key={id} value={id}>
									{name}
								</option>
							))}
						</select>
						<button
							id="theme"
							onClick={() =>
								(html.dataset.theme =
									html.dataset.theme === "dark" ? "light" : "dark")
							}
						>
							Teema
						</button>
					</div>
					<span>{lines[s.v - 1]}</span>
				</section>
				<div className="product" data-v={s.v} data-at={s.at} data-page={s.page}>
					<Shell key={revision} s={s} set={draw} />
				</div>
			</>,
		),
	);
}
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
let request: Partial<Scene> | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		revision++;
		// Flipping while assigning the new sign-in should compare the three
		// ways to assign it, not take the viewer back to the name field.
		if (!request && v !== s.v && s.page === "assign") s = { ...s, v, step: 0 };
		else s = { ...start(v, request?.at ?? s.at), ...request };
		request = undefined;
		draw({});
	},
};
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
Object.assign(window, {
	subscriptions: {
		moments,
		state: () => structuredClone(s),
		show(change: Partial<Scene> = {}) {
			request = change;
			picker.querySelectorAll("button")[(change.v ?? s.v) - 1].click();
			return new Promise((resolve) =>
				requestAnimationFrame(() => resolve(structuredClone(s))),
			);
		},
		set: draw,
	},
});
