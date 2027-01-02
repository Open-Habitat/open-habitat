import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { MemoryRouter } from "react-router";
import { AgentTurn, type TurnStep } from "../../../../web/src/components/AgentTurn";
import { ArchiveProcessDialog } from "../../../../web/src/components/ArchiveProcessDialog";
import { BackgroundStrip } from "../../../../web/src/components/BackgroundStrip";
import { ArchivedFoot } from "../../../../web/src/components/ConversationArchive";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { ConversationTimeline, ToolRow, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { ProcessProvider } from "../../../../web/src/components/ProcessTray";
import { OpenQuestionsNotice, type PanelQuestion } from "../../../../web/src/components/OpenQuestions";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { SpinoffContext } from "../../../../web/src/components/Spinoffs";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import type { Spinoff } from "../../../../web/src/app/spinoffs";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/ConversationHandoff.css";
import "../../../../web/src/app/NewConversationTools.css";
import { conversationHandoffText } from "../../../../web/src/text/conversationHandoff";
import type { Way } from "./pace";
import * as story from "./story";
import type { Scene } from "./story";

const copy = conversationHandoffText.fi;
const noop = () => {};
const label = { waiting: "Odottaa sinua", working: "Työskentelee", idle: "Hiljainen" };
const places = { spaces: "Työtilat", shares: "Tuotokset", schedules: "Ajastukset", browser: "Selain", resources: "Käytössä", search: "Haku", server: "Palvelin" };
const questions = ["Montako vierasta kutsutaan?", "Saako juhlaan tuoda koiran?"].map(
	(text, i) => ({ id: `q${i}`, text, source: "agent" }) as PanelQuestion,
);
const at = (minutes: number) => new Date(2027, 4, 14, 9, 20 + minutes).getTime();
const worker = {
	run_id: "01kesakartta00000000000000",
	title: "Juhlapaikan kartta",
	created_at: new Date(Date.now() - 12 * 60000).toISOString(),
	state: "working",
	preserved: false,
	branch: "wt/kartta",
	worktree: "/home/kajo/src/kylatalo__worktrees/wt-kartta",
	source_branch: "main",
	summary: "",
	harness: "pi",
} as Spinoff;
const spinoffs = {
	data: { schema_version: 1 as const, parent_id: "pi", availability: "available" as const, runs: [worker], transcripts: [] },
	open: noop,
} as never;
type Props = { s: Scene; way: Way; explain: () => void };

const said = (text: string, i: number, explain: () => void) => (
	<UserMessage at={{ ms: at(i) }} sourceText={text} onCopy={explain}>
		{text}
	</UserMessage>
);
const told = (text: string, i: number) => <AgentTurn steps={[{ kind: "text", key: "t", text, at: at(i), node: <p>{text}</p> }]} startedAt={at(i)} />;
const old = (explain: () => void) =>
	story.history.map(([who, text], i) => ({
		id: `old${i}`,
		kind: who === "me" ? ("user" as const) : ("assistant" as const),
		content: who === "me" ? said(text, i, explain) : told(text, i),
	}));

const tools = [
	["Lue", "ohjelma.md"],
	["Kirjoita", "kutsu.md"],
] as const;
/** The line that waits is the line on which the agent then works. */
function Work({ s, explain }: { s: Scene; explain: () => void }) {
	// Until the server has started it, nothing here says that it works.
	const waiting = s.mode === "wait" || s.mode === "offer";
	const steps: TurnStep[] = tools.slice(0, s.turn).map(([name, target], i) => ({
		kind: "tool",
		key: `tool${i}`,
		node: (
			<div className="ah-ordered-blocks">
				<ToolRow name={name} targetText={target} statusLabel="Valmis" state="succeeded" expanded={false} onToggle={explain} />
			</div>
		),
	}));
	if (s.turn >= 3) steps.push({ kind: "text", key: "text", text: story.reply, at: at(21), node: <p>{story.reply}</p> });
	return (
		<>
			{waiting ? (
				<p className="hm-waits">
					<i className="hm-beat" />
					{copy.starting}
					{s.long ? <span> {still}</span> : null}
				</p>
			) : (
				<AgentTurn steps={steps} working={s.turn < 4} />
			)}
		</>
	);
}
const still = "Edellinen keskustelu on auki, kunnes uusi on käynnistynyt.";
function Opening() {
	return (
		<article className="ah-handoff-opening" data-testid="handoff-opening">
			<header>
				<span>{copy.openingAuthor}</span>
				<a href="#back" data-testid="handoff-previous">
					{copy.previous}
				</a>
			</header>
			<p>{story.opening.join("\n\n")}</p>
		</article>
	);
}
const fresh = (s: Scene, explain: () => void) => [
	{ id: "opening", kind: "assistant" as const, content: <Opening /> },
	{ id: "work", kind: "assistant" as const, content: <Work s={s} explain={explain} /> },
	...s.sent.flatMap((text, i) => [
		{ id: `s${i}`, kind: "user" as const, content: said(text, 24 + i, explain) },
		{ id: `r${i}`, kind: "assistant" as const, content: told("Selvä, lisään sen kutsuun.", 24 + i) },
	]),
];

/** One conversation's page: its header and its text. The footer is shared. */
function Page({ title, activity, off, className, part, items, explain, room, end, onScroll }: {
	title: string;
	activity: keyof typeof label;
	off: boolean;
	className: string;
	part: string;
	items: unknown[];
	explain: () => void;
	room?: number;
	/** Pinned to its end (the old one) or to its first line (the new one). */
	end: unknown;
	onScroll?: (pane: HTMLElement) => void;
}) {
	const [details, toggle] = useState(false);
	const pane = useRef<HTMLElement>(null);
	const page = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		if (pane.current) pane.current.dataset.part = `${part}Text`;
		const head = page.current?.querySelector<HTMLElement>(".ah-agent-header")?.offsetHeight;
		if (head) page.current?.parentElement?.style.setProperty("--head", `${head}px`);
	});
	// biome-ignore lint/correctness/useExhaustiveDependencies: what the page is pinned for.
	useLayoutEffect(() => {
		const el = pane.current,
			last = el?.lastElementChild as HTMLElement | null | undefined;
		// Its end in the layout: scrollHeight would count a paper that is still on its way.
		if (end === undefined || !el || !last) return;
		const k = el.getBoundingClientRect().height / el.offsetHeight || 1,
			tall = (x: HTMLElement) => x.getBoundingClientRect().height / k;
		el.scrollTop = last.offsetTop - el.offsetTop + tall(last) + Number.parseFloat(getComputedStyle(el).paddingBottom) - tall(el);
	}, [end, room]);
	return (
		<div ref={page} className={`hm-pane ${className}`} data-part={part} data-off={off || undefined} inert={off} aria-hidden={off || undefined}>
			<ConversationFrame view="opened">
				<AgentHeader
					title={title}
					workspaceLabel={story.space}
					workspaceHref="/workspaces/kylatalo"
					activityLabel={label[activity]}
					activityKind={activity}
					controlLabel=""
					detailsExpanded={details}
					onToggleDetails={() => toggle(!details)}
					modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
					editorControl={
						<ControlButton size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" onPress={explain}>
							<Icon name="editor" />
						</ControlButton>
					}
				/>
				<ConversationStream label={title} streamRef={pane} onScroll={() => pane.current && onScroll?.(pane.current)}>
					<ConversationTimeline state="ready" showJumpToLatest={false} onJumpToLatest={noop} items={items as never} />
					{room ? <div style={{ flex: "none", height: room }} /> : null}
				</ConversationStream>
			</ConversationFrame>
		</div>
	);
}

/** The offer, and for today and direction 3 the same card while it waits. */
function Card({ s, explain }: { s: Scene; explain: () => void }) {
	const waiting = s.mode !== "offer";
	return (
		<section className="ah-handoff-card hm-card" aria-label={copy.label} data-testid="handoff-card" data-waiting={waiting || undefined}>
			<p className="ah-handoff-label">{copy.label}</p>
			<div className="ah-handoff-summary">
				<h2 className="ah-handoff-title">{story.next}</h2>
				<p>{story.preview}</p>
			</div>
			<div className="ah-handoff-actions" inert={waiting}>
				<ControlButton variant="primary" size="inline" data-testid="handoff-start" onPress={story.press}>
					{copy.start}
				</ControlButton>
				<ControlButton variant="quiet" size="inline" data-testid="handoff-dismiss" onPress={explain}>
					{copy.stay}
				</ControlButton>
			</div>
			{waiting ? (
				<p className="hm-card-state">
					<i className="hm-beat" />
					{copy.starting}
					{s.long ? <span> {still}</span> : null}
				</p>
			) : null}
			{s.problem ? (
				<p role="status" data-testid="handoff-problem">
					{s.problem}
				</p>
			) : null}
		</section>
	);
}

/** Direction 4: the new conversation begins lower on the same paper. */
function Seam({ s, height, explain }: { s: Scene; height: number; explain: () => void }) {
	const waiting = s.mode === "wait";
	return (
		<div className="hm-seam" style={{ minHeight: height }}>
			<h2>{story.next}</h2>
			{waiting ? (
				<p className="hm-seam-state">
					<i className="hm-beat" />
					{copy.starting}
					{s.long ? <span> {still}</span> : null}
				</p>
			) : (
				<div className="hm-fresh">
					<p className="hm-knows">Uusi keskustelu. Agentti tuntee vain aloitusviestin.</p>
					{fresh(s, explain).map((x) => (
						<div key={x.id} className="hm-entry" data-kind={x.kind}>
							{x.content}
						</div>
					))}
				</div>
			)}
		</div>
	);
}

/** Where the new one begins in the window, whatever movement is on its way there. */
function seamAt(pane: HTMLElement) {
	const seam = pane.querySelector<HTMLElement>(".hm-seam"),
		feed = pane.querySelector<HTMLElement>(".ah-feed");
	if (!seam || !feed) return 0;
	const k = pane.getBoundingClientRect().height / pane.offsetHeight || 1;
	return (seam.getBoundingClientRect().top - feed.getBoundingClientRect().top) / k + feed.offsetTop - pane.offsetTop - pane.scrollTop;
}
export function Talk({ s, way, explain, width, onTitle }: Props & { width: number; onTitle: (title: string) => void }) {
	const talk = useRef<HTMLDivElement>(null);
	const [room, setRoom] = useState(190),
		[desk, setDesk] = useState(500);
	const [above, setAbove] = useState(false);
	const card = s.mode === "offer" || ((way === 0 || way === 3) && s.mode === "wait");
	const isNew = s.mode === "open";
	const paper = way === 4;
	// Today what moves along is gone at the switch and comes back piece by piece, as measured.
	const lost = way === 0 && isNew;
	// The offer's own room, kept so that the text being read stays where it is.
	useLayoutEffect(() => {
		const el = talk.current?.querySelector<HTMLElement>(".hm-card");
		if (!el || s.problem) return;
		const size = () => {
			const next = el.nextElementSibling,
				b = el.getBoundingClientRect(),
				k = b.height / el.offsetHeight || 1;
			setRoom(next ? (next.getBoundingClientRect().top - b.top) / k : el.offsetHeight + 12);
		};
		size();
		const seen = new ResizeObserver(size);
		seen.observe(el);
		return () => seen.disconnect();
	}, [card, s.problem]);
	useLayoutEffect(() => {
		const el = talk.current?.querySelector<HTMLElement>(".hm-past .ah-conversation-stream");
		if (!el) return;
		const size = () => setDesk(el.clientHeight);
		size();
		const seen = new ResizeObserver(size);
		seen.observe(el);
		return () => seen.disconnect();
	}, []);
	// On the one paper the place where one is says which conversation it is.
	const where = (pane: HTMLElement) => {
		if (!paper || s.mode !== "open") return;
		setAbove(seamAt(pane) > pane.clientHeight * 0.6);
	};
	useLayoutEffect(() => setAbove(paper && s.mode === "back"), [paper, s.mode]);
	// The way back scrolls to the end of the old one; the seam stays in sight.
	useLayoutEffect(() => {
		const pane = talk.current?.querySelector<HTMLElement>(".hm-past .ah-conversation-stream");
		if (!paper || !pane) return;
		if (s.mode === "back") pane.scrollTop += seamAt(pane) - pane.clientHeight + 64;
		// The new one opens from its first line, however long it is.
		if (s.mode === "open") pane.scrollTop += seamAt(pane);
	}, [paper, s.mode, desk]);
	const shown = paper ? (s.mode === "open" && !above ? story.next : story.past) : isNew || (way === 1 && s.mode === "wait") ? story.next : story.past;
	useLayoutEffect(() => onTitle(paper || way !== 1 || s.mode !== "wait" ? shown : story.past), [shown, onTitle, paper, way, s.mode]);
	const activity = isNew && s.turn < 4 ? "working" : "idle";
	const seam = { id: "seam", kind: "assistant" as const, content: <Seam s={s} height={s.mode === "wait" ? room - 8 : desk - 12} explain={explain} /> };
	const items = [...old(explain), ...(paper && s.mode !== "offer" ? [seam] : [])];
	const coming = s.mode === "wait" && (way === 1 || way === 2);
	const keepRoom = !paper && !card && s.mode !== "back" ? room : 0;
	return (
		<div className="hm-talk" ref={talk} data-way={way} data-mode={s.mode} style={{ "--room": `${room}px` } as React.CSSProperties}>
			<div className="hm-desk">
				<Page
					className="hm-past"
					part="past"
					title={paper ? shown : story.past}
					activity={paper ? activity : "idle"}
					off={!paper && isNew}
					items={items}
					explain={explain}
					room={keepRoom}
					end={paper && (s.mode === "back" || s.mode === "open") ? undefined : `${s.mode}${s.revision}${width}${desk}${card}${paper ? "" : s.turn}`}
					onScroll={where}
				/>
				<div className="hm-shade" data-part="shade" />
				{paper ? null : (
					<Page
						className="hm-next"
						part="next"
						title={story.next}
						activity="working"
						off={!isNew && !coming}
						items={fresh(s, explain)}
						explain={explain}
						end={undefined}
					/>
				)}
				{way === 2 ? (
					<>
						{s.mode === "wait" ? (
							<p className="hm-peek">
								<i className="hm-beat" />
								{copy.starting}
								{s.long ? <span> {still}</span> : null}
							</p>
						) : null}
						<a href="#back" className="hm-line" data-part="line" inert={!isNew} aria-label={`${copy.previous}: ${story.past}`}>
							<Icon name="back" />
							<span>{story.past}</span>
						</a>
					</>
				) : null}
			</div>
			<div className="ah-conversation-frame ah-reading-view hm-foot">
				{s.mode === "back" ? (
					<ArchivedFoot archivedAt={new Date(at(18)).toISOString()} onRestore={explain} successor={{ title: story.next, href: "/next" }} />
				) : (
					<div className="ah-composer-stack">
						<div className="ah-composer-hold">
							<Composer
								value={s.draft}
								onChange={(draft) => story.set({ draft })}
								activity={activity}
								queue={{ steering: [], followUp: s.queue }}
								onRestoreQueue={story.unqueue}
								onSendNow={story.send}
								onSteer={story.send}
								onFollowUp={story.send}
								onInterrupt={explain}
								selectedWorkingMode="follow_up"
								onModeChange={noop}
								beforeField={
									<>
										{card ? <Card s={s} explain={explain} /> : null}
										{lost && s.turn < 2 ? null : (
											<SpinoffContext.Provider value={spinoffs}>
												<BackgroundStrip agentIdle />
											</SpinoffContext.Provider>
										)}
										{lost && !s.stored ? null : <OpenQuestionsNotice questions={questions} pressed={false} onToggle={explain} />}
									</>
								}
							/>
						</div>
					</div>
				)}
			</div>
			<div className="hm-layer" aria-hidden="true" inert />
			{s.dialog ? (
				<ArchiveProcessDialog
					mode="handoff"
					processes={[{ id: "proc_1", process_token: "1", name: "esikatselu", command_preview: "npm run preview" } as never]}
					onCancel={() => story.set({ dialog: false })}
					onConfirm={story.confirm}
				/>
			) : null}
		</div>
	);
}

const icon = (name: string) => ({
	name,
	glyph: { letters: name.slice(0, 2).toUpperCase(), hue: { koti: 3, kylätalo: 1, yhdistys: 4 }[name] ?? 2 },
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
type Section = "waiting" | "working" | "idle";
const others = [
	["menu", "Ruokalista viikolle", "koti", "waiting", 6],
	["bill", "Jäsenlaskujen tarkistus", "yhdistys", "working", 3],
	["shelf", "Kirjahyllyn mitat", "koti", "idle", 50],
	["photos", "Kuvien nimeäminen", "koti", "idle", 1500],
	["talkoot", "Talkoiden muistilista", "yhdistys", "idle", 2900],
] as const;
function rowsOf(s: Scene, one: boolean): AgentNavModel[] {
	const isNew = s.mode === "open",
		end: Section = s.turn === 4 ? "waiting" : "working";
	const mine: [string, string, Section, boolean, string?][] = one
		? [["work", s.mode === "open" || s.mode === "back" ? story.next : story.past, s.mode === "offer" ? "waiting" : s.mode === "wait" ? "working" : end, true, s.mode === "wait" ? `Seuraavaksi: ${story.next}` : isNew && !s.stored ? `Edellinen: ${story.past}` : s.mode === "back" ? `Luet edellistä: ${story.past}` : undefined]]
		: [
				...(s.stored ? [] : [["old", story.past, "waiting", !isNew] as [string, string, Section, boolean]]),
				...(s.made ? [["new", story.next, end, isNew] as [string, string, Section, boolean]] : []),
			];
	return [
		...mine.map(([id, name, activity, selected, line]) => row(id, name, story.space, activity, 1, selected, line)),
		...others.map(([id, name, where, activity, minutes]) => row(id, name, where, activity, minutes, false)),
	];
}
const row = (id: string, name: string, where: string, activity: Section, minutes: number, selected: boolean, line?: string): AgentNavModel => ({
	agentId: id,
	href: `/c/${id}`,
	title: name,
	workspaceId: where,
	workspaceName: where,
	workspaceIcon: icon(where) as never,
	detail: "",
	controlLabel: "",
	activity,
	activityLabel: label[activity],
	changedAt: Date.now() - minutes * 60000,
	selected,
	workerReason: line,
});

export function Shell({ s, way, explain, width, sameRow }: Props & { width: number; sameRow: boolean }) {
	const mobile = width <= 800;
	const [folded, fold] = useState(false);
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const [title, setTitle] = useState<string>(story.past);
	const collapsed = !mobile && folded;
	const rows = rowsOf(s, sameRow);
	useEffect(() => {
		function click(e: MouseEvent) {
			const a = e.target instanceof Element && e.target.closest(".product a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			const to = a.getAttribute("href");
			if (to === "#main") document.getElementById("main")?.focus();
			else if (to === "#back") story.back();
			else if (to === "/next" || ((to === "/c/new" || to === "/c/work") && s.mode === "back")) story.forward();
			else if (to !== "/c/new" && to !== "/c/work" && to !== "/c/old") explain();
		}
		document.addEventListener("click", click, true);
		return () => document.removeEventListener("click", click, true);
	}, [explain, s.mode]);
	const shelf = (
		<div className="ah-account-shelf" data-account-controls>
			<Menu
				sheet={mobile}
				label="Tilivalikko"
				triggerLabel="Tilivalikko, Kajo"
				triggerTestId="account-menu-trigger"
				triggerPresentation="account"
				trigger={
					<span className="ah-account-trigger">
						<span className="ah-account-presentation">
							<span className="ah-account-avatar">K</span>
							<strong className="ah-rail-identity">Kajo</strong>
						</span>
					</span>
				}
				popoverClassName="ah-account-menu"
				placement="top start"
				items={[{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> }]}
				onAction={explain}
			/>
		</div>
	);
	const rail: ReactNode = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!folded)}
			onNew={explain}
			showNew
			sessionActions={shelf}
			newShellPlaces={Object.entries(places).map(([id, name]) => ({ id, label: name, shortLabel: name, testId: `place-${id}`, icon: placeIcon(id), said: name, onOpen: explain }))}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.filter((r) => r.activity === "waiting")}
					running={rows.filter((r) => r.activity === "working")}
					quiet={<QuietSection rows={rows.filter((r) => r.activity === "idle")} choice={{ workspace, sort: "newest", onWorkspace: filter, onSort: explain }} folded={quiet} onFold={hide} />}
				/>
			}
		/>
	);
	return (
		<MemoryRouter>
			<UNSAFE_PortalProvider getContainer={() => document.querySelector<HTMLElement>(".product")}>
				<StatusBellProvider items={[]}>
					<AppShell
						mobileTitle={title}
						navigationBadge={rows.filter((r) => r.activity === "waiting").length}
						newShellPlus={{ onPress: explain, unsent: false }}
						rail={rail}
						main={
							<ProcessProvider id="kesajuhla" csrf="example" onLogin={noop} onStatusEvent={() => noop}>
								<div className="ah-state">
									<Talk s={s} way={way} explain={explain} width={width} onTitle={setTitle} />
								</div>
							</ProcessProvider>
						}
					/>
				</StatusBellProvider>
			</UNSAFE_PortalProvider>
		</MemoryRouter>
	);
}
