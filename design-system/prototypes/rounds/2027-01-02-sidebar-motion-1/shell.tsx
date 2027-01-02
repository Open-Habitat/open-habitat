import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { UNSAFE_PortalProvider } from "react-aria";
import { MemoryRouter } from "react-router";
import { NewConversationTools } from "../../../../web/src/app/NewConversationTools";
import type { ConversationDraft } from "../../../../web/src/app/useConversationDraft";
import { AgentTurn } from "../../../../web/src/components/AgentTurn";
import { ArchiveNotice } from "../../../../web/src/components/ArchiveNotice";
import { ArchivedFoot } from "../../../../web/src/components/ConversationArchive";
import { ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { placeIcon } from "../../../../web/src/components/NewShellPlaces";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import "../../../../web/src/app/composerStack.css";
import "../../../../web/src/app/NewConversationTools.css";
import { sections, type Shown } from "./list";
import { rowOf } from "./motion";
import type { Mix } from "./pace";
import * as story from "./story";
import type { Conv, Scene, Section } from "./story";

const places = { spaces: "Työtilat", shares: "Tuotokset", schedules: "Ajastukset", browser: "Selain", resources: "Käytössä", search: "Haku" };
const label = { yours: "Odottaa sinua", running: "Työskentelee", quiet: "Hiljainen" };
const kind = { yours: "waiting", running: "working", quiet: "idle" } as const;
const noop = () => {};
const icon = (name: string) => ({
	name,
	glyph: { letters: name.slice(0, 2).toUpperCase(), hue: { koti: 3, retki: 1, yhdistys: 4 }[name] ?? 2 },
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
const icons = new Map(story.spaces.map((s) => [s, icon(s) as never]));
const workspaces = story.spaces.map((id) => ({ id, name: id }));
type Props = { s: Scene; explain: () => void; mix: Mix };

/** What a conversation is called before it has a name. */
export const titleOf = (c: Conv, mix: Mix, draft: string) =>
	c.name ?? (mix[14] === 3 ? story.words(c.draft ? draft : (c.said[0]?.text ?? "")) || story.newName : story.newName);

function Talk({ s, explain, mix }: Props) {
	const c = story.get(s.open)!;
	const [details, toggle] = useState(false);
	const busy = c.section === "running" && !c.draft;
	const state = c.draft ? "quiet" : c.section;
	const title = titleOf(c, mix, s.draft);
	const end = useRef<HTMLDivElement>(null);
	const listeners = useRef(new Set<() => void>());
	const draft = useMemo<ConversationDraft>(
		() => ({
			key: "new",
			origin: undefined,
			wasWritten: () => true,
			get: () => story.scene.draft,
			subscribe: (fn: () => void) => {
				listeners.current.add(fn);
				return () => void listeners.current.delete(fn);
			},
			change: story.write,
		}),
		[],
	);
	// biome-ignore lint/correctness/useExhaustiveDependencies: the tools read the draft again.
	useEffect(() => {
		for (const fn of listeners.current) fn();
	}, [s.draft]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: the end of the conversation shown.
	useLayoutEffect(() => {
		const pane = end.current?.querySelector<HTMLElement>(".ah-conversation-stream");
		if (pane) pane.scrollTop = pane.scrollHeight;
	}, [c.id, c.said.length]);
	const said = c.said.map((m, i) =>
		m.who === "me"
			? { id: `m${i}`, kind: "user" as const, content: <UserMessage at={{ ms: m.at }} sourceText={m.text} onCopy={explain}>{m.text}</UserMessage> }
			: { id: `m${i}`, kind: "assistant" as const, content: <AgentTurn steps={[{ kind: "text", key: "text", text: m.text, at: m.at, node: <p>{m.text}</p> }]} /> },
	);
	return (
		<div className="sm-talk" ref={end} data-nameless={(!c.name && !c.draft) || undefined}>
			<ConversationFrame view={c.draft ? "creation" : "opened"}>
				<AgentHeader
					title={title}
					workspaceLabel={c.space}
					workspaceHref={`/workspaces/${c.space}`}
					activityLabel={c.draft ? "" : label[state]}
					activityKind={kind[state]}
					controlLabel=""
					detailsExpanded={details}
					onToggleDetails={() => toggle(!details)}
					emptyConversation={c.draft}
					modelPicker={<ModelChip compact model="openai-codex/gpt-5-codex" />}
				/>
				<ConversationStream label={title}>
					<ConversationTimeline
						state="ready"
						showJumpToLatest={false}
						onJumpToLatest={noop}
						emptyLabel=""
						items={[...said, ...(busy && c.said.at(-1)?.who === "me" ? [{ id: `m${c.said.length}`, kind: "assistant" as const, content: <AgentTurn steps={[]} working startedAt={c.said.at(-1)!.at} /> }] : [])]}
					/>
				</ConversationStream>
				{c.archived ? (
					<ArchivedFoot archivedAt={new Date().toISOString()} onRestore={() => story.restore(c.id)} />
				) : (
					<div className="ah-composer-stack">
						<div className="ah-composer-hold">
							<Composer
								value={s.draft}
								onChange={story.write}
								csrf="example"
								activity={busy ? "working" : "idle"}
								queue={{ steering: [], followUp: [] }}
								onRestoreQueue={noop}
								onSendNow={(text) => story.send(text ?? s.draft)}
								onSteer={(text) => story.send(text ?? s.draft)}
								onFollowUp={(text) => story.send(text ?? s.draft)}
								onInterrupt={explain}
								selectedWorkingMode="follow_up"
								onModeChange={noop}
								beforeField={
									c.draft ? (
										<NewConversationTools
											identity="example"
											draft={draft}
											workspaceId={c.space}
											workspaces={workspaces}
											choices={{ schema_version: 1, list: null, answered: [], quick: story.spaces, default: "yhdistys", offer: null, usage: {} }}
											icons={icons}
											why="usual"
											loading={false}
											saving={false}
											resumed={false}
											keyHint="Alt+N"
											onChoose={(id) => story.place(id)}
											onStartBlank={() => story.write("")}
											saveList={async () => true}
											answerOffer={async () => true}
										/>
									) : undefined
								}
							/>
						</div>
					</div>
				)}
			</ConversationFrame>
		</div>
	);
}

function model(c: Conv, s: Scene, mix: Mix): AgentNavModel {
	return {
		agentId: c.id,
		href: `/c/${c.id}`,
		title: titleOf(c, mix, s.draft),
		workspaceId: c.space,
		workspaceName: c.space,
		workspaceIcon: icons.get(c.space),
		detail: c.draft ? "Luonnos, ei lähetetty" : label[c.section],
		controlLabel: "",
		activity: c.draft ? "idle" : kind[c.section],
		activityLabel: c.draft ? "Luonnos" : label[c.section],
		turnMark: c.section === "yours" ? "read" : undefined,
		readyKey: c.section === "yours" ? `reply:${c.replies}` : undefined,
		changedAt: c.draft ? undefined : Date.now() - c.minutes * 60000,
		selected: c.id === s.open,
	} as AgentNavModel;
}

/** Where the keyboard goes when this row leaves: the next one still here. */
function after(id: string) {
	const rows = [...document.querySelectorAll<HTMLElement>(".product .ah-rail li[data-testid^=agent-item-]")];
	const at = rows.findIndex((r) => r.dataset.testid === `agent-item-${id}`);
	const here = (r: HTMLElement) => (r.dataset.phase ?? "here") === "here";
	return rows.slice(at + 1).find(here) ?? rows.slice(0, Math.max(0, at)).findLast(here);
}
let archivedAt = -1000;
export function archive(id: string) {
	archivedAt = performance.now();
	const row = rowOf(id),
		next = row?.contains(document.activeElement) ? after(id)?.dataset.testid : undefined;
	story.archive(id);
	if (next) document.querySelector<HTMLElement>(`.product .ah-rail li[data-testid="${next}"] .ah-nav-link`)?.focus({ preventScroll: true });
}
export function restore(id?: string) {
	const which = id ?? story.scene.notice;
	story.restore(which);
	if (which) rowOf(which)?.querySelector<HTMLElement>(".ah-nav-link, .ah-now-dot")?.focus({ preventScroll: true });
}

export function Shell({ s, shown, width, folded, fold, explain, mix, still }: Props & { shown: Shown; width: number; folded: boolean; fold: () => void; still: boolean }) {
	const mobile = width <= 800,
		collapsed = !mobile && folded;
	const [quiet, hide] = useState(false);
	const [workspace, filter] = useState<string | null>(null);
	const rows = Object.fromEntries(
		sections.map((x) => [x, shown[x].flatMap(({ id }) => story.get(id) ?? []).map((c) => model(c, s, mix))]),
	) as Record<Section, AgentNavModel[]>;
	const c = story.get(s.open)!;
	useEffect(() => {
		function click(e: MouseEvent) {
			if (!(e.target instanceof Element)) return;
			const undo = e.target.closest<HTMLElement>(".product [data-undo]");
			if (undo) {
				e.stopPropagation();
				// The second half of a double press on the button that stood here.
				if (e.detail && performance.now() - archivedAt < 500) return;
				restore(undo.dataset.undo);
				return;
			}
			const a = e.target.closest(".product a");
			if (!a) return;
			const to = a.getAttribute("href") ?? "";
			// The router closes the phone's drawer when the page changes.
			if (to.startsWith("/c/")) return story.open(to.slice(3));
			e.preventDefault();
			e.stopPropagation();
			if (to === "#main") document.getElementById("main")?.focus();
			else explain();
		}
		const stay = (e: MouseEvent) => e.target instanceof Element && e.target.closest(".product a") && e.preventDefault();
		document.addEventListener("click", click, true);
		document.addEventListener("click", stay);
		return () => {
			document.removeEventListener("click", click, true);
			document.removeEventListener("click", stay);
		};
	}, [explain]);
	const begin = () => {
		story.startNew();
		requestAnimationFrame(() => document.querySelector<HTMLElement>(".product .ah-cbox-field")?.focus({ preventScroll: true }));
	};
	const onRow = { archive: { reason: () => "", closes: (id: string) => !!story.get(id)?.draft, run: archive }, rename: { reason: () => "", save: async (id: string, title: string) => story.rename(id, title) } };
	const draft = story.draftOf();
	const unsent = !!draft && !!s.draft && draft.id !== s.open;
	// The row itself offers the undo until it goes; then the notice does.
	const noticed = s.notice && !sections.some((x) => shown[x].some((r) => r.id === s.notice && r.phase === "done")) ? story.get(s.notice) : undefined;
	const rail = (
		<WorkspaceRail
			phoneLayout={mobile}
			collapsed={collapsed}
			onToggle={fold}
			onNew={begin}
			showNew
			unsentDraft={unsent}
			motion={{ rows, baseline: "example", enabled: mix[1] === 0 && !still }}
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
			newShellPlaces={Object.entries(places).map(([id, name]) => ({ id, label: name, shortLabel: name, testId: `place-${id}`, icon: placeIcon(id), said: name, onOpen: explain }))}
			now={
				<NowSections
					collapsed={collapsed}
					yours={rows.yours}
					running={rows.running}
					{...onRow}
					quiet={<QuietSection rows={rows.quiet} choice={{ workspace, sort: "newest", onWorkspace: filter, onSort: explain }} folded={quiet} onFold={hide} {...onRow} />}
				/>
			}
		/>
	);
	return (
		<MemoryRouter>
			<UNSAFE_PortalProvider getContainer={() => document.querySelector<HTMLElement>(".product")}>
				<StatusBellProvider items={[]}>
					<AppShell
						mobileTitle={titleOf(c, mix, s.draft)}
						navigationBadge={s.convs.filter((x) => x.section === "yours" && !x.archived).length}
						newShellPlus={{ onPress: begin, unsent }}
						rail={rail}
						main={
							<div className="ah-state">
								<Talk s={s} explain={explain} mix={mix} />
							</div>
						}
						overlays={noticed ? <ArchiveNotice key={noticed.id} title={noticed.name ?? story.newName} busy={false} onRestore={() => restore()} onClose={story.closeNotice} /> : null}
					/>
				</StatusBellProvider>
			</UNSAFE_PortalProvider>
		</MemoryRouter>
	);
}
