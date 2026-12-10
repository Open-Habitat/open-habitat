import {type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import {AccountShelf} from '../../../../web/src/components/Account';
import {AgentLetter} from '../../../../web/src/components/AgentMessage';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFloatingAction, ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {Markdown} from '../../../../web/src/components/Markdown';
import {ParticipantMessage} from '../../../../web/src/components/Multiplayer';
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Button} from '../../../../web/src/components/Primitives';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {type Amount, AXIS, BEFORE, CONVO, countWord, type Dir, FEW, GUEST, type Item, LATER, LEFT_AT, LINES, MANY, NAMES, OWNER, RECOMMEND, SINCE, WS} from './text';
import './round.css';

export const title = 'Uutta, kun olit poissa · kierros 1';
export const check = {
  ready: '[data-testid="frame-main"] [data-testid="since-away"]',
  clicks: [
    ['[data-testid="frame-main"] [data-testid="nsa-jump"]', '[data-testid="leave"]', '[data-testid="amount-few"]', '[data-testid="mp-off"]', '[data-testid="amount-many"]'],
    ['[data-testid="frame-main"] [data-testid="since-top"]', '[data-testid="frame-main"] [data-testid="jump-latest"]', '[data-testid="leave"]', '[data-testid="amount-few"]', '[data-testid="mp-off"]'],
    ['[data-testid="frame-main"] [data-testid="nsa-next"]', '[data-testid="frame-main"] [data-testid="nsa-next"]', '[data-testid="leave"]', '[data-testid="amount-few"]', '[data-testid="mp-off"]', '[data-testid="amount-many"]'],
  ],
};

// proto-new-since-away, round 1 (10.12.2026). The multiplayer round's
// "Uutta, kun olit poissa" divider in every conversation. The divider itself
// is the same in every direction; the axis is where the conversation opens
// on return and when new content counts as seen:
//   1 Erottimeen  opens at the divider; seen = this visit; gone on leaving.
//   2 Uusimpaan   opens at the newest as now; a top control finds the
//                 divider; seen = opened; gone when you write or leave.
//   3 Lukukohta   opens at the end when the new fits, else at the divider;
//                 seen = scrolled past, per message; resumes where you were.
// The page draws production layouts in boxes (no iframes: the page must open
// as one self-contained Habitat view), the desktop shell beside a 390 px
// conversation column. At a phone-wide window the shell itself is the phone.
setPersonalLanguage('fi');

const params = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1));
const noop = () => {};
// A message counts as seen in Lukukohta once its end has stayed in view this long.
const DWELL = 900;
const PHONE = '(max-width: 800px)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const GUEST_ONLY = new Set(['g1', 'n3', 'g2', 'n7']);

function useMedia(q: string) {
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return on;
}

type Scene = {amount: Amount; mp: boolean; visit: number; later: boolean};

/** What is in the conversation at this moment of the story. */
function storyItems(s: Scene): Item[] {
  const away = s.amount === 'few' ? FEW : MANY.filter((i) => s.mp || !GUEST_ONLY.has(i.id)).map((i) =>
    !s.mp && i.id === 'n9'
      ? {...i, text: i.text.replace(', joista yksi on Onnin kaksoismaksu', '').replace('Eero täydentää kolme, kolme odottaa sinua', 'odottavat sinua')}
      : i);
  return [...BEFORE, ...away, ...(s.later ? [LATER] : [])];
}

// ---------- One conversation view (desktop shell or phone column) ----------

function Thread({items, divider, unread, label, onJump}: {items: Item[]; divider?: string; unread: Set<string>; label: string; onJump?: () => void}) {
  return (
    <ConversationTimeline state="ready" onJumpToLatest={onJump ?? noop} showJumpToLatest={!!onJump} emptyLabel={null}
      items={items.flatMap((i) => {
        const row = {
          id: i.id,
          kind: i.k === 'me' ? 'user' : i.k === 'agent' ? 'assistant' : undefined,
          content: (
            <div data-item={i.id} className={unread.has(i.id) ? 'nsa-item nsa-unread' : 'nsa-item'}>
              {i.k === 'me' ? (
                <UserMessage sourceText={i.text} onCopy={noop} time={i.time}><Markdown text={i.text} /></UserMessage>
              ) : i.k === 'agent' ? (
                <AssistantMessage streamState="complete" time={i.time} onCopy={noop}><Markdown text={i.text} /></AssistantMessage>
              ) : i.k === 'report' ? (
                <AgentLetter direction="in" messageId={i.id} peerId={i.workerId} peerTitle={i.worker} peerWorkspace={WS} text={i.text} />
              ) : (
                <ParticipantMessage at={i.time} fact={{message_id: i.id, subject: GUEST.subject, display_name: GUEST.name, role: 'participant', text: i.text}} />
              )}
            </div>
          ),
        };
        if (i.id !== divider) return [row];
        return [{
          id: 'since', kind: undefined,
          content: <div className="nsa-since" data-testid="since-away" role="separator" aria-label={label}><span>{label}</span></div>,
        }, row];
      })} />
  );
}

type Geo = {below: number; dividerAbove: boolean; atBottom: boolean};

/** What one view remembers between visits, as the browser would: what it
 * has shown, the person's own messages and the previous visit's messages.
 * Each return mounts the conversation afresh, as opening it does. */
type Memory = {seen: Set<string>; mine: Item[]; shown: string[]};
const memories = new Map<string, Memory>();
function memoryFor(key: string) {
  let m = memories.get(key);
  if (!m) memories.set(key, (m = {seen: new Set(BEFORE.map((i) => i.id)), mine: [], shown: []}));
  return m;
}

function Conversation({dir, scene, phone, memory, onSeen}: {dir: Dir; scene: Scene; phone: boolean; memory: string; onSeen?: (n: number) => void}) {
  const stream = useRef<HTMLElement | null>(null);
  const story = storyItems(scene);
  const mem = memoryFor(memory);
  const [mine, setMine] = useState<Item[]>(mem.mine);
  const items = [...story, ...mine];
  // On return, Erottimeen and Uusimpaan count the whole previous visit as
  // seen; Lukukohta keeps only what was scrolled into view.
  const [seen, setSeen] = useState<Set<string>>(() => (scene.visit > 0 && dir !== 2 ? new Set([...mem.seen, ...mem.shown]) : mem.seen));
  const [divider] = useState<{id?: string; total: number; ready?: boolean}>(() => {
    const firstNew = story.find((i) => !seen.has(i.id));
    return {id: firstNew?.id, total: story.filter((i) => !seen.has(i.id)).length, ready: true};
  });
  const [written, setWritten] = useState(false);
  const [draft, setDraft] = useState('');
  const [geo, setGeo] = useState<Geo>({below: 0, dividerAbove: false, atBottom: true});
  const inView = useRef(new Map<string, number>());
  const dwell = useRef(0);

  useEffect(() => { mem.seen = seen; mem.mine = mine; mem.shown = items.map((i) => i.id); });

  const unreadIds = new Set(dir === 2 ? story.filter((i) => !seen.has(i.id)).map((i) => i.id) : []);
  const showDivider = divider.id && !(dir === 1 && written);
  const left = story.filter((i) => !seen.has(i.id)).length;
  const label = !divider.id ? '' : dir === 2
    ? `${SINCE} · ${left ? `${left}/${divider.total} lukematta` : `${countWord(divider.total)}, luettu`}`
    : `${SINCE} · klo ${scene.visit > 0 ? '14.26' : LEFT_AT} jälkeen · ${countWord(divider.total)}`;

  const rects = useCallback(() => {
    const el = stream.current;
    if (!el) return null;
    const box = el.getBoundingClientRect();
    return {el, box};
  }, []);

  const measure = useCallback(() => {
    const r = rects();
    if (!r || !divider.ready) return;
    const {el, box} = r;
    const mark = el.querySelector<HTMLElement>('[data-testid="since-away"]');
    const tops = Array.from(el.querySelectorAll<HTMLElement>('[data-item]'));
    let below = 0;
    const nowSeen: string[] = [];
    for (const t of tops) {
      const b = t.getBoundingClientRect();
      if (b.top > box.bottom - 24) below += 1;
      if (b.bottom <= box.bottom + 1 && b.bottom > box.top) nowSeen.push(t.dataset.item!);
      else if (b.bottom <= box.top) nowSeen.push(t.dataset.item!);
    }
    const newBelow = divider.id ? tops.filter((t) => t.getBoundingClientRect().top > box.bottom - 24 && !BEFORE.some((b) => b.id === t.dataset.item)).length : below;
    const next: Geo = {
      below: newBelow,
      dividerAbove: !!mark && mark.getBoundingClientRect().bottom < box.top,
      atBottom: el.scrollHeight - el.scrollTop - el.clientHeight < 8,
    };
    setGeo((g) => (g.below === next.below && g.dividerAbove === next.dividerAbove && g.atBottom === next.atBottom ? g : next));
    if (dir !== 2) return;
    // Lukukohta: a message is seen once its end has stayed in view for DWELL;
    // scrolling past it upwards counts as reading it.
    const now = performance.now();
    const visible = new Set(nowSeen);
    for (const id of inView.current.keys()) if (!visible.has(id)) inView.current.delete(id);
    const ready: string[] = [];
    for (const id of nowSeen) {
      const t = tops.find((x) => x.dataset.item === id)!.getBoundingClientRect();
      const since = inView.current.get(id) ?? now;
      inView.current.set(id, since);
      if (t.bottom <= box.top || now - since >= DWELL) ready.push(id);
    }
    setSeen((s) => (ready.every((id) => s.has(id)) ? s : new Set([...s, ...ready])));
    clearTimeout(dwell.current);
    if (ready.length < nowSeen.length) dwell.current = window.setTimeout(() => measureRef.current(), DWELL + 20);
  }, [dir, divider.id, divider.ready, rects]);

  const measureRef = useRef(measure);
  measureRef.current = measure;
  useEffect(() => () => clearTimeout(dwell.current), []);

  const scrollTo = (top: number, smooth = false) => {
    const el = stream.current;
    if (!el) return;
    el.scrollTo({top, behavior: smooth && !reduced() ? 'smooth' : 'auto'});
  };
  const topOf = (sel: string) => {
    const r = rects();
    const t = r?.el.querySelector<HTMLElement>(sel);
    return r && t ? r.el.scrollTop + t.getBoundingClientRect().top - r.box.top - 8 : 0;
  };

  // Where the conversation opens on each visit.
  useLayoutEffect(() => {
    if (!divider.ready) return;
    const place = () => {
      const r = rects();
      if (!r) return;
      const {el} = r;
      const end = el.scrollHeight;
      if (!divider.id || dir === 1) scrollTo(end);
      else if (dir === 0) scrollTo(topOf('[data-testid="since-away"]'));
      else {
        const at = topOf('[data-testid="since-away"]');
        scrollTo(end - at <= el.clientHeight ? end : at);
      }
      measure();
    };
    place();
    const id = requestAnimationFrame(place);
    const late = window.setTimeout(place, 350);
    return () => { cancelAnimationFrame(id); clearTimeout(late); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divider]);

  useEffect(() => { onSeen?.(left); }, [left, onSeen]);

  const send = (t?: string) => {
    const text = (t ?? draft).trim();
    if (!text) return;
    setMine((m) => [...m, {k: 'me', id: `me${m.length}`, time: '14.25', text}]);
    setDraft('');
    setWritten(true);
    // Writing means you are caught up: Lukukohta counts everything as seen.
    if (dir === 2) setSeen(new Set(items.map((i) => i.id)));
    requestAnimationFrame(() => { const el = stream.current; if (el) scrollTo(el.scrollHeight); measure(); });
  };

  const nextUnread = () => {
    const r = rects();
    if (!r) return;
    const target = Array.from(r.el.querySelectorAll<HTMLElement>('.nsa-unread')).find((t) => t.getBoundingClientRect().bottom > r.box.bottom + 1);
    if (target) scrollTo(r.el.scrollTop + target.getBoundingClientRect().top - r.box.top - 8, true);
  };

  return (
    <ConversationFrame className={phone ? 'nsa-phone-frame' : undefined}>
      <AgentHeader title={CONVO} workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
      {dir === 1 && showDivider && geo.dividerAbove ? (
        <div className="nsa-top">
          <Button size="row" variant="secondary" presentation="floating" trailingIcon="up" data-testid="since-top"
            label={`${SINCE} · ${countWord(divider.total)}`} onPress={() => scrollTo(topOf('[data-testid="since-away"]'), true)} />
        </div>
      ) : null}
      <ConversationStream streamRef={(el) => { stream.current = el; }} onScroll={measure}>
        <Thread items={items} divider={showDivider ? divider.id : undefined} unread={unreadIds} label={label}
          onJump={dir === 1 && !geo.atBottom ? () => { const el = stream.current; if (el) scrollTo(el.scrollHeight, true); } : undefined} />
      </ConversationStream>
      {dir === 0 && geo.below > 0 ? (
        <ConversationFloatingAction>
          <Button size="row" variant="secondary" presentation="floating" trailingIcon="down" data-testid="nsa-jump"
            label={`Viimeisimpään · ${geo.below} alempana`} onPress={() => { const el = stream.current; if (el) scrollTo(el.scrollHeight, true); }} />
        </ConversationFloatingAction>
      ) : null}
      {dir === 2 && left > 0 && !geo.atBottom ? (
        <ConversationFloatingAction>
          <Button size="row" variant="secondary" presentation="floating" trailingIcon="down" data-testid="nsa-next"
            label={`Seuraava lukematon · ${left}`} onPress={nextUnread} />
        </ConversationFloatingAction>
      ) : null}
      <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop}
        onSendNow={send} onSteer={send} onFollowUp={send} idlePlaceholder="Kirjoita agentille" />
    </ConversationFrame>
  );
}

// ---------- The production shell around it ----------

function Rail({unread}: {unread: number}) {
  const rows: AgentNavModel[] = [
    {agentId: 'pi:rekisteri', title: CONVO, href: `/workspaces/${WS}?conversation=rekisteri`, activity: 'closed', activityLabel: '', turnMark: 'read',
      detail: unread ? `${unread} uutta` : 'Jäsenmaksut yhdistetty', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: Date.now() - 19 * 60_000, selected: true},
    {agentId: 'pi:kevat', title: 'Kevätkokouksen kutsu', href: `/workspaces/${WS}?conversation=kevat`, activity: 'closed', activityLabel: '', turnMark: 'read',
      detail: 'Luonnos valmis', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: Date.now() - 3 * 3600_000},
  ];
  return (
    <WorkspaceRail collapsed={false} serverLabel="Habitat" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="2" listState="ready"
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: '/', onOpen: noop}, filter: false}}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      now={<NowSections yours={rows} running={[]} />}
      sessionActions={<AccountShelf profile={{name: OWNER, email: '', avatar_url: ''}} onSettings={noop} onLogout={noop} />}>
      <WorkspaceNavRow name={WS} href={`/workspaces/${WS}`} />
    </WorkspaceRail>
  );
}

function Shell({dir, scene, memory}: {dir: Dir; scene: Scene; memory: string}) {
  const [unread, setUnread] = useState(0);
  const narrow = useMedia(PHONE);
  return (
    <div className="nsa-frame" data-testid="frame-main">
      <StatusBellProvider items={[]}>
        <AppShell mobileTitle={CONVO} rail={<Rail unread={dir === 2 ? unread : 0} />}
          main={<div className="nsa-main" id="main"><Conversation dir={dir} scene={scene} phone={narrow} memory={`main-${memory}`} onSeen={setUnread} /></div>} />
      </StatusBellProvider>
    </div>
  );
}

// ---------- Review page ----------

function Seg<T extends string>({value, options, onChange, name}: {value: T; options: [T, string][]; onChange: (v: T) => void; name: string}) {
  return (
    <span className="nsa-seg" role="group" aria-label={name}>
      {options.map(([v, l]) => <button key={v} type="button" data-testid={`${name}-${v}`} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}
    </span>
  );
}

function Page({direction}: {direction: Dir}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [amount, setAmount] = useState<Amount>('many');
  const [mp, setMp] = useState(true);
  const [gen, setGen] = useState(0);
  const [visit, setVisit] = useState(0);
  const [later, setLater] = useState(false);
  const wide = useMedia('(min-width: 1180px)');
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  const restart = () => { setGen((g) => g + 1); setVisit(0); setLater(false); };
  const scene: Scene = {amount, mp, visit, later};
  const key = `${gen}-${amount}-${mp}`;
  return (
    <div className="nsa-review" data-direction={direction + 1}>
      <header className="nsa-bar">
        <strong>{title}</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="nsa-state">Simuloitu: ei verkkoa. Ihmiset ja viestit keksittyjä. Aino lähti klo {LEFT_AT} ja palaa klo 14.25.</span>
        <p className="nsa-axis">{AXIS}</p>
        <ol className="nsa-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="nsa-recommend">{RECOMMEND}</p>
      </header>
      <div className="nsa-controls">
        <Seg name="amount" value={amount} options={[['many', 'Paljon uutta'], ['few', 'Vähän uutta']]} onChange={(v) => { setAmount(v); setVisit(0); setLater(false); }} />
        <Seg name="mp" value={mp ? 'on' : 'off'} options={[['on', 'Moninpeli (Eero kirjoitti)'], ['off', 'Tavallinen keskustelu']]} onChange={(v) => { setMp(v === 'on'); setVisit(0); setLater(false); }} />
        <button type="button" className="nsa-sim" data-testid="leave" onClick={() => { setLater(true); setVisit((v) => v + 1); }} disabled={later}>
          {later ? 'Palasit: uusi raportti tuli poissa ollessasi' : 'Poistu nyt, uusi raportti tulee, palaa'}
        </button>
        <button type="button" className="nsa-sim" data-testid="restart" onClick={restart}>Alusta paluu</button>
        <span className="nsa-hint">Vieritä, paina keskustelun painikkeita ja kirjoita kenttään: kirjoittaminen on osa nähty-sääntöä.</span>
      </div>
      <div className="nsa-stage">
        <figure className="nsa-col nsa-desk">
          <figcaption>{wide ? 'Työpöytä' : 'Tämä ikkuna'}</figcaption>
          <Shell key={`${key}-${visit}`} dir={direction} scene={scene} memory={`${direction}-${key}`} />
        </figure>
        {wide ? (
          <figure className="nsa-col nsa-phone">
            <figcaption>Puhelin, 390 px (keskustelun sarake)</figcaption>
            <div className="nsa-phonebox" data-testid="frame-phone">
              <StatusBellProvider items={[]}><Conversation key={`${key}-${visit}`} dir={direction} scene={scene} phone memory={`phone-${direction}-${key}`} /></StatusBellProvider>
            </div>
          </figure>
        ) : null}
      </div>
      <section className="nsa-notes">
        <h2>Sama kaikissa suunnissa</h2>
        <ul>
          <li>Erotin on ensimmäisen uuden viestin yläpuolella: agentin vastaus, workerin raportti tai moninpelissä toisen ihmisen viesti. Omat viestisi eivät ole koskaan uutta.</li>
          <li>Erotin tulee vain, jos keskustelussa on jotain, mitä et ole nähnyt. Keskustelu, jonka kävit katsomassa ja jossa ei sen jälkeen tapahtunut mitään, avautuu kuten nyt.</li>
          <li>Selain muistaa, mitä se on näyttänyt sinulle. Toisella laitteella avattuna erotin lasketaan sen laitteen mukaan (katso issuen host-tiedot).</li>
        </ul>
      </section>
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
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : <MemoryRouter>{view}</MemoryRouter>)); }};
const variants = NAMES.map((_, direction) => () => <Page key={direction} direction={direction as Dir} />);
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
