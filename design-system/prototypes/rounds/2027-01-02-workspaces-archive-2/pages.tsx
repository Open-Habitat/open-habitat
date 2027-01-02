// The Työtilat page in the chosen direction, Osat, and a workspace's own page.
// Only what opens inside Arkisto differs between this round's directions.
import type { ReactNode } from "react";
import { rankGroups, stemsOf } from "../../../../web/src/app/switcherModel";
import { LinkRow } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Archive, archiveCount, gapMark, number } from "./archive";
import { searchReply, type Space, type Talk } from "./data";
import { type Act, archived, byName, inWs, talkHref, waits } from "./model";
import { Fold, Head, keys, Line, Sought, SpaceIcon, Start, wsName } from "./parts";
import { at } from "./time";

function Signs({ a, w }: { a: Act; w: Space }) {
	const own = waits(a.s.data, w.id).length;
	if (own) return <span className="cw-sign"><HabitatMark state="waiting" size={16} /><b>{own}</b><span className="ah-visually-hidden"> odottaa sinua</span></span>;
	return inWs(a.s.data, w.id, "running").length ? <span className="cw-sign"><HabitatMark state="working" size={16} /><span className="ah-visually-hidden">, käynnissä</span></span> : null;
}
function Parts({ a }: { a: Act }) {
	const waiting = waits(a.s.data);
	const all = archived(a.s.data);
	const spaces = [...a.s.data.spaces].sort(byName);
	return (
		<div className="cw-parts">
			{waiting.length ? (
				<Fold a={a} id="waits" name="Odottaa sinua" count={waiting.length} mark={<HabitatMark state="waiting" size={18} />}>
					{() => <ul className="cw-lines">{waiting.map((t) => <Line key={t.id} a={a} t={t} ws />)}</ul>}
				</Fold>
			) : null}
			<Fold a={a} id="spaces" name="Kaikki työtilat" count={spaces.length}>
				{() => (
					<ul className="cw-names">
						{spaces.map((w) => (
							<li key={w.id}>
								<LinkRow href={`/workspaces/${w.id}`} kind="inline" className="cw-open" data-testid={`space-${w.name}`}>
									<span className="cw-title cw-mono">{w.name}</span><Signs a={a} w={w} />
								</LinkRow>
								<Start a={a} w={w} />
							</li>
						))}
					</ul>
				)}
			</Fold>
			{all.length ? <Fold a={a} id="archive" name="Arkisto" count={archiveCount(a)} note={gapMark(a)}>{() => <Archive a={a} list={all} />}</Fold> : null}
		</div>
	);
}
/** Open conversations first, then the archive in the direction's own periods. */
function Found({ a }: { a: Act }) {
	const q = a.s.find ?? "";
	const terms = stemsOf(q);
	if (!terms.length) return null;
	const { talks } = a.s.data;
	const byId = new Map(talks.map((t) => [t.id, t]));
	const groups = rankGroups(
		talks.map((t) => ({ agentId: t.id, href: talkHref(t), title: t.title, workspaceName: wsName(a, t.ws), archived: t.state === "old", changedAt: Date.now() - t.min * 60000 })),
		q, searchReply(q),
	);
	const hits = groups.flatMap((g) => byId.get(g.conversation.agentId) ?? []);
	const said = new Map(groups.flatMap((g) => (!g.title && g.hits[0] ? [[g.conversation.agentId, g.hits[0].snippet] as const] : [])));
	const now = hits.filter((t) => t.state !== "old"), old = hits.filter((t) => t.state === "old").sort((x, y) => at(y) - at(x));
	return (
		<Sought value={{ terms, said }}>
			<div className="cw-found" data-testid="found">
				{hits.length ? null : <p className="cw-none" role="status">Ei osumia.</p>}
				{now.length ? <ul className="cw-lines">{now.map((t: Talk) => <Line key={t.id} a={a} t={t} ws />)}</ul> : null}
				{old.length ? <section aria-label="Arkisto"><h2 className="ar-found">Arkisto <b>{number(old.length)}</b></h2><Archive a={a} list={old} id={`find:${q}`} /></section> : null}
			</div>
		</Sought>
	);
}
export const CalmPage = ({ a }: { a: Act }) => (
	// biome-ignore lint/a11y/noStaticElementInteractions: Arrow keys move between lines, as on today's page.
	<div className="ah-ws-page cw" data-testid="calm-page" data-dir={a.s.v} onKeyDown={keys}>
		<Head a={a} />
		{a.s.find ? <Found a={a} /> : <Parts a={a} />}
	</div>
);
export function OwnPage({ a, w }: { a: Act; w: Space }) {
	const { data } = a.s;
	const waiting = waits(data, w.id), others = inWs(data, w.id, "running", "quiet"), old = archived(data, w.id);
	const lines = (list: Talk[]): ReactNode => <ul className="cw-lines">{list.map((t) => <Line key={t.id} a={a} t={t} />)}</ul>;
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Arrow keys move between lines, as in the list.
		<div className="ah-ws-page cw cw-own" data-testid="own-page" data-dir={a.s.v} onKeyDown={keys}>
			<header className="cw-head">
				<SpaceIcon w={w} size="m" />
				<h1 className="cw-mono">{w.name}</h1>
				<Start a={a} w={w} label />
			</header>
			<div className="cw-parts">
				{waiting.length ? <Fold a={a} id="own:waits" name="Odottaa sinua" count={waiting.length} mark={<HabitatMark state="waiting" size={18} />}>{() => lines(waiting)}</Fold> : null}
				{others.length ? <Fold a={a} id="own:open" name="Muut avoimet" count={others.length}>{() => lines(others)}</Fold> : null}
				{old.length ? <Fold a={a} id="own:archive" name="Arkisto" count={number(old.length)}>{() => <Archive a={a} list={old} id={`own:${w.id}`} own />}</Fold> : null}
			</div>
		</div>
	);
}
