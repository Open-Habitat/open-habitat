import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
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
import "../../../../web/src/app/composerStack.css";
import {
	AppShell,
	WorkspaceRail,
	AgentNavItem,
	AgentHeader,
} from "../../../../web/src/components/Navigation";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import {
	ConversationTimeline,
	Composer,
	AssistantMessage,
	UserMessage,
	OutboxMessage,
	ToolRow,
} from "../../../../web/src/components/Conversation";
import {
	SectionCard,
	SectionRow,
} from "../../../../web/src/components/ServerSection";
import {
	WarningBannerView,
	type WarningTone,
} from "../../../../web/src/components/WarningBanner";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton as Button } from "../../../../web/src/components/ControlElements";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "./round.css";

export const title = "Palveluhäiriö · Missä ja kuinka laajasti?";
export const check = {
	ready: "#sim",
	clicks: [
		[
			"[data-notice=write] .rn-more",
			"[data-act=check]",
			"#sim",
			"#retry-ok",
			"#cut",
			"#restore",
			"#reset",
			"#sim",
		],
		[
			"#sim",
			"#expire",
			"#sim",
			"[data-act=signin]",
			"[data-act=check]",
			"#sim",
			"#outcome-not",
			"#drive-up",
			"#reset",
		],
		[
			"#sim",
			"#retry-out",
			"#cut",
			"#sim",
			"[data-act=check]",
			"#sim",
			"#restore",
			"#sim",
			"[data-act=resend]",
			"#sim",
			"#reset",
		],
	],
};

const names = ["Rivi", "Kortti", "Kiire"];
const leads = [
	"Jokainen häiriö on yksi rivi siinä kohdassa, jossa toiminto pysähtyi. Lisätiedot avautuvat rivistä.",
	"Jokainen häiriö on kokonainen huomautus kohdan alla: mikä pysähtyi, mitä Habitat tekee ja mitä sinä voit tehdä.",
	"Itsestään korjautuva pysyy rivinä kohdassaan. Sinulta toimia vaativa nousee kortiksi kirjoituskentän yläpuolelle.",
];

type Model =
	| "retrying"
	| "stopped"
	| "signin"
	| "signing"
	| "streaming"
	| "done";
type Write = "unknown" | "checking" | "sent" | "notsent";
type Conn = "online" | "dropping" | "down" | "recovering";
type ServerEvent =
	| "throttle"
	| "retry-ok"
	| "retry-out"
	| "expire"
	| "drive-down"
	| "drive-up";
type Out = { id: number; text: string; kind: "check" | "chat" };
type Extra = Out & { phase: "running" | "done"; found?: boolean };
type State = {
	model: Model;
	attempt: number;
	write: Write;
	drive: "down" | "ok";
	outcome: "sent" | "notsent";
	outbox: Out[];
	extras: Extra[];
	queued: ServerEvent[];
	clock: number;
	driveAt: number;
};
const initial: State = {
	model: "retrying",
	attempt: 2,
	write: "unknown",
	drive: "down",
	outcome: "sent",
	outbox: [],
	extras: [],
	queued: [],
	clock: 42,
	driveAt: 31,
};
const at = (m: number) => `10.${String(m).padStart(2, "0")}`;
const checkText = "Tarkista Lähetetyistä, lähtikö viesti tiimille.";

type Notice = {
	id: string;
	place: "turn1" | "turn2" | "drive";
	tone: WarningTone;
	title: string;
	body: string;
	short: string;
	urgent: boolean;
	action?: { act: string; label: string; pending?: boolean; off?: string };
};

function noticesFor(s: State, live: boolean): Notice[] {
	const list: Notice[] = [];
	const w = s.write;
	if (w === "unknown")
		list.push({
			id: "write",
			place: "turn1",
			tone: "warning",
			title: "Microsoft ei vahvistanut viestin lähetystä",
			body: "Viesti on voinut lähteä. Habitat ei lähettänyt sitä uudelleen. Tarkista Lähetetyt ennen kuin pyydät lähettämään uudestaan.",
			short: "Microsoft ei vahvistanut lähetystä · Habitat ei toistanut sitä",
			urgent: true,
			action: { act: "check", label: "Pyydä tarkistamaan" },
		});
	else if (w === "checking")
		list.push({
			id: "write",
			place: "turn1",
			tone: "progress",
			title: "Lähetystä tarkistetaan",
			body: "Agentti lukee Outlookin Lähetetyt-kansion. Mitään ei lähetetä.",
			short: "Tarkistetaan Lähetetyistä · mitään ei lähetetä",
			urgent: true,
		});
	else if (w === "sent")
		list.push({
			id: "write",
			place: "turn1",
			tone: "success",
			title: "Tarkistettu: viesti lähti klo 10.39",
			body: "Viesti on Outlookin Lähetetyissä. Mitään ei tarvitse toistaa.",
			short: "Tarkistettu: viesti lähti klo 10.39",
			urgent: false,
		});
	else
		list.push({
			id: "write",
			place: "turn1",
			tone: "neutral",
			title: "Tarkistettu: viesti ei lähtenyt",
			body: "Lähetetyissä ei ole viestiä tiimille. Jos haluat sen lähtevän, pyydä lähettämään uudestaan.",
			short: "Tarkistettu: viesti ei lähtenyt",
			urgent: false,
		});
	const m = s.model;
	if (m === "retrying")
		list.push({
			id: "model",
			place: "turn2",
			tone: "progress",
			title: "OpenAI rajoittaa pyyntöjä. Vastaus on kesken.",
			body: `Yritetään uudelleen itsestään (yritys ${s.attempt}/3). Sinun ei tarvitse tehdä mitään.`,
			short: `OpenAI rajoittaa pyyntöjä · yritetään itsestään (${s.attempt}/3)`,
			urgent: false,
		});
	else if (m === "stopped")
		list.push({
			id: "model",
			place: "turn2",
			tone: "neutral",
			title: "OpenAI rajoittaa pyyntöjä. Vastaus jäi kesken.",
			body: "Kolme uusintaa ei riittänyt. Odota hetki ja lähetä uudelleen, tai vaihda mallia kentän valitsimesta.",
			short: "OpenAI rajoitti pyyntöjä · vastaus jäi kesken",
			urgent: true,
			action: {
				act: "resend",
				label: "Lähetä uudelleen",
				off: live ? undefined : "Odottaa yhteyttä Habitatiin",
			},
		});
	else if (m === "signin" || m === "signing")
		list.push({
			id: "model",
			place: "turn2",
			tone: "danger",
			title: "ChatGPT-kirjautuminen on vanhentunut",
			body:
				m === "signing"
					? "Kirjautumisikkuna on auki. Viesti lähtee, kun OpenAI hyväksyy kirjautumisen."
					: "Vastaus ei alkanut. Odottaminen ei auta: kirjaudu uudelleen, niin viesti lähtee itsestään.",
			short: "ChatGPT-kirjautuminen vanhentunut · viesti odottaa",
			urgent: true,
			action: {
				act: "signin",
				label: "Kirjaudu uudelleen",
				pending: m === "signing",
				off: live ? undefined : "Odottaa yhteyttä Habitatiin",
			},
		});
	if (s.drive === "down")
		list.push({
			id: "drive",
			place: "drive",
			tone: "progress",
			title: "Google Drive ei vastannut synkronoinnissa",
			body: `Habitat yrittää synkronointia uudelleen itsestään. Kansion tiedostot ovat klo ${at(s.driveAt)} tilassa.`,
			short: `Drive ei vastaa · yritetään itsestään · tiedostot klo ${at(s.driveAt)}`,
			urgent: false,
		});
	return list;
}

/** Last known, not resolved: a gap freezes what the person sees. */
function stale(n: Notice, live: boolean, clock: number): Notice {
	if (live) return n;
	return {
		...n,
		tone: n.tone === "progress" ? "neutral" : n.tone,
		body: `${n.body} Tieto klo ${at(clock)}; se päivittyy, kun yhteys palaa.`,
		short: `${n.short} · tieto klo ${at(clock)}`,
	};
}

const marks: Record<WarningTone, string> = {
	progress: "",
	neutral: "info",
	warning: "warning",
	danger: "warning",
	success: "check",
};

function Act({
	n,
	run,
	quiet = false,
}: {
	n: Notice;
	run: (act: string) => void;
	quiet?: boolean;
}) {
	const a = n.action;
	if (!a) return null;
	return (
		<Button
			size="row"
			variant={quiet ? "quiet" : "secondary"}
			data-act={a.act}
			pending={a.pending}
			isDisabled={a.pending || !!a.off}
			onPress={() => run(a.act)}
		>
			{a.off ?? a.label}
		</Button>
	);
}

function Row({
	n,
	run,
	withAction = true,
	pointer,
}: {
	n: Notice;
	run: (act: string) => void;
	withAction?: boolean;
	pointer?: string;
}) {
	const [open, setOpen] = useState(false);
	return (
		<div className={`rn rn-${n.tone}`} data-notice={n.id}>
			<div className="rn-line">
				<span className="rn-mark" aria-hidden="true">
					{n.tone === "progress" ? (
						<span className="ah-warning-spin" />
					) : (
						<Icon name={marks[n.tone] as never} />
					)}
				</span>
				<span className="rn-text">
					{n.short}
					{pointer && <span className="rn-pointer"> · {pointer}</span>}
				</span>
				<button
					className="rn-more"
					aria-expanded={open}
					aria-label={open ? "Piilota lisätiedot" : "Näytä lisätiedot"}
					onClick={() => setOpen(!open)}
				>
					<Icon name="down" className={open ? "rn-open" : undefined} />
				</button>
				{withAction && <Act n={n} run={run} quiet />}
			</div>
			{open && (
				<p className="rn-body">
					<b>{n.title}.</b> {n.body}
				</p>
			)}
		</div>
	);
}

function Card({ n, run }: { n: Notice; run: (act: string) => void }) {
	return (
		<div data-notice={n.id} className="nc">
			<WarningBannerView
				tone={n.tone}
				title={n.title}
				actions={n.action ? <Act n={n} run={run} /> : undefined}
			>
				<p>{n.body}</p>
			</WarningBannerView>
		</div>
	);
}

function App({ v }: { v: number }) {
	const [s, set] = useState<State>(initial);
	const [conn, setConn] = useState<Conn>("online");
	const [simOpen, setSim] = useState(false);
	const [pane, setPane] = useState<"chat" | "int">("chat");
	const [draft, setDraft] = useState("");
	const [said, say] = useState("");
	const [theme, paint] = useState(document.documentElement.dataset.theme);
	const stream = useRef<HTMLDivElement>(null);
	const bar = useRef<HTMLDivElement>(null);
	const seq = useRef(1);
	const live = conn === "online" || conn === "recovering";
	const banner = conn === "down" || conn === "recovering";
	const update = (f: (s: State) => State) => set((x) => f(x));

	useLayoutEffect(() => {
		const el = bar.current!;
		const fit = () =>
			document.documentElement.style.setProperty(
				"--bar",
				`${el.offsetHeight}px`,
			);
		fit();
		const ro = new ResizeObserver(fit);
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	// The existing live-gap timing: a notice after 2.5 s, held 2 s into recovery.
	useEffect(() => {
		if (conn === "dropping") {
			const t = setTimeout(() => setConn("down"), 2500);
			return () => clearTimeout(t);
		}
		if (conn === "recovering") {
			const t = setTimeout(() => setConn("online"), 2000);
			return () => clearTimeout(t);
		}
	}, [conn]);

	function apply(x: State, e: ServerEvent): State {
		const clock = x.clock + 1;
		switch (e) {
			case "throttle":
				return { ...x, clock, model: "retrying", attempt: 1 };
			case "retry-ok":
				return x.model === "retrying" ? { ...x, clock, model: "streaming" } : x;
			case "retry-out":
				return x.model === "retrying" ? { ...x, clock, model: "stopped" } : x;
			case "expire":
				return { ...x, clock, model: "signin" };
			case "drive-down":
				return { ...x, clock, drive: "down", driveAt: x.clock };
			case "drive-up":
				return { ...x, clock, drive: "ok", driveAt: clock };
		}
	}
	const spoken: Record<ServerEvent, string> = {
		throttle: "OpenAI rajoittaa pyyntöjä. Yritetään uudelleen itsestään.",
		"retry-ok": "Vastaus jatkuu.",
		"retry-out": "OpenAI rajoittaa pyyntöjä. Vastaus jäi kesken.",
		expire: "ChatGPT-kirjautuminen on vanhentunut.",
		"drive-down": "Google Drive ei vastannut synkronoinnissa.",
		"drive-up": "Google Drive synkronoitu.",
	};
	function server(e: ServerEvent) {
		if (!live) {
			update((x) => ({ ...x, queued: [...x.queued, e] }));
			say("Tapahtuma näkyy, kun yhteys Habitatiin palaa.");
			return;
		}
		update((x) => apply(x, e));
		say(spoken[e]);
	}
	function send(text: string, kind: Out["kind"]) {
		const id = seq.current++;
		update((x) => ({ ...x, outbox: [...x.outbox, { id, text, kind }] }));
		requestAnimationFrame(() =>
			stream.current?.scrollTo(0, stream.current.scrollHeight),
		);
	}
	function run(act: string) {
		if (act === "check") send(checkText, "check");
		if (act === "resend") {
			update((x) => ({ ...x, model: "retrying", attempt: 1 }));
			say("Lähetetty uudelleen.");
		}
		if (act === "signin") update((x) => ({ ...x, model: "signing" }));
	}
	// Reconnect: events that happened during the gap arrive now, in order.
	useEffect(() => {
		if (live && s.queued.length) {
			update((x) => x.queued.reduce(apply, { ...x, queued: [] }));
			say("Yhteys palasi. Tilanteet päivittyivät.");
		}
	}, [live, s.queued.length]);
	// Simulated host and agent progress.
	useEffect(() => {
		if (!live) return;
		let t: ReturnType<typeof setTimeout> | undefined;
		if (s.model === "signing")
			t = setTimeout(() => update((x) => ({ ...x, model: "streaming" })), 1400);
		else if (s.model === "streaming")
			t = setTimeout(() => {
				update((x) => ({ ...x, model: "done" }));
				say("Vastaus valmis.");
			}, 1200);
		else if (s.model === "retrying" && s.attempt === 1 && s.write !== "checking")
			t = setTimeout(
				() =>
					update((x) =>
						x.model === "retrying" && x.attempt === 1
							? { ...x, model: "streaming" }
							: x,
					),
				2200,
			);
		else if (s.model === "done" && s.outbox.length) {
			const [next, ...rest] = s.outbox;
			update((x) => ({
				...x,
				outbox: rest,
				extras: [...x.extras, { ...next, phase: "running" }],
				write: next.kind === "check" ? "checking" : x.write,
			}));
		} else {
			const running = s.extras.find((e) => e.phase === "running");
			if (running)
				t = setTimeout(() => {
					update((x) => ({
						...x,
						extras: x.extras.map((e) =>
							e.id === running.id
								? { ...e, phase: "done", found: x.outcome === "sent" }
								: e,
						),
						write:
							running.kind === "check"
								? x.outcome === "sent"
									? "sent"
									: "notsent"
								: x.write,
					}));
					if (running.kind === "check")
						say(
							s.outcome === "sent"
								? "Tarkistettu: viesti lähti."
								: "Tarkistettu: viesti ei lähtenyt.",
						);
				}, 1300);
		}
		return () => clearTimeout(t);
	}, [live, s]);
	useEffect(() => {
		const pane = stream.current;
		if (pane) pane.scrollTop = pane.scrollHeight;
	}, [s.model, s.write, s.extras.length, v]);
	useEffect(() => {
		const close = (e: KeyboardEvent) => {
			if (e.key === "Escape" && simOpen) {
				setSim(false);
				document.getElementById("sim")?.focus();
			}
		};
		addEventListener("keydown", close);
		return () => removeEventListener("keydown", close);
	}, [simOpen]);

	const notices = noticesFor(s, live).map((n) => stale(n, live, s.clock));
	const urgentAbove = v === 2 ? notices.filter((n) => n.urgent) : [];
	function at_(place: Notice["place"]) {
		return notices
			.filter((n) => n.place === place)
			.map((n) =>
				v === 0 ? (
					<Row key={n.id} n={n} run={run} />
				) : v === 1 ? (
					<Card key={n.id} n={n} run={run} />
				) : n.urgent ? (
					<Row
						key={n.id}
						n={n}
						run={run}
						withAction={false}
						pointer={n.action ? "toiminto kentän yllä" : undefined}
					/>
				) : (
					<Row key={n.id} n={n} run={run} />
				),
			);
	}

	const user = (id: string, text: string, time: string) => ({
		id,
		kind: "user",
		content: (
			<UserMessage time={time} sourceText={text} onCopy={() => {}}>
				{text}
			</UserMessage>
		),
	});
	const writeStatus = (
		{
			unknown: "Ei vahvistettu",
			checking: "Ei vahvistettu",
			sent: "Lähti",
			notsent: "Ei lähtenyt",
		} as Record<Write, string>
	)[s.write];
	const items = [
		user(
			"u1",
			"Lähetä tiimille sähköposti: asiakaspäivä alkaa torstaina jo klo 9.",
			"10.38",
		),
		{
			id: "t1",
			kind: "tool",
			content: (
				<div className="turn-tool">
					<ToolRow
						name="Outlook · Lähetä viesti"
						targetText="Tiimi: Asiakaspäivä alkaa klo 9"
						statusLabel={writeStatus}
						state={s.write === "sent" ? "succeeded" : "unknown"}
						expanded={false}
						onToggle={() => {}}
					/>
					{at_("turn1")}
				</div>
			),
		},
		{
			id: "a1",
			kind: "assistant",
			content: (
				<AssistantMessage time="10.39" streamState="complete" onCopy={() => {}}>
					Microsoft katkaisi yhteyden ennen kuin vahvisti lähetyksen, joten en
					tiedä, lähtikö viesti. En lähettänyt sitä uudelleen, ettei tiimi saa
					kahta viestiä.
				</AssistantMessage>
			),
		},
		user("u2", "Tee asiakaspäivän ohjelmasta lyhyt muistilista.", "10.41"),
		...(s.model === "streaming" || s.model === "done"
			? [
					{
						id: "a2",
						kind: "assistant",
						content: (
							<AssistantMessage
								time="10.43"
								streamState={s.model === "done" ? "complete" : "streaming"}
								onCopy={() => {}}
							>
								<ul className="memo">
									<li>9.00 aamukahvi ja tervetuloa</li>
									{s.model === "done" && (
										<>
											<li>9.30 tuote-esittely</li>
											<li>11.30 lounas</li>
											<li>13.00 asiakkaiden kysymykset</li>
										</>
									)}
								</ul>
							</AssistantMessage>
						),
					},
				]
			: [
					{
						id: "n2",
						kind: "notice",
						content: <div className="turn-notice">{at_("turn2")}</div>,
					},
				]),
		...s.extras.flatMap((e) => [
			user(`x${e.id}`, e.text, "10.44"),
			{
				id: `y${e.id}`,
				kind: "assistant",
				content:
					e.kind === "check" ? (
						<AssistantMessage
							time="10.45"
							streamState={e.phase === "done" ? "complete" : "streaming"}
							onCopy={() => {}}
						>
							<ToolRow
								name="Outlook · Lue Lähetetyt"
								targetText="Tiimi: Asiakaspäivä alkaa klo 9"
								statusLabel={e.phase === "done" ? "Luettu" : "Luetaan"}
								state={e.phase === "done" ? "succeeded" : "running"}
								expanded={false}
								onToggle={() => {}}
							/>
							{e.phase === "done" &&
								(e.found
									? " Viesti on Lähetetyissä klo 10.39, eli se lähti kerran. Uutta lähetystä ei tarvita."
									: " Lähetetyissä ei ole viestiä tiimille, joten se ei lähtenyt. Lähetänkö sen nyt?")}
						</AssistantMessage>
					) : (
						<AssistantMessage
							time="10.45"
							streamState={e.phase === "done" ? "complete" : "streaming"}
							onCopy={() => {}}
						>
							{e.phase === "done" ? "Selvä, lisäsin sen muistilistaan." : "…"}
						</AssistantMessage>
					),
			},
		]),
		...s.outbox.map((o) => ({
			id: `o${o.id}`,
			kind: "outbox",
			content: (
				<OutboxMessage
					text={o.text}
					onEdit={() => {
						setDraft(o.text);
						update((x) => ({
							...x,
							outbox: x.outbox.filter((y) => y.id !== o.id),
						}));
					}}
					onCancel={() =>
						update((x) => ({
							...x,
							outbox: x.outbox.filter((y) => y.id !== o.id),
						}))
					}
				/>
			),
		})),
	];

	const working = s.model !== "done" && s.model !== "stopped";
	const activityLabel =
		s.model === "signin" || s.model === "signing"
			? "Odottaa kirjautumista"
			: s.model === "stopped"
				? "Pysähtyi"
				: working
					? "Työskentelee"
					: "Odottaa";
	const rail = (
		<WorkspaceRail
			adaptive={{
				places: [
					{ id: "home", testId: "home-link", label: "Etusivu", href: "/" },
				],
				search: { label: "Hae", keyHint: "/", onOpen: () => {} },
				filter: false,
			}}
			collapsed={false}
			serverLabel="Habitat"
			connectionLabel={live ? "Yhdistetty" : "Yhteys poikki"}
			connectionTone={live ? "success" : "warning"}
			filterValue=""
			resultSummary="3 keskustelua"
			listState="ready"
			onToggle={() => {}}
			onFilter={() => {}}
			onRefresh={() => {}}
		>
			<AgentNavItem
				agentId="day"
				workspaceId="office"
				workspaceName="toimisto"
				href="/"
				title="Asiakaspäivän järjestelyt"
				activity={working ? "working" : "waiting"}
				activityLabel={activityLabel}
				controlLabel=""
				detail="toimisto"
				selected
				now={Date.now()}
				changedAt={Date.now() - 60000}
			/>
			<AgentNavItem
				agentId="report"
				workspaceId="office"
				workspaceName="toimisto"
				href="/"
				title="Kuukausiraportti"
				activity="waiting"
				activityLabel="Odottaa"
				controlLabel=""
				detail="toimisto"
				now={Date.now()}
				changedAt={Date.now() - 3600000}
			/>
			<AgentNavItem
				agentId="web"
				workspaceId="site"
				workspaceName="verkkosivu"
				href="/"
				title="Etusivun tekstit"
				activity="waiting"
				activityLabel="Odottaa"
				controlLabel=""
				detail="verkkosivu"
				now={Date.now()}
				changedAt={Date.now() - 7200000}
			/>
		</WorkspaceRail>
	);

	const conversation = (
		<ConversationFrame>
			<AgentHeader
				title="Asiakaspäivän järjestelyt"
				workspaceLabel="toimisto"
				workspaceHref="/"
				activityLabel={activityLabel}
				controlLabel=""
				detailsExpanded={false}
				onToggleDetails={() => {}}
				detailsFacts={[{ label: "Työtila", value: "toimisto" }]}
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
					<Composer
						sources={{
							workspaceName: "toimisto",
							commands: async () => ({
								commands: [],
								answered_by: "running" as const,
							}),
							files: async () => ({ files: [], matched: 0, truncated: false }),
						}}
						value={draft}
						onChange={setDraft}
						beforeField={
							urgentAbove.length ? (
								<div className="above">
									{urgentAbove.map((n) => (
										<Card key={n.id} n={n} run={run} />
									))}
								</div>
							) : undefined
						}
						activity={working ? "working" : "idle"}
						selectedWorkingMode="steer"
						onModeChange={() => {}}
						onInterrupt={() => {}}
						onSteer={(t = draft) => {
							if (t.trim()) send(t, "chat");
							setDraft("");
						}}
						onFollowUp={(t = draft) => {
							if (t.trim()) send(t, "chat");
							setDraft("");
						}}
						onSendNow={(t = draft) => {
							if (t.trim()) send(t, "chat");
							setDraft("");
						}}
					/>
				</div>
			</div>
		</ConversationFrame>
	);

	const driveNotice = at_("drive");
	const integrations = (
		<aside className="int" aria-labelledby="int-h">
			<small>Asetukset / Integraatiot</small>
			<h2 id="int-h">Yhteydet</h2>
			<SectionCard>
				<SectionRow
					label={
						<span className="svc">
							<Icon name="folder" /> Google Drive
						</span>
					}
					description="aino@example.invalid · kansio Asiakaspäivä"
				>
					{s.drive === "ok" && (
						<span className="ok-text">Synkronoitu klo {at(s.driveAt)}</span>
					)}
				</SectionRow>
				{driveNotice.length > 0 && <div className="int-notice">{driveNotice}</div>}
				<SectionRow
					label={
						<span className="svc">
							<Icon name="mail" /> Microsoft 365
						</span>
					}
					description="Outlook, kalenteri ja OneDrive"
				>
					<span className="ok-text">Synkronoitu klo 10.40</span>
				</SectionRow>
				<SectionRow
					label={
						<span className="svc">
							<Icon name="github" /> GitHub
						</span>
					}
					description="aino-esimerkki"
				>
					<span className="ok-text">Yhdistetty</span>
				</SectionRow>
			</SectionCard>
			<p className="int-foot">
				Yhden viestin vahvistamatta jäänyt lähetys ei kerro koko Microsoft 365
				-yhteyden tilasta, joten sen rivi pysyy ennallaan.
			</p>
		</aside>
	);

	const main = (
		<div className={`work pane-${pane}`}>
			{banner && (
				<WarningBannerView
					data-testid="connection-interrupted"
					tone="neutral"
					placement="page"
					title="Yhteys palvelimeen on poikki"
					short="Näet viimeksi vahvistetut tiedot."
					actions={
						<Button size="row" variant="secondary" onPress={reconnect}>
							Yhdistä
						</Button>
					}
				>
					{`Yhdistetään uudelleen itsestään. Näet klo ${at(s.clock)} vahvistetut tiedot. Luonnos ja lukukohta säilyvät, ja lähettäminen odottaa yhteyttä.`}
				</WarningBannerView>
			)}
			<div className="work-grid">
				{conversation}
				{integrations}
			</div>
		</div>
	);
	function reconnect() {
		setConn(conn === "dropping" ? "online" : "recovering");
	}
	function ev(id: string, label: string, onPress: () => void, off = false) {
		return (
			<button id={id} disabled={off} onClick={onPress}>
				{label}
			</button>
		);
	}
	const queued = s.queued.length;
	return (
		<>
			<div className="lab" ref={bar}>
				<p className="lead">
					<b>{names[v]}.</b> {leads[v]}
				</p>
				<div className="lab-controls">
					<button
						id="sim"
						aria-expanded={simOpen}
						aria-controls="sim-panel"
						onClick={() => setSim(!simOpen)}
					>
						Simuloi {simOpen ? "▴" : "▾"}
					</button>
					<span className="lab-state">
						{conn === "dropping"
							? "Yhteys katkesi · ilmoitus 2,5 s kuluttua"
							: queued
								? `${queued} tapahtuma${queued > 1 ? "a" : ""} odottaa yhteyttä`
								: ""}
					</span>
					<span className="pane-switch" role="group" aria-label="Näkymä">
						{(["chat", "int"] as const).map((p) => (
							<button
								key={p}
								id={`pane-${p}`}
								aria-pressed={pane === p}
								onClick={() => setPane(p)}
							>
								{p === "chat" ? "Keskustelu" : "Yhteydet"}
							</button>
						))}
					</span>
					<select
						aria-label="Teema"
						value={theme}
						onChange={(e) =>
							paint((document.documentElement.dataset.theme = e.target.value))
						}
					>
						<option value="light">Päivä</option>
						<option value="dark">Yö</option>
						<option value="contrast">Kontrasti</option>
					</select>
				</div>
				{simOpen && (
					<div id="sim-panel" className="sim" role="group" aria-label="Simuloi tapahtumia">
						<fieldset>
							<legend>Yhteys Habitatiin</legend>
							{ev("cut", "Katkaise", () => setConn("dropping"), !live || conn === "recovering")}
							{ev("restore", "Palauta", reconnect, live)}
						</fieldset>
						<fieldset>
							<legend>Malli · OpenAI</legend>
							{ev("throttle", "Rajoittaa pyyntöjä", () => server("throttle"), s.model === "retrying")}
							{ev("retry-ok", "Uusinta onnistuu", () => server("retry-ok"), live && s.model !== "retrying")}
							{ev("retry-out", "Uusinnat loppuvat", () => server("retry-out"), live && s.model !== "retrying")}
							{ev("expire", "Kirjautuminen vanhenee", () => server("expire"), s.model === "signin")}
						</fieldset>
						<fieldset>
							<legend>Microsoft · tarkistus löytää</legend>
							{ev("outcome-sent", "Viesti lähti", () => update((x) => ({ ...x, outcome: "sent" })), s.outcome === "sent")}
							{ev("outcome-not", "Ei lähtenyt", () => update((x) => ({ ...x, outcome: "notsent" })), s.outcome === "notsent")}
						</fieldset>
						<fieldset>
							<legend>Google Drive</legend>
							{ev("drive-down", "Ei vastaa", () => server("drive-down"), live && s.drive === "down")}
							{ev("drive-up", "Vastaa taas", () => server("drive-up"), live && s.drive === "ok")}
						</fieldset>
						<fieldset>
							<legend>Kokeilu</legend>
							{ev("reset", "Alkutilanne", () => {
								set(initial);
								setConn("online");
								setDraft("");
								say("Alkutilanne.");
							})}
						</fieldset>
					</div>
				)}
			</div>
			<AppShell
				mobileTitle="Asiakaspäivän järjestelyt"
				navigationBadge={0}
				rail={rail}
				main={main}
			/>
			<div className="sr" role="status" aria-live="polite">
				{said}
			</div>
		</>
	);
}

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
	names
		.map((name) => `<button class="proto-picker-item">${name}</button>`)
		.join("");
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
