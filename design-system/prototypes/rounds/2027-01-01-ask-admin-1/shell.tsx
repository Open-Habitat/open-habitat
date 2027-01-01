import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MemoryRouter } from "react-router";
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
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import {
	SettingsSearchField,
	SettingsSearchResults,
} from "../../../../web/src/components/SettingsSearch";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import "../../../../web/src/app/composerStack.css";
import { Connections } from "./ask";
import { focus, type Props } from "./model";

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
type Chat = {
	id: string;
	title: string;
	space: string;
	activity: keyof typeof label;
	minutes: number;
	messages: string[];
};
const chats: Chat[] = [
	{
		id: "0",
		title: "Näyttelyn kuljetukset",
		space: "kevätnäyttely",
		activity: "idle",
		minutes: 4,
		messages: [
			"Milloin lainatyöt haetaan?",
			"Muistiossa lukee vain, että kuljetusliike vahvistaa ajan sähköpostilla.",
			"Katso, onko vahvistus tullut työpostiini.",
			"Työpostiasi ei ole yhdistetty, joten en pääse siihen. Voit yhdistää sen kohdasta Asetukset › Tiedot agenteille.",
		],
	},
	{
		id: "1",
		title: "Avajaisten kutsu",
		space: "kevätnäyttely",
		activity: "waiting",
		minutes: 12,
		messages: [
			"Tee luonnos avajaisten kutsusta.",
			"Luonnos on valmis. Alkaako tilaisuus kello 14 vai 15?",
		],
	},
	{
		id: "2",
		title: "Tuotekuvien rajaus",
		space: "verkkokauppa",
		activity: "working",
		minutes: 2,
		messages: [
			"Rajaa kevään tuotekuvat neliöiksi.",
			"Käyn kuvat läpi yksi kerrallaan. Kuusi on valmiina.",
		],
	},
	{
		id: "3",
		title: "Jatkokurssin ilmoittautumiset",
		space: "kurssit",
		activity: "idle",
		minutes: 95,
		messages: ["Montako ilmoittautui?", "Yhdeksän. Kolme paikkaa on vapaana."],
	},
	{
		id: "4",
		title: "Joulukuun kulut",
		space: "talous",
		activity: "idle",
		minutes: 1500,
		messages: ["Mikä oli suurin kulu?", "Savi ja lasitteet, 312 euroa."],
	},
	{
		id: "5",
		title: "Lasitteiden täydennys",
		space: "varasto",
		activity: "idle",
		minutes: 2900,
		messages: [
			"Mitä lasitteita puuttuu?",
			"Valkoista ja kuparinvihreää on jäljellä vain yksi purkki.",
		],
	},
];
const icon = (name: string) => ({
	name,
	glyph: {
		letters: name.slice(0, 2).toUpperCase(),
		hue: [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 6,
	},
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
type More = Props & { later: (run: () => void) => void; width: number };

function Talk({ s, explain, current }: More & { explain: () => void; current: string }) {
	const chat = chats.find((c) => c.id === current) ?? chats[0];
	const [draft, change] = useState("");
	const [sent, add] = useState<string[]>([]);
	const [details, toggle] = useState(false);
	const send = () => {
		if (!draft.trim()) return;
		add([...sent, draft.trim()]);
		change("");
	};
	useLayoutEffect(() => {
		const pane = document.querySelector(".ah-conversation-stream");
		if (pane) pane.scrollTop = pane.scrollHeight;
	}, [sent, s.page]);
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
			<ConversationStream label={chat.title}>
				<ConversationTimeline
					state="ready"
					onJumpToLatest={() =>
						document
							.querySelector(".ah-conversation-stream")
							?.scrollTo(0, 100000)
					}
					items={[...chat.messages.map((text, j) => ({ text, agent: j % 2 === 1 })), ...sent.map((text) => ({ text, agent: false }))].map(
						({ text, agent }, j) => ({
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
						}),
					)}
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
						onModeChange={() => {}}
					/>
				</div>
			</div>
		</ConversationFrame>
	);
}

const sections = shownSettingsSections("fi").filter((x) => !x.admin);
/** The production settings page's frame around the production page. */
function Settings(p: More) {
	const { s, set } = p;
	const [detail, open] = useState(true);
	const [query, ask] = useState("");
	const [index, move] = useState(0);
	const field = useRef<HTMLInputElement>(null);
	const hits = searchSettings(plain(query), { admin: false, scope: "personal" });
	const selected = Math.min(index, Math.max(0, hits.length - 1));
	const close = () => {
		set({ page: "talk" });
		focus(".ah-composer textarea");
	};
	const pick = (id: string) => {
		if (id !== "tiedot") return set({ hint: "Kokeilussa on mukana vain Tiedot agenteille." });
		ask("");
		open(true);
		focus(".s-main h2");
	};
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			if (e.key !== "Escape" || s.stage !== "none" || s.message || s.outside)
				return;
			e.preventDefault();
			if (query) ask("");
			else close();
		};
		document.addEventListener("keydown", key);
		return () => document.removeEventListener("keydown", key);
	});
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
							inputRef={field}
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
										(selected + (e.key === "ArrowDown" ? 1 : -1) + hits.length) %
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
									aria-current={x.id === "tiedot" ? "page" : undefined}
									onClick={() => pick(x.id)}
								>
									<Icon name={x.icon} />
									{x.label}
								</button>
							))
						)}
					</nav>
					<div className="s-main" data-settings-page="tiedot">
						<ControlButton
							className="s-back"
							variant="quiet"
							size="row"
							presentation="back"
							onPress={() => open(false)}
						>
							Takaisin asetuksiin
						</ControlButton>
						<h2 tabIndex={-1}>Tiedot agenteille</h2>
						<Connections {...p} />
					</div>
				</section>
			</div>
		</div>
	);
}

export function Shell(p: More) {
	const { s, set, width } = p;
	const mobile = width <= 800;
	const [folded, fold] = useState(false);
	const [current, go] = useState("0");
	const collapsed = !mobile && folded;
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const explain = () => set({ hint: "Tämä osa ei ole mukana kokeilussa." });
	const shut = () => {
		if (mobile)
			document.querySelector<HTMLElement>(".ah-mobile-close")?.click();
	};
	useEffect(() => {
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			const href = a.getAttribute("href") ?? "";
			if (href === "#main") return document.getElementById("main")?.focus();
			if (a.dataset.testid === "integration-provider-link")
				return set({ outside: "person" });
			const [, kind, id] = href.split("/");
			if (kind !== "c") return explain();
			shut();
			go(id);
			set({ page: "talk" });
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
		selected: chat.id === current,
	}));
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!folded)}
			onNew={explain}
			showNew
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
							set({ page: "settings" });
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
				onOpen: explain,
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
	const settings = s.page === "settings";
	return (
		<MemoryRouter>
			<StatusBellProvider items={[]}>
				<AppShell
					mobileTitle={chats.find((c) => c.id === current)?.title ?? ""}
					navigationBadge={1}
					newShellPlus={{ onPress: explain, unsent: false }}
					rail={rail}
					main={
						<>
							<div
								className="ah-state"
								data-under-settings={settings ? "" : undefined}
							>
								<Talk key={current} {...p} explain={explain} current={current} />
							</div>
							{settings ? <Settings {...p} /> : null}
						</>
					}
				/>
			</StatusBellProvider>
		</MemoryRouter>
	);
}
