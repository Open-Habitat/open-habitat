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
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Button} from '../../../../web/src/components/Primitives';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {type Away, AXIS, BACK_AT, BEFORE, CONVO, countWord, type Dir, type Item, LATER, LEFT_AT, LINES, LONG, NAMES, OWNER, RECOMMEND, SHORT, SINCE, SPOT, WS} from './text';
import './round.css';

export const title = 'Uutta, kun olit poissa · kierros 2: olit vierittänyt ylös';
export const check = {
  ready: '[data-testid="frame-main"] [data-testid="since-away"]',
  clicks: [
    ['[data-testid="frame-main"] [data-testid="nsa-to-new"]', '[data-testid="frame-main"] [data-testid="nsa-next"]', '[data-testid="away-short"]', '[data-testid="frame-main"] [data-testid="nsa-to-new"]', '[data-testid="leave"]'],
    ['[data-testid="frame-main"] [data-testid="nsa-back"]', '[data-testid="frame-main"] [data-testid="nsa-to-new"]', '[data-testid="away-short"]', '[data-testid="frame-main"] [data-testid="nsa-back"]', '[data-testid="leave"]'],
    ['[data-testid="frame-main"] [data-testid="since-back"]', '[data-testid="frame-main"] [data-testid="nsa-to-new"]', '[data-testid="away-short"]', '[data-testid="frame-main"] [data-testid="nsa-to-new"]', '[data-testid="leave"]'],
  ],
};

// proto-new-since-away, round 2 (10.12.2026). Round 1 chose Lukukohta
// (seen = a message's end stayed in view; unread edge; the divider counts
// down; "Seuraava lukematon"). This round is the open case: the person had
// scrolled up to read older content when they left, and new content arrived.
//   1 Paikallaan     reopen exactly at the old reading spot; a bottom pill
//                    "Uutta alempana" takes them to the divider.
//   2 Uuteen         open as Lukukohta (divider, or the end if the new fits);
//                    a top pill takes them back to the old spot.
//   3 Tauon mukaan   a short break (< 15 min) opens as 1, a long one as 2;
//                    the old spot is marked in the thread and the divider
//                    links to it.
// The page draws production layouts in boxes (no iframes: the page must open
// as one self-contained Habitat view), the desktop shell beside a 390 px
// conversation column. At a phone-wide window the shell itself is the phone.
setPersonalLanguage('fi');

const params = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1));
const noop = () => {};
// A message counts as seen once its end has stayed in view this long (round 1).
const DWELL = 900;
const PHONE = '(max-width: 800px)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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

type Scene = {away: Away; visit: number; later: boolean};
/** Where the person was reading: the topmost message in view and how far
 * its top was above the stream's top edge; 'end' when at the bottom. */
type Spot = {id: string; offset: number} | 'end';

function storyItems(s: Scene): Item[] {
  return [...BEFORE, ...(s.away === 'short' ? SHORT : LONG), ...(s.later ? [LATER] : [])];
}

// ---------- One conversation view (desktop shell or phone column) ----------

function Thread({items, divider, unread, label, mark, onBack}: {
  items: Item[]; divider?: string; unread: Set<string>; label: string;
  mark?: {id: string; time: string}; onBack?: () => void;
}) {
  return (
    <ConversationTimeline state="ready" onJumpToLatest={noop} showJumpToLatest={false} emptyLabel={null}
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
              ) : (
                <AgentLetter direction="in" messageId={i.id} peerId={i.workerId} peerTitle={i.worker} peerWorkspace={WS} text={i.text} />
              )}
            </div>
          ),
        };
        const rows: {id: string; kind?: string; content: ReactNode}[] = [];
        if (mark && i.id === mark.id) rows.push({
          id: 'read-mark', kind: undefined,
          content: <div className="nsa-mark" data-testid="read-mark">Tässä luit, kun lähdit</div>,
        });
        if (i.id === divider) rows.push({
          id: 'since', kind: undefined,
          content: (
            <div className="nsa-since" data-testid="since-away" role="separator" aria-label={label}>
              <span>{label}</span>
              {onBack ? <Button size="inline" variant="quiet" trailingIcon="up" data-testid="since-back" label="Luit ylempänä" onPress={onBack} /> : null}
            </div>
          ),
        });
        rows.push(row);
        return rows;
      })} />
  );
}

type Geo = {dividerBelow: boolean; spotOut: boolean; atBottom: boolean};

/** What one view remembers between visits, as the browser would: what it
 * has shown, the person's own messages and where they were reading. Each
 * return mounts the conversation afresh, as opening it does. */
type Memory = {seen: Set<string>; mine: Item[]; spot: Spot};
const memories = new Map<string, Memory>();
function memoryFor(key: string) {
  let m = memories.get(key);
  if (!m) memories.set(key, (m = {seen: new Set(BEFORE.map((i) => i.id)), mine: [], spot: {id: SPOT.id, offset: SPOT.offset}}));
  return m;
}

function Conversation({dir, scene, phone, memory, onSeen}: {dir: Dir; scene: Scene; phone: boolean; memory: string; onSeen?: (n: number) => void}) {
  const stream = useRef<HTMLElement | null>(null);
  const story = storyItems(scene);
  const mem = memoryFor(memory);
  const [mine, setMine] = useState<Item[]>(mem.mine);
  const items = [...story, ...mine];
  const [seen, setSeen] = useState<Set<string>>(mem.seen);
  const [spot] = useState<Spot>(mem.spot);
  const [divider] = useState<{id?: string; total: number}>(() => {
    const firstNew = story.find((i) => !seen.has(i.id));
    return {id: firstNew?.id, total: story.filter((i) => !seen.has(i.id)).length};
  });
  // Where it opens: in place when the direction keeps the reading spot (or
  // nothing is new); otherwise as Lukukohta.
  const [inPlace] = useState(() => spot !== 'end' && (!divider.id || dir === 0 || (dir === 2 && scene.away === 'short')));
  const spotItem = spot !== 'end' ? items.find((i) => i.id === spot.id) : undefined;
  const [written, setWritten] = useState(false);
  const [backUsed, setBackUsed] = useState(false);
  const [draft, setDraft] = useState('');
  const [geo, setGeo] = useState<Geo>({dividerBelow: false, spotOut: false, atBottom: true});
  const inView = useRef(new Map<string, number>());
  const dwell = useRef(0);
  const placed = useRef(false);
  // The opening placement repeats while layout settles, never after the
  // person has scrolled or pressed a jump.
  const moved = useRef(false);

  useEffect(() => { mem.seen = seen; mem.mine = mine; });

  const keepsSpot = !!spotItem && !inPlace && !!divider.id && !written;
  const mark = dir === 2 && keepsSpot ? {id: spotItem!.id, time: spotItem!.time} : undefined;
  const unreadIds = new Set(story.filter((i) => !seen.has(i.id)).map((i) => i.id));
  const left = unreadIds.size;
  const label = !divider.id ? '' : `${SINCE} · ${left ? `${left}/${divider.total} lukematta` : `${countWord(divider.total)}, luettu`}`;

  const box = () => stream.current?.getBoundingClientRect();

  const measure = useCallback(() => {
    const el = stream.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const tops = Array.from(el.querySelectorAll<HTMLElement>('[data-item]'));
    const sinceEl = el.querySelector<HTMLElement>('[data-testid="since-away"]');
    const spotEl = spot !== 'end' ? el.querySelector<HTMLElement>(`[data-item="${spot.id}"]`) : null;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
    const s = spotEl?.getBoundingClientRect();
    const next: Geo = {
      dividerBelow: !!sinceEl && sinceEl.getBoundingClientRect().top > b.bottom - 24,
      spotOut: !!s && (s.bottom < b.top + 24 || s.top > b.bottom - 24),
      atBottom,
    };
    setGeo((g) => (g.dividerBelow === next.dividerBelow && g.spotOut === next.spotOut && g.atBottom === next.atBottom ? g : next));
    // Remember where the person is reading, for the next return.
    if (placed.current) {
      const top = tops.find((t) => t.getBoundingClientRect().bottom > b.top + 1);
      mem.spot = atBottom || !top ? 'end' : {id: top.dataset.item!, offset: b.top - top.getBoundingClientRect().top};
    }
    // Lukukohta: seen once its end has stayed in view for DWELL; scrolled
    // past upwards counts as read.
    const now = performance.now();
    const visible: string[] = [];
    const past: string[] = [];
    for (const t of tops) {
      const r = t.getBoundingClientRect();
      if (r.bottom <= b.top) past.push(t.dataset.item!);
      else if (r.bottom <= b.bottom + 1) visible.push(t.dataset.item!);
    }
    for (const id of inView.current.keys()) if (!visible.includes(id)) inView.current.delete(id);
    const ready = [...past];
    for (const id of visible) {
      const since = inView.current.get(id) ?? now;
      inView.current.set(id, since);
      if (now - since >= DWELL) ready.push(id);
    }
    setSeen((cur) => (ready.every((id) => cur.has(id)) ? cur : new Set([...cur, ...ready])));
    clearTimeout(dwell.current);
    if (visible.some((id) => !ready.includes(id))) dwell.current = window.setTimeout(() => measureRef.current(), DWELL + 20);
  }, [spot]);

  const measureRef = useRef(measure);
  measureRef.current = measure;
  useEffect(() => () => clearTimeout(dwell.current), []);

  const scrollTo = (top: number, smooth = false) => {
    if (placed.current) moved.current = true;
    stream.current?.scrollTo({top, behavior: smooth && !reduced() ? 'smooth' : 'auto'});
  };
  const topOf = (sel: string, pad = 8) => {
    const el = stream.current;
    const t = el?.querySelector<HTMLElement>(sel);
    return el && t ? el.scrollTop + t.getBoundingClientRect().top - el.getBoundingClientRect().top - pad : 0;
  };
  const toSpot = (smooth = false) => {
    if (spot === 'end') return;
    if (mark) return scrollTo(topOf('[data-testid="read-mark"]'), smooth);
    scrollTo(topOf(`[data-item="${spot.id}"]`, 0) + spot.offset, smooth);
  };
  const toDivider = () => scrollTo(topOf('[data-testid="since-away"]'), true);

  // Where the conversation opens on each visit.
  useLayoutEffect(() => {
    const el0 = stream.current;
    const mark = () => { moved.current = true; };
    for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) el0?.addEventListener(e, mark, {passive: true});
    const place = () => {
      const el = stream.current;
      if (!el || moved.current) return;
      placed.current = false;
      if (inPlace) toSpot();
      else if (!divider.id) scrollTo(el.scrollHeight);
      else {
        const at = topOf('[data-testid="since-away"]');
        scrollTo(el.scrollHeight - at <= el.clientHeight ? el.scrollHeight : at);
      }
      placed.current = true;
      measure();
    };
    place();
    const id = requestAnimationFrame(place);
    const late = window.setTimeout(place, 350);
    return () => {
      cancelAnimationFrame(id); clearTimeout(late);
      for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) el0?.removeEventListener(e, mark);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { onSeen?.(left); }, [left, onSeen]);

  const send = (t?: string) => {
    const text = (t ?? draft).trim();
    if (!text) return;
    setMine((m) => [...m, {k: 'me', id: `me${m.length}`, time: BACK_AT[scene.away], text}]);
    setDraft('');
    setWritten(true);
    // Writing means you are caught up (round 1): everything counts as seen.
    setSeen(new Set(items.map((i) => i.id)));
    requestAnimationFrame(() => { const el = stream.current; if (el) scrollTo(el.scrollHeight); measure(); });
  };

  const nextUnread = () => {
    const el = stream.current;
    const b = box();
    if (!el || !b) return;
    const target = Array.from(el.querySelectorAll<HTMLElement>('.nsa-unread')).find((t) => t.getBoundingClientRect().bottom > b.bottom + 1);
    if (target) scrollTo(el.scrollTop + target.getBoundingClientRect().top - b.top - 8, true);
  };

  const showBack = dir === 1 && keepsSpot && !backUsed && geo.spotOut;
  const showToNew = !!divider.id && geo.dividerBelow && left > 0;
  const showNext = !showToNew && left > 0 && !geo.atBottom;

  return (
    <ConversationFrame className={phone ? 'nsa-phone-frame' : undefined}>
      <AgentHeader title={CONVO} workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
      {showBack ? (
        <div className="nsa-top">
          <Button size="row" variant="secondary" presentation="floating" trailingIcon="up" data-testid="nsa-back"
            label={`Takaisin kohtaan, jota luit · klo ${spotItem!.time}`} onPress={() => { setBackUsed(true); toSpot(true); }} />
        </div>
      ) : null}
      <ConversationStream streamRef={(el) => { stream.current = el; }} onScroll={measure}>
        <Thread items={items} divider={divider.id} unread={unreadIds} label={label} mark={mark}
          onBack={mark ? () => toSpot(true) : undefined} />
      </ConversationStream>
      {showToNew ? (
        <ConversationFloatingAction>
          <Button size="row" variant="secondary" presentation="floating" trailingIcon="down" data-testid="nsa-to-new"
            label={`Uutta alempana · ${countWord(left)}`} onPress={toDivider} />
        </ConversationFloatingAction>
      ) : showNext ? (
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
      detail: unread ? `${unread} uutta` : 'Kaikki luettu', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: Date.now() - 19 * 60_000, selected: true},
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
        <AppShell mobileTitle={CONVO} rail={<Rail unread={unread} />}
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

// Each time a direction is opened from the picker it starts from the story's
// beginning: the views remember only within one opening.
let openings = 0;

function Page({direction}: {direction: Dir}) {
  const [opening] = useState(() => ++openings);
  const [theme, setTheme] = useState(reviewTheme);
  const [away, setAway] = useState<Away>('long');
  const [gen, setGen] = useState(0);
  const [visit, setVisit] = useState(0);
  const [later, setLater] = useState(false);
  const wide = useMedia('(min-width: 1180px)');
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  const scene: Scene = {away, visit, later};
  const key = `${opening}-${gen}-${away}`;
  return (
    <div className="nsa-review" data-direction={direction + 1}>
      <header className="nsa-bar">
        <strong>{title}</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="nsa-state">Simuloitu: ei verkkoa, kaikki keksittyä. Aino vieritti ylös katsomaan sarakkeita (klo {SPOT.time}) ja lähti klo {LEFT_AT} niin.</span>
        <ol className="nsa-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="nsa-axis">{AXIS}</p>
        <p className="nsa-recommend">{RECOMMEND}</p>
      </header>
      <div className="nsa-controls">
        <Seg name="away" value={away} options={[['long', `Pitkä poissaolo · palaa klo ${BACK_AT.long}, ${countWord(LONG.length)}`], ['short', `Hetken muualla · palaa klo ${BACK_AT.short}, ${countWord(SHORT.length)}`]]}
          onChange={(v) => { setAway(v); setVisit(0); setLater(false); }} />
        <button type="button" className="nsa-sim" data-testid="leave" onClick={() => { setLater(true); setVisit((v) => v + 1); }} disabled={later}>
          {later ? 'Palasit: uusi raportti tuli poissa ollessasi' : 'Poistu tästä kohdasta, uusi raportti tulee, palaa'}
        </button>
        <button type="button" className="nsa-sim" data-testid="restart" onClick={() => { setGen((g) => g + 1); setVisit(0); setLater(false); }}>Alusta paluu</button>
        <span className="nsa-hint">Vieritä mihin tahansa ja paina Poistu: paluu muistaa kohdan. Jos olit lopussa, kaikki suunnat avautuvat kuten kierroksen 1 Lukukohta.</span>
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
          <li>Erotin on ensimmäisen näkemättömän viestin yläpuolella. Vanhan lukeminen ei siirrä sitä: mitä luit ylempänä, oli jo nähty.</li>
          <li>Erotin laskee lukemattomat ja pysyy käynnin ajan; lukemattomilla on reunaviiva. Kirjoittaminen kuittaa kaiken ja vie loppuun.</li>
          <li>Jos olit lopussa, kun lähdit, tämä kierros ei muuta mitään: avautuu loppuun, jos uusi mahtuu, muuten erottimeen.</li>
          <li>Jos mitään uutta ei tullut, keskustelu avautuu siihen kohtaan, jota luit.</li>
          <li>Selain muistaa lukukohdan keskustelukohtaisesti; työpöytä ja puhelin muistavat kumpikin omansa.</li>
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
