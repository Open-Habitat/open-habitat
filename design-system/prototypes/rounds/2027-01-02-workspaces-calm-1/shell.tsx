// The production shell around the page: the rail, the sidebar with its
// conversations, the phone's header, and the conversation a line leads to.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import type { RailProjection } from "../../../../web/src/app/railNow";
import { WorkspacePage } from "../../../../web/src/app/WorkspacePage";
import { WorkspaceArchiveLink, WorkspacesPage } from "../../../../web/src/app/WorkspacesPage";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { ArchivedFoot } from "../../../../web/src/components/ConversationArchive";
import { ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/NewConversationTools.css";
import { serve, snapshotOf, type Space, type Talk } from "./data";
import { CalmPage } from "./lists";
import { type Act, type Scene, startPath, talkHref, waits } from "./model";
import { OwnPage } from "./own";
import { iconOf } from "./parts";

const places = { spaces: "Työtilat", shares: "Tuotokset", schedules: "Ajastukset", browser: "Selain", resources: "Käytössä", search: "Haku" };
type Props = { s: Scene; set: (patch: Partial<Scene>) => void; width: number };

function Conversation({ a, w, t }: { a: Act; w: Space; t?: Talk }) {
	const [draft, change] = useState("");
	const [details, toggle] = useState(false);
	const patch = (id: string, next: Partial<Talk>) => a.set({ data: { ...a.s.data, talks: a.s.data.talks.map((x) => (x.id === id ? { ...x, ...next } : x)) } });
	const [sent, add] = useState<string[]>([]);
	const send = () => {
		if (!draft.trim()) return;
		add([...sent, draft.trim()]);
		change("");
		if (t) patch(t.id, { state: "running", ask: undefined, broken: undefined, min: 0 });
	};
	const title = t?.title ?? "Uusi keskustelu";
	const messages = [
		...(t ? [{ text: `${t.title}.`, agent: false }, { text: [t.reply ?? t.recap ?? t.said ?? "Valmis.", t.ask].filter(Boolean).join("\n\n"), agent: true }] : []),
		...sent.map((text) => ({ text, agent: false })),
	];
	const activity = t?.state === "yours" ? "waiting" : t?.state === "running" ? "working" : "idle";
	return (
		<ConversationFrame view="opened">
			<AgentHeader
				title={title} workspaceLabel={w.name} workspaceHref={`/workspaces/${w.id}`} activityLabel={{ waiting: "Odottaa sinua", working: "Työskentelee", idle: "Hiljainen" }[activity]} activityKind={activity}
				controlLabel="" detailsExpanded={details} onToggleDetails={() => toggle(!details)} emptyConversation={!t}
				modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
			/>
			<ConversationStream label={title}>
				<ConversationTimeline
					state="ready" onJumpToLatest={() => {}}
					items={messages.map(({ text, agent }, j) => ({
						id: `${t?.id}-${j}`, kind: agent ? ("assistant" as const) : ("user" as const),
						content: agent ? <AgentTurn steps={[{ kind: "text", key: `r${j}`, text, node: text, at: Date.now() }]} /> : <UserMessage time="9.20" sourceText={text} onCopy={a.hint}>{text}</UserMessage>,
					}))}
				/>
			</ConversationStream>
			{t?.state === "old" ? (
				<ArchivedFoot archivedAt={new Date(t.archivedAt ?? 0).toISOString()} onRestore={() => patch(t.id, { state: "quiet", archivedAt: undefined, min: 0 })} />
			) : (
				<div className="ah-composer-stack"><div className="ah-composer-hold">
					<Composer value={draft} onChange={change} activity="idle" onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={a.hint} selectedWorkingMode="steer" onModeChange={() => {}} />
				</div></div>
			)}
		</ConversationFrame>
	);
}

/** Today's pages are the product's own, fed the same account. */
function Today({ a, w, now }: { a: Act; w?: Space; now: RailProjection }) {
	const snapshot = useMemo(() => snapshotOf(a.s.data), [a.s.data]);
	const navigate = useNavigate();
	const { talks } = a.s.data;
	if (!w)
		return (
			<WorkspacesPage
				binding="kajo" snapshot={snapshot} now={now} visible={snapshot.workspaces.filter((x) => x.visibility === "visible")} hidden={snapshot.workspaces.filter((x) => x.visibility === "hidden")}
				onNewConversation={(id) => navigate(`/workspaces/${id}?conversation=new`)} onCreateWorkspace={a.hint} onRestoreWorkspace={a.hint}
				onRefresh={() => a.set({ data: { ...a.s.data, partial: false } })} daemonSessions={[]}
			/>
		);
	const record = snapshot.workspaces.find((x) => x.workspace_id === w.id);
	if (!record) return null;
	return (
		<>
			<WorkspacePage
				key={w.id} workspace={record} identity="kajo" csrf="example" turns={now.counts.get(w.id)} refresh={() => {}}
				onNew={() => { navigate(`/workspaces/${w.id}?conversation=new`); return true; }} onNewWorktree={a.hint} onArchive={async () => { a.hint(); return false; }} onVisibility={async () => { a.hint(); return true; }} onRename={a.hint}
				conversations={talks.filter((t) => t.ws === w.id && t.state !== "old").map((t) => ({
					id: t.id, workspaceId: w.id, href: talkHref(t), title: t.title, workspace: w.name, browserSession: true, process: "confirmed_running", revision: "1", history: "readable" as const,
					status: now.statuses.get(t.id),
				}))}
			/>
			<WorkspaceArchiveLink workspaceId={w.id} count={talks.filter((t) => t.ws === w.id && t.state === "old").length} />
		</>
	);
}

/** What was just opened comes into sight when it would open below the edge:
 * only as much as its first lines need, so the pressed line stays near. */
function reveal(button: HTMLElement) {
	requestAnimationFrame(() => requestAnimationFrame(() => {
		const main = document.getElementById("main");
		if (!main || button.getAttribute("aria-expanded") !== "true") return;
		const part = button.classList.contains("cw-tile") ? button.parentElement?.querySelector(".cw-under") : button.closest(".cw-fold, .cw-line");
		if (!part) return;
		const { top, bottom } = part.getBoundingClientRect();
		const need = Math.min(bottom, top + 220) + 12 - main.getBoundingClientRect().bottom;
		if (need > 0) main.scrollTop += need;
	}));
}

export const Shell = (p: Props) => (
	<MemoryRouter initialEntries={[startPath(p.s)]}>
		<UNSAFE_PortalProvider getContainer={() => document.querySelector<HTMLElement>(".product")}>
			<Inside {...p} />
		</UNSAFE_PortalProvider>
	</MemoryRouter>
);

function Inside({ s, set, width }: Props) {
	const mobile = width <= 800;
	const [folded, fold] = useState(false);
	const [quietFolded, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const navigate = useNavigate();
	const { pathname, search } = useLocation();
	const id = new URLSearchParams(search).get("conversation");
	const w = s.data.spaces.find((x) => pathname === `/workspaces/${x.id}`);
	const t = id ? s.data.talks.find((x) => x.id === id) : undefined;
	serve(s.data);
	const a: Act = {
		s, set,
		isOpen: (key) => !!s.opened[key],
		toggle: (key) => {
			const next = { ...s.opened };
			if (next[key]) delete next[key];
			else next[key] = true;
			set({ opened: next });
		},
		hint: () => set({ hint: "Tämä osa ei ole mukana kokeilussa." }),
	};
	const shut = () => { if (mobile) document.querySelector<HTMLElement>(".product .ah-mobile-close")?.click(); };
	// The way back: the page is where it was left and the focus on the same line.
	const list = pathname === "/workspaces";
	const latest = useRef(s);
	latest.current = s;
	useLayoutEffect(() => {
		const main = document.getElementById("main");
		if (!main) return;
		const back = list && !s.now ? latest.current.back : undefined;
		if (!back) return void (main.scrollTop = s.now ? main.scrollTop : 0);
		main.scrollTop = back.top;
		document.querySelector<HTMLElement>(`.cw [data-testid="${CSS.escape(back.line)}"]`)?.focus({ preventScroll: true });
	}, [list, s.now]);
	useEffect(() => {
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const opener = e.target.closest<HTMLElement>(".cw button[aria-expanded]");
			if (opener) return reveal(opener);
			const link = e.target.closest("a");
			if (!link) return;
			const href = link.getAttribute("href") ?? "";
			if (href === "#main") { e.preventDefault(); return document.getElementById("main")?.focus(); }
			if (link.closest(".cw")) set({ back: { top: document.getElementById("main")?.scrollTop ?? 0, line: link.dataset.testid ?? "" } });
			if (link.closest(".ah-rail")) shut();
			if (href.startsWith("/workspaces")) return;
			e.preventDefault();
			e.stopPropagation();
			a.hint();
		}
		document.addEventListener("click", click, true);
		return () => document.removeEventListener("click", click, true);
	});
	const rows = s.data.talks.filter((x) => x.state !== "old").map((x) => {
		const space = s.data.spaces.find((y) => y.id === x.ws);
		const activity = x.state === "yours" ? ("waiting" as const) : x.state === "running" ? ("working" as const) : ("idle" as const);
		return {
			agentId: x.id, href: talkHref(x), title: x.title, workspaceId: x.ws, workspaceName: space?.name ?? "", workspaceIcon: space && iconOf(space), detail: "", controlLabel: "", activity,
			activityLabel: x.broken ?? { waiting: x.ask ? "Kysyy sinulta" : "Uusi vastaus", working: "Työskentelee", idle: "Hiljainen" }[activity],
			attentionLabel: x.state === "yours" && !x.broken ? "Odottaa sinua" : undefined, askKind: x.ask ? ("question" as const) : undefined, question: !!x.ask, failed: !!x.broken, changedAt: Date.now() - x.min * 60000, selected: x.id === id, state: x.state,
		};
	});
	const order = waits(s.data).map((x) => x.id);
	const now: RailProjection = {
		yours: rows.filter((r) => r.state === "yours").sort((x, y) => order.indexOf(x.agentId) - order.indexOf(y.agentId)),
		running: rows.filter((r) => r.state === "running"),
		quiet: rows.filter((r) => r.state === "quiet").sort((x, y) => y.changedAt - x.changedAt),
		hints: new Map(),
		statuses: new Map(rows.map((r) => [r.agentId, { activity: r.activity, label: r.activityLabel, yourTurn: r.state === "yours", newReply: r.state === "yours" && !r.question, command: undefined, runActive: r.state === "running" }])) as RailProjection["statuses"],
		counts: new Map(s.data.spaces.map((x) => {
			const n = (state: string) => rows.filter((r) => r.workspaceId === x.id && r.state === state).length;
			return [x.id, { yours: n("yours"), working: n("running"), background: 0, waiting: 0 }];
		})),
	};
	const fresh = `/workspaces/${w?.id ?? s.data.spaces.find((x) => x.name === "kotitalous")?.id}?conversation=new`;
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile} collapsed={!mobile && folded} onToggle={() => fold(!folded)} onNew={() => { shut(); navigate(fresh); }} showNew
			sessionActions={
				<div className="ah-account-shelf" data-account-controls>
					<Menu
						sheet={mobile} label="Tilivalikko" triggerLabel="Tilivalikko, Kajo" triggerTestId="account-menu-trigger" triggerPresentation="account" popoverClassName="ah-account-menu" placement="top start"
						trigger={<span className="ah-account-trigger"><span className="ah-account-presentation"><span className="ah-account-avatar">K</span><strong className="ah-rail-identity">Kajo</strong></span></span>}
						items={[{ id: "settings", label: "Asetukset", icon: <Icon name="gear" /> }]} onAction={a.hint}
					/>
				</div>
			}
			newShellPlaces={Object.entries(places).map(([key, name]) => ({
				id: key, label: name, shortLabel: name, testId: `place-${key}`, icon: placeIcon(key), said: name, current: key === "spaces" && !id,
				onOpen: () => {
					if (key !== "spaces") return a.hint();
					shut();
					set({ find: null, back: pathname === "/workspaces" ? undefined : s.back });
					navigate("/workspaces");
				},
			}))}
			now={
				<NowSections
					collapsed={!mobile && folded} yours={now.yours} running={now.running}
					quiet={<QuietSection rows={now.quiet} choice={{ workspace, sort: "newest", onWorkspace: filter, onSort: a.hint }} folded={quietFolded} onFold={hide} />}
				/>
			}
		/>
	);
	return (
		<AppShell
			mobileTitle={id ? (t?.title ?? "Uusi keskustelu") : w ? w.name : "Työtilat"} navigationBadge={now.yours.length} newShellPlus={{ onPress: () => navigate(fresh), unsent: false }} rail={rail}
			main={
				<div className="ah-state">
					{w && id ? <Conversation key={id + w.id} a={a} w={w} t={t} /> : s.now ? <Today key={pathname} a={a} w={w} now={now} /> : w ? <OwnPage key={w.id} a={a} w={w} /> : <CalmPage a={a} />}
				</div>
			}
		/>
	);
}
