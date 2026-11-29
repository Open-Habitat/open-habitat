import React, {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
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
import {ArchivedFoot} from '../../../../web/src/components/ConversationArchive';
import {WorkerMark, type WorkerMarkKind} from '../../../../web/src/components/WorkerMark';
import type {TimelineItem} from '../../../../web/src/components/types';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import '../../../../web/src/app/composerStack.css';
import '../../../../web/src/components/BackgroundStrip.css';
import '../../../../web/src/components/ConversationArchive.css';
import './round.css';

// conversation-worker-takeover, round 1. A conversation that conducted
// worker runs ends (archived, or replaced by a fresh one) while its runs go
// on; their questions, completion wakes and rail state still point at it.
// The round varies one axis: where taking the workers over is offered and
// how much moves at once.
// 1 Arkistosta: the archived conversation's foot lists its workers and
//   offers "Siirrä työntekijät…"; a dialog picks the target conversation
//   and the runs.
// 2 Riveittäin: the new conversation's strip shows the earlier
//   conversation's workers as a dashed pill; each row has "Ota tähän" with an
//   inline confirmation, and the section head takes them all.
// 3 Tarjous: the new conversation offers the archived conversation's live
//   workers in a card above the composer, the whole set with checkboxes and
//   a confirmation step in the card.
// Afterwards all three show the same result: the runs are the new
// conversation's (its strip, its rail row, the open question there, a host
// note the agent reads) and the old conversation says where they went and
// that it no longer answers for them. Production's shell, conversation,
// composer and archived foot are used unchanged; the strip's pills and
// panel use production's classes. Every person, workspace and run is
// synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const NAMES = ['1 Arkistosta', '2 Riveittäin', '3 Tarjous'];
type Scene = 'list' | 'confirm' | 'new' | 'old';
const SCENES: Scene[] = ['list', 'confirm', 'new', 'old'];
type Width = 'desk' | 'phone';
type View = 'old' | 'new';
const noop = () => {};

const OLD = 'Yöjohtaja 28.11.';
const NEW = 'Yöjohtaja 29.11.';
const OTHER = 'Asiakaspalautteen luokittelu';
const WS = 'kauppa-web';

const T = {
  title: 'Työntekijöiden siirto toiseen keskusteluun · kierros 1',
  intro:
    'Keskustelu Yöjohtaja 28.11. on arkistoitu, mutta sen neljä työntekijää jatkavat, ja niiden kysymykset ja valmistumiset menevät yhä sinne. Suunnat eroavat siinä, missä siirto tarjotaan ja siirtyykö joukko kerralla vai työntekijä kerrallaan; lopputulos molemmissa keskusteluissa on sama.',
  lines: [
    'Arkistoidun keskustelun alaosa luettelee sen työntekijät ja tarjoaa Siirrä työntekijät…; ikkunassa valitaan kohdekeskustelu ja siirrettävät.',
    'Uuden keskustelun nauhassa on katkoviivainen merkki edellisen keskustelun työntekijöistä; jokaisella rivillä on Ota tähän ja kevyt vahvistus rivin alla.',
    'Uusi keskustelu tarjoaa arkistoidun keskustelun elävät työntekijät kortissa kentän yllä: koko joukko valintaruutuineen ja vahvistus kortissa.',
  ],
  scene: 'Tilanne',
  scenes: {list: 'Siirrettävät', confirm: 'Vahvistus', new: 'Jälkeen: uusi keskustelu', old: 'Jälkeen: vanha keskustelu'} as Record<Scene, string>,
  width: 'Leveys',
  widths: {desk: 'Työpöytä', phone: 'Puhelin'} as Record<Width, string>,
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  workers: 'Workerit',
  helpers: 'Avustajat',
  close: 'Sulje',
  moveMany: 'Siirrä työntekijät…',
  dialogTitle: 'Siirrä työntekijät toiseen keskusteluun',
  target: 'Kohdekeskustelu',
  newest: 'uusin tässä työtilassa',
  newConversation: 'Uusi keskustelu',
  moveN: (n: number) => (n === 1 ? 'Siirrä 1 työntekijä' : `Siirrä ${n} työntekijää`),
  takeN: (n: number) => (n === 1 ? 'Ota 1 työntekijä tähän' : `Ota ${n} työntekijää tähän`),
  cancel: 'Peru',
  back: 'Takaisin',
  notNow: 'Ei nyt',
  takeHere: 'Ota tähän',
  takeAll: (n: number) => `Ota kaikki tähän (${n})`,
  takeOne: (title: string) => `Ota ${title} tähän keskusteluun`,
  foreignPill: (n: number) => `${OLD} · ${n}`,
  foreignLabel: (n: number) => `Keskustelun ${OLD} työntekijät: ${n}. Avaa.`,
  foreignHead: `${OLD} · arkistoitu`,
  foreignNote: 'Näiden kysymykset ja valmistumiset menevät yhä tuolle keskustelulle.',
  ownHead: 'Tämän keskustelun',
  offerTitle: (n: number) => `${OLD} on arkistoitu, ja sillä on ${n} työntekijää työssä.`,
  offerText: 'Niiden kysymykset ja valmistumiset menevät yhä sinne, eikä kukaan vastaa niihin. Ota ne tähän keskusteluun?',
  offerNext: 'Jatka…',
  confirmHere: (n: number) => (n === 1 ? 'Otetaanko 1 työntekijä tähän keskusteluun?' : `Otetaanko ${n} työntekijää tähän keskusteluun?`),
  rowConfirm: (title: string) => `Otetaanko ${title} tähän keskusteluun?`,
  moved: (n: number, target: string) => (n === 1 ? `Keskusteluun ${target} siirrettiin 1 työntekijä.` : `Keskusteluun ${target} siirrettiin ${n} työntekijää.`),
  dismissed: `Työntekijät jäävät keskustelulle ${OLD}, ja siirto löytyy sen alaosasta.`,
  from: `siirretty keskustelusta ${OLD}`,
  to: (target: string) => `siirretty → ${target}`,
  openTarget: (target: string) => `Avaa ${target}`,
  oldFoot: (n: number, target: string, at: string) =>
    `Klo ${at} keskusteluun ${target} siirrettiin ${n === 1 ? '1 työntekijä' : `${n} työntekijää`}. Tämä keskustelu ei enää vastaa niiden kysymyksiin eikä herää niiden valmistumiseen.`,
  archivedRail: 'Arkistoitu',
  running: 'Käynnissä',
};

// ---- The runs: three workers and a helper the old conductor started ----
type RunState = 'working' | 'ask' | 'waiting' | 'unmerged';
interface Run {id: string; title: string; kind: 'spin' | 'help'; state: RunState; started: number; question?: string; rounds?: number}
const MIN = 60000;
const RUNS: Run[] = [
  {id: 'r1', title: 'Hakusuodattimen korjaus', kind: 'spin', state: 'working', started: 95},
  {id: 'r2', title: 'Raportin PDF-vienti', kind: 'spin', state: 'ask', started: 140,
    question: 'Säilytetäänkö vanha CSV-vienti PDF:n rinnalla, vai poistetaanko se samassa muutoksessa?'},
  {id: 'r3', title: 'katselmoija', kind: 'help', state: 'waiting', started: 300, rounds: 3},
  {id: 'r4', title: 'Kirjautumisvirheiden tekstit', kind: 'spin', state: 'unmerged', started: 210},
];
const ALL = RUNS.map((r) => r.id);
const byId = (id: string) => RUNS.find((r) => r.id === id)!;
const mark = (r: Run): WorkerMarkKind =>
  r.state === 'working' ? 'working' : r.state === 'ask' ? 'waiting_parent' : r.state === 'waiting' ? 'idle' : 'unfinished';
const age = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`);
const stateWord = (r: Run, owned: boolean): {text: string; tone: 'wait' | 'muted' | 'err' | 'ok'} => {
  if (r.state === 'working') return owned ? {text: 'agentti odottaa', tone: 'wait'} : {text: 'työssä, kukaan ei odota', tone: 'muted'};
  if (r.state === 'ask') return owned ? {text: 'kysyy pääagentilta', tone: 'wait'} : {text: 'kysyy, kukaan ei vastaa', tone: 'err'};
  if (r.state === 'waiting') return {text: `odottaa seuraavaa kierrosta · ${r.rounds} kierrosta`, tone: 'muted'};
  return {text: 'päättyi yhdistämättä · haara tallessa', tone: 'err'};
};

// ---- What the move does, said once wherever it is confirmed ----
function Consequences({ids, target}: {ids: string[]; target: string}) {
  const ask = ids.map(byId).find((r) => r.question);
  const helper = ids.map(byId).find((r) => r.kind === 'help');
  return (
    <ul className="tk-cons" data-testid="tk-consequences">
      <li>Kysymykset ja valmistumiset tulevat keskusteluun {target}, ja sen agentti alkaa odottaa niitä.</li>
      {ask ? <li data-testid="tk-cons-ask">Avoin kysymys ({ask.title}) siirtyy sinne vastaamatta.</li> : null}
      {helper ? <li>Avustaja {helper.title} raportoi seuraavat kierroksensa sinne.</li> : null}
      <li>{OLD} ei enää vastaa niiden puolesta, ja se näyttää, minne ne siirtyivät.</li>
    </ul>
  );
}

// ---- A run as a strip row (production's ah-bg-row parts) ----
function RunRow({run, owned, note, action, children}: {run: Run; owned: boolean; note?: string; action?: ReactNode; children?: ReactNode}) {
  const word = stateWord(run, owned);
  return (
    <div className="ah-bg-row tk-row" data-kind={run.kind} data-testid={`tk-row-${run.id}`} data-owned={owned || undefined}>
      <div className="ah-bg-main tk-row-main">
        <span className="ah-bg-mark" aria-hidden="true"><WorkerMark kind={mark(run)} waited={owned && run.state !== 'unmerged' && run.kind === 'spin'} /></span>
        <span className="ah-bg-lines">
          <span className="ah-bg-line">
            <span className={`ah-bg-name${run.kind === 'help' ? ' ah-bg-mono' : ''}`}>{run.kind === 'help' ? `avustaja ${run.title}` : run.title}</span>
            <span className="ah-bg-meta">{age(run.started)}</span>
          </span>
          <span className="ah-bg-sub">
            <span className="ah-bg-word" data-tone={word.tone}>{word.text}</span>
            {note ? <><span className="ah-bg-sep" aria-hidden="true">·</span><span className="tk-row-note" data-testid="tk-row-note">{note}</span></> : null}
          </span>
          {run.question ? <span className="tk-question" data-testid={`tk-question-${run.id}`}><Icon name="question" aria-hidden="true" /> {run.question}</span> : null}
        </span>
        {action}
      </div>
      {children}
    </div>
  );
}

// ---- The new conversation's strip: its own workers, and in 2 the old one's ----
interface Story {
  d: number;
  owner: Record<string, View>;
  move: (ids: string[]) => void;
  movedAt?: string;
  toast: (m: string) => void;
  close: () => void;
}
function Strip({s, panel, setPanel, confirmRow, setConfirmRow}: {
  s: Story; panel: boolean; setPanel: (v: boolean) => void; confirmRow: string | null; setConfirmRow: (v: string | null) => void;
}) {
  const own = RUNS.filter((r) => s.owner[r.id] === 'new');
  const foreign = s.d === 1 ? RUNS.filter((r) => s.owner[r.id] === 'old') : [];
  const pop = useRef<HTMLDivElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!panel) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (pop.current?.contains(t) || pills.current?.contains(t) || t?.closest?.('.proto-picker, .rq-bar')) return;
      setPanel(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [panel, setPanel]);
  const spins = own.filter((r) => r.kind === 'spin');
  const helps = own.filter((r) => r.kind === 'help');
  const showPanel = panel && (own.length > 0 || foreign.length > 0);
  return (
    <section data-testid="background-work" className="ah-bg-strip" aria-label="Taustatyö">
      <div className="ah-bg-wrap">
        {showPanel ? (
          <div ref={pop} className="ah-bg-pop tk-pop" role="dialog" aria-label={T.workers} data-testid="tk-panel">
            <div className="ah-bg-tabs tk-pop-head">
              <span className="tk-pop-title"><Icon name="branch" className="ah-bg-kind-ic" /> {T.workers}</span>
              <ControlButton className="ah-bg-x" size="inline" variant="quiet" aria-label={T.close} data-testid="tk-panel-close" onPress={() => setPanel(false)}><Icon name="cross" /></ControlButton>
            </div>
            <div className="ah-bg-pop-body">
              {own.length ? (
                <div className="ah-bg-group tk-group" role="group" aria-label={T.ownHead} data-testid="tk-own">
                  {foreign.length ? <h3 className="tk-group-head">{T.ownHead}</h3> : null}
                  {own.map((r) => <RunRow key={r.id} run={r} owned note={s.movedAt ? T.from : undefined} />)}
                </div>
              ) : null}
              {foreign.length ? (
                <div className="ah-bg-group tk-group tk-foreign" role="group" aria-label={T.foreignHead} data-testid="tk-foreign">
                  <div className="tk-group-headrow">
                    <h3 className="tk-group-head"><Icon name="archive" aria-hidden="true" /> {T.foreignHead}</h3>
                    {foreign.length > 1 ? (
                      <ControlButton size="inline" variant="secondary" data-testid="tk-take-all" onPress={() => setConfirmRow('all')}>{T.takeAll(foreign.length)}</ControlButton>
                    ) : null}
                  </div>
                  <p className="tk-group-note">{T.foreignNote}</p>
                  {confirmRow === 'all' ? (
                    <RowConfirm ids={foreign.map((r) => r.id)} onYes={() => { s.move(foreign.map((r) => r.id)); setConfirmRow(null); }} onNo={() => setConfirmRow(null)} />
                  ) : null}
                  {foreign.map((r) => (
                    <RunRow key={r.id} run={r} owned={false}
                      action={confirmRow === r.id ? null : (
                        <ControlButton size="inline" variant="secondary" className="tk-take" data-testid={`tk-take-${r.id}`} aria-label={T.takeOne(r.title)} onPress={() => setConfirmRow(r.id)}>{T.takeHere}</ControlButton>
                      )}>
                      {confirmRow === r.id ? <RowConfirm ids={[r.id]} onYes={() => { s.move([r.id]); setConfirmRow(null); }} onNo={() => setConfirmRow(null)} /> : null}
                    </RunRow>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        {/* biome-ignore lint/a11y/useSemanticElements: a labelled group of pills */}
        <div ref={pills} data-testid="background-badges" className="ah-bg-badges" role="group" aria-label="Taustatyö">
          {spins.length ? (
            <ControlButton size="inline" presentation="pill" className="ah-bg-badge tk-pill" data-testid="tk-pill-workers" aria-expanded={showPanel}
              aria-label={`${T.workers}: ${spins.length}`} onPress={() => setPanel(!panel)}>
              <Icon name="branch" className="ah-bg-kind-ic" />
              <span className="tk-marks">{spins.map((r) => <WorkerMark key={r.id} kind={mark(r)} waited={r.state !== 'unmerged'} size={12} />)}</span>
            </ControlButton>
          ) : null}
          {helps.length ? (
            <ControlButton size="inline" presentation="pill" className="ah-bg-badge tk-pill" data-testid="tk-pill-helpers" aria-expanded={showPanel}
              aria-label={`${T.helpers}: ${helps.length}`} onPress={() => setPanel(!panel)}>
              <Icon name="bots" className="ah-bg-kind-ic" /><span>{helps[0].title}</span>
            </ControlButton>
          ) : null}
          {foreign.length ? (
            <ControlButton size="inline" presentation="pill" className="ah-bg-badge tk-pill tk-pill-foreign" data-testid="tk-pill-foreign" aria-expanded={showPanel}
              aria-label={T.foreignLabel(foreign.length)} title={T.foreignLabel(foreign.length)} onPress={() => setPanel(!panel)}>
              <Icon name="archive" className="ah-bg-kind-ic" /><span>{T.foreignPill(foreign.length)}</span>
            </ControlButton>
          ) : null}
        </div>
      </div>
    </section>
  );
}
function RowConfirm({ids, onYes, onNo}: {ids: string[]; onYes: () => void; onNo: () => void}) {
  const one = ids.length === 1 ? byId(ids[0]) : null;
  return (
    <div className="tk-rowconfirm" role="group" aria-label={T.takeHere} data-testid="tk-confirm">
      <strong>{one ? T.rowConfirm(one.kind === 'help' ? `avustaja ${one.title}` : one.title) : T.confirmHere(ids.length)}</strong>
      <Consequences ids={ids} target={NEW} />
      <span className="tk-actions">
        <ControlButton size="row" variant="primary" data-testid="tk-confirm-yes" onPress={onYes}>{one ? T.takeHere : T.takeN(ids.length)}</ControlButton>
        <ControlButton size="row" variant="quiet" data-testid="tk-confirm-no" onPress={onNo}>{T.cancel}</ControlButton>
      </span>
    </div>
  );
}

// ---- 3 Tarjous: the card above the composer ----
function Offer({s, step, setStep, onDismiss}: {s: Story; step: 'list' | 'confirm'; setStep: (v: 'list' | 'confirm') => void; onDismiss: () => void}) {
  const left = RUNS.filter((r) => s.owner[r.id] === 'old');
  const [picked, setPicked] = useState<string[]>(left.map((r) => r.id));
  if (!left.length) return null;
  const chosen = picked.filter((id) => s.owner[id] === 'old');
  return (
    <section className="tk-offer" data-testid="tk-offer" data-step={step} aria-label={T.offerTitle(left.length)}>
      <p className="tk-offer-title"><Icon name="archive" aria-hidden="true" /> <strong>{step === 'confirm' ? T.confirmHere(chosen.length) : T.offerTitle(left.length)}</strong></p>
      {step === 'list' ? (
        <>
          <p className="tk-offer-text">{T.offerText}</p>
          <ul className="tk-picklist" data-testid="tk-picklist">
            {left.map((r) => (
              <li key={r.id}>
                <label className="tk-pick">
                  <input type="checkbox" data-testid={`tk-pick-${r.id}`} checked={picked.includes(r.id)}
                    onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
                  <WorkerMark kind={mark(r)} size={12} />
                  <span className="tk-pick-name">{r.kind === 'help' ? `avustaja ${r.title}` : r.title}</span>
                  <span className="ah-bg-word" data-tone={stateWord(r, false).tone}>{stateWord(r, false).text}</span>
                </label>
              </li>
            ))}
          </ul>
          <span className="tk-actions">
            <ControlButton size="row" variant="primary" data-testid="tk-offer-next" isDisabled={!chosen.length} onPress={() => setStep('confirm')}>{T.offerNext}</ControlButton>
            <ControlButton size="row" variant="quiet" data-testid="tk-offer-dismiss" onPress={onDismiss}>{T.notNow}</ControlButton>
          </span>
        </>
      ) : (
        <>
          <Consequences ids={chosen} target={NEW} />
          <span className="tk-actions">
            <ControlButton size="row" variant="primary" data-testid="tk-confirm-yes" onPress={() => s.move(chosen)}>{T.takeN(chosen.length)}</ControlButton>
            <ControlButton size="row" variant="quiet" data-testid="tk-confirm-no" onPress={() => setStep('list')}>{T.back}</ControlButton>
          </span>
        </>
      )}
    </section>
  );
}

// ---- 1 Arkistosta: the dialog opened from the archived foot ----
function MoveDialog({s, onClose}: {s: Story; onClose: () => void}) {
  const left = RUNS.filter((r) => s.owner[r.id] === 'old');
  const [picked, setPicked] = useState<string[]>(left.map((r) => r.id));
  const [target, setTarget] = useState(NEW);
  const first = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    first.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  const chosen = picked.filter((id) => s.owner[id] === 'old');
  const shown = target === 'uusi' ? T.newConversation.toLowerCase() : target;
  return (
    <div className="tk-scrim" data-testid="tk-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="tk-dialog" role="dialog" aria-modal="true" aria-labelledby="tk-dialog-title" data-testid="tk-dialog">
        <h2 id="tk-dialog-title">{T.dialogTitle}</h2>
        <label className="tk-target">{T.target}
          <select ref={first} data-testid="tk-target" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value={NEW}>{NEW} ({T.newest})</option>
            <option value={OTHER}>{OTHER}</option>
            <option value="uusi">{T.newConversation}</option>
          </select>
        </label>
        <ul className="tk-picklist" data-testid="tk-picklist">
          {left.map((r) => (
            <li key={r.id}>
              <label className="tk-pick">
                <input type="checkbox" data-testid={`tk-pick-${r.id}`} checked={picked.includes(r.id)}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
                <WorkerMark kind={mark(r)} size={12} />
                <span className="tk-pick-name">{r.kind === 'help' ? `avustaja ${r.title}` : r.title}</span>
                <span className="ah-bg-word" data-tone={stateWord(r, false).tone}>{stateWord(r, false).text}</span>
              </label>
              {r.question ? <span className="tk-question tk-question-pick"><Icon name="question" aria-hidden="true" /> {r.question}</span> : null}
            </li>
          ))}
        </ul>
        <Consequences ids={chosen} target={shown} />
        <span className="tk-actions">
          <ControlButton size="row" variant="primary" data-testid="tk-confirm-yes" isDisabled={!chosen.length} onPress={() => s.move(chosen)}>{T.moveN(chosen.length)}</ControlButton>
          <ControlButton size="row" variant="quiet" data-testid="tk-confirm-no" onPress={onClose}>{T.cancel}</ControlButton>
        </span>
      </div>
    </div>
  );
}

// Keep the newest message in view: the stream's scroller may be an inner
// element, and the foot or card below it settles after the first layout.
function useBottom(stream: React.RefObject<HTMLElement | null>, key: unknown) {
  useLayoutEffect(() => {
    const down = () => {
      const root = stream.current;
      if (!root) return;
      for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))])
        if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight;
    };
    down();
    const id = requestAnimationFrame(down);
    const later = setTimeout(down, 120);
    return () => { cancelAnimationFrame(id); clearTimeout(later); };
  }, [key]);
}

// ---- The conversations' stories ----
const userItem = (id: string, text: string, time: string): TimelineItem & {kind: string} =>
  ({id, kind: 'user', content: <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>});
const agentItem = (id: string, text: string, time: string): TimelineItem & {kind: string} =>
  ({id, kind: 'assistant', content: <AssistantMessage streamState="complete" time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>});
const hostItem = (id: string, text: string, time: string): TimelineItem & {kind: string} =>
  ({id, kind: 'notice', content: (
    <p className="tk-host" data-testid="tk-host-note"><Icon name="swap" aria-hidden="true" /><span>{text}</span><time>{time}</time></p>
  )});
const names = (ids: string[]) => ids.map(byId).map((r) => (r.kind === 'help' ? `avustaja ${r.title}` : r.title)).join(', ');

interface MoveEvent {ids: string[]; at: string}
function oldItems(events: MoveEvent[]) {
  const items = [
    userItem('o1', 'Aja yön kierros: hakusuodattimen korjaus, raportin PDF-vienti ja kirjautumisvirheiden tekstit. Ota katselmoija mukaan.', '22.08'),
    agentItem('o2', 'Käynnistin kolme workeria ja avustajan **katselmoija**. Odotan niitä ja vastaan niiden kysymyksiin tässä keskustelussa.', '22.14'),
    agentItem('o3', '**Kirjautumisvirheiden tekstit** päättyi yhdistämättä: testit eivät menneet läpi, ja haara jäi talteen. Muut ovat työssä. Jatketaan aamulla uudessa keskustelussa.', '5.52'),
  ];
  for (const [i, e] of events.entries())
    items.push(hostItem(`oh${i}`, `Keskusteluun ${NEW} siirrettiin ${names(e.ids)}. Tämä keskustelu ei enää saa niiden kysymyksiä eikä herää niiden valmistumiseen.`, e.at));
  return items;
}
function newItems(events: MoveEvent[]) {
  const items = [
    userItem('n1', 'Aloitetaan aamun kierros. Yöllä jäi töitä käyntiin edellisestä keskustelusta.', '7.31'),
    agentItem('n2', `Tällä keskustelulla ei ole omia työntekijöitä. Yön työt kuuluvat yhä keskustelulle **${OLD}**, joten en näe niiden kysymyksiä enkä herää niiden valmistumiseen ennen kuin ne siirretään tänne.`, '7.31'),
  ];
  for (const [i, e] of events.entries()) {
    items.push(hostItem(`nh${i}`, `Tämä keskustelu otti keskustelulta ${OLD} vastuulleen: ${names(e.ids)}. Agentille kerrottiin niiden tila ja avoimet kysymykset.`, e.at));
    items.push(agentItem(`na${i}`, e.ids.includes('r2')
      ? `Odotan nyt näitä täällä. **Raportin PDF-vienti** kysyy: *${byId('r2').question}* Edellinen keskustelu ei vastannut. Ehdotan, että CSV-vienti säilyy rinnalla, koska kuukausiraportin vastaanottajat lukevat sitä taulukkona. Vastaanko näin?`
      : `Odotan nyt näitä täällä: ${names(e.ids)}.${e.ids.includes('r4') ? ' **Kirjautumisvirheiden tekstit** päättyi yhdistämättä; katson sen haaran seuraavaksi.' : ''}`,
      e.at));
  }
  return items;
}

const sources: ComposerSources = {
  commands: async () => ({commands: [], truncated: false}) as never,
  files: async () => ({files: [], truncated: false}),
  workspaceName: WS,
};
const modelPicker = <button type="button" className="md-pill">Claude Opus 5.5 · high</button>;

// ---- The story's state, set from the scene ----
interface StoryState {
  view: View;
  owner: Record<string, View>;
  events: MoveEvent[];
  panel: boolean;
  dialog: boolean;
  confirmRow: string | null;
  offer: 'list' | 'confirm' | 'hidden';
}
function initial(d: number, scene: Scene): StoryState {
  const moved = scene === 'new' || scene === 'old';
  const owner = Object.fromEntries(ALL.map((id) => [id, moved ? 'new' : 'old'])) as Record<string, View>;
  const at = '7.42';
  return {
    view: scene === 'old' || (!moved && d === 0) ? 'old' : 'new',
    owner,
    events: moved ? [{ids: ALL, at}] : [],
    panel: scene === 'new' || (!moved && d === 1),
    dialog: d === 0 && scene === 'confirm',
    confirmRow: d === 1 && scene === 'confirm' ? 'r2' : null,
    offer: d === 2 && !moved ? (scene === 'confirm' ? 'confirm' : 'list') : 'hidden',
  };
}

function OldConversation({st, s, openDialog, openNew}: {st: StoryState; s: Story; openDialog: () => void; openNew: () => void}) {
  const stream = useRef<HTMLElement>(null);
  useBottom(stream, st.events.length);
  const left = RUNS.filter((r) => st.owner[r.id] === 'old');
  const gone = RUNS.filter((r) => st.owner[r.id] === 'new');
  const last = st.events[st.events.length - 1];
  return (
    <ConversationFrame>
      <AgentHeader title={OLD} workspaceLabel={WS} workspaceHref="/workspaces/ws_k" activityLabel={T.archivedRail}
        controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
      <ConversationStream streamRef={stream}>
        <ConversationTimeline state="ready" items={oldItems(st.events)} onJumpToLatest={noop} emptyLabel={null} />
      </ConversationStream>
      <ArchivedFoot archivedAt="2026-11-29T06:40:00" onRestore={noop}>
        <div className="tk-foot" data-testid="tk-foot">
          {gone.length && last ? (
            <div className="tk-foot-moved" data-testid="tk-foot-moved">
              <p><Icon name="swap" aria-hidden="true" /> <span>{T.oldFoot(gone.length, NEW, last.at)}</span></p>
              <ul className="tk-foot-list">
                {gone.map((r) => (
                  <li key={r.id} data-testid={`tk-gone-${r.id}`}><WorkerMark kind={mark(r)} size={12} /> <span>{r.kind === 'help' ? `avustaja ${r.title}` : r.title}</span> <span className="tk-to">{T.to(NEW)}</span></li>
                ))}
              </ul>
              <ControlButton size="inline" variant="secondary" data-testid="tk-open-target" onPress={openNew}>{T.openTarget(NEW)}</ControlButton>
            </div>
          ) : null}
          {left.length ? (
            <div className="ah-bg-group tk-foot-left" data-testid="tk-foot-left">
              {left.map((r) => <RunRow key={r.id} run={r} owned={false} />)}
              {s.d === 0 ? (
                <ControlButton size="row" variant="secondary" className="tk-move" data-testid="tk-move" onPress={openDialog}>
                  <Icon name="swap" /> <span>{T.moveMany}</span>
                </ControlButton>
              ) : null}
            </div>
          ) : null}
        </div>
      </ArchivedFoot>
      {st.dialog ? <MoveDialog s={s} onClose={() => s.close()} /> : null}
    </ConversationFrame>
  );
}

function NewConversation({st, s, set}: {st: StoryState; s: Story; set: (f: (p: StoryState) => StoryState) => void}) {
  const [draft, setDraft] = useState('');
  const stream = useRef<HTMLElement>(null);
  useBottom(stream, st.events.length);
  return (
    <ConversationFrame>
      <AgentHeader title={NEW} workspaceLabel={WS} workspaceHref="/workspaces/ws_k" activityLabel="Odottaa viestiä"
        controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
      <ConversationStream streamRef={stream}>
        <ConversationTimeline state="ready" items={newItems(st.events)} onJumpToLatest={noop} emptyLabel={null} />
      </ConversationStream>
      <div className="ah-composer-stack">
        <div className="ah-composer-hold">
          {s.d === 2 && st.offer !== 'hidden' ? (
            <Offer s={s} step={st.offer} setStep={(v) => set((p) => ({...p, offer: v}))}
              onDismiss={() => { set((p) => ({...p, offer: 'hidden'})); s.toast(T.dismissed); }} />
          ) : null}
          <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer"
            onModeChange={noop} onSendNow={() => setDraft('')} onSteer={noop} onFollowUp={noop}
            onInterrupt={noop} sources={sources} csrf="prototype" modelPicker={modelPicker}
            beforeField={
              <Strip s={s} panel={st.panel} setPanel={(v) => set((p) => ({...p, panel: v}))}
                confirmRow={st.confirmRow} setConfirmRow={(v) => set((p) => ({...p, confirmRow: v}))} />
            } />
        </div>
      </div>
    </ConversationFrame>
  );
}

function Rail({st, go}: {st: StoryState; go: (v: View) => void}) {
  const t = Date.now();
  const own = RUNS.filter((r) => st.owner[r.id] === 'new');
  const left = RUNS.filter((r) => st.owner[r.id] === 'old');
  const model = (m: Partial<AgentNavModel> & Pick<AgentNavModel, 'agentId' | 'title'>): AgentNavModel => ({
    href: `/workspaces/ws_k?conversation=${m.agentId}`, workspaceId: 'ws_k', workspaceName: WS, activity: 'waiting',
    activityLabel: 'Odottaa viestiä', controlLabel: '', changedAt: t - 5 * MIN, ...m,
  });
  const newRow = model({agentId: 'new', title: NEW, selected: st.view === 'new', detail: `${WS} · Odottaa viestiä`,
    spinoffWorking: own.some((r) => r.state === 'working'), spinoffWaited: own.some((r) => r.state === 'working'),
    question: own.some((r) => r.state === 'ask')});
  const otherRow = model({agentId: 'pal', title: OTHER, changedAt: t - 80 * MIN, detail: `${WS} · Odottaa viestiä`});
  const oldRow = model({agentId: 'old', title: OLD, selected: st.view === 'old', activity: 'idle', activityLabel: T.archivedRail,
    changedAt: t - 64 * MIN, detail: left.length ? `${T.archivedRail} · ${left.length} työntekijää työssä` : `${T.archivedRail} · työntekijät siirretty`,
    spinoffWorking: left.some((r) => r.state === 'working'), question: left.some((r) => r.state === 'ask')});
  const item = (m: AgentNavModel, v?: View) => (
    <li key={m.agentId} data-testid={`tk-rail-${m.agentId}`}
      onClickCapture={(e) => { e.preventDefault(); if (v) go(v); }}>
      <AgentNavItem {...m} now={t} />
    </li>
  );
  return (
    <WorkspaceRail collapsed={false} serverLabel="Alder" connectionLabel="Yhdistetty" connectionTone="success"
      filterValue="" resultSummary="1 työtila" listState="ready" onToggle={noop} onFilter={noop} onRefresh={noop}
      sessionActions={<AccountShelf name="Aino Virtanen" onSettings={noop} onLogout={noop} />}
      now={
        <>
          <section className="ah-now" data-testid="rail-running" aria-labelledby="tk-running">
            <h2 className="ah-rail-section-head" id="tk-running">{T.running}<span className="ah-rail-count">2</span></h2>
            <ul className="tk-rail-list">{item(newRow, 'new')}{item(otherRow)}</ul>
          </section>
          <section className="ah-now tk-rail-archived" data-testid="rail-archived" aria-labelledby="tk-archived">
            <h2 className="ah-rail-section-head" id="tk-archived">{T.archivedRail}<span className="ah-rail-count">1</span></h2>
            <ul className="tk-rail-list">{item(oldRow, 'old')}</ul>
          </section>
        </>
      }>
      <WorkspaceNavRow name={WS} href="/workspaces/ws_k" />
    </WorkspaceRail>
  );
}

function Stage({d, scene, width, toast}: {d: number; scene: Scene; width: Width; toast: (s: string) => void}) {
  const [st, setSt] = useState<StoryState>(() => initial(d, scene));
  const s = {
    d,
    owner: st.owner,
    movedAt: st.events.length ? st.events[st.events.length - 1].at : undefined,
    toast,
    close: () => setSt((p) => ({...p, dialog: false})),
    move: (ids: string[]) => {
      if (!ids.length) return;
      setSt((p) => ({
        ...p,
        owner: {...p.owner, ...Object.fromEntries(ids.map((id) => [id, 'new' as View]))},
        events: [...p.events, {ids, at: `7.${42 + p.events.length * 3}`}],
        view: 'new', dialog: false, confirmRow: null, panel: true,
        offer: ALL.every((id) => ids.includes(id) || p.owner[id] === 'new') ? 'hidden' : p.offer === 'confirm' ? 'list' : p.offer,
      }));
      toast(T.moved(ids.length, NEW));
    },
  };
  const go = (v: View) => setSt((p) => ({...p, view: v, dialog: false, panel: v === 'new' ? p.panel : false}));
  const convo = st.view === 'old'
    ? <OldConversation st={st} s={s} openDialog={() => setSt((p) => ({...p, dialog: true}))} openNew={() => go('new')} />
    : <NewConversation st={st} s={s} set={setSt} />;
  if (width === 'phone')
    return (
      <div className="tk-phone-stage">
        <div className="tk-phone ah-state" data-testid="tk-phone" data-view={st.view}>{convo}</div>
      </div>
    );
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle={st.view === 'old' ? OLD : NEW} navigationBadge={0} rail={<Rail st={st} go={go} />}
        main={<div className="ah-state tk-main" data-view={st.view} data-testid="tk-main">{convo}</div>} />
    </StatusBellProvider>
  );
}

const pick = <K extends string>(v: string | null, all: readonly K[], fallback: K): K => (all.includes(v as K) ? (v as K) : fallback);
const current = {
  scene: pick(params.get('state'), SCENES, 'list'),
  width: pick(params.get('width'), ['desk', 'phone'] as const, 'desk'),
};

function App({direction}: {direction: number}) {
  const [scene, setSceneState] = useState<Scene>(current.scene);
  const [width, setWidthState] = useState<Width>(current.width);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  const setScene = (sc: Scene) => { current.scene = sc; setSceneState(sc); setGeneration((g) => g + 1); };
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
          {SCENES.map((sc) => <option key={sc} value={sc}>{T.scenes[sc]}</option>)}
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
        <MemoryRouter initialEntries={['/workspaces/ws_k?conversation=new']}>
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
