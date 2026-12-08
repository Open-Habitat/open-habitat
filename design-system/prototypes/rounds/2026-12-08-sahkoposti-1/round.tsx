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
import {AccountSwitch, BoxTabs, byId, Chips, DraftCard, type Item, MailList, MailProvider, MessageActions, MessageView, peopleCount, type S, Sees, SeenLine, Toast, useMail} from './mail';
import {ACCOUNTS, DAY, MESSAGES, type Msg, OWNER} from './text';
import './round.css';

export const title = 'Sähköposti Habitatissa · kierros 1';
export const check = {
  ready: '[data-testid="mail-ready"]',
  clicks: [
    ['[data-testid="open-tuomas"]', '[data-testid="to-conversation"]', '[data-testid="chip-torstaita"]', '[data-testid="show-mail"]',
      '[data-testid="draft-edit"]', '[data-testid="draft-edit"]', '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]',
      '[data-testid="later-leena"]', '[data-testid="segment-oma"]', '[data-testid="group-uutiskirjeet"] summary', '[data-testid="archive-all-uutiskirjeet"]',
      '[data-testid="open-hanna"]', '[data-testid="ask-draft"]', '[data-testid="msg-archive"]', '[data-testid="toast-undo"]', '[data-testid="segment-later"]'],
    ['[data-testid="open-tuomas"]', '[data-testid="chip-torstaita"]', '[data-testid="chip-lyhyemmin"]', '[data-testid="draft-editor"]',
      '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]', '[data-testid="open-leena"]', '[data-testid="msg-later"]',
      '[data-testid="segment-later"]', '[data-testid="segment-oma"]', '[data-testid="segment-inbox"]', '[data-testid="open-marjut"]', '[data-testid="ask-draft"]', '[data-testid="msg-archive"]'],
    ['[data-testid="chip-torstaita"]', '[data-testid="draft-edit"]', '[data-testid="draft-edit"]', '[data-testid="draft-send"]', '[data-testid="send-confirm-yes"]',
      '[data-testid="msg-later"]', '[data-testid="ask-draft"]', '[data-testid="msg-archive"]', '[data-testid="msg-archive"]',
      '[data-testid="queue-later"]', '[data-testid="draft-send"]', '[data-testid="send-cancel"]', '[data-testid="segment-list"]', '[data-testid="segment-kept"]'],
  ],
};

// integrated-mail-workflow, round 1 (8.12.2026). The axis: where the agent
// is while mail is handled.
//   1 · Paneeli   the ordinary Habitat conversation is the mail agent; the
//                 inbox and the chosen message's draft open in the right
//                 panel (production ViewSplit). Steering happens in the
//                 conversation, and the conversation sees the choice.
//   2 · Pöytä     mail is the main area: list, message, and per draft a
//                 small steering thread beside an always-editable text and
//                 a live preview of what will be sent (Draftmux-like).
//   3 · Jono      the agent has sorted and drafted; the person answers the
//                 queue one card at a time (core, draft, archive / edit /
//                 send / later) with the conversation under the card.
// Same content, state and acts in all three (mail.tsx). Production pieces:
// AppShell, WorkspaceRail, NowSections, LinkRow, AccountShelf, AgentHeader,
// ConversationFrame/Stream/Timeline, User/AssistantMessage, Markdown,
// Composer, ViewSplit, ViewHeader, ControlButton, Segmented, Icon. The
// round's own: the mail list, message, draft, the "Agentti näkee" line and
// the view-event lines. Nothing is sent or fetched; all content synthetic.
setPersonalLanguage('fi');

const NAMES = ['1 · Paneeli', '2 · Pöytä', '3 · Jono'];
const LINES = [
  '1 · Paneeli: tavallinen keskustelu on postiagentti. Saapuneet ja valitun viestin luonnos aukeavat oikeaan paneeliin; ohjaus tapahtuu keskustelussa.',
  '2 · Pöytä: posti on pääalue. Lista, viesti ja luonnos; jokaisella luonnoksella oma pieni ohjausketju, suoraan muokattava teksti ja elävä esikatselu.',
  '3 · Jono: agentti on lajitellut ja luonnostellut. Vastattavat käydään läpi yksi kortti kerrallaan, ja keskustelu on kortin alla ohjausta varten.',
];
const RECOMMEND = 'Suositus: 3 · Jono päivittäiseen läpikäyntiin, koska se on Jarin nykyinen tapa (viesti kerrallaan: arkistoi / teko / luonnos) ja pitää yhden päätöksen näkyvissä kerrallaan. Hinta: yksittäisen vanhan viestin etsiminen vaatii Saapuneet-näkymän, ja pitkä muokkaus jää kortin kokoiseksi.';

const params = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1));
const noop = () => {};
const NOW = Date.parse('2026-12-08T09:20:00+02:00');
const WS = 'koti';

// ---------- The frame: production rail with a Posti page ----------

function Rail({onMail, mailCurrent}: {onMail: () => void; mailCurrent: boolean}) {
  const {s} = useMail();
  const n = peopleCount(s, 'tyo') + peopleCount(s, 'oma');
  const row: AgentNavModel = {
    agentId: 'pi:posti', title: 'Postin läpikäynti', href: `/workspaces/${WS}?conversation=posti`, activity: 'closed', activityLabel: '', turnMark: 'read',
    detail: 'Luonnokset Tuomakselle ja Leenalle', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: NOW - 4 * 60_000, selected: !mailCurrent,
  };
  return (
    <WorkspaceRail collapsed={false} serverLabel="Habitat" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="2" listState="ready"
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: '/', onOpen: noop}, filter: false}}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      pages={
        <div className="ah-rail-home-row">
          <LinkRow href="/mail" kind="home" className="ah-rail-home" current={mailCurrent} data-testid="rail-mail" onNavigate={onMail}>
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

// ---------- The conversation's items ----------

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

function Steer({target, extra}: {target?: Msg; extra?: ReactNode}) {
  const {s, act} = useMail();
  const [draft, setDraft] = useState('');
  const send = (t?: string) => { const text = (t ?? draft).trim(); if (!text) return; act.instruct(target?.id, text); setDraft(''); };
  return (
    <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop}
      onSendNow={send} onSteer={send} onFollowUp={send} idlePlaceholder={target && s.drafts[target.id] ? `Ohjeista luonnosta: ${target.from}` : 'Kirjoita agentille'}
      beforeField={
        <div className="ml-before">
          <Sees compact />
          {target && s.drafts[target.id] ? <Chips m={target} onInstruct={(c) => act.instruct(target.id, c)} /> : null}
          {extra}
        </div>
      } />
  );
}

const Header = ({sub}: {sub?: string}) => (
  <AgentHeader title={sub ?? 'Postin läpikäynti'} workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
);

// ---------- 1 · Paneeli ----------

function PanelDirection() {
  const {s, act} = useMail();
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const total = typeof window === 'undefined' ? 1200 : window.innerWidth;
  const m = s.selected ? byId[s.selected] : undefined;
  const stream = useRef<HTMLElement>(null);
  useEffect(() => { const el = stream.current; if (el) el.scrollTop = el.scrollHeight; }, [s.items.length]);
  const covering = () => {
    const pane = document.querySelector('.ml-pane');
    return !!pane && getComputedStyle(pane).position === 'absolute';
  };
  const toConversation = () => {
    if (covering() || expanded) { setExpanded(false); if (covering()) setOpen(false); }
    document.querySelector<HTMLElement>('.ah-composer textarea, [data-testid="composer"] textarea')?.focus();
  };
  const pane = (
    <section className="ah-view-pane ml-pane" aria-label="Paneeli: Posti" data-testid="mail-ready">
      <ViewHeader title="Posti" facts={ACCOUNTS[s.account].address} expanded={expanded} onToggleExpanded={() => setExpanded((x) => !x)} onClose={() => setOpen(false)}
        actions={<ControlButton size="row" variant="quiet" data-testid="to-conversation" aria-label="Ohjaa keskustelussa" title="Ohjaa agenttia keskustelussa" onPress={toConversation}><Icon name="message" /></ControlButton>} />
      <div className="ml-pane-bar"><AccountSwitch /><BoxTabs /></div>
      <div className="ml-pane-body">
        {m ? (
          <>
            <ControlButton size="row" variant="quiet" className="ml-back" data-testid="back-to-list" onPress={act.close}><Icon name="back" />Saapuneet</ControlButton>
            <MessageView m={m} />
            <DraftCard m={m} />
          </>
        ) : <MailList />}
      </div>
    </section>
  );
  return (
    <ViewSplit open={open} expanded={expanded} width={Math.round(total * 0.42)} min={420} max={total} panel={pane}
      onResize={noop} onReset={noop} onShowConversation={() => setExpanded(false)}>
      <ConversationFrame>
        <Header />
        <ConversationStream streamRef={stream}><Thread items={s.items.filter((i) => !i.intro)} /></ConversationStream>
        <Steer target={m} extra={
          <ControlButton size="inline" presentation="pill" data-testid="show-mail" aria-pressed={undefined} onPress={() => setOpen(true)}><Icon name="mail" />{open ? 'Posti auki' : 'Näytä posti'}</ControlButton>
        } />
      </ConversationFrame>
    </ViewSplit>
  );
}

// ---------- 2 · Pöytä ----------

function MiniThread({m}: {m: Msg}) {
  const {s, act} = useMail();
  const [t, setT] = useState('');
  const items = s.items.filter((i) => i.msg === m.id);
  const send = () => { if (t.trim()) { act.instruct(m.id, t.trim()); setT(''); } };
  return (
    <section className="ml-mini" aria-label="Luonnoksen ohjaus" data-testid="mini-thread">
      <h4><Icon name="agent" />Ohjaa luonnosta</h4>
      <ol className="ml-mini-items">
        {items.map((i) => (
          <li key={i.id} className={`ml-mini-${i.k}`}>{i.k === 'seen' ? <SeenLine text={i.text} /> : <><b>{i.k === 'me' ? 'Sinä' : 'Agentti'}</b> {i.text}</>}</li>
        ))}
      </ol>
      <Chips m={m} onInstruct={(c) => act.instruct(m.id, c)} />
      <form className="ml-mini-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="ml-input" aria-label="Ohje agentille" placeholder="Esim. muodollisemmin" value={t} onChange={(e) => setT(e.target.value)} />
        <ControlButton size="row" variant="quiet" type="submit" aria-label="Lähetä ohje" isDisabled={!t.trim()}><Icon name="arrowUp" /></ControlButton>
      </form>
    </section>
  );
}

function Desk({m}: {m: Msg}) {
  const {s, act} = useMail();
  const d = s.drafts[m.id];
  const focusText = useRef('');
  if (!d) return <DraftCard m={m} />;
  return (
    <div className="ml-desk" data-testid="draft">
      <div className="ml-desk-edit">
        <h3 className="ml-desk-h"><Icon name="pencil" />Luonnos {m.to}<span className="ml-draft-state">{d.edited ? 'Muokattu käsin' : 'Agentin luonnos'}</span></h3>
        <textarea className="ml-draft-text" data-testid="draft-editor" aria-label="Luonnoksen teksti" value={d.text} rows={d.text.split('\n').length + 1}
          onFocus={() => (focusText.current = d.text)} onBlur={() => { if (d.text !== focusText.current) act.edited(m.id); }}
          onChange={(e) => act.type(m.id, e.target.value)} />
        <MiniThread m={m} />
      </div>
      <div className="ml-desk-preview" aria-label="Esikatselu" data-testid="preview">
        <h3 className="ml-desk-h"><Icon name="eye" />Esikatselu: näin viesti lähtee</h3>
        <div className="ml-mailpreview">
          <p><span>Lähettäjä</span> {OWNER} <span className="ml-addr">{ACCOUNTS[m.account].address}</span></p>
          <p><span>Vastaanottaja</span> {m.from} <span className="ml-addr">{m.address}</span></p>
          <p><span>Aihe</span> Re: {m.subject}</p>
          <div className="ml-body">{d.text}</div>
          <details className="ml-orig"><summary>Lainattu viesti</summary><div className="ml-body ml-quoted">{m.body}</div></details>
        </div>
        {s.confirm === m.id ? <DraftConfirm m={m} /> : (
          <div className="ml-draft-acts"><ControlButton size="row" variant="primary" data-testid="draft-send" onPress={() => act.askSend(m.id)}><Icon name="arrowUp" />Lähetä…</ControlButton></div>
        )}
      </div>
    </div>
  );
}

function DraftConfirm({m}: {m: Msg}) {
  const {act} = useMail();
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

function DeskDirection() {
  const {s, act} = useMail();
  const m = s.selected ? byId[s.selected] : undefined;
  return (
    <div className={`ml-page ml-d2${m ? ' has-msg' : ''}`} data-testid="mail-ready">
      <header className="ml-page-head">
        <h1><Icon name="mail" />Posti</h1>
        <AccountSwitch /><BoxTabs />
        <Sees compact />
      </header>
      <div className="ml-d2-body">
        <aside className="ml-d2-list" aria-label="Viestit"><MailList /></aside>
        <section className="ml-d2-reader" aria-label="Viesti">
          {m ? (
            <>
              <ControlButton size="row" variant="quiet" className="ml-back ml-phone-only" data-testid="back-to-list" onPress={act.close}><Icon name="back" />Viestit</ControlButton>
              <MessageView m={m} />
              <Desk m={m} />
            </>
          ) : <p className="ml-empty ml-pick">Valitse viesti. Agentti näkee valintasi, ja luonnoksen ohjaus aukeaa viestin alle.</p>}
        </section>
      </div>
    </div>
  );
}

// ---------- 3 · Jono ----------

function queueOf(s: S, from: 'inbox' | 'later') {
  return MESSAGES.filter((m) => m.kind === 'ihmiset' && s.place[m.id] === from)
    .sort((a, b) => Number(!!s.drafts[b.id]) - Number(!!s.drafts[a.id]));
}

function QueueDirection() {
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
  const stream = useRef<HTMLElement>(null);
  useEffect(() => { if (stream.current) stream.current.scrollTop = 0; }, [cur?.id, view]);
  const pos = cur ? Math.max(1, total - q.length + 1 + Math.max(0, q.indexOf(cur))) : total;
  const startLater = () => { setFrom('later'); setTotal(queueOf(s, 'later').length); act.close(); };
  const rest = MESSAGES.filter((m) => m.kind !== 'ihmiset' && s.place[m.id] === 'inbox').length;
  return (
    <ConversationFrame>
      <Header sub="Postin läpikäynti · jono" />
      <ConversationStream streamRef={stream}>
        <div className="ml-d3" data-testid="mail-ready">
          <div className="ml-d3-bar">
            <Segmented label="Näkymä" value={view} onChange={(v) => { setView(v); if (v === 'list') act.close(); }} size="inline"
              options={[{id: 'queue', label: from === 'later' ? 'Vastaa myöhemmin' : 'Vastattavat'}, {id: 'list', label: 'Saapuneet'}]} />
            {view === 'queue' && cur ? <span className="ml-progress" data-testid="progress">{pos} / {Math.max(total, pos)} · {from === 'later' ? 'Vastaa myöhemmin -pino' : 'ihmisiltä, molemmat tilit'}</span> : null}
          </div>
          {view === 'list' ? (
            <div className="ml-d3-list" onClickCapture={(e) => { if ((e.target as HTMLElement).closest('.ml-row-open')) setView('queue'); }}>
              <div className="ml-pane-bar"><AccountSwitch /><BoxTabs /></div>
              <MailList />
            </div>
          ) : cur ? (
            <article className="ml-card" data-testid="card" key={cur.id}>
              <header className="ml-card-head">
                <span className="ml-acct">{ACCOUNTS[cur.account].name}</span>
                <h2>{cur.subject}</h2>
                <p className="ml-msg-from"><b>{cur.from}</b> <span className="ml-addr">{cur.address}</span> · {cur.at}</p>
              </header>
              <p className="ml-core"><Icon name="spark" /><span><b>Ydin:</b> {cur.core}</span></p>
              <details className="ml-orig"><summary>Koko viesti</summary><div className="ml-body">{cur.body}</div></details>
              <DraftCard m={cur} />
              <MessageActions m={cur} />
            </article>
          ) : (
            <div className="ml-done" data-testid="queue-done">
              <p><Icon name="check" /> {from === 'later' ? 'Vastaa myöhemmin -pino on käyty läpi.' : 'Vastattavat on käyty läpi.'}</p>
              {from === 'inbox' && queueOf(s, 'later').length ? (
                <ControlButton size="row" variant="primary" data-testid="queue-later" onPress={startLater}><Icon name="clock" />Käy läpi Vastaa myöhemmin ({queueOf(s, 'later').length})</ControlButton>
              ) : null}
              {rest ? <p className="ml-meta">Agentti lajitteli erikseen {rest} uutiskirjettä ja kuittia. Ne löytyvät Saapuneet-näkymästä.</p> : null}
            </div>
          )}
          {view === 'queue' ? <Thread items={s.items.filter((i) => (cur ? i.msg === cur.id : !i.intro && !i.msg && i.k !== 'seen'))} /> : null}
        </div>
      </ConversationStream>
      <Steer target={view === 'queue' ? cur : undefined} />
    </ConversationFrame>
  );
}

// ---------- Review page ----------

function Stage({direction}: {direction: number}) {
  const {s, act} = useMail();
  const [mailCurrent, setMailCurrent] = useState(direction !== 0);
  useEffect(() => { if (!s.toast) return; const id = setTimeout(act.dismiss, 6000); return () => clearTimeout(id); }, [s.toast, act]);
  const main = direction === 0 ? <PanelDirection /> : direction === 1 ? <DeskDirection /> : <QueueDirection />;
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle="Posti" rail={<Rail mailCurrent={mailCurrent} onMail={() => setMailCurrent(direction !== 0)} />}
        main={<div className="ml-main" id="main">{main}</div>} />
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
  button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
