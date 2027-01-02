// The place everything done is in, and what is left of Työtilat beside it.
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import type { Space, Talk } from "./data";
import { type Act, byName, HOME, inWs, waits } from "./model";
import { Fold, keys, number, Row, SpaceIcon } from "./parts";
import { find, nothing, timeOf } from "./query";
import { Asked, Field, Pressed, Spread } from "./ways";

const names = ["Haku", "", "Kaikki", "Haku"];
export const Everything = ({ a }: { a: Act }) => (
	// biome-ignore lint/a11y/noStaticElementInteractions: Arrow keys move between rows, as in the sidebar.
	<div className="ah-ws-page cw br" data-testid="place" data-dir={a.s.v} onKeyDown={keys}>
		<h1 className="ah-visually-hidden">{names[a.s.v - 1]}</h1>
		{a.s.v === 1 ? <Field a={a} /> : a.s.v === 3 ? <Spread a={a} /> : <Asked a={a} />}
	</div>
);
const Lines = ({ a, list, ws = false }: { a: Act; list: Talk[]; ws?: boolean }) => <ul className="cw-lines">{list.map((t) => <Row key={t.id} a={a} x={{ key: t.id, t, at: timeOf(t) }} ws={ws} />)}</ul>;
const Waiting = () => <HabitatMark state="waiting" size={18} />;
const Start = ({ w }: { w: Space }) => <LinkRow href={`/workspaces/${w.id}?conversation=new`} kind="inline" className="cw-plus" aria-label={`Uusi keskustelu työtilassa ${w.name}`} data-testid={`start-${w.name}`}><Icon name="plus" /></LinkRow>;

/** The chosen page, Osat. Its closed Arkisto is gone: in Rivit what has been
 * done is under the parts, elsewhere it is a place of its own. */
export function SpacesPage({ a }: { a: Act }) {
	const { data } = a.s, waiting = waits(data), spaces = [...data.spaces].sort(byName);
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Arrow keys move between rows, as in the sidebar.
		<div className="ah-ws-page cw br" data-testid="spaces-page" data-dir={a.s.v} onKeyDown={keys}>
			<header className="cw-head">
				<h1>Työtilat</h1>
				<QuickTooltip label="Uusi työtila"><ControlButton size="row" variant="quiet" presentation="icon" aria-label="Uusi työtila" data-testid="space-new" onPress={a.hint}><Icon name="folderPlus" /></ControlButton></QuickTooltip>
			</header>
			<div className="cw-parts">
				{waiting.length ? <Fold a={a} id="waits" name="Odottaa sinua" n={waiting.length} mark={<Waiting />}>{() => <Lines a={a} list={waiting} ws />}</Fold> : null}
				<Fold a={a} id="spaces" name="Kaikki työtilat" n={spaces.length}>
					{() => <ul className="cw-names">{spaces.map((w) => <li key={w.id}><LinkRow href={`/workspaces/${w.id}`} kind="inline" className="cw-open" data-testid={`space-${w.name}`}><span className="cw-title cw-mono">{w.name}</span></LinkRow><Start w={w} /></li>)}</ul>}
				</Fold>
			</div>
			{a.s.v === 2 ? <Pressed a={a} title="Keskustelut" /> : null}
		</div>
	);
}
export function OwnPage({ a, w }: { a: Act; w: Space }) {
	const { data } = a.s, waiting = waits(data, w.id), others = inWs(data, w.id, "running", "quiet"), q = { ...nothing, ws: w.id };
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Arrow keys move between rows, as in the sidebar.
		<div className="ah-ws-page cw br cw-own" data-testid="own-page" data-dir={a.s.v} onKeyDown={keys}>
			<header className="cw-head">
				<SpaceIcon w={w} size="m" />
				<h1 className="cw-mono">{w.name}</h1>
				<LinkRow href={`/workspaces/${w.id}?conversation=new`} kind="inline" className="cw-button" data-testid={`start-${w.name}`}><Icon name="plus" />Uusi keskustelu</LinkRow>
			</header>
			{a.s.v === 2 ? <Pressed key={w.id} a={a} own={w.id} title="Keskustelut" /> : (
				<div className="cw-parts">
					{waiting.length ? <Fold a={a} id="own:waits" name="Odottaa sinua" n={waiting.length} mark={<Waiting />}>{() => <Lines a={a} list={waiting} />}</Fold> : null}
					{others.length ? <Fold a={a} id="own:open" name="Muut avoimet" n={others.length}>{() => <Lines a={a} list={others} />}</Fold> : null}
					<section className="cw-fold"><h2><button type="button" data-testid="own-all" onClick={() => { a.ask(q, w.name); a.go(HOME[a.s.v - 1]); }}><Icon name="search" className="cw-chevron" /><span className="cw-name">Kaikki keskustelut</span><b>{number(find(data, q).length)}</b></button></h2></section>
				</div>
			)}
		</div>
	);
}
