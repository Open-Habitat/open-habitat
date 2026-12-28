import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/NewConversationTools.css";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import {
	AppShell,
	WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import {
	UserMessage,
	Composer,
} from "../../../../web/src/components/Conversation";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { Card } from "./card";
import {
	start,
	moments,
	ask,
	change,
	rename,
	name,
	sign,
	fault,
	cards,
	type Scene,
	type Moment,
	type Props,
} from "./model";
import "./round.css";
export const title = "Omat kortit · 1";
export const check = {
	ready: ".review",
	clicks: [
		[
			"[data-testid=send]",
			"#pin",
			".manage",
			"#edit",
			"[data-testid=send]",
			"#see",
		],
		[
			"[data-testid=send]",
			"#pin",
			'[data-card="0"] .manage',
			"#edit",
			"[data-testid=send]",
			"#see",
		],
		[
			"[data-testid=send]",
			"#pin",
			'[data-card="0"] .manage',
			"#edit",
			"[data-testid=send]",
			"#see",
		],
	],
};
const place = ["sivupalkkiin", "Omat-sivulle", "aloitussivulle"];
function Product({ s, set }: Props) {
	const phone = () => matchMedia("(max-width:800px)").matches;
	const [mobile, resize] = useState(phone),
		[folded, fold] = useState(false);
	useEffect(() => {
		const update = () => resize(phone());
		window.addEventListener("resize", update);
		return () => window.removeEventListener("resize", update);
	}, []);
	const schedules = s.page === "schedules",
		talk = s.page === "talk",
		home = s.page === "home",
		showCards = !schedules && !talk && (!home || s.v === 3),
		blocked = s.at === "blocked";
	const cardPage = s.v === 3 ? "home" : "cards";
	const title = schedules
		? "Korttien ajastukset"
		: talk
			? "Päivän vastaukset"
			: home
				? "Uusi keskustelu"
				: s.v === 1
					? "Omat kortit"
					: "Omat";
	function go(page: Scene["page"], patch: Partial<Scene> = {}) {
		document
			.querySelector<HTMLButtonElement>(
				".ah-mobile-open [data-testid=close-navigation]",
			)
			?.click();
		set({ page, manage: false, confirm: false, notice: "", ...patch });
		document.querySelector(".scroll")?.scrollTo(0, 0);
	}
	const open = (id: number, patch: Partial<Scene> = {}) =>
		go(cardPage, { id, ...patch });
	const newTalk = () => go("home");
	const compact = folded && !mobile;
	useEffect(() => {
		if (showCards && s.id !== s.order[0] && s.order.includes(s.id))
			document
				.querySelector(`[data-card="${s.id}"]`)
				?.scrollIntoView({ block: "nearest" });
	}, [showCards, s.id]);
	const rail = (
		<WorkspaceRail
			newShellPlaces={
				blocked || (!s.order.length && !s.removed.length)
					? []
					: [
							{
								id: "schedules",
								label: "Ajastukset",
								shortLabel: "Ajastukset",
								testId: "schedules",
								icon: placeIcon("schedules"),
								said: "Korttien ajastukset",
								onOpen: () => go("schedules"),
							},
						]
			}
			phoneLayout={mobile}
			collapsed={compact}
			onToggle={() => fold(!folded)}
			onNew={newTalk}
			now={
				!compact && (
					<div className="navlist">
						{s.v === 1 && s.order.length > 0 && (
							<>
								<b>Omat kortit</b>
								{s.order.map((id) => (
									<button
										key={id}
										data-open={id}
										aria-current={showCards && s.id === id}
										onClick={() => open(id)}
									>
										{name(s, id)}
										<span>{sign(s, id)}</span>
									</button>
								))}
							</>
						)}
						{s.v === 2 && !!s.order.length && (
							<button
								id="mine"
								aria-current={showCards}
								onClick={() => open(s.order[0])}
							>
								Omat {s.order.some((i) => fault(s, i)) && <span>Tarkista</span>}
							</button>
						)}
						<b>Keskustelut</b>
						<button aria-current={talk} onClick={() => go("talk")}>
							Päivän vastaukset
						</button>
					</div>
				)
			}
		/>
	);
	function send() {
		const message = s.draft.trim();
		if (!message) return;
		const patch: Partial<Scene> = {
			message,
			draft: "",
			draftId: undefined,
			proposal: "",
			reply: "",
		};
		if (blocked)
			patch.reply =
				"Ylläpitäjä ei salli omia kortteja. Voin tehdä listan tähän keskusteluun.";
		else if (message === rename && s.order.includes(0) && s.order.length > 1)
			Object.assign(patch, { proposal: "move", id: 0 });
		else if (message === change && s.order.includes(0))
			Object.assign(patch, {
				id: 0,
				changed: true,
				reply: "Rajasin listan kahteen vastaukseen. Kortti on jo ajan tasalla.",
			});
		else if (message.startsWith("Lisää korttiin") && s.order.includes(s.id))
			Object.assign(patch, {
				sources: [...s.sources, s.id],
				reply: "Lisäsin tietolähteen kortin loppuun.",
			});
		else if (s.draftId != null && message === cards[s.draftId][2])
			patch.reply = [
				"Vahvista ensin toimitus. Luonnos: ”Sopii, otamme saven vastaan huomenna aamulla.”",
				"Eniten uusia kävijöitä tuli kurssikirjeestä.",
				"Sunnuntaina kello 8–9 huollon ajan.",
				"Neljä paikkaa.",
				"Vasta kun lämpö on laskenut alle sadan asteen.",
				"Kolme kuppitilausta.",
				"Kalenterissasi on tilaa kello 18.",
				"Sininen aamukuppi.",
				"Kurssille tarvitaan 18 kiloa. Savi riittää.",
				"Viisi noutajaa puuttuu.",
			][s.draftId];
		else if (!s.order.includes(0))
			Object.assign(patch, { proposal: "pin", id: 0 });
		else
			patch.reply =
				"Tässä kokeilussa voit rajata vastauslistaa tai vaihtaa kortin nimen ja paikan.";
		go("talk", patch);
	}
	const pin = s.proposal === "pin",
		move = s.proposal === "move";
	const response = pin
		? "Poimin viesteistäsi vastaukset, joita sinulta odotetaan tänään. Tässä ehdotus kortiksi."
		: move
			? "Nimi ja paikka vaihtuvat vasta, kun hyväksyt ne."
			: s.reply;
	const help = !blocked && !s.order.length && !s.proposal;
	const restore = (id: number) =>
		open(id, {
			order: [id, ...s.order],
			removed: s.removed.filter((i) => i !== id),
			notice: s.paused.includes(id)
				? "Kortti palautettu. Ajastus on vielä tauolla."
				: "Kortti palautettu ilman ajastusta.",
			manage: true,
		});
	const main = (
		<div className="desk">
			<header className="spread">
				<h1>{title}</h1>
				<div className="pair">
					{(showCards || schedules) && (
						<ControlButton
							size="row"
							variant="quiet"
							onPress={() => go("talk")}
						>
							Keskusteluun
						</ControlButton>
					)}
					{talk && s.order.length > 0 && (
						<ControlButton
							size="row"
							id="see"
							onPress={() => open(s.order.includes(s.id) ? s.id : s.order[0])}
						>
							{s.v === 1
								? s.order.includes(s.id)
									? "Näytä kortti"
									: "Omat kortit"
								: s.v === 2
									? "Omat"
									: "Aloitussivulle"}
						</ControlButton>
					)}
					<span className="meta">14.05</span>
				</div>
			</header>
			<div className="scroll" key={s.page + s.message}>
				<div className={talk ? "inner thread" : "inner"}>
					{schedules &&
						s.order.map((id) => (
							<div key={id} className="spread recovery">
								<b>{name(s, id)}</b>
								{fault(s, id) === "deleted"
									? "Ajastus poistettu"
									: s.paused.includes(id)
										? "Tauolla"
										: "Tunnin välein · seuraava klo 15"}
								<ControlButton
									size="row"
									className="inspect"
									onPress={() => open(id, { manage: true })}
								>
									Näytä kortti
								</ControlButton>
							</div>
						))}
					{s.notice && <p role="status">{s.notice}</p>}
					{s.removed.map((id) => (
						<div className="pair recovery" key={id}>
							Poistettu: {name(s, id)}
							<ControlButton
								size="row"
								className="restore"
								onPress={() => restore(id)}
							>
								Palauta
							</ControlButton>
						</div>
					))}
					{showCards && s.order.length > 0 && (
						<>
							{s.v === 1 && (
								<div className="tabs">
									{s.order.map((i) => (
										<button
											key={i}
											aria-current={s.id === i}
											onClick={() => open(i)}
										>
											{name(s, i)} · {sign(s, i)}
										</button>
									))}
								</div>
							)}
							{s.v === 3 && <h2 className="group">Omat kortit</h2>}
							<div className={s.v === 1 ? "single" : "grid"}>
								{(s.v === 1
									? [s.order.includes(s.id) ? s.id : s.order[0]]
									: s.order
								).map((id) => (
									<Card s={s} set={set} id={id} key={id} />
								))}
							</div>
						</>
					)}
					{talk && (
						<>
							{s.message ? (
								<UserMessage time="14.01" sourceText={s.message}>
									{s.message}
								</UserMessage>
							) : (
								<>
									<UserMessage
										time="13.58"
										sourceText="Mitä minun pitää hoitaa tänään?"
									>
										Mitä minun pitää hoitaa tänään?
									</UserMessage>
									<AgentTurn
										steps={[
											{
												kind: "text",
												key: "intro",
												text: "Kolme viestiä odottaa vastaustasi.",
												node: "Kolme viestiä odottaa vastaustasi. Vahvista ensin saven toimitus klo 14.30 mennessä.",
												at: new Date("2026-12-28T13:59:00").getTime(),
											},
										]}
									/>
								</>
							)}
							{response && (
								<AgentTurn
									steps={[
										{
											kind: "text",
											key: "reply",
											text: response,
											node: response,
											at: new Date("2026-12-28T14:02:00").getTime(),
										},
									]}
								/>
							)}
							{s.proposal &&
								(!move || (s.order.length > 1 && s.order.includes(0))) && (
									<div className="proposal">
										{pin ? (
											<>
												<Card preview id={0} s={s} set={set} />
												<p>
													Kiinnitys aloittaa viestien tarkistuksen tasatunnein.
													Se kuluttaa omaa käyttökiintiötäsi. Seuraava tarkistus
													klo 15.
												</p>
											</>
										) : (
											<p>
												<b>{name(s, 0)} → Vastaa tänään</b>
												<br />
												Paikka {s.order.indexOf(0) + 1} → 2 ·{" "}
												{name(s, s.order.filter((i) => i !== 0)[0])} ensin
											</p>
										)}
										<div className="pair">
											<ControlButton
												size="row"
												variant="primary"
												id={pin ? "pin" : "accept"}
												onPress={() => {
													const order = s.order.filter((i) => i !== 0);
													order.splice(pin ? 0 : 1, 0, 0);
													open(0, {
														order,
														accepted: !pin,
														removed: s.removed.filter((i) => i !== 0),
														paused: s.paused.filter((i) => !pin || i !== 0),
														reply: pin
															? "Kortti kiinnitetty. Päivitän sen tasatunnein."
															: "Nimi ja paikka vaihdettu.",
														proposal: "",
													});
												}}
											>
												{pin ? "Kiinnitä " + place[s.v - 1] : "Hyväksy muutos"}
											</ControlButton>
											<ControlButton
												size="row"
												id="reject"
												onPress={() =>
													set({
														proposal: "",
														reply: pin
															? "En kiinnittänyt korttia enkä aloittanut ajastusta."
															: "Nimi ja paikka säilyivät ennallaan.",
													})
												}
											>
												Ei nyt
											</ControlButton>
										</div>
									</div>
								)}
							{s.message === change && s.changed && s.order.includes(0) && (
								<div className="proposal">
									<Card preview id={0} s={s} set={set} />
								</div>
							)}
							{s.message === change &&
								s.changed &&
								s.order.length > 1 &&
								s.order.includes(0) &&
								!s.accepted && (
									<ControlButton
										size="row"
										id="move"
										onPress={() => set({ draft: rename })}
									>
										Pyydä uutta nimeä ja paikkaa
									</ControlButton>
								)}
						</>
					)}
					{help && (
						<details>
							<summary>Miten saan oman kortin?</summary>
							<p>
								Kerro, mitä haluat pitää näkyvissä. Näet kortin ennen kuin
								kiinnität sen {place[s.v - 1]}.
							</p>
							<ControlButton
								size="row"
								id="example"
								onPress={() =>
									go("talk", {
										message: "",
										reply: "",
										proposal: "",
										draft: ask,
										draftId: undefined,
									})
								}
							>
								Kokeile esimerkillä
							</ControlButton>
						</details>
					)}
					{home && blocked && <p>Ylläpitäjä ei salli omia kortteja.</p>}
				</div>
			</div>
			{(talk || home) && (
				<div className="ah-composer-stack">
					<div className="ah-composer-hold">
						<Composer
							value={s.draft}
							onChange={(draft) => set({ draft })}
							activity="idle"
							selectedWorkingMode="steer"
							onModeChange={() => {}}
							onSendNow={send}
							onSteer={send}
							onFollowUp={send}
							editorAvailability={{ state: "enabled" }}
							idlePlaceholder="Kirjoita viesti"
						/>
					</div>
				</div>
			)}
		</div>
	);
	return (
		<AppShell
			newShellPlus={{ onPress: newTalk, unsent: !!s.draft }}
			mobileTitle={title}
			rail={rail}
			main={main}
		/>
	);
}
function Round({ s, set }: Props) {
	return (
		<>
			<section className="review">
				<select
					aria-label="Tilanne"
					value={s.at}
					onChange={(e) => reset(s.v, e.target.value as Moment)}
				>
					{Object.entries(moments).map(([id, label]) => (
						<option key={id} value={id}>
							{label}
						</option>
					))}
				</select>
				<button
					onClick={() =>
						(html.dataset.theme =
							html.dataset.theme === "dark" ? "light" : "dark")
					}
				>
					Teema
				</button>
			</section>
			<div className="product" data-v={s.v} data-at={s.at}>
				<MemoryRouter key={revision}>
					<Product s={s} set={set} />
				</MemoryRouter>
			</div>
		</>
	);
}
setPersonalLanguage("fi");
const html = document.documentElement;
html.dataset.theme = initialTheme(["light", "dark"]);
const at = new URLSearchParams(location.search).get("at") as Moment;
let scene = start(1, Object.hasOwn(moments, at) ? at : "ask"),
	revision = 0;
const root = createRoot(document.getElementById("root")!);
function draw(patch: Partial<Scene>) {
	scene = { ...scene, ...patch };
	flushSync(() => root.render(<Round s={scene} set={draw} />));
}
function reset(v: number, at: Moment) {
	revision++;
	scene = start(v, at);
	draw({});
}
const names = ["Sivupalkki", "Omat", "Aloitus"];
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
		scene =
			requested ??
			(v === scene.v
				? start(v, scene.at)
				: {
						...scene,
						v,
						page:
							scene.page === "cards" && v === 3
								? "home"
								: scene.page === "home" && scene.v === 3 && scene.order.length
									? "cards"
									: scene.page,
					});
		requested = undefined;
		draw({});
	},
};
new Function("stage", "variants", "history", pickerSource)(
	stage,
	names.map((_, i) => () => i + 1),
	{ replaceState() {} },
);
Object.assign(window, {
	ownCards: {
		moments,
		state: () => structuredClone(scene),
		show({ v = 1, at = "ask", ...patch }: Partial<Scene> = {}) {
			requested = { ...start(v, at), ...patch };
			picker.querySelectorAll("button")[v - 1].click();
			return new Promise((resolve) =>
				requestAnimationFrame(() => resolve(structuredClone(scene))),
			);
		},
	},
});
