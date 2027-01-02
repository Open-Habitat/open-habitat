// The product as it is now: its own Työtilat page and its own search list,
// and Tuotokset drawn with its own styles from the same account.
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { RailProjection } from "../../../../web/src/app/railNow";
import { rankGroups, stemsOf, type SwitcherRow, switcherRows } from "../../../../web/src/app/switcherModel";
import { WorkspacePage } from "../../../../web/src/app/WorkspacePage";
import { WorkspaceArchiveLink, WorkspacesPage } from "../../../../web/src/app/WorkspacesPage";
import { LinkRow, Segmented } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { Switcher, type SwitcherItem } from "../../../../web/src/components/Switcher";
import "../../../../web/src/components/Shares.css";
import { searchReply, snapshotOf, type Space } from "./data";
import { type Act, talkHref } from "./model";
import { KINDS, number, wsName } from "./parts";
import { timeOf } from "./query";
import { dayText } from "./time";

export function Today({ a, w, now }: { a: Act; w?: Space; now: RailProjection }) {
	const snapshot = useMemo(() => snapshotOf(a.s.data), [a.s.data]);
	const navigate = useNavigate();
	if (!w)
		return (
			<WorkspacesPage
				binding="kajo" snapshot={snapshot} now={now} visible={snapshot.workspaces} hidden={[]} onNewConversation={(id) => navigate(`/workspaces/${id}?conversation=new`)}
				onCreateWorkspace={a.hint} onRestoreWorkspace={a.hint} onRefresh={a.hint} daemonSessions={[]}
			/>
		);
	const record = snapshot.workspaces.find((x) => x.workspace_id === w.id);
	if (!record) return null;
	const { talks } = a.s.data;
	return (
		<>
			<WorkspacePage
				key={w.id} workspace={record} identity="kajo" csrf="example" turns={now.counts.get(w.id)} refresh={() => {}}
				onNew={() => { navigate(`/workspaces/${w.id}?conversation=new`); return true; }} onNewWorktree={a.hint} onArchive={async () => { a.hint(); return false; }} onVisibility={async () => { a.hint(); return true; }} onRename={a.hint}
				conversations={talks.filter((t) => t.ws === w.id && t.state !== "old").map((t) => ({ id: t.id, workspaceId: w.id, href: talkHref(t), title: t.title, workspace: w.name, browserSession: true, process: "confirmed_running", revision: "1", history: "readable" as const, status: now.statuses.get(t.id) }))}
			/>
			<WorkspaceArchiveLink workspaceId={w.id} count={talks.filter((t) => t.ws === w.id && t.state === "old").length} />
		</>
	);
}

export function Search({ a }: { a: Act }) {
	const navigate = useNavigate();
	const [query, write] = useState(a.s.q.text), [at, move] = useState(0);
	const { talks } = a.s.data;
	const all = useMemo(() => talks.map((t) => ({ agentId: t.id, href: talkHref(t), title: t.title, workspaceName: wsName(a, t.ws), archived: t.state === "old", changedAt: timeOf(t) })), [talks, a]);
	const reply = searchReply(query);
	const rows: SwitcherRow[] = switcherRows({ q: query, groups: rankGroups(all, query, { ...reply, conversations: reply.conversations.slice(0, 50) }), recent: all.filter((c) => !c.archived).slice(0, 8), expanded: new Set() });
	const items = rows.flatMap((r): SwitcherItem[] => r.kind !== "conversation" ? [] : [{
		kind: "conversation", key: r.key, title: r.conversation.title, titleTerms: r.group?.title ? stemsOf(query) : [], workspace: r.conversation.workspaceName, mark: "idle", archived: r.conversation.archived, ago: dayText(r.conversation.changedAt ?? 0, Date.now(), true),
		line: r.group?.hits[0] ? { who: "Agentti", text: r.group.hits[0].snippet, terms: stemsOf(query) } : undefined,
	}]);
	const shut = () => a.set({ today: undefined });
	return (
		<Switcher
			open query={query} items={items} heading={query ? undefined : "Viimeksi avatut"} empty="Ei osumia." foot="↑ ↓ valitsee, Enter avaa" selected={at} onQuery={(q) => { write(q); move(0); }} onSelect={move} onExpand={() => {}} onClose={shut}
			words={{ dialog: "Etsi keskusteluista", placeholder: "Etsi keskusteluista", previous: "edellinen", archived: "arkistoitu", more: (n) => `+${n}`, moreLabel: (n) => `${n} muuta osumaa` }}
			onChoose={(i) => { const r = rows[i]; if (r?.kind === "conversation") { shut(); navigate(r.conversation.href); } }}
		/>
	);
}

export function Outputs({ a }: { a: Act }) {
	const [filter, choose] = useState("all");
	const groups = a.s.data.talks.filter((t) => t.outs?.some((o) => filter === "all" || !!o.link === (filter === "public"))).sort((x, y) => timeOf(y) - timeOf(x));
	const all = a.s.data.talks.flatMap((t) => t.outs ?? []), open = all.filter((o) => o.link).length;
	return (
		<div className="sh-page br-today">
			<PlaceHeader title="Tuotokset" onClose={() => a.go("/workspaces")} />
			<div className="sh-list">
				<Segmented size="row" label="Tuotokset" value={filter} onChange={choose} options={[{ id: "all", label: `Kaikki ${all.length}` }, { id: "public", label: `Julkiset ${open}` }, { id: "private", label: `Vain sinä ${all.length - open}` }]} />
				<ol className="sh-timeline">
					{groups.map((t) => (
						<li key={t.id} className="sh-group">
							<span className="sh-dot" data-public={t.outs?.some((o) => o.link) || undefined} />
							<header className="sh-group-head"><h2><LinkRow href={talkHref(t)} kind="inline">{t.title}</LinkRow></h2><time>{dayText(timeOf(t), Date.now(), true)}</time><div className="sh-meta">{wsName(a, t.ws)} · {number(t.outs?.length ?? 0)} {t.outs?.length === 1 ? "tuotos" : "tuotosta"}</div></header>
							<ul className="sh-rows">
								{t.outs?.map((o) => <li key={o.id}><LinkRow href={talkHref(t, o.id)} kind="inline" className="sh-row" data-testid={`line-${o.title}`}><Icon name={KINDS[o.kind].icon} /><span className="sh-row-text"><strong>{o.title}</strong><span className="sh-meta">{KINDS[o.kind].one}{o.link ? " · julkinen" : ""}</span></span></LinkRow></li>)}
							</ul>
						</li>
					))}
				</ol>
			</div>
		</div>
	);
}
