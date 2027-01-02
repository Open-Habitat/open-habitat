// A workspace's own page in the same three directions. The name and a new
// conversation are always there; the rest is opened.
import { Fragment, type ReactNode } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { CHANGES, GOALS, INTRO, type Space } from "./data";
import { openOne } from "./lists";
import { type Act, inWs, waits } from "./model";
import { Archive, Fold, keys, Line, SpaceIcon, Start } from "./parts";

const Goals = ({ a }: { a: Act }) => (
	<>
		<p className="cw-intro">{INTRO}</p>
		<ul className="cw-lines">
			{GOALS.map(([title]) => (
				<li key={title} className="cw-line"><div className="cw-row"><button type="button" className="cw-open" data-testid={`goal-${title}`} onClick={a.hint}><span className="cw-mark"><Icon name="plus" /></span><span className="cw-title">{title}</span></button></div></li>
			))}
		</ul>
	</>
);
const Git = ({ a }: { a: Act }) => (
	<>
		<ul className="cw-lines cw-files">{CHANGES.map((f) => <li key={f} className="cw-line"><div className="cw-row"><span className="cw-open cw-still"><span className="cw-title cw-mono">{f}</span></span></div></li>)}</ul>
		<div className="cw-acts"><ControlButton size="row" variant="secondary" data-testid="git-more" onPress={a.hint}>Git-tiedot</ControlButton></div>
	</>
);
const SETTINGS: [IconName, string, string?][] = [
	["pencil", "Nimi"], ["image", "Kuvake"], ["music", "Ääni", "Kalimba"], ["agent", "Malli", "Oletus"],
	["users", "Kutsu muita"], ["worktree", "Uusi worktree"], ["eyeOff", "Piilota"], ["trash", "Poista"],
];
const Settings = ({ a, w }: { a: Act; w: Space }) => (
	<>
		<p className="cw-intro"><code>~/src/{w.name}</code></p>
		<ul className="cw-lines">
			{SETTINGS.map(([icon, name, value]) => (
				<li key={name} className="cw-line"><div className="cw-row"><button type="button" className="cw-open" data-testid={`setting-${name}`} onClick={a.hint}><span className="cw-mark"><Icon name={icon} /></span><span className="cw-title">{name}</span>{value ? <small>{value}</small> : null}</button></div></li>
			))}
		</ul>
	</>
);

export function OwnPage({ a, w }: { a: Act; w: Space }) {
	const { v, data } = a.s;
	const waiting = waits(data, w.id);
	const going = inWs(data, w.id, "running");
	const quiet = inWs(data, w.id, "quiet");
	const archived = inWs(data, w.id, "old");
	const lines = (list: typeof waiting, peek = false) => <ul className="cw-lines">{list.map((t) => <Line key={t.id} a={a} t={t} peek={peek} ws={false} />)}</ul>;
	const topics: { id: string; name: string; count?: number; icon: IconName; body: () => ReactNode }[] = [
		...(archived.length ? [{ id: "archive", name: "Arkisto", count: archived.length, icon: "archive" as const, body: () => <Archive a={a} list={archived} id={`own:${w.id}`} peek={v === 3} /> }] : []),
		{ id: "goals", name: "Esittely ja aiheet", icon: "spark", body: () => <Goals a={a} /> },
		{ id: "git", name: "Muutokset", count: CHANGES.length, icon: "branch", body: () => <Git a={a} /> },
		{ id: "settings", name: "Asetukset", icon: "gear", body: () => <Settings a={a} w={w} /> },
	];
	const open = [...going, ...quiet];
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Arrow keys move between lines, as in the list.
		<div className="ah-ws-page cw cw-own" data-testid="own-page" data-dir={v} onKeyDown={keys}>
			<header className="cw-head">
				<SpaceIcon w={w} size="m" />
				<h1 className="cw-mono" data-testid="own-title">{w.name}</h1>
				<Start a={a} w={w} label />
			</header>
			{v === 1 ? (
				<div className="cw-parts">
					{waiting.length ? <Fold a={a} id="own:waits" name="Odottaa sinua" count={waiting.length} mark={<HabitatMark state="waiting" size={18} />}>{() => lines(waiting)}</Fold> : null}
					{open.length ? <Fold a={a} id="own:open" name="Muut avoimet" count={open.length} mark={going.length ? <HabitatMark state="working" size={18} /> : null}>{() => lines(open)}</Fold> : null}
					{topics.map((t) => <Fold key={t.id} a={a} id={`own:${t.id}`} name={t.name} count={t.count}>{t.body}</Fold>)}
				</div>
			) : v === 2 ? (
				<>
					{lines([...waiting, ...open])}
					<div className="cw-tiles cw-topics">
						{topics.map((t) => {
							const shown = a.isOpen(`owntile:${t.id}`);
							return (
								<Fragment key={t.id}>
									<button type="button" className="cw-tile" data-testid={`topic-${t.id}`} aria-expanded={shown} onClick={() => openOne(a, t.id, "owntile:")}>
										<Icon name={t.icon} /><span className="cw-title">{t.name}</span>{t.count ? <small>{t.count}</small> : null}
									</button>
									{shown ? <section className="cw-under" aria-label={t.name}>{t.body()}</section> : null}
								</Fragment>
							);
						})}
					</div>
				</>
			) : (
				<div className="cw-plain">
					{lines([...waiting, ...open], true)}
					<div className="cw-tail">{topics.map((t) => <Fold key={t.id} a={a} id={`own:${t.id}`} name={t.name} count={t.count} kind="line">{t.body}</Fold>)}</div>
				</div>
			)}
		</div>
	);
}
