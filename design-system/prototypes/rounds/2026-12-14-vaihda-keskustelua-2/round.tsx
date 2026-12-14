import {
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { flushSync, createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/components/BackgroundStrip.css";
import {
	AgentHeader,
	AgentNavItem,
	AppShell,
	WorkspaceRail,
	WorkspaceNavRow,
} from "../../../../web/src/components/Navigation";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import {
	AssistantMessage,
	ConversationTimeline,
	UserMessage,
	Composer,
} from "../../../../web/src/components/Conversation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ControlButton } from "../../../../web/src/components/ControlElements";

import { Surface } from "../../../../web/src/components/Surface";
import { Icon } from "../../../../web/src/components/Icon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "./round.css";

export const title = "Jatka uudessa keskustelussa";
export const check = {
	ready: "#start",
	clicks: [
		["#peek", "#start", "#more", "#previous", "#next"],
		["#start", "#previous", "#next"],
		["#start", "#previous", "#next"],
	],
};
const noop = () => {};
const workspace = "retkiopas";
const old = "Reittisivun suunnittelu";
const next = "Reittisivun viimeistely";
const jobs = ["Kartta", "Kuvat"];
const opening =
	"Viimeistele Kalliojärven reittisivu. Käytä sovittua järjestystä: kartta, reittiohje, kuvat. Tarkista sivu puhelimella ja näytä esikatselu. Älä julkaise.";
const sources = {
	workspaceName: workspace,
	commands: async () => ({ commands: [], answered_by: "running" as const }),
	files: async () => ({ files: [], matched: 0, truncated: false }),
};
function Action({
	id,
	children,
	run,
	primary = false,
	disabled = false,
}: {
	id: string;
	children: ReactNode;
	run: () => void;
	primary?: boolean;
	disabled?: boolean;
}) {
	return (
		<ControlButton
			key={id}
			id={id}
			size="row"
			variant={primary ? "primary" : "secondary"}
			isDisabled={disabled}
			onPress={run}
		>
			{children}
		</ControlButton>
	);
}
function copyMessage(id: string) {
	const selection = window.getSelection();
	const node = document.getElementById(id);
	if (node && selection) {
		selection.selectAllChildren(node);
		if (document.execCommand("copy")) selection.removeAllRanges();
	}
}
function message(id: string, text: string, user = false, time = "14.32") {
	const content = <span className="copy-text">{text}</span>;
	const copy = () => copyMessage(id);
	return {
		id,
		kind: user ? "user" : "assistant",
		content: user ? (
			<UserMessage time={time} onCopy={copy} sourceText={text}>
				<span id={id}>{content}</span>
			</UserMessage>
		) : (
			<AssistantMessage time={time} streamState="complete" onCopy={copy}>
				<span id={id}>{content}</span>
			</AssistantMessage>
		),
	};
}
import { BackgroundStrip } from "../../../../web/src/components/BackgroundStrip";
import { ProcessProvider } from "../../../../web/src/components/ProcessTray";
import { SpinoffContext } from "../../../../web/src/components/Spinoffs";
import {
	ConversationAssets,
	assetId,
	type AssetEntry,
} from "../../../../web/src/components/ConversationAssets";
import {
	ViewHeader,
	ViewSplit,
} from "../../../../web/src/components/ViewPanel";
import { WakeChip } from "../../../../web/src/components/WakeChip";
import "../../../../web/src/components/Editor.css";

const files = [
	"Reittisivu",
	"reittiohje.md",
	"Lähtöpaikat",
	"matkat.csv",
	"Puhelin · 390 px",
	"havainnot.txt",
	"sivut/kalliojarvi.md",
	"Kartta",
	"Kuvat",
];
const catalog = [4, 0, 1, 2, 3].map((i): AssetEntry => {
	const key = String(i),
		at = new Date(
			new Date().setHours(14, [31, 30, 18, 12, 33][i], 0),
		).toISOString();
	const info = {
		title: files[i],
		bytes: [18400, 694, 9120, 148, 9040][i],
		created_at: at,
		files: 1,
	};
	return i === 1 || i === 3
		? {
				kind: "file",
				at,
				key,
				offer: { ...info, offer_id: key, conversation_id: "guide" },
				state: {
					state: "ready",
					manifest: {
						offer: { ...info, offer_id: key, conversation_id: "guide" },
						items: [
							{
								path: files[i],
								kind: i === 1 ? "markdown" : "csv",
								bytes: info.bytes,
							},
						],
					},
				},
			}
		: {
				kind: "view",
				at,
				key,
				versions: [{ ...info, view_id: key, entry: "index.html" }],
			};
});
const legs = [
	["Pysäköintialue", "Seuraa sinisiä merkkejä rantaan."],
	["Pitkospuut", "Käänny vasemmalle ennen siltaa."],
	["Lintutorni", "Polku nousee harjulle."],
	["Laavu", "Vesipiste on laavun takana."],
	["Näköalapaikka", "Laskeudu portaita kohti rantaa."],
	["Pohjoisranta", "Palaa lähtöpaikalle metsän läpi."],
];
function Content({ id }: { id: number }) {
	const [leg, choose] = useState(1);
	if (id === 7 || id === 8)
		return (
			<>
				<small>Taskfleet · Vain luku</small>
				<h2>{jobs[id - 7]}</h2>
				<p>
					{id === 7
						? "Sovitin reitin järven ympärille. Piirrän nyt pitkospuut kartalle."
						: "Pienensin rantakuvan. Teen vielä lintutornin kuvasta kapean rajauksen."}
				</p>
				<code>taskfleet run wait {runs[id - 7].run_id}</code>
				<p>Odotus käynnissä · Ilmoitus valmistuessa</p>
			</>
		);
	if (id === 5)
		return (
			<pre>
				Maastokäynti 12.6.\nPitkospuut alkavat ennen siltaa.\nVettä saa laavun
				takaa.
			</pre>
		);
	if (id === 3)
		return (
			<pre>
				{
					"paikka,km\nPysäköintialue,0\nPitkospuut,0.8\nLintutorni,1.6\nLaavu,2.4\nNäköalapaikka,3.2\nPohjoisranta,4.0\nPysäköintialue,4.8"
				}
			</pre>
		);
	if (id === 1 || id === 6)
		return (
			<pre>
				{(id === 6 ? "---\ntila: luonnos\nkartta: odottaa\n---\n\n" : "") +
					"# Kalliojärvi · 4,8 km\n\n" +
					legs.map(([a, b], n) => `## ${n + 1}. ${a}\n\n${b}`).join("\n\n")}
			</pre>
		);
	return (
		<div className={id === 4 ? "phone-proof" : ""}>
			<small>RETKIOPAS / {id === 2 ? "VERTAILU" : "PÄIVÄRETKI"}</small>
			<h2>{id === 2 ? "Kummasta päästä?" : "Kalliojärven kierros"}</h2>
			<p>
				{id === 2
					? "Pohjoisranta vai pysäköintialue?"
					: "4,8 km  ·  2 tuntia  ·  Rengasreitti"}
			</p>
			<svg
				viewBox="0 0 360 198"
				className="map"
				aria-label="Kalliojärvi ja kuusi etappia"
			>
				<rect width="360" height="198" fill="#d5e5ce" />
				{[0, 12, 24, 36, 48, 60, 72].map((n) => (
					<path
						key={n}
						d={`M-10 ${70 - n} Q96 ${158 - n} 221 ${107 - n} T380 ${53 - n}`}
						stroke="#b6cfae"
						fill="none"
					/>
				))}
				<path
					d="M83 106 Q60 73 128 73 T234 60 Q289 66 242 109 T134 133Z"
					fill="#7bb8c7"
				/>
				<path
					d="M53 138 Q26 50 99 47 T213 32 Q325 12 300 93 T217 157 Q110 199 53 138Z"
					fill="none"
					stroke="#995027"
					strokeWidth="3"
					strokeDasharray="5 3"
				/>
				{[
					[53, 138],
					[64, 55],
					[150, 48],
					[270, 30],
					[300, 93],
					[217, 157],
				].map(([x, y], i) => (
					<g key={x}>
						<circle
							cx={x}
							cy={y}
							r={leg === i ? 15 : 10}
							fill={leg === i ? "#963a1b" : "#244939"}
						/>
						<text
							x={x}
							y={y + 4}
							fill="white"
							textAnchor="middle"
							fontSize="12"
						>
							{i + 1}
						</text>
					</g>
				))}
			</svg>
			{id === 4 && (
				<p>
					<strong>Lähtö:</strong> Pysäköintialue
				</p>
			)}
			<div className="legs">
				{legs.map(([a], i) => (
					<button
						key={a}
						aria-label={a}
						aria-pressed={i === leg}
						onClick={() => choose(i)}
					>
						{i + 1}
					</button>
				))}
			</div>
			<h3>
				{leg + 1}. {legs[leg][0]}
			</h3>
			<p>{legs[leg][1]}</p>
			{id === 2 ? (
				<p>
					Pysäköintialueelta pääsee suoraan merkitylle polulle. Pohjoisrannalla
					ei ole pysäköintiä.
				</p>
			) : (
				legs.map(([a, b], i) => (
					<section key={a}>
						<strong>
							{(i * 0.8).toFixed(1).replace(".", ",")} km · {a}
						</strong>
						<p>{b}</p>
					</section>
				))
			)}
		</div>
	);
}
const started = Date.now() - 840000;
const runs = jobs.map((title, i) => ({
	title,
	run_id: String(i + 1).repeat(26),
	state: "working" as const,
	created_at: new Date(started).toISOString(),
	preserved: false,
	branch: i ? "kuvat" : "kartta",
	worktree: "",
	source_branch: "main",
	summary: "",
}));
// ProcessProvider's real inventory validation and output dialog, with local fixtures only.
let bound = false,
	finished = false;
window.fetch = async (input) => {
	const path = String(input),
		common = { schema_version: 1, owner_generation: "demo" };
	const base = {
		started_at: started,
		ended_at: null,
		exit_code: null,
		signal: null,
		end_reason: null,
		status: "running",
		wakes_agent: true,
	};
	if (path.includes("/output?"))
		return Response.json({
			...common,
			process_id: "links",
			process_token: "check",
			omitted_before: 0,
			retention_restarted: false,
			lines: [
				"Kalliojärvi · linkit",
				"01 / 12  OK  reittiohje",
				"08 / 12  OK  lintutorni",
				...(finished
					? ["12 / 12  OK  laavu", "12 linkkiä kunnossa"]
					: ["09 / 12  …   laavu"]),
			].map((text) => ({ stream: "stdout", text })),
		});
	if (path.endsWith("/processes"))
		return Response.json({
			...common,
			availability: "available",
			unavailable_reason: null,
			interrupted: [],
			processes: [
				...runs.map((r, i) => ({
					...base,
					name: r.title,
					id: `wait${i}`,
					process_token: `wait${i}`,
					command_preview: `taskfleet run wait ${r.run_id}`,
					run_ids: [r.run_id],
				})),
				{
					...base,
					id: "links",
					process_token: "check",
					name: bound
						? "Linkkitarkistus · tässä istunnossa"
						: "Linkkitarkistus · seuranta",
					command_preview: bound
						? "check-links kalliojarvi"
						: "job watch retki-42",
					run_ids: [],
					...(finished
						? { status: "exited", exit_code: 0, ended_at: Date.now() }
						: {}),
				},
			],
		});
	return Response.json({
		schema_version: 1,
		name: "Habitat",
		administrator: false,
		version: "0.0.0-proto",
	});
};
const subscribe = () => noop;
const time = (at: number) =>
	new Date(at).toLocaleTimeString("fi-FI", {
		hour: "2-digit",
		minute: "2-digit",
	});
type Phase = "offer" | "later" | "starting" | "blocked" | "failed" | "done";
type Scene = "success" | "fail" | "bound" | "wake";
function Story({ v, scene }: { v: number; scene: Scene }) {
	const [phase, setPhase] = useState<Phase>("offer"),
		[failed, fail] = useState(false),
		[peek, show] = useState(false);
	const [here, visit] = useState<0 | 1>(0),
		[filter, search] = useState(""),
		[collapsed, collapse] = useState(false),
		[details, toggle] = useState(false);
	const [draft, draftTo] = useState("Muista myös vesipiste laavulla."),
		[sent, send] = useState<string[][]>([[], []]);
	const [wake, schedule] = useState(new Date().setHours(14, 35, 0, 0)),
		[ended, end] = useState(false);
	const [events, record] = useState<
		{ type: "wake" | "links"; owner: number; at: number }[]
	>([]);
	const [asset, select] = useState<number | null>(() =>
			window.innerWidth >= 1080 ? 0 : null,
		),
		[expanded, expand] = useState(false),
		[width, resize] = useState(410),
		[total, measure] = useState(1100);
	const [carried, carry] = useState<number[]>([]),
		[more, list] = useState(false);
	const stream = useRef<HTMLElement>(null),
		opener = useRef<HTMLElement | null>(null);
	const done = phase === "done",
		archived = done && !here,
		pending = phase === "starting",
		tentative = pending && here === 1;
	const titleOf = (i: number) => (i ? next : old);
	const owned = (i: number) => i === Number(done);
	const status = (i: number) =>
		owned(i)
			? "Odottaa taustatyötä"
			: done
				? "Arkistoitu · Vain luku"
				: "Käynnistyy";
	bound = scene === "bound";
	finished = ended;
	function open(i: number, from = document.activeElement as HTMLElement) {
		if (asset === i) {
			close();
			return;
		}
		opener.current = from;
		select(i);
		expand(false);
		requestAnimationFrame(() =>
			document.querySelector<HTMLElement>(".ah-view-title")?.focus(),
		);
	}
	function close() {
		select(null);
		expand(false);
		requestAnimationFrame(() => {
			const el = opener.current;
			(el?.isConnected
				? el
				: document.querySelector<HTMLElement>("#start,#previous,#next")
			)?.focus();
		});
	}
	function start() {
		show(false);
		if (bound && !ended) {
			setPhase("blocked");
			return;
		}
		setPhase("starting");
		if (v === 1) visit(1);
	}
	function signal(type: "wake" | "links") {
		if (type === "wake") {
			if (!wake) return;
			schedule(0);
		} else {
			if (ended) return;
			end(true);
		}
		record((e) =>
			e.some((x) => x.type === type)
				? e
				: [...e, { type, owner: done || pending ? 1 : 0, at: wake }],
		);
		if (type === "links" && phase === "blocked") setPhase("starting");
	}
	useEffect(() => {
		if (!pending) return;
		const timer = setTimeout(
			() => {
				if (scene === "fail" && !failed) {
					fail(true);
					record((e) => e.map((x) => ({ ...x, owner: 0 })));
					visit(0);
					setPhase("failed");
					return;
				}
				visit(1);
				setPhase("done");
				if (v === 0) {
					select(null);
					expand(false);
				}
			},
			v === 2 ? 1550 : 1300,
		);
		return () => clearTimeout(timer);
	}, [pending]);
	useEffect(() => {
		if (!pending || scene !== "wake" || !wake) return;
		const t = setTimeout(() => signal("wake"), 460);
		return () => clearTimeout(t);
	}, [pending, wake]);
	useLayoutEffect(() => {
		if (!done)
			carry(
				v === 2
					? [0, 1, 2, 3]
					: v === 1
						? [
								...new Set([
									0,
									1,
									...(asset !== null && asset < 4 ? [asset] : []),
								]),
							]
						: [],
			);
	}, [asset, v, done]);
	const prev = useRef(phase);
	useLayoutEffect(() => {
		const el = stream.current;
		if (!el) return;
		const target = done
			? here
				? "previous"
				: "next"
			: pending
				? "progress"
				: phase === "failed"
					? "retry"
					: phase === "later"
						? "return"
						: phase === "blocked"
							? "stay"
							: "start";
		const active = document.activeElement;
		if (
			(prev.current !== phase ||
				(done && !active?.isConnected) ||
				(done && active === document.body)) &&
			!active?.closest(".ah-view-pane,.ah-composer,[role=dialog],.lab")
		)
			document.getElementById(target)?.focus({ preventScroll: true });
		prev.current = phase;
		const scroll = () => {
			el.scrollTop = el.scrollHeight;
		};
		scroll();
		const frame = requestAnimationFrame(scroll);
		return () => cancelAnimationFrame(frame);
	}, [phase, here, peek, sent, events, more]);
	const refs = here ? [4, ...carried] : [0, 1, 2, 3];
	const link = (i: number) => (
		<button
			key={i}
			className="ref"
			data-open-id={i}
			data-testid={i === 1 || i === 3 ? "file-offer" : "view-offer"}
			data-offer-id={i}
			data-view-id={i}
			onClick={(e) => open(i, e.currentTarget)}
		>
			{[0, 2, 4].includes(i) ? "</> " : ""}
			{files[i]}
		</button>
	);
	const assets = (
		<>
			<ConversationAssets
				key={here}
				entries={catalog.filter((e) => refs.includes(Number(e.key)))}
				controls={{
					openedId: String(asset),
					toggle: (item, el) => open(Number(assetId(item)), el),
					href: (item) => `#aineisto-${assetId(item)}`,
					actions: () => null,
					until: () => undefined,
				}}
			/>
			{!!wake && owned(here) && (
				<WakeChip
					wakes={[
						{
							id: "one",
							at: wake,
							note: "Tarkista kerran, mahtuuko kartta puhelimen näytölle.",
						},
					]}
					onMove={(_, date) => schedule(+date)}
					onCancel={() => schedule(0)}
				/>
			)}
		</>
	);
	const strip = owned(here) ? (
		<SpinoffContext.Provider
			value={{
				data: {
					schema_version: 1,
					parent_id: "guide",
					availability: "available",
					runs,
					transcripts: [],
				},
				open: (r) => open(7 + runs.findIndex((x) => x.run_id === r.run_id)),
			}}
		>
			<ProcessProvider
				key={String(ended)}
				id="pi:00000000-0000-0000-0000-000000000001"
				onLogin={noop}
				onStatusEvent={subscribe}
			>
				<BackgroundStrip agentIdle assets={assets} />
			</ProcessProvider>
		</SpinoffContext.Provider>
	) : (
		<div className="ah-bg-strip">
			<div className="ah-bg-wrap">
				<div className="ah-bg-badges">{assets}</div>
			</div>
		</div>
	);
	const stay = (
		<Action
			id="stay"
			run={() => {
				setPhase("later");
				show(false);
			}}
		>
			Jatka tässä
		</Action>
	);
	const progress = (
		<div id="progress" role="status" tabIndex={-1}>
			{v === 0
				? "Avaan jatkoa. Odotan vielä vastausta…"
				: v === 1
					? "Yhdistän edellisen keskustelun töihin…"
					: "Otan seurannan vastaan…"}
			{events.some((x) => x.owner === 1) && (
				<div>
					{events.some((x) => x.owner === 1 && x.type === "wake")
						? "Herätys"
						: "Tulos"}{" "}
					odottaa jatkossa.
				</div>
			)}
			{tentative && (
				<button className="ref" onClick={() => visit(0)}>
					Työt ovat vielä edellisessä
				</button>
			)}
		</div>
	);
	const offer = (
		<div className="inside">
			{phase === "failed" && (
				<strong role="alert">
					Uusi keskustelu ei käynnistynyt. Työt ja luonnos ovat tallessa täällä.
				</strong>
			)}
			{phase === "blocked" ? (
				<>
					<strong>Odotan linkkitarkistuksen loppuun.</strong>Se toimii vain
					tässä istunnossa. Vaihdan sitten automaattisesti.<div>{stay}</div>
				</>
			) : phase === "later" ? (
				<div>
					<Action id="return" run={() => setPhase("offer")}>
						Näytä jatkoehdotus
					</Action>
				</div>
			) : pending ? (
				progress
			) : (
				<>
					{peek && (
						<Surface level="sunken" pad="row">
							{opening}
						</Surface>
					)}
					<div className="actions">
						<Action primary id={failed ? "retry" : "start"} run={start}>
							{failed ? "Yritä uudelleen" : "Jatka uudessa keskustelussa"}
						</Action>
						<button
							className="ref"
							id="peek"
							aria-expanded={peek}
							onClick={() => show(!peek)}
						>
							{peek ? "Piilota viesti" : "Aloitusviesti"}
						</button>
						{stay}
					</div>
					<small>
						{v === 0
							? "Aineisto jää arkistoon."
							: v === 1
								? "Reittisivu, ohje ja avoin aineisto tulevat mukaan."
								: "Kaikki näkymät ja tiedostot pysyvät käytössä."}{" "}
						{draft && "Luonnos siirtyy lähettämättä."}
					</small>
				</>
			)}
		</div>
	);
	const items: { id: string; kind: string; content: ReactNode }[] = [];
	const line = (id: string, content: ReactNode) =>
		items.push({ id, kind: "notice", content });
	const agent = (id: string, content: ReactNode, at = "14.32") =>
		items.push({
			id,
			kind: "assistant",
			content: (
				<AssistantMessage
					streamState="complete"
					time={at}
					onCopy={() => copyMessage(id)}
				>
					<div id={id}>{content}</div>
				</AssistantMessage>
			),
		});
	if (!here) {
		items.push(
			message(
				"request",
				"Tee Kalliojärven reitille oma sivu. Laita kartta ja kuvat työn alle.",
				true,
				"14.06",
			),
		);
		line("input", <div className="source">Oma liite · {link(5)}</div>);
		agent(
			"started",
			<>
				Kartan ja kuvien tekijät aloittivat. Vertailin lähtöpaikkoja ja laskin
				etappien pituudet.
				<div className="actions">
					{link(2)}
					{link(3)}
				</div>
			</>,
			"14.18",
		);
		items.push(
			message(
				"decision",
				"Kartta ensin, sitten reittiohje ja lopuksi kuvat. Haluan nähdä sivun ennen julkaisua.",
				true,
				"14.26",
			),
		);
		agent(
			"ready",
			<>
				Reittiohje on paikallaan. Kartta ja kuvat ovat vielä työn alla.
				<div className="actions">
					{link(0)}
					{link(1)}
				</div>
				<p>
					Valmistelin aloitusviestin viimeistelyä varten. Seuraan töitä uudessa
					keskustelussa ja arkistoin tämän vasta, kun uusi on valmis.
				</p>
				{!done && offer}
			</>,
			"14.31",
		);
	} else if (tentative) {
		line("pending", progress);
	} else {
		items.push(message("initial", opening, true));
		agent(
			"reply",
			<>
				390 pikselin näytöllä lähtöpaikan nimi peittää polun alun. Siirsin nimen
				kartan alle. Odotan vielä lopullista karttaa ja kuvia.
				{!ended && " Seuraan samaa linkkitarkistusta."}
				<div className="actions">{link(4)}</div>
			</>,
		);
	}
	if (!tentative)
		for (const e of events.filter((x) => x.owner === here)) {
			if (e.type === "wake") {
				line(
					"wake",
					<div className="source" id="delivered">
						Open Habitat herätti agentin klo {time(e.at)} · Kartan leveys
					</div>,
				);
				agent(
					"checked",
					"Kartta mahtuu nyt myös 320 pikselin näyttöön. Sivua ei tarvitse vierittää sivusuunnassa.",
					time(e.at),
				);
			} else
				agent(
					"links",
					<span id="result">
						Linkkitarkistus valmistui. Kaikki 12 linkkiä toimivat.
					</span>,
				);
		}
	sent[here].forEach((value, i) =>
		items.push(
			message(`sent${i}`, value, true),
			message(`reply${i}`, "Huomioin tämän viimeistelyssä."),
		),
	);
	if (done)
		line(
			"origin",
			<div className="source">
				<div className="actions">
					{here ? (
						<>
							<button
								id="previous"
								className="ref"
								onClick={() => {
									visit(0);
									list(false);
								}}
							>
								← {old} · Arkisto
							</button>
							{v !== 2 && (
								<button
									id="more"
									className="ref"
									aria-expanded={more}
									onClick={() => list(!more)}
								>
									{more ? "Sulje aineisto" : "Aiempi aineisto"}
								</button>
							)}
						</>
					) : (
						<>
							Arkistoitu · Vain luku
							<button id="next" className="ref" onClick={() => visit(1)}>
								Jatka: {next} →
							</button>
						</>
					)}
				</div>
				{more && here === 1 && (
					<div className="actions">{[0, 1, 2, 3].map(link)}</div>
				)}
				{here === 1 && carried.length > 0 && (
					<div className="actions">
						{v === 2 ? "Edellisestä" : "Mukana"} {carried.map(link)}
					</div>
				)}
			</div>,
		);
	const main = (
		<div
			className="ah-state story"
			data-phase={phase}
			data-view={here ? "new" : "old"}
			data-variant={v}
		>
			<ConversationFrame>
				<AgentHeader
					title={titleOf(here)}
					workspaceLabel={workspace}
					workspaceHref="/workspaces/guide"
					activityLabel={status(here)}
					controlLabel=""
					detailsExpanded={details}
					onToggleDetails={() => toggle(!details)}
					detailsExtra={<div>Työtilan tiedosto · {link(6)}</div>}
				/>
				<ConversationStream streamRef={stream}>
					<ConversationTimeline
						state="ready"
						items={items}
						onJumpToLatest={() =>
							stream.current?.scrollTo(0, stream.current.scrollHeight)
						}
					/>
				</ConversationStream>
				<div className="ah-composer-stack">
					<div className="ah-composer-hold">
						{archived ? (
							strip
						) : (
							<Composer
								availability={
									pending
										? { state: "read_only", reason: "Keskustelu vaihtuu" }
										: undefined
								}
								suppressAvailabilityReason={pending}
								sources={sources}
								value={draft}
								onChange={draftTo}
								activity="idle"
								selectedWorkingMode="steer"
								onModeChange={noop}
								onSteer={noop}
								onFollowUp={noop}
								onInterrupt={noop}
								onSendNow={(value = draft) => {
									if (pending || !value.trim()) return;
									send((s) =>
										s.map((list, i) => (here === i ? [...list, value] : list)),
									);
									draftTo("");
									if (!done) setPhase("later");
								}}
								beforeField={tentative ? null : strip}
							/>
						)}
					</div>
				</div>
			</ConversationFrame>
		</div>
	);
	const split = (
		<ViewSplit
			open={asset !== null}
			expanded={expanded}
			width={Math.min(width, Math.max(300, total - 390))}
			min={290}
			max={Math.max(300, total - 390)}
			onMeasure={measure}
			onResize={resize}
			onReset={() => resize(410)}
			onShowConversation={() => expand(false)}
			panel={
				asset !== null && (
					<section
						className="ah-view-pane"
						data-testid="view-panel"
						onKeyDown={(e) => {
							if (e.key === "Escape") close();
						}}
					>
						<ViewHeader
							title={files[asset]}
							kind={
								[0, 2, 4].includes(asset)
									? "view"
									: asset === 3
										? "csv"
										: "text"
							}
							facts={
								asset === 5
									? "Oma liite"
									: asset === 6
										? "Työtila · retkiopas"
										: asset > 6
											? "Taskfleet"
											: `${asset === 4 ? next : old} · Vain sinulle`
							}
							expanded={expanded}
							onToggleExpanded={() => expand(!expanded)}
							onClose={close}
						/>
						<article key={asset} className="paper" tabIndex={0}>
							<Content id={asset} />
						</article>
					</section>
				)
			}
		>
			{main}
		</ViewSplit>
	);
	const rail = (
		<WorkspaceRail
			adaptive={{
				places: [
					{
						id: "home",
						testId: "home-link",
						label: "Etusivu",
						href: "/workspaces",
					},
				],
				search: {
					label: "Hae",
					keyHint: "/",
					onOpen: () =>
						document.querySelector<HTMLInputElement>(".ah-rail input")?.focus(),
				},
				filter: true,
			}}
			collapsed={collapsed}
			serverLabel="Habitat"
			connectionLabel="Yhdistetty"
			connectionTone="success"
			filterValue={filter}
			resultSummary="1 työtila"
			listState="ready"
			onToggle={() => collapse(!collapsed)}
			onFilter={search}
			onRefresh={() => search("")}
			now={
				<>
					{([1, 0] as const).map((i) => {
						if (
							(i && !done && !(pending && v === 1)) ||
							!`${workspace} ${titleOf(i)}`
								.toLowerCase()
								.includes(filter.toLowerCase())
						)
							return null;
						const read = !i && done;
						return (
							<section className="ah-now" key={i}>
								<h2 className="ah-rail-section-head">
									{read
										? "Arkisto"
										: i
											? "Jatko"
											: done
												? "Edellinen"
												: "Käynnissä"}
								</h2>
								<ul className="rail-list">
									<li
										onClickCapture={(e) => {
											e.preventDefault();
											visit(i);
											document.querySelector(".ah-mobile-close")?.click();
										}}
									>
										<AgentNavItem
											agentId={String(i)}
											workspaceId="guide"
											workspaceName={workspace}
											href={`/?conversation=${i}`}
											title={titleOf(i)}
											activity={
												read
													? "closed"
													: owned(i)
														? "waiting_background"
														: "waiting"
											}
											activityLabel={status(i)}
											controlLabel=""
											detail={`${workspace} · ${status(i)}`}
											selected={here === i}
											now={Date.now()}
											changedAt={Date.now() - 60000}
											spinoffWorking={owned(i)}
											spinoffWaited={owned(i)}
										/>
									</li>
								</ul>
							</section>
						);
					})}
				</>
			}
		>
			<WorkspaceNavRow name={workspace} href="/" />
		</WorkspaceRail>
	);
	return (
		<StatusBellProvider items={[]}>
			{createPortal(
				<>
					<button id="clock" disabled={!wake} onClick={() => signal("wake")}>
						{wake ? `Klo ${time(wake)}` : "Ei herätystä"}
					</button>
					<button id="finish" disabled={ended} onClick={() => signal("links")}>
						{ended ? "Valmis" : "Ajo päättyy"}
					</button>
				</>,
				document.getElementById("events")!,
			)}
			<AppShell
				mobileTitle={titleOf(here)}
				navigationBadge={0}
				rail={rail}
				main={split}
			/>
		</StatusBellProvider>
	);
}

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
let scenario: Scene = "success";
function App({ v }: { v: number }) {
	const [scene, setScene] = useState(scenario);
	const [reset, restart] = useState(0);
	const [controls, setControls] = useState<HTMLElement | null>(null);
	const [theme, setTheme] = useState(document.documentElement.dataset.theme);
	return (
		<>
			<div className="lab">
				<label>
					<select
						aria-label="Kokeiltava tilanne"
						id="scene"
						value={scene}
						onChange={(e) => {
							scenario = e.target.value as Scene;
							setScene(scenario);
						}}
					>
						<option value="success">Onnistuu</option>
						<option value="fail">Ei käynnisty</option>
						<option value="bound">Sidottu prosessi</option>
						<option value="wake">Herätys vaihdossa</option>
					</select>
				</label>
				<span ref={setControls} id="events" />
				<button id="reset" onClick={() => restart(reset + 1)}>
					Nollaa
				</button>
				<button
					onClick={() =>
						setTheme(
							(document.documentElement.dataset.theme =
								theme === "dark" ? "light" : "dark"),
						)
					}
				>
					{theme === "dark" ? "Päivä" : "Yö"}
				</button>
			</div>
			<MemoryRouter key={`${scene}:${reset}`}>
				{controls && <Story v={v} scene={scene} />}
			</MemoryRouter>
		</>
	);
}
const root = createRoot(document.getElementById("root")!);
const stage = {
	set innerHTML(view: ReactNode) {
		flushSync(() => root.render(view === "" ? null : view));
	},
};
const labels = ["Alusta", "Mukana", "Jatkumo"];
const variants = labels.map((_, v) => () => <App key={v} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
	'<span class="proto-picker-highlight" aria-hidden="true"></span>' +
	labels
		.map((label) => `<button class="proto-picker-item">${label}</button>`)
		.join("") +
	'<span class="proto-picker-divider" aria-hidden="true"></span><button class="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)">↻</button>';
document.body.append(picker);
// An opaque sandbox can refuse URL replacement; switching must still work.
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
	replaceState(...args: Parameters<History["replaceState"]>) {
		try {
			history.replaceState(...args);
		} catch {}
	},
});
