import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { AISignInProvider, AISignInWarning, aiBellItem, useAISignIn } from "../../../../web/src/app/AISignIn";
import { ClaudeSignIn } from "../../../../web/src/app/ClaudeSignIn";
import { GitHubConnectionNotice } from "../../../../web/src/app/GitHubConnectionNotice";
import { SchedulesPage } from "../../../../web/src/app/SchedulesPage";
import {
	fold as plain,
	searchSettings,
	shownSettingsSections,
} from "../../../../web/src/app/settingsIndex";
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
import {
	NoticeStack,
	NoticeStackProvider,
} from "../../../../web/src/components/NoticeStack";
import { OpenQuestionsNotice } from "../../../../web/src/components/OpenQuestions";
import { Menu } from "../../../../web/src/components/Overlays";
import { ProviderMark } from "../../../../web/src/components/ProviderMark";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import {
	SettingsSearchField,
	SettingsSearchResults,
} from "../../../../web/src/components/SettingsSearch";
import { StatusMark, ToastRegion } from "../../../../web/src/components/Status";
import {
	StatusBell,
	StatusBellProvider,
	type StatusItem,
} from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { UpgradeBanner } from "../../../../web/src/components/UpgradeNotice";
import { aiConnectionsText } from "../../../../web/src/text/aiConnections";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/NewConversationTools.css";
import "../../../../web/src/app/PiOnboarding.css";
import {
	chats,
	ended,
	focus,
	github,
	type Props,
	renewedLine,
	settingsLine,
	usesClaude,
	workspaces,
} from "./model";
import { bellItem, FieldNotice, ScheduleNotice, SiteNotice } from "./notices";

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
const icon = (name: string) => ({
	name,
	glyph: {
		letters: name.slice(0, 2).toUpperCase(),
		hue: [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 6,
	},
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
type More = Props & { width: number };
type In = More & { explain: () => void; renew: () => void };
const field = ".ah-composer textarea";

function Talk(p: In) {
	const { s, set, explain, renew } = p;
	const chat = chats.find((c) => c.id === s.chat) ?? chats[0];
	const [draft, change] = useState("");
	const [sent, add] = useState<string[]>([]);
	const [details, toggle] = useState(false);
	const claude = usesClaude(chat.id);
	const send = () => {
		if (!draft.trim()) return;
		add([...sent, draft.trim()]);
		change("");
		if (s.renewed) set({ told: true });
	};
	useLayoutEffect(() => {
		const pane = document.querySelector(".product .ah-conversation-stream");
		if (!pane) return;
		const end = () => {
			pane.scrollTop = pane.scrollHeight;
		};
		end();
		const watch = new ResizeObserver(end);
		watch.observe(pane);
		return () => watch.disconnect();
	}, [sent]);
	return (
		<ConversationFrame view="opened">
			<AgentHeader
				title={chat.title}
				workspaceLabel={chat.space}
				workspaceHref="/workspaces/show"
				activityLabel={label[chat.activity]}
				activityKind={chat.activity}
				controlLabel=""
				detailsExpanded={details}
				onToggleDetails={() => toggle(!details)}
				modelPicker={
					<ModelChip
						compact
						model={
							claude
								? "claude-bridge/claude-opus-5-6"
								: "openai-codex/gpt-5-codex"
						}
					/>
				}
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
			<ConversationStream label={chat.title}>
				<ConversationTimeline
					state="ready"
					onJumpToLatest={() =>
						document
							.querySelector(".product .ah-conversation-stream")
							?.scrollTo(0, 100000)
					}
					items={[
						...chat.messages.map((text, j) => ({ text, agent: j % 2 === 1 })),
						...sent.map((text) => ({ text, agent: false })),
					].map(({ text, agent }, j) => ({
						id: `${chat.id}-${j}`,
						kind: agent ? ("assistant" as const) : ("user" as const),
						content: agent ? (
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
					}))}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
					<NoticeStackProvider>
						{s.other === "github" || s.other === "many" ? (
							<GitHubConnectionNotice warning={github} onReconnect={explain} />
						) : null}
						{ended(s) && claude ? (
							<AISignInWarning provider="claude-bridge" onFix={renew} />
						) : null}
						<FieldNotice {...p} />
						<NoticeStack />
					</NoticeStackProvider>
				<div className="ah-composer-hold">
					{s.other === "question" || s.other === "many" ? (
						<OpenQuestionsNotice
							questions={[
								{
									id: "q",
									text: "Haetaanko työt etuovelta vai lastauslaiturilta?",
									source: "agent",
									options: ["Etuovelta", "Lastauslaiturilta"],
								},
							]}
							pressed={false}
							onToggle={explain}
						/>
					) : null}
					<Composer
						value={draft}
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
		</ConversationFrame>
	);
}

const sections = shownSettingsSections("fi").filter((x) => !x.admin);
const aiLabel = sections.find((x) => x.id === "tekoaly")?.label ?? "Tekoäly";
/** The production settings page's frame around the production Claude row. */
function Settings(p: In & { done: () => void }) {
	const { s, set } = p;
	const [detail, open] = useState(true);
	const [query, ask] = useState("");
	const [index, move] = useState(0);
	const input = useRef<HTMLInputElement>(null);
	const hits = searchSettings(plain(query), { admin: false, scope: "personal" });
	const selected = Math.min(index, Math.max(0, hits.length - 1));
	const close = () => {
		set({ page: "talk", told: true });
		focus(field);
	};
	const pick = (id: string) => {
		if (id !== "tekoaly")
			return set({ hint: `Kokeilussa on mukana vain ${aiLabel}.` });
		ask("");
		open(true);
		focus(".s-main h2");
	};
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			if (
				e.key !== "Escape" ||
				document.querySelector(".product [role=dialog], .ah-bell-panel")
			)
				return;
			e.preventDefault();
			if (query) ask("");
			else close();
		};
		document.addEventListener("keydown", key);
		return () => document.removeEventListener("keydown", key);
	});
	const line = settingsLine(s);
	return (
		<div className="ah-settings-layer">
			<div className="ah-state">
				<section
					className={`ah-account-settings s-page${detail ? " detail" : ""}`}
				>
					<ControlButton
						className="s-close"
						size="row"
						variant="quiet"
						presentation="icon"
						aria-label="Sulje asetukset"
						data-testid="settings-close"
						onPress={close}
					>
						<Icon name="cross" />
					</ControlButton>
					<nav className="s-nav" aria-label="Asetukset">
						<h1>Asetukset</h1>
						<SettingsSearchField
							inputRef={input}
							query={query}
							hits={hits}
							selected={selected}
							onQuery={(q) => {
								ask(q);
								move(0);
							}}
							onKeyDown={(e) => {
								if (!hits.length) return;
								if (e.key === "Enter") pick(hits[selected].section);
								if (e.key === "ArrowDown" || e.key === "ArrowUp") {
									e.preventDefault();
									move(
										(selected +
											(e.key === "ArrowDown" ? 1 : -1) +
											hits.length) %
											hits.length,
									);
								}
							}}
						/>
						{query.trim() ? (
							<SettingsSearchResults
								query={query}
								hits={hits}
								selected={selected}
								onPick={(i) => pick(hits[i].section)}
							/>
						) : (
							sections.map((x) => (
								<button
									type="button"
									key={x.id}
									className="s-nav-i"
									aria-current={x.id === "tekoaly" ? "page" : undefined}
									onClick={() => pick(x.id)}
								>
									<Icon name={x.icon} />
									{x.label}
								</button>
							))
						)}
					</nav>
					<div className="s-main" data-settings-page="tekoaly">
						<ControlButton
							className="s-back"
							variant="quiet"
							size="row"
							presentation="back"
							onPress={() => open(false)}
						>
							Takaisin asetuksiin
						</ControlButton>
						<h2 tabIndex={-1}>{aiLabel}</h2>
						<section className="s-ai-connections">
							<h3 className="s-h3">Tilaukset</h3>
							<Surface pad="none" divided className="s-card">
								<ClaudeSignIn
									key={`${s.renewed}`}
									csrf="example"
									blocked={s.paused}
									onSignedIn={p.done}
									settingsDetails={() => (
										<>
											{line ? (
												<p className="s-desc ce-end" data-testid="ends-settings">
													{line}
												</p>
											) : null}
											{s.paused ? (
												<p className="s-desc s-bad" data-testid="claude-paused">
													{aiConnectionsText.fi.pausedRow.provider}
												</p>
											) : null}
										</>
									)}
								/>
								<div className="s-row s-marked">
									<ProviderMark provider="openai" size={36} />
									<div className="s-lbl">
										<strong>ChatGPT-tilaus</strong>
										<span className="s-desc">Kirjautunut. Mallit ovat mallivalitsimessa.</span>
									</div>
									<div className="s-val">
										<StatusMark
											kind="success"
											tone="success"
											label="Kirjautunut"
										/>
										<ControlButton size="row" onPress={p.explain}>
											Kirjaudu uudelleen
										</ControlButton>
									</div>
								</div>
							</Surface>
						</section>
					</div>
				</section>
			</div>
		</div>
	);
}

/** The schedules page keeps its chosen row in the address, as in the product. */
function Route({ s, set }: Props) {
	const at = useLocation().pathname;
	const go = useNavigate();
	// biome-ignore lint/correctness/useExhaustiveDependencies: the scene leads.
	useEffect(() => {
		const want = s.page === "schedules" ? "/schedules" : "/";
		if (at !== want) go(want);
	}, [s.page]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a close leads back.
	useEffect(() => {
		if (s.page === "schedules" && at !== "/schedules") {
			set({ page: "talk", told: true });
			focus(field);
		}
	}, [at]);
	return null;
}

export function Shell(p: More) {
	const { s, set } = p;
	const latest = useRef(s);
	latest.current = s;
	/** Claude took the person back: the warning goes, the new period is told. */
	const done = () => {
		const now = latest.current;
		if (now.renewed) return;
		set({ renewed: true, told: false, put: false, window: false, outside: false });
		focus(
			...(now.page === "settings"
				? ['[data-settings-row="claude"]']
				: now.page === "schedules"
					? [".sc-row[aria-current]", ".sc-row"]
					: [field]),
		);
	};
	return (
		<MemoryRouter initialEntries={[s.page === "schedules" ? "/schedules" : "/"]}>
			<Route {...p} />
			<UNSAFE_PortalProvider
				getContainer={() => document.querySelector<HTMLElement>(".product")}
			>
				<AISignInProvider
					identity="kajo"
					csrf="example"
					reported={
						s.stage === "ended" && !s.renewed && !s.paused
							? [{ provider: "claude-bridge", since: "2027-03-14T06:00:00Z" }]
							: []
					}
					titles={(id) => chats.find((c) => c.id === id)?.title}
					onRefresh={done}
				>
					<Inside {...p} done={done} />
				</AISignInProvider>
			</UNSAFE_PortalProvider>
		</MemoryRouter>
	);
}

function Inside(p: More & { done: () => void }) {
	const { s, set, width } = p;
	const sign = useAISignIn();
	const mobile = width <= 800;
	const [folded, fold] = useState(false);
	const collapsed = !mobile && folded;
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const explain = () => set({ hint: "Tämä osa ei ole mukana kokeilussa." });
	const renew = () => {
		set({ window: true });
		sign.open("claude-bridge");
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: the moment opens it once.
	useEffect(() => {
		if (s.window) sign.open("claude-bridge");
	}, []);
	// Closed without signing in: back to what opened it, and the warning stays.
	useEffect(() => {
		if (!s.window) return;
		let seen = false;
		let frame = 0;
		const look = () => {
			const there = document.querySelector('[data-testid="sign-in-window"]');
			if (there) seen = true;
			else if (seen) {
				set({ window: false });
				if (!document.activeElement || document.activeElement === document.body)
					focus('[data-testid="ends-renew"]', '[data-testid="status-bell"]', field);
				return;
			}
			frame = requestAnimationFrame(look);
		};
		look();
		return () => cancelAnimationFrame(frame);
	}, [s.window, set]);
	// Outside a conversation 1 has no place left for the news: a toast tells it.
	useEffect(() => {
		if (s.v !== 1 || s.page === "talk" || !s.renewed || s.told || s.at === "renewed") return;
		const timer = setTimeout(() => set({ told: true }), 8000);
		return () => clearTimeout(timer);
	}, [s.v, s.renewed, s.told, s.at, set]);
	const shut = () => {
		if (mobile)
			document.querySelector<HTMLElement>(".product .ah-mobile-close")?.click();
	};
	useEffect(() => {
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			if (a.dataset.testid === "claude-sign-in-link")
				return set({ outside: true });
			const href = a.getAttribute("href") ?? "";
			if (href === "#main") return document.getElementById("main")?.focus();
			const [, kind, id] = href.split("/");
			if (kind !== "c") return explain();
			shut();
			set({ page: "talk", chat: id, told: true });
		}
		document.addEventListener("click", click, true);
		return () => document.removeEventListener("click", click, true);
	});
	const rows = chats.map((chat) => ({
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
		selected: s.page === "talk" && chat.id === s.chat,
	}));
	const conversation = s.page === "talk";
	const items = [
		ended(s) ? aiBellItem("claude-bridge", renew) : undefined,
		s.v === 1 ? bellItem({ s, set, renew, phone: mobile }) : undefined,
		// In a conversation GitHub speaks above the field, elsewhere in the bell.
		!conversation && (s.other === "github" || s.other === "many")
			? ({
					key: "github",
					tone: "danger",
					icon: "github",
					group: "own",
					short: "GitHub poikki",
					title: github.title,
					meta: github.short,
					body: github.text,
					serviceStatus: "waiting",
					actions: [{ label: github.fix ?? "", primary: true, onPress: explain }],
				} satisfies StatusItem)
			: undefined,
	].filter((i): i is StatusItem => !!i);
	const bell = conversation ? undefined : <StatusBell />;
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!folded)}
			onNew={explain}
			showNew
			bell={bell}
			sessionActions={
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
						onAction={() => {
							shut();
							set({ page: "settings", told: true });
							focus(".s-main h2");
						}}
					/>
				</div>
			}
			newShellPlaces={Object.entries(places).map(([id, name]) => ({
				id,
				label: name,
				shortLabel: name,
				testId: `place-${id}`,
				icon: placeIcon(id),
				said: name,
				current: id === "schedules" && s.page === "schedules",
				onOpen: () => {
					if (id !== "schedules") return explain();
					shut();
					set({ page: "schedules", told: true });
				},
			}))}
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
	const more = { ...p, explain, renew };
	const settings = s.page === "settings";
	return (
		<StatusBellProvider items={items}>
			<AppShell
				mobileTitle={
					settings
						? "Asetukset"
						: conversation
							? (chats.find((c) => c.id === s.chat)?.title ?? "")
							: "Ajastukset"
				}
				navigationBadge={1}
				newShellPlus={{ onPress: explain, unsent: false }}
				bell={bell}
				rail={rail}
				connection={
					<>
						{s.other === "many" ? (
							<UpgradeBanner
								now={Date.parse("2027-03-10T12:00:00Z")}
								schedule={{
									schedule_id: "example",
									revision: 1,
									target_version: "0.9.0",
									announced_at: "2027-03-10T11:55:00Z",
									deadline: "2027-03-10T12:10:00Z",
									status: "countdown",
								}}
							/>
						) : null}
						<SiteNotice {...more} />
					</>
				}
				toast={
					s.v === 1 && s.page === "schedules" && s.renewed && !s.told ? (
						<ToastRegion message={renewedLine(s)} />
					) : null
				}
				main={
					<>
						<div
							className="ah-state"
							data-under-settings={settings ? "" : undefined}
						>
							{s.page === "schedules" ? (
								<div className="ce-schedules">
									<ScheduleNotice {...more} />
									<SchedulesPage
										snapshot={{ agents: [], workspaces: workspaces as never }}
										csrf="example"
										identity="kajo"
										onOpenConversation={explain}
									/>
								</div>
							) : (
								<Talk key={s.chat} {...more} />
							)}
						</div>
						{settings ? <Settings {...more} done={p.done} /> : null}
					</>
				}
			/>
		</StatusBellProvider>
	);
}
