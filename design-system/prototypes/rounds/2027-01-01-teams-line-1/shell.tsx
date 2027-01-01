import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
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
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import "../../../../web/src/app/composerStack.css";
import {
	PermissionLine,
	type PermissionDecision,
} from "../../../../web/src/components/PermissionQuestion";
const title = "Avajaisten aikataulu";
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
const phone = () => matchMedia("(max-width:800px)").matches;
type Props = {
	children: ReactNode;
	prompt: string;
	action: string;
	decision?: PermissionDecision | "stop";
	hint: (text: string) => void;
	settings: () => void;
	admin: () => void;
};
function Talk({ prompt, action, decision, hint, children }: Props) {
	const say = () => hint("Tässä kokeillaan Teams-viestin hyväksymistä.");
	const copy = () => hint("Leikepöytä ei ole käytössä tässä kokeilussa.");
	const [message, change] = useState("");
	const [sent, add] = useState<string[]>([]);
	const send = () => {
		if (message.trim()) {
			add([...sent, message]);
			change("");
		}
	};
	useLayoutEffect(() => {
		const pane = document.querySelector(".ah-conversation-stream");
		if (pane) pane.scrollTop = pane.scrollHeight;
	}, [sent, decision, prompt]);
	return (
		<ConversationFrame>
			<AgentHeader
				title={title}
				workspaceLabel="kevätnäyttely"
				workspaceHref="/workspaces/kevat"
				activityLabel={decision ? "Hiljainen" : "Odottaa lupaasi"}
				activityKind={decision ? "idle" : "waiting"}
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
					onJumpToLatest={say}
					items={[
						{
							id: "ask",
							kind: "user",
							content: (
								<UserMessage
									time="12.46"
									sourceText="Milloin saamme avaimet näyttelytilaan?"
									onCopy={copy}
								/>
							),
						},
						{
							id: "reply",
							kind: "assistant",
							content: (
								<AgentTurn
									steps={[
										{
											kind: "text",
											key: "reply",
											text: "Perjantaina klo 14.",
											node: "Perjantaina klo 14. Sali on silloin tyhjä, ja ripustuksen voi aloittaa heti.",
											at: new Date().setHours(12, 48),
										},
									]}
								/>
							),
						},
						{
							id: "request",
							kind: "user",
							content: (
								<UserMessage time="12.49" sourceText={prompt} onCopy={copy} />
							),
						},
						{
							id: "line",
							kind: "assistant",
							content:
								decision === "stop" ? (
									<p>Keskeytit työn.</p>
								) : (
									<PermissionLine action={action} decision={decision} />
								),
						},
						...sent.map((text, i) => ({
							id: `sent${i}`,
							kind: "user" as const,
							content: (
								<UserMessage time="12.50" sourceText={text} onCopy={copy}>
									{text}
								</UserMessage>
							),
						})),
					]}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
				{decision ? (
					<div className="ah-composer-hold">
						<Composer
							attachmentAccept={null}
							value={message}
							onChange={change}
							activity="idle"
							onSendNow={send}
							onSteer={send}
							onFollowUp={send}
							onInterrupt={say}
							selectedWorkingMode="steer"
							onModeChange={say}
						/>
					</div>
				) : (
					children
				)}
			</div>
		</ConversationFrame>
	);
}
export function Shell(props: Props) {
	const [mobile, resize] = useState(phone);
	const [folded, fold] = useState<boolean>();
	const [small, narrow] = useState(innerWidth < 1050);
	const collapsed = folded ?? (small && !mobile);
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const explain = () =>
		props.hint("Tässä kokeillaan Teams-viestin hyväksymistä.");
	useEffect(() => {
		const change = () => {
			resize(phone());
			narrow(innerWidth < 1050);
		};
		const local = (e: MouseEvent) => {
			const a = e.target instanceof Element && e.target.closest("a");
			if (
				e.target instanceof Element &&
				e.target.closest('[data-testid="skip-content"]')
			) {
				e.preventDefault();
				e.stopPropagation();
				document.getElementById("main")?.focus();
				return;
			}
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
	const waiting = !props.decision;
	const rows = topics.map(([name, ws], i) => {
		const activity =
			i === 1 || (i === 0 && waiting)
				? "waiting"
				: i === 2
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
				triggerLabel="Tilivalikko, Anna"
				triggerTestId="account-menu-trigger"
				triggerPresentation="account"
				trigger={
					<span className="ah-account-trigger">
						<span className="ah-account-presentation">
							<span className="ah-account-avatar">A</span>
							<strong className="ah-rail-identity">Anna</strong>
						</span>
					</span>
				}
				popoverClassName="ah-account-menu"
				placement="top start"
				items={[
					{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> },
				]}
				onAction={props.settings}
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
				onOpen: id === "server" ? () => props.admin() : explain,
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
						<div className="ah-state">
							<Talk {...props} />
						</div>
					}
				/>
			</StatusBellProvider>
		</MemoryRouter>
	);
}
