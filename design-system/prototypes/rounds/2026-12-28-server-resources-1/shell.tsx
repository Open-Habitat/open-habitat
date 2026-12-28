import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { MemoryRouter } from "react-router";
import {
	AgentHeader,
	AppShell,
	NowSections,
	WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import {
	StatusBell,
	StatusBellProvider,
} from "../../../../web/src/components/StatusBell";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import {
	UserMessage,
	Composer,
	ConversationTimeline,
} from "../../../../web/src/components/Conversation";
import {
	ConversationFrame,
	ConversationStream,
} from "../../../../web/src/components/ConversationFrame";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Menu } from "../../../../web/src/components/Overlays";
import { SettingsSearchField } from "../../../../web/src/components/SettingsSearch";
import { shownSettingsSections } from "../../../../web/src/app/settingsIndex";
import "../../../../web/src/components/AccountSheet.css";
import "../../../../web/src/app/composerStack.css";
import { facts } from "./model";
import type { Props } from "./monitor";

const title = "Kuvien käsittely";
const spaces = {
	spaces: "Työtilat",
	shares: "Tuotokset",
	schedules: "Ajastukset",
	browser: "Selain",
	resources: "Käytössä",
	search: "Haku",
};
const topics = [
	["Kutsu avajaisiin", "kevätnäyttely"],
	["Luonnos jäsenkirjeestä", "yhdistys"],
	[title, "kevätnäyttely"],
	["Kuvatekstien tarkistus", "kevätnäyttely"],
	["Kokouksen muistio", "yhdistys"],
	["Painon tarjous", "kevätnäyttely"],
	["Syyskauden kulut", "yhdistys"],
	["Tarjoilun ostoslista", "kevätnäyttely"],
];
const messages = [
	["12.46", "Sovita kuvat näyttelyn valkoisiin kehyksiin."],
	[
		"12.48",
		"Kehyksiin mahtuu A4-arkki. Jätänkö kuvan ympärille valkoisen reunan?",
	],
	["12.49", "Jätä sentti joka puolelle."],
	["12.51", "Pystykuvalle jää tilaa 19 × 27,7 cm. Vaakakuvissa käännän arkin."],
	["12.54", "Tee näyttelyn kuvista painokelpoiset versiot."],
	["12.55", "Rajasin kuvat arkin kokoon. Teen jokaisesta erillisen tiedoston."],
];
const noop = () => {};
const phone = () => matchMedia("(max-width:800px)").matches;
type ShellProps = Props & { children: ReactNode };

function Administration({
	children,
	close,
	explain,
}: {
	children: ReactNode;
	close: () => void;
	explain: () => void;
}) {
	const [query, search] = useState("");
	const input = useRef<HTMLInputElement>(null);
	const sections = [
		{ id: "tila", label: "Palvelimen tila", icon: "clock" },
		...shownSettingsSections().filter((row) => row.admin),
	].map((row) => (row.id === "palvelin" ? { ...row, label: "Yleiset" } : row));
	return (
		<div className="ah-settings-layer">
			<section className="ah-account-settings s-page s-server-area detail">
				<span className="s-bell">
					<StatusBell />
				</span>
				<ControlButton
					data-testid="settings-close"
					className="s-close"
					size="row"
					variant="quiet"
					presentation="icon"
					aria-label="Sulje ylläpito"
					onPress={close}
				>
					<Icon name="cross" />
				</ControlButton>
				<nav className="s-nav" aria-label="Palvelimen ylläpito">
					<ControlButton
						className="s-own-back"
						variant="quiet"
						size="row"
						presentation="back"
						onPress={close}
					>
						<Icon name="back" />
						Takaisin keskusteluun
					</ControlButton>
					<h1>Palvelimen ylläpito</h1>
					<p className="s-desc">Koskee kaikkia palvelimen käyttäjiä</p>
					<SettingsSearchField
						inputRef={input}
						query={query}
						hits={[]}
						selected={0}
						onQuery={search}
						onKeyDown={(e) => {
							if (e.key === "Escape") search("");
						}}
					/>
					<div className="s-server-links">
						{sections
							.filter((row) =>
								row.label
									.toLocaleLowerCase()
									.includes(query.toLocaleLowerCase()),
							)
							.map((row) => (
								<button
									key={row.id}
									className="s-nav-i"
									aria-current={row.id === "tila" ? "page" : undefined}
									onClick={
										row.id === "tila"
											? () => {
													search("");
													document
														.querySelector(".s-main")
														?.scrollIntoView({ block: "nearest" });
												}
											: explain
									}
								>
									<Icon name={row.icon} />
									{row.label}
								</button>
							))}
					</div>
				</nav>
				<div className="s-main" data-settings-page="tila">
					<h2>Palvelimen tila</h2>
					{children}
				</div>
			</section>
		</div>
	);
}

function Talk({
	s,
	set,
	children,
	explain,
}: ShellProps & { explain: () => void }) {
	const { offline, alert } = facts(s);
	const send = () => {
		if (!offline && s.draft.trim())
			set({ sent: [...s.sent, s.draft], draft: "" });
	};
	const showDetails = () => set({ open: true });
	const ended = s.stopped || s.at === "limit";
	const items = messages.map(([time, text], i) => ({
		id: `m${i}`,
		kind: i % 2 ? "assistant" : "user",
		content:
			i % 2 ? (
				<AgentTurn
					steps={[
						{
							kind: "text",
							key: `reply${i}`,
							text,
							node: text,
							at: new Date(`2026-01-15T${time.replace(".", ":")}:00`).getTime(),
						},
					]}
				/>
			) : (
				<UserMessage
					time={time}
					sourceText={text}
					onCopy={() => set({ copy: text })}
				>
					{text}
				</UserMessage>
			),
	}));
	if (s.v === 3 && s.at !== "normal")
		items.push({ id: "situation", kind: "notice", content: children });
	s.sent.forEach((text, i) =>
		items.push({
			id: `sent${i}`,
			kind: "user",
			content: (
				<UserMessage sourceText={text} onCopy={() => set({ copy: text })}>
					{text}
				</UserMessage>
			),
		}),
	);
	useLayoutEffect(() => {
		const pane = document.querySelector(".ah-conversation-stream");
		if (!pane) return;
		pane.scrollTop = pane.scrollHeight;
		if (s.v === 3 && !s.sent.length)
			pane.querySelector(".situation")?.scrollIntoView({ block: "start" });
	}, [s.v, s.at, s.sent.length, s.admin]);
	return (
		<ConversationFrame>
			<AgentHeader
				title={title}
				workspaceLabel="kevätnäyttely"
				workspaceHref="/workspaces/kevat"
				activityLabel={
					offline
						? "Työn tila ei tiedossa"
						: ended
							? "Pysähtyi"
							: "Työskentelee"
				}
				activityKind={offline || ended ? "neutral" : "working"}
				controlLabel=""
				detailsExpanded={false}
				onToggleDetails={explain}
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
			<ConversationStream label={title}>
				<ConversationTimeline
					state="ready"
					onJumpToLatest={() => {
						const e = document.querySelector(".ah-conversation-stream");
						if (e) e.scrollTop = e.scrollHeight;
					}}
					items={items}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
				{s.v === 1 && <div className="at-field">{children}</div>}
				{s.v === 2 && s.at !== "normal" && !s.open && (
					<button
						id={phone() ? "sign" : undefined}
						className="prompt"
						onClick={showDetails}
					>
						{offline
							? "Luonnos säilyy. Tarkista yhteys"
							: s.at === "limit"
								? "Työn muistiraja tuli vastaan. Katso tiedot"
								: alert
									? "Odota ennen uutta isoa työtä. Katso syy"
									: facts(s).title + " · Näytä tiedot"}
					</button>
				)}
				<div className="ah-composer-hold">
					<Composer
						value={s.draft}
						onChange={(draft) => set({ draft })}
						activity="idle"
						selectedWorkingMode="steer"
						onModeChange={noop}
						onSendNow={send}
						onSteer={send}
						onFollowUp={send}
						availability={
							offline
								? { state: "disabled", reason: "Yhteys puuttuu." }
								: undefined
						}
						editorAvailability={{ state: "enabled" }}
						idlePlaceholder="Kirjoita viesti"
					/>
				</div>
			</div>
		</ConversationFrame>
	);
}

export function Shell({ s, set, children }: ShellProps) {
	const [mobile, resize] = useState(phone);
	const [collapsed, fold] = useState(false);
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const [toast, say] = useState("");
	const explain = () =>
		say("Tässä kokeilussa voit tarkastella palvelimen tilaa.");
	const page = s.admin && s.v === 1 && !s.talk;
	const { offline, alert, title: status, stamp } = facts(s);
	const close = () =>
		set({ talk: true, detail: false, open: false, copy: undefined });
	const dismissDrawer = () =>
		document
			.querySelector<HTMLButtonElement>(
				".ah-mobile-open [data-testid=close-navigation]",
			)
			?.click();
	const admin = () => {
		dismissDrawer();
		set({ talk: false, detail: false });
	};
	useEffect(() => {
		if (!toast) return;
		const t = setTimeout(() => say(""), 2200);
		return () => clearTimeout(t);
	}, [toast]);
	useEffect(() => {
		const change = () => resize(phone());
		const escape = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				if (s.copy) set({ copy: undefined });
				else if (s.open) set({ open: false });
				else if (page) close();
			}
		};
		const local = (e: MouseEvent) => {
			if (!(e.target instanceof Element)) return;
			const reply = e.target
				.closest("[data-testid=message-copy]")
				?.closest(".ah-turn-reply");
			if (reply) {
				e.stopPropagation();
				set({ copy: reply.querySelector(".ah-prose")?.textContent ?? "" });
				return;
			}
			const a = e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			if (a.getAttribute("href") === "/c/2") {
				close();
				dismissDrawer();
			} else explain();
		};
		addEventListener("resize", change);
		document.addEventListener("click", local, true);
		document.addEventListener("keydown", escape);
		return () => {
			removeEventListener("resize", change);
			document.removeEventListener("click", local, true);
			document.removeEventListener("keydown", escape);
		};
	}, [page, s.open, s.copy]);
	const rows = topics.map(([name, ws], i) => ({
		agentId: String(i),
		href: `/c/${i}`,
		title: name,
		workspaceId: ws,
		workspaceName: ws,
		detail: ws,
		controlLabel: "",
		activity:
			i < 2
				? "waiting"
				: i === 2 && !offline && !s.stopped && s.at !== "limit"
					? "working"
					: "idle",
		activityLabel:
			i < 2
				? "Odottaa sinua"
				: i === 2
					? offline
						? "Ei tietoa"
						: s.stopped || s.at === "limit"
							? "Pysähtyi"
							: "Työskentelee"
					: "Hiljainen",
		changedAt: Date.now() - [6, 34, 2, 70, 100, 1500, 2800, 3200][i] * 60000,
		selected: i === 2 && !page,
	}));
	const sign = (id: string) => (
		<button
			id={id}
			className="sign"
			data-alert={alert || offline || s.at === "disk" || undefined}
			aria-label={`Palvelin · ${status} · ${stamp}`}
			aria-expanded={s.open}
			onClick={() => {
				dismissDrawer();
				set({ open: !s.open });
			}}
		>
			<Icon name="server" />
			{!collapsed && (
				<span>
					{alert
						? "Muisti vähissä"
						: offline
							? "Yhteys poikki"
							: s.at === "disk"
								? "Levy täyttyy"
								: "Palvelin"}
				</span>
			)}
		</button>
	);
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
					...(s.v === 1 && s.admin
						? [
								{
									id: "server",
									label: "Palvelimen ylläpito",
									icon: <Icon name="server" />,
								},
							]
						: []),
				]}
				onAction={(id) => (id === "server" ? admin() : explain())}
			/>
			{s.v === 2 && sign(mobile && s.at !== "normal" ? "drawer-sign" : "sign")}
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
			newShellPlaces={Object.entries(spaces).map(([id, label]) => ({
				id,
				label,
				shortLabel: label,
				testId: "place-" + id,
				icon: placeIcon(id),
				onOpen: explain,
			}))}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.slice(0, 2)}
					running={rows.filter((row) => row.activity === "working")}
					quiet={
						<QuietSection
							rows={rows.filter((row) => row.activity === "idle")}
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
	return (
		<MemoryRouter>
			<StatusBellProvider items={[]}>
				<AppShell
					mobileTitle={title}
					navigationBadge={2}
					rail={rail}
					main={
						page ? (
							<Administration close={close} explain={explain}>
								{children}
							</Administration>
						) : (
							<div className="ah-state">
								<Talk s={s} set={set} explain={explain}>
									{children}
								</Talk>
							</div>
						)
					}
				/>
				{s.v === 2 && s.open && (
					<section className="flyout" aria-label="Palvelimen tila">
						<div className="line">
							<strong>Palvelin</strong>
							<ControlButton
								size="row"
								variant="quiet"
								aria-label="Sulje tiedot"
								onPress={() => set({ open: false })}
							>
								<Icon name="cross" />
							</ControlButton>
						</div>
						{children}
					</section>
				)}
				{s.copy && (
					<div className="flyout">
						<label>
							Kopioi valittu teksti
							<textarea
								readOnly
								autoFocus
								onFocus={(e) => e.target.select()}
								value={s.copy}
							/>
						</label>
						<button onClick={() => set({ copy: undefined })}>Sulje</button>
					</div>
				)}
				{toast && (
					<div className="hint" role="status">
						{toast}
					</div>
				)}
			</StatusBellProvider>
		</MemoryRouter>
	);
}
