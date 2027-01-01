import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { PermissionQuestion } from "../../../../web/src/components/PermissionQuestion";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Shell } from "./shell";
import {
	axes,
	cases,
	message,
	names,
	reasons,
	roles,
	start,
	type Scene,
} from "./model";
import "./round.css";

export const title = "Agentin rivi Teams-viestissä · 1";
export const check = {
	ready: ".review",
	clicks: [
		[
			"#settings",
			"#enabled",
			"#back",
			"#words",
			"#choice1",
			"#back",
			"summary",
			"summary",
			"[data-testid=permission-allow]",
			"#again",
		],
		[
			"#once",
			"#once",
			"#admin",
			"#required",
			"#back",
			"[data-testid=permission-deny]",
			"#again",
		],
		[
			"#role1",
			"#role2",
			"#words",
			"#choice1",
			"#back",
			"[data-testid=permission-stop]",
			"#again",
		],
	],
};
const html = document.documentElement;
html.dataset.theme = initialTheme(["light", "dark"]);
setPersonalLanguage("fi");
const params = new URLSearchParams(location.search);
let scene = start({
	at: (params.get("at") || "chat") as Scene["at"],
	en: params.has("en"),
	now: params.has("now"),
});
const root = createRoot(document.getElementById("root")!);
let revision = 0;
function draw(change: Partial<Scene>) {
	scene = { ...scene, ...change };
	flushSync(() => root.render(<Round key={revision} s={scene} />));
}
function reset(input: Partial<Scene>) {
	revision++;
	draw(start(input));
}
function Panel({ s }: { s: Scene }) {
	const dialog = useRef<HTMLDialogElement>(null);
	useLayoutEffect(() => {
		const d = dialog.current!;
		d.showModal();
		return () => d.close();
	}, []);
	const close = () => draw({ panel: undefined });
	const personal = s.panel === "personal";
	return (
		<dialog ref={dialog} aria-labelledby="setting-title" onCancel={close}>
			{s.panel === "words" ? (
				<>
					<small>
						Sanamuoto · {names[s.v - 1]}
						{s.v === 3 ? " · " + roles[s.role] : ""}
					</small>
					<h2 id="setting-title">Miten kertoisit avusta?</h2>
					{message(s).options.map(([fi, en], i) => (
						<label className="option" key={fi}>
							<input
								type="radio"
								name="choice"
								id={`choice${i}`}
								checked={s.wording === i}
								onChange={() => draw({ wording: i })}
							/>
							<span>
								{fi}
								<small lang="en">{en}</small>
							</span>
						</label>
					))}
					<p>{reasons[s.v - 1]}</p>
				</>
			) : (
				<>
					<small>
						{personal
							? "Asetukset › Integraatiot › Microsoft 365 › anna@example.org"
							: "Palvelin › Integraatiot › Microsoft 365 › Organisaatiot › Kevätnäyttely"}
					</small>
					<h2 id="setting-title">Teams-viestit</h2>
					{personal ? (
						<label className="option">
							<input
								type="checkbox"
								id="enabled"
								checked={s.required || s.enabled}
								disabled={s.required}
								onChange={() => draw({ enabled: !s.enabled, once: undefined })}
							/>
							<span>
								Kerro viestissä agentin avusta
								<small>
									{s.required
										? "Ylläpitäjä vaatii rivin. Et voi poistaa sitä."
										: "Lisää rivi myös itse kirjoittamiini ja sanelemiini viesteihin."}
								</small>
							</span>
						</label>
					) : (
						<label className="option">
							<input
								type="checkbox"
								id="required"
								checked={s.required}
								onChange={() =>
									draw({ required: !s.required, once: undefined })
								}
							/>
							<span>
								Vaadi maininta agentin avusta
								<small>
									{s.required
										? "Kukaan organisaatiossa ei voi jättää riviä pois."
										: "Rivi on oletuksena mukana. Jokainen voi poistaa sen."}
								</small>
							</span>
						</label>
					)}
					<p>
						{personal
							? "Valinta koskee tämän tilin kautta Habitatista lähteviä viestejä."
							: "Sääntö koskee kaikkia tämän organisaation tilejä Habitatissa."}{" "}
						{s.v === 2
							? "Jos rivi ei ole pakollinen, voit valita sen myös viesti kerrallaan."
							: s.v === 3
								? "Lähettäjä kertoo agentin osuuden."
								: "Rivi tulee viestin loppuun."}
					</p>
				</>
			)}
			<ControlButton variant="primary" size="page" id="back" onPress={close}>
				Takaisin viestiin
			</ControlButton>
		</dialog>
	);
}
function Preview({ s }: { s: Scene }) {
	const { body, line, stake } = message(s);
	const policy = s.required
		? "Ylläpitäjä vaatii rivin."
		: line
			? ""
			: "Rivi on pois käytöstä.";
	return (
		<>
			{stake}
			{s.v === 3 && line && (
				<span className="roles" role="radiogroup" aria-label="Agentin osuus">
					<b>Agentti</b>
					{roles.map((name, i) => (
						<label key={name}>
							<input
								type="radio"
								name="role"
								id={`role${i}`}
								checked={s.role === i}
								onChange={() => draw({ role: i })}
							/>
							{name}
						</label>
					))}
				</span>
			)}
			<span className="paper" lang={s.en ? "en" : "fi"}>
				<span>{body}</span>
				{s.v !== 2 && line && (
					<span className="line" aria-live="polite">
						{line}
					</span>
				)}
			</span>
			{s.v === 2 ? (
				<span className="separate">
					<label>
						<input
							id="once"
							type="checkbox"
							disabled={s.required}
							checked={!!line}
							onChange={() => draw({ once: !line })}
						/>
						Lisää loppuun maininta agentin avusta
					</label>
					<span aria-live="polite" lang={s.en ? "en" : "fi"}>
						{line}
					</span>
					<small>
						{s.required ? policy : "Valinta koskee vain tätä viestiä."}
					</small>
				</span>
			) : null}
			<span className="settings">
				{s.v !== 2 && policy}
				<button
					id="settings"
					type="button"
					onClick={() => draw({ panel: "personal" })}
				>
					Rivin asetukset
				</button>
			</span>
		</>
	);
}
function Round({ s }: { s: Scene }) {
	const [hint, say] = useState("");
	useLayoutEffect(() => {
		if (!hint) return;
		const id = setTimeout(() => say(""), 2200);
		return () => clearTimeout(id);
	}, [hint]);
	const m = message(s);
	const again = () => reset({ ...s, decision: undefined, once: undefined });
	const finish = (decision: Scene["decision"]) => {
		draw({ decision });
		document.getElementById("again")?.focus();
	};
	return (
		<>
			<header className="review">
				<div className="tools">
					<select
						aria-label="Tilanne"
						value={s.at}
						onChange={(e) => {
							const at = e.target.value as Scene["at"];
							reset({
								v: s.v,
								en: s.en,
								now: s.now,
								at,
								wording: s.wording,
								...(at !== "off" &&
								at !== "required" &&
								s.at !== "off" &&
								s.at !== "required"
									? { enabled: s.enabled, required: s.required }
									: {}),
							});
							document
								.querySelector<HTMLSelectElement>(".tools select")
								?.focus();
						}}
					>
						{Object.entries(cases).map(([id, text]) => (
							<option key={id} value={id}>
								{text}
							</option>
						))}
					</select>
					<button
						id="language"
						onClick={() => draw({ en: !s.en, decision: undefined })}
					>
						Viesti: {s.en ? "EN" : "FI"}
					</button>
					<button
						id="now"
						aria-pressed={s.now}
						onClick={() => draw({ now: !s.now, decision: undefined })}
					>
						Nykytila
					</button>
					<button
						id="theme"
						onClick={() => {
							html.dataset.theme =
								html.dataset.theme === "dark" ? "light" : "dark";
						}}
					>
						Teema
					</button>
					{!s.now && !s.decision && (
						<>
							<button id="words" onClick={() => draw({ panel: "words" })}>
								Sanamuoto
							</button>
							<button id="admin" onClick={() => draw({ panel: "admin" })}>
								Ylläpitäjä
							</button>
						</>
					)}
					{s.decision && (
						<button id="again" onClick={again}>
							Uudelleen
						</button>
					)}
				</div>
				<output>
					{hint ||
						(s.decision
							? s.decision === "allow"
								? "Lupa annettu. Kokeilu ei lähetä viestiä."
								: "Viestiä ei lähetetty."
							: s.now
								? "Nykytila: kortti näyttää tekstin alun ilman agentin riviä."
								: axes[s.v - 1])}
				</output>
			</header>
			<div className="product">
				<Shell
					prompt={m.prompt}
					action={m.action}
					hint={say}
					settings={() =>
						s.now
							? say("Nykytilassa ei ole rivin asetuksia.")
							: draw({ panel: "personal" })
					}
					admin={() =>
						s.now
							? say("Nykytilassa ei ole rivin asetuksia.")
							: draw({ panel: "admin" })
					}
					decision={s.decision}
				>
					<PermissionQuestion
						requestId={JSON.stringify([m.content, s.now, s.required])}
						available
						onAnswer={finish}
						onStop={() => finish("stop")}
						permission={{
							action: m.action,
							account: { provider: "Microsoft", address: "anna@example.org" },
							call: m.call,
							// Only the prototype fills the production text slot with inline content.
							consequence: s.now
								? m.today
								: ((<Preview s={s} />) as unknown as string),
						}}
					/>
				</Shell>
			</div>
			{s.panel && <Panel s={s} />}
		</>
	);
}
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.dataset.position = "top";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
html.append(picker);
let requested: Partial<Scene> | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		reset(
			requested ?? {
				v,
				at: scene.at,
				en: scene.en,
				enabled: scene.enabled,
				required: scene.required,
				now: v === scene.v && scene.now,
			},
		);
		requested = undefined;
	},
};
document.addEventListener("keydown", (e) => {
	if (
		scene.panel ||
		(e.target instanceof Element &&
			e.target.closest("[role=menu], [role=dialog]"))
	)
		e.stopImmediatePropagation();
});
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
const frame = () => new Promise((r) => requestAnimationFrame(r));
Object.assign(window, {
	teams: {
		cases,
		names,
		state: () => ({ ...scene, ...message(scene) }),
		async show({
			theme,
			scroll,
			technical = false,
			...input
		}: Partial<Scene> & {
			theme?: string;
			scroll?: "end" | "start";
			technical?: boolean;
		} = {}) {
			if (theme) html.dataset.theme = theme;
			requested = start(input);
			picker.querySelectorAll("button")[requested.v! - 1].click();
			await frame();
			await document.fonts.ready;
			await frame();
			const details = document.querySelector<HTMLDetailsElement>(
				".ah-permission-tech",
			);
			if (details) details.open = technical;
			const dock = document.querySelector(".ah-composer-stack");
			if (dock) dock.scrollTop = scroll === "end" ? dock.scrollHeight : 0;
			await frame();
			return { ...scene };
		},
	},
});
