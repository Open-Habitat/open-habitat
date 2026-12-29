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
import {
	type Case,
	cases,
	fieldCases,
	live,
	questionsOf,
	type Request,
	type Scene,
	start,
	widths,
} from "./model";
import { keepUploadsHere, samplePicture } from "./field-data";
import { type Act, Questions } from "./page";
import { type Frame, frameFor, Shell } from "./shell";
import "./round.css";

export const title = "Kysymyksen sivu leveänä · 2";
export const check = {
	ready: ".qp-page",
	clicks: [
		["[data-testid=qp-ask]", "[data-testid=qp-own]", "[data-testid=qp-back]", "[data-more] >> nth=0", "[data-answer] >> nth=2"],
		["[data-testid=qp-ask]", "[data-testid=qp-own]", "[data-testid=qp-back]", "[data-more] >> nth=0", "[data-answer] >> nth=2"],
		["[data-testid=qp-back]", "[data-more] >> nth=0", "[data-answer] >> nth=2"],
	],
};

const $ = (selector: string) =>
	document.querySelector<HTMLElement>(`.product ${selector}`);
const EDGES = {
	teksti: ".qp-page h2, .ah-question-page > .ah-markdown, .ah-question-page > h2",
	vastaukset: ".qp-page .qp-swap, .ah-question-page .ah-question-choices",
	kenttä:
		".qp-page .qp-own-row .qp-form, .ah-question-page .ah-question-field:not(.ah-question-ask-field) textarea",
	kysely: ".qp-page .qp-ask-form, .ah-question-page .ah-question-ask-field textarea",
};
/** Left and right edges of each group, in the panel's own pixels. */
function edges() {
	const pane = $(".ah-question-panel-body");
	if (!pane) return {};
	const p = $(".ah-view-slot")!.getBoundingClientRect();
	const scale = pane.getBoundingClientRect().width / pane.offsetWidth || 1;
	const out: Record<string, [number, number]> = {
		paneeli: [0, Math.round(p.width / scale)],
	};
	for (const [name, selector] of Object.entries(EDGES)) {
		const r = $(selector)?.getBoundingClientRect();
		// The own answer fills the answers' surface inside its 1 px border.
		const rim = name === "kenttä" && !scene.now ? 1 : 0;
		if (r?.width)
			out[name] = [
				Math.round((r.left - p.left) / scale) - rim,
				Math.round((r.right - p.left) / scale) + rim,
			];
	}
	return out;
}
function Widths({ s, frame }: { s: Scene; frame: Frame }) {
	const [text, say] = useState("");
	useLayoutEffect(() => {
		const tell = () => {
			const parts = Object.entries(edges())
				.map(([name, [a, b]]) => `${name} ${b - a}`)
				.join(" · ");
			const small =
				frame.scale < 1
					? ` · kuva ${Math.round(frame.scale * 100)} %`
					: "";
			say(parts ? `Leveys px: ${parts}${small}` : "");
		};
		tell();
		const watch = new ResizeObserver(tell);
		const pane = $(".ah-question-panel-body");
		if (pane) watch.observe(pane);
		return () => watch.disconnect();
	}, [s, frame]);
	return (
		<output className={s.hint ? "facts hint" : "facts"}>
			{s.hint || text}
		</output>
	);
}

function Round({ s }: { s: Scene }) {
	const [room, measure] = useState(innerWidth);
	useLayoutEffect(() => {
		const change = () => measure(innerWidth);
		addEventListener("resize", change);
		return () => removeEventListener("resize", change);
	}, []);
	const frame = frameFor(s.base, room);
	const size = `${100 / frame.scale}%`;
	const pending = questionsOf(s).some((q) =>
		live(s, q).thread?.some((x) => !x.reply),
	);
	return (
		<>
			<section className="review" aria-label="Kokeilun valinnat">
				<div className="tools">
					<select
						aria-label="Tilanne"
						value={s.at}
						onChange={(e) => {
							draw(
								start({
									v: s.v,
									f: s.f,
									now: s.now,
									w: s.base,
									at: e.target.value as Case,
								}),
							);
							void play(e.target.value as Case);
						}}
					>
						{Object.entries(cases).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					{room > 480 && (
						<select
							aria-label="Paneelin leveys"
							className="width"
							value={s.w}
							onChange={(e) => {
								const w = Number(e.target.value);
								draw({ w, base: w, full: false, open: true });
							}}
						>
							{[...new Set([...widths, s.w])].map((w) => (
								<option key={w} value={w}>
									{w} px
								</option>
							))}
						</select>
					)}
					<button
						type="button"
						id="now"
						aria-pressed={s.now}
						onClick={() => draw({ now: !s.now, open: true })}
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
					{s.field && !s.now && (
						<button type="button" id="picture" onClick={() => attach()}>
							Liitä kuva
						</button>
					)}
					{pending && (
						<button type="button" id="reply" onClick={reply}>
							Selvennys saapuu
						</button>
					)}
				</div>
				<div className="tools second">
					<fieldset className="kind">
						<legend>Kenttä</legend>
						{["Sama kenttä", "Sama kirjoittaminen", "Kevyt"].map((name, i) => (
							<button
								type="button"
								key={name}
								data-kind={i + 1}
								aria-pressed={s.f === i + 1}
								onClick={() => {
									draw({ f: i + 1 });
									if (s.at in fieldCases) void play(s.at);
								}}
							>
								{name}
							</button>
						))}
					</fieldset>
				</div>
				<Widths s={s} frame={frame} />
			</section>
			<div className="product" data-rail={frame.rail}>
				<div
					className="stage"
					style={{
						width: size,
						height: size,
						transform: frame.scale < 1 ? `scale(${frame.scale})` : undefined,
					}}
					data-small={frame.scale < 1 || undefined}
				>
					<Shell
						key={`${revision}-${s.base}`}
						s={s}
						set={draw}
						frame={frame}
					>
						<Questions s={s} set={draw} act={act} />
					</Shell>
				</div>
			</div>
		</>
	);
}

setPersonalLanguage("fi");
const html = document.documentElement;
html.lang = "fi";
html.dataset.theme = initialTheme(["light", "dark"]);
const params = new URLSearchParams(location.search);
const asBoolean = (name: string) =>
	params.has(name) ? params.get(name) !== "0" : undefined;
let scene = start({
	at: (params.get("at") ?? "picture") as Case,
	f: Number(params.get("f")) || undefined,
	w: Number(params.get("w")) || undefined,
	now: asBoolean("now") ?? false,
	page: asBoolean("page"),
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
/** The waiting clarification is answered; the recommendation may move. */
function reply() {
	const asked = { ...scene.asked };
	const moved = { ...scene.moved };
	const told = { ...scene.told };
	for (const q of questionsOf(scene)) {
		const all = live(scene, q).thread ?? [];
		const at = all.findIndex((x) => !x.reply);
		if (at < 0) continue;
		const old = q.thread?.length ?? 0;
		const said = { ...all[at], state: "replied" as const, reply: q.reply.text };
		if (at < old) told[q.id] = true;
		else
			asked[q.id] = asked[q.id].map((x, i) => (i === at - old ? said : x));
		if (q.reply.recommended !== undefined) moved[q.id] = q.reply.recommended;
		break;
	}
	quietUntil = performance.now() + 500;
	draw({ asked, told, moved });
}
const frames = () =>
	new Promise((done) =>
		requestAnimationFrame(() => requestAnimationFrame(done)),
	);
keepUploadsHere();
const settle = (ms = 0) => new Promise((done) => setTimeout(done, ms));
/** A picture for the field in use, by the production field's own picker. */
async function attach() {
	const input = $(".qp-form input[type=file]") as HTMLInputElement | null;
	if (!input) return;
	const chosen = new DataTransfer();
	chosen.items.add(await samplePicture());
	input.files = chosen.files;
	input.dispatchEvent(new Event("change", { bubbles: true }));
}
/** What a case of the field needs besides its text. */
async function play(at: Case) {
	if (!(at in fieldCases) || scene.now) return;
	await frames();
	const field = $(".qp-form textarea") as HTMLTextAreaElement | null;
	field?.focus();
	if (at === "dictate") $(".qp-form .ah-crow-mslot button")?.click();
	else if (at === "attach") {
		if (!scene.drafts.fixes?.includes("](")) await attach();
	} else if ((at === "slash" || at === "files") && field) {
		field.setSelectionRange(field.value.length, field.value.length);
		field.click();
	}
	// The upload has landed once its reference is in the text.
	for (let i = 0; at === "attach" && i < 40; i++) {
		if (Object.values(scene.drafts).some((x) => x.includes("]("))) break;
		await settle(50);
	}
	await settle(at === "files" ? 350 : 80);
	$(".qp-form")?.scrollIntoView({ block: "nearest" });
}
// The second press of a double-click must not answer what moved under it, nor
// a press that was on its way when a reply arrived.
let quietUntil = 0;
let leave: number | undefined;
const without = (from: Record<string, string>, id: string) => {
	const { [id]: _gone, ...rest } = from;
	return rest;
};
const act: Act = {
	answer(q, text, row) {
		if (performance.now() < quietUntil) return;
		quietUntil = performance.now() + 500;
		const unsent = row ? scene.drafts[q.id]?.trim() : "";
		const page = scene.page;
		draw({
			answers: { ...scene.answers, [q.id]: text },
			drafts: without(scene.drafts, q.id),
			left: unsent ? { ...scene.left, [q.id]: unsent } : scene.left,
			sent: [...scene.sent, text],
			field: undefined,
		});
		later(page ? ".qp-done" : `[data-question="${q.id}"] .qp-done`);
		// As in production the answered page gives way to the list, once the
		// answer has been seen to land.
		clearTimeout(leave);
		if (page)
			leave = window.setTimeout(() => {
				if (scene.page !== page || scene.now) return;
				draw({ page: undefined });
				later(`[data-question="${q.id}"] .qp-done`);
			}, 1100);
	},
	ask(q, text) {
		draw({
			asked: {
				...scene.asked,
				[q.id]: [...(scene.asked[q.id] ?? []), { text, state: "queued" }],
			},
			asks: without(scene.asks, q.id),
			field: undefined,
		});
		requestAnimationFrame(() =>
			$(".qp-thread > :last-child")?.scrollIntoView({ block: "nearest" }),
		);
		later("[data-testid=qp-ask]");
	},
	open(id, field) {
		clearTimeout(leave);
		const from = scene.page;
		draw({
			page: id,
			field: field ?? (id && scene.drafts[id] ? "own" : undefined),
		});
		if (!id && from) later(`[data-more="${from}"]`);
	},
	field(field) {
		draw({ field });
	},
	hint: (hint) => draw({ hint }),
	draft: (id, text) => draw({ drafts: { ...scene.drafts, [id]: text } }),
	askDraft: (id, text) => draw({ asks: { ...scene.asks, [id]: text } }),
	toMessage(id, message) {
		clearTimeout(leave);
		// The conversation has to be in sight for the text to be found there.
		const beside = innerWidth > 480;
		draw({
			message,
			left: without(scene.left, id),
			drafts: without(scene.drafts, id),
			full: false,
			open: beside,
			...(beside && { w: 420, base: 420 }),
		});
		requestAnimationFrame(() => $(".ah-composer textarea")?.focus());
	},
};

const names = ["Yksi palsta", "Kaksi puolta", "Vastaukset alhaalla"];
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
		clearTimeout(leave);
		const page = scene.page ?? false;
		// Changing direction keeps the case, the width and the comparison; ↻ and a
		// new case start over.
		const next =
			requested ??
			start({
				v,
				f: scene.f,
				at: scene.at,
				w: scene.base,
				now: scene.now && v === scene.v,
				page,
			});
		const asked = !!requested;
		requested = undefined;
		draw(next);
		if (!asked) void play(next.at);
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
		widths,
		state: () => ({ ...scene }),
		edges,
		reply,
		attach,
		async show(change: Request = {}) {
			const { theme, scroll } = change;
			if (theme) html.dataset.theme = theme;
			requested = start(change);
			picker.querySelectorAll("button")[requested.v - 1].click();
			await frames();
			await frames();
			await play(scene.at);
			if (scroll) {
				const pane = $(".qp-scroll") ?? $(".ah-question-panel-body");
				if (scroll === "end") pane?.scrollTo(0, pane.scrollHeight);
				else
					$(".qp-decide, .ah-question-answers")?.scrollIntoView({
						block: "start",
					});
				await frames();
			}
			return { ...scene };
		},
	},
});
