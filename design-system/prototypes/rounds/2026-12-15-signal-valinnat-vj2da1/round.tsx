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
import {alpha, ARRIVED, bucket, inSpan, MAX_DELIVERED, NOTE, OBSERVED_SINCE, PRIVACY, PRIVACY_MORE, RECENT, RENAMED, search, type Span, SPANS, twins, type View, views, when} from './text';
import './round.css';

export const title = 'Signal: monta keskustelua kerralla';
export const check = {
  ready: '[data-testid="d-stage"]',
  clicks: [
    ['[data-testid="d-bulk"]', '[data-testid="d-preview-names"]', '[data-testid="d-apply"]', '[data-testid="d-pick-aino-2"]', '[data-testid="d-pick-n-0133"]', '[data-testid="d-sync"]', '[data-testid="d-sync-done"]', '[data-testid="d-chips-more"]', '[data-testid="d-undo"]', '[data-testid="d-bulk"]', '[data-testid="d-apply"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
    ['[data-testid="d-span-d7"]', '[data-testid="d-pick-rasmus"]', '[data-testid="d-pick-aino-1"]', '[data-testid="d-span-d30"]', '[data-testid="d-pick-kalle"]', '[data-testid="d-span-unknown"]', '[data-testid="d-pick-mummo"]', '[data-testid="d-sync"]', '[data-testid="d-span-all"]', '[data-testid="d-show-all"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
    ['[data-testid="d-try"]', '[data-testid="d-bulk"]', '[data-testid="d-sync"]', '[data-testid="d-preview-changed"]', '[data-testid="d-apply"]', '[data-testid="d-bulk"]', '[data-testid="d-cancel"]', '.kv-desk [data-testid="search-clear"]', '[data-testid="d-span-d7"]', '[data-testid="d-bulk"]', '[data-testid="d-apply"]', '[data-testid="d-pick-n-0144"]', '[data-testid="d-span-unknown"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
  ],
};

// signal-chat-picker-numbers-no-names, bulk round. Riffs on the chosen
// Rivillä picker (twins and bare numbers told apart on the row, search,
// recent ten, A–Ö, chips, privacy line, delayed sync) and adds ways to pick
// many chats at once. The axis: how much one press selects.
//   1 · Kaikki listatut   one control selects every direct chat the host
//                         listed; exceptions are unticked afterwards.
//   2 · Rajaa ja poimi    a filter by observed activity (7 / 30 days,
//                         unknown on its own); every chat is still ticked
//                         one by one.
//   3 · Valitse osumat    whatever the search and time filter currently
//                         show can be selected in one press.
// Same in all three: the count and scope show before anything is selected,
// a bulk choice can be undone, hidden choices stay chosen and are counted,
// data that changes later never widens a choice, nothing covers future
// chats, and nothing is granted before Tallenna.

setPersonalLanguage('fi');
const NAMES = ['1 · Kaikki listatut', '2 · Rajaa ja poimi', '3 · Valitse osumat'];
const LINES = [
  '1 · Kaikki listatut: yksi painike valitsee kaikki listan yksityiskeskustelut; määrä ja koostumus näkyvät ennen valintaa, poikkeukset rastitaan pois.',
  '2 · Rajaa ja poimi: rajaa havaitun viestiaktiivisuuden mukaan (7 pv, 30 pv, ei tiedossa) ja rastita jokainen itse; ei joukkovalintaa.',
  '3 · Valitse osumat: haku ja aikarajaus näyttävät osumat, ja ne voi valita kerralla esikatselun jälkeen.',
];
const RECOMMEND = 'Suositus: 2 · Rajaa ja poimi. Aikarajaus lyhentää listan juuri siihen, mitä yleensä etsitään, ja jokainen keskustelu, johon agentti voi kirjoittaa nimissäsi, on yhä erikseen rastittu. Joukkovalinta (1 tai 3) tuo vain vähän lisää, kun data tuntee aktiivisuuden harvasta keskustelusta.';
const SYNC_MS = 1400;
const CHIPS_SHOWN = 6;
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(new URLSearchParams(location.search).get('v') ?? 1) - 1));
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';

type Dir = 0 | 1 | 2;
type Sync = 'idle' | 'busy' | 'done';
/** A bulk choice as previewed: what it adds, under which description. */
type Scope = {label: string; add: string[]; all: string[]};

const tone = (c: View) => ((c.name.codePointAt(c.source === 'number' ? 13 : 0) ?? 0) % 4) as 0 | 1 | 2 | 3;
const initial = (c: View) => (c.source === 'number' ? '#' : c.group ? c.name[0] : c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)).toLocaleUpperCase('fi');
const tail = (c: View) => (c.number ?? '').replace(/\D/g, '').slice(-4);
/** The name as chips and the saved card show it: a twin carries its number's end. */
const short = (all: View[], c: View) => (twins(all, c).length ? `${c.name} ·${tail(c)}` : c.name);
const byId = (all: View[], id: string) => all.find((c) => c.id === id)!;
const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

/** One quiet line under the name: observed activity or the honest lack of it. */
function meta(c: View): string {
  const bits = [c.group ? 'ryhmä' : c.ago === undefined ? 'viestejä ei havaittu' : `viesti ${when(c.ago)}`];
  if (c.group) bits.push(`${c.group} jäsentä · ei vielä valittavissa`);
  if (c.source === 'profile') bits.push('nimi Signal-profiilista');
  if (c.source === 'number') bits.push('ei nimeä puhelimessa eikä Signalissa');
  return bits.join(' · ');
}
/** What tells two same-named chats apart, as the host could know it. */
function tell(c: View): string {
  return [c.number, c.profile ? `Signalissa «${c.profile}»` : null, c.shared ? `myös ryhmässä ${c.shared}` : null].filter(Boolean).join(' · ');
}

const Avatar = ({c}: {c: View}) => <span className={`kv-av${c.group ? ' group' : ''}`}><LetterMark mark={initial(c)} tone={tone(c)} small /></span>;

/** The Rivillä row, unchanged: twins and bare numbers carry their distinguishing line. */
function Row({c, all, px, on, set}: {c: View; all: View[]; px: string; on: boolean; set: (on: boolean) => void}) {
  const same = twins(all, c);
  const told = same.length > 0 || c.source === 'number';
  return (
    <Checkbox className={`kv-row${told ? ' kv-told' : ''}`} isDisabled={Boolean(c.group)} isSelected={on} onChange={set} data-testid={`${px}-pick-${c.id}`}>
      <span className="kv-box" aria-hidden="true"><Icon name="check" /></span>
      <Avatar c={c} />
      <span className="kv-who">
        <span className="kv-name"><b>{c.name}</b>{c.was ? <span className="kv-tag">uusi nimi</span> : null}</span>
        <small>{c.was ? `${meta(c)} · ennen ${c.was}` : meta(c)}</small>
        {same.length ? <small className="kv-tell">{tell(c)}</small> : c.source === 'number' ? <small className="kv-tell">Tunnista numerosta. Nimi voi vielä tulla puhelimesta.</small> : null}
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

/** Chips stay one line deep with many choices; the rest open on request. */
function Chips({px, all, chosen, drop}: {px: string; all: View[]; chosen: string[]; drop: (id: string) => void}) {
  const [open, setOpen] = useState(false);
  if (!chosen.length) return null;
  const shown = open ? chosen : chosen.slice(0, CHIPS_SHOWN);
  return (
    <div className="kv-chips" aria-label={`Valitut, ${chosen.length}`} data-testid={`${px}-chips`}>
      <span className="kv-chips-n">Valittu {chosen.length}</span>
      {shown.map((id) => {
        const c = byId(all, id);
        return (
          <Button key={id} size="inline" presentation="pill" variant="secondary" data-testid={`${px}-chip-${id}`} aria-label={`Poista ${short(all, c)}`} onPress={() => drop(id)}>
            {short(all, c)}<Icon name="cross" />
          </Button>
        );
      })}
      {chosen.length > CHIPS_SHOWN ? (
        <Button size="inline" variant="quiet" aria-expanded={open} data-testid={`${px}-chips-more`} onPress={() => setOpen(!open)}>
          {open ? 'Näytä vähemmän' : `+${chosen.length - CHIPS_SHOWN} muuta`}
        </Button>
      ) : null}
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
      <p>{sync === 'busy' ? <><span className="kv-spin" aria-hidden="true" /><span>Puhelin lähettää nimiä…</span></> : <><Icon name="phone" /><span>Nimiä ja keskusteluja tulee vielä puhelimesta.</span></>}</p>
      {sync === 'idle' ? <Sim id={`${px}-sync`} onPress={start}>Simuloi: puhelin lähettää nimet</Sim> : null}
    </div>
  );
}

/** What the list is and is not: the cap, and how little activity is known. */
function ListScope({all}: {all: View[]}) {
  const groups = all.filter((c) => c.group).length;
  return (
    <p className="kv-scope">
      Listassa {all.length} keskustelua, joista {groups} ryhmää (enintään {MAX_DELIVERED}; puhelimessa voi olla muitakin).
      {' '}Viestejä on havaittu vasta {OBSERVED_SINCE} alkaen.
    </p>
  );
}

// ---------- The time filter, directions 2 and 3 ----------

function Spans({px, all, span, setSpan}: {px: string; all: View[]; span: Span; setSpan: (s: Span) => void}) {
  const count = (s: Span) => all.filter((c) => !c.group && inSpan(c, s)).length;
  return (
    <div className="kv-spans-wrap">
      <RadioGroup className="kv-spans" orientation="horizontal" aria-label="Rajaa havaitun viestin mukaan" value={span} onChange={(v) => setSpan(v as Span)}>
        <span className="kv-spans-h" aria-hidden="true">Rajaa:</span>
        {SPANS.map((s) => (
          <Radio key={s.id} value={s.id} className="kv-span" data-testid={`${px}-span-${s.id}`}>
            {s.label} <span className="kv-span-n">{count(s.id)}</span>
          </Radio>
        ))}
      </RadioGroup>
      {span === 'unknown' ? (
        <p className="kv-quiet kv-unknown-note">Yhteys ei ole nähnyt näissä viestejä {OBSERVED_SINCE} jälkeen. Se ei kerro, onko keskustelu hiljainen: vanhempaa historiaa ei tunneta.</p>
      ) : span !== 'all' ? (
        <p className="kv-quiet kv-unknown-note">Vain havaitut viestit. {all.filter((c) => !c.group && c.ago === undefined).length} keskustelun aktiivisuus ei ole tiedossa, joten ne eivät näy tässä.</p>
      ) : null}
    </div>
  );
}

// ---------- The preview every bulk choice passes through ----------

function Preview({px, all, scope, now, cancel, apply}: {px: string; all: View[]; scope: Scope; now: string[]; cancel: () => void; apply: () => void}) {
  const [names, setNames] = useState(false);
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => { ok.current?.focus({preventScroll: true}); ok.current?.scrollIntoView({block: 'nearest'}); }, []);
  const rows = scope.add.map((id) => byId(all, id));
  const by = {d7: 0, d30: 0, older: 0, unknown: 0};
  rows.forEach((c) => { by[bucket(c)]++; });
  const numbers = rows.filter((c) => c.source === 'number').length;
  const same = rows.filter((c) => twins(all, c).length).length;
  const groups = all.filter((c) => c.group).length;
  // The scope was fixed when the preview opened; a later sync changes what
  // would match now, and the difference is shown rather than absorbed.
  const extra = now.filter((id) => !scope.add.includes(id)).length;
  return (
    <div className="kv-preview" role="group" aria-label={`Valitaan ${scope.add.length} keskustelua`} data-testid={`${px}-preview`}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cancel(); } }}>
      <p className="kv-preview-h"><b>Valitaanko {n(scope.add.length, 'keskustelu', 'keskustelua')}?</b> {scope.label}.</p>
      <ul className="kv-preview-list">
        {by.d7 ? <li>{by.d7} joissa viesti havaittu 7 päivän sisällä</li> : null}
        {by.d30 ? <li>{by.d30} joissa viesti havaittu 8–30 päivää sitten</li> : null}
        {by.older ? <li>{by.older} joissa viesti havaittu yli 30 päivää sitten</li> : null}
        {by.unknown ? <li>{by.unknown} joiden aktiivisuus ei ole tiedossa</li> : null}
        {numbers ? <li>{n(numbers, 'pelkkä numero', 'pelkkää numeroa')} ilman nimeä</li> : null}
        {same ? <li>{same} samannimistä (erottuvat numerosta)</li> : null}
      </ul>
      <p className="kv-preview-foot">Agentti voi lukea näitä ja lähettää niihin viestejä nimissäsi. Jo valitut pysyvät. Ryhmiä ({groups}) ei valita. Myöhemmin tulevat keskustelut eivät tule mukaan. Mitään ei anneta ennen Tallennaa.</p>
      {extra ? <p className="kv-preview-warn" data-testid={`${px}-preview-changed`}><Icon name="warning" /><span>Lista muuttui esikatselun aikana: {n(extra, 'uusi keskustelu osuisi', 'uutta keskustelua osuisi')} nyt tähän. Niitä ei valita tällä painalluksella.</span></p> : null}
      {names ? <p className="kv-preview-names" data-testid={`${px}-preview-namelist`}>{rows.map((c) => short(all, c)).join(', ')}</p> : null}
      <div className="kv-preview-actions">
        <Button size="inline" variant="quiet" aria-expanded={names} data-testid={`${px}-preview-names`} onPress={() => setNames(!names)}>{names ? 'Piilota nimet' : `Näytä kaikki ${scope.add.length} nimeä`}</Button>
        <span className="kv-grow" />
        <Button size="row" variant="secondary" data-testid={`${px}-cancel`} onPress={cancel}>Peruuta</Button>
        <Button size="row" variant="primary" ref={ok} data-testid={`${px}-apply`} onPress={apply}>Valitse {scope.add.length}</Button>
      </div>
    </div>
  );
}

// ---------- The dialog ----------

function Picker({dir, px, all, sync, startSync, chosen, setChosen}: {
  dir: Dir; px: string; all: View[]; sync: Sync; startSync: () => void; chosen: string[]; setChosen: (c: string[]) => void;
}) {
  const [q, setQ] = useState('');
  const [span, setSpan] = useState<Span>('all');
  const [showAll, setShowAll] = useState(false);
  const [preview, setPreview] = useState<Scope | null>(null);
  const [undo, setUndo] = useState<{text: string; prev: string[]} | null>(null);
  const [applied, setApplied] = useState<Scope | null>(null);
  const bulkRef = useRef<HTMLButtonElement>(null);

  const narrowedBySpan = dir !== 0 && span !== 'all';
  const narrowed = Boolean(q) || narrowedBySpan;
  const pool = narrowedBySpan ? all.filter((c) => !c.group && inSpan(c, span)) : all;
  const hits = search(pool, q);
  const shownList = !narrowed ? null : span === 'unknown' ? alpha(hits) : hits;
  const drop = (id: string) => setChosen(chosen.filter((x) => x !== id));
  const toggle = (id: string) => (on: boolean) => (on ? setChosen([...chosen, id]) : drop(id));
  const free = (list: View[]) => list.filter((c) => !c.group && !chosen.includes(c.id)).map((c) => c.id);
  const hidden = narrowed ? chosen.filter((id) => !hits.some((c) => c.id === id)).length : 0;
  // Focus returns to the bulk control, or to Kumoa when the control is gone.
  const closePreview = () => { setPreview(null); requestAnimationFrame(() => (bulkRef.current ?? document.querySelector<HTMLElement>(`[data-testid="${px}-undo"]`))?.focus({preventScroll: true})); };
  const doApply = () => {
    if (!preview) return;
    setUndo({text: `Valittiin ${n(preview.add.length, 'keskustelu', 'keskustelua')}`, prev: chosen});
    setChosen([...chosen, ...preview.add]);
    setApplied(preview);
    closePreview();
  };
  const doUndo = () => { if (undo) { setChosen(undo.prev); setUndo(null); setApplied(null); } };
  const clearAll = () => { setUndo({text: 'Valinta tyhjennettiin', prev: chosen}); setChosen([]); setApplied(null); };
  // Exceptions: what the last bulk choice covered and the person then unticked.
  const exceptions = applied ? applied.all.filter((id) => !chosen.includes(id)) : [];

  // Direction 1 selects the whole delivered list; direction 3 whatever the
  // search and time filter show. Both fix the scope at preview time.
  const listScope = (): Scope => ({label: 'Kaikki listan yksityiskeskustelut', add: free(all), all: all.filter((c) => !c.group).map((c) => c.id)});
  const matchLabel = () => {
    const bits = [q ? `haulla «${q}»` : null, span !== 'all' ? SPANS.find((s) => s.id === span)!.scope : null].filter(Boolean);
    return `Osumat: ${bits.join(', ')}`;
  };
  const matchScope = (): Scope => ({label: matchLabel(), add: free(hits), all: hits.filter((c) => !c.group).map((c) => c.id)});
  const nowFree = preview ? free(dir === 0 ? all : hits) : [];

  const bulkBar = () => {
    if (dir === 1 || preview) return null;
    if (dir === 0) {
      if (q) return null;
      const left = free(all).length;
      const total = all.filter((c) => !c.group).length;
      const newLeft = free(all).filter((id) => ARRIVED.includes(id)).length;
      return (
        <div className="kv-bulk">
          {left ? (
            <Button size="row" variant="secondary" ref={bulkRef} data-testid={`${px}-bulk`} isDisabled={Boolean(preview)} onPress={() => setPreview(listScope())}>
              {chosen.length ? `Valitse loput ${left} listattua…` : `Valitse kaikki listatut (${left})…`}
            </Button>
          ) : null}
          {left && applied && newLeft ? <span className="kv-quiet" data-testid={`${px}-new-left`}>Joista {newLeft} tuli listaan valinnan jälkeen; niitä ei valittu.</span> : null}
          {left ? null : (
            <><span className="kv-bulk-done"><Icon name="check" />Kaikki {total} listattua valittu</span>
              <Button size="row" variant="quiet" data-testid={`${px}-clear`} onPress={clearAll}>Tyhjennä valinta</Button></>
          )}
        </div>
      );
    }
    if (!narrowed) return <div className="kv-bulk"><span className="kv-quiet">Rajaa haulla tai ajalla, niin osumat voi valita kerralla.</span></div>;
    const left = free(hits).length;
    return (
      <div className="kv-bulk">
        {left ? (
          <Button size="row" variant="secondary" ref={bulkRef} data-testid={`${px}-bulk`} isDisabled={Boolean(preview)} onPress={() => setPreview(matchScope())}>
            {left === hits.filter((c) => !c.group).length ? `Valitse kaikki ${left} osumaa…` : `Valitse loput ${left} osumaa…`}
          </Button>
        ) : hits.some((c) => !c.group) ? <span className="kv-bulk-done"><Icon name="check" />Kaikki osumat valittu</span> : null}
      </div>
    );
  };

  const rows = (list: View[]) => list.map((c) => <Row key={c.id} c={c} all={all} px={px} on={chosen.includes(c.id)} set={toggle(c.id)} />);
  const recent = all.slice(0, RECENT);
  const older = alpha(all.slice(RECENT));
  const renamedPicked = chosen.filter((id) => RENAMED.includes(id));
  const arrived = ARRIVED.length;

  return (
    <>
      <SyncLine px={px} sync={sync} start={startSync}>
        <p><Icon name="check" /><span>Puhelimelta tuli {RENAMED.length} nimeä ja {arrived} uutta keskustelua. Valintasi pysyivät ennallaan; uusia ei valittu.
          {renamedPicked.map((id) => <span key={id}> Valitsemasi <span className="kv-nw">{byId(all, id).was}</span> on {byId(all, id).name}.</span>)}</span></p>
      </SyncLine>
      <div className="kv-searchrow">
        <SearchField data-testid={`${px}-search`} label="Hae" placeholder="Nimi, Signal-nimi tai numeron osa" value={q} onChange={setQ} onClear={() => setQ('')}
          resultSummary={q ? (hits.length ? `${hits.length} osumaa` : 'Ei osumia') : ''} />
        <div className="kv-trys"><Sim id={`${px}-try`} onPress={() => setQ('aino')}>Kokeile: kirjoita «aino»</Sim><Sim id={`${px}-try-2`} onPress={() => setQ('014')}>Kokeile: kirjoita «014»</Sim></div>
      </div>
      {dir !== 0 ? <Spans px={px} all={all} span={span} setSpan={setSpan} /> : null}
      <Chips px={px} all={all} chosen={chosen} drop={drop} />
      {undo ? (
        <div className="kv-undo" role="status" data-testid={`${px}-undo-bar`}>
          <span>{undo.text}.</span>
          <Button size="inline" variant="quiet" data-testid={`${px}-undo`} onPress={doUndo}>Kumoa</Button>
        </div>
      ) : null}
      {exceptions.length ? (
        <p className="kv-except" data-testid={`${px}-except`}>
          <Icon name="info" /><span>Joukosta jätetty pois {exceptions.length}: {exceptions.slice(0, 4).map((id) => short(all, byId(all, id))).join(', ')}{exceptions.length > 4 ? ` ja ${exceptions.length - 4} muuta` : ''}.</span>
        </p>
      ) : null}
      {hidden ? <p className="kv-hidden" data-testid={`${px}-hidden`}><Icon name="info" /><span>{n(hidden, 'valittu ei näy', 'valittua ei näy')} tässä rajauksessa. Ne pysyvät valittuina.</span></p> : null}
      {bulkBar()}
      {preview ? <Preview px={px} all={all} scope={preview} now={nowFree} cancel={closePreview} apply={doApply} /> : null}
      <div className="kv-list" role="group" aria-label="Keskustelut" data-testid={`${px}-list`}>
        {shownList ? (shownList.length ? rows(shownList) : <p className="kv-quiet">Ei osumia. Nimi voi vielä tulla puhelimesta; numeron osalla löytyy heti.</p>) : (
          <>
            <p className="kv-h">Viimeisimmät</p>
            {rows(recent)}
            {showAll ? <><p className="kv-h">Kaikki A–Ö</p>{rows(older)}</> : (
              <Button size="row" variant="quiet" data-testid={`${px}-show-all`} onPress={() => setShowAll(true)}>Näytä kaikki {all.length} keskustelua</Button>
            )}
          </>
        )}
      </div>
      <ListScope all={all} />
    </>
  );
}

function SettingsBehind({px, all, saved, open, change}: {px: string; all: View[]; saved: string[] | null; open: boolean; change: () => void}) {
  const names = saved?.slice(0, 3).map((id) => short(all, byId(all, id))).join(', ');
  return (
    <div className="kv-settings-page" aria-hidden={open || undefined}>
      <p className="kv-crumb">Asetukset › Tiedot agenteille</p>
      <h3 className="ig-h3">Viestisovellukset</h3>
      <Surface as="article" pad="none" className="ig-card" data-testid={`${px}-card`}>
        <div className="ig-acc">
          <LetterMark mark="S" tone={0} />
          <div><span className="ig-rn">Signal</span>
            <span className="ig-meta">{saved ? (saved.length ? `Agentti lukee ${n(saved.length, 'keskustelun', 'keskustelua')}: ${names}${saved.length > 3 ? ` ja ${saved.length - 3} muuta` : ''}` : 'Agentti ei lue mitään') : 'Linkitetty · agentti ei lue mitään'}</span>
            {saved?.length ? <span className="ig-meta kv-card-note">Uudet keskustelut eivät tule mukaan itsestään.</span> : null}</div>
          <Button size="row" variant="secondary" data-testid={`${px}-change`} onPress={change}>{saved ? 'Muuta' : 'Valitse'}</Button>
        </div>
      </Surface>
    </div>
  );
}

function Flow({dir, px}: {dir: Dir; px: string}) {
  const [sync, setSync] = useState<Sync>('idle');
  const [chosen, setChosen] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [open, setOpen] = useState(true);
  const [round, setRound] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const all = views(sync === 'done');
  // The sync renames rows by id and may add rows; it never adds a choice.
  const startSync = () => { setSync('busy'); timer.current = window.setTimeout(() => setSync('done'), SYNC_MS); };
  const label = chosen.length ? `Tallenna (${chosen.length})` : saved?.length ? 'Tallenna tyhjänä' : 'Valitse keskustelu';
  return (
    <div className={`kv-settings${open ? ' dimmed' : ''}`}>
      <SettingsBehind px={px} all={all} saved={saved} open={open} change={() => { setChosen(saved ?? []); setRound(round + 1); setOpen(true); }} />
      {open ? (
        <div className="kv-scrim">
          <div className="ah-dialog kv-dlg" role="dialog" aria-label="Signal: valitse keskustelut" data-testid={`${px}-dialog`}>
            <div className="ig-dh">
              <LetterMark mark="S" tone={0} small />
              <h2>{saved ? 'Muuta valittuja keskusteluja' : 'Mitkä keskustelut agentti lukee?'}</h2>
              <Button size="row" variant="quiet" presentation="icon" aria-label="Sulje" onPress={() => setOpen(false)}><Icon name="cross" /></Button>
            </div>
            {saved ? null : <p className="kv-linked"><Icon name="check" /><span>Signal linkitetty. Agentti ei lue vielä mitään.</span></p>}
            <Privacy px={px} />
            <Picker key={round} dir={dir} px={px} all={all} sync={sync} startSync={startSync} chosen={chosen} setChosen={setChosen} />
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
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  return (
    <div className="kv-review" data-direction={direction + 1}>
      <header className="kv-bar">
        <strong>{title}</strong>
        <label>Teema <select value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="kv-note">{NOTE}</span>
        <ol className="kv-lines" data-testid="direction-lines">{LINES.map((l, i) => <li key={l} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}</ol>
        <p className="kv-recommend">{RECOMMEND}</p>
      </header>
      <main className="kv-stage" data-testid="d-stage">
        <section className="kv-desk" aria-label="Työpöytä"><Flow key={direction} dir={direction as Dir} px="d" /></section>
        <figure className="kv-phone" aria-label="Puhelin">
          <div className="kv-phone-screen"><Flow key={direction} dir={direction as Dir} px="p" /></div>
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
NAMES.forEach((name, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = name.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
