import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import {
	AssistantMessage,
	UserMessage,
	ToolRow,
} from "../../../../web/src/components/Conversation";
import {
	SectionCard,
	SectionRow,
} from "../../../../web/src/components/ServerSection";
import { WarningBannerView } from "../../../../web/src/components/WarningBanner";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton as Button } from "../../../../web/src/components/ControlElements";
import { setPersonalLanguage } from "../../../../web/src/i18n";
// The shared inventory, embedded unchanged at build time.
import inventory from "../../../../issues/service-unavailable-uniform/row-cases.json";
import { parse, plain, SYNTHETIC, type Env, type Part } from "./template";
import "./round.css";

export const title = "Häiriörivi · tapaukset ja tekstit";
export const check = {
	ready: "#hv",
	clicks: [
		[
			"[data-rivi] .r-more",
			"#out-notfound",
			"#sim-ask",
			".hv-send",
			"#gap-on",
			".hv-banner [data-act=reconnect]",
			"#rv-next",
			"#rv-prev",
		],
		[
			'.rv-item[data-id="model-auth-openai-codex"]',
			"[data-rivi] [data-act]",
			"#dlg-ok",
			'.rv-chip[data-p="keep-existing"]',
			"#rv-next",
			'.rv-chip[data-p="all"]',
		],
		[
			'.rv-item[data-id="sync-pass-remote"]',
			"[data-rivi] .r-text",
			"#obs-fail",
			"#obs-ok",
			'.rv-item[data-id="habitat-live-gap"]',
			".hv-banner [data-act=reconnect]",
			'.rv-chip[data-p="no-row"]',
			"#rv-next",
		],
	],
};

/* ---------- Inventory ---------- */

type Src = { path: string; line: number; anchor: string };
type Quote = { text: string; source: Src; template: boolean };
type Case = {
	id: string;
	group: string;
	services: string[];
	surface: string;
	operation: string;
	failure_kind: string;
	visibility: string;
	placement:
		| "inline"
		| "keep-existing"
		| "no-row"
		| "not-yet-observable"
		| "habitat-frame";
	trigger: string;
	sources: Src[];
	current: {
		messages_fi: Quote[];
		actions_fi: Quote[];
		absence: string | null;
		actions_absence?: string;
	};
	proposed: { text_fi: string | null; action_fi: string | null };
	recovery: { mode: string; behavior: string; proves: string };
	limitations: string;
	variants?: { when: string; text_fi: string; action_fi: string | null }[];
	agent_evidence?: (Src & { text: string })[];
};
const CASES = (inventory as unknown as { cases: Case[] }).cases;
const BY_ID = new Map(CASES.map((c) => [c.id, c]));
const START = "microsoft-mcp-unknown-write";

const PLACEMENT: Record<string, string> = {
	inline: "Rivi",
	"keep-existing": "Nykyinen säilyy",
	"no-row": "Ei riviä",
	"not-yet-observable": "Havainnollistus",
	"habitat-frame": "Habitatin kehys",
};
const PLACEMENT_LONG: Record<string, string> = {
	inline: "Rivi näkyy kohdassa, jossa toiminto pysähtyi.",
	"keep-existing":
		"Nykyinen käyttöliittymä säilyy sellaisenaan. Rivi ei korvaa sitä.",
	"no-row": "Tähän tilanteeseen ei lisätä riviä.",
	"not-yet-observable":
		"Mahdollisen tekstin havainnollistus. Nykyiset tiedot eivät tuota tätä tilaa automaattisesti.",
	"habitat-frame":
		"Habitatin oman yhteyden katko jää sovelluskehyksen banneriksi.",
};
const MODE: Record<string, string> = {
	auto_retry: "Uusii itse",
	auto_read: "Lukee tilan uudelleen itse",
	auto_reconnect: "Yhdistää itse",
	on_use: "Selviää seuraavassa käytössä",
	manual: "Vaatii sinua",
	readback: "Tarkista tulos",
	none: "Ei uusintaa",
	mixed: "Haarautuu",
};
const VISIBILITY: Record<string, string> = {
	ui: "Näkyy käyttöliittymässä",
	"tool-result": "Työkalun tulos historiassa",
	"agent-only": "Vain agentin havainto",
	"not-detectable": "Ei havaittavissa nykyisistä tiedoista",
};
const GROUPINGS = {
	group: "Ryhmä",
	placement: "Sijoitus",
	mode: "Palautuminen",
	none: "Ei ryhmittelyä",
} as const;
type Grouping = keyof typeof GROUPINGS;

function serviceOptions(c: Case): string[] {
	// Inventory entries name families ("Microsoft OneDrive / SharePoint");
	// the row speaks of one service, so use the first named one of each.
	const all = c.services
		.map((s) => s.split(" / ")[0].trim())
		.filter((s) => s.length <= 28 && !/\b(kun|joiden|kaikki|muut|omat|omien)\b/.test(s));
	return [...new Set(all)];
}
function defaultService(c: Case) {
	const o = serviceOptions(c);
	return o.find((s) => s === "Google Drive") ?? o[0] ?? "Esimerkkipalvelu";
}
const hasTemplate = (s?: string | null) => !!s && s.includes("${");

/* ---------- Where the row lives ---------- */

type Ctx =
	| "frame"
	| "landing"
	| "schedule"
	| "composer"
	| "panel"
	| "worker"
	| "dialog"
	| "workspace"
	| "conversation"
	| "settings";
function ctxOf(c: Case): Ctx {
	const s = c.surface.toLowerCase();
	if (c.placement === "habitat-frame") return "frame";
	if (/^keskustel/.test(s)) return "conversation";
	if (s.includes("ensimmäinen lataus")) return "landing";
	if (s.includes("ajastu")) return "schedule";
	if (s.includes("sanelu") && !s.includes("asetu")) return "composer";
	if (/selain-paneeli|selaimen etänäkymä|palvelinselain/.test(s)) return "panel";
	if (/worker|taskfleet|prosessit \//.test(s)) return "worker";
	if (/ikkuna|lomake|vaihda tasoa/.test(s)) return "dialog";
	if (/uusi työtila|repo|kloon|julkaise|roskakori|tallennustila|työtila ja/.test(s))
		return "workspace";
	if (
		/keskustel|historia|vuoro|työkalu|kirjoituskent|konteksti|tilannekatsaus|otsikointi|agentin|prosessit/.test(
			s,
		)
	)
		return "conversation";
	return "settings";
}
const CTX_LABEL: Record<Ctx, string> = {
	frame: "Sovelluskehys ja keskustelu",
	landing: "Työtilat",
	schedule: "Ajastukset",
	composer: "Keskustelu · kirjoituskenttä",
	panel: "Selain-paneeli",
	worker: "Worker-keskustelu",
	dialog: "Ikkuna",
	workspace: "Työtila",
	conversation: "Keskustelu",
	settings: "Asetukset",
};

function requestFor(c: Case): string {
	if (c.id === "microsoft-mcp-unknown-write")
		return "Lähetä tiimille sähköposti: asiakaspäivä alkaa torstaina jo klo 9.";
	if (c.id === "messaging-send-unknown")
		return "Kerro tiimille viestillä, että asiakaspäivä alkaa klo 9.";
	if (c.group.startsWith("Mallit"))
		return "Tee asiakaspäivän ohjelmasta lyhyt muistilista.";
	if (c.group.startsWith("Koodipalvelut"))
		return "Tee näistä muutoksista PR ja kerro, menikö tarkistus läpi.";
	if (c.group.startsWith("Selain")) return "Avaa varaussivu ja tarkista vapaat ajat.";
	if (c.group.startsWith("Työkalut")) return "Hae avoimet tiketit ja tiivistä ne.";
	if (c.group.startsWith("Integraatiot"))
		return "Hae asiakaspäivän ohjelma ja liitä se muistioon.";
	return "Jatka asiakaspäivän valmistelua.";
}

/* ---------- Row tone and state ---------- */

type Tone = "progress" | "warning" | "neutral";
function toneOf(c: Case, gap: boolean): Tone {
	const text = c.proposed.text_fi ?? "";
	if (
		!gap &&
		/^auto_/.test(c.recovery.mode) &&
		/uudelleen\.?$/i.test(text.trim())
	)
		return "progress";
	if (
		/write|authentication|access|configuration|not_sent|policy|safety/.test(
			c.failure_kind,
		) ||
		c.proposed.action_fi
	)
		return "warning";
	return "neutral";
}

type Phase = "shown" | "resolved";
type Dialog = null | "signin" | "key";
type Sim = {
	phase: Phase;
	gap: boolean;
	dialog: Dialog;
	outcome: "ok" | "fail";
	read: "found" | "notfound";
	draft: string;
	turns: { id: number; text: string; reply: "check" | "plain" | "queued" }[];
	still: number;
	branch: number;
	cardRead: boolean;
	log: string;
};
const freshSim = (c: Case): Sim => ({
	phase: "shown",
	gap: c.placement === "habitat-frame",
	dialog: null,
	outcome: "ok",
	read: "found",
	draft: "",
	turns: [],
	still: 0,
	branch: -1,
	cardRead: false,
	log: "",
});
const isAuthQueue = (c: Case) =>
	c.current.messages_fi.some((m) => m.text.startsWith("Odottaa kentässä"));
const conversational = (ctx: Ctx) =>
	ctx === "conversation" || ctx === "composer" || ctx === "worker";

/* ---------- Kept across direction switches ---------- */

const memo = {
	id: START,
	query: "",
	placement: "all",
	mode: "all",
	grouping: "group" as Grouping,
	service: {} as Record<string, string>,
	sims: {} as Record<string, Sim>,
	raw: false,
	tab: "view" as "view" | "info" | "list",
};

/* ---------- Text rendering ---------- */

function Rendered({ parts }: { parts: Part[] }) {
	return (
		<>
			{parts.map((p, i) =>
				p.kind === "text" ? (
					<span key={i}>{p.text}</span>
				) : (
					<span
						key={i}
						className={p.open ? "sub sub-open" : "sub"}
						title={`Lähteen paikka ${p.expr}`}
					>
						{p.open ? `‹${p.text}›` : p.text}
					</span>
				),
			)}
		</>
	);
}

/* ---------- The three rows ---------- */

const VARIANTS = [
	{
		name: "Lause",
		line: "Yksi rivi: merkki, ehdotettu lause ja yksi toiminto. Kohde avautuu nuolesta.",
	},
	{
		name: "Otsake",
		line: "Pieni kohdeotsake rivin yllä, lause ja toiminto sen alla. Mitään ei piiloteta.",
	},
	{
		name: "Jatke",
		line: "Sisennetty jatke kohteen alla reunaviivalla. Toiminto on tekstilinkki, ja kohde avautuu lauseesta.",
	},
];

type RowProps = {
	c: Case;
	v: number;
	env: Env;
	sim: Sim;
	text: string;
	action: string | null;
	onAct: () => void;
};

function Mark({ tone }: { tone: Tone }) {
	return (
		<span className="r-mark" aria-hidden="true">
			{tone === "progress" ? (
				<span className="ah-warning-spin" />
			) : (
				<Icon name={tone === "warning" ? "warning" : "info"} />
			)}
		</span>
	);
}

function Rivi({ c, v, env, sim, text, action, onAct }: RowProps) {
	const [open, setOpen] = useState(false);
	const tone = toneOf(c, sim.gap);
	const parts = parse(text, env);
	const where = `${env.service} · ${c.operation}`;
	const act = action && (
		<Button
			size="row"
			variant={v === 0 ? "quiet" : "secondary"}
			data-act="row"
			isDisabled={sim.gap}
			onPress={onAct}
			className={v === 2 ? "r-link" : undefined}
		>
			{action}
			{v === 2 ? " ›" : ""}
		</Button>
	);
	if (v === 1)
		return (
			<div className={`r r2 r-${tone}`} data-rivi={c.id}>
				<span className="r-where">{where}</span>
				<div className="r-line">
					<Mark tone={tone} />
					<span className="r-text">
						<Rendered parts={parts} />
					</span>
					{act}
				</div>
			</div>
		);
	if (v === 2)
		return (
			<div className={`r r3 r-${tone}`} data-rivi={c.id}>
				<div className="r-line">
					<Mark tone={tone} />
					<button
						className="r-text"
						aria-expanded={open}
						onClick={() => setOpen(!open)}
					>
						<Rendered parts={parts} />
					</button>
					{act}
				</div>
				{open && <p className="r-body">{where}</p>}
			</div>
		);
	return (
		<div className={`r r1 r-${tone}`} data-rivi={c.id}>
			<div className="r-line">
				<Mark tone={tone} />
				<span className="r-text">
					<Rendered parts={parts} />
				</span>
				<button
					className="r-more"
					aria-expanded={open}
					aria-label={open ? "Piilota kohde" : "Näytä kohde"}
					onClick={() => setOpen(!open)}
				>
					<Icon name="down" className={open ? "r-open" : undefined} />
				</button>
				{act}
			</div>
			{open && <p className="r-body">{where}</p>}
		</div>
	);
}

/* ---------- Habitat view ---------- */

function Note({ kind, children }: { kind: string; children: ReactNode }) {
	return (
		<div className={`rv-note rv-note-${kind}`} role="note">
			<span className="rv-note-tag">Arvioijan merkintä</span>
			{children}
		</div>
	);
}

function HabitatView({
	c,
	v,
	sim,
	update,
	env,
}: {
	c: Case;
	v: number;
	sim: Sim;
	update: (f: (s: Sim) => Sim) => void;
	env: Env;
}) {
	const ctx = ctxOf(c);
	const svc = String(env.service);
	const branch = sim.branch >= 0 ? c.variants?.[sim.branch] : undefined;
	const rowText = c.proposed.text_fi;
	const action = c.proposed.action_fi;
	const queue = isAuthQueue(c);

	function act() {
		const a = action ?? "";
		if (/Kirjaudu|Yhdistä uudelleen|Aloita alusta/.test(a))
			return update((s) => ({ ...s, dialog: "signin" }));
		if (/Vaihda/.test(a)) return update((s) => ({ ...s, dialog: "key" }));
		// Yritä uudelleen / Tarkista: one synthetic read, outcome set by reviewer.
		update((s) =>
			s.outcome === "ok"
				? { ...s, phase: "resolved", log: `${a}: onnistui. Rivi poistui.` }
				: {
						...s,
						still: s.still + 1,
						log: `${a}: sama tulos. Rivi pysyy eikä ilmoitusta toisteta.`,
					},
		);
	}

	let slot: ReactNode = null;
	if (c.placement === "keep-existing")
		slot = (
			<Note kind="keep">
				Tässä kohdassa näkyy nykyinen ilmoitus sellaisenaan. Sen tekstit ja
				toiminnot ovat arviointipaneelin kohdassa Nykyinen.
			</Note>
		);
	else if (c.placement === "no-row")
		slot = (
			<Note kind="none">
				Ei riviä. {c.limitations}
			</Note>
		);
	else if (rowText && sim.phase === "shown") {
		const row = (
			<Rivi
				c={c}
				v={v}
				env={env}
				sim={sim}
				text={branch ? branch.text_fi : rowText}
				action={branch ? branch.action_fi : action}
				onAct={act}
			/>
		);
		slot =
			c.placement === "not-yet-observable" ? (
				<div className="rv-hypo">
					<span className="rv-note-tag">
						Havainnollistus · ei nykyisistä tiedoista
					</span>
					{row}
				</div>
			) : (
				row
			);
	}
	const visNote =
		c.visibility === "not-detectable" || c.visibility === "agent-only" ? (
			<Note kind="vis">{VISIBILITY[c.visibility]}. Tuotenäkymällä ei ole tätä tilaa.</Note>
		) : null;

	const resolvedText =
		sim.phase === "resolved"
			? c.id.startsWith("sync-")
				? "Synkronoitu klo 10.44"
				: "Yhdistetty"
			: null;

	const banner = sim.gap && (
		<div className="hv-banner">
			<WarningBannerView
				tone="neutral"
				placement="page"
				title="Yhteys palvelimeen on poikki"
				short="Näet viimeksi vahvistetut tiedot."
				actions={
					<Button
						size="row"
						variant="secondary"
						data-act="reconnect"
						onPress={() =>
							update((s) => ({
								...s,
								gap: false,
								log: "Yhteys palasi. Muut rivit eivät kuittaantuneet sen myötä.",
							}))
						}
					>
						Yhdistä
					</Button>
				}
			>
				{plain(
					parse(
						BY_ID.get("habitat-live-gap")!.current.messages_fi[1].text,
						SYNTHETIC,
					),
				)}
			</WarningBannerView>
		</div>
	);

	const user = (id: string, text: string, time: string, waiting?: string) => (
		<UserMessage
			key={id}
			time={time}
			sourceText={text}
			onCopy={() => {}}
			waiting={waiting ? "waiting" : undefined}
			waitingLabel={waiting}
		>
			{text}
		</UserMessage>
	);

	const toolNeeded =
		c.visibility === "tool-result" ||
		/write|read_failed|unknown|not_sent/.test(c.failure_kind);
	const writeCase = /write/.test(c.failure_kind);
	const toolName =
		c.id === "microsoft-mcp-unknown-write"
			? "Outlook · Lähetä viesti"
			: `${svc} · ${c.operation}`;
	const toolTarget =
		c.id === "microsoft-mcp-unknown-write"
			? "Tiimi: Asiakaspäivä alkaa klo 9"
			: undefined;

	function conversation(): ReactNode {
		// Dictation rows sit in the composer, not in the turn.
		const turnSlot = ctx === "composer" ? null : slot;
		const queued = queue && sim.phase === "shown";
		const waiting = queued
			? plain(
					parse(
						c.current.messages_fi.find((m) =>
							m.text.startsWith("Odottaa kentässä"),
						)!.text,
						env,
					),
				)
			: undefined;
		return (
			<div className="hv-convo">
				{user("u1", requestFor(c), "10.38")}
				{toolNeeded && (
					<div className="hv-turn">
						<ToolRow
							name={toolName}
							targetText={toolTarget}
							statusLabel={writeCase ? "Ei vahvistettu" : "Ei tulosta"}
							state="unknown"
							expanded={false}
							onToggle={() => {}}
						/>
						{turnSlot}
					</div>
				)}
				{!toolNeeded && !queue && (
					<div className="hv-turn">{turnSlot}</div>
				)}
				{toolNeeded && writeCase && rowText && c.services[0] !== "Habitat" && (
					<AssistantMessage time="10.39" streamState="complete" onCopy={() => {}}>
						Palvelu katkaisi yhteyden ennen kuin vahvisti toiminnon, joten en
						tiedä, toteutuiko se. En toistanut sitä.
					</AssistantMessage>
				)}
				{queue && (
					<>
						<div className="hv-turn">{turnSlot}</div>
						{queued
							? user("u2", "Lisää listaan myös lounaan aikataulu.", "10.41", waiting)
							: sim.phase === "resolved" &&
								user("u2", "Lisää listaan myös lounaan aikataulu.", "10.41")}
					</>
				)}
				{sim.phase === "resolved" && !writeCase && (
					<AssistantMessage time="10.44" streamState="complete" onCopy={() => {}}>
						{c.group.startsWith("Mallit") ? (
							<ul className="memo">
								<li>9.00 aamukahvi ja tervetuloa</li>
								<li>9.30 tuote-esittely</li>
								<li>11.30 lounas</li>
							</ul>
						) : (
							"Sain tuloksen nyt. Jatkan siitä, mihin jäin."
						)}
					</AssistantMessage>
				)}
				{sim.turns.map((t) => (
					<div key={t.id} className="hv-pair">
						{user(`t${t.id}`, t.text, "10.45")}
						{t.reply === "check" ? (
							<AssistantMessage time="10.46" streamState="complete" onCopy={() => {}}>
								<ToolRow
									name="Outlook · Lue Lähetetyt"
									targetText="Tiimi: Asiakaspäivä alkaa klo 9"
									statusLabel="Luettu"
									state="succeeded"
									expanded={false}
									onToggle={() => {}}
								/>
								{sim.read === "found"
									? "Viesti on Lähetetyt-kansiossa klo 10.39, joten se lähti kerran. Uutta lähetystä ei tarvita."
									: "Lähetetyistä ei löytynyt tätä viestiä. Se ei vielä varmista, ettei viesti lähtenyt: lähetys voi näkyä kansiossa viiveellä. Lähetänkö sen, vai tarkistetaanko myöhemmin uudelleen?"}
							</AssistantMessage>
						) : (
							<AssistantMessage time="10.46" streamState="complete" onCopy={() => {}}>
								Selvä.
							</AssistantMessage>
						)}
					</div>
				))}
			</div>
		);
	}

	function composer(): ReactNode {
		const send = () => {
			const text = sim.draft.trim();
			if (!text || sim.gap) return;
			const check = /tarkista/i.test(text) && writeCase;
			update((s) => ({
				...s,
				draft: "",
				turns: [
					...s.turns,
					{ id: s.turns.length + 1, text, reply: check ? "check" : "plain" },
				],
				log: check
					? "Tavallinen viesti agentille. Agentti luki kohteen; rivi jää historiaan."
					: "Viesti lähti agentille.",
			}));
		};
		return (
			<form
				className="hv-composer"
				onSubmit={(e) => {
					e.preventDefault();
					send();
				}}
			>
				{ctx === "composer" && (
					<div className="hv-composer-row">{slot}</div>
				)}
				<textarea
					aria-label="Viesti agentille"
					placeholder="Kirjoita viesti agentille"
					value={sim.draft}
					rows={2}
					onChange={(e) => {
						const draft = e.target.value;
						update((s) => ({ ...s, draft }));
					}}
				/>
				<div className="hv-composer-bar">
					<span className="hv-model">
						<Icon name="spark" /> {c.group.startsWith("Mallit") ? "ChatGPT-tilaus" : "Oletusmalli"}
					</span>
					{ctx === "composer" && (
						<Button size="row" variant="quiet" aria-label="Sanele" onPress={() => {}}>
							<Icon name="mic" />
						</Button>
					)}
					<Button
						size="row"
						variant="primary"
						className="hv-send"
						isDisabled={sim.gap}
						onPress={send}
					>
						Lähetä
					</Button>
				</div>
			</form>
		);
	}

	function card(label: string, icon: string, description: string, status: ReactNode) {
		return (
			<SectionRow
				label={
					<span className="svc">
						<Icon name={icon as never} /> {label}
					</span>
				}
				description={description}
			>
				{status}
			</SectionRow>
		);
	}
	const affectedStatus = (
		<span className="hv-status">
			{sim.cardRead ? "Tila luettu klo 10.44" : resolvedText}
		</span>
	);

	function settingsPage(heading: string, crumb: string) {
		return (
			<div className="hv-page">
				<small className="hv-crumb">{crumb}</small>
				<h2>{heading}</h2>
				<SectionCard>
					{card(svc, iconFor(c), "aino@example.invalid", affectedStatus)}
					{slot && <div className="hv-card-row">{slot}</div>}
					{card(
						svc === "GitHub" ? "Google Drive" : "GitHub",
						svc === "GitHub" ? "folder" : "github",
						svc === "GitHub" ? "aino@example.invalid · kansio Asiakaspäivä" : "aino-esimerkki",
						<span className="hv-status hv-ok">Yhdistetty</span>,
					)}
				</SectionCard>
				{visNote}
			</div>
		);
	}

	let body: ReactNode;
	if (ctx === "frame") {
		const sync = BY_ID.get("sync-pass-remote")!;
		const write = BY_ID.get("microsoft-mcp-unknown-write")!;
		const envDrive = { ...env, service: "Google Drive" };
		const fake = (k: Case): Sim => ({ ...sim, phase: "shown" });
		body = (
			<div className="hv-split">
				<div className="hv-convo">
					{user("u1", requestFor(write), "10.38")}
					<div className="hv-turn">
						<ToolRow
							name="Outlook · Lähetä viesti"
							targetText="Tiimi: Asiakaspäivä alkaa klo 9"
							statusLabel="Ei vahvistettu"
							state="unknown"
							expanded={false}
							onToggle={() => {}}
						/>
						<Rivi
							c={write}
							v={v}
							env={envDrive}
							sim={fake(write)}
							text={write.proposed.text_fi!}
							action={null}
							onAct={() => {}}
						/>
					</div>
				</div>
				<aside className="hv-page hv-side">
					<small className="hv-crumb">Asetukset › Integraatiot</small>
					<h2>Yhteydet</h2>
					<SectionCard>
						{card("Google Drive", "folder", "aino@example.invalid", <span className="hv-status" />)}
						<div className="hv-card-row">
							<Rivi
								c={sync}
								v={v}
								env={envDrive}
								sim={fake(sync)}
								text={sync.proposed.text_fi!}
								action={null}
								onAct={() => {}}
							/>
						</div>
						{card("Microsoft 365", "mail", "Outlook, kalenteri ja OneDrive", <span className="hv-status hv-ok">Yhdistetty</span>)}
					</SectionCard>
				</aside>
			</div>
		);
	} else if (ctx === "landing")
		body = (
			<div className="hv-page">
				<h2>Työtilat</h2>
				<div className="hv-empty">{slot}</div>
				{visNote}
			</div>
		);
	else if (ctx === "schedule")
		body = (
			<div className="hv-page">
				<small className="hv-crumb">Asetukset › Ajastukset</small>
				<h2>Ajastukset</h2>
				<SectionCard>
					{card("Aamukatsaus", "clock", "Arkisin klo 7.00 · ChatGPT-tilaus", <span className="hv-status">Ajo klo 7.00</span>)}
					{slot && <div className="hv-card-row">{slot}</div>}
					{card("Viikkoraportti", "clock", "Perjantaisin klo 15.00", <span className="hv-status hv-ok">Valmis</span>)}
				</SectionCard>
				{visNote}
			</div>
		);
	else if (ctx === "panel")
		body = (
			<div className="hv-split">
				<div className="hv-convo">{user("u1", requestFor(c), "10.38")}</div>
				<aside className="hv-browser">
					<div className="hv-browser-bar">
						<Icon name="globe" /> <span>www.example.invalid/varaukset</span>
					</div>
					{slot && <div className="hv-browser-row">{slot}</div>}
					<div className="hv-browser-page" aria-hidden="true">
						<i />
						<i />
						<i />
					</div>
					{visNote}
				</aside>
			</div>
		);
	else if (ctx === "dialog")
		body = (
			<div className="hv-dim">
				<div className="hv-dialog" role="group" aria-label={c.operation}>
					<h3>
						{svc}: {c.operation}
					</h3>
					<p className="hv-muted">aino@example.invalid</p>
					{slot}
					{visNote}
					<div className="hv-dialog-bar">
						<Button size="row" variant="secondary" onPress={() => {}}>
							Peruuta
						</Button>
					</div>
				</div>
			</div>
		);
	else if (ctx === "workspace")
		body = (
			<div className="hv-page">
				<small className="hv-crumb">Työtilat › Uusi työtila</small>
				<h2>{c.operation}</h2>
				<SectionCard>
					{card("Repo", "repo", "esimerkki-oy/asiakaspaiva", <span className="hv-status" />)}
					{slot && <div className="hv-card-row">{slot}</div>}
				</SectionCard>
				{visNote}
			</div>
		);
	else if (ctx === "worker")
		body = (
			<div className="hv-convo">
				<div className="hv-worker">
					<Icon name="worktree" />
					<span>
						<b>korjaa-kirjautuminen</b>
						<span className="hv-muted"> · worker · haara wt/korjaa-kirjautuminen</span>
					</span>
				</div>
				{slot}
				{visNote}
			</div>
		);
	else if (conversational(ctx))
		body = (
			<>
				{conversation()}
				{visNote}
			</>
		);
	else body = settingsPage(routeCrumb(c).split(" › ")[1], routeCrumb(c));

	const hasComposer = conversational(ctx) || ctx === "frame" || ctx === "panel";
	return (
		<section id="hv" className="hv" aria-label="Habitat-näkymä">
			<header className="hv-top">
				<span className="hv-dot" aria-hidden="true" />
				<span className="hv-title">{CTX_LABEL[ctx]}</span>
				<span className="hv-muted">toimisto</span>
			</header>
			{banner}
			<div className="hv-body">{body}</div>
			{hasComposer && composer()}
			{sim.dialog && (
				<div className="hv-modal" role="dialog" aria-modal="true" aria-labelledby="dlg-h">
					<div className="hv-dialog">
						<h3 id="dlg-h">
							{sim.dialog === "signin"
								? `${action} · ${svc === "Google Drive" ? c.services[0] : svc}`
								: action}
						</h3>
						{sim.dialog === "key" ? (
							<label className="hv-field">
								Uusi avain
								<input type="password" defaultValue="sk-esimerkki-0000" />
							</label>
						) : (
							<p>Kirjautuminen jatkuu palvelun omalla sivulla.</p>
						)}
						<p className="hv-muted">
							Vain tämän tunnuksen keskustelut korjaantuvat. Muut yhteydet
							pysyvät ennallaan.
						</p>
						<div className="hv-dialog-bar">
							<Button
								size="row"
								variant="secondary"
								onPress={() => update((s) => ({ ...s, dialog: null }))}
							>
								Peruuta
							</Button>
							<Button
								size="row"
								variant="primary"
								id="dlg-ok"
								onPress={() =>
									update((s) =>
										s.outcome === "ok"
											? {
													...s,
													dialog: null,
													phase: "resolved",
													log: queue
														? "Tunnus korjattu. Tuore tila vahvisti sen, ja odottanut viesti lähti."
														: "Tunnus korjattu. Rivi poistui.",
												}
											: {
													...s,
													dialog: null,
													log: "Korjaus ei mennyt läpi. Rivi pysyy, viesti odottaa yhä.",
												},
									)
								}
							>
								{sim.dialog === "key" ? "Tallenna" : "Jatka kirjautumista"}
							</Button>
						</div>
					</div>
				</div>
			)}
		</section>
	);
}

function iconFor(c: Case) {
	const s = c.services.join(" ");
	if (/GitHub|GitLab|Gitea|Git/.test(s)) return "github";
	if (/Drive|OneDrive|Dropbox/.test(s)) return "folder";
	if (/Microsoft|Gmail|IMAP|SMTP/.test(s)) return "mail";
	if (/Kalenteri|CalDAV/.test(s)) return "calendar";
	if (/Signal|WhatsApp/.test(s)) return "message";
	if (/Soniox/.test(s)) return "mic";
	if (/kone|Tailscale/.test(s)) return "laptop";
	if (/API|Anthropic|OpenAI|Google AI|Mallipalvelut|Kimi|Qwen/.test(s)) return "key";
	return "plug";
}
function routeCrumb(c: Case) {
	const s = c.surface;
	if (/Tekoäly|mallivalitsin|API-avaim|Tekoälyavain/.test(s)) return "Asetukset › Tekoäly";
	if (/Koodipalvelu/.test(s)) return "Asetukset › Koodipalvelut";
	if (/Omat koneet/.test(s)) return "Asetukset › Omat koneet";
	if (/Viestit/.test(s)) return "Asetukset › Viestit";
	if (/Sanelu/.test(s)) return "Asetukset › Sanelu";
	if (/versio/.test(s)) return "Asetukset › Palvelin";
	return "Asetukset › Integraatiot";
}

/* ---------- Reviewer: simulation for the selected case ---------- */

function SimPanel({
	c,
	sim,
	update,
	reset,
}: {
	c: Case;
	sim: Sim;
	update: (f: (s: Sim) => Sim) => void;
	reset: () => void;
}) {
	const ctx = ctxOf(c);
	const mode = c.recovery.mode;
	const showing = c.placement !== "keep-existing" && c.placement !== "no-row";
	const action = c.proposed.action_fi;
	const writeCase = /write/.test(c.failure_kind);
	const auto = /^auto_|on_use|mixed/.test(mode) && !action;
	const pick = (k: "outcome" | "read", val: string, id: string, label: string) => (
		<button
			id={id}
			aria-pressed={sim[k] === val}
			onClick={() => update((s) => ({ ...s, [k]: val }))}
		>
			{label}
		</button>
	);
	return (
		<div className="rv-sim" role="group" aria-label="Simuloi">
			<div className="rv-sim-head">
				<b>Simuloi</b>
				<span className="rv-muted">Ei oikeita pyyntöjä</span>
				<button id="sim-reset" onClick={reset}>
					Alkutilanne
				</button>
			</div>
			<div className="rv-sim-row">
				<span>Habitat-yhteys</span>
				<button
					id="gap-on"
					disabled={sim.gap}
					onClick={() =>
						update((s) => ({
							...s,
							gap: true,
							log: "Yhteys katkesi. Rivi on viimeksi tiedetty; toiminto odottaa yhteyttä.",
						}))
					}
				>
					Katkaise
				</button>
				<button
					id="gap-off"
					disabled={!sim.gap}
					onClick={() =>
						update((s) => ({
							...s,
							gap: false,
							log: "Yhteys palasi. Rivi ei kuittaantunut sen myötä.",
						}))
					}
				>
					Palauta
				</button>
			</div>
			{showing && action && c.placement !== "habitat-frame" && (
				<div className="rv-sim-row">
					<span>{action}: tulos</span>
					{pick("outcome", "ok", "out-ok", "Onnistuu")}
					{pick("outcome", "fail", "out-fail", "Ei onnistu")}
				</div>
			)}
			{showing && auto && sim.phase === "shown" && (
				<div className="rv-sim-row">
					<span>Seuraava havainto</span>
					<button
						id="obs-ok"
						disabled={sim.gap}
						onClick={() =>
							update((s) => ({
								...s,
								phase: "resolved",
								log: "Sama toiminto onnistui. Rivi poistui hiljaa; ruudunlukija kuuli siirtymän kerran.",
							}))
						}
					>
						Onnistuu
					</button>
					<button
						id="obs-fail"
						disabled={sim.gap}
						onClick={() =>
							update((s) => ({
								...s,
								still: s.still + 1,
								log: `Sama tulos (${s.still + 1}). Rivi ei muutu, ei laskuria eikä uutta ilmoitusta.`,
							}))
						}
					>
						Sama tulos
					</button>
				</div>
			)}
			{showing && writeCase && conversational(ctx) && (
				<div className="rv-sim-row">
					<span>Agentin luku löytää</span>
					{pick("read", "found", "out-found", "Viestin")}
					{pick("read", "notfound", "out-notfound", "Ei mitään")}
					<button
						id="sim-ask"
						disabled={sim.gap}
						onClick={() =>
							update((s) => ({
								...s,
								draft: "Tarkista Lähetetyistä, lähtikö viesti tiimille.",
								log: "Teksti kirjoituskentässä. Se lähtee vasta, kun painat Lähetä.",
							}))
						}
					>
						Kirjoita tarkistuspyyntö
					</button>
				</div>
			)}
			{showing && writeCase && !conversational(ctx) && (
				<div className="rv-sim-row">
					<button
						id="card-read"
						disabled={sim.gap}
						onClick={() =>
							update((s) => ({
								...s,
								cardRead: true,
								log: "Kortti luettiin uudelleen. Epävarma muutos jää riviksi; tuore tila näkyy kortilla.",
							}))
						}
					>
						Kortti luetaan uudelleen
					</button>
				</div>
			)}
			{showing && !action && !auto && !writeCase && (
				<p className="rv-muted">
					Ei hostin omaa palautumista simuloitavaksi. {c.recovery.behavior}
				</p>
			)}
			{!showing && (
				<p className="rv-muted">Tälle tapaukselle ei piirretä riviä.</p>
			)}
			<p className="rv-log" aria-live="polite">
				{sim.log || " "}
			</p>
		</div>
	);
}

/* ---------- Reviewer: case details ---------- */

function SourceRef({ s }: { s: Src }) {
	return (
		<span className="rv-src">
			<code>
				{s.path}:{s.line}
			</code>
			<code className="rv-anchor">{s.anchor}</code>
		</span>
	);
}

function QuoteList({ list, env, raw }: { list: Quote[]; env: Env; raw: boolean }) {
	return (
		<ul className="rv-quotes">
			{list.map((q, i) => (
				<li key={i}>
					{q.template && <span className="rv-tag">malli</span>}
					{raw && q.template ? (
						<code className="rv-raw">{q.text}</code>
					) : (
						<span>
							“<Rendered parts={parse(q.text, env)} />”
						</span>
					)}
				</li>
			))}
		</ul>
	);
}

function Inspector({
	c,
	env,
	raw,
	setRaw,
	sim,
	update,
	reset,
	services,
	service,
	setService,
}: {
	c: Case;
	env: Env;
	raw: boolean;
	setRaw: (b: boolean) => void;
	sim: Sim;
	update: (f: (s: Sim) => Sim) => void;
	reset: () => void;
	services: string[];
	service: string;
	setService: (s: string) => void;
}) {
	const cur = c.current;
	const p = c.proposed;
	const anyTemplate =
		cur.messages_fi.some((m) => m.template) || cur.actions_fi.some((m) => m.template);
	return (
		<div className="rv-inspect">
			<header className="rv-case-head">
				<code className="rv-id">{c.id}</code>
				<span className={`rv-badge rv-p-${c.placement}`}>{PLACEMENT[c.placement]}</span>
				<span className="rv-badge">{MODE[c.recovery.mode] ?? c.recovery.mode}</span>
			</header>
			<p className="rv-services">
				{c.services.join(" · ")} — {c.operation}
			</p>
			<p className="rv-place">{PLACEMENT_LONG[c.placement]}</p>

			<SimPanel c={c} sim={sim} update={update} reset={reset} />

			<h3>Mitä tapahtui</h3>
			<dl className="rv-dl">
				<dt>Laukaisija</dt>
				<dd>{c.trigger}</dd>
				<dt>Kohta</dt>
				<dd>{c.surface}</dd>
				<dt>Luokka</dt>
				<dd>
					<code>{c.failure_kind}</code> · {VISIBILITY[c.visibility]}
				</dd>
			</dl>

			<h3>Nykyinen ja ehdotus</h3>
			<div className="rv-compare">
				<section>
					<h4>Nykyinen</h4>
					{cur.messages_fi.length ? (
						<QuoteList list={cur.messages_fi} env={env} raw={raw} />
					) : (
						<p className="rv-absent">
							Ei näyttöä: {cur.absence ?? "ei kiinteää tekstiä"}
						</p>
					)}
					<p className="rv-actions">
						<b>Toiminnot</b>{" "}
						{cur.actions_fi.length
							? cur.actions_fi.map((a) => a.text).join(" / ")
							: (cur.actions_absence ?? "ei toimintoa")}
					</p>
					{cur.messages_fi.length > 1 && (
						<p className="rv-muted">
							Lainaukset ovat eri haaroista, eivät näy yhtä aikaa.
						</p>
					)}
				</section>
				<section>
					<h4>Ehdotus</h4>
					{p.text_fi ? (
						<p className="rv-prop">
							“<Rendered parts={parse(p.text_fi, env)} />”
						</p>
					) : (
						<p className="rv-absent">Ei riviä (tarkoituksellinen).</p>
					)}
					<p className="rv-actions">
						<b>Toiminto</b>{" "}
						{p.action_fi ?? (p.text_fi ? "ei toimintoa (tarkoituksellinen)" : "—")}
					</p>
					{c.variants && (
						<div className="rv-branches" role="group" aria-label="Haara näkymässä">
							<p className="rv-muted">Haara näkymässä:</p>
							{[{ when: "Yleinen ehdotus", text_fi: p.text_fi ?? "", action_fi: p.action_fi }, ...c.variants].map((b, i) => (
								<button
									key={b.when}
									className="rv-branch"
									data-branch={i - 1}
									aria-pressed={sim.branch === i - 1}
									onClick={() => update((s) => ({ ...s, branch: i - 1 }))}
								>
									<code>{b.when}</code>{" "}
									<Rendered parts={parse(b.text_fi, env)} />
									{b.action_fi ? ` → ${b.action_fi}` : ""}
								</button>
							))}
						</div>
					)}
				</section>
			</div>
			<div className="rv-tools">
				{services.length > 1 && hasTemplate(p.text_fi) && (
					<label>
						Esimerkin palvelu{" "}
						<select
							id="rv-service"
							value={service}
							onChange={(e) => setService(e.target.value)}
						>
							{services.map((s) => (
								<option key={s}>{s}</option>
							))}
						</select>
					</label>
				)}
				{anyTemplate && (
					<label>
						<input
							type="checkbox"
							checked={raw}
							onChange={(e) => setRaw(e.target.checked)}
						/>{" "}
						Näytä mallit lähdemuodossa
					</label>
				)}
			</div>

			<h3>Palautuminen</h3>
			<dl className="rv-dl">
				<dt>Mitä tapahtuu</dt>
				<dd>{c.recovery.behavior}</dd>
				<dt>Mitä onnistuminen todistaa</dt>
				<dd>{c.recovery.proves}</dd>
				<dt>Rajat</dt>
				<dd>{c.limitations}</dd>
			</dl>

			<details className="rv-details">
				<summary>Lähteet ja lainausten paikat</summary>
				<ul>
					{c.sources.map((s, i) => (
						<li key={i}>
							<SourceRef s={s} />
						</li>
					))}
				</ul>
				{[...cur.messages_fi, ...cur.actions_fi].length > 0 && (
					<ul>
						{[...cur.messages_fi, ...cur.actions_fi].map((q, i) => (
							<li key={i}>
								<code className="rv-raw">{q.text}</code>
								<SourceRef s={q.source} />
							</li>
						))}
					</ul>
				)}
				{c.agent_evidence && (
					<>
						<p className="rv-muted">
							Agentin näkemä teksti (englanniksi, ei FI-katalogin tekstiä):
						</p>
						<ul>
							{c.agent_evidence.map((a, i) => (
								<li key={i}>
									<code className="rv-raw">{a.text}</code>
									<SourceRef s={a} />
								</li>
							))}
						</ul>
					</>
				)}
			</details>
		</div>
	);
}

/* ---------- Reviewer: case list ---------- */

function haystack(c: Case) {
	return [
		c.id,
		c.group,
		c.surface,
		c.operation,
		...c.services,
		c.proposed.text_fi ?? "",
		c.proposed.action_fi ?? "",
		...c.current.messages_fi.map((m) => m.text),
		...c.current.actions_fi.map((m) => m.text),
		...(c.variants ?? []).map((v) => v.text_fi),
	]
		.join("\n")
		.toLowerCase();
}
const HAY = new Map(CASES.map((c) => [c.id, haystack(c)]));

function groupKey(c: Case, g: Grouping) {
	if (g === "group") return c.group;
	if (g === "placement") return PLACEMENT[c.placement];
	if (g === "mode") return MODE[c.recovery.mode] ?? c.recovery.mode;
	return "";
}

/* ---------- App ---------- */

function App({ v }: { v: number }) {
	const [id, setId] = useState(memo.id);
	const [query, setQuery] = useState(memo.query);
	const [placement, setPlacement] = useState(memo.placement);
	const [mode, setMode] = useState(memo.mode);
	const [grouping, setGrouping] = useState<Grouping>(memo.grouping);
	const [raw, setRaw] = useState(memo.raw);
	const [tab, setTab] = useState(memo.tab);
	const [services, setServices] = useState(memo.service);
	const [theme, setTheme] = useState(document.documentElement.dataset.theme);
	const c = BY_ID.get(id)!;
	const [sims, setSims] = useState(memo.sims);
	const sim = sims[id] ?? freshSim(c);
	const update = (f: (s: Sim) => Sim) =>
		setSims((all) => ({ ...all, [id]: f(all[id] ?? freshSim(c)) }));
	const reset = () => setSims((all) => ({ ...all, [id]: freshSim(c) }));
	const viewRef = useRef<HTMLDivElement>(null);
	const listRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		Object.assign(memo, { id, query, placement, mode, grouping, raw, tab, service: services, sims });
	});

	const opts = serviceOptions(c);
	const service = services[id] ?? defaultService(c);
	const env: Env = { ...SYNTHETIC, service };

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		const words = q.split(/\s+/).filter(Boolean);
		return CASES.filter(
			(x) =>
				(placement === "all" || x.placement === placement) &&
				(mode === "all" || x.recovery.mode === mode) &&
				words.every((w) => HAY.get(x.id)!.includes(w)),
		);
	}, [query, placement, mode]);
	const ordered = useMemo(() => {
		if (grouping === "none") return filtered;
		const keys: string[] = [];
		for (const x of filtered) {
			const k = groupKey(x, grouping);
			if (!keys.includes(k)) keys.push(k);
		}
		return keys.flatMap((k) => filtered.filter((x) => groupKey(x, grouping) === k));
	}, [filtered, grouping]);
	const at = ordered.findIndex((x) => x.id === id);

	function select(next: string, scroll = true) {
		setId(next);
		if (scroll && window.innerWidth <= 900) {
			setTab("view");
			requestAnimationFrame(() => viewRef.current?.scrollIntoView({ block: "start" }));
		}
	}
	function step(d: number) {
		if (!ordered.length) return;
		const i = at < 0 ? (d > 0 ? 0 : ordered.length - 1) : (at + d + ordered.length) % ordered.length;
		setId(ordered[i].id);
	}
	useEffect(() => {
		// On a phone the list is part of the page scroll; leave it alone.
		if (window.innerWidth <= 900) return;
		listRef.current
			?.querySelector(`[data-id="${id}"]`)
			?.scrollIntoView({ block: "nearest" });
	}, [id]);
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			const t = e.target as HTMLElement;
			if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey)
				return;
			if (e.key === "j" || e.key === "J") step(1);
			else if (e.key === "k" || e.key === "K") step(-1);
			else if (e.key === "/") {
				e.preventDefault();
				document.getElementById("rv-search")?.focus();
			}
		};
		document.addEventListener("keydown", key);
		return () => document.removeEventListener("keydown", key);
	});

	const counts = useMemo(() => {
		const m: Record<string, number> = { all: CASES.length };
		for (const x of CASES) m[x.placement] = (m[x.placement] ?? 0) + 1;
		return m;
	}, []);

	let lastGroup = "";
	const list = (
		<div className="rv-list" ref={listRef} role="listbox" aria-label="Tapaukset">
			{ordered.map((x) => {
				const g = groupKey(x, grouping);
				const head =
					grouping !== "none" && g !== lastGroup ? (
						<div className="rv-group" role="presentation">
							{g}
							<span>{ordered.filter((y) => groupKey(y, grouping) === g).length}</span>
						</div>
					) : null;
				lastGroup = g;
				const env1 = { ...SYNTHETIC, service: defaultService(x) };
				return (
					<div key={x.id} role="presentation">
						{head}
						<button
							className="rv-item"
							role="option"
							aria-selected={x.id === id}
							data-id={x.id}
							onClick={() => select(x.id)}
						>
							<span className="rv-item-top">
								<code>{x.id}</code>
								<span className={`rv-dotp rv-p-${x.placement}`} title={PLACEMENT[x.placement]}>
									{PLACEMENT[x.placement]}
								</span>
							</span>
							<span className="rv-item-svc">{x.services.join(" · ")}</span>
							<span className="rv-item-txt">
								{x.proposed.text_fi
									? plain(parse(x.proposed.text_fi, env1))
									: x.current.messages_fi[0]
										? plain(parse(x.current.messages_fi[0].text, env1))
										: x.operation}
							</span>
						</button>
					</div>
				);
			})}
			{!ordered.length && <p className="rv-muted rv-pad">Ei osumia. Tyhjennä haku tai suodattimet.</p>}
		</div>
	);

	const browser = (
		<aside className="rv rv-browse" aria-label="Arviointi: tapaukset">
			<div className="rv-browse-head">
				<input
					id="rv-search"
					type="search"
					placeholder="Hae palvelua, tekstiä tai ID:tä ( / )"
					aria-label="Hae tapauksia"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
				/>
				<div className="rv-chips" role="group" aria-label="Sijoitus">
					{["all", "inline", "keep-existing", "no-row", "not-yet-observable", "habitat-frame"].map((p) => (
						<button
							key={p}
							className="rv-chip"
							data-p={p}
							aria-pressed={placement === p}
							onClick={() => setPlacement(p)}
						>
							{p === "all" ? "Kaikki" : PLACEMENT[p]} <span>{counts[p]}</span>
						</button>
					))}
				</div>
				<div className="rv-selects">
					<label>
						Palautuminen
						<select id="rv-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
							<option value="all">Kaikki</option>
							{Object.entries(MODE).map(([k, l]) => (
								<option key={k} value={k}>
									{l}
								</option>
							))}
						</select>
					</label>
					<label>
						Ryhmittele
						<select
							id="rv-group"
							value={grouping}
							onChange={(e) => setGrouping(e.target.value as Grouping)}
						>
							{Object.entries(GROUPINGS).map(([k, l]) => (
								<option key={k} value={k}>
									{l}
								</option>
							))}
						</select>
					</label>
				</div>
				<p className="rv-muted">
					{ordered.length} / {CASES.length} tapausta
				</p>
			</div>
			{list}
		</aside>
	);

	const nav = (
		<div className="rv rv-nav" aria-label="Arviointi: valittu tapaus">
			<div className="rv-nav-row">
				<button id="rv-prev" aria-label="Edellinen tapaus (K)" onClick={() => step(-1)}>
					‹ Edellinen
				</button>
				<span className="rv-pos">
					<code>{c.id}</code>
					<span className="rv-muted">
						{at >= 0 ? `${at + 1} / ${ordered.length}` : "suodatettu pois"}
					</span>
				</span>
				<button id="rv-next" aria-label="Seuraava tapaus (J)" onClick={() => step(1)}>
					Seuraava ›
				</button>
			</div>
			<p className="rv-lead">
				<b>{VARIANTS[v].name}.</b> {VARIANTS[v].line}
			</p>
			<div className="rv-nav-row rv-nav-small">
				<span className="rv-muted">J/K tapaus · ←/→ suunta · / haku</span>
				<select
					aria-label="Teema"
					value={theme}
					onChange={(e) => {
						document.documentElement.dataset.theme = e.target.value;
						setTheme(e.target.value);
					}}
				>
					<option value="light">Päivä</option>
					<option value="dark">Yö</option>
					<option value="contrast">Kontrasti</option>
				</select>
			</div>
			<div className="rv-tabs" role="tablist" aria-label="Näytä">
				{(
					[
						["view", "Näkymä"],
						["info", "Tiedot"],
						["list", "Tapaukset"],
					] as const
				).map(([k, l]) => (
					<button
						key={k}
						role="tab"
						aria-selected={tab === k}
						onClick={() => {
							setTab(k);
							document.getElementById(`pane-${k}`)?.scrollIntoView({ block: "start" });
						}}
					>
						{l}
					</button>
				))}
			</div>
		</div>
	);

	return (
		<div className="layout">
			<div id="pane-list" className="col col-list">
				{browser}
			</div>
			<div className="col col-main">
				{nav}
				<div id="pane-view" ref={viewRef} className="stagewrap">
					<span className="rv-frame-tag">Habitat</span>
					<HabitatView key={`${id}:${v}`} c={c} v={v} sim={sim} update={update} env={env} />
				</div>
			</div>
			<div id="pane-info" className="col col-info rv" aria-label="Arviointi: tapauksen tiedot">
				<Inspector
					c={c}
					env={env}
					raw={raw}
					setRaw={setRaw}
					sim={sim}
					update={update}
					reset={reset}
					services={opts}
					service={service}
					setService={(s) => setServices((all) => ({ ...all, [id]: s }))}
				/>
			</div>
		</div>
	);
}

/* ---------- Mount and picker ---------- */

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
	set innerHTML(view: ReactNode) {
		flushSync(() => root.render(view === "" ? null : view));
	},
};
let revision = 0;
const variants = VARIANTS.map((_, v) => () => <App key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
	'<span class="proto-picker-highlight" aria-hidden="true"></span>' +
	VARIANTS.map((x) => `<button class="proto-picker-item">${x.name}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
	replaceState(...args: Parameters<History["replaceState"]>) {
		try {
			history.replaceState(...args);
		} catch {
			/* Opaque preview frame. */
		}
	},
});
