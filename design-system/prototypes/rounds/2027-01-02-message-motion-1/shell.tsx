import { useEffect, useLayoutEffect, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { MemoryRouter } from "react-router";
import { AgentTurn, type TurnStep } from "../../../../web/src/components/AgentTurn";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { ConversationTimeline, ToolRow, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewOfferCard } from "../../../../web/src/components/ViewOffer";
import { splitAttachments } from "../../../../web/src/components/AttachmentChips";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/NewConversationTools.css";
import { motion, note } from "./motion";
import { restore, type Scene, send, set, space, stop, title, type Turn } from "./story";

const places = {
	spaces: "Työtilat",
	shares: "Tuotokset",
	schedules: "Ajastukset",
	browser: "Selain",
	resources: "Käytössä",
	search: "Haku",
	server: "Palvelin",
};
const label = { waiting: "Odottaa sinua", working: "Työskentelee", idle: "Hiljainen" };
const others = [
	["Ruokalista viikolle", "koti", "waiting", 6],
	["Kirjahyllyn mitat", "koti", "idle", 50],
	["Kuvien nimeäminen", space, "idle", 1500],
	["Talkoiden muistilista", "yhdistys", "idle", 2900],
] as const;
const tools = [
	["Lue", "ohjelma.md", "Lue ohjelma.md"],
	["Kirjoita", "sivu/index.html", "Kirjoita sivu/index.html"],
	["Lue", "kartta.geojson", "Lue kartta.geojson"],
] as const;
const view = {
	view_id: "vabcdefghijklmnopqrstuvwxyz",
	title: "Metsäretken ohjelma",
	entry: "index.html",
	files: 3,
	bytes: 48200,
	created_at: "2027-01-09T07:50:00Z",
	conversation_id: "pi:11111111-1111-4111-8111-111111111111",
};
type Explain = { explain: () => void };

function Agent({ t, explain }: { t: Turn } & Explain) {
	const steps: TurnStep[] = tools.slice(0, t.tools).map(([name, target], i) => ({
		kind: "tool",
		key: `tool${i}`,
		node: (
			<div className="ah-ordered-blocks">
				<ToolRow name={name} targetText={target} statusLabel="Valmis" state="succeeded" expanded={false} onToggle={explain} />
			</div>
		),
	}));
	if (t.card)
		steps.push({
			kind: "attachment",
			key: "card",
			node: (
				<div className="ah-offer-row">
					<ViewOfferCard view={view} onToggle={explain} onOpenTab={explain} />
				</div>
			),
		});
	if (t.text)
		steps.push({
			kind: "text",
			key: "text",
			text: t.text,
			at: t.ended,
			node: t.text.split("\n\n").map((p, i) => <p key={`p${i + 1}`}>{p}</p>),
		});
	const busy = t.state === "working" || t.state === "stopping";
	return (
		<AgentTurn
			steps={steps}
			startedAt={t.began}
			working={busy}
			stopped={t.state === "stopped" ? { at: t.ended } : undefined}
			workPreview={t.tools ? { kind: "command", name: tools[t.tools - 1][0], command: tools[t.tools - 1][2] } : undefined}
		/>
	);
}

export function Talk({ s, explain }: { s: Scene } & Explain) {
	const [details, toggle] = useState(false);
	const live = s.msgs.at(-1);
	const turn = live?.who === "agent" && (live.state === "working" || live.state === "stopping") ? live : undefined;
	const activity = turn ? "working" : "idle";
	// Read while the draft is still in the field; the send empties it at once.
	useLayoutEffect(() => {
		if (s.draft) note();
	}, [s.draft]);
	useEffect(() => {
		const pane = document.querySelector<HTMLElement>(".product .ah-conversation-stream");
		if (!pane) return;
		// Only the reader's own scrolling lets go of the end.
		let own = 0;
		const touch = () => {
			own = performance.now();
		};
		const scroll = () => {
			const end = endOf(pane) - pane.scrollTop < 40;
			if (end !== motionFollow() && (end || performance.now() - own < 800)) set({ follow: end });
		};
		const events = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
		for (const e of events) pane.addEventListener(e, touch, { passive: true });
		pane.addEventListener("scroll", scroll, { passive: true });
		return () => {
			for (const e of events) pane.removeEventListener(e, touch);
			pane.removeEventListener("scroll", scroll);
		};
	}, []);
	follow = s.follow;
	const send2 = (how?: "steer" | "follow_up") => (text?: string) => send(how, text ?? s.draft);
	return (
		<ConversationFrame view="opened">
			<AgentHeader
				title={title}
				workspaceLabel={space}
				workspaceHref="/workspaces/retki"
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
				terminal={
					<ControlButton size="row" variant="quiet" className="ah-topbar-icon ah-terminal-toggle" aria-label="Pääte" onPress={explain}>
						<Icon name="terminal" />
					</ControlButton>
				}
			/>
			<ConversationStream label={title}>
				<ConversationTimeline
					state="ready"
					showJumpToLatest={!s.follow}
					latestWorking={!!turn}
					latestDuration=""
					onJumpToLatest={() => set({ follow: true })}
					items={s.msgs.map((m) => ({
						id: String(m.id),
						kind: m.who === "me" ? "user" : "assistant",
						content:
							m.who === "me" ? (
								<UserMessage at={{ ms: m.at }} sourceText={m.text} onCopy={explain}>
									<div className="mm-said">{splitAttachments(m.text).text}</div>
								</UserMessage>
							) : (
								<Agent t={m} explain={explain} />
							),
					}))}
				/>
			</ConversationStream>
			<div className="ah-composer-stack">
				<div className="ah-composer-hold">
					<Composer
						value={s.draft}
						onChange={(draft) => set({ draft })}
						csrf="example"
						activity={activity}
						queue={{ steering: s.steer, followUp: s.queue }}
						onRestoreQueue={restore}
						onSendNow={send2()}
						onSteer={send2("steer")}
						onFollowUp={send2("follow_up")}
						onInterrupt={stop}
						stopState={turn?.state === "stopping" ? "pending" : undefined}
						selectedWorkingMode={s.mode}
						onModeChange={(mode) => set({ mode })}
						modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
						sources={
							{
								commands: async () => ({ commands: [] }),
								files: async () => ({ files: [], matched: 0, truncated: false }),
								tree: async () => ({ folders: [], changed: 0, truncated: false }),
								workspaceName: space,
							} as never
						}
					/>
				</div>
			</div>
		</ConversationFrame>
	);
}
let follow = true;
const motionFollow = () => follow;
motion.pin = () => {
	if (!follow) return;
	const pane = document.querySelector<HTMLElement>(".product .ah-conversation-stream");
	if (pane) pane.scrollTop = endOf(pane);
};
/** The end by layout: scrollHeight also counts what rises from below it. */
function endOf(pane: HTMLElement) {
	const list = pane.querySelector<HTMLElement>(".ah-timeline")!;
	return list.offsetTop + list.offsetHeight + Number.parseFloat(getComputedStyle(pane).paddingBottom) - pane.clientHeight;
}

const icon = (name: string) => ({
	name,
	glyph: { letters: name.slice(0, 2).toUpperCase(), hue: { koti: 3, retki: 1, yhdistys: 4 }[name] ?? 2 },
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
export function Shell({ s, width, explain }: { s: Scene; width: number } & Explain) {
	const mobile = width <= 800;
	const [folded, fold] = useState(width < 1000);
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const collapsed = !mobile && folded;
	const live = s.msgs.at(-1);
	const busy = live?.who === "agent" && (live.state === "working" || live.state === "stopping");
	const rows = [[title, space, busy ? "working" : "idle", 1] as const, ...others].map(([name, where, activity, minutes], i) => ({
		agentId: String(i),
		href: `/c/${i}`,
		title: name,
		workspaceId: where,
		workspaceName: where,
		workspaceIcon: icon(where),
		detail: "",
		controlLabel: "",
		activity,
		activityLabel: label[activity],
		changedAt: Date.now() - minutes * 60000,
		selected: !i,
	}));
	useEffect(() => {
		function click(e: MouseEvent) {
			const a = e.target instanceof Element && e.target.closest(".product a");
			if (!a) return;
			e.preventDefault();
			e.stopPropagation();
			if (a.getAttribute("href") === "#main") document.getElementById("main")?.focus();
			else explain();
		}
		document.addEventListener("click", click, true);
		return () => document.removeEventListener("click", click, true);
	}, [explain]);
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
						items={[{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> }]}
						onAction={explain}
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
							choice={{ workspace, sort: "newest", onWorkspace: filter, onSort: explain }}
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
			<UNSAFE_PortalProvider getContainer={() => document.querySelector<HTMLElement>(".product")}>
				<StatusBellProvider items={[]}>
					<AppShell
						mobileTitle={title}
						navigationBadge={1}
						newShellPlus={{ onPress: explain, unsent: false }}
						rail={rail}
						main={
							<div className="ah-state">
								<Talk s={s} explain={explain} />
							</div>
						}
					/>
				</StatusBellProvider>
			</UNSAFE_PortalProvider>
		</MemoryRouter>
	);
}
