import { useEffect, useLayoutEffect, useState } from "react";
import { MemoryRouter } from "react-router";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import {
	ConversationTimeline,
	UserMessage,
} from "../../../../web/src/components/Conversation";
import { Composer } from "../../../../web/src/components/composer/Composer";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import {
	AgentHeader,
	AppShell,
	NowSections,
	WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import {
	BrowserRowMarks,
	browserRailWords,
} from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/NewConversationTools.css";
import "../../../../web/src/components/ServerResources.css";
import "../../../../web/src/components/ExplainMode.css";
import { actions, next, type Props, status, tasks } from "./model";
import { Card, Panel } from "./browser";

const places = {
	spaces: "Työtilat",
	shares: "Tuotokset",
	schedules: "Ajastukset",
	browser: "Selain",
	resources: "Käytössä",
	search: "Haku",
	server: "Palvelin",
};
const label = {
	waiting: "Odottaa sinua",
	working: "Työskentelee",
	idle: "Hiljainen",
};
const noop = () => {};

function Talk({
	s,
	set,
	door,
	explain,
	activity,
}: Props & {
	door: React.ReactNode;
	explain: () => void;
	activity: keyof typeof label;
}) {
	const i = s.current,
		task = tasks[i],
		draft = s.drafts[i] ?? "",
		sent = s.sent[i] ?? [];
	const browserName = (s.w || innerWidth) <= 800 ? "Oma selain" : "Selain";
	const messages = task.messages.map((text, j) =>
		j === 1 && status(s, i) === "ask" && s.page !== i
			? `${text} Avaa ${browserName}, kun ehdit.`
			: text,
	);
	const [details, toggle] = useState(false);
	const change = (value: string) =>
		set({ drafts: { ...s.drafts, [i]: value } });
	function send() {
		if (!draft.trim()) return;
		set({
			sent: { ...s.sent, [i]: [...sent, draft] },
			drafts: { ...s.drafts, [i]: "" },
		});
	}
	useLayoutEffect(() => {
		const pane = document.querySelector(".ah-conversation-stream");
		if (pane) pane.scrollTop = pane.scrollHeight;
	}, [i, sent.length, s.page, status(s, i)]);
	return (
		<ConversationFrame>
			<AgentHeader
				title={task.title}
				workspaceLabel={task.space}
				workspaceHref="/workspaces/show"
				activityLabel={label[activity]}
				activityKind={activity}
				controlLabel=""
				detailsExpanded={details}
				onToggleDetails={() => toggle(!details)}
				guideControl={s.v === 2 ? null : door}
				modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
				editorControl={
					<ControlButton
						size="row"
						variant="quiet"
						className="ah-editor-toggle"
						aria-label="Editori"
						onPress={explain}
					>
						<Icon name="editor" />
					</ControlButton>
				}
				terminal={
					<ControlButton
						size="row"
						variant="quiet"
						className="ah-topbar-icon ah-terminal-toggle"
						aria-label="Pääte"
						onPress={explain}
					>
						<Icon name="terminal" />
					</ControlButton>
				}
			/>
			{s.v === 2 && door}
			<ConversationStream label={task.title}>
				<ConversationTimeline
					state="ready"
					onJumpToLatest={() =>
						document
							.querySelector(".ah-conversation-stream")
							?.scrollTo(0, 100000)
					}
					items={[...messages, ...sent].map((text, j) => {
						const assistant = j < task.messages.length && !!(j % 2),
							time = `13.0${j % 10}`;
						return {
							id: `${i}-${j}`,
							kind: assistant ? "assistant" : "user",
							content: assistant ? (
								<>
									<AgentTurn
										steps={[
											{
												kind: "text",
												key: `reply${j}`,
												text,
												node: text,
												at: new Date().setHours(13, j),
											},
										]}
									/>
									{j === task.messages.length - 1 && <Card s={s} set={set} />}
								</>
							) : (
								<UserMessage time={time} sourceText={text} onCopy={explain}>
									{text}
								</UserMessage>
							),
						};
					})}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
				<div className="ah-composer-hold">
					<Composer
						value={draft}
						onChange={change}
						activity="idle"
						onSendNow={send}
						onSteer={send}
						onFollowUp={send}
						onInterrupt={explain}
						selectedWorkingMode="steer"
						onModeChange={noop}
					/>
				</div>
			</div>
		</ConversationFrame>
	);
}

export function Shell({ s, set, width }: Props & { width: number }) {
	const mobile = width <= 800;
	const [folded, fold] = useState<boolean>();
	const collapsed = !mobile && (folded ?? (width < 1000 && !!s.page));
	const [quiet, hide] = useState(false),
		[workspace, filter] = useState<string | null>(null);
	const [total, measure] = useState(0),
		[size, resize] = useState<number>();
	const { open } = actions({ s, set });
	const explain = () =>
		set({
			hint: "Tässä kokeillaan selaimen pyyntöjä. Voit vaihtaa keskustelua tai kirjoittaa viestin.",
		});
	const marks = new Map();
	const rows = tasks.map((task, i) => {
		const mark = status(s, i);
		if (mark) marks.set(String(i), mark);
		const activity: keyof typeof label =
			mark === "ask" ? "waiting" : mark || i === 3 ? "working" : "idle";
		return {
			agentId: String(i),
			href: `/c/${i}`,
			title: task.title,
			workspaceId: task.space,
			workspaceName: task.space,
			detail: task.space,
			controlLabel: "",
			activity,
			activityLabel: label[activity],
			changedAt: Date.now() - [6, 1, 2, 7, 90, 1500, 2800][i] * 60000,
			selected: i === s.current,
		};
	});
	useEffect(() => {
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			const id = a.getAttribute("href")?.match(/^\/c\/(\d+)/)?.[1];
			if (a.getAttribute("href") === "#main")
				return document.getElementById("main")?.focus();
			if (!id) return explain();
			if (mobile)
				document.querySelector<HTMLElement>(".ah-mobile-close")?.click();
			set({ current: +id });
			if (!s.now && s.v === 3 && s.waits.includes(+id)) open(+id);
		}
		document.addEventListener("click", click, true);
		return () => document.removeEventListener("click", click, true);
	});
	const n = s.waits.length,
		id = next(s),
		task = tasks[id];
	const kind = s.mine
		? "person"
		: n
			? "ask"
			: s.gone.length || s.returned.length
				? "idle"
				: "agent";
	const words = browserRailWords(
		serverBrowserText.fi,
		kind === "ask" ? { kind, text: task.ask ?? "" } : { kind },
		2,
		undefined,
		task.title,
	);
	const show = !!n && !s.now;
	const said =
		show && s.mine
			? "Selain. Sinä ohjaat. Toinen pyyntö odottaa vuoroaan."
			: show
				? `Selain. ${s.waits.map((i) => `${tasks[i].title} odottaa sinua.`).join(" ")} ${s.v === 2 ? `${task.verb} · ${task.site}.` : ""} Avaa ${task.title}.`
				: words.said;
	const verb = n > 1 ? "2 pyyntöä" : task.verb;
	const door =
		show && !s.mine && (mobile || s.v === 3) && (!s.page || id !== s.page) ? (
			<button
				className="door"
				data-door="header"
				key={s.pulse}
				aria-label={said}
				title={said}
				onClick={() => open()}
			>
				<span key={s.pulse}>{placeIcon("browser")}</span>
				{s.v === 1 ? (
					<span className="compact">
						Selain<small>{n > 1 ? "2 odottaa" : "odottaa"}</small>
					</span>
				) : s.v === 2 ? (
					<>
						<b>Selain</b>
						{n > 1
							? "Kaksi pyyntöä odottaa"
							: id === 1
								? "Kirjaudu Vedostaan"
								: "Valitse sali Salikossa"}
						<Icon name="forward" />
					</>
				) : (
					<>
						{n > 1
							? "2 odottaa"
							: mobile
								? "Odottaa"
								: width < 1100 || s.current === id
									? "Odottaa sinua"
									: `${task.title} odottaa`}
					</>
				)}
			</button>
		) : null;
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
				items={[
					{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> },
				]}
				onAction={explain}
			/>
		</div>
	);
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!collapsed)}
			onNew={explain}
			showNew
			sessionActions={shelf}
			newShellPlaces={Object.entries(places).map(([key, name]) =>
				key === "browser"
					? {
							id: key,
							label: "Oma selain",
							shortLabel: show && s.v === 1 ? "Selain odottaa" : "Selain",
							testId: "place-browser",
							said,
							state: kind,
							stateText: words.shown,
							onOpen: () => open(s.mine ? s.page : s.now ? 1 : id),
							icon: show ? (
								<span className="knock" key={s.pulse} aria-hidden="true">
									{placeIcon(key)}
									{s.v === 2 && !mobile && (
										<span className="instruction">
											{verb}
											<small>{n > 1 ? "Avaa" : task.site}</small>
										</span>
									)}
									{n > 1 && s.v !== 2 && <b>2</b>}
								</span>
							) : (
								placeIcon(key)
							),
						}
					: {
							id: key,
							label: name,
							shortLabel: name,
							testId: `place-${key}`,
							icon: placeIcon(key),
							said: key === "server" ? "Palvelin, levytila vähissä" : name,
							count:
								key === "shares" ? "3" : key === "schedules" ? "1" : undefined,
							alert: key === "server" ? "Levytila vähissä" : undefined,
							onOpen: explain,
						},
			)}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.filter((r) => r.activity === "waiting")}
					running={rows.filter((r) => r.activity === "working")}
					quiet={
						<QuietSection
							rows={rows.filter((r) => r.activity === "idle")}
							choice={{
								workspace,
								sort: "newest",
								onWorkspace: filter,
								onSort: explain,
							}}
							folded={quiet}
							onFold={hide}
						/>
					}
				/>
			}
		/>
	);
	const max = Math.max(320, total - 320),
		expanded = mobile || total < 670;
	return (
		<MemoryRouter>
			<StatusBellProvider items={[]}>
				<BrowserRowMarks.Provider value={marks}>
					<AppShell
						mobileTitle={tasks[s.current].title}
						navigationBadge={n}
						newShellPlus={{ onPress: explain, unsent: false }}
						rail={rail}
						main={
							<ViewSplit
								open={!!s.page}
								expanded={expanded}
								min={320}
								max={max}
								width={Math.min(
									max,
									size ?? Math.max(360, Math.round(total * 0.48)),
								)}
								onMeasure={measure}
								measureWhenClosed
								onResize={(w) => resize(Math.min(max, Math.max(320, w)))}
								onReset={() => resize(undefined)}
								onShowConversation={() =>
									s.mine ? explain() : set({ page: 0 })
								}
								panel={!!s.page && <Panel s={s} set={set} />}
							>
								<div className="ah-state">
									<Talk
										s={s}
										set={set}
										door={door}
										explain={explain}
										activity={rows[s.current].activity}
									/>
								</div>
							</ViewSplit>
						}
					/>
				</BrowserRowMarks.Provider>
			</StatusBellProvider>
		</MemoryRouter>
	);
}
