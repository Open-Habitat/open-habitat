import { speech } from "./offline";
import { useEffect, useState, type ReactNode } from "react";
import {
	AgentHeader,
	AppShell,
	NowSections,
	WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/Conversation";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Menu } from "../../../../web/src/components/Overlays";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { WorkspaceIntro } from "../../../../web/src/components/WorkspaceIntro";
import { NewConversationTools } from "../../../../web/src/app/NewConversationTools";
import "../../../../web/src/app/NewConversationStartPage.css";
import "../../../../web/src/components/Schedules.css";
import "../../../../web/src/components/Settings.css";
import { fault, name, sign, type Props, type Scene } from "./model";

// Same rail as the second resource round, with the shop's conversations.
const topics = [
	["Vahvista näyttelyn avajaisaika", "kevätnäyttely"],
	["Tarjous savesta", "savipaja"],
	["Kuvien käsittely", "kevätnäyttely"],
	["Kaupan tuotekuvat", "verkkokauppa"],
	["Päivän vastaukset", "savipaja"],
	["Jatkokurssin ilmoittautumiset", "kurssit"],
	["Näyttelyluettelo", "kevätnäyttely"],
	["Laskut ja kuitit", "talous"],
	["Uunin huolto", "savipaja"],
	["Painon tarjous", "kevätnäyttely"],
	["Lahjakortit", "verkkokauppa"],
];
const workspaces = [
	"savipaja",
	"verkkokauppa",
	"kevätnäyttely",
	"kurssit",
	"talous",
	"varasto",
].map((id) => ({ id, name: id }));
const quick = workspaces.slice(0, 5).map((w) => w.id);
const phone = () => matchMedia("(max-width:800px)").matches;
type ShellProps = Props & {
	title: string;
	children: ReactNode;
	go: (page: Scene["page"], patch?: Partial<Scene>) => void;
	open: (id: number) => void;
	send: () => void;
};
function Start({
	s,
	set,
	workspace,
	children,
}: Props & { workspace: string; children: ReactNode }) {
	const [expanded, expand] = useState(false);
	const intro = (
		<WorkspaceIntro
			state="ready"
			onRetry={() => {}}
			page={{
				title: workspace === "savipaja" ? "Savipajan arki" : workspace,
				body: "Täällä ovat pajan tilaukset, kurssit ja viestit.\n\nValitse tehtävä tai kirjoita oma pyyntö.",
				goals: [
					{
						title: "Valmistele kurssi",
						when: "Kun ryhmä on varmistunut.",
						prompt: "Kokoa materiaalilista seuraavalle kurssille.",
					},
					{
						title: "Käy tilaukset läpi",
						when: "Kun pakkaat lähetyksiä.",
						prompt: "Mitkä tilaukset voin postittaa tänään?",
					},
					{
						title: "Varaa uuni",
						when: "Kun työt ovat kuivuneet.",
						prompt: "Milloin uunissa on tilaa?",
					},
					{
						title: "Kirjoita uutiskirje",
						when: "Kun uusi kurssi alkaa.",
						prompt: "Tee luonnos uuden kurssin uutiskirjeeksi.",
					},
				],
			}}
			onGoal={(goal) =>
				set({
					draft: [s.draft, goal.prompt].filter(Boolean).join("\n"),
					draftId: undefined,
				})
			}
		/>
	);
	const has = s.v === 3 && s.order.length > 0;
	return (
		<div
			data-testid="new-conversation-start"
			className="ah-new-start own-start"
		>
			{has && (
				<details>
					<summary>Työtilan esittely ja tehtävät · {workspace}</summary>
					{intro}
				</details>
			)}
			{has && s.draft && !expanded ? (
				<button className="fold-cards" onClick={() => expand(true)}>
					Omat kortit · {s.order.length} <Icon name="down" />
				</button>
			) : (
				children
			)}
			{!has && intro}
		</div>
	);
}
function Field({
	s,
	set,
	send,
	workspace,
	choose,
}: {
	send: () => void;
	workspace: string;
	choose: (id: string) => void;
} & Props) {
	const [list, save] = useState<string[] | null>(quick);
	const [file, attach] = useState<File>();
	return (
		<>
			{s.page === "home" && (
				<div className="ncp-draft-tools">
					<NewConversationTools
						identity="kajo"
						draft={{ get: () => s.draft, subscribe: () => () => {} }}
						workspaceId={workspace}
						why={workspace === "savipaja" ? "usual" : "here"}
						workspaces={workspaces}
						choices={{
							schema_version: 1,
							list,
							quick: list ?? quick,
							default: "savipaja",
							answered: [],
							usage: {},
						}}
						loading={false}
						saving={false}
						resumed={false}
						keyHint="Alt+N"
						onChoose={choose}
						onStartBlank={() => set({ draft: "" })}
						saveList={async (ids) => {
							save(ids);
							return true;
						}}
						answerOffer={async () => true}
					/>
				</div>
			)}
			<div className="ah-composer-stack">
				<div className="ah-composer-hold">
					<Composer
						csrf="demo"
						speech={{ deps: speech, onOpenSettings: () => {} }}
						value={s.draft}
						onChange={(draft) => set({ draft })}
						activity="idle"
						selectedWorkingMode="steer"
						onModeChange={() => {}}
						onSendNow={send}
						onSteer={send}
						onFollowUp={send}
						editorAvailability={{ state: "enabled" }}
						idlePlaceholder={`Kirjoita agentille, ${workspace}`}
						inlineImage={{
							file,
							onChange: attach,
							types: ["image/png", "image/jpeg"],
							maxBytes: 2000000,
						}}
						sources={{
							workspaceName: workspace,
							commands: async () => ({
								answered_by: "helper",
								commands: [
									{
										name: "kurssi",
										description: "Valmistele kurssi",
										source: "prompt",
										scope: "user",
										terminal_only: false,
									},
								],
							}),
							files: async (query) => {
								const files = ["Tilaukset.csv", "Kurssit.md"]
									.filter((path) => path.includes(query))
									.map((path) => ({ path }));
								return { files, matched: files.length, truncated: false };
							},
						}}
						modelPicker={
							<ModelChip model="openai-codex/gpt-5-codex" thinking="medium" />
						}
					/>
				</div>
			</div>
		</>
	);
}
export function Shell({ s, set, title, children, go, open, send }: ShellProps) {
	const [mobile, resize] = useState(phone),
		[folded, fold] = useState(false),
		[quiet, hide] = useState(false),
		[filterBy, filter] = useState<string | null>(null),
		[all, showAll] = useState(false),
		[toast, say] = useState(""),
		[workspace, choose] = useState("savipaja");
	const collapsed = folded && !mobile,
		home = s.page === "home",
		talk = s.page === "talk",
		board = s.page === "cards",
		mine = s.v === 2 && !!s.order.length,
		attention = s.order.some((i) => fault(s, i));
	const explain = () =>
		say("Tässä kokeilussa voit käyttää omia kortteja ja niiden ajastuksia.");
	useEffect(() => {
		if (!toast) return;
		const t = setTimeout(() => say(""), 2500);
		return () => clearTimeout(t);
	}, [toast]);
	useEffect(() => {
		const update = () => resize(phone());
		const local = (e: MouseEvent) => {
			if (!(e.target instanceof Element)) return;
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			if (a.getAttribute("href") === "/mine") open(s.order[0]);
			else if (a.getAttribute("href") === "/schedules") go("schedules");
			else if (a.getAttribute("href") === "/c/4") go("talk");
			else explain();
		};
		window.addEventListener("resize", update);
		document.addEventListener("click", local, true);
		return () => {
			window.removeEventListener("resize", update);
			document.removeEventListener("click", local, true);
		};
	});
	const rows = topics.map(([title, ws], i) => ({
		agentId: String(i),
		href: `/c/${i}`,
		title,
		workspaceId: ws,
		workspaceName: ws,
		detail: ws,
		controlLabel: "",
		activity: i < 2 ? "waiting" : i < 4 ? "working" : "idle",
		activityLabel:
			i < 2 ? "Odottaa sinua" : i < 4 ? "Työskentelee" : "Hiljainen",
		changedAt:
			Date.now() -
			[6, 34, 2, 70, 1, 100, 150, 360, 1500, 2800, 3200][i] * 60000,
		selected: i === 4 && talk,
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
	const places = {
		spaces: "Työtilat",
		shares: "Tuotokset",
		schedules: "Ajastukset",
		...(mine ? { mine: "Omat" } : {}),
		browser: "Selain",
		resources: "Käytössä",
		search: "Haku",
		server: "Palvelin",
	};
	const newTalk = () => go("home");
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={() => fold(!folded)}
			onNew={newTalk}
			sessionActions={shelf}
			newShellPlaces={Object.entries(places).map(([id, label]) => ({
				id,
				label,
				shortLabel: label,
				testId: id,
				href: id === "mine" || id === "schedules" ? `/${id}` : undefined,
				icon:
					id === "mine" ? (
						<Icon name="grid" />
					) : id === "server" ? (
						<Icon name="server" />
					) : (
						placeIcon(id)
					),
				current:
					(id === "mine" && board) ||
					(id === "schedules" && s.page === "schedules"),
				said: id === "mine" && attention ? "Omat, tarkista kortit" : label,
				state: id === "mine" && attention ? "ask" : undefined,
				stateText: id === "mine" && attention ? "Tarkista" : undefined,
				onOpen:
					id === "mine"
						? () => open(s.order[0])
						: id === "schedules"
							? () => go("schedules")
							: explain,
			}))}
			now={
				<>
					{s.v === 1 && !collapsed && s.order.length > 0 && (
						<div className="navlist">
							<b>Omat kortit</b>
							{s.order.slice(0, all ? undefined : 3).map((id) => (
								<button
									key={id}
									data-open={id}
									aria-current={board && s.id === id}
									onClick={() => open(id)}
								>
									{name(s, id)}
									<span>{sign(s, id)}</span>
								</button>
							))}
							{s.order.length > 3 && (
								<button
									id="more-cards"
									aria-expanded={all}
									onClick={() => showAll(!all)}
								>
									{all ? "Näytä kolme" : `Näytä loput ${s.order.length - 3}`}
									<Icon name={all ? "up" : "down"} />
								</button>
							)}
						</div>
					)}
					<NowSections
						collapsed={collapsed}
						yours={rows.slice(0, 2)}
						running={rows.slice(2, 4)}
						quiet={
							<QuietSection
								rows={rows.slice(4)}
								choice={{
									workspace: filterBy,
									sort: "newest",
									onWorkspace: filter,
									onSort: explain,
								}}
								folded={quiet}
								onFold={hide}
							/>
						}
					/>
				</>
			}
		/>
	);
	const current = home ? workspace : "savipaja";
	const main =
		talk || home ? (
			<div className="ah-state">
				<ConversationFrame view={home ? "creation" : "opened"}>
					<AgentHeader
						title={title}
						workspaceLabel={current}
						workspaceHref="/workspaces/savi"
						emptyConversation={home}
						activityLabel={home ? "" : "Hiljainen"}
						activityKind="neutral"
						controlLabel=""
						detailsExpanded={false}
						onToggleDetails={explain}
						modelPicker={
							home ? undefined : (
								<ModelChip compact model="openai-codex/gpt-5-codex" />
							)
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
					<ConversationStream label={title} key={s.page + s.message}>
						{home ? (
							<Start s={s} set={set} workspace={current}>
								{children}
							</Start>
						) : (
							children
						)}
					</ConversationStream>
					<Field
						s={s}
						set={set}
						send={send}
						workspace={current}
						choose={choose}
					/>
				</ConversationFrame>
			</div>
		) : (
			<section className="sc-page own-page" data-compact={mobile || undefined}>
				<PlaceHeader title={title} onClose={() => go("talk")}>
					<p>{board ? "Tänään klo 14.05" : "Korttien omat päivitykset"}</p>
				</PlaceHeader>
				{children}
			</section>
		);
	return (
		<StatusBellProvider items={[]}>
			<AppShell
				mobileTitle={title}
				newShellPlus={{ onPress: newTalk, unsent: false }}
				navigationBadge={2}
				rail={rail}
				main={main}
			/>
			{toast && (
				<div className="context-note" role="status">
					{toast}
				</div>
			)}
		</StatusBellProvider>
	);
}
