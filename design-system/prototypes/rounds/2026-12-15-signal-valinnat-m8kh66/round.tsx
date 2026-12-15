import {type ReactNode, useEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Checkbox, Radio, RadioGroup} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/Integrations.css';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {SearchField} from '../../../../web/src/components/Primitives';
import {Surface} from '../../../../web/src/components/Surface';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {alpha, byTime, type Filter, FILTERS, inBand, LIMIT, LINKED, NOTE, PRIVACY, PRIVACY_MORE, RECENT, RENAMED, type Scene, search, SINCE, twins, type View, views, when} from './text';
import './round.css';

export const title = 'Signal: monta keskustelua kerralla';
export const check = {
  ready: '[data-testid="d-stage"]',
  clicks: [
    ['[data-testid="d-more"]', '[data-testid="d-pick-aino-2"]', '[data-testid="d-all"]', '[data-testid="d-all-ok"]', '[data-testid="d-pick-n-0133"]', '[data-testid="d-sync"]', '[data-testid="d-sync-done"]', '[data-testid="d-also-0"]', '[data-testid="d-ex-n-0133"]', '[data-testid="d-chips-more"]', '[data-testid="d-try"]', '.kv-desk [data-testid="search-clear"]', '[data-testid="d-show-all"]', '[data-testid="d-undo-0"]', '[data-testid="d-all"]', '[data-testid="d-all-ok"]', '[data-testid="d-save"]', '[data-testid="d-change"]', '[data-testid="scene-fresh"]', '[data-testid="d-all"]'],
    ['[data-testid="d-f-d7"]', '[data-testid="d-pick-otso"]', '[data-testid="d-f-d30"]', '[data-testid="d-pick-ronja"]', '[data-testid="d-f-unknown"]', '[data-testid="d-pick-matti-2"]', '[data-testid="d-try"]', '[data-testid="d-f-all"]', '.kv-desk [data-testid="search-clear"]', '[data-testid="d-sync"]', '[data-testid="d-sync-done"]', '[data-testid="d-f-d7"]', '[data-testid="d-save"]', '[data-testid="d-change"]', '[data-testid="scene-fresh"]', '[data-testid="d-f-d30"]'],
    ['[data-testid="d-pick-mikko"]', '[data-testid="d-f-d7"]', '[data-testid="d-bulk"]', '[data-testid="d-pick-n-0144"]', '[data-testid="d-sync"]', '[data-testid="d-sync-done"]', '[data-testid="d-also-0"]', '[data-testid="d-f-all"]', '[data-testid="d-try-3"]', '[data-testid="d-bulk"]', '[data-testid="d-undo-0"]', '[data-testid="d-save"]', '[data-testid="d-change"]', '[data-testid="scene-fresh"]', '[data-testid="d-f-unknown"]'],
  ],
};

// signal-chat-picker-numbers-no-names, round 3: a riff on the chosen Rivillä
// picker (ten recent chats, search, A–Ö on request, chips, one-line privacy
// note, distinguishing line on same-named and unnamed rows, delayed sync).
// The axis: how much one action may select.
//   1 · Kaikki listatut  one action selects every selectable row the host
//                        delivered, after a summary of what that is.
//   2 · Aikarajaus       a filter by observed activity (7 / 30 days, unknown
//                        apart) narrows the list; every tick is still single.
//   3 · Kaikki osumat    the same filter and the search define a scope, and
//                        one action selects exactly what that scope shows.
// Same in all three: a bulk action is a snapshot of chat ids, never a rule;
// later data never widens it; nothing is granted before Tallenna.

setPersonalLanguage('fi');
const NAMES = ['1 · Kaikki listatut', '2 · Aikarajaus', '3 · Kaikki osumat'];
const LINES = [
  '1 · Kaikki listatut: yksi painike valitsee jokaisen valittavan keskustelun, jonka lista nyt näyttää; ennen sitä näet, mitä joukkoon kuuluu.',
  '2 · Aikarajaus: lista rajataan havaitun viestiajan mukaan (7 päivää, 30 päivää, ei havaittua aikaa erikseen); jokainen keskustelu valitaan silti itse.',
  '3 · Kaikki osumat: haku ja aikarajaus määräävät joukon, ja yksi painike valitsee juuri ne osumat, jotka rajaus näyttää.',
];
const RECOMMEND = 'Suositus: 2 · Aikarajaus. Valinta antaa agentille luvan lukea ja lähettää nimissäsi, ja useimmista keskusteluista ei ole havaittua aikaa; rajaus auttaa löytämään, mutta jokainen lupa pysyy omana päätöksenään.';
const SYNC_MS = 1400;
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(new URLSearchParams(location.search).get('v') ?? 1) - 1));
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';

type Dir = 0 | 1 | 2;
type Sync = 'idle' | 'busy' | 'done';
/** One bulk action: the scope as words, the ids it covered then, and the ids it newly ticked. */
type Batch = {q: string; filter: Filter; label: string; ids: string[]; added: string[]};

const tone = (c: View) => ((c.name.codePointAt(c.source === 'number' ? 14 : 0) ?? 0) % 4) as 0 | 1 | 2 | 3;
const initial = (c: View) => (c.source === 'number' ? '#' : c.group ? c.name[0] : c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)).toLocaleUpperCase('fi');
const tail = (c: View) => (c.number ?? '').replace(/\D/g, '').slice(-4);
/** The name as chips and the saved card show it: a twin carries its number's end. */
const short = (all: View[], c: View) => (twins(all, c).length ? `${c.name} ·${tail(c)}` : c.name);
const byId = (all: View[], id: string) => all.find((c) => c.id === id)!;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The selectable chats a search and a time filter leave. Groups are never part of a bulk scope. */
const scopeOf = (all: View[], q: string, filter: Filter) => (q ? search(all, q) : all).filter((c) => !c.group && inBand(c, filter));
const scopeLabel = (q: string, filter: Filter) => [filter === 'all' ? null : FILTERS.find((f) => f.id === filter)!.label, q ? `haku «${q}»` : null].filter(Boolean).join(' · ') || 'kaikki listatut';
/** What a person should know about a set before ticking all of it. */
function facts(all: View[], list: View[]) {
  const names = [...new Set(list.filter((c) => twins(all, c).length).map((c) => c.name))];
  return {numbers: list.filter((c) => c.source === 'number').length, unknown: list.filter((c) => c.ago === undefined).length,
    same: names.map((n) => `${n} ×${list.filter((c) => c.name === n).length}`)};
}

/** One quiet line under the name: observed time, and what kind of row it is. */
function meta(c: View): string {
  if (c.group) return `ryhmä, ${c.group} jäsentä · ei vielä valittavissa`;
  const bits = [when(c.ago)];
  if (c.source === 'profile') bits.push('nimi Signal-profiilista');
  if (c.source === 'number') bits.push('ei nimeä puhelimessa eikä Signalissa');
  if (c.was) bits.push(`ennen ${c.was}`);
  return bits.join(' · ');
}
/** What tells two same-named chats apart, as the host could know it. */
const tell = (c: View) => [c.number, c.profile ? `Signalissa «${c.profile}»` : null, c.shared ? `myös ryhmässä ${c.shared}` : null].filter(Boolean).join(' · ');

const Avatar = ({c}: {c: View}) => <span className={`kv-av${c.group ? ' group' : ''}`}><LetterMark mark={initial(c)} tone={tone(c)} small /></span>;

/** The chosen Rivillä row: only same-named and unnamed rows carry the distinguishing line. */
function Row({c, all, px, on, set, left}: {c: View; all: View[]; px: string; on: boolean; set: (on: boolean) => void; left: boolean}) {
  const same = twins(all, c).length > 0;
  const tag = left ? 'jätetty pois' : c.isNew ? 'uusi' : c.was ? 'uusi nimi' : c.fresh ? 'uusi viesti' : null;
  return (
    <Checkbox className={`kv-row${same || c.source === 'number' ? ' kv-told' : ''}`} isDisabled={Boolean(c.group)} isSelected={on} onChange={set} data-testid={`${px}-pick-${c.id}`}>
      <span className="kv-box" aria-hidden="true"><Icon name="check" /></span>
      <Avatar c={c} />
      <span className="kv-who">
        <span className="kv-name"><b>{c.name}</b>{tag ? <span className={`kv-tag${left ? ' left' : ''}`}>{tag}</span> : null}</span>
        <small>{meta(c)}</small>
        {same ? <small className="kv-tell">{tell(c)}</small> : c.source === 'number' ? <small className="kv-tell">Tunnista numerosta. Nimi voi vielä tulla puhelimesta.</small> : null}
      </span>
    </Checkbox>
  );
}

function Privacy({px}: {px: string}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="kv-privacy">
      <p><Icon name="shield" /><span>{PRIVACY}{' '}
        <Button size="inline" variant="quiet" aria-expanded={open} data-testid={`${px}-more`} onPress={() => setOpen(!open)}>{open ? 'Vähemmän' : 'Lisää'}</Button></span></p>
      {open ? <ul data-testid={`${px}-more-panel`}>{PRIVACY_MORE.map((l) => <li key={l}>{l}</li>)}</ul> : null}
    </div>
  );
}

const CHIPS = 6;
/** Selected chats as chips. A long selection folds to its first few and a count; nothing is dropped from it. */
function Chips({px, all, chosen, drop}: {px: string; all: View[]; chosen: string[]; drop: (id: string) => void}) {
  const [open, setOpen] = useState(false);
  if (!chosen.length) return null;
  const shown = open ? chosen : chosen.slice(0, CHIPS);
  return (
    <div className="kv-chosen">
      <p className="kv-h" data-testid={`${px}-count`}>Valittu {chosen.length}</p>
      <div className={`kv-chips${open ? ' open' : ''}`} role="group" aria-label={`Valitut, ${chosen.length}`}>
        {shown.map((id) => { const c = byId(all, id); return (
          <Button key={id} size="inline" presentation="pill" variant="secondary" data-testid={`${px}-chip-${id}`} aria-label={`Poista ${short(all, c)}`} onPress={() => drop(id)}>{short(all, c)}<Icon name="cross" /></Button>
        ); })}
        {chosen.length > CHIPS ? <Button size="inline" variant="quiet" aria-expanded={open} data-testid={`${px}-chips-more`} onPress={() => setOpen(!open)}>{open ? 'Näytä vähemmän' : `ja ${chosen.length - CHIPS} muuta`}</Button> : null}
      </div>
    </div>
  );
}

/** Dashed simulation buttons stand in for typing and for the phone, so the check can drive them. */
const Sim = ({id, children, onPress, disabled}: {id: string; children: ReactNode; onPress: () => void; disabled?: boolean}) => (
  <button type="button" className="kv-sim" data-testid={id} disabled={disabled} onClick={onPress}>{children}</button>
);

function SyncLine({px, sync, start, children}: {px: string; sync: Sync; start: () => void; children?: ReactNode}) {
  if (sync === 'done') return <div className="kv-sync done" role="status" data-testid={`${px}-sync-done`}>{children}</div>;
  return (
    <div className="kv-sync" role="status">
      <p>{sync === 'busy' ? <><span className="kv-spin" aria-hidden="true" /><span>Puhelin lähettää nimiä…</span></> : <><Icon name="phone" /><span>Nimiä tulee vielä puhelimesta. Nimetön rivi voi saada nimen.</span></>}</p>
      {sync === 'idle' ? <Sim id={`${px}-sync`} onPress={start}>Simuloi: puhelin lähettää nimet, uuden keskustelun ja viestin</Sim> : null}
    </div>
  );
}

/** Time filter as a radio group: arrow keys move, each option carries its count of selectable chats. */
function TimeFilter({px, all, filter, setFilter, scene}: {px: string; all: View[]; filter: Filter; setFilter: (f: Filter) => void; scene: Scene}) {
  const direct = all.filter((c) => !c.group);
  return (
    <div className="kv-time">
      <RadioGroup className="kv-filter" aria-label="Rajaa havaitun viestiajan mukaan" orientation="horizontal" value={filter} onChange={(v) => setFilter(v as Filter)}>
        {FILTERS.map((f) => <Radio key={f.id} value={f.id} className="kv-filter-opt" data-testid={`${px}-f-${f.id}`}>{f.label}<span className="kv-n">{direct.filter((c) => inBand(c, f.id)).length}</span></Radio>)}
      </RadioGroup>
      <p className="kv-quiet">Aika on viimeisin viesti, jonka Habitat on itse nähnyt ({SINCE[scene]}). Signalin vanhempaa historiaa ei tunneta: «ei havaittua aikaa» ei tarkoita hiljaista keskustelua.</p>
    </div>
  );
}

/** Direction 1: what «all listed» is, said before it is selected. */
function AllPanel({px, all, chosen, done, cancel}: {px: string; all: View[]; chosen: string[]; done: () => void; cancel: () => void}) {
  const list = scopeOf(all, '', 'all'); const f = facts(all, list);
  const add = list.filter((c) => !chosen.includes(c.id)).length; const groups = all.length - list.length;
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => { ok.current?.focus({preventScroll: true}); }, []);
  return (
    <div className="kv-scope" role="group" aria-label="Valitse kaikki listatut" data-testid={`${px}-all-panel`} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cancel(); } }}>
      <p className="kv-scope-h"><b>Valitaan {plural(list.length, 'keskustelu', 'keskustelua')}:</b> jokainen, jonka lista nyt näyttää ja jonka voi valita.{add < list.length ? ` ${list.length - add} on jo valittu.` : ''}</p>
      <ul>
        <li>{list.length - f.numbers} nimellä, {f.numbers} pelkällä numerolla ilman nimeä</li>
        {f.same.length ? <li>samannimisiä mukana: {f.same.join(', ')}</li> : null}
        <li>{f.unknown}:sta ei ole havaittua viestiaikaa</li>
        <li>{plural(groups, 'ryhmä', 'ryhmää')} jää pois, koska ryhmiä ei voi vielä valita</li>
        <li>Lista näyttää enintään {LIMIT} keskustelua, nyt {all.length}. Puhelimessa voi olla muita; niitä tämä ei koske.</li>
      </ul>
      <p className="kv-scope-h">Myöhemmin listaan tulevia ei lisätä. Mitään ei anneta ennen Tallennaa.</p>
      <div className="kv-scope-foot">
        <Button size="row" variant="secondary" data-testid={`${px}-all-cancel`} onPress={cancel}>Peruuta</Button>
        <Button size="row" variant="primary" ref={ok} data-testid={`${px}-all-ok`} onPress={done}>Valitse {list.length}</Button>
      </div>
    </div>
  );
}

/** A bulk action stays visible until undone: its scope, what was left out of it, and what has since come to match it. */
function BatchNote({px, i, all, b, chosen, undo, restore, also}: {px: string; i: number; all: View[]; b: Batch; chosen: string[]; undo: () => void; restore: (id: string) => void; also: (ids: string[]) => void}) {
  const left = b.ids.filter((id) => !chosen.includes(id));
  const late = scopeOf(all, b.q, b.filter).filter((c) => !b.ids.includes(c.id) && !chosen.includes(c.id));
  return (
    <div className="kv-batch" role="group" aria-label={`Kerralla valittu: ${b.label}`} data-testid={`${px}-batch-${i}`}>
      <p><Icon name="check" /><span>Valitsit kerralla <b>{b.label}</b>: {plural(b.ids.length, 'keskustelu', 'keskustelua')}{b.added.length < b.ids.length ? `, joista ${b.ids.length - b.added.length} oli jo valittu` : ''}.</span>
        <Button size="inline" variant="quiet" data-testid={`${px}-undo-${i}`} onPress={undo}>Kumoa</Button></p>
      {left.length ? (
        <div className="kv-left"><span>Jätit pois {left.length}:</span>
          {left.map((id) => <Button key={id} size="inline" presentation="pill" variant="secondary" data-testid={`${px}-ex-${id}`} aria-label={`Palauta ${short(all, byId(all, id))} valintaan`} onPress={() => restore(id)}><s>{short(all, byId(all, id))}</s><Icon name="plus" /></Button>)}
        </div>
      ) : null}
      {late.length ? (
        <div className="kv-late" data-testid={`${px}-late-${i}`}><span>Tämän jälkeen rajaukseen sopii {plural(late.length, 'uusi', 'uutta')}: {late.map((c) => short(all, c)).join(', ')}. Ei valittu.</span>
          <Button size="inline" variant="quiet" data-testid={`${px}-also-${i}`} onPress={() => also(late.map((c) => c.id))}>Valitse {late.length === 1 ? 'myös se' : 'myös ne'}</Button>
        </div>
      ) : null}
    </div>
  );
}

// ---------- The dialog ----------

function Picker({dir, px, scene, all, sync, startSync, chosen, setChosen, batches, setBatches}: {
  dir: Dir; px: string; scene: Scene; all: View[]; sync: Sync; startSync: () => void; chosen: string[]; setChosen: (c: string[]) => void; batches: Batch[]; setBatches: (b: Batch[]) => void;
}) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState('');
  const allButton = useRef<HTMLButtonElement>(null);

  const drop = (id: string) => setChosen(chosen.filter((x) => x !== id));
  const toggle = (id: string) => (on: boolean) => (on ? setChosen([...chosen, id]) : drop(id));
  const left = new Set(batches.flatMap((b) => b.ids).filter((id) => !chosen.includes(id)));
  const row = (c: View) => <Row key={c.id} c={c} all={all} px={px} on={chosen.includes(c.id)} set={toggle(c.id)} left={left.has(c.id)} />;

  // A bulk action copies the ids in scope now. It is not kept as a rule.
  const bulk = (bq: string, bf: Filter) => {
    const ids = scopeOf(all, bq, bf).map((c) => c.id); const added = ids.filter((id) => !chosen.includes(id));
    setChosen([...chosen, ...added]); setBatches([...batches, {q: bq, filter: bf, label: scopeLabel(bq, bf), ids, added}]); setNotice('');
  };
  const undo = (i: number) => {
    const b = batches[i]; const gone = b.added.filter((id) => chosen.includes(id)); const kept = chosen.length - gone.length;
    setChosen(chosen.filter((id) => !b.added.includes(id))); setBatches(batches.filter((_, j) => j !== i));
    setNotice(`Kumottu: ${plural(gone.length, 'valinta', 'valintaa')} poistettu.${kept ? ` ${plural(kept, 'muu valintasi', 'muuta valintaasi')} pysyi.` : ''}`);
  };
  const also = (i: number, ids: string[]) => { setChosen([...chosen, ...ids]); setBatches(batches.map((b, j) => (j === i ? {...b, ids: [...b.ids, ...ids], added: [...b.added, ...ids]} : b))); };

  const narrowed = Boolean(q) || filter !== 'all';
  const scope = scopeOf(all, q, filter);
  const hits = q ? search(all, q).filter((c) => filter === 'all' || (!c.group && inBand(c, filter))) : filter === 'unknown' ? alpha(scope) : byTime(scope);
  const hidden = narrowed ? chosen.filter((id) => !hits.some((c) => c.id === id)).length : 0;
  const head = all.slice(0, RECENT); const seen = head.filter((c) => c.ago !== undefined); const unseen = head.filter((c) => c.ago === undefined);
  const selectable = scopeOf(all, '', 'all');
  const toAdd = scope.filter((c) => !chosen.includes(c.id)).length; const f = facts(all, scope);
  const renamedPicked = chosen.filter((id) => RENAMED.includes(id));
  const fresh = all.filter((c) => c.isNew);

  return (
    <>
      <SyncLine px={px} sync={sync} start={startSync}>
        <p><Icon name="check" /><span>Puhelimelta tuli {RENAMED.length} nimeä ja {plural(fresh.length, 'uusi keskustelu', 'uutta keskustelua')} ({fresh.map((c) => c.name).join(', ')}). Valintasi pysyivät ennallaan; mitään ei valittu puolestasi.{renamedPicked.map((id) => <span key={id}> Valitsemasi <span className="kv-nw">{byId(all, id).was}</span> on {byId(all, id).name}.</span>)}</span></p>
      </SyncLine>
      <div className="kv-searchrow">
        <SearchField data-testid={`${px}-search`} label="Hae" placeholder="Nimi, Signal-nimi tai numeron osa" value={q} onChange={setQ} onClear={() => setQ('')}
          resultSummary={q ? (hits.length ? `${hits.length} osumaa` : 'Ei osumia') : ''} />
        <div className="kv-trys"><Sim id={`${px}-try`} onPress={() => setQ('aino')}>Kokeile: kirjoita «aino»</Sim><Sim id={`${px}-try-2`} onPress={() => setQ('014')}>Kokeile: kirjoita «014»</Sim><Sim id={`${px}-try-3`} onPress={() => setQ('esimerkki')}>Kokeile: kirjoita «esimerkki»</Sim></div>
      </div>
      {dir > 0 ? <TimeFilter px={px} all={all} filter={filter} setFilter={setFilter} scene={scene} /> : null}
      {dir === 0 ? (asking ? <AllPanel px={px} all={all} chosen={chosen} cancel={() => { setAsking(false); requestAnimationFrame(() => allButton.current?.focus({preventScroll: true})); }} done={() => { bulk('', 'all'); setAsking(false); }} /> : (
        <div className="kv-bulk">
          <span>{selectable.every((c) => chosen.includes(c.id)) ? `Kaikki ${selectable.length} listattua on valittu.` : `Listassa on ${selectable.length} valittavaa keskustelua.`}</span>
          <Button size="row" variant="secondary" ref={allButton} data-testid={`${px}-all`} isDisabled={selectable.every((c) => chosen.includes(c.id))} onPress={() => setAsking(true)}>Valitse kaikki listatut…</Button>
        </div>
      )) : null}
      {dir === 2 ? (
        <div className="kv-bulk" data-testid={`${px}-scope`}>
          {narrowed ? (
            <>
              <span><b>{scopeLabel(q, filter)}</b>: {plural(scope.length, 'valittava keskustelu', 'valittavaa keskustelua')}{f.numbers ? `, ${f.numbers} pelkällä numerolla` : ''}{f.same.length ? ` · samannimisiä: ${f.same.join(', ')}` : ''}{scope.length - toAdd ? ` · ${scope.length - toAdd} jo valittu` : ''}.{filter === 'unknown' ? ' Näiden viestiaikaa ei tunneta.' : ''}</span>
              <Button size="row" variant="secondary" data-testid={`${px}-bulk`} isDisabled={!toAdd} onPress={() => bulk(q, filter)}>{toAdd ? (toAdd === scope.length ? `Valitse nämä ${scope.length}` : `Valitse loput ${toAdd}`) : 'Kaikki osumat valittu'}</Button>
            </>
          ) : <span>Rajaa haulla tai ajalla, niin voit valita kaikki osumat kerralla. Koko listaa ei valita yhdellä painalluksella.</span>}
        </div>
      ) : null}
      {batches.length || notice ? (
        <div className="kv-batches">
          {batches.map((b, i) => <BatchNote key={`${b.label}-${b.ids.length}-${i}`} px={px} i={i} all={all} b={b} chosen={chosen} undo={() => undo(i)} restore={(id) => setChosen([...chosen, id])} also={(ids) => also(i, ids)} />)}
          {notice ? <p className="kv-quiet" role="status" data-testid={`${px}-notice`}>{notice}</p> : null}
        </div>
      ) : null}
      <Chips px={px} all={all} chosen={chosen} drop={drop} />
      {hidden ? <p className="kv-hidden" role="status" data-testid={`${px}-hidden`}><Icon name="eyeOff" /><span>{plural(hidden, 'valittu ei näy', 'valittua ei näy')} tässä rajauksessa. {hidden === 1 ? 'Se pysyy valittuna.' : 'Ne pysyvät valittuina.'}</span></p> : null}
      <div className="kv-list" role="group" aria-label="Keskustelut" data-testid={`${px}-list`}>
        {narrowed ? (hits.length ? <><p className="kv-h">{scopeLabel(q, filter)} ({hits.length})</p>{hits.map(row)}</> : <p className="kv-quiet">Ei osumia tällä rajauksella. {filter === 'all' ? 'Nimi voi vielä tulla puhelimesta; numeron osalla löytyy heti.' : 'Keskustelu voi silti olla listassa: kokeile «Kaikki» tai «Ei havaittua aikaa».'}</p>) : (
          <>
            {seen.length ? <><p className="kv-h">Viimeisimmät</p>{seen.map(row)}</> : null}
            {unseen.length ? <><p className="kv-h">Ei havaittua aikaa · A–Ö</p>{unseen.map(row)}</> : null}
            {showAll ? <><p className="kv-h">Kaikki A–Ö</p>{alpha(all.slice(RECENT)).map(row)}</> : (
              <Button size="row" variant="quiet" data-testid={`${px}-show-all`} onPress={() => setShowAll(true)}>Näytä kaikki {all.length} keskustelua</Button>
            )}
          </>
        )}
      </div>
    </>
  );
}

function savedLine(all: View[], saved: string[]): string {
  if (!saved.length) return 'Agentti ei lue mitään';
  const names = saved.slice(0, 3).map((id) => short(all, byId(all, id))).join(', ');
  return saved.length > 3 ? `Agentti lukee ${saved.length} keskustelua: ${names} ja ${saved.length - 3} muuta. Uusia ei lisätä itsestään.` : `Agentti lukee: ${names}`;
}

function SettingsBehind({px, all, saved, open, change}: {px: string; all: View[]; saved: string[] | null; open: boolean; change: () => void}) {
  return (
    <div className="kv-settings-page" aria-hidden={open || undefined}>
      <p className="kv-crumb">Asetukset › Tiedot agenteille</p>
      <h3 className="ig-h3">Viestisovellukset</h3>
      <Surface as="article" pad="none" className="ig-card" data-testid={`${px}-card`}>
        <div className="ig-acc">
          <LetterMark mark="S" tone={0} />
          <div><span className="ig-rn">Signal</span><span className="ig-meta">{saved ? savedLine(all, saved) : 'Linkitetty · agentti ei lue mitään'}</span></div>
          <Button size="row" variant="secondary" data-testid={`${px}-change`} onPress={change}>{saved ? 'Muuta' : 'Valitse'}</Button>
        </div>
      </Surface>
    </div>
  );
}

function Flow({dir, px, scene}: {dir: Dir; px: string; scene: Scene}) {
  const [sync, setSync] = useState<Sync>('idle');
  const [chosen, setChosen] = useState<string[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [open, setOpen] = useState(true);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const all = views(scene, sync === 'done');
  // The sync renames rows by id and may add rows. It never adds or removes a choice.
  const startSync = () => { setSync('busy'); timer.current = window.setTimeout(() => setSync('done'), SYNC_MS); };
  const label = chosen.length ? `Tallenna (${chosen.length})` : saved?.length ? 'Tallenna tyhjänä' : 'Valitse keskustelu';
  return (
    <div className={`kv-settings${open ? ' dimmed' : ''}`}>
      <SettingsBehind px={px} all={all} saved={saved} open={open} change={() => { setChosen(saved ?? []); setBatches([]); setOpen(true); }} />
      {open ? (
        <div className="kv-scrim">
          <div className="ah-dialog kv-dlg" role="dialog" aria-label="Signal: valitse keskustelut" data-testid={`${px}-dialog`}>
            <div className="ig-dh">
              <LetterMark mark="S" tone={0} small />
              <h2>{saved ? 'Muuta valittuja keskusteluja' : 'Mitkä keskustelut agentti lukee?'}</h2>
              <Button size="row" variant="quiet" presentation="icon" aria-label="Sulje" onPress={() => setOpen(false)}><Icon name="cross" /></Button>
            </div>
            {saved ? null : <p className="kv-linked"><Icon name="check" /><span>{LINKED[scene]}</span></p>}
            <Privacy px={px} />
            <Picker dir={dir} px={px} scene={scene} all={all} sync={sync} startSync={startSync} chosen={chosen} setChosen={setChosen} batches={batches} setBatches={setBatches} />
            <div className="kv-foot">
              <Button size="page" variant="secondary" onPress={() => setOpen(false)}>{saved ? 'Peruuta' : 'Myöhemmin'}</Button>
              <Button size="page" variant="primary" data-testid={`${px}-save`} isDisabled={!chosen.length && !saved?.length} onPress={() => { setSaved(chosen); setOpen(false); }}>{label}</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Page({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [scene, setScene] = useState<Scene>('linked');
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  return (
    <div className="kv-review" data-direction={direction + 1}>
      <header className="kv-bar">
        <strong>{title}</strong>
        <label>Teema <select value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="kv-scene" role="group" aria-label="Simuloitu tilanne">
          <button type="button" className="kv-sim" aria-pressed={scene === 'linked'} data-testid="scene-linked" onClick={() => setScene('linked')}>Tilanne: linkitetty 9.11.</button>
          <button type="button" className="kv-sim" aria-pressed={scene === 'fresh'} data-testid="scene-fresh" onClick={() => setScene('fresh')}>Tilanne: juuri linkitetty</button>
        </span>
        <span className="kv-note">{NOTE}</span>
        <ol className="kv-lines" data-testid="direction-lines">{LINES.map((l, i) => <li key={l} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}</ol>
        <p className="kv-recommend">{RECOMMEND}</p>
      </header>
      <main className="kv-stage" data-testid="d-stage">
        <section className="kv-desk" aria-label="Työpöytä"><Flow key={`${direction}-${scene}`} dir={direction as Dir} px="d" scene={scene} /></section>
        <figure className="kv-phone" aria-label="Puhelin">
          <div className="kv-phone-screen"><Flow key={`${direction}-${scene}`} dir={direction as Dir} px="p" scene={scene} /></div>
          <figcaption>Puhelimella</figcaption>
        </figure>
      </main>
    </div>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <Page key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
