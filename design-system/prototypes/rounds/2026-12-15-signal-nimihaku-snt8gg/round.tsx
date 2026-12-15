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
import {alpha, NOTE, PRIVACY, PRIVACY_MORE, RECENT, RENAMED, search, twins, type View, views, when} from './text';
import './round.css';

export const title = 'Signal: samannimiset, nimettömät ja myöhässä tulevat nimet';
export const check = {
  ready: '[data-testid="d-stage"]',
  clicks: [
    ['[data-testid="d-more"]', '[data-testid="d-pick-aino-2"]', '[data-testid="d-pick-n-0144"]', '[data-testid="d-sync"]', '[data-testid="d-sync-done"]', '[data-testid="d-try"]', '[data-testid="d-pick-aino-1"]', '[data-testid="d-chip-aino-2"]', '.kv-desk [data-testid="search-clear"]', '[data-testid="d-show-all"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
    ['[data-testid="d-pick-aino-1"]', '[data-testid="d-which-aino-2"]', '[data-testid="d-confirm"]', '[data-testid="d-pick-n-0133"]', '[data-testid="d-confirm"]', '[data-testid="d-pick-n-0144"]', '[data-testid="d-confirm"]', '[data-testid="d-sync"]', '[data-testid="d-keep-n-0144"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
    ['[data-testid="d-person-aino-esimerkki"]', '[data-testid="d-pick-aino-2"]', '[data-testid="d-pick-n-0144"]', '[data-testid="d-sync"]', '[data-testid="d-ack"]', '[data-testid="d-show-all"]', '[data-testid="d-try-2"]', '[data-testid="d-save"]', '[data-testid="d-change"]'],
  ],
};

// signal-chat-picker-numbers-no-names, round 2. Refines only the ambiguous
// cases of the agreed Viimeisimmät picker (ten recent chats, search, A–Ö on
// request, chips, one-line privacy note). The axis: where the picker tells
// apart chats whose name does not identify them (two Aino Esimerkki, a bare
// number) and where a late sync's names show up.
//   1 · Rivillä        the list itself carries the distinguishing detail on
//                      exactly those rows; sync renames in place.
//   2 · Valittaessa    the list shows names only; ticking an ambiguous row
//                      opens a check; a sync-renamed choice must be confirmed.
//   3 · Koottuna  same-named chats fold under one name, unnamed ones get
//                      their own section, sync-named ones a section of their own.
// Same in all three: selection is by chat id, a sync never adds a choice, and
// nothing is granted before Tallenna, whose label names what is granted.

setPersonalLanguage('fi');
const NAMES = ['1 · Rivillä', '2 · Valittaessa', '3 · Koottuna'];
const LINES = [
  '1 · Rivillä: lista on tavallinen; vain samannimisillä ja nimettömillä riveillä on erottava lisärivi (numero, Signal-nimi, yhteinen ryhmä).',
  '2 · Valittaessa: lista näyttää vain nimet ja merkin «2 samannimistä»; sellaisen valinta avaa tarkistuksen, ja synkronoinnissa muuttunut valinta vahvistetaan uudelleen.',
  '3 · Koottuna: samannimiset ovat yhden nimen alla avattavina, nimettömät omassa osiossaan ja synkronoinnin tuomat nimet omanaan, kunnes kuittaat.',
];
const RECOMMEND = 'Suositus: 1 · Rivillä. Ero näkyy heti siinä, mihin katse jo osuu, eikä tavallinen valinta maksa lisäaskelta; Tallenna-hetken nimet kertovat, mitä annat.';
const SYNC_MS = 1400;
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(new URLSearchParams(location.search).get('v') ?? 1) - 1));
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';

type Dir = 0 | 1 | 2;
type Sync = 'idle' | 'busy' | 'done';

const tone = (c: View) => ((c.name.codePointAt(c.source === 'number' ? 14 : 0) ?? 0) % 4) as 0 | 1 | 2 | 3;
const initial = (c: View) => (c.source === 'number' ? '#' : c.group ? c.name[0] : c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)).toLocaleUpperCase('fi');
const tail = (c: View) => (c.number ?? '').replace(/\D/g, '').slice(-4);
/** The name as chips and the saved card show it: a twin carries its number's end. */
const short = (all: View[], c: View) => (twins(all, c).length ? `${c.name} ·${tail(c)}` : c.name);
const slug = (s: string) => s.toLocaleLowerCase('fi').replace(/[^a-zäöå0-9]+/g, '-');
const byId = (all: View[], id: string) => all.find((c) => c.id === id)!;
const needsCheck = (all: View[], c: View) => c.source === 'number' || twins(all, c).length > 0;

/** One quiet line under the name: when, and what kind of row it is. */
function meta(c: View): string {
  const bits = [when(c.ago)];
  if (c.group) bits.push(`ryhmä, ${c.group} jäsentä · ei vielä valittavissa`);
  if (c.source === 'profile') bits.push('nimi Signal-profiilista');
  if (c.source === 'number') bits.push('ei nimeä puhelimessa eikä Signalissa');
  return bits.join(' · ');
}
/** What tells two same-named chats apart, as the host could know it. */
function tell(c: View): string {
  return [c.number, c.profile ? `Signalissa «${c.profile}»` : null, c.shared ? `myös ryhmässä ${c.shared}` : null].filter(Boolean).join(' · ');
}

const Avatar = ({c}: {c: View}) => <span className={`kv-av${c.group ? ' group' : ''}`}><LetterMark mark={initial(c)} tone={tone(c)} small /></span>;

type RowProps = {c: View; px: string; on: boolean; set: (on: boolean) => void; name?: ReactNode; extra?: ReactNode; tag?: string; sub?: string; className?: string};
function Row({c, px, on, set, name, extra, tag, sub, className}: RowProps) {
  return (
    <Checkbox className={`kv-row${className ? ` ${className}` : ''}`} isDisabled={Boolean(c.group)} isSelected={on} onChange={set} data-testid={`${px}-pick-${c.id}`}>
      <span className="kv-box" aria-hidden="true"><Icon name="check" /></span>
      <Avatar c={c} />
      <span className="kv-who">
        <span className="kv-name"><b>{name ?? c.name}</b>{tag ? <span className="kv-tag">{tag}</span> : null}</span>
        <small>{sub ?? meta(c)}</small>
        {extra}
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

function Chips({px, all, chosen, review, drop}: {px: string; all: View[]; chosen: string[]; review: string[]; drop: (id: string) => void}) {
  if (!chosen.length) return null;
  return (
    <div className="kv-chips" aria-label="Valitut">
      {chosen.map((id) => {
        const c = byId(all, id); const check = review.includes(id);
        return (
          <Button key={id} size="inline" presentation="pill" variant="secondary" className={check ? 'kv-chip-check' : undefined} data-testid={`${px}-chip-${id}`} aria-label={`Poista ${short(all, c)}${check ? ', tarkistettava' : ''}`} onPress={() => drop(id)}>
            {check ? <Icon name="warning" /> : null}{short(all, c)}<Icon name="cross" />
          </Button>
        );
      })}
    </div>
  );
}

/** Dashed simulation buttons stand in for typing and for the phone, so the check can drive them. */
const Sim = ({id, children, onPress, disabled}: {id: string; children: ReactNode; onPress: () => void; disabled?: boolean}) => (
  <button type="button" className="kv-sim" data-testid={id} disabled={disabled} onClick={onPress}>{children}</button>
);

// ---------- The sync line, shared; what it says when done is per direction ----------

function SyncLine({px, sync, start, children}: {px: string; sync: Sync; start: () => void; children?: ReactNode}) {
  if (sync === 'done') return <div className="kv-sync done" role="status" data-testid={`${px}-sync-done`}>{children}</div>;
  return (
    <div className="kv-sync" role="status">
      <p>{sync === 'busy' ? <><span className="kv-spin" aria-hidden="true" /><span>Puhelin lähettää nimiä…</span></> : <><Icon name="phone" /><span>Nimiä tulee vielä puhelimesta. Nimetön rivi voi saada nimen.</span></>}</p>
      {sync === 'idle' ? <Sim id={`${px}-sync`} onPress={start}>Simuloi: puhelin lähettää nimet</Sim> : null}
    </div>
  );
}

// ---------- Direction 2: the check that opens when an ambiguous row is ticked ----------

function Check({px, all, id, chosen, done, cancel}: {px: string; all: View[]; id: string; chosen: string[]; done: (id: string) => void; cancel: () => void}) {
  const c = byId(all, id);
  const same = twins(all, c);
  const [pick, setPick] = useState(id);
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Bring the check's buttons into the list's view without scrolling the page.
    const el = ok.current; const list = el?.closest('.kv-list');
    el?.focus({preventScroll: true});
    if (el && list) { const gap = el.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom; if (gap > 0) list.scrollTop += gap + 8; }
  }, []);
  return (
    <div className="kv-check" role="group" aria-label={same.length ? `Kumpi ${c.name}?` : 'Numero ilman nimeä'} data-testid={`${px}-check`}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cancel(); } }}>
      {same.length ? (
        <>
          <p className="kv-check-h"><b>Kumpi {c.name}?</b> Puhelimessa on kaksi tällä nimellä.</p>
          <RadioGroup className="kv-which" aria-label={`Kumpi ${c.name}`} value={pick} onChange={setPick}>
            {same.map((o) => (
              <Radio key={o.id} value={o.id} className="kv-which-opt" isDisabled={chosen.includes(o.id)} data-testid={`${px}-which-${o.id}`}>
                <span className="kv-dot" aria-hidden="true" />
                <span className="kv-who"><b className="kv-mono">{o.number}</b>
                  <small>{[o.profile ? `Signalissa «${o.profile}»` : null, o.shared ? `myös ryhmässä ${o.shared}` : null, `viimeisin viesti ${when(o.ago)}`, chosen.includes(o.id) ? 'valittu jo' : null].filter(Boolean).join(' · ')}</small></span>
              </Radio>
            ))}
          </RadioGroup>
        </>
      ) : (
        <p className="kv-check-h"><b className="kv-mono">{c.number}</b> Puhelimessa ei ole tälle numerolle nimeä, eikä Signal kertonut profiilinimeä. Viimeisin viesti {when(c.ago)}. Valitse vain, jos tunnistat numeron.</p>
      )}
      <div className="kv-check-foot">
        <Button size="row" variant="secondary" data-testid={`${px}-cancel`} onPress={cancel}>Peruuta</Button>
        <Button size="row" variant="primary" ref={ok} data-testid={`${px}-confirm`} isDisabled={chosen.includes(pick)} onPress={() => done(pick)}>{same.length ? `Valitse ${byId(all, pick).number}` : 'Valitse silti'}</Button>
      </div>
    </div>
  );
}

// ---------- Direction 3: same-named chats folded under one name ----------

type Item = {kind: 'row'; c: View} | {kind: 'person'; name: string; list: View[]};
function fold(all: View[], list: View[], acked: boolean) {
  const items: Item[] = []; const unnamed: View[] = []; const renamed: View[] = []; const seen = new Set<string>();
  for (const c of list) {
    if (c.source === 'number') { unnamed.push(c); continue; }
    if (c.was && !acked) { renamed.push(c); continue; }
    const same = twins(all, c);
    if (same.length) { if (!seen.has(c.name)) { seen.add(c.name); items.push({kind: 'person', name: c.name, list: same}); } continue; }
    items.push({kind: 'row', c});
  }
  return {items, unnamed, renamed};
}

function Person({px, name, list, chosen, toggle}: {px: string; name: string; list: View[]; chosen: string[]; toggle: (id: string) => (on: boolean) => void}) {
  const picked = list.filter((c) => chosen.includes(c.id)).length;
  const [open, setOpen] = useState(picked > 0);
  return (
    <div className="kv-person">
      <button type="button" className="kv-person-h" aria-expanded={open} data-testid={`${px}-person-${slug(name)}`} onClick={() => setOpen(!open)}>
        <Icon name={open ? 'down' : 'forward'} />
        <Avatar c={list[0]} />
        <span className="kv-who"><b>{name}</b><small>{list.length} keskustelua tällä nimellä{picked ? ` · ${picked} valittu` : ' · avaa ja valitse oikea'}</small></span>
      </button>
      {open ? <div className="kv-person-list" role="group" aria-label={`${name}: keskustelut`}>
        {list.map((c) => <Row key={c.id} c={c} px={px} on={chosen.includes(c.id)} set={toggle(c.id)} name={<span className="kv-mono">{c.number}</span>} sub={[c.profile ? `Signalissa «${c.profile}»` : null, c.shared ? `myös ryhmässä ${c.shared}` : null, when(c.ago)].filter(Boolean).join(' · ')} />)}
      </div> : null}
    </div>
  );
}

// ---------- The dialog ----------

function Picker({dir, px, all, sync, startSync, chosen, setChosen, review, setReview, acked, setAcked}: {
  dir: Dir; px: string; all: View[]; sync: Sync; startSync: () => void; chosen: string[]; setChosen: (c: string[]) => void;
  review: string[]; setReview: (r: string[]) => void; acked: boolean; setAcked: (a: boolean) => void;
}) {
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const hits = search(all, q);
  const drop = (id: string) => { setChosen(chosen.filter((x) => x !== id)); setReview(review.filter((x) => x !== id)); };
  const toggle = (id: string) => (on: boolean) => (on ? setChosen([...chosen, id]) : drop(id));
  const renamedPicked = chosen.filter((id) => RENAMED.includes(id));
  // Closing the check returns focus to the row it opened from.
  const refocus = (id: string) => requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-testid="${px}-pick-${id}"] input`)?.focus({preventScroll: true}));

  const flatRow = (c: View) => {
    const on = chosen.includes(c.id);
    if (dir === 0) {
      const same = twins(all, c);
      return <Row key={c.id} c={c} px={px} on={on} set={toggle(c.id)} tag={c.was ? 'uusi nimi' : undefined}
        sub={c.was ? `${meta(c)} · ennen ${c.was}` : undefined}
        className={same.length || c.source === 'number' ? 'kv-told' : undefined}
        extra={same.length ? <small className="kv-tell">{tell(c)}</small> : c.source === 'number' ? <small className="kv-tell">Tunnista numerosta. Nimi voi vielä tulla puhelimesta.</small> : null} />;
    }
    // dir 1: names only, a marker on the ambiguous ones, a check when ticked.
    const same = twins(all, c);
    return (
      <div key={c.id} className="kv-slot">
        <Row c={c} px={px} on={on} tag={same.length ? `${same.length} samannimistä` : review.includes(c.id) ? 'tarkista' : undefined}
          set={(v) => (v && needsCheck(all, c) ? setPending(c.id) : toggle(c.id)(v))} />
        {pending === c.id ? <Check px={px} all={all} id={c.id} chosen={chosen} cancel={() => { setPending(null); refocus(c.id); }} done={(id) => { setChosen([...chosen, id]); setPending(null); refocus(c.id); }} /> : null}
      </div>
    );
  };

  const folded = (list: View[], withSections: boolean) => {
    const {items, unnamed, renamed} = fold(all, list, acked);
    return (
      <>
        {withSections && renamed.length ? (
          <div className="kv-renamed" data-testid={`${px}-renamed`}>
            <p className="kv-h">Nimet tulivat puhelimesta</p>
            {renamed.map((c) => <Row key={c.id} c={c} px={px} on={chosen.includes(c.id)} set={toggle(c.id)} tag="uusi nimi" sub={`ennen ${c.was} · ${when(c.ago)}`} />)}
            <div className="kv-renamed-foot"><span>{renamedPicked.length ? 'Valintasi pysyi. Tarkista, että tarkoitit tätä.' : 'Mitään ei valittu puolestasi.'}</span>
              <Button size="row" variant="secondary" data-testid={`${px}-ack`} onPress={() => setAcked(true)}>Selvä</Button></div>
          </div>
        ) : null}
        {items.map((it) => (it.kind === 'person'
          ? <Person key={it.name} px={px} name={it.name} list={it.list} chosen={chosen} toggle={toggle} />
          : <Row key={it.c.id} c={it.c} px={px} on={chosen.includes(it.c.id)} set={toggle(it.c.id)} />))}
        {!withSections ? renamed.map((c) => <Row key={c.id} c={c} px={px} on={chosen.includes(c.id)} set={toggle(c.id)} tag="uusi nimi" sub={`ennen ${c.was} · ${when(c.ago)}`} />) : null}
        {unnamed.length ? (
          <div className="kv-unnamed">
            <p className="kv-h">Ilman nimeä ({unnamed.length})</p>
            <p className="kv-quiet">Puhelin ei kertonut nimeä. Valitse vain numero, jonka tunnistat.</p>
            {unnamed.map((c) => <Row key={c.id} c={c} px={px} on={chosen.includes(c.id)} set={toggle(c.id)} sub={when(c.ago)} />)}
          </div>
        ) : null}
      </>
    );
  };

  const rows = (list: View[], sections = false) => (dir === 2 ? folded(list, sections) : list.map(flatRow));
  const recent = all.slice(0, RECENT);
  const older = alpha(all.slice(RECENT));

  const syncDone = dir === 0 ? (
    <p><Icon name="check" /><span>Puhelimelta tuli {RENAMED.length} nimeä. Valintasi pysyivät ennallaan.{renamedPicked.map((id) => <span key={id}> Valitsemasi <span className="kv-nw">{byId(all, id).was}</span> on {byId(all, id).name}.</span>)}{renamedPicked.length ? null : ' Mitään ei valittu puolestasi.'}</span></p>
  ) : dir === 1 ? (
    review.length ? (
      <div className="kv-recheck">
        {review.map((id) => { const c = byId(all, id); return (
          <div key={id} className="kv-recheck-row">
            <p><Icon name="warning" /><span>Valitsit numeron <span className="kv-mono">{c.was}</span>. Puhelin kertoi nimen: <b>{c.name}</b>. Pidetäänkö?</span></p>
            <div><Button size="row" variant="secondary" data-testid={`${px}-drop-${id}`} onPress={() => drop(id)}>Poista</Button>
              <Button size="row" variant="primary" data-testid={`${px}-keep-${id}`} onPress={() => setReview(review.filter((x) => x !== id))}>Pidä valinta</Button></div>
          </div>
        ); })}
      </div>
    ) : <p><Icon name="check" /><span>Puhelimelta tuli {RENAMED.length} nimeä.{renamedPicked.length ? ' Muuttunut valinta on vahvistettu.' : ' Mitään ei valittu puolestasi.'}</span></p>
  ) : (
    <p><Icon name="check" /><span>Puhelimelta tuli {RENAMED.length} nimeä. {acked ? 'Ne ovat nyt listassa.' : 'Ne näkyvät listan alussa, kunnes kuittaat.'}</span></p>
  );

  return (
    <>
      <SyncLine px={px} sync={sync} start={() => startSync()}>{syncDone}</SyncLine>
      <div className="kv-searchrow">
        <SearchField data-testid={`${px}-search`} label="Hae" placeholder="Nimi, Signal-nimi tai numeron osa" value={q} onChange={setQ} onClear={() => setQ('')}
          resultSummary={q ? (hits.length ? `${hits.length} osumaa` : 'Ei osumia') : ''} />
        <div className="kv-trys"><Sim id={`${px}-try`} onPress={() => setQ('aino')}>Kokeile: kirjoita «aino»</Sim><Sim id={`${px}-try-2`} onPress={() => setQ('014')}>Kokeile: kirjoita «014»</Sim></div>
      </div>
      <Chips px={px} all={all} chosen={chosen} review={review} drop={drop} />
      <div className="kv-list" role="group" aria-label="Keskustelut" data-testid={`${px}-list`}>
        {q ? (hits.length ? rows(hits) : <p className="kv-quiet">Ei osumia. Nimi voi vielä tulla puhelimesta; numeron osalla löytyy heti.</p>) : (
          <>
            <p className="kv-h">Viimeisimmät</p>
            {rows(recent, true)}
            {showAll ? <><p className="kv-h">Kaikki A–Ö</p>{rows(older)}</> : (
              <Button size="row" variant="quiet" data-testid={`${px}-show-all`} onPress={() => setShowAll(true)}>Näytä kaikki {all.length} keskustelua</Button>
            )}
          </>
        )}
      </div>
    </>
  );
}

function SettingsBehind({px, all, saved, open, change}: {px: string; all: View[]; saved: string[] | null; open: boolean; change: () => void}) {
  return (
    <div className="kv-settings-page" aria-hidden={open || undefined}>
      <p className="kv-crumb">Asetukset › Tiedot agenteille</p>
      <h3 className="ig-h3">Viestisovellukset</h3>
      <Surface as="article" pad="none" className="ig-card" data-testid={`${px}-card`}>
        <div className="ig-acc">
          <LetterMark mark="S" tone={0} />
          <div><span className="ig-rn">Signal</span><span className="ig-meta">{saved ? (saved.length ? `Agentti lukee: ${saved.map((id) => short(all, byId(all, id))).join(', ')}` : 'Agentti ei lue mitään') : 'Linkitetty · agentti ei lue mitään'}</span></div>
          <Button size="row" variant="secondary" data-testid={`${px}-change`} onPress={change}>{saved ? 'Muuta' : 'Valitse'}</Button>
        </div>
      </Surface>
    </div>
  );
}

function Flow({dir, px}: {dir: Dir; px: string}) {
  const [sync, setSync] = useState<Sync>('idle');
  const [chosen, setChosen] = useState<string[]>([]);
  const [review, setReview] = useState<string[]>([]);
  const [acked, setAcked] = useState(false);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [open, setOpen] = useState(true);
  const chosenRef = useRef(chosen); chosenRef.current = chosen;
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const all = views(sync === 'done');
  const startSync = () => {
    setSync('busy');
    timer.current = window.setTimeout(() => {
      // The sync renames rows by id; it never adds or removes a choice. In
      // direction 2 a renamed choice waits for the person's confirmation.
      if (dir === 1) setReview(chosenRef.current.filter((id) => RENAMED.includes(id)));
      setSync('done');
    }, SYNC_MS);
  };
  const blocked = review.length > 0;
  const label = blocked ? `Tarkista ${review.length} muuttunut` : chosen.length ? `Tallenna (${chosen.length})` : saved?.length ? 'Tallenna tyhjänä' : 'Valitse keskustelu';
  return (
    <div className={`kv-settings${open ? ' dimmed' : ''}`}>
      <SettingsBehind px={px} all={all} saved={saved} open={open} change={() => { setChosen(saved ?? []); setReview([]); setOpen(true); }} />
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
            <Picker dir={dir} px={px} all={all} sync={sync} startSync={startSync} chosen={chosen} setChosen={setChosen} review={review} setReview={setReview} acked={acked} setAcked={setAcked} />
            <div className="kv-foot">
              <Button size="page" variant="secondary" onPress={() => setOpen(false)}>{saved ? 'Peruuta' : 'Myöhemmin'}</Button>
              <Button size="page" variant="primary" data-testid={`${px}-save`} isDisabled={blocked || (!chosen.length && !saved?.length)} onPress={() => { setSaved(chosen); setOpen(false); }}>{label}</Button>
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
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', '\u00a0');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
