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
import {ControlButton, LinkRow, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {ViewHeader, ViewSplit} from '../../../../web/src/components/ViewPanel';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {AccountSwitch, BoxTabs, byId, Chips, DraftCard, type Item, MailList, MailProvider, MessageActions, peopleCount, type S, Sees, SeenLine, Toast, useMail} from './mail';
import {ACCOUNTS, DAY, MESSAGES, type Msg, OWNER} from './text';
import './round.css';

export const title = 'Sähköposti Habitatissa · kierros 2';
export const check = {
  ready: '[data-testid="mail-ready"]',
  clicks: [
    ['[data-testid="open-tuomas"]', '[data-testid="to-conversation"]', '[data-testid="chip-torstaita"]', '[data-testid="show-mail"]',
      '[data-testid="draft-edit"]', '[data-testid="draft-edit"]', '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]',
      '[data-testid="later-leena"]', '[data-testid="segment-oma"]', '[data-testid="group-uutiskirjeet"] summary', '[data-testid="archive-all-uutiskirjeet"]',
      '[data-testid="open-hanna"]', '[data-testid="ask-draft"]', '[data-testid="msg-archive"]', '[data-testid="toast-undo"]', '[data-testid="segment-later"]'],
    ['[data-testid="chip-torstaita"]', '[data-testid="draft-edit"]', '[data-testid="draft-edit"]',
      '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]', '[data-testid="msg-later"]', '[data-testid="ask-draft"]', '[data-testid="msg-archive"]',
      '[data-testid="msg-archive"]', '[data-testid="queue-later"]', '[data-testid="draft-send"]', '[data-testid="send-cancel"]', '[data-testid="segment-list"]',
      '[data-testid="segment-later"]', '[data-testid="open-leena"]'],
    ['[data-testid="chip-torstaita"]', '[data-testid="chip-lyhyemmin"]', '[data-testid="draft-editor"]', '[data-testid="draft-send"]',
      '[data-testid="send-confirm-yes"]', '[data-testid="msg-later"]', '[data-testid="pick-hanna"]', '[data-testid="ask-draft"]',
      '[data-testid="msg-archive"]', '[data-testid="segment-list"]',
      '[data-testid="segment-oma"]', '[data-testid="open-marjut"]', '[data-testid="ask-draft"]'],
  ],
};

// integrated-mail-workflow, round 2 (8.12.2026). Round 1 fixed the frame:
// mail is the right-hand panel of an ordinary conversation, and the agent is
// steered in that conversation. The axis now: how mail is gone through
// inside the panel.
//   1 · Lista         the inbox by account, the agent's sorting as groups;
//                     the chosen message and its draft open under its row.
//                     Phone: a stack. The panel covers the conversation, a
//                     dock shows the agent's latest reply, and the
//                     conversation carries a pinned card of the message
//                     being steered, so both sides show the other's state.
//   2 · Jono          those to answer one card at a time, both accounts;
//                     the list behind a segment. Phone: the card is a sheet
//                     over the conversation, so steering and card are on
//                     screen together.
//   3 · Luonnospöytä  the panel is the draft: the message condensed, an
//                     always-editable text and a live preview that marks
//                     the agent's latest change. Steering comes from the
//                     conversation (no per-draft thread). Phone: the
//                     composer stays under the draft, and the change marks
//                     plus the agent's note show the reply in place.
// Same content, state and acts in all three (mail.tsx, text.ts).
setPersonalLanguage('fi');

const NAMES = ['1 · Lista', '2 · Jono', '3 · Luonnospöytä'];
const LINES = [
  '1 · Lista: paneelissa Saapuneet tileittäin ja agentin lajittelu ryhminä; valittu viesti ja luonnos aukeavat rivin alle. Puhelimella pino: paneeli ja keskustelu vuorotellen, kummassakin näkyy toisen tila.',
  '2 · Jono: vastattavat yksi kortti kerrallaan molemmilta tileiltä, lista segmentin takana. Puhelimella kortti on arkki keskustelun päällä, joten ohjaus ja kortti näkyvät yhtä aikaa.',
  '3 · Luonnospöytä: paneeli on luonnos. Viesti tiivistettynä, aina muokattava teksti ja elävä esikatselu, joka merkitsee agentin viimeisen muutoksen. Puhelimella kenttä pysyy luonnoksen alla.',
];
const RECOMMEND = 'Suositus: 2 · Jono. Se on Jarin nykyinen tapa (viesti kerrallaan) ja ainoa, jossa puhelimella näkyvät yhtä aikaa kortti, agentin vastaus ja kenttä. Luonnospöydän muutosmerkinnät kannattaa ottaa Jonon Muokkaa-tilaan; Lista jää kaikissa segmentin taakse vanhan viestin etsimiseen.';

const params = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1));
const noop = () => {};
const NOW = Date.parse('2026-12-08T09:20:00+02:00');
const WS = 'koti';
const PHONE = '(max-width: 800px)';

/** The production shell's phone breakpoint: below it the rail is a drawer and a view covers the conversation. */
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
/** The agent's latest reply about the chosen message, else its latest general reply. */
const lastAgent = (s: S) => {
  const all = [...s.items].reverse().filter((i) => i.k === 'agent');
  return (s.selected ? all.find((i) => i.msg === s.selected) : undefined) ?? all.find((i) => !i.intro);
};

// ---------- The frame: production rail with a Posti row ----------

function Rail() {
  const {s} = useMail();
  const n = peopleCount(s, 'tyo') + peopleCount(s, 'oma');
  const row: AgentNavModel = {
    agentId: 'pi:posti', title: 'Postin läpikäynti', href: `/workspaces/${WS}?conversation=posti`, activity: 'closed', activityLabel: '', turnMark: 'read',
    detail: 'Luonnokset Tuomakselle ja Leenalle', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: NOW - 4 * 60_000, selected: true,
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

// ---------- The conversation: one agent in every direction ----------

function Thread({items}: {items: Item[]}) {
  return (
    <ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === 'me' ? 'user' : i.k === 'agent' ? 'assistant' : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === 'seen' ? <SeenLine text={i.text} /> : i.k === 'me' ? (
              <UserMessage sourceText={i.text} onCopy={noop} time="9.21"><Markdown text={i.text} /></UserMessage>
            ) : (
              <AssistantMessage streamState="complete" time="9.21" onCopy={noop}><Markdown text={i.text} /></AssistantMessage>
            )}
          </div>
        ),
      }))} />
  );
}

function useFollow(dep: unknown) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight; }, [dep]);
  return ref;
}

function Steer({target, extra}: {target?: Msg; extra?: ReactNode}) {
  const {s, act} = useMail();
  const [draft, setDraft] = useState('');
  const send = (t?: string) => { const text = (t ?? draft).trim(); if (!text) return; act.instruct(target?.id, text); setDraft(''); };
  return (
    <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop}
      onSendNow={send} onSteer={send} onFollowUp={send} idlePlaceholder={target && s.drafts[target.id] ? `Ohjeista luonnosta: ${target.from}` : 'Kirjoita agentille'}
      beforeField={
        <div className="ml-before">
          {extra}
          <Sees compact />
          {target && s.drafts[target.id] && s.place[target.id] !== 'sent' ? <Chips m={target} onInstruct={(c) => act.instruct(target.id, c)} /> : null}
        </div>
      } />
  );
}

const Header = () => (
  <AgentHeader title="Postin läpikäynti" workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
);

/** The production split with the round's panel; the panel's width follows the direction's need. */
function Split({open, share, panel, children, onShow}: {open: boolean; share: number; panel: ReactNode; children: ReactNode; onShow?: () => void}) {
  const [expanded, setExpanded] = useState(false);
  const total = window.innerWidth;
  return (
    <ViewSplit open={open} expanded={expanded} width={Math.round(total * share)} min={420} max={total} panel={panel}
      onResize={noop} onReset={noop} onShowConversation={() => { setExpanded(false); onShow?.(); }}>
      {children}
    </ViewSplit>
  );
}

function Pane({title: t, facts, children, actions, onClose}: {title: string; facts?: string; children: ReactNode; actions?: ReactNode; onClose?: () => void}) {
  return (
    <section className="ah-view-pane ml-pane" aria-label={`Paneeli: ${t}`}>
      <ViewHeader title={t} facts={facts} expanded={false} onToggleExpanded={noop} onClose={onClose ?? noop} actions={actions} />
      {children}
    </section>
  );
}

const ShowMail = ({onPress}: {onPress: () => void}) => (
  <ControlButton size="inline" presentation="pill" data-testid="show-mail" onPress={onPress}><Icon name="mail" />Näytä posti</ControlButton>
);

// ---------- 1 · Lista ----------

function Expansion({m}: {m: Msg}) {
  return (
    <>
      <p className="ml-msg-from"><span className="ml-addr">{m.address}</span> · {ACCOUNTS[m.account].name}</p>
      <div className="ml-body">{m.body}</div>
      <MessageActions m={m} />
      <DraftCard m={m} />
    </>
  );
}

/** Phone: the agent's latest reply, readable without leaving the panel. */
function Dock({onSteer}: {onSteer: () => void}) {
  const {s} = useMail();
  const last = lastAgent(s);
  return (
    <div className="ml-dock" data-testid="dock">
      {last ? <p className="ml-dock-peek" key={last.id}><Icon name="agent" /><span><b>Agentti:</b> {plain(last.text)}</span></p> : null}
      <ControlButton size="row" variant="primary" data-testid="to-conversation" onPress={onSteer}><Icon name="message" />Ohjaa keskustelussa</ControlButton>
    </div>
  );
}

/** Phone: the conversation pins the message being steered and its draft, so an instruction's effect is seen where it is given. */
function Pinned({m, onBack}: {m?: Msg; onBack: () => void}) {
  const {s} = useMail();
  const d = m ? s.drafts[m.id] : undefined;
  const back = <ControlButton size="inline" presentation="pill" data-testid="show-mail" onPress={onBack}><Icon name="back" />{m ? 'Takaisin postiin' : 'Näytä posti'}</ControlButton>;
  if (!m || s.place[m.id] !== 'inbox' && s.place[m.id] !== 'later') return back;
  return (
    <section className="ml-pinned" aria-label="Ohjattava viesti" data-testid="pinned">
      <header><div className="ml-pinned-title"><Icon name="reply" /><b>{m.from}</b> · {m.subject}</div>{back}</header>
      {d ? <p className="ml-pinned-draft">{d.text}</p> : <p className="ml-meta">Ei vielä luonnosta.</p>}
    </section>
  );
}

function ListDirection() {
  const {s, act} = useMail();
  const narrow = useNarrow();
  const [open, setOpen] = useState(true);
  const m = s.selected ? byId[s.selected] : undefined;
  const stream = useFollow(s.items.length);
  const toConversation = () => {
    if (narrow) setOpen(false);
    document.querySelector<HTMLElement>('.ah-composer textarea, [data-testid="composer"] textarea')?.focus();
  };
  const pane = (
    <Pane title="Posti" facts={ACCOUNTS[s.account].address} onClose={() => setOpen(false)}
      actions={narrow ? undefined : <ControlButton size="row" variant="quiet" data-testid="to-conversation" aria-label="Ohjaa keskustelussa" title="Ohjaa agenttia keskustelussa" onPress={toConversation}><Icon name="message" /></ControlButton>}>
      <div className="ml-pane-bar"><AccountSwitch /><BoxTabs /></div>
      <div className="ml-pane-body ml-d1-body" data-testid="mail-ready"><MailList expand={(x) => <Expansion m={x} />} /></div>
      {narrow ? <Dock onSteer={toConversation} /> : null}
    </Pane>
  );
  return (
    <Split open={open} share={0.42} panel={pane}>
      <ConversationFrame>
        <Header />
        <ConversationStream streamRef={stream}><Thread items={s.items.filter((i) => !i.intro)} /></ConversationStream>
        <Steer target={m} extra={narrow ? <Pinned m={m} onBack={() => setOpen(true)} /> : (
          <ControlButton size="inline" presentation="pill" data-testid="show-mail" onPress={() => setOpen(true)}>
            <Icon name="mail" />{open ? 'Posti auki' : 'Näytä posti'}
          </ControlButton>
        )} />
      </ConversationFrame>
    </Split>
  );
}

// ---------- 2 · Jono ----------

function queueOf(s: S, from: 'inbox' | 'later') {
  return MESSAGES.filter((m) => m.kind === 'ihmiset' && s.place[m.id] === from)
    .sort((a, b) => Number(!!s.drafts[b.id]) - Number(!!s.drafts[a.id]));
}

function useQueue() {
  const {s, act} = useMail();
  const [view, setView] = useState<'queue' | 'list'>('queue');
  const [from, setFrom] = useState<'inbox' | 'later'>('inbox');
  const q = queueOf(s, from);
  const sel = s.selected ? byId[s.selected] : undefined;
  const cur = sel && (s.place[sel.id] === 'inbox' || s.place[sel.id] === 'later') ? sel : q[0];
  const [total, setTotal] = useState(q.length);
  useEffect(() => {
    if (view === 'queue' && cur && s.selected !== cur.id) act.select(cur.id);
  }, [view, cur, s.selected, act]);
  const pos = cur ? Math.max(1, total - q.length + 1 + Math.max(0, q.indexOf(cur))) : total;
  const startLater = () => { setFrom('later'); setTotal(queueOf(s, 'later').length); act.close(); };
  return {view, setView, from, cur: view === 'queue' ? cur : undefined, pos, total: Math.max(total, pos), startLater};
}
type Q = ReturnType<typeof useQueue>;

function Card({m}: {m: Msg}) {
  return (
    <article className="ml-card" data-testid="card" key={m.id}>
      <header className="ml-card-head">
        <span className="ml-acct">{ACCOUNTS[m.account].name}</span>
        <h2>{m.subject}</h2>
        <p className="ml-msg-from"><b>{m.from}</b> <span className="ml-addr">{m.address}</span> · {m.at}</p>
      </header>
      <p className="ml-core"><Icon name="spark" /><span><b>Ydin:</b> {m.core}</span></p>
      <details className="ml-orig"><summary>Koko viesti</summary><div className="ml-body">{m.body}</div></details>
      <DraftCard m={m} />
      <MessageActions m={m} />
    </article>
  );
}

function QueueBody({q}: {q: Q}) {
  const {s, act} = useMail();
  const rest = MESSAGES.filter((m) => m.kind !== 'ihmiset' && s.place[m.id] === 'inbox').length;
  const later = queueOf(s, 'later').length;
  return (
    <>
      <div className="ml-d2-bar">
        <Segmented label="Näkymä" value={q.view} onChange={(v) => { q.setView(v); if (v === 'list') act.close(); }} size="inline"
          options={[{id: 'queue', label: q.from === 'later' ? 'Vastaa myöhemmin' : 'Vastattavat'}, {id: 'list', label: 'Lista'}]} />
        {q.cur ? <span className="ml-progress" data-testid="progress">{q.pos} / {q.total} · {q.from === 'later' ? 'Vastaa myöhemmin -pino' : 'ihmisiltä, molemmat tilit'}</span> : null}
      </div>
      {q.view === 'list' ? (
        <div className="ml-d2-list" onClickCapture={(e) => { if ((e.target as HTMLElement).closest('.ml-row-open')) q.setView('queue'); }}>
          <div className="ml-pane-bar"><AccountSwitch /><BoxTabs /></div>
          <MailList />
        </div>
      ) : q.cur ? <Card m={q.cur} /> : (
        <div className="ml-done" data-testid="queue-done">
          <p><Icon name="check" /> {q.from === 'later' ? 'Vastaa myöhemmin -pino on käyty läpi.' : 'Vastattavat on käyty läpi.'}</p>
          {q.from === 'inbox' && later ? (
            <ControlButton size="row" variant="primary" data-testid="queue-later" onPress={q.startLater}><Icon name="clock" />Käy läpi Vastaa myöhemmin ({later})</ControlButton>
          ) : null}
          {rest ? <p className="ml-meta">Agentti lajitteli erikseen {rest} uutiskirjettä ja kuittia. Ne ovat Listassa.</p> : null}
        </div>
      )}
    </>
  );
}

type Sheet = 'peek' | 'open' | 'full';

/** Phone: the card is a sheet over the conversation, between the thread and the field. */
function QueueSheet({q, state, setState}: {q: Q; state: Sheet; setState: (s: Sheet) => void}) {
  const {s} = useMail();
  const c = q.cur;
  const summary = q.view === 'list' ? 'Lista' : c ? `${q.pos}/${q.total} · ${c.from} · ${s.drafts[c.id] ? 'luonnos valmis' : 'ei luonnosta'}` : 'Jono käyty läpi';
  return (
    <section className={`ml-sheet ml-sheet-${state}`} aria-label="Postijono" data-testid="mail-ready">
      <div className="ml-sheet-head">
        <button type="button" className="ml-sheet-handle" data-testid="sheet-toggle" aria-expanded={state !== 'peek'}
          onClick={() => setState(state === 'peek' ? 'open' : 'peek')}>
          <span className="ml-grip" aria-hidden="true" />
          <span className="ml-sheet-sum"><Icon name="mail" />{summary}</span>
          <span className="ml-sheet-hint">{state === 'peek' ? 'Näytä kortti' : 'Pienennä'}</span>
        </button>
        {state !== 'peek' ? (
          <ControlButton size="row" variant="quiet" data-testid="sheet-full" aria-label={state === 'full' ? 'Näytä keskustelu' : 'Kortti koko ruutuun'}
            title={state === 'full' ? 'Näytä keskustelu kortin yllä' : 'Kortti koko ruutuun'} onPress={() => setState(state === 'full' ? 'open' : 'full')}>
            <Icon name={state === 'full' ? 'bottom' : 'top'} />
          </ControlButton>
        ) : null}
      </div>
      {state !== 'peek' ? <div className="ml-sheet-body"><QueueBody q={q} /></div> : null}
    </section>
  );
}

function QueueDirection() {
  const {s} = useMail();
  const narrow = useNarrow();
  const q = useQueue();
  const [sheet, setSheet] = useState<Sheet>('open');
  const [open, setOpen] = useState(true);
  const stream = useFollow(`${s.items.length}${sheet}`);
  const thread = <ConversationStream streamRef={stream}><Thread items={s.items.filter((i) => !i.intro)} /></ConversationStream>;
  if (narrow) {
    return (
      <ConversationFrame>
        <Header />
        {sheet === 'full' ? null : thread}
        <QueueSheet q={q} state={sheet} setState={setSheet} />
        <Steer target={q.cur} />
      </ConversationFrame>
    );
  }
  return (
    <Split open={open} share={0.42} panel={<Pane title="Posti · jono" onClose={() => setOpen(false)}><div className="ml-pane-body ml-d2-body" data-testid="mail-ready"><QueueBody q={q} /></div></Pane>}>
      <ConversationFrame>
        <Header />
        {thread}
        <Steer target={q.cur} extra={open ? null : <ShowMail onPress={() => setOpen(true)} />} />
      </ConversationFrame>
    </Split>
  );
}

// ---------- 3 · Luonnospöytä ----------

/** The draft as paragraphs; those the agent's latest rewrite changed are marked. */
function Marked({text, prev}: {text: string; prev?: string}) {
  const paras = text.split('\n\n');
  const before = prev?.split('\n\n') ?? [];
  const gone = prev ? before.filter((p) => !paras.includes(p)).length - paras.filter((p) => !before.includes(p)).length : 0;
  return (
    <div className="ml-body" data-testid="preview-body">
      {paras.map((p, i) => (
        <span key={i}>{i ? '\n\n' : ''}{prev && !before.includes(p) ? <mark className="ml-mark">{p}</mark> : p}</span>
      ))}
      {gone > 0 ? <span className="ml-gone">{'\n\n'}[agentti poisti {gone} kappale{gone > 1 ? 'tta' : 'en'}]</span> : null}
    </div>
  );
}

/** Paragraphs the agent's latest rewrite produced; on a phone the note quotes them so the change is seen under the field. */
const changed = (text: string, prev: string) => { const before = prev.split('\n\n'); return text.split('\n\n').filter((p) => !before.includes(p)); };

function SendBlock({m}: {m: Msg}) {
  const {s, act} = useMail();
  if (s.confirm !== m.id) return <div className="ml-draft-acts"><ControlButton size="row" variant="primary" data-testid="draft-send" onPress={() => act.askSend(m.id)}><Icon name="arrowUp" />Lähetä…</ControlButton></div>;
  return (
    <div className="ml-confirm" role="group" aria-label="Vahvista lähetys" data-testid="send-confirm">
      <p>Lähetetäänkö vastaus osoitteeseen <span className="ml-addr">{m.address}</span> tililtä {ACCOUNTS[m.account].name}? Viesti arkistoidaan lähetyksen jälkeen.</p>
      <span className="ml-confirm-acts">
        <ControlButton size="row" variant="quiet" data-testid="send-cancel" onPress={act.cancelSend}>Peru</ControlButton>
        <ControlButton size="row" variant="primary" data-testid="send-confirm-yes" onPress={() => act.send(m.id)}><Icon name="arrowUp" />Lähetä nyt</ControlButton>
      </span>
    </div>
  );
}

function DeskEditor({m, narrow}: {m: Msg; narrow: boolean}) {
  const {s, act} = useMail();
  const d = s.drafts[m.id];
  const focusText = useRef('');
  const [tab, setTab] = useState<'text' | 'preview'>('text');
  const note = useRef<HTMLParagraphElement>(null);
  // The reply to an instruction is shown where the draft is, so it is brought into view.
  useEffect(() => { if (d?.prev) note.current?.scrollIntoView({block: 'nearest'}); }, [d?.prev]);
  if (!d) return <DraftCard m={m} />;
  const show = (t: 'text' | 'preview') => !narrow || tab === t;
  return (
    <>
      {d.note && s.place[m.id] !== 'sent' ? (
        <p className="ml-note" data-testid="agent-note" ref={note} key={d.note}><Icon name="agent" /><span><span><b>Agentin viimeisin muutos:</b> {d.note}{d.prev && !narrow ? <> Muuttunut kohta on <mark className="ml-mark">korostettu</mark> esikatselussa.</> : null}</span>
          {d.prev && narrow ? changed(d.text, d.prev).map((p) => <mark key={p} className="ml-mark ml-note-quote">{p}</mark>) : null}</span></p>
      ) : null}
      {narrow ? (
        <Segmented label="Luonnos" value={tab} onChange={setTab} size="inline" className="ml-desk-tabs"
          options={[{id: 'text', label: 'Teksti'}, {id: 'preview', label: d.prev ? 'Esikatselu · muutos' : 'Esikatselu'}]} />
      ) : null}
      <div className="ml-desk">
        {show('text') ? (
          <div className="ml-desk-edit">
            <h3 className="ml-desk-h"><Icon name="pencil" />Luonnos {m.to}<span className="ml-draft-state">{d.edited ? 'Muokattu käsin' : 'Agentin luonnos'}</span></h3>
            <textarea className="ml-draft-text" data-testid="draft-editor" aria-label="Luonnoksen teksti" value={d.text} rows={d.text.split('\n').length + 1}
              onFocus={() => (focusText.current = d.text)} onBlur={() => { if (d.text !== focusText.current) act.edited(m.id); }}
              onChange={(e) => act.type(m.id, e.target.value)} />
            <p className="ml-meta">Kirjoita suoraan tekstiin tai anna ohje keskustelun kentässä. Agentti kirjoittaa uudelleen tämän tekstin pohjalta, joten omat muutoksesi säilyvät.</p>
          </div>
        ) : null}
        {show('preview') ? (
          <div className="ml-desk-preview" aria-label="Esikatselu" data-testid="preview">
            <h3 className="ml-desk-h"><Icon name="eye" />Esikatselu: näin viesti lähtee</h3>
            <div className="ml-mailpreview">
              <p><span>Lähettäjä</span> {OWNER} <span className="ml-addr">{ACCOUNTS[m.account].address}</span></p>
              <p><span>Vastaanottaja</span> {m.from} <span className="ml-addr">{m.address}</span></p>
              <p><span>Aihe</span> Re: {m.subject}</p>
              <Marked text={d.text} prev={d.prev} />
            </div>
          </div>
        ) : null}
      </div>
      <SendBlock m={m} />
    </>
  );
}

function DeskPanel({narrow, onThread}: {narrow: boolean; onThread?: () => void}) {
  const {s, act} = useMail();
  const [mode, setMode] = useState<'desk' | 'list'>('desk');
  const q = queueOf(s, 'inbox');
  const sel = s.selected ? byId[s.selected] : undefined;
  const cur = mode === 'desk' ? (sel && s.place[sel.id] !== 'archived' && s.place[sel.id] !== 'sent' ? sel : q[0]) : undefined;
  useEffect(() => { if (cur && s.selected !== cur.id) act.select(cur.id); }, [cur, s.selected, act]);
  return (
    <div className="ml-d3" data-testid="mail-ready">
      <div className="ml-d3-bar">
        <Segmented label="Paneeli" value={mode} onChange={(v) => { setMode(v); if (v === 'list') act.close(); }} size="inline"
          options={[{id: 'desk', label: 'Luonnokset'}, {id: 'list', label: 'Kaikki viestit'}]} />
        {onThread ? <ControlButton size="row" variant="quiet" data-testid="phone-thread" onPress={onThread}><Icon name="message" />Keskustelu</ControlButton> : null}
      </div>
      {mode === 'list' ? (
        <div className="ml-d3-list" onClickCapture={(e) => { if ((e.target as HTMLElement).closest('.ml-row-open')) setMode('desk'); }}>
          <div className="ml-pane-bar"><AccountSwitch /><BoxTabs /></div>
          <MailList />
        </div>
      ) : (
        <>
          {q.length ? (
            <nav className="ml-picks" aria-label="Vastattavat">
              {q.map((m) => (
                <ControlButton key={m.id} size="inline" presentation="pill" data-testid={`pick-${m.id}`} aria-current={cur?.id === m.id ? 'true' : undefined}
                  className={cur?.id === m.id ? 'ml-pick-on' : undefined} onPress={() => act.select(m.id)}>
                  {s.drafts[m.id] ? <Icon name="pencil" /> : null}{m.from.split(' ')[0]}
                </ControlButton>
              ))}
            </nav>
          ) : null}
          {cur ? (
            <article className="ml-d3-msg" key={cur.id}>
              <header className="ml-card-head">
                <span className="ml-acct">{ACCOUNTS[cur.account].name}</span>
                <h2>{cur.subject}</h2>
                <p className="ml-msg-from"><b>{cur.from}</b> <span className="ml-addr">{cur.address}</span> · {cur.at}</p>
              </header>
              <p className="ml-core"><Icon name="spark" /><span><b>Ydin:</b> {cur.core}</span></p>
              <details className="ml-orig"><summary>Alkuperäinen viesti</summary><div className="ml-body">{cur.body}</div></details>
              <MessageActions m={cur} />
              <DeskEditor m={cur} narrow={narrow} />
            </article>
          ) : (
            <div className="ml-done" data-testid="queue-done"><p><Icon name="check" /> Vastattavat on käyty läpi. Vastaa myöhemmin -pino ja lajitellut ovat kohdassa Kaikki viestit.</p></div>
          )}
        </>
      )}
    </div>
  );
}

function DeskDirection() {
  const {s} = useMail();
  const narrow = useNarrow();
  const [thread, setThread] = useState(false);
  const [open, setOpen] = useState(true);
  const stream = useFollow(`${s.items.length}${thread}`);
  const target = s.selected ? byId[s.selected] : undefined;
  if (narrow) {
    // Phone: the composer never leaves the screen, so an instruction is given under the draft it changes.
    return (
      <ConversationFrame>
        <Header />
        {thread ? (
          <ConversationStream streamRef={stream}>
            <div className="ml-thread-back"><ControlButton size="row" data-testid="phone-thread" onPress={() => setThread(false)}><Icon name="back" />Takaisin luonnokseen</ControlButton></div>
            <Thread items={s.items.filter((i) => !i.intro)} />
          </ConversationStream>
        ) : <div className="ml-pane-body ml-d3-phone"><DeskPanel narrow onThread={() => setThread(true)} /></div>}
        <Steer target={target} />
      </ConversationFrame>
    );
  }
  return (
    <Split open={open} share={0.5} panel={<Pane title="Posti · luonnos" onClose={() => setOpen(false)}><div className="ml-pane-body"><DeskPanel narrow={false} onThread={undefined} /></div></Pane>}>
      <ConversationFrame>
        <Header />
        <ConversationStream streamRef={stream}><Thread items={s.items.filter((i) => !i.intro)} /></ConversationStream>
        <Steer target={target} extra={open ? null : <ShowMail onPress={() => setOpen(true)} />} />
      </ConversationFrame>
    </Split>
  );
}

// ---------- Review page ----------

function Stage({direction}: {direction: number}) {
  const {s, act} = useMail();
  useEffect(() => { if (!s.toast) return; const id = setTimeout(act.dismiss, 6000); return () => clearTimeout(id); }, [s.toast, act]);
  const main = direction === 0 ? <ListDirection /> : direction === 1 ? <QueueDirection /> : <DeskDirection />;
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle="Postin läpikäynti" rail={<Rail />} main={<div className="ml-main" id="main">{main}</div>} />
      <Toast />
    </StatusBellProvider>
  );
}

function App({direction}: {direction: number}) {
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
          <span className="ml-bar-muted">Simuloitu: mitään ei lähetetä. Ihmiset, osoitteet ja viestit keksittyjä. {DAY}.</span>
        </div>
        <ol className="ml-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="ml-recommend">{RECOMMEND}</p>
      </header>
      <div className="ml-stage" key={gen}>
        <MailProvider>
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

const reactRoot = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker';
picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item';
  button.textContent = n.replaceAll(' ', '\u00a0');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
