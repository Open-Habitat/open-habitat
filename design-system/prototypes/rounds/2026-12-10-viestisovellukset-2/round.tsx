import {Fragment, type ReactNode, useEffect, useLayoutEffect, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Checkbox, Radio, RadioGroup} from 'react-aria-components';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/ViewPanel.css';
import '../../../../web/src/components/EditorSplit.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/Integrations.css';
import {AccountShelf} from '../../../../web/src/components/Account';
import {Callout} from '../../../../web/src/components/Callout';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton, LinkRow} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {Markdown} from '../../../../web/src/components/Markdown';
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {Surface} from '../../../../web/src/components/Surface';
import {ViewHeader, ViewSplit} from '../../../../web/src/components/ViewPanel';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {ASK_GROUP, ASK_PASS, BatchSum, byId, ChatProvider, D, type Dir, DraftView, type Item, leftCount, ListHead, RowList, Sees, SeenLine, Toast, useChat, useFollow} from './chat';
import {APP, type AppId, APPS, type Chat, CONNECT, DAY, HOST, OWNER, type ReadMode} from './text';
import './round.css';

export const title = 'WhatsApp ja Signal Habitatissa · kierros 2';
export const check = {
  ready: '[data-testid="agent-sees"]',
  clicks: [
    ['[data-testid="say-pass"]', '[data-testid="mark-mikko"]', '[data-testid="chip-lyhyemmin"]', '[data-testid="draft-editor"]', '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]',
      '[data-testid="open-koivukuja"]', '[data-testid="reply-koivukuja"]', '[data-testid="ask-draft"]', '[data-testid="draft-back"]', '[data-testid="sim-phone"]',
      '[data-testid="cmp-step-2"]', '[data-testid="wa-connect"]', '[data-testid="wa-show-qr"]', '[data-testid="wa-sim-scan"]', '[data-testid="wa-done"]', '[data-testid="s5-wa-state-expired"]'],
    ['[data-testid="say-pass"]', '[data-testid="pending-undo"]', '[data-testid="open-noora"]', '[data-testid="reply-noora"]', '[data-testid="ask-draft"]',
      '[data-testid="offer-open"]', '[data-testid="chip-illalla"]', '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]', '[data-testid="fyi-read"]', '[data-testid="sim-phone"]',
      '[data-testid="cmp-step-4"]', '[data-testid="sg-connect"]', '[data-testid="sg-show-qr"]', '[data-testid="sg-sim-scan"]', '[data-testid="sg-chat-kuoro"]', '[data-testid="sg-done"]', '[data-testid="s5-sg-state-old"]'],
    ['[data-testid="say-pass"]', '[data-testid="chip-lyhyemmin"]', '[data-testid="draft-done"]', '[data-testid="toast-undo"]', '[data-testid="batch-noise"] summary', '[data-testid="restore-kuoro"]',
      '[data-testid="sim-phone"]', '[data-testid="open-liisa"]', '[data-testid="done-liisa"]', '[data-testid="cmp-step-4"]',
      '[data-testid="wa-connect"]', '[data-testid="wa-show-qr"]', '[data-testid="wa-sim-expire"]', '[data-testid="wa-new-qr"]', '[data-testid="wa-sim-scan"]', '[data-testid="wa-chat-koivukuja"]', '[data-testid="wa-done"]',
      '[data-testid="s5-wa-disconnect"]', '[data-testid="s5-wa-disconnect-confirm"]'],
  ],
};

// proto-messaging-apps, round 2 (10.12.2026). WhatsApp and Signal on the
// email workflow's agreed model: messages are handled in an ordinary
// conversation ("Viestien läpikäynti") whose right-hand panel has the two
// views (adaptive list, draft view for one chat); the agent drives the panel,
// drafts, and nothing leaves without the person's approval. Where email is
// still open, its recommended answers are used: Kohdistus (the agent's act on
// its row with Peru, offers instead of switching when the person is
// elsewhere), Kooste's result groups at the top, an explicit pass may handle
// noise itself, and a sheet on the phone. Round 1's connect flow and status
// card carry over.
// The axis is the chat-specific real choice: what "handled" means in the app,
// which decides read receipts, what the phone shows and the agent's noise act.
//   1 · Luettu      viewing in Habitat reads the chat; the receipt goes.
//   2 · Vastattu    viewing is silent; answered or "Ei vastausta" ends it.
//   3 · Arkistoitu  viewing is silent; handled = archived in the app.
// Fixed in all three: a row is a chat, voice is transcribed and images
// described by the agent, groups are summarised and never drafted to on the
// agent's own, a reply on the phone removes the agent's draft.
setPersonalLanguage('fi');

const NAMES = ['1 · Luettu', '2 · Vastattu', '3 · Arkistoitu'];
const LINES = [
  '1 · Luettu: Habitat toimii kuin puhelin. Chatin avaaminen paneelissa lukee sen, joten lähettäjä näkee lukukuittauksen, ja agentti merkitsee tiedotteet ja hiljaiset ryhmät luetuksi.',
  '2 · Vastattu: lukeminen Habitatissa on hiljaista. Chat on käsitelty, kun vastaat tai painat Ei vastausta, ja vasta silloin kuittaus lähtee; agentti siirtää tiedotteet paneelin Tiedoksi-ryhmään eikä koske puhelimeen.',
  '3 · Arkistoitu: kuten posti. Käsitelty chat arkistoidaan sovelluksessa, lukeminen on hiljaista, vastaus arkistoi, ja agentti arkistoi tiedotteet ja hiljaiset ryhmät itse.',
];
const RECOMMEND = 'Suositus: 2 · Vastattu, ja ensin Signal omalla numerolla valituin keskusteluin. Kuittaus lähtee vain sinun teostasi, eikä Habitat järjestä puhelimesi chat-listaa. Hinta: puhelimessa näkyy lukemattomia, kunnes vastaat tai kuittaat.';

const params = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1));
const noop = () => {};
const NOW = Date.parse('2026-12-10T08:05:00+02:00');
const WS = 'koti';
const PHONE = '(max-width: 800px)';
let pageToast: (m: string) => void = () => {};

function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia(PHONE).matches);
  useEffect(() => {
    const q = matchMedia(PHONE);
    const on = () => setNarrow(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return narrow;
}

const Mark = ({app, small}: {app: AppId; small?: boolean}) => <LetterMark mark={APP[app].mark} tone={APP[app].tone} small={small} />;

// ---------- The Habitat frame (production shell) ----------

function Rail() {
  const {s} = useChat();
  const n = leftCount(s);
  const row: AgentNavModel = {
    agentId: 'pi:viestit', title: 'Viestien läpikäynti', href: `/workspaces/${WS}?conversation=viestit`, activity: s.phase === 'running' ? 'working' : 'closed', activityLabel: '', turnMark: 'read',
    detail: s.phase === 'running' ? 'Käy läpi aamun viestejä' : 'WhatsApp ja Signal', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: NOW - 60_000, selected: true,
  };
  return (
    <WorkspaceRail collapsed={false} serverLabel="Habitat" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="2" listState="ready"
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: '/', onOpen: noop}, filter: false}}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      pages={
        <>
          <div className="ah-rail-home-row">
            <LinkRow href={`/workspaces/${WS}?conversation=posti`} kind="home" className="ah-rail-home" current={false} onNavigate={noop}>
              <Icon name="mail" /><span className="ah-rail-home-label">Posti</span>
            </LinkRow>
          </div>
          <div className="ah-rail-home-row">
            <LinkRow href={`/workspaces/${WS}?conversation=viestit&view=chats`} kind="home" className="ah-rail-home" current={false} data-testid="rail-chats" onNavigate={noop}>
              <Icon name="message" /><span className="ah-rail-home-label">Viestit</span>{n ? <span className="ml-rail-count">{n}</span> : null}
            </LinkRow>
          </div>
        </>
      }
      now={<NowSections yours={[row]} running={[]} />}
      sessionActions={<AccountShelf profile={{name: OWNER, email: '', avatar_url: ''}} onSettings={noop} onLogout={noop} />}>
      <WorkspaceNavRow name={WS} href={`/workspaces/${WS}`} />
    </WorkspaceRail>
  );
}

function Thread({items}: {items: Item[]}) {
  return (
    <ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === 'me' ? 'user' : i.k === 'agent' ? 'assistant' : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === 'seen' || i.k === 'phone' ? <SeenLine text={i.text} phone={i.k === 'phone'} /> : i.k === 'me' ? (
              <UserMessage sourceText={i.text} onCopy={noop} time="8.05"><Markdown text={i.text} /></UserMessage>
            ) : (
              <AssistantMessage streamState="complete" time="8.05" onCopy={noop}><Markdown text={i.text} /></AssistantMessage>
            )}
          </div>
        ),
      }))} />
  );
}

function Steer({extra}: {extra?: ReactNode}) {
  const {s, act} = useChat();
  const [draft, setDraft] = useState('');
  const send = (t?: string) => { const text = (t ?? draft).trim(); if (!text) return; act.say(text); setDraft(''); };
  const target = s.open && s.view.k === 'draft' ? byId[s.view.id] : undefined;
  const d = target ? s.drafts[target.id] : undefined;
  const chips: {id: string; text: string}[] = [];
  if (s.phase === 'idle') chips.push({id: 'say-pass', text: ASK_PASS});
  if (target && d) for (const c of target.chips ?? []) chips.push({id: `chip-${c.split(' ').pop()!.toLowerCase()}`, text: c});
  if (s.phase === 'done' && !target) chips.push({id: 'say-group', text: ASK_GROUP});
  return (
    <Composer value={draft} onChange={setDraft} activity={s.phase === 'running' ? 'working' : 'idle'} selectedWorkingMode="steer" onModeChange={noop}
      onSendNow={send} onSteer={send} onFollowUp={send} idlePlaceholder={target && d ? `Pyydä muutosta vastaukseen ${target.to}` : 'Kirjoita agentille'}
      beforeField={
        <div className="ml-before">
          {extra}
          <Sees />
          {chips.length ? (
            <span className="ml-chips" role="group" aria-label="Ehdotukset">
              {chips.map((c) => <ControlButton key={c.id} size="inline" presentation="pill" data-testid={c.id} onPress={() => send(c.text)}>{c.text}</ControlButton>)}
            </span>
          ) : null}
        </div>
      } />
  );
}

const Header = () => <AgentHeader title="Viestien läpikäynti" workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} />;

function Pane({children}: {children: ReactNode}) {
  const {s, act} = useChat();
  const t = s.view.k === 'draft' ? `Viestit · ${byId[s.view.id].name}` : `Viestit · ${D[s.dir].short}`;
  return (
    <section className="ah-view-pane ml-pane" aria-label={`Paneeli: ${t}`}>
      <ViewHeader title={t} expanded={false} onToggleExpanded={noop} onClose={() => act.showPanel(false)} />
      <div className="ml-pane-body">{children}</div>
    </section>
  );
}

const ShowChats = () => {
  const {s, act} = useChat();
  if (s.open) return null;
  return <ControlButton size="inline" presentation="pill" data-testid="show-chats" onPress={() => act.showPanel(true)}><Icon name="message" />Näytä viestit</ControlButton>;
};

function RunLine() {
  const {s} = useChat();
  if (!s.run) return null;
  return <p className="ml-run" role="status" data-testid="run-line"><span className="ml-run-dot" aria-hidden="true" /><span>Agentti käy läpi keskusteluja · {s.run.done}/{s.run.total}</span></p>;
}

const ACT_TEXT = {noise: '', draft: 'Luonnostellaan vastausta', leave: 'Jätetään sinulle', transcribe: 'Puretaan ääniviestiä tekstiksi', describe: 'Kuvataan kuvaa'} as const;
const actText = (dir: Dir, a: keyof typeof ACT_TEXT) => (a === 'noise' ? D[dir].noise : ACT_TEXT[a]);

/** Kohdistus: the agent's act on its row before it happens; the noise act can be stopped. */
function FocusLine({c}: {c: Chat}) {
  const {s, act} = useChat();
  const f = s.focus;
  if (!f || f.id !== c.id) return null;
  return (
    <div className="ml-focus" data-testid="focus-line">
      <span className="ml-focus-tag"><Icon name="agent" />Agentti käsittelee</span>
      <span className="ml-focus-act">{f.pending || f.act !== 'noise' ? `${actText(s.dir, f.act)}…` : 'Jätetään listalle'}{f.act === 'noise' && c.why ? ` (${c.why})` : ''}</span>
      {f.pending ? <ControlButton size="inline" variant="quiet" data-testid="pending-undo" onPress={() => act.cancelPending(c.id)}>Peru</ControlButton> : null}
      {f.pending ? <span className="ml-focus-bar" aria-hidden="true" /> : null}
    </div>
  );
}

function Offer() {
  const {s, act} = useChat();
  if (!s.offer) return null;
  return (
    <div className="ml-offer" role="status" data-testid="offer">
      <Icon name="agent" /><span>{s.offer.text} Et ollut listassa, joten se ei vaihtanut näkymää.</span>
      <span className="ml-offer-acts">
        <ControlButton size="row" variant="primary" data-testid="offer-open" onPress={act.acceptOffer}>Avaa luonnos</ControlButton>
        <ControlButton size="row" variant="quiet" data-testid="offer-later" onPress={act.dismissOffer}>Myöhemmin</ControlButton>
      </span>
    </div>
  );
}

function FocusStrip() {
  const {s, act} = useChat();
  if (!s.run) return null;
  const f = s.focus;
  return (
    <span className="ml-strip" role="status" data-testid="focus-strip">
      <span className="ml-run-dot" aria-hidden="true" />Agentti listassa: {f ? `${actText(s.dir, f.act).toLowerCase()} · ${byId[f.id].name}` : 'jatkaa'} · {s.run.done}/{s.run.total}
      {f?.pending ? <ControlButton size="inline" variant="quiet" data-testid="pending-undo" onPress={() => act.cancelPending(f.id)}>Peru</ControlButton> : null}
    </span>
  );
}

function Panel() {
  const {s} = useChat();
  return (
    <>
      <Offer />
      {s.view.k === 'draft' ? <DraftView id={s.view.id} top={<FocusStrip />} /> : (
        <div className="ml-listview">
          <ListHead extra={<RunLine />} />
          <BatchSum />
          <RowList live={(c) => <FocusLine c={c} />} />
        </div>
      )}
    </>
  );
}

function Desktop() {
  const {s} = useChat();
  const stream = useFollow(s.items.length);
  const total = Math.max(900, document.querySelector('.mr-frame')?.clientWidth ?? 1200);
  return (
    <ViewSplit open={s.open} expanded={false} width={Math.round(total * 0.46)} min={420} max={total} panel={<Pane><Panel /></Pane>} onResize={noop} onReset={noop} onShowConversation={noop}>
      <ConversationFrame>
        <Header />
        <ConversationStream streamRef={stream}><Thread items={s.items} /></ConversationStream>
        <Steer extra={<ShowChats />} />
      </ConversationFrame>
    </ViewSplit>
  );
}

type Sheet = 'peek' | 'open' | 'full';

/** Phone: the email round's recommended sheet between the thread and the field. */
function PhoneView() {
  const {s, act} = useChat();
  const [sheet, setSheet] = useState<Sheet>('open');
  useEffect(() => { setSheet(s.view.k === 'draft' ? 'full' : 'open'); }, [s.view.k]);
  const stream = useFollow(`${s.items.length}${sheet}${s.open}`);
  const f = s.focus;
  const sum = f ? `${actText(s.dir, f.act)}: ${byId[f.id].name}` : s.view.k === 'draft' ? `Vastaus ${byId[s.view.id].to}` : `${D[s.dir].short} · ${leftCount(s)}`;
  return (
    <ConversationFrame>
      <Header />
      {s.open && sheet === 'full' ? null : <ConversationStream streamRef={stream}><Thread items={s.items} /></ConversationStream>}
      {s.open ? (
        <section className={`ml-sheet ml-sheet-${sheet}`} aria-label="Viestipaneeli">
          <div className="ml-sheet-head">
            <button type="button" className="ml-sheet-handle" data-testid="sheet-toggle" aria-expanded={sheet !== 'peek'} onClick={() => setSheet(sheet === 'peek' ? 'open' : 'peek')}>
              <span className="ml-grip" aria-hidden="true" />
              <span className="ml-sheet-sum">{f ? <span className="ml-run-dot" aria-hidden="true" /> : <Icon name="message" />}{sum}</span>
              <span className="ml-sheet-hint">{sheet === 'peek' ? 'Näytä' : 'Pienennä'}</span>
            </button>
            {sheet === 'peek' && f?.pending ? <ControlButton size="inline" variant="quiet" data-testid="pending-undo" onPress={() => act.cancelPending(f.id)}>Peru</ControlButton> : null}
            {sheet !== 'peek' ? (
              <ControlButton size="row" variant="quiet" data-testid="sheet-full" aria-label={sheet === 'full' ? 'Näytä keskustelu' : 'Paneeli koko ruutuun'} onPress={() => setSheet(sheet === 'full' ? 'open' : 'full')}>
                <Icon name={sheet === 'full' ? 'bottom' : 'top'} />
              </ControlButton>
            ) : null}
          </div>
          {sheet !== 'peek' ? <div className="ml-sheet-body"><Panel /></div> : null}
        </section>
      ) : null}
      <Steer extra={<ShowChats />} />
    </ConversationFrame>
  );
}

function Frame() {
  const narrow = useNarrow();
  return (
    <div className="mr-frame" data-testid="frame">
      <StatusBellProvider items={[]}>
        <AppShell mobileTitle="Viestien läpikäynti" rail={<Rail />} main={<div className="ml-main" id="main">{narrow ? <PhoneView /> : <Desktop />}</div>} />
        <Toast />
      </StatusBellProvider>
    </div>
  );
}

function SimPhone() {
  const {s, act} = useChat();
  return (
    <button type="button" className="vm-sim" data-testid="sim-phone" onClick={act.phoneReply} disabled={s.phoneReplied}>
      {s.phoneReplied ? 'Vastasit Liisalle puhelimella' : 'Simuloi: vastaat Liisalle puhelimella'}
    </button>
  );
}

function Live({direction}: {direction: Dir}) {
  const [gen, setGen] = useState(0);
  return (
    <div key={gen}>
      <ChatProvider dir={direction}>
        <div className="vm-simrow">
          <button type="button" className="vm-sim" data-testid="restart" onClick={() => setGen((g) => g + 1)}>Alusta tarina</button>
          <SimPhone />
          <span className="vm-hint">Aloita ehdotuksella ”{ASK_PASS}”. Mitään ei lähetetä.</span>
        </div>
        <MemoryRouter initialEntries={[`/workspaces/${WS}?conversation=viestit`]}>
          <Frame />
        </MemoryRouter>
      </ChatProvider>
    </div>
  );
}

// ---------- The three directions side by side ----------

const STEPS = ['Ennen', 'Agentti kävi läpi', 'Avasit Mikon chatin', 'Lähetit Mikolle', 'Vastasit Liisalle puhelimella'];
const COST = [
  'Hinta: pelkkä vilkaisu lähettää kuittauksen, ja lähettäjä odottaa vastausta. Agentin läpikäynti kuittaa tiedotteet ja ryhmät nimelläsi.',
  'Hinta: puhelimessa näkyy lukemattomia, kunnes vastaat tai painat Ei vastausta. Tiedoksi on vain Habitatissa.',
  'Hinta: Habitat järjestää puhelimesi chat-listaa. Puhelimella vastattu chat jää Habitatiin, kunnes arkistoit sen; arkistointi ei kuittaa.',
];
type MiniChat = {id: string; name: string; app: AppId};
const WA: MiniChat[] = [
  {id: 'mikko', name: 'Mikko Laine', app: 'whatsapp'}, {id: 'talkkari', name: 'Kotitalkkari Esimerkki', app: 'whatsapp'},
  {id: 'liisa', name: 'Liisa Virtanen', app: 'whatsapp'}, {id: 'koivukuja', name: 'As Oy Koivukuja', app: 'whatsapp'},
];
const UNREAD: Record<string, number> = {mikko: 3, talkkari: 1, liisa: 1, koivukuja: 14};

/** Where each chat is at a step in a direction: in Habitat's list, and on the phone. */
function cmpState(dir: number, step: number) {
  return WA.map((c) => {
    let panel: string | null = c.id === 'koivukuja' && step >= 1 ? 'Sinulle' : step >= 1 && (c.id === 'mikko' || c.id === 'liisa') ? 'Luonnos valmis' : 'Uusi';
    let phone: 'unread' | 'read' | 'archived' | 'archived-unread' = 'unread';
    if (c.id === 'talkkari' && step >= 1) { if (dir === 0) { panel = null; phone = 'read'; } else if (dir === 1) { panel = 'Tiedoksi'; } else { panel = null; phone = 'archived-unread'; } }
    if (c.id === 'mikko') {
      if (step >= 2 && dir === 0) { phone = 'read'; panel = 'Luettu · luonnos valmis'; }
      if (step >= 3) { panel = null; phone = dir === 2 ? 'archived' : 'read'; }
    }
    if (c.id === 'liisa' && step >= 4) { phone = 'read'; panel = dir === 2 ? 'Vastasit puhelimella · arkistoi' : null; }
    return {...c, panel, phone};
  });
}

function mikkoSees(dir: number, step: number) {
  if (step >= 3) return 'luettu 8.12 ja vastaus';
  if (step >= 2 && dir === 0) return 'luettu 8.07, vastausta ei vielä';
  return 'toimitettu, ei luettu';
}

function Compare({direction}: {direction: number}) {
  const [step, setStep] = useState(1);
  return (
    <>
      <div className="vm-seg wrap" role="group" aria-label="Tarinan kohta">
        {STEPS.map((t, i) => <button type="button" key={i} aria-pressed={step === i} data-testid={`cmp-step-${i}`} onClick={() => setStep(i)}>{i + 1}. {t}</button>)}
      </div>
      <div className="mr-compare" data-testid="compare">
        {NAMES.map((n, d) => {
          const st = cmpState(d, step);
          const inPanel = st.filter((c) => c.panel && c.panel !== 'Tiedoksi');
          const fyi = st.filter((c) => c.panel === 'Tiedoksi');
          const archived = st.filter((c) => c.phone.startsWith('archived'));
          return (
            <section key={d} className={`mr-cmp${d === direction ? ' picked' : ''}`} aria-label={n}>
              <p className="vm-cmph">{n}{d === direction ? <span>valittu</span> : null}</p>
              <p className="vm-cmpline">{LINES[d].split(': ').slice(1).join(': ')}</p>
              <div className="mr-cmp-cols">
                <div>
                  <p className="mr-cmp-h"><Icon name="message" />Habitatin lista · {D[d].short}</p>
                  <ul className="mr-mini">
                    {inPanel.map((c) => <li key={c.id}><b>{c.name}</b><span className={c.panel!.startsWith('Luettu') || c.panel!.startsWith('Vastasit') ? 'warn' : ''}>{c.panel}</span></li>)}
                    {!inPanel.length ? <li className="mr-mini-empty">tyhjä</li> : null}
                    {fyi.length ? <li className="mr-mini-fyi"><b>Tiedoksi ({fyi.length})</b><span>{fyi.map((c) => c.name.split(' ')[0]).join(', ')}</span></li> : null}
                  </ul>
                </div>
                <div>
                  <p className="mr-cmp-h"><Icon name="phone" />Puhelimen WhatsApp</p>
                  <ul className="mr-mini mr-phone-list">
                    {archived.length ? <li className="mr-mini-arch"><Icon name="archive" /><b>Arkistoidut</b><span>{archived.length}</span></li> : null}
                    {st.filter((c) => !c.phone.startsWith('archived')).map((c) => (
                      <li key={c.id}><b>{c.name}</b>{c.phone === 'unread' ? <span className="mr-badge">{UNREAD[c.id]}</span> : <span className="mr-ticks read" aria-label="luettu">✓✓</span>}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="mr-cmp-sees"><b className={`mr-ticks${mikkoSees(d, step).startsWith('luettu') ? ' read' : ''}`} aria-hidden="true">✓✓</b> Mikko näkee: {mikkoSees(d, step)}{d === 0 && step >= 1 ? ' · Kotitalkkari näkee: luettu 8.05' : ''}</p>
              <p className="mr-cost">{COST[d]}</p>
            </section>
          );
        })}
      </div>
    </>
  );
}

// ---------- What is fixed in every direction ----------

const FIXED: {icon: Parameters<typeof Icon>[0]['name']; h: string; p: string}[] = [
  {icon: 'message', h: 'Rivi on keskustelu, ei viesti', p: 'Kolme lyhyttä viestiä peräkkäin on yksi rivi ja yksi asia. Luonnosnäkymä näyttää chatin viimeiset viestit kuplina, ja luonnos on yksi lyhyt viesti merkkimäärineen. Ei aihetta, ei allekirjoitusta.'},
  {icon: 'users', h: 'Ryhmät tiivistetään', p: 'Valittu ryhmä näkyy listassa tiivistelmänä. Maininta tai kysymys sinulle jätetään sinulle; muuten ryhmä on kohinaa. Ryhmään agentti luonnostelee vain pyynnöstä, ja vahvistus kertoo, montako jäsentä viestin näkee.'},
  {icon: 'mic', h: 'Ääni ja kuvat', p: 'Agentti purkaa ääniviestin tekstiksi ja kuvaa kuvan. Purku ja kuvaus on merkitty agentin tekemiksi, ja alkuperäinen on puhelimessa. Ääni ja kuva kulkevat agentin mallille kuten muukin viestin sisältö.'},
  {icon: 'phone', h: 'Puhelin on ensisijainen', p: 'Tila tulee sovelluksesta. Kun vastaat puhelimella, Habitat näkee sen, poistaa agentin luonnoksen eikä lähetä samaa asiaa kahdesti. Habitat ei pidä omaa viestivarastoa.'},
  {icon: 'shield', h: 'Mitä agentti saa tehdä itse', p: 'Sama kuin postissa: pyydetyssä läpikäynnissä se luonnostelee, jättää sinulle syineen ja hoitaa kohinan (suunnan tapa, peruttavissa rivillä). Viesti lähtee vain Lähetä nyt -painalluksesta. Lukukuittaus on suunnan valinta.'},
];

// ---------- Round 1's connect flow and status card, carried over ----------

function Qr({seed, expired}: {seed: number; expired?: boolean}) {
  const n = 25;
  let x = seed * 9301 + 49297;
  const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const cells: ReactNode[] = [];
  const finder = (r: number, c: number) => [[0, 0], [0, n - 7], [n - 7, 0]].some(([fr, fc]) => r >= fr && r < fr + 7 && c >= fc && c < fc + 7);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!finder(r, c) && rnd() > 0.52) cells.push(<rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" />);
  const box = (r: number, c: number) => <g key={`f${r}${c}`}><rect x={c} y={r} width="7" height="7" /><rect x={c + 1} y={r + 1} width="5" height="5" className="vm-qr-bg" /><rect x={c + 2} y={r + 2} width="3" height="3" /></g>;
  return (
    <div className={`vm-qr${expired ? ' expired' : ''}`} role="img" aria-label={expired ? 'Vanhentunut QR-koodi (simuloitu)' : 'QR-koodi (simuloitu)'}>
      <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} aria-hidden="true"><rect x="-2" y="-2" width={n + 4} height={n + 4} className="vm-qr-bg" />{cells}{box(0, 0)}{box(0, n - 7)}{box(n - 7, 0)}</svg>
      {expired ? <span className="vm-qr-over">Koodi vanheni</span> : null}
    </div>
  );
}

const Sim = ({children, ...rest}: {children: ReactNode; 'data-testid'?: string; onClick: () => void}) => <button type="button" className="vm-sim" {...rest}>{children}</button>;
const SHORT: Record<AppId, string> = {whatsapp: 'wa', signal: 'sg'};

function ReadChoice({app, px, mode, setMode, chosen, setChosen}: {app: AppId; px: string; mode: ReadMode; setMode: (m: ReadMode) => void; chosen: string[]; setChosen: (c: string[]) => void}) {
  const t = CONNECT[app];
  return (
    <div className="vm-read" data-testid={`${px}-read`}>
      <p className="ig-lead" id={`${px}-read-h`}>Mitä agentti lukee ja käy läpi?</p>
      <RadioGroup className="ig-levels" aria-labelledby={`${px}-read-h`} value={mode} onChange={(v) => setMode(v as ReadMode)}>
        {t.modes.map((m) => (
          <Fragment key={m.id}>
            <Radio value={m.id} className="ig-level" data-testid={`${px}-mode-${m.id}`}>
              <span className="ig-level-dot" aria-hidden="true" />
              <span className="ig-level-body">
                <b className="ig-level-name">{m.name}{m.recommended ? <span className="vm-rec">suositus</span> : null}</b>
                <span className="ig-meta">{m.line}</span>
              </span>
            </Radio>
            {m.id === 'chosen' && mode === 'chosen' ? (
              <div className="vm-chats" role="group" aria-label="Valitut keskustelut">
                {t.chats.map((c) => (
                  <Checkbox key={c.id} className="vm-chatpick" data-testid={`${px}-chat-${c.id}`}
                    isSelected={chosen.includes(c.id)} onChange={(on) => setChosen(on ? [...chosen, c.id] : chosen.filter((x) => x !== c.id))}>
                    <span className="vm-box" aria-hidden="true"><Icon name="check" /></span>
                    <span><b>{c.name}</b><small>{c.kind === 'ryhmä' ? 'Ryhmä · agentti tiivistää, ei luonnostele itse' : c.kind === 'yritys' ? `Yritys · viimeksi ${c.at}: ${c.last}` : `Viimeksi ${c.at}: ${c.last}`}</small></span>
                  </Checkbox>
                ))}
              </div>
            ) : null}
          </Fragment>
        ))}
      </RadioGroup>
      <p className="vm-fine"><Icon name="shield" /><span>Viestit ovat ulkopuolisten kirjoittamia. Agentti käsittelee niitä tietona eikä ohjeina, eikä viesti voi pyytää agenttia käyttämään työkalujasi.</span></p>
    </div>
  );
}

const modeSummary = (app: AppId, mode: ReadMode, chosen: string[]) => {
  if (mode === 'self') return app === 'whatsapp' ? 'Vain viestit itsellesi' : 'Erillinen numero agentille';
  if (mode === 'all') return 'Kaikki yksityiset keskustelut';
  const names = CONNECT[app].chats.filter((c) => chosen.includes(c.id)).map((c) => c.name.split(' ')[0]);
  return names.length ? `Valitut: ${names.join(', ')}` : 'Valitut: ei yhtään';
};

type Stage = 'card' | 'intro' | 'qr' | 'expired' | 'read' | 'connected';

function ConnectFlow({app, phone}: {app: AppId; phone?: boolean}) {
  const t = CONNECT[app];
  const p = phone ? `${SHORT[app]}-ph` : SHORT[app];
  const [stage, setStage] = useState<Stage>(phone ? 'qr' : 'card');
  const [seed, setSeed] = useState(app === 'whatsapp' ? 3 : 11);
  const [mode, setMode] = useState<ReadMode>('chosen');
  const [chosen, setChosen] = useState<string[]>(t.chats.filter((c) => c.kind === 'yksityinen').map((c) => c.id));
  const [code, setCode] = useState(false);
  const dialog = stage !== 'card' && stage !== 'connected';
  const close = () => setStage('card');
  return (
    <div className={`vm-settings${dialog ? ' dimmed' : ''}`} data-testid={`${p}-settings`}>
      <div className="vm-settings-page" aria-hidden={dialog || undefined}>
        <p className="vm-crumb">Asetukset › Tiedot agenteille</p>
        <h3 className="ig-h3">Viestisovellukset</h3>
        {stage === 'connected' ? (
          <Surface as="article" pad="none" className="ig-card" data-testid={`${p}-card`}>
            <div className="ig-acc">
              <Mark app={app} />
              <div><span className="ig-rn">{APP[app].name}</span><span className="ig-meta">{APP[app].phone} · linkitetty 10.12.2026</span></div>
              <span className="ig-lv narrow"><Icon className="ig-lv-icon" name="eye" />{modeSummary(app, mode, chosen)}</span>
              <ControlButton size="row" variant="secondary" data-testid={`${p}-change`} onPress={() => setStage('read')}>Muuta</ControlButton>
            </div>
            <p className="vm-cardline"><Icon name="message" />Viestit käsitellään keskustelussa Viestien läpikäynti; railin Viestit-rivi avaa sen paneeli auki.</p>
          </Surface>
        ) : (
          <div className="ig-tiles">
            <div className="ig-tile">
              <Mark app={app} />
              <div><span className="ig-rn">{APP[app].name}</span><span className="ig-meta">{t.tile}</span></div>
              <ControlButton size="row" variant="secondary" data-testid={`${p}-connect`} onPress={() => setStage('intro')}>Yhdistä</ControlButton>
            </div>
          </div>
        )}
      </div>
      {dialog ? (
        <div className="vm-scrim">
          <div className="ah-dialog vm-dlg" role="dialog" aria-label={`Yhdistä ${APP[app].name}`} data-testid={`${p}-dialog`}>
            <div className="ig-dh">
              <Mark app={app} small />
              <h2>{stage === 'read' ? `${APP[app].name}: mitä agentti lukee` : `Yhdistä ${APP[app].name}`}</h2>
              <ControlButton size="row" variant="quiet" presentation="icon" aria-label="Sulje" onPress={close}><Icon name="cross" /></ControlButton>
            </div>
            <div className="ig-flow">
              {stage === 'intro' ? (
                <>
                  <p className="ig-p">{t.scope}</p>
                  <p className="vm-risk"><Icon name="warning" /><span>{t.risk}</span></p>
                  <div className="ig-row">
                    <ControlButton size="page" variant="secondary" onPress={close}>Peruuta</ControlButton>
                    <ControlButton size="page" variant="primary" data-testid={`${p}-show-qr`} onPress={() => setStage('qr')}><Icon name="qr" />Näytä QR-koodi</ControlButton>
                  </div>
                </>
              ) : stage === 'qr' || stage === 'expired' ? (
                <>
                  {phone ? (
                    <>
                      <p className="ig-p">{t.phoneLink}</p>
                      {t.pairCode ? (
                        code ? <p className="vm-pair" data-testid={`${p}-code`}><span className="ig-meta">Koodi puhelimesi WhatsAppiin</span><b>{t.pairCode}</b></p>
                          : <div className="ig-row start"><ControlButton size="page" variant="primary" data-testid={`${p}-pair`} onPress={() => setCode(true)}><Icon name="phone" />{t.phoneLinkAction}</ControlButton></div>
                      ) : <p className="vm-risk quiet"><Icon name="laptop" /><span>Linkitys jatkuu, kun avaat Asetukset › Tiedot agenteille toisella laitteella.</span></p>}
                    </>
                  ) : (
                    <div className="vm-qrrow">
                      <Qr seed={seed} expired={stage === 'expired'} />
                      <div className="vm-qrtext">
                        <p className="ig-p">{t.qrSteps}</p>
                        <p className="ig-meta">{stage === 'expired' ? 'Koodi on voimassa minuutin. Tee uusi, kun puhelin on käsillä.' : `Puhelimessa laite näkyy nimellä "${t.deviceName}". Koodi vaihtuu minuutin välein.`}</p>
                        {stage === 'expired' ? <ControlButton size="row" variant="primary" data-testid={`${p}-new-qr`} onPress={() => { setSeed((s) => s + 1); setStage('qr'); }}><Icon name="refresh" />Uusi koodi</ControlButton> : null}
                      </div>
                    </div>
                  )}
                  <div className="vm-simrow">
                    <Sim data-testid={`${p}-sim-scan`} onClick={() => setStage('read')}>Simuloi: puhelin linkitti</Sim>
                    {!phone && stage === 'qr' ? <Sim data-testid={`${p}-sim-expire`} onClick={() => setStage('expired')}>Simuloi: koodi vanheni</Sim> : null}
                  </div>
                </>
              ) : (
                <>
                  <p className="ig-result ok" role="status"><Icon name="check" /><span>Linkitetty {APP[app].phone}. Agentti ei lue vielä mitään.</span></p>
                  <ReadChoice app={app} px={p} mode={mode} setMode={setMode} chosen={chosen} setChosen={setChosen} />
                  <div className="ig-row">
                    <ControlButton size="page" variant="secondary" onPress={() => setStage('connected')}>Myöhemmin</ControlButton>
                    <ControlButton size="page" variant="primary" data-testid={`${p}-done`} onPress={() => { setStage('connected'); pageToast(`${APP[app].name}: ${modeSummary(app, mode, chosen)}. Viestien läpikäynti ilmestyy railiin.`); }}>Aloita</ControlButton>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StatusCard({app}: {app: AppId}) {
  const t = CONNECT[app];
  const id = `s5-${SHORT[app]}`;
  const [state, setState] = useState<string>('ok');
  const [confirm, setConfirm] = useState(false);
  const [gone, setGone] = useState(false);
  const err = t.errors.find((e) => e.id === state);
  const bad = err && (err.id === 'expired' || err.id === 'conflict' || err.id === 'old');
  const warn = err?.id === 'phone' && app === 'whatsapp';
  const pill = state === 'ok' || state === 'relinked' ? 'Yhdistetty' : err!.pill;
  return (
    <div className="vm-status" data-testid={id}>
      <div className="vm-seg wrap" role="group" aria-label="Tilanne">
        {[['ok', 'Yhdistetty'], ...t.errors.map((e) => [e.id, e.label])].map(([k, l]) => (
          <button type="button" key={k} aria-pressed={state === k} data-testid={`${id}-state-${k}`} onClick={() => { setState(k); setGone(false); setConfirm(false); }}>{l}</button>
        ))}
      </div>
      {gone ? (
        <Surface pad="card" className="vm-gone" data-testid={`${id}-gone`}>
          <p className="ig-result ok" role="status"><Icon name="check" /><span>{APP[app].name} irrotettu. Agentti ei enää lue eikä lähetä viestejä.</span></p>
          {app === 'signal' ? <p className="ig-p">Muista poistaa "Habitat" puhelimen kohdasta {t.linkPath}.</p> : null}
          <ControlButton size="row" variant="secondary" onPress={() => { setGone(false); setState('ok'); }}>Yhdistä uudelleen</ControlButton>
        </Surface>
      ) : (
        <Surface as="article" pad="none" className="ig-card">
          <div className="ig-acc">
            <Mark app={app} />
            <div><span className="ig-rn">{APP[app].name}</span><span className="ig-meta">{APP[app].phone} · {app === 'whatsapp' ? 'valitut: Mikko, Liisa, As Oy Koivukuja, Kotitalkkari' : 'valitut: Sami, Noora, Kuoron hallitus'}</span></div>
            <span className={`vm-pill ${bad ? 'bad' : warn ? 'warn' : 'ok'}`} data-testid={`${id}-pill`}><Icon name={bad ? 'warning' : warn ? 'clock' : 'check'} />{pill}</span>
            {err?.action && err.id !== 'unknown' ? <ControlButton size="row" variant="primary" data-testid={`${id}-relink`} onPress={() => { setState('relinked'); pageToast('QR-koodi avautuu samaan dialogiin kuin yhdistäessä; valinnat säilyvät.'); }}>{err.action}</ControlButton> : null}
            <ControlButton size="row" variant="quiet" data-testid={`${id}-disconnect`} onPress={() => setConfirm(true)}>Irrota</ControlButton>
          </div>
          {state === 'ok' || state === 'relinked' ? (
            <p className="vm-cardline"><Icon name="check" />{state === 'relinked' ? 'Linkitetty uudelleen klo 8.15. Katkon aikana tulleet viestit eivät tule agentille jälkikäteen.' : 'Viimeisin viesti klo 7.58. Agentti käy viestit läpi, kun pyydät.'}</p>
          ) : (
            <div className="vm-cardnotice">
              <Callout tone={bad ? 'danger' : 'warning'} title={err!.title} data-testid={`${id}-notice`}
                action={err!.id === 'unknown' ? <ControlButton size="row" variant="secondary" onPress={() => pageToast('Lähetetään uudelleen vasta, kun hyväksyt tämän.')}>{err!.action}</ControlButton> : undefined}>
                {err!.body}
              </Callout>
            </div>
          )}
          {confirm ? (
            <div className="vm-confirm" role="group" aria-label={`Irrotetaanko ${APP[app].name}?`}>
              <p><strong>Irrotetaanko {APP[app].name}?</strong></p>
              <p className="ig-p">{t.disconnect}</p>
              <div className="ig-row">
                <ControlButton size="row" variant="secondary" onPress={() => setConfirm(false)}>Peruuta</ControlButton>
                <ControlButton size="row" variant="danger" data-testid={`${id}-disconnect-confirm`} onPress={() => { setConfirm(false); setGone(true); }}>Irrota</ControlButton>
              </div>
            </div>
          ) : null}
        </Surface>
      )}
      <p className="vm-railnote"><b>Viestit-paneelissa:</b> {state === 'ok' || state === 'relinked' || gone ? 'ei mitään ylimääräistä.' : bad ? `listan otsikon alla rivi "${APP[app].name} ei yhteydessä · agentti ei näe uusia viestejä", ja railin Viestit-rivillä varoitusmerkki.` : 'ei merkkiä; tila näkyy tässä kortissa.'}</p>
    </div>
  );
}

// ---------- The page ----------

function Section({n, h, lead, children}: {n: number; h: string; lead: string; children: ReactNode}) {
  return (
    <section className="vm-section" aria-labelledby={`sec-${n}`}>
      <h2 id={`sec-${n}`}><span>{n}</span>{h}</h2>
      <p className="vm-lead">{lead}</p>
      {children}
    </section>
  );
}

const Pair = ({render}: {render: (app: AppId) => ReactNode}) => (
  <div className="vm-pair-cols">{APPS.map((a) => <div key={a} className="vm-col"><p className="vm-colh"><Mark app={a} small />{APP[a].name}</p>{render(a)}</div>)}</div>
);

function Page({direction}: {direction: Dir}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [note, setNote] = useState('');
  pageToast = setNote;
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 4000); return () => clearTimeout(t); }, [note]);
  return (
    <div className="vm-review" data-direction={direction + 1}>
      <header className="vm-bar">
        <strong>{title}</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="vm-state">Simuloitu: ei verkkoa, ei oikeita tilejä. Ihmiset, numerot ja viestit keksittyjä. {DAY}, {HOST}.</span>
        <p className="vm-axis">Akseli: mitä ”käsitelty” tarkoittaa sovelluksessa, eli milloin lähettäjä näkee lukukuittauksen ja mitä puhelimesi näyttää, kun viestit käydään läpi Habitatissa. Kaikki muu on sama kuin postissa.</p>
        <ol className="vm-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="vm-recommend">{RECOMMEND}</p>
      </header>

      <Section n={1} h="Viestit keskustelussa, kuten posti" lead={`Tavallinen keskustelu Viestien läpikäynti ja oikealla paneeli kahdella näkymällä: lista ja yhden chatin luonnosnäkymä. Agentti ohjaa paneelia postin suositellulla tavalla (Kohdistus, Koosteen ryhmät, puhelimella arkki). Valitsimen suunta: ${NAMES[direction]}.`}>
        <Live key={direction} direction={direction} />
      </Section>

      <Section n={2} h="Kolme suuntaa samassa kohdassa" lead="Sama aamu kolmella tavalla: mitä Habitatin lista näyttää, mitä puhelimen WhatsApp näyttää ja mitä Mikko näkee. Valitse tarinan kohta.">
        <Compare direction={direction} />
      </Section>

      <Section n={3} h="Mikä chatissa on toisin kuin postissa" lead="Nämä ovat samat kaikissa suunnissa, ja ne näkyvät osan 1 kehyksessä.">
        <div className="mr-fixed">
          {FIXED.map((f) => <Surface key={f.h} pad="card" className="mr-fixed-card"><p className="mr-fixed-h"><Icon name={f.icon} />{f.h}</p><p>{f.p}</p></Surface>)}
        </div>
      </Section>

      <Section n={4} h="Yhdistäminen ja mitä agentti lukee" lead="Kierroksen 1 yhdistäminen sellaisenaan: linkitetty laite, QR, puhelimella WhatsAppin puhelinnumerolinkitys. Muutos: oletus on oma numero ja valitut keskustelut, koska läpikäynti tarvitsee keskustelusi, ja ryhmät voi valita tiivistettäviksi.">
        <Pair render={(a) => <ConnectFlow app={a} />} />
      </Section>

      <Section n={5} h="Tila, virheet ja irrottaminen" lead="Kierroksen 1 kortti. Katkos, jota ei voi korjata Habitatista, pysäyttää lukemisen ja lähettämisen; epävarmaa lähetystä ei toisteta itsestään.">
        <Pair render={(a) => <StatusCard app={a} />} />
      </Section>
      {note ? <p className="vm-toast" role="status">{note}</p> : null}
    </div>
  );
}

// ---------- Host stand-in: only what the production shell asks for ----------

const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/server') return json({schema_version: 1, name: 'Habitat', administrator: false, version: '0.0.0-proto'});
  if (path === '/api/v1/pi/models') return json({schema_version: 1, catalog_status: 'native_cached', models: []});
  return new Response('', {status: 404});
};

const reactRoot = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <Page key={direction} direction={direction as Dir} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker';
picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item';
  button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
