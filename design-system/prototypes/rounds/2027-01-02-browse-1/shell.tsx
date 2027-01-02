// The production shell around the page: the rail, the sidebar with its
// conversations, the phone's header, and the conversation a line leads to.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import type { RailProjection } from "../../../../web/src/app/railNow";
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
import { serve, type Space, type Talk } from "./data";
import { type Act, DRAWN, homeOf, type Scene, startPath, talkHref, waits } from "./model";
import { Everything, OwnPage, SpacesPage } from "./pages";
import { iconOf, KINDS } from "./parts";
import { timeOf } from "./query";
import { Outputs, Search, Today } from "./today";
// The page's own styles, which its component would bring.
import "../../../../web/src/app/WorkspacesPage.css";

/** Every direction has fewer places than today: what Tuotokset and Haku did
 * is in one list. */
const placesOf = (s: Scene): Record<string, string> => s.now ? { spaces: "Työtilat", shares: "Tuotokset", schedules: "Ajastukset", browser: "Selain", resources: "Käytössä", search: "Haku" }
	: s.v === 2 ? { spaces: "Työtilat", schedules: "Ajastukset", browser: "Selain", resources: "Käytössä" }
	: { spaces: "Työtilat", search: s.v === 3 ? "Kaikki" : "Haku", schedules: "Ajastukset", browser: "Selain", resources: "Käytössä" };
type Props = { s: Scene; set: (patch: Partial<Scene>) => void; width: number };

function Conversation({ a, w, t, out }: { a: Act; w: Space; t?: Talk; out?: string | null }) {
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
			{t?.outs?.length ? <ul className="br-given" aria-label="Mitä tästä syntyi">{t.outs.map((o) => <li key={o.id} data-here={o.id === out || undefined}><button type="button" data-testid={`given-${o.title}`} onClick={a.hint}><Icon name={KINDS[o.kind].icon} /><b>{o.title}</b><small>{KINDS[o.kind].one}{o.link ? ", jaettu linkillä" : ""}</small></button></li>)}</ul> : null}
			{t?.state === "old" ? (
				<ArchivedFoot archivedAt={new Date(t.archivedAt ?? 0).toISOString()} onRestore={() => patch(t.id, { state: "quiet", archivedAt: undefined })} />
			) : (
				<div className="ah-composer-stack"><div className="ah-composer-hold">
					<Composer value={draft} onChange={change} activity="idle" onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={a.hint} selectedWorkingMode="steer" onModeChange={() => {}} />
				</div></div>
			)}
		</ConversationFrame>
	);
}

/** What was just opened comes into sight when it would open below the edge:
 * only as much as its first lines need, so the pressed line stays near. */
function reveal(button: HTMLElement) {
	requestAnimationFrame(() => requestAnimationFrame(() => {
		const main = document.getElementById("main");
		if (!main || button.getAttribute("aria-expanded") !== "true") return;
		const part = button.closest(".cw-fold");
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
		toggle: (key) => set({ opened: { ...s.opened, [key]: !s.opened[key] } }),
		ask: (q, asked) => set({ q, drawn: DRAWN, ...(asked === undefined ? {} : { asked }) }),
		go: (path) => navigate(path),
		hint: () => set({ hint: "Tämä osa ei ole mukana kokeilussa." }),
	};
	const shut = () => { if (mobile) document.querySelector<HTMLElement>(".product .ah-mobile-close")?.click(); };
	// The way back: the page is where it was left and the focus on the same line.
	const latest = useRef(s);
	latest.current = s;
	useLayoutEffect(() => {
		const main = document.getElementById("main");
		if (!main || id) return;
		const back = latest.current.back?.path === pathname ? latest.current.back : undefined;
		main.scrollTop = back?.top ?? 0;
		if (back) document.querySelector<HTMLElement>(`.cw [data-row="${CSS.escape(back.row)}"]`)?.focus({ preventScroll: true });
	}, [pathname, id]);
	useLayoutEffect(() => {
		const main = document.getElementById("main");
		main?.style.setProperty("--main-top", getComputedStyle(main).paddingTop);
	}, [width]);
	// What is pressed stays under the finger, also when something above it closes.
	const held = useRef<{ id: string; top: number } | null>(null);
	useLayoutEffect(() => {
		const was = held.current;
		held.current = null;
		const main = document.getElementById("main"), now = was && document.querySelector(`.cw [data-testid="${CSS.escape(was.id)}"]`);
		if (was && main && now) main.scrollTop += now.getBoundingClientRect().top - was.top;
	});
	useEffect(() => {
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const opener = e.target.closest<HTMLElement>(".cw button[aria-expanded]");
			if (opener) {
				held.current = { id: opener.dataset.testid ?? "", top: opener.getBoundingClientRect().top };
				return reveal(opener);
			}
			const link = e.target.closest("a");
			if (!link) return;
			const href = link.getAttribute("href") ?? "";
			if (href === "#main") { e.preventDefault(); return document.getElementById("main")?.focus(); }
			if (link.closest(".cw")) set({ back: { top: document.getElementById("main")?.scrollTop ?? 0, row: link.dataset.row ?? "", path: pathname } });
			if (link.closest(".ah-rail")) shut();
			if (/^\/(workspaces|find|all|shares)/.test(href)) return;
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
			newShellPlaces={Object.entries(placesOf(s)).map(([key, name]) => ({
				id: key, label: name, shortLabel: name, testId: `place-${key}`, icon: placeIcon(key), said: name, current: !id && (key === "spaces" ? pathname.startsWith("/workspaces") : key === "shares" ? pathname === "/shares" : key === "search" && pathname === homeOf(s) && !s.now),
				onOpen: () => {
					if (key === "search" && s.now) { shut(); return set({ today: "search" }); }
					const to = key === "spaces" ? "/workspaces" : key === "shares" ? "/shares" : key === "search" ? homeOf(s) : "";
					if (!to) return a.hint();
					shut();
					navigate(s.v === 2 && !s.now && s.back && id ? s.back.path : to);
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
			mobileTitle={id ? (t?.title ?? "Uusi keskustelu") : w ? w.name : pathname === "/workspaces" ? "Työtilat" : pathname === "/shares" ? "Tuotokset" : s.v === 3 ? "Kaikki" : "Haku"} navigationBadge={now.yours.length} newShellPlus={{ onPress: () => navigate(fresh), unsent: false }} rail={rail}
			main={
				<div className="ah-state">
					{w && id ? <Conversation key={id + w.id} a={a} w={w} t={t} out={new URLSearchParams(search).get("out")} /> : pathname === "/shares" ? <Outputs a={a} /> : s.now ? <Today a={a} w={w} now={now} /> : w ? <OwnPage key={w.id} a={a} w={w} /> : pathname === "/workspaces" ? <SpacesPage a={a} /> : <Everything a={a} />}
					{s.now && s.today === "search" ? <Search a={a} /> : null}
				</div>
			}
		/>
	);
}
