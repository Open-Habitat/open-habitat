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
import { type Act, Questions } from "./answers";
import {
	type Case,
	cases,
	questionsOf,
	type Request,
	type Scene,
	start,
} from "./model";
import { Shell } from "./shell";
import "./round.css";

export const title = "Avoimen kysymyksen kortti · 1";
export const check = {
	ready: ".qp-card",
	clicks: [
		["[data-more]", "[data-testid=qp-back]", "[data-answer] >> nth=1", "#now", "#now"],
		["[data-more]", "[data-testid=qp-back]", "[data-answer] >> nth=1", "#now", "#now"],
		["[data-more]", "[data-testid=qp-back]", "[data-answer] >> nth=1", "#now", "#now"],
	],
};

const CARDS = ".qp-list > li, .ah-question-list > li";
const total = (box: Element | null | undefined) =>
	Math.round(
		[...(box?.querySelectorAll(CARDS) ?? [])].reduce(
			(sum, li) => sum + li.getBoundingClientRect().height,
			0,
		),
	);

/** How tall the cards are, and how tall today's would be. */
function Heights({ s }: { s: Scene }) {
	const [text, say] = useState("");
	useLayoutEffect(() => {
		const seen = document.querySelector(".product .qp");
		const tell = () => {
			const today = total(document.querySelector(".measure"));
			if (s.page) return say("Kysymyksen oma sivu");
			if (!seen || !today) return say("");
			const what = questionsOf(s).length > 1 ? "Kortit" : "Kortti";
			say(
				s.now
					? `${what} nyt ${today} px`
					: `${what} ${total(seen)} px · nyt ${today} px`,
			);
		};
		tell();
		const watch = new ResizeObserver(tell);
		if (seen) watch.observe(seen);
		return () => watch.disconnect();
	}, [s]);
	return (
		<output className={s.hint ? "height hint" : "height"}>
			{s.hint || text}
		</output>
	);
}

function Round({ s }: { s: Scene }) {
	return (
		<>
			<section className="review" aria-label="Kokeilun valinnat">
				<div className="tools">
					<select
						aria-label="Tilanne"
						value={s.at}
						onChange={(e) =>
							draw(start({ v: s.v, now: s.now, at: e.target.value as Case }))
						}
					>
						{Object.entries(cases).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<button
						type="button"
						id="now"
						aria-pressed={s.now}
						onClick={() => draw(start({ v: s.v, at: s.at, now: !s.now }))}
					>
						Nykyinen
					</button>
					<button
						type="button"
						id="theme"
						onClick={() => {
							html.dataset.theme =
								html.dataset.theme === "dark" ? "light" : "dark";
						}}
					>
						Teema
					</button>
				</div>
				<Heights s={s} />
			</section>
			<div className="product">
				<Shell key={revision} s={s} set={draw}>
					<Questions s={s} set={draw} act={act} />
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
	at: (params.get("at") ?? "picture") as Case,
	now: params.has("now"),
	page: params.has("page"),
});
let revision = 0;
const root = createRoot(document.getElementById("root")!);
let hintTimer: number | undefined;
function draw(change: Partial<Scene>) {
	scene = { ...scene, ...change };
	if (change.hint) {
		clearTimeout(hintTimer);
		hintTimer = window.setTimeout(() => draw({ hint: "" }), 2600);
	}
	flushSync(() => root.render(<Round s={scene} />));
}
const later = (selector: string) =>
	requestAnimationFrame(() =>
		document
			.querySelector<HTMLElement>(`.product ${selector}`)
			?.focus({ preventScroll: true }),
	);
// A given answer shortens its card, so the next question's answers can move
// under the pointer: the second press of a double-click must not answer them.
let quietUntil = 0;
const act: Act = {
	answer(q, text) {
		if (performance.now() < quietUntil) return;
		quietUntil = performance.now() + 500;
		const drafts = { ...scene.drafts };
		delete drafts[q.id];
		draw({
			answers: { ...scene.answers, [q.id]: text },
			drafts,
			sent: [...scene.sent, text],
			page: undefined,
			field: false,
		});
		later(`[data-question="${q.id}"] .qp-done`);
	},
	open(id, field) {
		const from = scene.page;
		const q = questionsOf(scene).find((x) => x.id === id);
		draw({
			page: id,
			field: !!(field || (id && scene.drafts[id]) || q?.options.length === 0),
		});
		if (!id && from) later(`[data-more="${from}"]`);
	},
	hint: (hint) => draw({ hint }),
	draft: (id, text) => draw({ drafts: { ...scene.drafts, [id]: text } }),
};

const names = ["Yksi lista", "Sanan mittaiset", "Suositus edellä"];
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
let requested: Scene | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		revision++;
		quietUntil = 0;
		const page = scene.page;
		// Changing direction keeps the case, the page and the comparison; ↻ and a
		// new case start over.
		const next =
			requested ??
			start({ v, at: scene.at, now: scene.now && v === scene.v, page });
		requested = undefined;
		draw(next);
	},
};
document.addEventListener("keydown", (e) => {
	if (
		e.target instanceof Element &&
		e.target.closest("[role=separator],[role=menu]")
	)
		e.stopImmediatePropagation();
});
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
Object.assign(window, {
	questions: {
		cases,
		state: () => ({ ...scene }),
		heights: () => ({
			card: total(document.querySelector(".product .qp")),
			today: total(document.querySelector(".measure")),
		}),
		show(change: Request & { theme?: "light" | "dark" } = {}) {
			const { theme, ...rest } = change;
			if (theme) html.dataset.theme = theme;
			requested = start(rest);
			picker.querySelectorAll("button")[requested.v - 1].click();
			return new Promise((resolve) =>
				requestAnimationFrame(() =>
					requestAnimationFrame(() => resolve({ ...scene })),
				),
			);
		},
	},
});
