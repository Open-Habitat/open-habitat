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
import {ControlButton, controlClassName} from '../../../../web/src/components/ControlElements';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {AccountShelf} from '../../../../web/src/components/Account';
import {BackgroundStrip} from '../../../../web/src/components/BackgroundStrip';
import {type AssetControls, ConversationAssets, assetEntries} from '../../../../web/src/components/ConversationAssets';
import type {PendingWakeModel} from '../../../../web/src/components/ScheduledWake';
import {localInput, wakeFull, wakeShort} from '../../../../web/src/components/wakeTime';
import type {FileOfferSummary, OfferState} from '../../../../web/src/app/fileOffers';
import type {TimelineItem} from '../../../../web/src/components/types';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import '../../../../web/src/app/composerStack.css';
import '../../../../web/src/components/ScheduledWake.css';
import './round.css';

// wake-as-chip, round 3. The maintainer chose round 2's direction 1
// Ponnahdus (29.11.2026): the chip says the next time, the word Herätys
// need not show, and a plain chip is enough until the wake (no countdown,
// no highlight). Pressing it opens the strip's floating panel with a card
// per wake. This round varies one axis: how the chip tells that more wakes
// wait after the next one.
// 1 Luku: the next time and a count pill "+4", as the files chip counts.
// 2 Pino: the next time on a chip with one or two chip edges stacked behind
//   it, no number; the count is in the label and the panel.
// 3 Kaksi aikaa: the next two times "22.22 · ma 7.30", and "…" when there
//   are more than two.
// The popover is the same in all three. Production's shell, conversation,
// composer, background strip and files chip are used unchanged; the chip,
// the panel and its editor are the round's. Every person, workspace, file
// and time is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const NAMES = ['1 Luku', '2 Pino', '3 Kaksi aikaa'];
type Scene = 'one' | 'two' | 'five' | 'open';
const SCENES: Scene[] = ['one', 'two', 'five', 'open'];
type Width = 'desk' | 'phone';
const noop = () => {};

const T = {
  title: 'Odottava herätys siruna · kierros 3: useampi herätys',
  intro:
    'Sirun suunta on valittu (Ponnahdus): siru näyttää seuraavan herätyksen ajan ja avaa kelluvan paneelin, jossa jokaisella herätyksellä on oma korttinsa. Suunnat eroavat vain siinä, miten siru kertoo, että seuraavan jälkeen odottaa vielä muita.',
  lines: [
    'Seuraava aika ja lukumäärä pillerinä (22.22 +1, 22.22 +4), kuten tiedostosiru laskee tiedostonsa.',
    'Seuraava aika sirussa, jonka takana näkyy yksi tai kaksi pinottua sirun reunaa; numeroa ei ole, määrä on paneelissa.',
    'Kaksi seuraavaa aikaa (22.22 · ma 7.30), ja kun niitä on enemmän, perään »…».',
  ],
  specimens: 'Siru, kun herätyksiä on',
  scene: 'Tilanne',
  scenes: {one: 'Yksi herätys', two: 'Kaksi herätystä', five: 'Viisi herätystä', open: 'Viisi, paneeli auki'} as Record<Scene, string>,
  width: 'Leveys',
  widths: {desk: 'Työpöytä', phone: 'Puhelin'} as Record<Width, string>,
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  // The chip and its panel.
  wakes: 'Herätykset',
  wake: 'Herätys',
  setByAgent: 'agentti asetti',
  close: 'Sulje',
  change: 'Muuta aikaa…',
  cancel: 'Peru',
  cancelLong: (at: string) => `Peru herätys ${at}`,
  newTime: 'Uusi herätysaika',
  save: 'Tallenna',
  keep: 'Älä muuta',
  pastTime: 'Valitse aika, joka on tulevaisuudessa.',
  more: (n: number) => `+${n}`,
  chipLabel: (first: string, n: number) =>
    n > 1 ? `${n} herätystä, seuraava ${first}. Avaa herätykset.` : `Herätys ${first}. Avaa herätys.`,
  cancelled: (at: string) => `Herätys ${at} peruttu. Agentille kerrotaan siitä seuraavan viestisi mukana.`,
  moved: (at: string) => `Herätys siirretty: ${at}.`,
};

// ---- The story: price monitoring, wakes the agent set over the week ----
const PARENT = 'Kilpailijoiden hintaseuranta';
const CONVO = 'pi:7c2e9a41-5b0d-4e8f-a316-0d9b2f4c8e17';
const MIN = 60000;
const atClock = (dayOffset: number, h: number, m: number, base = Date.now()) => {
  const d = new Date(base);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};
// The evening wake: the next 22.22 at least an hour ahead, so every time on
// the page is in the future whenever it is opened.
const evening = () => {
  const t = atClock(0, 22, 22);
  return t - Date.now() > 60 * MIN ? t : atClock(1, 22, 22);
};
const NOTES = [
  'Vertaa kilpailijoiden illan hintoja aamun taulukkoon (hinnat.csv) ja kerro, jos joku on laskenut hintaa yli 5 %.',
  'Aamun tarkistus: onko Kilpailija B:n kampanja vielä voimassa.',
  'Hae Kilpailija C:n päivitetty hinnasto, kun sen iltapäivän päivitysajo on valmis.',
  'Viikon yhteenveto hintamuutoksista ja suositus omiin hintoihin.',
  'Tarkista hinnat Kilpailija B:n kampanjan päätyttyä ja päivitä seurattavien tuotteiden lista.',
];
function allWakes(): PendingWakeModel[] {
  const e = evening();
  const at = [e, atClock(1, 7, 30, e), atClock(1, 16, 0, e), atClock(3, 9, 0, e), atClock(7, 8, 0, e)];
  return at.map((t, i) => ({id: `w-${i + 1}`, at: t, note: NOTES[i]}));
}
const countFor = (scene: Scene) => (scene === 'one' ? 1 : scene === 'two' ? 2 : 5);
const wakesFor = (scene: Scene) => allWakes().slice(0, countFor(scene));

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
  const n = countFor(scene);
  const set = n === 1
    ? `Asetin herätyksen ${wakeShort(first.at, now)}.`
    : n === 2
      ? `Asetin kaksi herätystä: illan vertailun ${wakeShort(first.at, now)} ja aamun kampanjatarkistuksen.`
      : `Asetin viisi herätystä: illan vertailun ${wakeShort(first.at, now)}, aamun kampanjatarkistuksen, Kilpailija C:n hinnaston haun, viikon yhteenvedon ja tarkistuksen kampanjan päätyttyä.`;
  return [
    userItem('u1', 'Seuraa kolmen kilpailijan hinnastoja tämän viikon ajan ja kerro, jos joku laskee hintojaan yli 5 %. Tuotelista on tiedostossa `tuotteet.md`.', hm(55)),
    agentItem('a1', 'Kävin läpi kolmen kilpailijan verkkokaupat ja keräsin 34 seurattavan tuotteen hinnat taulukkoon **hinnat.csv**. Kilpailija B:llä on käynnissä kampanja, joka laskee neljän tuotteen hintaa 8–12 %, mutta se alkoi jo ennen seurantaa.', hm(42)),
    userItem('u2', 'Hyvä. Tarkista illalla uudestaan, verkkokaupat päivittävät hinnastonsa yleensä iltaisin.', hm(40)),
    agentItem('a2', `${set} Kun herään, vertaan hintoja aamun taulukkoon ja kirjoitan muutokset tähän keskusteluun.`, hm(39)),
  ];
}

// ---- The chip's face: the axis of this round ----
// What the chip says for these wakes in direction d. The first time is
// always there; only how the rest is told differs.
function ChipFace({d, wakes, now}: {d: number; wakes: PendingWakeModel[]; now: number}) {
  const rest = wakes.length - 1;
  const first = <span className="wk-chip-time" data-testid="wk-chip-text">{wakeShort(wakes[0].at, now)}</span>;
  if (d === 0)
    return <>{first}{rest > 0 ? <span className="ah-bg-n wk-chip-n" data-testid="wk-chip-more">{T.more(rest)}</span> : null}</>;
  if (d === 1) return first;
  return (
    <>
      {first}
      {rest > 0 ? (
        <span className="wk-chip-next" data-testid="wk-chip-more">
          <span className="wk-chip-sep" aria-hidden="true">·</span>
          <span className="wk-chip-time">{wakeShort(wakes[1].at, now)}</span>
          {rest > 1 ? <span className="wk-chip-ell" aria-hidden="true">…</span> : null}
        </span>
      ) : null}
    </>
  );
}
// 2 Pino: the edges behind the chip, one for two wakes, two for more.
const depth = (d: number, n: number) => (d === 1 ? Math.min(2, n - 1) : 0);

function WakeChip({d, wakes, now, open, onToggle, chipRef}: {
  d: number; wakes: PendingWakeModel[]; now: number; open: boolean; onToggle: () => void; chipRef: React.Ref<HTMLButtonElement>;
}) {
  const label = T.chipLabel(wakeFull(wakes[0].at, now), wakes.length);
  return (
    <span className="wk-stack" data-depth={depth(d, wakes.length)} data-testid="wk-stack">
      <ControlButton ref={chipRef} data-testid="wk-chip" data-count={wakes.length}
        size="inline" presentation="pill" className={`ah-bg-badge wk-chip wk-chip-${d + 1}`}
        aria-expanded={open} aria-label={label} title={label} onPress={onToggle}>
        <Icon name="clock" className="ah-bg-kind-ic wk-chip-ic" />
        <ChipFace d={d} wakes={wakes} now={now} />
      </ControlButton>
    </span>
  );
}

// The review bar's specimens: the same face for 1, 2 and 5 wakes, so the
// direction's difference shows without opening anything.
function Specimens({d}: {d: number}) {
  const now = Date.now();
  const all = allWakes();
  return (
    <div className="rq-specimens" data-testid="rq-specimens">
      <span>{T.specimens}</span>
      {[1, 2, 5].map((n) => (
        <span key={n} className="rq-specimen" data-testid={`rq-specimen-${n}`}>
          <span className="rq-specimen-n">{n}</span>
          <span className="wk-stack" data-depth={depth(d, n)} aria-hidden="true">
            <span className={`${controlClassName({variant: 'secondary', size: 'inline', presentation: 'pill'})} ah-bg-badge wk-chip wk-chip-${d + 1}`}>
              <Icon name="clock" className="ah-bg-kind-ic wk-chip-ic" />
              <ChipFace d={d} wakes={all.slice(0, n)} now={now} />
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}

// ---- The round's wake editor: production's bar fields and rule ----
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

// ---- The popover (round 2's Ponnahdus), the same in every direction ----
function WakeCard({wake, now, acts}: {wake: PendingWakeModel; now: number; acts: WakeActs}) {
  const [editing, setEditing] = useState(false);
  const full = wakeFull(wake.at, now);
  return (
    <li className="wk-card" data-testid="wk-card">
      <span className="ah-wake-what wk-card-what">
        <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
        <strong data-testid="wk-card-time">{full}</strong>
        <span className="ah-wake-by">· {T.setByAgent}</span>
      </span>
      {editing ? null : (
        <span className="ah-wake-actions wk-actions">
          <ControlButton variant="secondary" size="inline" data-testid="wk-change" onPress={() => setEditing(true)}>{T.change}</ControlButton>
          <ControlButton variant="quiet" size="inline" data-testid="wk-cancel" aria-label={T.cancelLong(full)} onPress={() => acts.cancel(wake.id)}>{T.cancel}</ControlButton>
        </span>
      )}
      <span className="ah-wake-note wk-card-note" data-testid="wk-note">{wake.note}</span>
      {editing ? (
        <WakeEditor wake={wake} onKeep={() => setEditing(false)} onSave={(at) => { setEditing(false); acts.move(wake.id, at); }} />
      ) : null}
    </li>
  );
}
function PopPanel({wakes, now, acts, onClose, popRef}: {wakes: PendingWakeModel[]; now: number; acts: WakeActs; onClose: () => void; popRef: React.Ref<HTMLDivElement>}) {
  return (
    <div ref={popRef} className="ah-bg-pop wk-pop" role="dialog" aria-label={T.wakes} data-testid="wk-panel">
      <div className="ah-bg-tabs wk-pop-head">
        <span className="wk-pop-title"><Icon name="clock" className="ah-bg-kind-ic" /> {wakes.length > 1 ? T.wakes : T.wake}
          {wakes.length > 1 ? <span className="ah-bg-tab-n" data-testid="wk-panel-n">{wakes.length}</span> : null}</span>
        <ControlButton className="ah-bg-x" size="inline" variant="quiet" aria-label={T.close} data-testid="wk-close" onPress={onClose}><Icon name="cross" /></ControlButton>
      </div>
      <div className="ah-bg-pop-body">
        <ul className="wk-cards">{wakes.map((w) => <WakeCard key={w.id} wake={w} now={now} acts={acts} />)}</ul>
      </div>
    </div>
  );
}

// ---- The chip's slot in the strip, with its floating panel ----
function WakeSlot({d, wakes, now, open, setOpen, acts}: {d: number; wakes: PendingWakeModel[]; now: number; open: boolean; setOpen: (v: boolean) => void; acts: WakeActs}) {
  const chip = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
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
  }, [open, setOpen]);
  if (!wakes.length) return null;
  const close = () => { setOpen(false); chip.current?.focus(); };
  return (
    <>
      {open ? <PopPanel wakes={wakes} now={now} acts={acts} onClose={close} popRef={pop} /> : null}
      <WakeChip d={d} wakes={wakes} now={now} open={open} onToggle={() => setOpen(!open)} chipRef={chip} />
    </>
  );
}

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, []);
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
  return (
    <ConversationFrame>
      <AgentHeader title={PARENT} workspaceLabel="hinnoittelu" workspaceHref="/workspaces/ws_h" activityLabel="Odottaa viestiä"
        controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
      <ConversationStream streamRef={stream}>
        <ConversationTimeline state="ready" items={storyItems(scene, now)} onJumpToLatest={noop} emptyLabel={null} />
      </ConversationStream>
      <div className="ah-composer-stack">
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
// Two wakes by default: the smallest case where the directions differ.
const current = {
  scene: pick(params.get('state'), SCENES, 'two'),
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
        <Specimens d={direction} />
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
