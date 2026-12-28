import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import {
	AgentHeader,
	AppShell,
	NowSections,
	WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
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
import "../../../../web/src/app/composerStack.css";
import { facts, type Props } from "./model";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import "../../../../web/src/components/ServerBrowser.css";

const title = "Kuvien käsittely";
const spaces = {
	spaces: "Työtilat",
	shares: "Tuotokset",
	schedules: "Ajastukset",
	browser: "Selain",
	resources: "Käytössä",
	search: "Haku",
	server: "Palvelin",
};
const topics = [
	["Kutsu avajaisiin", "kevätnäyttely"],
	["Luonnos jäsenkirjeestä", "yhdistys"],
	[title, "kevätnäyttely"],
	["Näyttelyluettelo", "kevätnäyttely"],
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

function Talk({ s, set, explain }: Props & { explain: () => void }) {
	const { offline, alert } = facts(s);
	const send = () => {
		if (!offline && s.draft.trim())
			set({ sent: [...s.sent, s.draft], draft: "" });
	};
	const showDetails = () => set({ open: true, rank: s.tick });
	const ended = s.stopped.includes(3412) || s.at === "limit";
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
	}, [s.v, s.at, s.sent.length, s.admin]);
	return (
		<ConversationFrame>
			<AgentHeader
				guideControl={
					phone() && (
						<button
							className="phone-status"
							aria-label={`Palvelin${alert ? `, varoitus: ${facts(s).title}` : ""}`}
							onClick={showDetails}
						>
							Palvelin
							{alert && <span className="alarm-dot" />}
						</button>
					)
				}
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
				{s.stopped.length > 0 && (
					<div className="at-field" role="status">
						{s.stopped.includes(3412)
							? "Painokuvien teko pysäytettiin. Agentti sai tiedon."
							: "Pysäytys vahvistettiin."}
					</div>
				)}
				{(alert || ["back", "missing", "limit"].includes(s.at)) && !s.open && (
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
	const [folded, fold] = useState<boolean>();
	const collapsed =
		folded ??
		(s.open &&
			!mobile &&
			(s.v === 3 ||
				(s.v === 2 && !s.glance) ||
				matchMedia("(max-width:1100px)").matches));
	const [total, measure] = useState(0);
	const beside = s.v === 3 && s.open;
	const fits = total >= 922 && !mobile;
	const expanded = !fits || (!s.glance && s.width < 560);
	const max = Math.max(320, total - 362);
	const changeWidth = (w: number) => {
		const width = Math.max(320, Math.min(w, max));
		set({ width, glance: width < 560 });
	};
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const [toast, say] = useState("");
	const explain = () =>
		say("Tässä kokeilussa voit tarkastella palvelimen tilaa.");
	const page = s.open && !beside;
	const { offline, alert, title: status } = facts(s);
	const close = () =>
		set({
			open: false,
			terminal: false,
			selected: undefined,
			confirm: undefined,
			copy: undefined,
		});
	const dismissDrawer = () =>
		document
			.querySelector<HTMLButtonElement>(
				".ah-mobile-open [data-testid=close-navigation]",
			)
			?.click();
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
				else if (s.confirm) set({ confirm: undefined });
				else if (s.terminal) set({ terminal: false });
				else if (s.selected) set({ selected: undefined });
				else if (s.open) close();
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
	}, [page, s.open, s.copy, s.confirm, s.terminal, s.selected]);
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
				: !offline &&
						((i === 2 && !s.stopped.includes(3412) && s.at !== "limit") ||
							(i === 3 && !s.stopped.includes(4120)))
					? "working"
					: "idle",
		activityLabel:
			i < 2
				? "Odottaa sinua"
				: i === 2 || i === 3
					? offline
						? "Ei tietoa"
						: (
									i === 2
										? s.stopped.includes(3412) || s.at === "limit"
										: s.stopped.includes(4120)
								)
							? "Pysähtyi"
							: "Työskentelee"
					: "Hiljainen",
		changedAt: Date.now() - [6, 34, 2, 70, 100, 1500, 2800, 3200][i] * 60000,
		selected: i === 2 && !page,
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
				icon:
					id === "server" ? (
						<>
							<Icon name="server" />
							{alert && <span className="alarm-dot" />}
						</>
					) : (
						placeIcon(id)
					),
				said:
					id === "server"
						? `Palvelin${alert ? `, varoitus: ${status}` : ""}`
						: label,
				stateText: id === "server" && alert ? "Varoitus" : undefined,
				onOpen:
					id === "server"
						? () => (s.open ? close() : set({ open: true, rank: s.tick }))
						: explain,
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
					mobileTitle={s.open ? "Palvelin" : title}
					navigationBadge={2}
					rail={rail}
					main={
						<>
							<ViewSplit
								open={beside}
								expanded={expanded}
								min={320}
								max={max}
								width={Math.min(max, s.width)}
								onMeasure={measure}
								measureWhenClosed
								onResize={changeWidth}
								onReset={() => changeWidth(410)}
								onShowConversation={() => (fits ? changeWidth(410) : close())}
								panel={
									beside && (
										<section className="ah-view-pane">
											<div className="sb-bar">
												<h2 className="sb-bar-title">
													<Icon name="server" />
													<span>Palvelin</span>
													{alert && (
														<span
															className="alarm-dot"
															role="img"
															aria-label="Varoitus"
														/>
													)}
												</h2>
												<span className="reading-time">
													{offline ? "Viimeksi " : ""}
													{facts(s).stamp}
												</span>
												<div className="sb-bar-end">
													{fits && (
														<ControlButton
															size="row"
															variant="quiet"
															data-testid="expand-view"
															aria-label={
																expanded
																	? "Näytä keskustelu"
																	: "Levennä paneeli"
															}
															onPress={() =>
																expanded
																	? changeWidth(410)
																	: set({ glance: false, width: 410 })
															}
														>
															<Icon name={expanded ? "forward" : "back"} />
														</ControlButton>
													)}
													<ControlButton
														size="row"
														variant="quiet"
														data-testid="close-view"
														aria-label="Palaa keskusteluun"
														onPress={close}
													>
														<Icon name="cross" />
													</ControlButton>
												</div>
											</div>
											<div className={s.glance ? "summary" : "board"}>
												{children}
											</div>
										</section>
									)
								}
							>
								<div className="ah-state" hidden={page}>
									<Talk s={s} set={set} explain={explain} />
								</div>
							</ViewSplit>
							{page && (
								<div className={s.glance ? "summary" : "board"}>{children}</div>
							)}
						</>
					}
				/>

				{s.copy && (
					<div className="copy-text">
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
					<div className="inline-hint" role="status">
						{toast}
					</div>
				)}
			</StatusBellProvider>
		</MemoryRouter>
	);
}
