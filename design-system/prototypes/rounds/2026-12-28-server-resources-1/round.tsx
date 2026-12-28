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
import { WarningBannerView } from "../../../../web/src/components/WarningBanner";
import { Button } from "../../../../web/src/components/Button";
import {
	AssistantMessage,
	UserMessage,
} from "../../../../web/src/components/Conversation";
import { defaults, facts, moments, type Scene, type Moment } from "./model";
import { Monitor, RecordOfContact, type Props } from "./monitor";
import "./round.css";

export const title = "Palvelimen tila · 1";
export const check = {
	ready: ".review",
	clicks: [
		["#day", "#people", "#role"],
		["#sign", "#details", "#day"],
		["#details", "#day", "#role"],
	],
};

function Situation({ s, set }: Props) {
	const { offline, past, alert, stamp, own, title, advice } = facts(s);
	const quiet = s.at === "normal";
	const page = s.admin && s.v === 1;
	if (quiet && !page && s.v !== 2) return null;
	const detail = s.detail || s.at === "history";
	return (
		<div className="situation">
			{!quiet && (
				<WarningBannerView
					tone={
						offline
							? "danger"
							: alert || s.at === "disk" || s.at === "limit"
								? "warning"
								: s.stopped || s.at === "back"
									? "success"
									: "neutral"
					}
					title={title}
				>
					{advice}{" "}
					{offline && (
						<>Luonnos säilyy. {s.admin && s.at === "busy" && "Vastaus 503. "}</>
					)}
					<span className="stamp">
						{offline ? "Viimeisin mittaus" : "Klo"} {stamp}
					</span>
				</WarningBannerView>
			)}
			{quiet && !page && (
				<strong>
					{title} · {stamp}
				</strong>
			)}
			{(s.v === 2 || own || s.at === "other" || s.at === "limit") &&
				!page &&
				!offline && (
					<div className="job">
						<strong>Oma työ · Kuvien käsittely</strong>
						<span>
							{s.stopped || s.at === "limit"
								? "Pysähtyi"
								: own
									? "18 Gt muistia"
									: "0,8 Gt muistia"}{" "}
							· {stamp}
						</span>
					</div>
				)}
			<div className="actions">
				{offline && (
					<Button
						size="row"
						label="Yritä uudelleen"
						data-testid="retry"
						onPress={() => set({ at: "back", cursor: undefined })}
					/>
				)}
				{own && !s.confirm && (
					<Button
						variant="secondary"
						size="row"
						label="Pysäytä kuvien käsittely…"
						data-testid="stop"
						onPress={() => set({ confirm: true })}
					/>
				)}
				{s.confirm && (
					<>
						<span>Keskeneräiset kuvat voivat jäädä tallentamatta.</span>
						<Button
							variant="danger"
							size="row"
							label="Pysäytä työ"
							data-testid="confirm"
							onPress={() =>
								set({ confirm: false, stopped: true, cursor: undefined })
							}
						/>
						<Button
							size="row"
							variant="quiet"
							label="Peruuta"
							onPress={() => set({ confirm: false })}
						/>
					</>
				)}
				{s.at !== "history" && ((!page && s.admin) || past) && (
					<button
						className="link"
						id="details"
						aria-expanded={detail}
						onClick={() => set({ detail: !detail })}
					>
						{detail
							? "Piilota tiedot"
							: past
								? "Mitä tapahtui?"
								: "Näytä mittaukset"}
					</button>
				)}
			</div>
			{detail && past && <RecordOfContact admin={s.admin} />}
			{s.admin && !page && detail && (
				<button
					id="people"
					aria-pressed={s.people}
					onClick={() => set({ people: !s.people })}
				>
					{s.people ? "Tileittäin" : "Vain palvelin"} ⇄
				</button>
			)}
			{s.admin && (page || detail) && <Monitor s={s} set={set} />}
		</div>
	);
}

function Chat({ s, set }: Props) {
	const { offline, alert, title, stamp } = facts(s);
	const side = s.v === 2;
	const message = "Tee näyttelyn kuvista painokelpoiset versiot.";
	const reply =
		"Rajasin kuvat arkin kokoon. Teen jokaisesta erillisen tiedoston.";
	const copy = (text: string) => () => set({ copy: text });
	return (
		<div className={`layout ${side ? "with-side" : ""}`}>
			{side && (
				<aside>
					<div className="workspace">
						<small>Työtila</small>
						<h2>Kevätnäyttely</h2>
						<p>Kuvien käsittely</p>
					</div>
					<button
						id="sign"
						className={alert || offline || s.at === "disk" ? "attention" : ""}
						aria-expanded={s.open}
						onClick={() => set({ open: !s.open })}
					>
						<span>
							<strong>Palvelin · {stamp}</strong>
							<br />
							{s.open
								? "Piilota tiedot"
								: s.at === "normal"
									? "Tilaa on"
									: title}
						</span>
						<b>{s.open ? "−" : "+"}</b>
					</button>
					{s.open && <Situation s={s} set={set} />}
				</aside>
			)}
			<article>
				<header className="bar">
					<small>Kevätnäyttely</small>
					<h2>Kuvien käsittely</h2>
				</header>
				<div className="thread">
					<ol className="ah-feed">
						<li data-kind="user">
							<UserMessage
								sourceText={message}
								time="12.54"
								onCopy={copy(message)}
							>
								{message}
							</UserMessage>
						</li>
						<li data-kind="assistant">
							<AssistantMessage time="12.55" onCopy={copy(reply)}>
								{reply}
							</AssistantMessage>
						</li>
					</ol>
					{s.copy && (
						<div className="copy">
							<label>
								Kopioi valittu teksti
								<textarea
									readOnly
									autoFocus
									onFocus={(e) => e.target.select()}
									value={s.copy}
								/>
							</label>
							<button onClick={() => set({ copy: undefined })}>Sulje</button>
						</div>
					)}
					{s.v === 3 && <Situation s={s} set={set} />}
					{s.sent.map((text, i) => (
						<UserMessage key={i} sourceText={text} onCopy={copy(text)}>
							{text}
						</UserMessage>
					))}
					<div className="compose">
						{s.v === 1 && <Situation s={s} set={set} />}
						{side &&
							!s.open &&
							(offline ||
								alert ||
								s.at === "disk" ||
								s.at === "limit" ||
								s.at === "missing" ||
								s.at === "back") && (
								<button
									className="prompt"
									onClick={() => {
										set({ open: true });
										document
											.querySelector("#sign")
											?.scrollIntoView({ block: "start" });
									}}
								>
									{offline
										? "Luonnos säilyy. Tarkista yhteys"
										: s.at === "limit"
											? "Työn muistiraja tuli vastaan. Katso tiedot"
											: s.at === "back"
												? "Yhteys palasi. Katso tiedot"
												: "Odota ennen uutta isoa työtä. Katso syy"}
								</button>
							)}
						<div className="draft">
							<textarea
								rows={2}
								aria-label="Viesti"
								placeholder="Kirjoita viesti"
								value={s.draft}
								onChange={(e) => set({ draft: e.target.value })}
							/>
							<button
								disabled={offline || !s.draft.trim()}
								onClick={() => set({ sent: [...s.sent, s.draft], draft: "" })}
							>
								Lähetä
							</button>
						</div>
					</div>
				</div>
			</article>
		</div>
	);
}

function Round({ s, set }: Props) {
	const reset = (patch: Partial<Scene>) =>
		set({
			open: false,
			detail: false,
			confirm: false,
			cursor: undefined,
			...patch,
		});
	return (
		<>
			<section className="review">
				<strong>Missä huomaat, että muisti on vähissä?</strong>
				<div className="tools">
					<select
						aria-label="Tilanne"
						value={s.at}
						onChange={(e) =>
							reset({ at: e.target.value as Moment, stopped: false })
						}
					>
						{Object.entries(moments).map(([id, name]) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
					<button id="role" onClick={() => reset({ admin: !s.admin })}>
						{s.admin ? "Ylläpitäjä" : "Käyttäjä"} ⇄
					</button>
					{s.admin && s.v === 1 && (
						<button
							id="people"
							aria-pressed={s.people}
							onClick={() => set({ people: !s.people })}
						>
							{s.people ? "Tileittäin" : "Vain palvelin"} ⇄
						</button>
					)}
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
			<main data-v={s.v} data-at={s.at}>
				{s.v === 1 && s.admin ? (
					<div className="page">
						<small>Ylläpito / Palvelin</small>
						<h1>Palvelimen tila</h1>
						<Situation s={s} set={set} />
					</div>
				) : (
					<Chat s={s} set={set} />
				)}
			</main>
		</>
	);
}
setPersonalLanguage("fi");
const html = document.documentElement;
html.lang = "fi";
html.dataset.theme = initialTheme(["light", "dark"]);
const params = new URLSearchParams(location.search);
let scene = {
	...defaults,
	at: (params.get("at") || "low") as Moment,
	admin: params.get("role") !== "user",
};
const root = createRoot(document.getElementById("root")!);
function draw(change: Partial<Scene>) {
	scene = { ...scene, ...change };
	flushSync(() => root.render(<Round s={scene} set={draw} />));
}
const names = ["Sivu", "Reuna", "Keskustelu"];
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>`;
html.append(picker);
let requested: Scene | undefined;
const stage = {
	set innerHTML(v: number | "") {
		if (!v) return;
		draw(
			requested ?? {
				v,
				open: false,
				detail: false,
				confirm: false,
				cursor: undefined,
			},
		);
		requested = undefined;
		window.scrollTo(0, 0);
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
			requested = { ...defaults, ...change };
			picker.querySelectorAll("button")[requested.v - 1].click();
			return new Promise((resolve) =>
				requestAnimationFrame(() => resolve({ ...scene })),
			);
		},
	},
});
