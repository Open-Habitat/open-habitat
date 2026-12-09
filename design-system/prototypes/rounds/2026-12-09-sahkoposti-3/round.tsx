import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/ViewPanel.css';
import '../../../../web/src/components/EditorSplit.css';
import {AccountShelf} from '../../../../web/src/components/Account';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton, LinkRow} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {ViewHeader, ViewSplit} from '../../../../web/src/components/ViewPanel';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {byId, type Dir, DraftView, type Item, ListHead, listOf, MailProvider, nightLeft, Row, RowList, type S, Sees, SeenLine, SETS, Toast, useFollow, useMail} from './mail';
import {ASK_NIGHT, ASK_SEARCH, DAY, type Msg, NIGHT, OWNER} from './text';
import './round.css';

export const title = 'Sähköposti Habitatissa · kierros 3';
export const check = {
  ready: '[data-testid="agent-sees"]',
  clicks: [
    ['[data-testid="say-night"]', '[data-testid="mark-leena"]', '[data-testid="mark-marjut"]', '[data-testid="chip-torstaita"]',
      '[data-testid="draft-editor"]', '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]', '[data-testid="open-hanna"]',
      '[data-testid="say-search"]', '[data-testid="open-liisa-10b"]', '[data-testid="back-night"]'],
    ['[data-testid="say-night"]', '[data-testid="pending-undo"]', '[data-testid="open-hanna"]', '[data-testid="reply-hanna"]',
      '[data-testid="ask-draft"]', '[data-testid="chip-lyhyemmin"]', '[data-testid="offer-open"]', '[data-testid="chip-torstaita"]',
      '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]', '[data-testid="say-search"]', '[data-testid="back-night"]'],
    ['[data-testid="say-night"]', '[data-testid="chip-torstaita"]', '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]',
      '[data-testid="batch-archived"] summary', '[data-testid="restore-pilvi"]', '[data-testid="drop-drafts"]',
      '[data-testid="say-search"]', '[data-testid="back-night"]'],
  ],
};

// integrated-mail-workflow, round 3 (9.12.2026). Round 2 fixed the frame:
// the panel of an ordinary conversation has two views, an adaptive message
// list and a draft view for one message, and the agent drives the panel as
// well as the person. The axis now: how the agent's live work shows in the
// panel, and how much the person can take hold of it mid-way.
//   1 · Suora      acts happen in the list as they are: rows leave, marks
//                  appear, the panel switches view with the agent. Phone:
//                  the panel takes the thread's place, the field stays.
//   2 · Kohdistus  the row the agent is on is marked, an archive waits on
//                  the row with Peru, and the agent switches the view only
//                  when the person is not elsewhere (else it offers).
//                  Phone: the panel is a sheet whose collapsed line carries
//                  the current act and its Peru.
//   3 · Kooste     the agent works a batch; the list updates at once into
//                  groups that open and undo. Phone: the conversation stays,
//                  a summary card sits above the field.
// Same content, state and acts in all three (mail.tsx, text.ts).
setPersonalLanguage('fi');

const NAMES = ['1 · Suora', '2 · Kohdistus', '3 · Kooste'];
const LINES = [
  '1 · Suora: agentin teot tapahtuvat listassa sellaisinaan (rivit poistuvat, merkinnät ilmestyvät, paneeli vaihtaa näkymää agentin mukana). Puhelimella paneeli vie keskustelun paikan, kenttä ja agentin viimeisin vastaus jäävät alle.',
  '2 · Kohdistus: agentin rivi on korostettu, arkistointi odottaa rivillä hetken Peru-painikkeen kanssa, ja agentti vaihtaa näkymää vain, kun et ole itse muualla. Puhelimella paneeli on arkki, jonka pienennetty rivi näyttää agentin teon ja Perun.',
  '3 · Kooste: agentti tekee erän, ja lista päivittyy kerralla ryhmiksi (arkistoi · luonnosteli · jätti sinulle), jotka voi avata ja perua. Puhelimella keskustelu pysyy, ja kooste on kortti kentän yllä.',
];
const RECOMMEND = 'Suositus: 2 · Kohdistus. Se on ainoa, jossa agentin tekoon voi tarttua ennen kuin se tapahtuu, ja se ei vie paneelia kesken Jarin oman työn. Koosteen ryhmät kannattaa ottaa erän lopputulokseksi listan yläreunaan.';

const params = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1));
const noop = () => {};
const NOW = Date.parse('2026-12-09T07:40:00+02:00');
const WS = 'koti';
const PHONE = '(max-width: 800px)';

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

const plain = (t: string) => t.replace(/\*\*/g, '').replace(/\n+- /g, ' · ').replace(/\n+/g, ' ');
const lastAgent = (s: S) => [...s.items].reverse().find((i) => i.k === 'agent');

// ---------- The frame ----------

function Rail() {
  const {s} = useMail();
  const n = nightLeft(s);
  const row: AgentNavModel = {
    agentId: 'pi:posti', title: 'Postin läpikäynti', href: `/workspaces/${WS}?conversation=posti`, activity: s.phase === 'running' ? 'working' : 'closed', activityLabel: '', turnMark: 'read',
    detail: s.phase === 'running' ? 'Käy läpi yön postia' : 'Aamun posti', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: NOW - 60_000, selected: true,
  };
  return (
    <WorkspaceRail collapsed={false} serverLabel="Habitat" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="2" listState="ready"
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: '/', onOpen: noop}, filter: false}}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      pages={
        <div className="ah-rail-home-row">
          <LinkRow href={`/workspaces/${WS}?conversation=posti&view=mail`} kind="home" className="ah-rail-home" current={false} data-testid="rail-mail" onNavigate={noop}>
            <Icon name="mail" /><span className="ah-rail-home-label">Posti</span>{n ? <span className="ml-rail-count">{n}</span> : null}
          </LinkRow>
        </div>
      }
      now={<NowSections yours={[row]} running={[]} />}
      sessionActions={<AccountShelf profile={{name: OWNER, email: '', avatar_url: ''}} onSettings={noop} onLogout={noop} />}>
      <WorkspaceNavRow name={WS} href={`/workspaces/${WS}`} />
      <WorkspaceNavRow name="tyo" href="/workspaces/tyo" />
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
            {i.k === 'seen' ? <SeenLine text={i.text} /> : i.k === 'me' ? (
              <UserMessage sourceText={i.text} onCopy={noop} time="7.41"><Markdown text={i.text} /></UserMessage>
            ) : (
              <AssistantMessage streamState="complete" time="7.41" onCopy={noop}><Markdown text={i.text} /></AssistantMessage>
            )}
          </div>
        ),
      }))} />
  );
}

/** The conversation's field: the one place the agent is steered from. */
function Steer({extra}: {extra?: ReactNode}) {
  const {s, act} = useMail();
  const [draft, setDraft] = useState('');
  const send = (t?: string) => { const text = (t ?? draft).trim(); if (!text) return; act.say(text); setDraft(''); };
  const target = s.open && s.view.k === 'draft' ? byId[s.view.id] : undefined;
  const d = target ? s.drafts[target.id] : undefined;
  const chips: {id: string; text: string}[] = [];
  if (s.phase === 'idle') chips.push({id: 'say-night', text: ASK_NIGHT});
  if (target && d) for (const c of target.chips ?? []) chips.push({id: `chip-${c.split(' ').pop()!.toLowerCase()}`, text: c});
  if (s.phase === 'done' && !target && s.set === 'night') chips.push({id: 'say-search', text: ASK_SEARCH});
  return (
    <Composer value={draft} onChange={setDraft} activity={s.phase === 'running' ? 'working' : 'idle'} selectedWorkingMode="steer" onModeChange={noop}
      onSendNow={send} onSteer={send} onFollowUp={send} idlePlaceholder={target && d ? `Pyydä muutosta luonnokseen ${target.to}` : 'Kirjoita agentille'}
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

const Header = () => (
  <AgentHeader title="Postin läpikäynti" workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
);

function Split({open, panel, children}: {open: boolean; panel: ReactNode; children: ReactNode}) {
  const total = window.innerWidth;
  return (
    <ViewSplit open={open} expanded={false} width={Math.round(total * 0.44)} min={420} max={total} panel={panel} onResize={noop} onReset={noop} onShowConversation={noop}>
      {children}
    </ViewSplit>
  );
}

function Pane({children}: {children: ReactNode}) {
  const {s, act} = useMail();
  const t = s.view.k === 'draft' ? `Posti · luonnos ${byId[s.view.id].to}` : `Posti · ${SETS[s.set].short}`;
  return (
    <section className="ah-view-pane ml-pane" aria-label={`Paneeli: ${t}`}>
      <ViewHeader title={t} expanded={false} onToggleExpanded={noop} onClose={() => act.showPanel(false)} />
      <div className="ml-pane-body">{children}</div>
    </section>
  );
}

const ShowMail = () => {
  const {s, act} = useMail();
  if (s.open) return null;
  return <ControlButton size="inline" presentation="pill" data-testid="show-mail" onPress={() => act.showPanel(true)}><Icon name="mail" />Näytä posti</ControlButton>;
};

/** The agent is at work: a quiet progress line, the same fact in every direction. */
function RunLine({text}: {text?: string}) {
  const {s} = useMail();
  if (!s.run) return null;
  return (
    <p className="ml-run" role="status" data-testid="run-line">
      <span className="ml-run-dot" aria-hidden="true" />
      <span>{text ?? <>Agentti käy läpi listaa · {s.run.done}/{s.run.total}{s.run.on ? <> · {s.run.on}</> : null}</>}</span>
    </p>
  );
}

/** The conversation, with a direction's own content where the thread would be on a phone. */
function Conversation({stage, extra}: {stage?: ReactNode; extra?: ReactNode}) {
  const {s} = useMail();
  const stream = useFollow(`${s.items.length}${stage ? 1 : 0}`);
  return (
    <ConversationFrame>
      <Header />
      {stage ?? <ConversationStream streamRef={stream}><Thread items={s.items} /></ConversationStream>}
      <Steer extra={extra} />
    </ConversationFrame>
  );
}

/** Desktop frame shared by the directions: conversation left, the panel right. */
function Desktop({panel}: {panel: ReactNode}) {
  const {s} = useMail();
  return <Split open={s.open} panel={<Pane>{panel}</Pane>}><Conversation extra={<ShowMail />} /></Split>;
}

// ---------- 1 · Suora ----------

function DirectPanel() {
  const {s} = useMail();
  if (s.view.k === 'draft') return <DraftView id={s.view.id} />;
  return (
    <div className="ml-listview">
      <ListHead extra={<RunLine />} />
      <RowList />
    </div>
  );
}

/** Phone: the panel takes the thread's place; the field and the agent's latest reply stay under it. */
function DirectPhone() {
  const {s} = useMail();
  const [thread, setThread] = useState(false);
  useEffect(() => { setThread(false); }, [s.view.k, s.set]);
  const last = lastAgent(s);
  if (!s.open) return <Conversation extra={<ShowMail />} />;
  const toggle = (
    <div className="ml-peek-row">
      {!thread && last ? <p className="ml-peek" key={last.id}><Icon name="agent" /><span><b>Agentti:</b> {plain(last.text)}</span></p> : <span />}
      <ControlButton size="inline" presentation="pill" data-testid="phone-toggle" onPress={() => setThread(!thread)}>
        <Icon name={thread ? 'mail' : 'message'} />{thread ? 'Posti' : 'Keskustelu'}
      </ControlButton>
    </div>
  );
  return <Conversation extra={toggle} stage={thread ? undefined : <div className="ml-phone-stage"><DirectPanel /></div>} />;
}

// ---------- 2 · Kohdistus ----------

const ACT_TEXT = {archive: 'Arkistoidaan', draft: 'Luonnostellaan vastausta', leave: 'Jätetään sinulle'} as const;

/** The agent's act shown on its row before it happens; an archive can be stopped. */
function FocusLine({m}: {m: Msg}) {
  const {s, act} = useMail();
  const f = s.focus;
  if (!f || f.id !== m.id) return null;
  return (
    <div className="ml-focus" data-testid="focus-line">
      <span className="ml-focus-tag"><Icon name="agent" />Agentti käsittelee</span>
      <span className="ml-focus-act">{f.pending || f.act !== 'archive' ? `${ACT_TEXT[f.act]}…` : 'Jätetään listalle'}{f.act === 'archive' && m.why ? ` (${m.why})` : ''}</span>
      {f.pending ? <ControlButton size="inline" variant="quiet" data-testid="pending-undo" onPress={() => act.cancelPending(m.id)}>Peru</ControlButton> : null}
      {f.pending ? <span className="ml-focus-bar" aria-hidden="true" /> : null}
    </div>
  );
}

function Offer() {
  const {s, act} = useMail();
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

/** While the person is in the draft view, the agent's work on the list stays readable in one line. */
function FocusStrip() {
  const {s, act} = useMail();
  if (!s.run) return null;
  const f = s.focus;
  const on = f ? byId[f.id] : undefined;
  return (
    <span className="ml-strip" role="status" data-testid="focus-strip">
      <span className="ml-run-dot" aria-hidden="true" />Agentti listassa: {on ? `${ACT_TEXT[f!.act].toLowerCase()} ${on.from}` : 'jatkaa'} · {s.run.done}/{s.run.total}
      {f?.pending ? <ControlButton size="inline" variant="quiet" data-testid="pending-undo" onPress={() => act.cancelPending(f.id)}>Peru</ControlButton> : null}
    </span>
  );
}

function FocusPanel() {
  const {s} = useMail();
  return (
    <>
      <Offer />
      {s.view.k === 'draft' ? <DraftView id={s.view.id} top={<FocusStrip />} /> : (
        <div className="ml-listview">
          <ListHead extra={<RunLine />} />
          <RowList live={(m) => <FocusLine m={m} />} />
        </div>
      )}
    </>
  );
}

type Sheet = 'peek' | 'open' | 'full';

/** Phone: a sheet between the thread and the field; its collapsed line keeps the agent's act and Peru. */
function FocusPhone() {
  const {s, act} = useMail();
  const [sheet, setSheet] = useState<Sheet>('open');
  useEffect(() => { setSheet(s.view.k === 'draft' ? 'full' : 'open'); }, [s.view.k]);
  if (!s.open) return <Conversation extra={<ShowMail />} />;
  const f = s.focus;
  const sum = f ? `${ACT_TEXT[f.act]}: ${byId[f.id].from}` : s.view.k === 'draft' ? `Luonnos ${byId[s.view.id].to}` : `${SETS[s.set].short} · ${listOf(s).filter((m) => !s.leaving[m.id]).length}`;
  const sheetEl = (
    <section className={`ml-sheet ml-sheet-${sheet}`} aria-label="Postipaneeli">
      <div className="ml-sheet-head">
        <button type="button" className="ml-sheet-handle" data-testid="sheet-toggle" aria-expanded={sheet !== 'peek'} onClick={() => setSheet(sheet === 'peek' ? 'open' : 'peek')}>
          <span className="ml-grip" aria-hidden="true" />
          <span className="ml-sheet-sum">{f ? <span className="ml-run-dot" aria-hidden="true" /> : <Icon name="mail" />}{sum}</span>
          <span className="ml-sheet-hint">{sheet === 'peek' ? 'Näytä' : 'Pienennä'}</span>
        </button>
        {sheet === 'peek' && f?.pending ? <ControlButton size="inline" variant="quiet" data-testid="pending-undo" onPress={() => act.cancelPending(f.id)}>Peru</ControlButton> : null}
        {sheet !== 'peek' ? (
          <ControlButton size="row" variant="quiet" data-testid="sheet-full" aria-label={sheet === 'full' ? 'Näytä keskustelu' : 'Paneeli koko ruutuun'} onPress={() => setSheet(sheet === 'full' ? 'open' : 'full')}>
            <Icon name={sheet === 'full' ? 'bottom' : 'top'} />
          </ControlButton>
        ) : null}
      </div>
      {sheet !== 'peek' ? <div className="ml-sheet-body"><FocusPanel /></div> : null}
    </section>
  );
  return <FocusPhoneFrame sheet={sheet} el={sheetEl} />;
}

function FocusPhoneFrame({sheet, el}: {sheet: Sheet; el: ReactNode}) {
  const {s} = useMail();
  const stream = useFollow(`${s.items.length}${sheet}`);
  return (
    <ConversationFrame>
      <Header />
      {sheet === 'full' ? null : <ConversationStream streamRef={stream}><Thread items={s.items} /></ConversationStream>}
      {el}
      <Steer />
    </ConversationFrame>
  );
}

// ---------- 3 · Kooste ----------

function BatchGroups() {
  const {s, act} = useMail();
  const b = s.batch!;
  const inbox = (ids: string[]) => ids.filter((id) => s.place[id] === 'inbox').map((id) => byId[id]);
  const drafted = inbox(b.drafted);
  const left = inbox(b.left);
  const grouped = new Set([...b.drafted, ...b.left]);
  const other = listOf(s).filter((m) => !grouped.has(m.id));
  return (
    <div className="ml-batch" data-testid="batch">
      <p className="ml-batch-sum" data-testid="batch-sum">
        <Icon name="agent" />
        <span>Agentti arkistoi {b.archived.length} · luonnosteli {b.drafted.length} · jätti {b.left.length} sinulle{b.sent.length ? <> · lähetit {b.sent.length}</> : null}{b.restored ? <> · palautit {b.restored}</> : null}</span>
      </p>
      <details className="ml-group" data-testid="batch-archived">
        <summary><Icon name="archive" /><span>Arkistoi</span><span className="ml-count">{b.archived.length}</span><span className="ml-sorted">avaa ja peru</span></summary>
        {b.archived.length ? (
          <>
            <ul className="ml-mini">
              {b.archived.map((id) => (
                <li key={id}>
                  <span><b>{byId[id].from}</b> · {byId[id].subject} <span className="ml-meta">({byId[id].why})</span></span>
                  <ControlButton size="inline" variant="quiet" data-testid={`restore-${id}`} onPress={() => act.restoreArchived([id])}><Icon name="restore" />Palauta</ControlButton>
                </li>
              ))}
            </ul>
            <div className="ml-group-acts"><ControlButton size="row" data-testid="restore-all" onPress={() => act.restoreArchived(b.archived)}><Icon name="restore" />Palauta kaikki {b.archived.length}</ControlButton></div>
          </>
        ) : <p className="ml-empty">Ei arkistoituja.</p>}
      </details>
      <details className="ml-group" open data-testid="batch-drafted">
        <summary><Icon name="pencil" /><span>Luonnosteli</span><span className="ml-count">{drafted.length}</span></summary>
        {drafted.length ? (
          <>
            <RowList ids={drafted} />
            <div className="ml-group-acts"><ControlButton size="row" variant="quiet" data-testid="drop-drafts" onPress={() => act.dropDrafts(drafted.map((m) => m.id))}><Icon name="cross" />Hylkää luonnokset</ControlButton></div>
          </>
        ) : <p className="ml-empty">Ei odottavia luonnoksia.</p>}
      </details>
      <details className="ml-group" open data-testid="batch-left">
        <summary><Icon name="user" /><span>Jätti sinulle</span><span className="ml-count">{left.length}</span></summary>
        {left.length ? <RowList ids={left} /> : <p className="ml-empty">Ei viestejä.</p>}
      </details>
      {other.length ? <details className="ml-group" open data-testid="batch-other"><summary><span>Palautetut</span><span className="ml-count">{other.length}</span></summary><RowList ids={other} /></details> : null}
    </div>
  );
}

function BatchPanel() {
  const {s} = useMail();
  if (s.view.k === 'draft') {
    const b = s.batch;
    return <DraftView id={s.view.id} top={b && !s.run ? <span className="ml-strip">Erä: arkistoi {b.archived.length} · luonnosteli {b.drafted.length} · jätti {b.left.length}</span> : undefined} />;
  }
  return (
    <div className="ml-listview">
      <ListHead extra={<RunLine text={s.run ? `Agentti käy läpi ${s.run.total} viestiä · ${s.run.done}/${s.run.total}. Lista päivittyy, kun erä on valmis.` : undefined} />} />
      {s.set === 'night' && s.batch && !s.run ? <BatchGroups /> : <div className={s.run ? 'ml-stale' : undefined}><RowList /></div>}
    </div>
  );
}

/** Phone: the conversation stays; the batch is a card above the field until the person opens the panel. */
function BatchPhone() {
  const {s} = useMail();
  const [shown, setShown] = useState(false);
  useEffect(() => { if (s.view.k === 'draft' || s.set === 'search') setShown(true); }, [s.view.k, s.set]);
  const inPanel = s.open && (shown || s.view.k === 'draft');
  const b = s.batch;
  const card = !inPanel && (s.run || b) ? (
    <section className="ml-card-sum" data-testid="batch-card">
      <Icon name="mail" />
      <span>{s.run ? `Agentti käy läpi ${s.run.total} viestiä · ${s.run.done}/${s.run.total}` : `Agentti arkistoi ${b!.archived.length} · luonnosteli ${b!.drafted.length} · jätti ${b!.left.length} sinulle`}</span>
      {!s.run ? <ControlButton size="inline" presentation="pill" data-testid="card-open" onPress={() => setShown(true)}>Näytä lista</ControlButton> : null}
    </section>
  ) : null;
  if (!inPanel) return <Conversation extra={card} />;
  const toggle = <div className="ml-peek-row"><span /><ControlButton size="inline" presentation="pill" data-testid="phone-toggle" onPress={() => setShown(false)}><Icon name="message" />Keskustelu</ControlButton></div>;
  return <Conversation extra={toggle} stage={<div className="ml-phone-stage"><BatchPanel /></div>} />;
}

// ---------- Review page ----------

function Stage({direction}: {direction: Dir}) {
  const narrow = useNarrow();
  let main: ReactNode;
  if (narrow) main = direction === 0 ? <DirectPhone /> : direction === 1 ? <FocusPhone /> : <BatchPhone />;
  else {
    const panel = direction === 0 ? <DirectPanel /> : direction === 1 ? <FocusPanel /> : <BatchPanel />;
    main = <Desktop panel={panel} />;
  }
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle="Postin läpikäynti" rail={<Rail />} main={<div className="ml-main" id="main">{main}</div>} />
      <Toast />
    </StatusBellProvider>
  );
}

function App({direction}: {direction: Dir}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [gen, setGen] = useState(0);
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  return (
    <div className="ml-review" data-direction={direction + 1}>
      <header className="ml-bar" ref={bar}>
        <div className="ml-bar-row">
          <strong>{title}</strong>
          <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
            <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
          <button type="button" className="ml-bar-btn" data-testid="restart" onClick={() => setGen((g) => g + 1)}>Alusta tarina</button>
          <span className="ml-bar-muted">Simuloitu: mitään ei lähetetä. Ihmiset, osoitteet ja viestit keksittyjä. {DAY}. Aloita ehdotuksella ”{ASK_NIGHT}”.</span>
        </div>
        <ol className="ml-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="ml-recommend">{RECOMMEND}</p>
      </header>
      <div className="ml-stage" key={gen}>
        <MailProvider dir={direction}>
          <MemoryRouter initialEntries={[`/workspaces/${WS}?conversation=posti`]}>
            <Stage direction={direction} />
          </MemoryRouter>
        </MailProvider>
      </div>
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

void NIGHT; void Row;
const reactRoot = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction as Dir} />);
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
