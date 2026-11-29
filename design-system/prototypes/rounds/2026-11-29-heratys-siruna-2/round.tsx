import React, {type FormEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import {AgentHeader, AgentNavItem, type AgentNavModel, AppShell, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {AssistantMessage, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {Composer, type ComposerSources} from '../../../../web/src/components/composer/Composer';
import {Markdown} from '../../../../web/src/components/Markdown';
import {Icon} from '../../../../web/src/components/Icon';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {AccountShelf} from '../../../../web/src/components/Account';
import {BackgroundStrip} from '../../../../web/src/components/BackgroundStrip';
import {type AssetControls, ConversationAssets, assetEntries} from '../../../../web/src/components/ConversationAssets';
import {PendingWakeBar, type PendingWakeModel} from '../../../../web/src/components/ScheduledWake';
import {localInput, wakeFull, wakeShort} from '../../../../web/src/components/wakeTime';
import type {FileOfferSummary, OfferState} from '../../../../web/src/app/fileOffers';
import type {TimelineItem} from '../../../../web/src/components/types';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import '../../../../web/src/app/composerStack.css';
import './round.css';

// wake-as-chip, round 2 (the scheduled wake's own rounds 1 and 2 gave the
// bar above the composer). The maintainer 29.11.2026: the pending wake's
// panel takes several lines and is in the way; by default it should be a
// chip among the background chips above the composer (where the files chip
// sits) that opens the time, the agent's note and the actions on demand.
// One axis: what the chip says and where its details open.
// 1 Ponnahdus: the chip says the time ("22.22"); the details open as the
//   strip's floating panel above the chips, as the files list does, so the
//   conversation does not move. Every wake has its own card and actions.
// 2 Paikallaan: the chip says "Herätys 22.22"; pressing it shows
//   production's bar unchanged in its current place above the composer, so
//   the conversation moves up while it is open. Only the next wake can be
//   changed, as today.
// 3 Taustatyössä: the chip is a background badge like Workerit and
//   Prosessit (a clock and a count); the details open in the background
//   panel under a Herätykset tab, one row per wake, a row opening its note
//   and actions.
// Production's shell, conversation, composer, background strip, files chip
// and wake bar are used unchanged; the chip, the panels and the editor in 1
// and 3 are the round's. Every person, workspace, file and time is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const NAMES = ['1 Ponnahdus', '2 Paikallaan', '3 Taustatyössä'];
type Scene = 'one' | 'open' | 'soon' | 'many';
const SCENES: Scene[] = ['one', 'open', 'soon', 'many'];
type Width = 'desk' | 'phone';
const noop = () => {};

const T = {
  title: 'Odottava herätys siruna kentän yllä · kierros 2',
  intro:
    'Agentin asettama herätys näkyy nyt monirivisenä paneelina kentän yllä ja on tiellä. Tällä kierroksella herätys on oletuksena siru taustatyön ja tiedostojen sirujen rivissä, ja suunnat eroavat siinä, mitä siru sanoo ja mihin aika, agentin muistiinpano ja toiminnot avautuvat.',
  lines: [
    'Siru sanoo kellonajan (22.22). Painallus avaa tiedostolistan tapaan kelluvan paneelin sirujen yläpuolelle; keskustelu ei liiku, ja jokaisella herätyksellä on oma korttinsa ja toimintonsa.',
    'Siru sanoo »Herätys 22.22». Painallus näyttää nykyisen paneelin sellaisenaan sen nykyisellä paikalla kentän yllä; keskustelu nousee sen verran, ja vain seuraavaa herätystä voi muuttaa, kuten nyt.',
    'Siru on taustatyön merkki kuten Workerit ja Prosessit: kello ja lukumäärä. Painallus avaa taustatyön paneelin Herätykset-välilehden; herätys on yksi rivi, ja rivi avaa muistiinpanon ja toiminnot.',
  ],
  scene: 'Tilanne',
  scenes: {one: 'Yksi herätys', open: 'Siru avattuna', soon: 'Herää pian', many: 'Kolme herätystä'} as Record<Scene, string>,
  width: 'Leveys',
  widths: {desk: 'Työpöytä', phone: 'Puhelin'} as Record<Width, string>,
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  // The chip and its panels.
  wakes: 'Herätykset',
  wake: 'Herätys',
  setByAgent: 'agentti asetti',
  close: 'Sulje',
  change: 'Muuta aikaa…',
  cancel: 'Peru herätys',
  newTime: 'Uusi herätysaika',
  save: 'Tallenna',
  keep: 'Älä muuta',
  pastTime: 'Valitse aika, joka on tulevaisuudessa.',
  inMin: (m: number) => (m <= 1 ? 'alle minuutin päästä' : `${m} min päästä`),
  minShort: (m: number) => (m <= 1 ? '< 1 min' : `${m} min`),
  more: (n: number) => `+${n}`,
  moreLong: (n: number) => (n === 1 ? '1 muu' : `${n} muuta`),
  chipLabel: (first: string, n: number) =>
    n > 1 ? `${n} herätystä, seuraava ${first}. Avaa herätykset.` : `Herätys ${first}. Avaa herätys.`,
  cancelled: (at: string) => `Herätys ${at} peruttu. Agentille kerrotaan siitä seuraavan viestisi mukana.`,
  moved: (at: string) => `Herätys siirretty: ${at}.`,
};

// ---- The story: price monitoring, a wake the agent set for the evening ----
const PARENT = 'Kilpailijoiden hintaseuranta';
const CONVO = 'pi:7c2e9a41-5b0d-4e8f-a316-0d9b2f4c8e17';
const MIN = 60000;
const atClock = (dayOffset: number, h: number, m: number, base = Date.now()) => {
  const d = new Date(base);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};
// The evening wake: the next 22.22 at least an hour ahead, so the chip
// shows a time and not a countdown whenever the page is opened.
const evening = () => {
  const t = atClock(0, 22, 22);
  return t - Date.now() > 60 * MIN ? t : atClock(1, 22, 22);
};
const NOTE_EVENING = 'Vertaa kilpailijoiden illan hintoja aamun taulukkoon (hinnat.csv) ja kerro, jos joku on laskenut hintaa yli 5 %.';
const NOTE_SOON = 'Tarkista, onko Kilpailija B:n hinnaston päivitysajo valmis, ja hae uudet hinnat.';
const NOTE_MORNING = 'Aamun tarkistus: onko Kilpailija B:n kampanja vielä voimassa.';
const NOTE_WEEK = 'Viikon yhteenveto hintamuutoksista ja suositus omiin hintoihin.';
function wakesFor(scene: Scene): PendingWakeModel[] {
  const e = evening();
  if (scene === 'soon') return [{id: 'w-soon', at: Math.ceil((Date.now() + 4 * MIN) / MIN) * MIN, note: NOTE_SOON}];
  if (scene === 'many')
    return [
      {id: 'w-eve', at: e, note: NOTE_EVENING},
      {id: 'w-morn', at: atClock(1, 7, 30, e), note: NOTE_MORNING},
      {id: 'w-week', at: atClock(4, 9, 0, e), note: NOTE_WEEK},
    ];
  return [{id: 'w-eve', at: e, note: NOTE_EVENING}];
}
const SOON_MS = 15 * MIN;
const minutesTo = (at: number, now: number) => Math.max(1, Math.ceil((at - now) / MIN));

// The conversation's files: production's chip and list.
const iso = (minAgo: number) => new Date(Date.now() - minAgo * MIN).toISOString();
const fileOffer = (id: string, title: string, path: string, bytes: number, kind: 'csv' | 'markdown', minAgo: number, lines: number) => {
  const offer = {offer_id: id, title, files: 1, bytes, created_at: iso(minAgo), conversation_id: CONVO} as FileOfferSummary;
  const state = {state: 'ready', manifest: {offer, items: [{path, bytes, kind, lines, ...(kind === 'csv' ? {columns: 6} : {})}]}} as OfferState;
  return {offer, state};
};
const OFFERS = [
  fileOffer('fb7q2mkx9c4t1n8w3r6y5p0zda', 'Hinnat aamulla', 'hinnat.csv', 18400, 'csv', 42, 214),
  fileOffer('fc3w8nq1x6m4k9t2r7y5p0zdab', 'Seurattavat tuotteet', 'tuotteet.md', 2600, 'markdown', 50, 38),
];
const ENTRIES = assetEntries([], OFFERS);
const assetControls: AssetControls = {toggle: noop, href: () => '#', until: () => undefined, actions: () => null};

const sources: ComposerSources = {
  commands: async () => ({commands: [], truncated: false}) as never,
  files: async () => ({files: [], truncated: false}),
  workspaceName: 'hinnoittelu',
};
const modelPicker = <button type="button" className="md-pill">Claude Opus 5.5 · high</button>;
const userItem = (id: string, text: string, time: string): TimelineItem & {kind: string} =>
  ({id, kind: 'user', content: <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>});
const agentItem = (id: string, text: string, time: string): TimelineItem & {kind: string} =>
  ({id, kind: 'assistant', content: <AssistantMessage streamState="complete" time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>});
const hm = (minAgo: number) => { const d = new Date(Date.now() - minAgo * MIN); return `${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`; };

function storyItems(scene: Scene, now: number) {
  const first = wakesFor(scene)[0];
  const when = scene === 'soon' ? `${wakeShort(first.at, now)} (${T.inMin(minutesTo(first.at, now))})` : wakeShort(first.at, now);
  return [
    userItem('u1', 'Seuraa kolmen kilpailijan hinnastoja tämän viikon ajan ja kerro, jos joku laskee hintojaan yli 5 %. Tuotelista on tiedostossa `tuotteet.md`.', hm(55)),
    agentItem('a1', 'Kävin läpi kolmen kilpailijan verkkokaupat ja keräsin 34 seurattavan tuotteen hinnat taulukkoon **hinnat.csv**. Kilpailija B:llä on käynnissä kampanja, joka laskee neljän tuotteen hintaa 8–12 %, mutta se alkoi jo ennen seurantaa.', hm(42)),
    userItem('u2', 'Hyvä. Tarkista illalla uudestaan, verkkokaupat päivittävät hinnastonsa yleensä iltaisin.', hm(40)),
    agentItem('a2', scene === 'many'
      ? `Asetin kolme herätystä: illan vertailun ${wakeShort(first.at, now)}, aamun kampanjatarkistuksen ja viikon yhteenvedon. Kun herään, vertaan hintoja aamun taulukkoon ja kirjoitan muutokset tähän keskusteluun.`
      : `Asetin herätyksen ${when}. Kun herään, vertaan hintoja aamun taulukkoon ja kirjoitan muutokset tähän keskusteluun.`, hm(39)),
  ];
}

// ---- The round's wake editor (1 and 3): production's bar fields and rule ----
function WakeEditor({wake, onSave, onKeep}: {wake: PendingWakeModel; onSave: (at: Date) => void; onKeep: () => void}) {
  const [value, setValue] = useState(() => localInput(wake.at));
  const [past, setPast] = useState(false);
  const id = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const when = new Date(value);
    if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) { setPast(true); return; }
    onSave(when);
  };
  return (
    <form className="ah-wake-editor wk-editor" data-testid="wk-editor" onSubmit={submit}>
      <label htmlFor={id}>{T.newTime}</label>
      <input id={id} type="datetime-local" data-testid="wk-input" value={value} aria-invalid={past || undefined}
        onChange={(e) => { setValue(e.target.value); setPast(false); }} />
      <ControlButton type="submit" variant="primary" size="row" data-testid="wk-save">{T.save}</ControlButton>
      <ControlButton variant="quiet" size="row" data-testid="wk-keep" onPress={onKeep}>{T.keep}</ControlButton>
      {past ? <p role="alert" className="ah-wake-problem">{T.pastTime}</p> : null}
    </form>
  );
}

type WakeActs = {move: (id: string, at: Date) => void; cancel: (id: string) => void};

// ---- The chip: one ControlButton pill in the strip, as Workerit and the files chip ----
function WakeChip({d, wakes, now, open, onToggle, chipRef}: {
  d: number; wakes: PendingWakeModel[]; now: number; open: boolean; onToggle: () => void; chipRef: React.Ref<HTMLButtonElement>;
}) {
  const first = wakes[0];
  const soon = first.at - now < SOON_MS;
  const short = wakeShort(first.at, now);
  const mins = minutesTo(first.at, now);
  const rest = wakes.length - 1;
  let body: ReactNode;
  if (d === 0) {
    body = (
      <>
        <span className="wk-chip-time" data-testid="wk-chip-text">{soon ? T.minShort(mins) : short}</span>
        {rest > 0 ? <span className="ah-bg-n" data-testid="wk-chip-more">{T.more(rest)}</span> : null}
      </>
    );
  } else if (d === 1) {
    body = (
      <>
        <span className="wk-chip-time" data-testid="wk-chip-text">{soon ? `${T.wake} ${T.inMin(mins)}` : `${T.wake} ${short}`}</span>
        {rest > 0 ? <span className="wk-chip-rest" data-testid="wk-chip-more">· {T.moreLong(rest)}</span> : null}
      </>
    );
  } else {
    body = soon
      ? <span className="ah-bg-n wk-chip-count" data-testid="wk-chip-text">{T.minShort(mins)}</span>
      : <span className="ah-bg-n" data-testid="wk-chip-text">{wakes.length}</span>;
  }
  const label = T.chipLabel(soon ? `${short}, ${T.inMin(mins)}` : wakeFull(first.at, now), wakes.length);
  return (
    <ControlButton ref={chipRef} data-testid="wk-chip" data-soon={soon || undefined} data-count={wakes.length}
      size="inline" presentation="pill" className={`ah-bg-badge wk-chip wk-chip-${d + 1}`}
      aria-expanded={open} aria-label={label} title={label} onPress={onToggle}>
      <Icon name="clock" className="ah-bg-kind-ic wk-chip-ic" />
      {body}
    </ControlButton>
  );
}

// ---- 1 Ponnahdus: the strip's floating panel, a card per wake ----
function WakeCard({wake, now, acts}: {wake: PendingWakeModel; now: number; acts: WakeActs}) {
  const [editing, setEditing] = useState(false);
  const soon = wake.at - now < SOON_MS;
  return (
    <li className="wk-card" data-testid="wk-card">
      <span className="ah-wake-what">
        <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
        <strong data-testid="wk-card-time">{wakeFull(wake.at, now)}</strong>
        {soon ? <span className="wk-soon" data-testid="wk-soon">· {T.inMin(minutesTo(wake.at, now))}</span> : null}
        <span className="ah-wake-by">· {T.setByAgent}</span>
      </span>
      <span className="ah-wake-note" data-testid="wk-note">{wake.note}</span>
      {editing ? (
        <WakeEditor wake={wake} onKeep={() => setEditing(false)} onSave={(at) => { setEditing(false); acts.move(wake.id, at); }} />
      ) : (
        <span className="ah-wake-actions wk-actions">
          <ControlButton variant="secondary" size="inline" data-testid="wk-change" onPress={() => setEditing(true)}>{T.change}</ControlButton>
          <ControlButton variant="quiet" size="inline" data-testid="wk-cancel" onPress={() => acts.cancel(wake.id)}>{T.cancel}</ControlButton>
        </span>
      )}
    </li>
  );
}
function PopPanel({wakes, now, acts, onClose, popRef}: {wakes: PendingWakeModel[]; now: number; acts: WakeActs; onClose: () => void; popRef: React.Ref<HTMLDivElement>}) {
  return (
    <div ref={popRef} className="ah-bg-pop wk-pop" role="dialog" aria-label={T.wakes} data-testid="wk-panel">
      <div className="ah-bg-tabs wk-pop-head">
        <span className="wk-pop-title"><Icon name="clock" className="ah-bg-kind-ic" /> {wakes.length > 1 ? T.wakes : T.wake}
          {wakes.length > 1 ? <span className="ah-bg-tab-n">{wakes.length}</span> : null}</span>
        <ControlButton className="ah-bg-x" size="inline" variant="quiet" aria-label={T.close} data-testid="wk-close" onPress={onClose}><Icon name="cross" /></ControlButton>
      </div>
      <div className="ah-bg-pop-body">
        <ul className="wk-cards">{wakes.map((w) => <WakeCard key={w.id} wake={w} now={now} acts={acts} />)}</ul>
      </div>
    </div>
  );
}

// ---- 3 Taustatyössä: the background panel's Herätykset tab, a row per wake ----
function WakeRow({wake, now, acts, open, onToggle}: {wake: PendingWakeModel; now: number; acts: WakeActs; open: boolean; onToggle: () => void}) {
  const [editing, setEditing] = useState(false);
  const soon = wake.at - now < SOON_MS;
  return (
    <li className="wk-row-item" data-testid="wk-row" data-open={open || undefined}>
      <div className="ah-bg-row">
        <button type="button" className="ah-bg-main wk-row-main" aria-expanded={open} data-testid="wk-row-main" onClick={onToggle}>
          <span className="ah-bg-mark"><Icon name="clock" className="ah-wake-icon" /></span>
          <strong className="wk-row-time" data-testid="wk-card-time">{soon ? T.minShort(minutesTo(wake.at, now)) : wakeShort(wake.at, now)}</strong>
          <span className="wk-row-note">{open ? T.setByAgent : wake.note}</span>
          <Icon name="down" className="wk-row-chev" />
        </button>
      </div>
      {open ? (
        <div className="wk-row-detail" data-testid="wk-row-detail">
          <span className="ah-wake-what">
            <strong>{wakeFull(wake.at, now)}</strong>
            {soon ? <span className="wk-soon" data-testid="wk-soon">· {T.inMin(minutesTo(wake.at, now))}</span> : null}
          </span>
          <span className="ah-wake-note" data-testid="wk-note">{wake.note}</span>
          {editing ? (
            <WakeEditor wake={wake} onKeep={() => setEditing(false)} onSave={(at) => { setEditing(false); acts.move(wake.id, at); }} />
          ) : (
            <span className="ah-wake-actions wk-actions">
              <ControlButton variant="secondary" size="inline" data-testid="wk-change" onPress={() => setEditing(true)}>{T.change}</ControlButton>
              <ControlButton variant="quiet" size="inline" data-testid="wk-cancel" onPress={() => acts.cancel(wake.id)}>{T.cancel}</ControlButton>
            </span>
          )}
        </div>
      ) : null}
    </li>
  );
}
function TabPanel({wakes, now, acts, onClose, popRef}: {wakes: PendingWakeModel[]; now: number; acts: WakeActs; onClose: () => void; popRef: React.Ref<HTMLDivElement>}) {
  // One wake opens straight away; of several, the next one.
  const [openId, setOpenId] = useState<string | undefined>(wakes[0]?.id);
  return (
    <div ref={popRef} className="ah-bg-pop wk-tabpop" role="dialog" aria-label={T.wakes} data-testid="wk-panel">
      <div className="ah-bg-tabs wk-tabhead">
        <div className="ah-bg-tablist" role="tablist" aria-label="Taustatyö">
          <span className="ah-bg-tab" role="tab" aria-selected="true" data-selected="" data-testid="wk-tab">
            <Icon name="clock" className="ah-bg-kind-ic" />{T.wakes}<span className="ah-bg-tab-n">{wakes.length}</span>
          </span>
        </div>
        <ControlButton className="ah-bg-x" size="inline" variant="quiet" aria-label={T.close} data-testid="wk-close" onPress={onClose}><Icon name="cross" /></ControlButton>
      </div>
      <div className="ah-bg-pop-body" role="tabpanel">
        <ul className="ah-bg-group wk-rows">
          {wakes.map((w) => <WakeRow key={w.id} wake={w} now={now} acts={acts} open={openId === w.id} onToggle={() => setOpenId(openId === w.id ? undefined : w.id)} />)}
        </ul>
      </div>
    </div>
  );
}

// ---- The chip's slot in the strip, with the open panel of 1 and 3 ----
function WakeSlot({d, wakes, now, open, setOpen, acts}: {d: number; wakes: PendingWakeModel[]; now: number; open: boolean; setOpen: (v: boolean) => void; acts: WakeActs}) {
  const chip = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const floating = d !== 1;
  useEffect(() => {
    if (!open || !floating) return;
    // As the files list: Escape and a press outside the panel and its chip close it.
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (pop.current?.contains(t) || chip.current?.contains(t) || t?.closest?.('.proto-picker, .rq-bar')) return;
      setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); chip.current?.focus(); } };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open, floating, setOpen]);
  if (!wakes.length) return null;
  const close = () => { setOpen(false); chip.current?.focus(); };
  return (
    <>
      {open && d === 0 ? <PopPanel wakes={wakes} now={now} acts={acts} onClose={close} popRef={pop} /> : null}
      {open && d === 2 ? <TabPanel wakes={wakes} now={now} acts={acts} onClose={close} popRef={pop} /> : null}
      <WakeChip d={d} wakes={wakes} now={now} open={open} onToggle={() => setOpen(!open)} chipRef={chip} />
    </>
  );
}

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 10000); return () => clearInterval(id); }, []);
  return now;
}

// ---- The conversation column: production's frame, stream, stack and composer ----
function Conversation({d, scene, toast}: {d: number; scene: Scene; toast: (s: string) => void}) {
  const now = useNow();
  const [wakes, setWakes] = useState(() => wakesFor(scene));
  const [open, setOpen] = useState(scene === 'open');
  const [draft, setDraft] = useState('');
  const stream = useRef<HTMLElement>(null);
  const acts: WakeActs = {
    move: (id, at) => {
      setWakes((ws) => ws.map((w) => (w.id === id ? {...w, at: at.getTime()} : w)).sort((a, b) => a.at - b.at));
      toast(T.moved(wakeFull(at.getTime())));
    },
    cancel: (id) => {
      const w = wakes.find((x) => x.id === id);
      const left = wakes.filter((x) => x.id !== id);
      setWakes(left);
      if (!left.length) setOpen(false);
      if (w) toast(T.cancelled(wakeFull(w.at)));
    },
  };
  useLayoutEffect(() => { const el = stream.current; if (el) el.scrollTop = el.scrollHeight; }, []);
  // 2 Paikallaan: the chip shows and hides production's bar where it is today.
  const bar = d === 1 && open && wakes.length ? (
    <PendingWakeBar wakes={wakes} now={now} onMove={acts.move} onCancel={acts.cancel} />
  ) : null;
  return (
    <ConversationFrame>
      <AgentHeader title={PARENT} workspaceLabel="hinnoittelu" workspaceHref="/workspaces/ws_h" activityLabel="Odottaa viestiä"
        controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
      <ConversationStream streamRef={stream}>
        <ConversationTimeline state="ready" items={storyItems(scene, now)} onJumpToLatest={noop} emptyLabel={null} />
      </ConversationStream>
      <div className="ah-composer-stack">
        {bar}
        <div className="ah-composer-hold">
          <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer"
            onModeChange={noop} onSendNow={() => setDraft('')} onSteer={noop} onFollowUp={noop}
            onInterrupt={noop} sources={sources} csrf="prototype" modelPicker={modelPicker}
            beforeField={
              <BackgroundStrip assets={
                <>
                  <ConversationAssets entries={ENTRIES} controls={assetControls} />
                  <WakeSlot d={d} wakes={wakes} now={now} open={open} setOpen={setOpen} acts={acts} />
                </>
              } />
            } />
        </div>
      </div>
    </ConversationFrame>
  );
}

function Rail({scene}: {scene: Scene}) {
  const t = Date.now();
  const model = (m: Partial<AgentNavModel> & Pick<AgentNavModel, 'agentId' | 'title'>): AgentNavModel => ({
    href: `/workspaces/ws_h?conversation=${m.agentId}`, workspaceId: 'ws_h', workspaceName: 'hinnoittelu', activity: 'waiting',
    activityLabel: 'Odottaa viestiä', controlLabel: '', changedAt: t - 5 * MIN, ...m,
  });
  const running: AgentNavModel[] = [
    model({agentId: 'hs', title: PARENT, selected: true, wakeAt: wakesFor(scene)[0].at, detail: 'hinnoittelu · Odottaa viestiä'}),
    model({agentId: 'kamp', title: 'Joulukampanjan hinnat', changedAt: t - 70 * MIN, detail: 'hinnoittelu · Odottaa viestiä'}),
    model({agentId: 'rap', title: 'Marraskuun myyntiraportti', workspaceId: 'ws_r', workspaceName: 'raportit', changedAt: t - 3 * 60 * MIN, detail: 'raportit · Odottaa viestiä'}),
  ];
  return (
    <WorkspaceRail collapsed={false} serverLabel="Alder" connectionLabel="Yhdistetty" connectionTone="success"
      filterValue="" resultSummary="2 työtilaa" listState="ready" onToggle={noop} onFilter={noop} onRefresh={noop}
      sessionActions={<AccountShelf name="Aino Virtanen" onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" data-testid="rail-running" aria-labelledby="wk-running">
          <h2 className="ah-rail-section-head" id="wk-running">Käynnissä<span className="ah-rail-count">{running.length}</span></h2>
          <ul>{running.map((m) => <AgentNavItem key={m.agentId} {...m} now={t} />)}</ul>
        </section>
      }>
      <WorkspaceNavRow name="hinnoittelu" href="/workspaces/ws_h" />
      <WorkspaceNavRow name="raportit" href="/workspaces/ws_r" />
    </WorkspaceRail>
  );
}

function Stage({d, scene, width, toast}: {d: number; scene: Scene; width: Width; toast: (s: string) => void}) {
  const convo = <Conversation d={d} scene={scene} toast={toast} />;
  if (width === 'phone')
    return (
      <div className="wk-phone-stage">
        <div className="wk-phone ah-state" data-testid="wk-phone">{convo}</div>
      </div>
    );
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle={PARENT} navigationBadge={0} rail={<Rail scene={scene} />}
        main={<div className="ah-state wk-main">{convo}</div>} />
    </StatusBellProvider>
  );
}

const pick = <K extends string>(v: string | null, all: readonly K[], fallback: K): K => (all.includes(v as K) ? (v as K) : fallback);
const current = {
  scene: pick(params.get('state'), SCENES, 'one'),
  width: pick(params.get('width'), ['desk', 'phone'] as const, 'desk'),
};

function App({direction}: {direction: number}) {
  const [scene, setSceneState] = useState<Scene>(current.scene);
  const [width, setWidthState] = useState<Width>(current.width);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  const setScene = (s: Scene) => { current.scene = s; setSceneState(s); setGeneration((g) => g + 1); };
  const setWidth = (w: Width) => { current.width = w; setWidthState(w); };
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = 'fi'; }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 4000); return () => clearTimeout(id); }, [message]);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set('theme', value); p.set('v', String(direction + 1)); p.set('state', scene); p.set('width', width);
    location.search = p.toString();
  };
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction} data-scene={scene} data-width={width}>
      <header className="rq-bar" ref={bar}>
        <strong className="rq-title">{T.title}</strong>
        <p className="rq-intro" data-testid="rq-intro">{T.intro}</p>
        <label>{T.scene} <select data-testid="rq-scene" value={scene} onChange={(e) => setScene(e.target.value as Scene)}>
          {SCENES.map((s) => <option key={s} value={s}>{T.scenes[s]}</option>)}
        </select></label>
        <div className="rq-views rq-width" role="group" aria-label={T.width} data-testid="rq-width">
          {(['desk', 'phone'] as Width[]).map((w) => (
            <button key={w} type="button" data-testid={`rq-width-${w}`} aria-pressed={width === w} onClick={() => setWidth(w)}>{T.widths[w]}</button>
          ))}
        </div>
        <label>{T.theme} <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" data-testid="rq-reset" onClick={() => setGeneration((g) => g + 1)}>{T.reset}</button>
        <ol className="rq-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}</strong> {l}</li>)}
        </ol>
      </header>
      <div className="rq-stage" data-testid="rq-stage">
        <MemoryRouter initialEntries={['/workspaces/ws_h?conversation=hs']}>
          <Stage key={`${generation}-${width}`} d={direction} scene={scene} width={width} toast={setMessage} />
        </MemoryRouter>
      </div>
      {message ? <p className="rq-toast" role="status" data-testid="rq-toast">{message}</p> : null}
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
// Keep the shared picker wiring intact: its stage writes become React commits.
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => root.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1 || 0));
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
