import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { MemoryRouter } from "react-router";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import {
	Composer,
	ConversationTimeline,
	UserMessage,
} from "../../../../web/src/components/Conversation";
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
import { OpenQuestionsNotice } from "../../../../web/src/components/OpenQuestions";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import "../../../../web/src/app/composerStack.css";
import { type Props, questionsOf } from "./model";

// The shell of 2026-12-28-server-resources-3, with the open questions' panel
// in the place production gives it: beside the conversation, over it when the
// window is narrow.
const title = "Kutsu avajaisiin";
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
	[title, "kevätnäyttely"],
	["Luonnos jäsenkirjeestä", "yhdistys"],
	["Kuvien käsittely", "kevätnäyttely"],
	["Näyttelyluettelo", "kevätnäyttely"],
	["Kokouksen muistio", "yhdistys"],
	["Painon tarjous", "kevätnäyttely"],
	["Syyskauden kulut", "yhdistys"],
	["Tarjoilun ostoslista", "kevätnäyttely"],
];
const messages = [
	["12.46", "Valmistele avajaisten kutsu ja kuvat painoa varten."],
	[
		"12.55",
		"Rajasin kuvat A4-kokoon ja tein kutsusta kaksi luonnosta. Jokainen kuva on nyt erillisenä tiedostona.",
	],
	["12.58", "Hyvä. Jätä kuvan ympärille sentin reuna."],
	[
		"13.04",
		"Reuna on lisätty. Kirjasin avoimeksi kysymykseksi sen, mihin tarvitsen päätöksesi, ja jatkan sillä aikaa kuvatekstejä.",
	],
];
const noop = () => {};
const phone = () => matchMedia("(max-width:800px)").matches;
type ShellProps = Props & { children: ReactNode };

function Talk({ s, set }: Props) {
	const say = () => set({ hint: "Tässä kokeillaan vain kysymyksen korttia." });
	const send = () => {
		if (s.message.trim()) set({ sent: [...s.sent, s.message], message: "" });
	};
	const said = [...messages, ...s.sent.map((text) => ["13.10", text])];
	const list = questionsOf(s);
	useLayoutEffect(() => {
		const pane = document.querySelector(".ah-conversation-stream");
		if (pane) pane.scrollTop = pane.scrollHeight;
	}, [s.v, s.at, s.sent.length, s.open]);
	return (
		<ConversationFrame>
			<AgentHeader
				title={title}
				workspaceLabel="kevätnäyttely"
				workspaceHref="/workspaces/kevat"
				activityLabel="Työskentelee"
				activityKind="working"
				controlLabel=""
				detailsExpanded={false}
				onToggleDetails={say}
				modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
				editorControl={
					<ControlButton
						size="row"
						variant="quiet"
						className="ah-editor-toggle"
						aria-label="Editori"
						onPress={say}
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
						onPress={say}
					>
						<Icon name="terminal" />
					</ControlButton>
				}
			/>
			<ConversationStream label={title}>
				<ConversationTimeline
					state="ready"
					onJumpToLatest={noop}
					items={said.map(([time, text], i) => ({
						id: `m${i}`,
						kind: i % 2 && i < messages.length ? "assistant" : "user",
						content:
							i % 2 && i < messages.length ? (
								<AgentTurn
									steps={[
										{
											kind: "text",
											key: `reply${i}`,
											text,
											node: text,
											at: new Date(
												`2026-01-15T${time.replace(".", ":")}:00`,
											).getTime(),
										},
									]}
								/>
							) : (
								<UserMessage time={time} sourceText={text} onCopy={say}>
									{text}
								</UserMessage>
							),
					}))}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
				<div className="ah-composer-hold">
					<Composer
						value={s.message}
						onChange={(message) => set({ message })}
						activity="idle"
						selectedWorkingMode="steer"
						onModeChange={noop}
						onSendNow={send}
						onSteer={send}
						onFollowUp={send}
						editorAvailability={{ state: "enabled" }}
						idlePlaceholder="Kirjoita viesti"
						beforeField={
							<OpenQuestionsNotice
								questions={list.map((q) => ({
									id: q.id,
									text: q.text,
									source: "agent",
									pendingAnswer: s.answers[q.id],
								}))}
								pressed={s.open}
								keepClose
								onToggle={() => set({ open: !s.open, page: undefined })}
							/>
						}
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
		(s.open && !mobile && matchMedia("(max-width:1100px)").matches);
	const [total, measure] = useState(0);
	const [width, setWidth] = useState(420);
	const [wide, widen] = useState(false);
	const fits = total >= 780 && !mobile;
	const max = Math.max(320, total - 362);
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const explain = () =>
		set({ hint: "Tässä kokeillaan vain kysymyksen korttia." });
	const close = () => {
		set({ open: false, page: undefined });
		requestAnimationFrame(() =>
			document
				.querySelector<HTMLElement>("[data-testid=open-questions-notice]")
				?.focus({ preventScroll: true }),
		);
	};
	useEffect(() => {
		const change = () => resize(phone());
		const local = (e: MouseEvent) => {
			const a = e.target instanceof Element && e.target.closest("a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			explain();
		};
		addEventListener("resize", change);
		document.addEventListener("click", local, true);
		return () => {
			removeEventListener("resize", change);
			document.removeEventListener("click", local, true);
		};
	}, []);
	const waiting = questionsOf(s).some((q) => s.answers[q.id] === undefined);
	const rows = topics.map(([name, ws], i) => {
		const activity =
			i === 1 || (i === 0 && waiting)
				? "waiting"
				: i === 0 || i === 2
					? "working"
					: "idle";
		return {
			agentId: String(i),
			href: `/c/${i}`,
			title: name,
			workspaceId: ws,
			workspaceName: ws,
			detail: ws,
			controlLabel: "",
			activity,
			activityLabel: {
				waiting: "Odottaa sinua",
				working: "Työskentelee",
				idle: "Hiljainen",
			}[activity],
			changedAt: Date.now() - [6, 34, 2, 70, 100, 1500, 2800, 3200][i] * 60000,
			selected: i === 0,
		};
	});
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
				testId: `place-${id}`,
				icon: id === "server" ? <Icon name="server" /> : placeIcon(id),
				said: label,
				onOpen: explain,
			}))}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.filter((row) => row.activity === "waiting")}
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
					navigationBadge={waiting ? 2 : 1}
					rail={rail}
					main={
						<ViewSplit
							open={s.open}
							expanded={!fits || wide}
							min={320}
							max={max}
							width={Math.min(max, width)}
							onMeasure={measure}
							measureWhenClosed
							onResize={(w) => setWidth(Math.max(320, Math.min(w, max)))}
							onReset={() => setWidth(420)}
							onShowConversation={() => (fits ? widen(false) : close())}
							panel={
								s.open && (
									<section
										className="ah-view-pane"
										data-testid="open-questions-panel"
										aria-label="Avoimet kysymykset"
										onKeyDown={(e) => {
											if (e.key !== "Escape" || e.defaultPrevented) return;
											e.preventDefault();
											close();
										}}
									>
										<ViewHeader
											mark={<Icon name="question" />}
											title="Avoimet kysymykset"
											expanded={!fits || wide}
											onToggleExpanded={() => (fits ? widen(!wide) : close())}
											onClose={close}
											closeLabel="Sulje"
										/>
										<div className="ah-question-panel-body">{children}</div>
									</section>
								)
							}
						>
							<div className="ah-state">
								<Talk s={s} set={set} />
							</div>
						</ViewSplit>
					}
				/>
			</StatusBellProvider>
		</MemoryRouter>
	);
}
