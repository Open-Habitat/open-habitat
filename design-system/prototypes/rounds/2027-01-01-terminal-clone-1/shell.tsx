import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { MemoryRouter } from "react-router";
import { NewConversationTools } from "../../../../web/src/app/NewConversationTools";
import type { ConversationDraft } from "../../../../web/src/app/useConversationDraft";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import {
	ConversationTimeline,
	UserMessage,
} from "../../../../web/src/components/Conversation";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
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
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import "../../../../web/src/app/composerStack.css";
import { InNewConversation, InSidebar } from "./marks";
import { all, begin, focus, icon, type Props } from "./model";
import { CloneTerminal } from "./terminal";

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
type More = Props & {
	typing?: { name: string; id: number };
	onCloned: (name: string) => void;
	width: number;
};

/** The saved draft's interface over the scene, for the production tools. */
function useDraft({ s, set }: Props) {
	const key = s.page === "new" ? "new" : s.current;
	const value = s.drafts[key] ?? "";
	const store = useMemo(() => {
		const listeners = new Set<() => void>();
		let now = "";
		let write = (_: string) => {};
		return {
			key: "demo",
			origin: undefined,
			wasWritten: () => false,
			get: () => now,
			subscribe: (listener: () => void) => {
				listeners.add(listener);
				return () => void listeners.delete(listener);
			},
			change: (next: string) => write(next),
			follow(next: string, put: (v: string) => void) {
				write = put;
				if (now === next) return;
				now = next;
				for (const l of listeners) l();
			},
		};
	}, []);
	const change = (text: string) =>
		set({ drafts: { ...s.drafts, [key]: text } });
	useLayoutEffect(() => store.follow(value, change));
	return { value, change, draft: store as unknown as ConversationDraft };
}

function New(p: More & { explain: () => void }) {
	const { s, set } = p;
	const { value, change, draft } = useDraft(p);
	const [list, saveList] = useState<string[] | null>(null);
	const marks = !s.now && s.v === 1;
	const names = all(s);
	const few = names.length <= 5;
	// The daemon's own guess: what is used first, then by name.
	const quick = list ?? (few ? names : s.spaces.slice(0, 5));
	const back = s.chats.find((c) => c.id === s.current);
	function send() {
		const text = value.trim();
		if (!text) return;
		const id = `n${s.chats.length}`;
		set({
			chats: [
				{
					id,
					title: text.length > 44 ? `${text.slice(0, 42)}…` : text,
					space: s.space,
					activity: "working",
					minutes: 0,
					messages: [text],
				},
				...s.chats,
			],
			spaces: s.spaces.includes(s.space) ? s.spaces : [...s.spaces, s.space],
			fresh: s.fresh.filter((n) => n !== s.space),
			drafts: { ...s.drafts, new: "" },
			current: id,
			page: "talk",
			term: false,
		});
		focus(".ah-composer textarea");
	}
	return (
		<ConversationFrame view="creation">
			<AgentHeader
				title="Uusi keskustelu"
				workspaceLabel={s.space}
				workspaceHref="/workspaces/show"
				activityLabel="Ei vielä aloitettu"
				activityKind="idle"
				controlLabel=""
				detailsExpanded={false}
				onToggleDetails={p.explain}
			/>
			<ConversationStream label="Uusi keskustelu">
				{back ? (
					<section className="ncp-here" data-full>
						<button
							type="button"
							className="ncp-back"
							data-testid="back"
							onClick={() => {
								set({ page: "talk" });
								focus(".ah-composer textarea");
							}}
						>
							<Icon name="back" />
							<span>Palaa: {back.title}</span>
						</button>
					</section>
				) : null}
			</ConversationStream>
			<div
				className="ncp-draft-tools"
				// Never "Käytät tätä eniten" over a repository nobody has used.
				data-unused={
					(!s.now && !s.from && s.fresh.includes(s.space)) || undefined
				}
			>
				<NewConversationTools
					identity="kajo"
					draft={draft}
					workspaceId={s.space}
					why={s.space === back?.space ? "here" : "usual"}
					fromId={s.from}
					fromName={s.from}
					workspaces={names.map((id) => ({ id, name: id }))}
					icons={new Map(names.map((n) => [n, icon(n)]))}
					choices={{
						schema_version: 1,
						list,
						quick,
						default: quick[0],
						answered: [],
						offer: null,
						usage: Object.fromEntries(
							names.map((n, i) => [
								n,
								s.fresh.includes(n)
									? // Keeps the new ones next after the buttons in Muut.
										{ days_used: marks ? 3 : 0 }
									: { days_used: 2, last_used_days: i * 2 },
							]),
						),
					}}
					loading={false}
					saving={false}
					resumed={false}
					keyHint="Alt+N"
					onChoose={(id, text) => {
						set({
							space: id,
							from: id === s.from ? undefined : s.space,
							drafts: { ...s.drafts, new: text },
						});
						focus(".ah-composer textarea");
					}}
					onStartBlank={() => change("")}
					saveList={async (next) => {
						saveList(next);
						return true;
					}}
					answerOffer={async () => true}
				/>
				{marks ? <InNewConversation s={s} set={set} quick={quick} /> : null}
			</div>
			<div className="ah-composer-stack">
				<div className="ah-composer-hold">
					<Composer
						value={value}
						onChange={change}
						activity="idle"
						onSendNow={send}
						onSteer={send}
						onFollowUp={send}
						selectedWorkingMode="steer"
						onModeChange={() => {}}
						editorAvailability={{ state: "enabled" }}
						idlePlaceholder={`Kirjoita agentille, ${s.space}`}
					/>
				</div>
			</div>
		</ConversationFrame>
	);
}

function Talk(p: More & { explain: () => void }) {
	const { s, set, explain } = p;
	const chat = s.chats.find((c) => c.id === s.current) ?? s.chats[0];
	const { value, change } = useDraft(p);
	const [details, toggle] = useState(false);
	function send() {
		const text = value.trim();
		if (!text) return;
		set({
			chats: s.chats.map((c) =>
				c === chat ? { ...c, messages: [...c.messages, text] } : c,
			),
			drafts: { ...s.drafts, [chat.id]: "" },
		});
	}
	// The stream stays at its latest line when the terminal takes its room.
	useLayoutEffect(() => {
		const pane = document.querySelector(".ah-conversation-stream");
		if (!pane) return;
		const end = () => {
			pane.scrollTop = pane.scrollHeight;
		};
		end();
		const watch = new ResizeObserver(end);
		watch.observe(pane);
		return () => watch.disconnect();
	}, [chat.id, chat.messages.length]);
	// The terminal belongs to the conversation's workspace; here only savipaja.
	const shell = chat.space === "savipaja";
	return (
		<ConversationFrame
			view="opened"
			terminalDock={s.term && shell ? "open" : undefined}
		>
			<AgentHeader
				title={chat.title}
				workspaceLabel={chat.space}
				workspaceHref="/workspaces/show"
				activityLabel={label[chat.activity]}
				activityKind={chat.activity}
				controlLabel=""
				detailsExpanded={details}
				onToggleDetails={() => toggle(!details)}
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
					<TerminalToggle
						open={s.term && shell}
						count={shell ? 1 : 0}
						onPress={() =>
							shell
								? set({ term: !s.term })
								: set({
										hint: "Kokeilun pääte on keskustelussa Uunin huoltomuistio.",
									})
						}
					/>
				}
			/>
			<ConversationStream label={chat.title}>
				<ConversationTimeline
					state="ready"
					onJumpToLatest={() =>
						document
							.querySelector(".ah-conversation-stream")
							?.scrollTo(0, 100000)
					}
					items={chat.messages.map((text, j) => {
						const assistant = j % 2 === 1;
						return {
							id: `${chat.id}-${j}`,
							kind: assistant ? "assistant" : "user",
							content: assistant ? (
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
							) : (
								<UserMessage
									time={`13.0${j % 10}`}
									sourceText={text}
									onCopy={explain}
								>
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
						value={value}
						onChange={change}
						activity="idle"
						onSendNow={send}
						onSteer={send}
						onFollowUp={send}
						onInterrupt={explain}
						selectedWorkingMode="steer"
						onModeChange={() => {}}
					/>
				</div>
			</div>
			{s.term && shell ? (
				<CloneTerminal
					s={s}
					set={set}
					onCloned={p.onCloned}
					typing={p.typing}
				/>
			) : null}
		</ConversationFrame>
	);
}

export function Shell(p: More) {
	const { s, set, width } = p;
	const mobile = width <= 800;
	const [folded, fold] = useState(s.at === "fold");
	const collapsed = !mobile && folded;
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const explain = () =>
		set({ hint: "Tämä osa ei ole mukana kokeilussa." });
	const openNew = () => {
		const here = s.chats.find((c) => c.id === s.current)?.space;
		if (s.page !== "new")
			set({ page: "new", from: undefined, space: here ?? s.space });
		focus(".ah-composer textarea");
	};
	useEffect(() => {
		function key(e: KeyboardEvent) {
			if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== "KeyN") return;
			e.preventDefault();
			openNew();
		}
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			const href = a.getAttribute("href") ?? "";
			if (href === "#main") return document.getElementById("main")?.focus();
			const [, kind, id] = href.split("/");
			if (kind !== "c" && kind !== "begin") return explain();
			if (mobile)
				document.querySelector<HTMLElement>(".ah-mobile-close")?.click();
			if (kind === "begin") return begin(p, decodeURIComponent(id));
			set({ page: "talk", current: id });
		}
		document.addEventListener("click", click, true);
		document.addEventListener("keydown", key);
		return () => {
			document.removeEventListener("click", click, true);
			document.removeEventListener("keydown", key);
		};
	});
	const rows = s.chats.map((chat) => ({
		agentId: chat.id,
		href: `/c/${chat.id}`,
		title: chat.title,
		workspaceId: chat.space,
		workspaceName: chat.space,
		workspaceIcon: icon(chat.space),
		detail: "",
		controlLabel: "",
		activity: chat.activity,
		activityLabel: label[chat.activity],
		changedAt: Date.now() - chat.minutes * 60000,
		selected: s.page === "talk" && chat.id === s.current,
	}));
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
	const fresh =
		!s.now && s.v === 3 ? (
			<InSidebar s={s} set={set} collapsed={collapsed} />
		) : null;
	const sections = (
		<NowSections
			collapsed={collapsed}
			yours={rows.filter((r) => r.activity === "waiting")}
			running={rows.filter((r) => r.activity === "working")}
			quiet={
				<>
					{fresh}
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
				</>
			}
		/>
	);
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!folded)}
			onNew={() => {
				if (mobile)
					document.querySelector<HTMLElement>(".ah-mobile-close")?.click();
				openNew();
			}}
			showNew
			unsentDraft={!!s.drafts.new?.trim() && s.page !== "new"}
			sessionActions={shelf}
			newShellPlaces={Object.entries(places).map(([id, name]) => ({
				id,
				label: name,
				shortLabel: name,
				testId: `place-${id}`,
				icon: placeIcon(id),
				said: name,
				onOpen: () =>
					id === "spaces"
						? set({
								hint: s.fresh.length
									? `Työtilat-sivulla ovat kaikki ${all(s).length} työtilaa, myös ${s.fresh[0]}.`
									: `Työtilat-sivulla ovat kaikki ${all(s).length} työtilaa.`,
							})
						: explain(),
			}))}
			now={
				// The narrow rail leaves Hiljaiset out, so the mark stands below.
				<>
					{sections}
					{collapsed ? fresh : null}
				</>
			}
		/>
	);
	const chat = s.chats.find((c) => c.id === s.current);
	return (
		<MemoryRouter>
			<StatusBellProvider items={[]}>
				<AppShell
					mobileTitle={
						s.page === "new" ? "Uusi keskustelu" : (chat?.title ?? "")
					}
					navigationBadge={rows.filter((r) => r.activity === "waiting").length}
					newShellPlus={{ onPress: openNew, unsent: false }}
					rail={rail}
					main={
						<div className="ah-state">
							{s.page === "new" ? (
								<New {...p} explain={explain} />
							) : (
								<Talk {...p} explain={explain} />
							)}
						</div>
					}
				/>
			</StatusBellProvider>
		</MemoryRouter>
	);
}
