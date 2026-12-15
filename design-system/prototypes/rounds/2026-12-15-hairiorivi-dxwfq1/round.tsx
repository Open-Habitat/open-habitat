import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Settings.css";
import {
	ConversationTimeline,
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
// The shared inventory, embedded at build time and never edited here.
import inventory from "../../../../issues/service-unavailable-uniform/row-cases.json";
import "./round.css";

export const title = "Häiriörivi · Kuka toimii seuraavaksi?";
export const check = {
	ready: "#next",
	clicks: [
		[
			".rn-more",
			"#ev-ok",
			"#ev-reset",
			"#next",
			"#prev",
			"[data-jump=sync-service-login]",
			"[data-branch='1']",
			".hab [data-act=row]",
			"#sheet-done",
			"#ev-reset",
			"[data-jump=habitat-live-gap]",
			".hab [data-act=reconnect]",
			"#list-toggle",
		],
		[
			"[data-jump=microsoft-mcp-unknown-write]",
			".rn-more",
			"#ev-notfound",
			"#ev-found",
			"#ev-reset",
			"#ev-cut",
			"#ev-restore",
			"[data-jump=release-metadata]",
			".hab [data-act=row]",
			"#ev-fail",
			".hab [data-act=row]",
			"#ev-ok",
			"#combo",
		],
		[
			"[data-jump=model-auth-openai-codex]",
			".hab [data-act=row]",
			"#sheet-cancel",
			".rn-more",
			"[data-jump=model-unsupported]",
			"[data-jump=model-limit-warning]",
			"[data-jump=remote-mcp-native]",
			"[data-jump=sync-pass-remote]",
			"#ev-fail",
			"#ev-cut",
			"#ev-restore",
			"#ev-ok",
			"#theme",
			"#theme",
		],
	],
};

type Source = { path: string; line: number; anchor: string };
type Quote = { text: string; source: Source; template: boolean };
type Branch = { when: string; text_fi: string; action_fi: string | null };
type Case = {
	id: string;
	group: string;
	services: string[];
	surface: string;
	operation: string;
	failure_kind: string;
	visibility: string;
	placement: string;
	trigger: string;
	sources: Source[];
	current: {
		messages_fi: Quote[];
		actions_fi: Quote[];
		absence: string | null;
		actions_absence?: string | null;
	};
	proposed: { text_fi: string | null; action_fi: string | null };
	recovery: { mode: string; behavior: string; proves: string };
	limitations: string;
	variants?: Branch[];
	agent_evidence?: (Source & { text: string })[];
};
const cases = inventory.cases as Case[];
const byId = new Map(cases.map((c) => [c.id, c]));

const names = ["Merkki", "Sana", "Viiva"];
const leads = [
	"Merkki kertoo tilan, lause syyn; toiminto on hiljainen painike lauseen perässä ja lisätiedot nuolen takana.",
	"Rivi alkaa vakiosanalla, joka kertoo kuka toimii seuraavaksi; toiminto on aina rivin oikeassa reunassa.",
	"Ei merkkiä eikä painiketta: sävytetty viiva kohteen vieressä, lause ja toiminto linkkinä samassa virkkeessä.",
];

const placements: Record<string, { label: string; why: string }> = {
	inline: {
		label: "Rivi kohdassaan",
		why: "Ehdotus on yksi rivi siinä kohdassa, jossa toiminto pysähtyi.",
	},
	"habitat-frame": {
		label: "Habitatin kehys",
		why: "Habitatin oman yhteyden katko pysyy sovelluskehyksen nykyisenä bannerina. Siitä ei tehdä palvelurivejä.",
	},
	"keep-existing": {
		label: "Nykyinen säilyy",
		why: "Tähän ei ehdoteta Riviä. Nykyinen ilmoitus teksteineen ja toimintoineen säilyy sellaisenaan.",
	},
	"no-row": {
		label: "Ei riviä",
		why: "Tähän ei tule Riviä: tapaus ei ole palveluhäiriö tässä kohdassa, tai rivi väittäisi enemmän kuin tiedetään.",
	},
	"not-yet-observable": {
		label: "Ei vielä havaittavissa",
		why: "Teksti on havainnollistus. Nykyiset tiedot eivät tuota tätä tilaa, joten riviä ei voi näyttää ennen uutta havaintoa.",
	},
};
const placementOrder = Object.keys(placements);

const modes: Record<string, { label: string; who: string }> = {
	auto_retry: {
		label: "Yrittää itse uudelleen",
		who: "Habitat tai palvelun oma ajo yrittää samaa toimintoa uudelleen. Sinulta ei tarvita mitään.",
	},
	auto_read: {
		label: "Tila luetaan itse uudelleen",
		who: "Habitat lukee tilan uudelleen. Se on tilan tarkistus, ei toiminnon uusinta.",
	},
	auto_reconnect: {
		label: "Yhdistää itse",
		who: "Kehys yhdistää itse uudelleen.",
	},
	on_use: {
		label: "Uusiutuu käytettäessä",
		who: "Mitään ei tapahdu ennen kuin yhteyttä seuraavan kerran käytetään.",
	},
	manual: {
		label: "Vaatii ihmisen",
		who: "Ei korjaannu odottamalla. Joku tekee jotain: sinä tässä tai ylläpitäjä muualla.",
	},
	readback: {
		label: "Tulos luettava kohteesta",
		who: "Toimintoa ei toisteta. Tulos selviää vain lukemalla sama kohde.",
	},
	none: {
		label: "Ei palautumispolkua",
		who: "Mikään ei yritä uudelleen, eikä kohdassa ole korjaavaa toimintoa.",
	},
	mixed: {
		label: "Riippuu haarasta",
		who: "Osa haaroista korjautuu itsestään, osa vaatii ihmisen. Rivi saa sanoa vain sen, mikä osuneesta haarasta tiedetään.",
	},
};

const kinds: Record<string, string> = {
	read_failed: "luku epäonnistui",
	unknown: "syy tuntematon",
	authentication: "kirjautuminen tai tunnus",
	write_unknown: "kirjoituksen tulos tuntematon",
	access: "pääsy",
	unreachable: "ei yhteyttä",
	transport: "yhteyskatko",
	local_runtime: "paikallinen ajo",
	throttling: "rajoitus",
	configuration: "asetukset",
	retry_progress: "uusinta käynnissä",
	advisory: "ennakkotieto",
	local_dependency: "paikallinen riippuvuus",
	timeout: "aikakatkaisu",
	not_sent: "ei lähetetty",
	normal: "normaali tila",
	safety: "turvaraja",
	capacity: "kapasiteetti",
	not_observed: "ei havaittu",
	policy: "käytäntö",
	recovery: "palautuminen",
	runtime: "ajo",
	read: "luku",
	job_failed: "työ epäonnistui",
	write: "kirjoitus",
	control_unknown: "ohjauksen tulos tuntematon",
};
const kindLabel = (k: string) =>
	k
		.split("_or_")
		.map((p) => kinds[p] ?? p)
		.join(" tai ");
const visibilities: Record<string, string> = {
	ui: "näkyy käyttöliittymässä",
	"tool-result": "työkalutulos historiassa",
	"agent-only": "vain agentin havainto",
	"not-detectable": "ei havaittavissa",
};

// ── Synthetic substitution ────────────────────────────────────────────────
// Source templates are data. They are split by brace matching and resolved
// from a fixed table; nothing is evaluated.
const shortService = (s: string) => {
	const first = s.split(" / ")[0].replace(/ \(.*\)$/, "");
	return /^[A-ZÅÄÖ]/.test(first) && !first.includes(",") && first.length < 30
		? first
		: "Esimerkkipalvelu";
};
const genitive = (s: string) => s + (/[aeiouyäö]$/i.test(s) ? "n" : "in");
function valuesFor(c: Case, service: string): Record<string, string> {
	const svc = shortService(service);
	return {
		service: svc,
		name: c.id.startsWith("own-machine")
			? "Esimerkkikone"
			: c.id === "model-settings-last-failure"
				? "Esimerkkimalli"
				: svc,
		title: `${svc} ei hyväksynyt tunnusta`,
		site: svc,
		gen: genitive(svc),
		host: "forge.example.invalid",
		time: "10.42",
		at: c.id === "habitat-live-gap" ? "10.42" : "ti 16.12. klo 9.00",
		zone: "Europe/Helsinki",
		owner: "esimerkki-org",
		route: "Esimerkkireitti",
		seconds: "12",
		when: "16.12. klo 9.00",
		user: "aino",
		login: "aino-esimerkki",
		window: "5 h",
		percent: "80",
		link: "Tekoäly › Kirjautumiset",
		code: "access_denied",
		attempt: "2",
		attempts: "4",
		dest: "~/src/esimerkki",
		day: "ma 14.12.",
		why: "yhteys aikakatkaistiin",
	};
}
// Which side of a source conditional the synthetic example shows.
const truthy = new Set(["at", "signIn", "google", "login"]);
const unresolved: string[] = [];

type Part = { text: string; syn?: string };
function split(s: string): { lit?: string; expr?: string }[] {
	const out: { lit?: string; expr?: string }[] = [];
	let i = 0;
	while (i < s.length) {
		const at = s.indexOf("${", i);
		if (at < 0) break;
		let depth = 0;
		let j = at + 1;
		for (; j < s.length; j++) {
			if (s[j] === "{") depth++;
			else if (s[j] === "}" && --depth === 0) break;
		}
		if (j >= s.length) break;
		if (at > i) out.push({ lit: s.slice(i, at) });
		out.push({ expr: s.slice(at + 2, j) });
		i = j + 1;
	}
	if (i < s.length) out.push({ lit: s.slice(i) });
	return out;
}
const literal = "(`[^`]*`|\"[^\"]*\")";
const ternary = new RegExp(`^(\\w+)\\s*\\?\\s*${literal}\\s*:\\s*${literal}$`);
const fallback = /^(\w+)\s*\?\?\s*"([^"]*)"$/;
function fill(s: string, v: Record<string, string>): Part[] {
	return split(s).map((p) => {
		if (p.lit !== undefined) return { text: p.lit };
		const e = p.expr!.trim();
		if (/^\w+$/.test(e) && v[e] !== undefined) return { text: v[e], syn: e };
		const t = ternary.exec(e);
		if (t) {
			const side = (truthy.has(t[1]) ? t[2] : t[3]).slice(1, -1);
			return { text: plain(side, v), syn: e };
		}
		// An optional reason is shown absent, so the source's own fallback reads.
		const f = fallback.exec(e);
		if (f) return { text: f[2], syn: e };
		unresolved.push(e);
		return { text: `‹${e}›`, syn: e };
	});
}
const plain = (s: string, v: Record<string, string>): string =>
	fill(s, v)
		.map((p) => p.text)
		.join("");
function Filled({ text, v }: { text: string; v: Record<string, string> }) {
	return (
		<>
			{fill(text, v).map((p, i) =>
				p.syn ? (
					<span
						key={i}
						className="syn"
						title={`Synteettinen arvo lähteen kohdalle \${${p.syn}}`}
					>
						{p.text}
					</span>
				) : (
					p.text
				),
			)}
		</>
	);
}

// ── What the row may say about the next step ──────────────────────────────
type RowModel = {
	text: string;
	action: string | null;
	mode: string;
	tone: "progress" | "check" | "warn" | "unsure" | "plain";
	word: string;
	next: string | null;
};
function rowFor(c: Case, branch: number | undefined, v: Record<string, string>): RowModel {
	const b = branch === undefined ? undefined : c.variants?.[branch];
	const text = plain(b ? b.text_fi : (c.proposed.text_fi ?? ""), v);
	const action = b ? b.action_fi : c.proposed.action_fi;
	const mode = c.recovery.mode;
	const auto = mode === "auto_retry" || mode === "auto_reconnect";
	const tone = auto
		? "progress"
		: mode === "auto_read"
			? "check"
			: mode === "readback"
				? "unsure"
				: action
					? "warn"
					: "plain";
	const word =
		auto || mode === "auto_read"
			? "Habitat hoitaa"
			: mode === "readback"
				? "Tulos epävarma"
				: action
					? "Odottaa sinua"
					: "Tiedoksi";
	// One sentence per recovery mode. `mixed` gets none: no single sentence
	// is true for every branch.
	const next =
		mode === "auto_retry"
			? "Tätä yritetään itsestään uudelleen. Rivi poistuu, kun sama toiminto onnistuu."
			: mode === "auto_read"
				? "Tila luetaan itsestään uudelleen. Tarkistus ei toista toimintoa."
				: mode === "auto_reconnect"
					? "Yhteys muodostetaan itsestään uudelleen."
					: mode === "readback"
						? "Toimintoa ei toisteta. Tarkista tulos kohteesta ennen kuin yrität uudelleen."
						: mode === "manual"
							? "Tämä ei korjaannu odottamalla."
							: mode === "none"
								? "Tieto jää näkyviin tähän kohtaan."
								: null;
	return { text, action, mode, tone, word, next };
}
const marks = {
	check: "refresh",
	warn: "warning",
	unsure: "question",
	plain: "info",
} as const;
const authActions = new Set([
	"Kirjaudu uudelleen",
	"Vaihda avain",
	"Yhdistä uudelleen",
	"Vaihda tunnus…",
	"Anna uusi salasana",
	"Aloita alusta",
]);

type Phase = "active" | "pending" | "sheet" | "notfound" | "cleared";
type RowProps = {
	v: number;
	c: Case;
	row: RowModel;
	phase: Phase;
	down: boolean;
	scope: string;
	onAct: () => void;
};
function Row({ v, c, row, phase, down, scope, onAct }: RowProps) {
	const [open, setOpen] = useState(false);
	const pending = phase === "pending";
	const off = down || pending || phase === "sheet";
	const offWhy = down
		? "Yhteys Habitatiin on poikki. Toiminto odottaa yhteyttä."
		: undefined;
	const tone = down && row.tone === "progress" ? "check" : row.tone;
	const stale = down ? <span className="rn-pointer"> · viimeksi tiedetty</span> : null;
	const more = (
		<p className="rn-body" id={`more-${c.id}`}>
			{row.next && <>{row.next} </>}
			<span className="rn-scope">Koskee: {scope}.</span>
		</p>
	);
	const toggle = {
		"aria-expanded": open,
		"aria-controls": `more-${c.id}`,
		onClick: () => setOpen(!open),
	};
	const label = pending ? `${row.action}…` : row.action;
	if (v === 2)
		return (
			<div className={`rn rn3 rn-${tone}`} data-row={c.id}>
				<p className="rn3-flow">
					<span className="rn-text">{row.text}</span>
					{stale}
					{row.action && (
						<>
							{" "}
							<button
								className="rn3-link"
								data-act="row"
								disabled={off}
								title={offWhy}
								onClick={onAct}
							>
								{label}
							</button>
						</>
					)}{" "}
					<button className="rn3-link rn3-more rn-more" {...toggle}>
						{open ? "Vähemmän" : "Lisää"}
					</button>
				</p>
				{open && more}
			</div>
		);
	const action = row.action && (
		<Button
			size="row"
			variant="quiet"
			data-act="row"
			isDisabled={off}
			pending={pending}
			onPress={onAct}
		>
			{label}
		</Button>
	);
	const chevron = (
		<button
			className="rn-more"
			aria-label={open ? "Piilota lisätiedot" : "Näytä lisätiedot"}
			{...toggle}
		>
			<Icon name="down" className={open ? "rn-open" : undefined} />
		</button>
	);
	if (v === 1)
		return (
			<div className={`rn rn2 rn-${tone}`} data-row={c.id}>
				<div className="rn2-line">
					<span className="rn2-word">{row.word}</span>
					<span className="rn-text">
						{row.text}
						{stale}
					</span>
					{chevron}
					<span className="rn2-act" title={offWhy}>
						{action}
					</span>
				</div>
				{open && more}
			</div>
		);
	return (
		<div className={`rn rn1 rn-${tone}`} data-row={c.id}>
			<div className="rn-line">
				<span className="rn-mark" aria-hidden="true">
					{tone === "progress" ? (
						<span className="ah-warning-spin" />
					) : (
						<Icon name={marks[tone]} />
					)}
				</span>
				<span className="rn-text">
					{row.text}
					{stale}
				</span>
				{chevron}
				{action && <span title={offWhy}>{action}</span>}
			</div>
			{open && more}
		</div>
	);
}

// ── Schematic contexts: where the row sits ────────────────────────────────
type Ctx = "tool" | "turn" | "card" | "dialog" | "panel" | "field";
function contextOf(c: Case): Ctx {
	const s = c.surface.toLowerCase();
	if (c.placement === "habitat-frame") return "turn";
	if (/sanelu/.test(s)) return "field";
	if (/^(koodipalvelut|tilikortti|integraation tilikortti|asetukset|tekoäly|omat koneet)/.test(s))
		return "card";
	if (/^(keskustelu|mallivuoro)/.test(s) && c.visibility === "ui") return "turn";
	if (c.visibility !== "ui" || /työkalu|komentotulos/.test(s)) return "tool";
	if (/selain/.test(s)) return "panel";
	if (/ikkuna|lomake|valitsin|valinta|uusi työtila|julkaise|vaihda tasoa|käyttöönoton|roskakori|laitekoodi/.test(s))
		return "dialog";
	if (/keskustelu|vuoro|historia|kirjoituskent|katsaus|konteksti/.test(s))
		return "turn";
	return "card";
}
const contextNames: Record<Ctx, string> = {
	tool: "työkalukutsun alla keskustelussa",
	turn: "vuoron kohdalla keskustelussa",
	card: "kohteen oman rivin alla asetuskortissa",
	dialog: "ikkunassa sen toiminnon alla, joka pysähtyi",
	panel: "paneelin sisällön yllä",
	field: "kirjoituskentän yllä",
};
// Hand-written requests for the cases a reviewer meets first; the rest get
// a neutral one built from the inventory's own operation text.
const asks: Record<string, [string, string, string]> = {
	"microsoft-mcp-unknown-write": [
		"Lähetä tiimille sähköposti: asiakaspäivä alkaa torstaina jo klo 9.",
		"Outlook · Lähetä viesti",
		"Tiimi: Asiakaspäivä alkaa klo 9",
	],
	"microsoft-mcp-failed-read": [
		"Mitä kalenterissani on torstaina?",
		"Outlook · Lue kalenteri",
		"to 17.12.",
	],
	"messaging-send-unknown": [
		"Kerro Ainolle Signalissa, että olen kymmenen minuuttia myöhässä.",
		"Signal · Lähetä viesti",
		"Aino Esimerkki",
	],
	"github-publish-unknown": [
		"Julkaise tämä työtila GitHubiin.",
		"GitHub · Julkaise työtila",
		"esimerkki-org/asiakaspaiva",
	],
	"model-native-retry": ["Tee asiakaspäivän ohjelmasta lyhyt muistilista.", "", ""],
	"model-limit-chat": ["Tee asiakaspäivän ohjelmasta lyhyt muistilista.", "", ""],
	"model-turn-unclassified": ["Tee asiakaspäivän ohjelmasta lyhyt muistilista.", "", ""],
};
const siblings = ["Google Drive", "Microsoft 365", "GitHub", "Dropbox"];

function Scene({
	c,
	svc,
	slot,
	done,
	said,
}: {
	c: Case;
	svc: string;
	slot: ReactNode;
	done: boolean;
	said: (text: string) => void;
}) {
	const kind = contextOf(c);
	const [toolOpen, setToolOpen] = useState(false);
	const ask = asks[c.id];
	const copy = () => said("Kopioitu (simuloitu, leikepöytään ei kirjoitettu).");
	if (kind === "tool" || kind === "turn") {
		const items: { id: string; kind: string; content: ReactNode }[] = [
			{
				id: "u",
				kind: "user",
				content: (
					<UserMessage
						time="10.38"
						sourceText={ask?.[0] ?? "Hoida tämä loppuun."}
						onCopy={copy}
					>
						{ask?.[0] ?? "Hoida tämä loppuun."}
					</UserMessage>
				),
			},
		];
		if (kind === "tool") {
			const unsure = c.failure_kind.includes("unknown");
			items.push({
				id: "t",
				kind: "tool",
				content: (
					<div className="at-object">
						<ToolRow
							name={ask?.[1] || `${svc} · ${c.operation}`}
							targetText={ask?.[2] || undefined}
							statusLabel={unsure ? "Ei vahvistettu" : "Epäonnistui"}
							state={unsure ? "unknown" : "failed"}
							expanded={toolOpen}
							onToggle={() => setToolOpen(!toolOpen)}
						>
							<pre className="tool-out">
								{c.agent_evidence?.[0]?.text ??
									"Työkalu ei palauttanut tulosta (synteettinen esimerkki)."}
							</pre>
						</ToolRow>
						{slot}
					</div>
				),
			});
		} else if (done)
			items.push({
				id: "a",
				kind: "assistant",
				content: (
					<AssistantMessage time="10.44" streamState="complete" onCopy={copy}>
						Valmista. Sama toiminto onnistui nyt.
					</AssistantMessage>
				),
			});
		else if (slot)
			items.push({ id: "n", kind: "notice", content: <div className="at-object">{slot}</div> });
		else
			items.push({
				id: "a",
				kind: "assistant",
				content: (
					<AssistantMessage time="10.41" streamState="complete" onCopy={copy}>
						Muistilista on valmis: aamukahvi 9.00, tuote-esittely 9.30, lounas 11.30.
					</AssistantMessage>
				),
			});
		return (
			<div className="scene scene-chat">
				<ConversationTimeline state="ready" items={items} onJumpToLatest={() => {}} />
			</div>
		);
	}
	if (kind === "card") {
		const other = siblings.find((s) => s !== svc) ?? siblings[0];
		return (
			<div className="scene scene-card">
				<SectionCard>
					<SectionRow label={svc} description={c.operation}>
						{done && <span className="ok-text">Kunnossa</span>}
					</SectionRow>
					{slot && <div className="at-card">{slot}</div>}
					<SectionRow label={other} description="aino@example.invalid">
						<span className="ok-text">Yhdistetty</span>
					</SectionRow>
				</SectionCard>
			</div>
		);
	}
	if (kind === "dialog")
		return (
			<div className="scene scene-dialog">
				<div className="dlg" role="group" aria-label={c.operation}>
					<h3>{c.operation}</h3>
					<p className="dlg-sub">{svc}</p>
					{slot}
					{done && <p className="ok-text">Valmis.</p>}
				</div>
			</div>
		);
	if (kind === "panel")
		return (
			<div className="scene scene-panel">
				<div className="pnl">
					<div className="pnl-bar">
						<Icon name="external" /> Selain
						<span className="pnl-url">https://example.invalid/tilaus</span>
					</div>
					{slot && <div className="at-card">{slot}</div>}
					<div className="pnl-body">
						{done ? "Sivu näkyy taas." : "Viimeisin kuva sivusta"}
					</div>
				</div>
			</div>
		);
	return (
		<div className="scene scene-field">
			{slot}
			<div className="fld">
				{done ? "Sanelu jatkuu…" : "Torstain asiakaspäivään tarvitaan vielä"}
				<span className="fld-caret" />
			</div>
		</div>
	);
}

// ── State kept outside React: the picker remounts the view on every switch,
// and the selected case, filters and simulation must survive that. ────────
const params = new URLSearchParams(location.search);
const store = {
	id: byId.has(params.get("case") ?? "") ? params.get("case")! : "github-check-outage",
	q: "",
	placement: "all",
	mode: "all",
	groupBy: "group" as "group" | "placement" | "mode" | "service",
	listOpen: innerWidth > 1100,
	branch: {} as Record<string, number | undefined>,
	service: {} as Record<string, number>,
	phase: {} as Record<string, Phase>,
	down: false,
	combo: false,
	note: "",
};
const jumps = [
	"github-check-outage",
	"sync-pass-remote",
	"microsoft-mcp-unknown-write",
	"model-native-retry",
	"model-limit-chat",
	"model-turn-unclassified",
	"model-auth-openai-codex",
	"sync-service-login",
	"release-metadata",
	"habitat-live-gap",
	"model-unsupported",
	"model-limit-warning",
	"remote-mcp-native",
];
const haystack = new Map(
	cases.map((c) => [
		c.id,
		[
			c.id,
			c.group,
			c.surface,
			c.operation,
			c.trigger,
			...c.services,
			...c.current.messages_fi.map((m) => m.text),
			...c.current.actions_fi.map((m) => m.text),
			c.proposed.text_fi,
			c.proposed.action_fi,
			...(c.variants ?? []).flatMap((b) => [b.when, b.text_fi, b.action_fi]),
		]
			.filter(Boolean)
			.join("\n")
			.toLowerCase(),
	]),
);

function App({ v }: { v: number }) {
	const [, bump] = useState(0);
	const set = (patch: Partial<typeof store>) => {
		Object.assign(store, patch);
		bump((n) => n + 1);
	};
	const search = useRef<HTMLInputElement>(null);
	const s = store;
	const c = byId.get(s.id)!;

	const terms = s.q.toLowerCase().split(/\s+/).filter(Boolean);
	const shown = cases.filter(
		(x) =>
			(s.placement === "all" || x.placement === s.placement) &&
			(s.mode === "all" || x.recovery.mode === s.mode) &&
			terms.every((t) => haystack.get(x.id)!.includes(t)),
	);
	const keyOf = (x: Case): string[] =>
		s.groupBy === "group"
			? [x.group]
			: s.groupBy === "placement"
				? [placements[x.placement].label]
				: s.groupBy === "mode"
					? [modes[x.recovery.mode].label]
					: x.services;
	const sections = new Map<string, Case[]>();
	for (const x of shown)
		for (const k of keyOf(x)) sections.set(k, [...(sections.get(k) ?? []), x]);
	const ordered =
		s.groupBy === "service"
			? [...sections].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "fi"))
			: [...sections];
	// Next and previous walk the inventory order of the filtered set.
	const at = shown.findIndex((x) => x.id === s.id);
	const select = (id: string, extra: Partial<typeof store> = {}) => {
		const url = new URL(location.href);
		url.searchParams.set("case", id);
		try {
			history.replaceState(null, "", url);
		} catch {
			/* Opaque preview frame. */
		}
		set({ id, combo: false, note: "", ...extra });
	};
	const step = (d: number) => {
		if (!shown.length) return;
		const i = at < 0 ? (d > 0 ? 0 : shown.length - 1) : (at + d + shown.length) % shown.length;
		select(shown[i].id);
	};
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			const t = e.target as HTMLElement;
			if (e.key === "Escape" && t === search.current) {
				set({ q: "" });
				search.current?.blur();
				return;
			}
			if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey)
				return;
			if (e.key === "j" || e.key === "ArrowDown") step(1);
			else if (e.key === "k" || e.key === "ArrowUp") step(-1);
			else if (e.key === "/") search.current?.focus();
			else return;
			e.preventDefault();
		};
		document.addEventListener("keydown", key);
		return () => document.removeEventListener("keydown", key);
	});
	useEffect(() => {
		// Only the list scrolls; scrollIntoView would also move the page.
		const item = document.querySelector<HTMLElement>(".list [aria-current=true]");
		const box = document.querySelector<HTMLElement>(".list-scroll");
		if (!item || !box) return;
		const a = item.getBoundingClientRect();
		const b = box.getBoundingClientRect();
		if (a.top < b.top + 30) box.scrollTop -= b.top + 30 - a.top;
		else if (a.bottom > b.bottom - 90) box.scrollTop += a.bottom - b.bottom + 90;
	}, [s.id, s.listOpen]);

	const svc = c.services[s.service[c.id] ?? 0];
	const vals = valuesFor(c, svc);
	const phase: Phase = s.phase[c.id] ?? "active";
	const setPhase = (p: Phase, note: string, id = c.id) =>
		set({ phase: { ...s.phase, [id]: p }, note });
	const hasRow = c.placement === "inline" || c.placement === "not-yet-observable";
	const illustration = c.placement === "not-yet-observable";
	const frame = c.placement === "habitat-frame";
	const row = rowFor(c, s.branch[c.id], vals);
	const down = (s.down && !frame) || (frame && phase !== "cleared");
	const scope = `${shortService(svc)}, ${c.operation.charAt(0).toLowerCase()}${c.operation.slice(1)}`;
	const proves = `Tämä todistaa: ${c.recovery.proves}`;

	const act = () => {
		if (authActions.has(row.action!))
			setPhase("sheet", `”${row.action}” avaisi palvelun oman kirjautumisen tai lomakkeen. Tässä sitä esittää simuloitu vaihe.`);
		else
			setPhase("pending", `”${row.action}” käynnisti uuden tarkistuksen. Valitse alta, miten se päättyy.`);
	};
	const slotFor = (x: Case, xRow: RowModel, xPhase: Phase, xDown: boolean, onAct: () => void, xScope = scope) =>
		xPhase === "cleared" ? null : (
			<div className={x.placement === "not-yet-observable" ? "ghost" : undefined}>
				{x.placement === "not-yet-observable" && (
					<span className="ghost-tag">Havainnollistus, ei nykyinen tila</span>
				)}
				<Row
					key={`${x.id}-${v}`}
					v={v}
					c={x}
					row={xRow}
					phase={xPhase}
					down={xDown}
					scope={xScope}
					onAct={onAct}
				/>
				{xPhase === "sheet" && (
					<div className="sheet" role="group" aria-label={xRow.action ?? ""}>
						<p>
							<b>{xRow.action}</b> · simuloitu vaihe. Oikeaa kirjautumista ei avata eikä
							mitään lähetetä.
						</p>
						<Button
							size="row"
							variant="primary"
							id="sheet-done"
							onPress={() => setPhase("cleared", `Vaihe valmistui ja sama toiminto onnistui, joten rivi poistui. ${proves}`)}
						>
							Valmis
						</Button>
						<Button
							size="row"
							variant="secondary"
							id="sheet-cancel"
							onPress={() => setPhase("active", "Vaihe peruttiin. Mikään ei muuttunut, ja rivi pysyy.")}
						>
							Peruuta
						</Button>
					</div>
				)}
			</div>
		);

	const sync = byId.get("sync-pass-remote")!;
	const banner = down && (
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
						frame
							? setPhase("cleared", `Yhteys palasi ja banneri poistui. ${proves}`)
							: set({ down: false, note: "Yhteys palasi. Rivit jäivät ennalleen: yhteyden paluu ei kuittaa palvelukohtaista havaintoa eikä epävarmaa kirjoitusta." })
					}
				>
					Yhdistä
				</Button>
			}
		>
			<p>
				Yhdistetään uudelleen itsestään. Näet klo 10.42 vahvistetut tiedot. Luonnos ja
				lukukohta säilyvät, ja lähettäminen odottaa yhteyttä.
			</p>
		</WarningBannerView>
	);

	const stage = (
		<section className="hab" aria-labelledby="hab-h" data-case={c.id} data-phase={phase}>
			<h2 id="hab-h" className="zone-h">
				<span className="zone-tag zone-tag-hab">Habitat-näkymä</span>
				<span className="zone-sub">{c.surface}</span>
			</h2>
			<div className="hab-win">
				{banner}
				{hasRow || frame ? (
					<Scene
						key={c.id}
						c={c}
						svc={shortService(svc)}
						slot={hasRow ? slotFor(c, row, phase, down, act) : null}
						done={phase === "cleared" && !frame}
						said={(note) => set({ note })}
					/>
				) : (
					<div className="norow" data-norow={c.placement}>
						<strong>{placements[c.placement].label}</strong>
						<p>{placements[c.placement].why}</p>
						<p className="norow-fine">
							Näkymää ei piirretä: nykyinen käyttöliittymä jää tähän kohtaan sellaisenaan,
							ja sen tekstit ovat alla vertailussa.
						</p>
					</div>
				)}
				{s.combo && (
					<>
						<p className="hab-also">Samaan aikaan: {sync.surface}</p>
						<Scene
							c={sync}
							svc="Google Drive"
							slot={slotFor(
								sync,
								rowFor(sync, undefined, valuesFor(sync, "Google Drive")),
								s.phase[sync.id] ?? "active",
								down,
								() => {},
								"Google Drive, jatkuva peilaus tai kaksisuuntainen synkronointierä",
							)}
							done={false}
							said={() => {}}
						/>
					</>
				)}
			</div>
			<p className="hab-foot">
				{hasRow
					? `Rivi on ${contextNames[contextOf(c)]}. Ympäristö on kaavamainen; rivin teksti ja toiminto tulevat inventaariosta.`
					: frame
						? "Tuotannon banneri nykyisin tekstein. Sen alle ei tule palvelurivejä."
						: "Tässä ei ole mitään kokeiltavaa: ehdotus on olla lisäämättä riviä."}
			</p>
		</section>
	);

	// Reviewer events: what the simulated host does next. None of them is a
	// control of the product.
	const ev = (id: string, label: string, run: () => void, off = false) => (
		<button id={id} key={id} disabled={off} onClick={run}>
			{label}
		</button>
	);
	const m = c.recovery.mode;
	const events: ReactNode[] = [];
	if (hasRow && !illustration && phase !== "cleared" && phase !== "sheet" && !s.down) {
		if (phase === "pending") {
			events.push(
				ev("ev-ok", "Tarkistus onnistuu", () => setPhase("cleared", `Sama toiminto onnistui, joten rivi poistui hiljaa. ${proves}`)),
				ev("ev-fail", "Tarkistus epäonnistuu taas", () => setPhase("active", "Tulos on sama kuin ennen. Rivi pysyy samana: ei laskuria, ei uutta syytä.")),
			);
		} else if (m === "readback") {
			events.push(
				ev("ev-found", "Luku löytää saman muutoksen", () => setPhase("cleared", `Sama kohde ja muutos löytyivät, joten rivi poistui. Toimintoa ei toistettu. ${proves}`)),
				ev("ev-notfound", "Luku ei löydä muutosta", () => setPhase("notfound", "Rivi pysyy. ”Ei löytynyt” ei todista, ettei kirjoitus toteutunut, joten uutta yritystä ei tarjota.")),
			);
		} else if (m !== "none") {
			const auto = m.startsWith("auto");
			events.push(
				ev(
					"ev-ok",
					auto
						? m === "auto_read"
							? "Uusi tilaluku onnistuu"
							: "Oma uusinta onnistuu"
						: "Sama toiminto onnistuu myöhemmin",
					() => setPhase("cleared", `Sama toiminto onnistui, joten rivi poistui hiljaa. ${proves}`),
				),
			);
			if (auto || m === "mixed")
				events.push(
					ev("ev-fail", m === "auto_read" ? "Tilaluku epäonnistuu taas" : "Yritys epäonnistuu taas", () =>
						setPhase("active", "Rivi pysyy samana. Inventaariossa ei ole yritysnumeroa, aikaa eikä syytä, joten rivi ei näytä niitä."),
					),
				);
		}
	}
	const sim = (
		<section className="rv sim" aria-labelledby="sim-h">
			<h2 id="sim-h" className="zone-h">
				<span className="zone-tag">Arvioijan työkalut</span>
				<span className="zone-sub">Simuloi, mitä seuraavaksi tapahtuu</span>
			</h2>
			<div className="sim-row">
				{events}
				{!events.length && (
					<span className="sim-none">
						{illustration
							? "Ei tapahtumia: tilaa ei voi nykyisin havaita."
							: !hasRow
								? "Ei rivin tapahtumia tässä tapauksessa."
								: s.down
									? "Katkon aikana uusia havaintoja ei tule."
									: phase === "sheet"
										? "Vaihe on auki näkymässä: valitse Valmis tai Peruuta."
										: phase === "cleared"
											? "Rivi on poistunut."
											: "Ei palautumispolkua: mikään ei yritä uudelleen, ja rivi jää luettavaksi."}
					</span>
				)}
				<span className="sim-gap" />
				{!frame &&
					(s.down
						? ev("ev-restore", "Palauta Habitat-yhteys", () => set({ down: false, note: "Yhteys palasi. Rivit jäivät ennalleen: yhteyden paluu ei kuittaa palvelukohtaista havaintoa eikä epävarmaa kirjoitusta." }))
						: ev("ev-cut", "Katkaise Habitat-yhteys", () => set({ down: true, note: "Kehyksen banneri kertoo katkosta. Rivit näyttävät viimeksi tiedetyn tilan, eikä uusinnan merkki pyöri, koska uusintaa ei nähdä." })))}
				{ev("combo", "Kolme yhtä aikaa", () =>
					select("microsoft-mcp-unknown-write", {
						combo: true,
						down: true,
						note: "Kehyksen katko, synkronoinnin oma uusinta ja epävarma kirjoitus näkyvät yhtä aikaa, kukin omassa kohdassaan.",
					}),
				)}
				{ev("ev-reset", "Alkutilanne", () => set({ phase: {}, down: false, combo: false, note: "Alkutilanne." }))}
			</div>
			<p className="sim-note" role="status" aria-live="polite">
				{s.note}
			</p>
		</section>
	);

	const cur = c.current;
	const inspect = (
		<section className="rv inspect" aria-labelledby="in-h">
			<h2 id="in-h" className="zone-h">
				<span className="zone-tag">Arvioijan työkalut</span>
				<span className="zone-sub">Tapauksen tiedot inventaariosta</span>
			</h2>
			<header className="in-head">
				<code className="in-id">{c.id}</code>
				<span className={`badge pl-${c.placement}`}>{placements[c.placement].label}</span>
				<span className="badge">{kindLabel(c.failure_kind)}</span>
				<span className="badge">{visibilities[c.visibility]}</span>
				<p>
					<b>{c.services.join(" · ")}</b> — {c.operation}
					<br />
					<span className="muted">
						{c.group} › {c.surface}
					</span>
				</p>
				{c.services.length > 1 && /\$\{(service|name|title|site|gen)\}/.test(JSON.stringify([cur, c.proposed, c.variants])) && (
					<label className="in-svc">
						Esimerkkipalvelu teksteissä{" "}
						<select
							id="svc"
							value={s.service[c.id] ?? 0}
							onChange={(e) => set({ service: { ...s.service, [c.id]: +e.target.value } })}
						>
							{c.services.map((x, i) => (
								<option key={x} value={i}>
									{x}
								</option>
							))}
						</select>
					</label>
				)}
			</header>

			<div className="cmp">
				<div className="cmp-col">
					<h3>Nykyinen suomenkielinen teksti</h3>
					{cur.messages_fi.length > 0 ? (
						<>
							<p className="muted">
								{cur.messages_fi.length > 1
									? `${cur.messages_fi.length} lähteistettyä tekstiä eri haaroista. Ne eivät näy kaikki yhtä aikaa.`
									: "Yksi lähteistetty teksti."}
							</p>
							<ul className="quotes">
								{cur.messages_fi.map((q, i) => (
									<li key={i}>
										<Filled text={q.text} v={vals} />
										{q.template && <span className="tpl">malli</span>}
									</li>
								))}
							</ul>
						</>
					) : (
						<p className="absent">{cur.absence ?? "Ei tekstiä."}</p>
					)}
					<h4>Toiminnot</h4>
					{cur.actions_fi.length > 0 ? (
						<ul className="acts">
							{cur.actions_fi.map((q, i) => (
								<li key={i}>
									<Filled text={q.text} v={vals} />
								</li>
							))}
						</ul>
					) : (
						<p className="absent">{cur.actions_absence ?? "Ei toimintoa."}</p>
					)}
				</div>
				<div className="cmp-col cmp-new">
					<h3>Ehdotus</h3>
					{c.proposed.text_fi ? (
						<>
							<p className="prop">
								<Filled
									text={(s.branch[c.id] !== undefined && c.variants?.[s.branch[c.id]!]?.text_fi) || c.proposed.text_fi}
									v={vals}
								/>
							</p>
							<p className="muted">
								{frame ? "Kehyksen banneri, ei rivi. " : illustration ? "Havainnollistus, ei nykyinen tila. " : ""}
								{row.text.length} merkkiä.
							</p>
							<h4>Toiminto</h4>
							{row.action ? (
								<ul className="acts">
									<li>{row.action}</li>
								</ul>
							) : (
								<p className="absent">
									Ei toimintoa, tarkoituksella: mikään yksi toiminto ei päde kaikissa
									haaroissa.
								</p>
							)}
						</>
					) : (
						<p className="absent">{placements[c.placement].why}</p>
					)}
					{c.variants && (
						<>
							<h4>Haarat</h4>
							<div className="branches" role="group" aria-label="Haara">
								<button
									data-branch="base"
									aria-pressed={s.branch[c.id] === undefined}
									onClick={() => set({ branch: { ...s.branch, [c.id]: undefined } })}
								>
									<span className="when">oletus</span>
									{plain(c.proposed.text_fi ?? "", vals)}
								</button>
								{c.variants.map((b, i) => (
									<button
										key={i}
										data-branch={i}
										aria-pressed={s.branch[c.id] === i}
										onClick={() => set({ branch: { ...s.branch, [c.id]: i } })}
									>
										<span className="when">{b.when}</span>
										{plain(b.text_fi, vals)}
										{b.action_fi && <i> → {b.action_fi}</i>}
									</button>
								))}
							</div>
						</>
					)}
				</div>
			</div>

			<dl className="facts">
				<dt>Mitä tapahtui</dt>
				<dd>{c.trigger}</dd>
				<dt>Kuka toimii</dt>
				<dd>
					<b>{modes[m].label}.</b> {modes[m].who}
				</dd>
				<dt>Palautuminen</dt>
				<dd>{c.recovery.behavior}</dd>
				<dt>Mitä onnistuminen todistaa</dt>
				<dd>{c.recovery.proves}</dd>
				<dt>Rajat</dt>
				<dd>{c.limitations}</dd>
			</dl>

			<details className="raw">
				<summary>
					Lähteet ja mallit ({c.sources.length} viitettä,{" "}
					{cur.messages_fi.filter((q) => q.template).length} mallia)
				</summary>
				<h4>Tapauksen lähteet</h4>
				<ul className="refs">
					{c.sources.map((x, i) => (
						<li key={i}>
							<code>
								{x.path}:{x.line}
							</code>
							<code className="anchor">{x.anchor}</code>
						</li>
					))}
				</ul>
				{cur.messages_fi.length + cur.actions_fi.length > 0 && (
					<>
						<h4>Tekstit lähteen muodossa</h4>
						<ul className="refs">
							{[...cur.messages_fi, ...cur.actions_fi].map((q, i) => (
								<li key={i}>
									<span className="rawtext">{q.text}</span>
									{q.template && <span className="tpl">malli, ei tulostusvalmis</span>}
									<code>
										{q.source.path}:{q.source.line}
									</code>
								</li>
							))}
						</ul>
					</>
				)}
				{c.variants && (
					<>
						<h4>Haarojen ehdot</h4>
						<ul className="refs">
							{c.variants.map((b, i) => (
								<li key={i}>
									<code>{b.when}</code>
									<span className="rawtext">
										{b.text_fi}
										{b.action_fi ? ` → ${b.action_fi}` : ""}
									</span>
								</li>
							))}
						</ul>
					</>
				)}
				{c.agent_evidence && (
					<>
						<h4>Agentin näkemä teksti (ei suomenkielinen käyttöliittymäteksti)</h4>
						<ul className="refs">
							{c.agent_evidence.map((x, i) => (
								<li key={i}>
									<span className="rawtext">{x.text}</span>
									<code>
										{x.path}:{x.line}
									</code>
								</li>
							))}
						</ul>
					</>
				)}
			</details>
		</section>
	);

	const count = (p: string) => cases.filter((x) => x.placement === p).length;
	const list = (
		<aside className="rv list" id="list" aria-label="Tapaukset" hidden={!s.listOpen}>
			<div className="filters">
				<div className="chips" role="group" aria-label="Sijoitus">
					<button data-pl="all" aria-pressed={s.placement === "all"} onClick={() => set({ placement: "all" })}>
						Kaikki {cases.length}
					</button>
					{placementOrder.map((p) => (
						<button key={p} data-pl={p} aria-pressed={s.placement === p} onClick={() => set({ placement: p })}>
							{placements[p].label} {count(p)}
						</button>
					))}
				</div>
				<label>
					Palautuminen{" "}
					<select id="mode" value={s.mode} onChange={(e) => set({ mode: e.target.value })}>
						<option value="all">Kaikki</option>
						{Object.entries(modes).map(([k, x]) => (
							<option key={k} value={k}>
								{x.label}
							</option>
						))}
					</select>
				</label>
				<label>
					Ryhmittely{" "}
					<select id="groupby" value={s.groupBy} onChange={(e) => set({ groupBy: e.target.value as typeof s.groupBy })}>
						<option value="group">Alue</option>
						<option value="placement">Sijoitus</option>
						<option value="mode">Palautuminen</option>
						<option value="service">Palvelu</option>
					</select>
				</label>
			</div>
			<div className="list-scroll">
				{!shown.length && <p className="sim-none">Ei osumia. Tyhjennä haku tai suodatin.</p>}
				{ordered.map(([name, xs]) => (
					<section key={name}>
						<h3>
							{name} <span>{xs.length}</span>
						</h3>
						<ul>
							{xs.map((x) => (
								<li key={x.id}>
									<button
										data-case={x.id}
										aria-current={x.id === s.id ? "true" : undefined}
										onClick={() => select(x.id, innerWidth > 1100 ? {} : { listOpen: false })}
									>
										<span className={`dot pl-${x.placement}`} title={placements[x.placement].label} />
										<code>{x.id}</code>
										<span className="li-text">
											{x.proposed.text_fi
												? plain(x.proposed.text_fi, valuesFor(x, x.services[0]))
												: placements[x.placement].label}
										</span>
									</button>
								</li>
							))}
						</ul>
					</section>
				))}
			</div>
		</aside>
	);

	return (
		<div className={`page v${v + 1}${s.listOpen ? " with-list" : ""}`}>
			<header className="rv bar">
				<div className="bar-top">
					<h1>
						<span className="zone-tag">Arvioijan työkalut</span> Häiriörivi · {cases.length} tapausta
					</h1>
					<button
						id="theme"
						onClick={() => {
							const r = document.documentElement;
							r.dataset.theme = r.dataset.theme === "dark" ? "light" : "dark";
							bump((n) => n + 1);
						}}
					>
						{document.documentElement.dataset.theme === "dark" ? "Vaalea" : "Tumma"}
					</button>
				</div>
				<p className="lead">
					<b>{names[v]}.</b> {leads[v]}
				</p>
				<div className="nav">
					<button id="prev" onClick={() => step(-1)} aria-keyshortcuts="k" title="Edellinen (k)">
						‹ Edellinen
					</button>
					<span className="pos" aria-live="polite">
						{at < 0 ? "–" : at + 1} / {shown.length}
					</span>
					<button id="next" onClick={() => step(1)} aria-keyshortcuts="j" title="Seuraava (j)">
						Seuraava ›
					</button>
					<input
						id="q"
						ref={search}
						type="search"
						placeholder="Hae palvelua, tekstiä tai ID:tä ( / )"
						aria-label="Hae tapauksia"
						value={s.q}
						onChange={(e) => set({ q: e.target.value, listOpen: true })}
					/>
					<button id="list-toggle" aria-expanded={s.listOpen} aria-controls="list" onClick={() => set({ listOpen: !s.listOpen })}>
						{s.listOpen ? "Piilota lista" : `Tapaukset (${shown.length})`}
					</button>
				</div>
				{at < 0 && (
					<p className="off-list">
						Valittu tapaus <code>{c.id}</code> ei ole haun tai suodattimen tuloksissa.
					</p>
				)}
				<div className="jumps" role="group" aria-label="Avainesimerkit">
					<span>Avainesimerkit</span>
					{jumps.map((id) => (
						<button key={id} data-jump={id} aria-pressed={id === s.id} onClick={() => select(id)}>
							{id}
						</button>
					))}
				</div>
			</header>
			<div className="layout">
				{list}
				<main>
					{stage}
					{sim}
					{inspect}
				</main>
			</div>
		</div>
	);
}

// Every template in the inventory is filled once at start, so a source
// expression this page cannot resolve is visible to the round's check.
for (const c of cases) {
	const vals = valuesFor(c, c.services[0]);
	for (const t of [
		...c.current.messages_fi.map((q) => q.text),
		...c.current.actions_fi.map((q) => q.text),
		c.proposed.text_fi ?? "",
		...(c.variants ?? []).map((b) => b.text_fi),
	])
		fill(t, vals);
}
(window as unknown as { hairiorivi: unknown }).hairiorivi = {
	ids: cases.map((c) => c.id),
	unresolved: [...unresolved],
};

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
	set innerHTML(view: ReactNode) {
		flushSync(() => root.render(view === "" ? null : view));
	},
};
let revision = 0;
const variants = names.map((_, v) => () => (
	<MemoryRouter key={++revision}>
		<App v={v} />
	</MemoryRouter>
));
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
	'<span class="proto-picker-highlight" aria-hidden="true"></span>' +
	names.map((name) => `<button class="proto-picker-item">${name}</button>`).join("");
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
