import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import {AccountShelf} from '../../../../web/src/components/Account';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {ContextRing} from '../../../../web/src/components/ContextRing';
import {GitStatusChip} from '../../../../web/src/components/GitStatus';
import {HeaderActivity, NARROW_COLUMN} from '../../../../web/src/components/HeaderLayout';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {ModelChip} from '../../../../web/src/components/ModelChip';
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Menu} from '../../../../web/src/components/Overlays';
import {kindMark} from '../../../../web/src/components/Status';
import {StatusBell, StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {TerminalToggle} from '../../../../web/src/components/TerminalPanel';
import {ViewHeader, ViewSplit} from '../../../../web/src/components/ViewPanel';
import {setPersonalLanguage, useText} from '../../../../web/src/i18n';
import {statusText} from '../../../../web/src/text/status';
import {ACTIONS, type ActionId, AGENT_1, AGENT_2, ALLOC, COMMON, CONTEXT, DIFFERS, DIRECTIONS, FULL, GIT_CLEAN, GIT_DIRTY, LONG_TITLE, MODEL, PANEL_FACTS, PANEL_TITLE, type Place, RAIL_ROWS, RECOMMEND, RULE, SHORT_TITLE, T, USER_1, USER_2, WIDTHS, WORKSPACE} from './text';
import './round.css';

export const title = 'Yläpalkin toiminnot tärkeyden mukaan · kierros 3';
export const check = {
  ready: '.hr-review[data-frames-ready]',
  clicks: [
    ['[data-testid="hr-dirty"]', '[data-testid="hr-guide"]', '[data-testid="hr-work"]', '[data-testid="hr-long"]', '[data-testid="hr-menu"]', '[data-testid="hr-now"]'],
    ['[data-testid="hr-dirty"]', '[data-testid="hr-guide"]', '[data-testid="hr-work"]', '[data-testid="hr-long"]', '[data-testid="hr-menu"]', '[data-testid="hr-now"]'],
    ['[data-testid="hr-dirty"]', '[data-testid="hr-guide"]', '[data-testid="hr-work"]', '[data-testid="hr-long"]', '[data-testid="hr-menu"]', '[data-testid="hr-now"]'],
  ],
};

// proto-wide-header, round 3. Round 1 chose "Toiminnot esiin" (Lukema's two
// rows at every width); round 2 asked where each action lives. The
// maintainer's priorities for this round: Arkistoi and Selitä are the most
// important and must be the easiest to reach; Tiedot and the terminal
// (Paneeli, bash) are used now and then and bash is advanced; there is no
// Tilannekatsaus button (the recap comes into the stream by itself) and no
// Luo uusi otsikko (ADR 0047: the agent titles its own conversation).
//   1 · Sanat       Arkistoi and Selitä as words on the reading row; Tiedot
//                   and Paneeli as icons beside the title.
//   2 · Otsikolla   Arkistoi and Selitä as icons beside the title; Tiedot as
//                   a word on the reading row; Paneeli behind ⋯.
//   3 · Tiivis      only Arkistoi and Selitä visible, beside the title, the
//                   same at every desktop width (narrow columns too);
//                   everything else behind ⋯.
// Widths are round 1's: words from a 760 px column, icons 520–759 px; below
// 520 px directions 1 and 2 and every phone draw the production AgentHeader
// (Lukema) itself. All content is invented.

setPersonalLanguage('fi');
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const SOURCES = {
  commands: async () => ({answered_by: 'running' as const, commands: []}),
  files: async () => ({files: [], matched: 0, truncated: false}),
  workspaceName: WORKSPACE,
} as never;
const SPEECH = {onOpenSettings: noop, deps: {mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error('no stream in a view'); }, now: () => Date.now(), setInterval: (run: () => void, ms: number) => window.setInterval(run, ms), clearInterval: (id: number) => window.clearInterval(id)}} as never;
const REAL_NOW = Date.now();

type Sc = '1600r' | '1280r' | '1000r' | '860r' | '1280p' | '390';
type Dir = 0 | 1 | 2 | 3;
type State = {dirty: boolean; guide: boolean; work: boolean; long: boolean};
type Cfg = State & {theme: 'light' | 'dark'; dir: Dir; sc: Sc};
const FRAME: Cfg | null = window.name.startsWith('hdr:') ? (JSON.parse(window.name.slice(4)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const WIN: Record<Sc, number> = {'1600r': 1600, '1280r': 1280, '1000r': 1000, '860r': 860, '1280p': 1280, '390': 390};
const HEIGHT = (sc: Sc) => (sc === '390' ? 640 : 340);
const RAIL_OPEN = (sc: Sc) => sc !== '390';

// The column limit for words; below it the reading row's actions are icons.
// Width only, never content, so the same width always gives the same header.
const WORDS = 760;

// ---------- Header parts: production components with stand-in state ----------

type Toggles = {guide: boolean; editor: boolean; term: boolean; details: boolean; explain: boolean};

function useHeaderState(s: State) {
  const [toggles, setToggles] = useState<Toggles>({guide: false, editor: false, term: false, details: false, explain: false});
  const [gitOpen, setGitOpen] = useState(false);
  const flip = (k: keyof Toggles) => setToggles((t) => ({...t, [k]: !t[k]}));
  const facts = s.dirty ? GIT_DIRTY : GIT_CLEAN;
  const title = s.long ? LONG_TITLE : SHORT_TITLE;
  const state = s.work ? T.working : T.idle;
  const kind = s.work ? ('working' as const) : ('neutral' as const);
  const layer = <p className="hr-git-layer">{facts.branch} · {s.dirty ? '2 julkaisematonta commitia · 3 muuttunutta tiedostoa' : 'ajan tasalla, ei muutoksia'}</p>;
  return {
    s,
    toggles,
    flip,
    facts,
    title,
    state,
    kind,
    gitOpen,
    setGitOpen,
    layer,
    dot: <HeaderActivity label={state} detail={s.work ? T.workingDetail : undefined} mark={kindMark(kind, false)} kind={kind} />,
    titleRow: (
      <div className="ah-title-row" data-testid="conversation-title">
        <h1 data-testid="workspace-title" title={title}>
          <button type="button" className="ah-title-rename" data-testid="conversation-rename" title={T.menu.rename}>{title}</button>
        </h1>
      </div>
    ),
    workspace: <a className="ah-header-workspace" data-testid="conversation-workspace" href="#workspace" onClick={(e) => e.preventDefault()}>{WORKSPACE}</a>,
    git: (
      <GitStatusChip facts={facts} open={gitOpen} onOpenChange={setGitOpen}>
        {layer}
      </GitStatusChip>
    ),
    ctx: <ContextRing usage={CONTEXT} open={false} onToggle={noop} />,
    model: <ModelChip compact model={MODEL} thinking="medium" />,
    guide: s.guide ? (
      <ControlButton data-testid="guide-toggle" size="row" variant="quiet" className="ah-guide-toggle" aria-label={toggles.guide ? T.guideOn : T.guide} title={T.guide} aria-pressed={toggles.guide} onPress={() => flip('guide')}>
        <Icon name="scroll" /> <span className="ah-guide-toggle-label">{T.guide}</span>
      </ControlButton>
    ) : null,
    editor: (
      <span className="ah-editor-controls">
        <ControlButton data-testid="toggle-editor" size="row" variant="quiet" className={`ah-editor-toggle${toggles.editor ? ' ah-editor-toggle-on' : ''}`} aria-label={T.editor} title={T.editor} aria-pressed={toggles.editor} onPress={() => flip('editor')}>
          <Icon name="editor" />
        </ControlButton>
      </span>
    ),
    term: <TerminalToggle open={toggles.term} count={0} onPress={() => flip('term')} />,
  };
}
type Parts = ReturnType<typeof useHeaderState>;

/** Round 1's piece: from 760 px the chip names the branch, clean too. */
function GitNamed({p}: {p: Parts}) {
  const f = p.facts;
  const counts = [f.ahead ? `↑${f.ahead}` : '', f.dirty_count ? `●${f.dirty_count}` : ''].filter(Boolean).join(' ');
  return (
    <span className="hr-git-named">
      <ControlButton data-testid="git-chip" size="inline" presentation="pill" className="ah-gs-chip hr-git-words" aria-label={`Git: ${f.branch}${counts ? `, ${counts}` : `, ${T.gitClean}`}`} title="Git" aria-expanded={p.gitOpen} onPress={() => p.setGitOpen(!p.gitOpen)}>
        <Icon name="branch" />
        <span className="hr-git-branch">{f.branch}</span>
        {counts ? <span className="hr-git-word" data-dirty>{counts}</span> : null}
      </ControlButton>
    </span>
  );
}

type Item = {id: string; label: string; availability?: {state: 'disabled'; reason: string}; run: () => void};

const ICON: Record<ActionId, IconName> = {guide: 'scroll', editor: 'editor', term: 'terminal', explain: 'explain', details: 'info', rename: 'pencil', archive: 'archive'};
const TOGGLE: Partial<Record<ActionId, keyof Toggles>> = {details: 'details', explain: 'explain', term: 'term', editor: 'editor', guide: 'guide'};

/** One action outside the panel buttons, as an icon beside the title or on the reading row. */
function Act({id, p, at, words}: {id: ActionId; p: Parts; at: 'title' | 'row'; words: boolean}) {
  const toggle = TOGGLE[id];
  const blocked = id === 'archive' && p.s.work ? T.waitTurn : undefined;
  const long = T.long[id] ?? T.menu[id];
  return (
    <ControlButton
      data-testid={`act-${id}`}
      size={at === 'title' ? 'row' : 'inline'}
      variant="quiet"
      className="hr-act"
      data-at={at}
      data-words={words || undefined}
      aria-label={long}
      tooltip={blocked ?? (words ? undefined : long)}
      // As the production rail's archive: disabled, its reason the tooltip.
      isDisabled={!!blocked}
      aria-pressed={toggle ? p.toggles[toggle] : undefined}
      onPress={toggle ? () => p.flip(toggle) : noop}
    >
      <Icon name={ICON[id]} />
      {words ? <span className="hr-act-label">{T.words[id]}</span> : null}
    </ControlButton>
  );
}

/** The ⋯ menu: what the allocation keeps out of the rows. */
function More({dir, p, narrow}: {dir: Dir; p: Parts; narrow: boolean}) {
  const alloc = ALLOC[dir - 1];
  // Lukema's menu order: panels first, then the conversation's own actions.
  const order: ActionId[] = ['guide', 'editor', 'term', 'explain', 'details', 'rename', 'archive'];
  const inMenu = (id: ActionId) => (id === 'guide' ? p.s.guide && narrow : alloc[id] === 'menu');
  const items: Item[] = order.filter(inMenu).map((id) => ({id, label: T.menu[id]})).map((a) => ({
    id: a.id,
    label: a.label,
    ...(a.id === 'archive' && p.s.work ? {availability: {state: 'disabled' as const, reason: T.waitTurn}} : {}),
    run: TOGGLE[a.id] ? () => p.flip(TOGGLE[a.id]!) : noop,
  }));
  return (
    <Menu
      label={T.openMenu}
      trigger={<Icon name="more" />}
      triggerPresentation="icon"
      triggerClassName="ah-header-more hr-more"
      triggerTestId="conversation-menu"
      popoverClassName="ah-header-menu"
      placement="bottom end"
      heading={<p className="ah-header-full-title">{p.title}</p>}
      items={items}
      onAction={(id) => items.find((i) => i.id === id)?.run()}
    />
  );
}

function Details({p}: {p: Parts}) {
  if (!p.toggles.details) return null;
  return (
    <section data-testid="conversation-details" className="ah-details-popover" aria-label={T.menu.details}>
      <h2>{T.menu.details}</h2>
      <dl className="ah-facts">
        {[['Työtila', WORKSPACE], ['Malli', 'Opus 5.5'], ['Ajattelutaso', 'Medium'], ['Aloitettu', 'tänään 10.04']].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd><span>{v}</span></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The width of the conversation column the header sits in. */
function useColumn() {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>('.ah-conversation-frame');
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return width;
}

// Order beside the title and on the reading row: Selitä before Arkistoi, so
// the conversation's end is always the outermost.
const OTHER: ActionId[] = ['details', 'explain', 'archive'];

/** The allocation from a 520 px column; below it and on a phone, the product. */
function ProtoHeader({dir, phone, p}: {dir: Dir; phone: boolean; p: Parts}) {
  const col = useColumn();
  const narrow = col < NARROW_COLUMN;
  // Direction 3 keeps its one form in a narrow desktop column too.
  if (phone || !col || dir === 0 || (narrow && dir !== 3)) return <NowHeader p={p} phone={phone} />;
  const alloc = ALLOC[dir - 1];
  const words = col >= WORDS;
  const beside = OTHER.filter((id) => alloc[id] === 'title');
  const onRow = OTHER.filter((id) => alloc[id] === 'row');
  return (
    <header className="ah-agent-header hr-head" data-dir={dir} data-activity={p.kind} data-column={col} data-form={words ? 'words' : 'icons'}>
      <div className="hr-line hr-top">
        {p.dot}
        {p.titleRow}
        {narrow ? null : p.guide}
        {alloc.editor === 'title' ? p.editor : null}
        {alloc.term === 'title' ? p.term : null}
        {beside.map((id) => <Act key={id} id={id} p={p} at="title" words={false} />)}
        <StatusBell />
        <More dir={dir} p={p} narrow={narrow} />
      </div>
      <div className="hr-line hr-read">
        {p.workspace}
        {words ? <GitNamed p={p} /> : p.git}
        {p.ctx}
        {p.model}
        <span className="hr-grow" />
        <span className="hr-acts" hidden={!onRow.length}>
          {onRow.map((id) => <Act key={id} id={id} p={p} at="row" words={words} />)}
        </span>
      </div>
      <Details p={p} />
    </header>
  );
}

// ---------- The production header (Lukema) ----------

function NowHeader({p, phone}: {p: Parts; phone: boolean}) {
  return (
    <AgentHeader
      title={p.title}
      workspaceLabel={WORKSPACE}
      workspaceHref={`/workspaces/${WORKSPACE}`}
      activityLabel={p.state}
      activityDetail={p.s.work ? T.workingDetail : undefined}
      activityKind={p.kind}
      controlLabel=""
      detailsExpanded={p.toggles.details}
      onToggleDetails={() => p.flip('details')}
      settings={{model: MODEL, thinking: 'medium'}}
      gitStatus={p.git}
      contextIndicator={p.ctx}
      modelPicker={p.model}
      guideControl={p.guide ?? undefined}
      editorControl={p.editor}
      terminal={p.term}
      rename={{availability: {state: 'enabled'}, onSave: async () => {}}}
      archive={{state: 'active', eligible: !p.s.work, busy: false, onArchive: noop, onRestore: noop}}
      key={phone ? 'phone' : 'desk'}
    />
  );
}

// ---------- The conversation, the panel and the rail ----------

function Thread() {
  const pairs = [[USER_1, AGENT_1], [USER_2, AGENT_2]];
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={pairs.flatMap(([q, a], n) => [
        {id: `q${n}`, kind: 'user' as const, content: <UserMessage sourceText={q} onCopy={noop} time={`10.${10 + n * 6}`}><Markdown text={q} /></UserMessage>},
        {id: `a${n}`, kind: 'assistant' as const, content: <AssistantMessage streamState="complete" time={`10.${12 + n * 6}`} onCopy={noop}><Markdown text={a} /></AssistantMessage>},
      ])}
    />
  );
}

function Rail({collapsed, title}: {collapsed: boolean; title: string}) {
  const status = useText(statusText);
  const rows: AgentNavModel[] = RAIL_ROWS.map((r, i) => ({
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title ?? title,
    workspaceId: r.ws,
    workspaceName: r.ws,
    changedAt: REAL_NOW - (i + 1) * 17 * 60_000,
    selected: r.selected,
    detail: `${r.ws} · Odottaa`,
    controlLabel: '',
    activityLabel: 'Odottaa',
    activity: 'waiting' as const,
  }));
  return (
    <WorkspaceRail
      collapsed={collapsed}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary={String(rows.length)}
      listState="ready"
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: '/', onOpen: noop}, filter: false}}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{name: 'Aino Testaaja', email: '', avatar_url: ''}} onSettings={noop} onLogout={noop} />}
      now={collapsed ? null : <NowSections yours={[]} running={rows} />}
    />
  );
}

function Panel() {
  return (
    <section className="ah-view-pane" aria-label={PANEL_TITLE} data-testid="view-panel">
      <ViewHeader title={PANEL_TITLE} facts={PANEL_FACTS} expanded={false} onToggleExpanded={noop} onClose={noop} />
      <div className="ah-view-frame hr-panel-body">
        <h3>Kylpyhuone ja sauna · kolme tarjousta</h3>
        <div className="hr-bars">
          {[['Laattapojat', 92, '18 400 €'], ['Kylpyhuonekeskus', 84, '16 900 €'], ['Remonttiässä', 100, '19 950 €']].map(([k, v, e]) => (
            <p key={k}><span>{k}</span><i style={{width: `${v}%`}} /><b>{e}</b></p>
          ))}
        </div>
      </div>
    </section>
  );
}

function FrameApp({cfg}: {cfg: Cfg}) {
  const p = useHeaderState(cfg);
  const phone = cfg.sc === '390';
  const panel = cfg.sc === '1280p';
  const conversation = (
    <ConversationFrame>
      <ProtoHeader dir={cfg.dir} phone={phone} p={p} />
      <ConversationStream>
        <Thread />
      </ConversationStream>
      <Composer
        value=""
        onChange={noop}
        activity={cfg.work ? 'working' : 'idle'}
        selectedWorkingMode="steer"
        onModeChange={noop}
        onSendNow={noop}
        onSteer={noop}
        onFollowUp={noop}
        onInterrupt={noop}
        sources={SOURCES}
        csrf="proto"
        speech={SPEECH}
        modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
      />
    </ConversationFrame>
  );
  const width = WIN[cfg.sc];
  // The production split: half the window, but the conversation keeps 360.
  const [total, setTotal] = useState(width - 340);
  useLayoutEffect(() => {
    const m = document.getElementById('main');
    if (m) setTotal(m.clientWidth);
  }, []);
  const panelWidth = Math.max(320, total - 360);
  const main = panel ? (
    <ViewSplit open expanded={false} width={panelWidth} min={320} max={Math.max(320, total - 360)} panel={<Panel />} onResize={noop} onReset={noop} onShowConversation={noop}>
      {conversation}
    </ViewSplit>
  ) : (
    conversation
  );
  useEffect(() => {
    parent.postMessage({hdr: 'ready', name: window.name}, '*');
  }, []);
  // The review page asks every frame to open its ⋯ menu at once.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.hdr !== 'open') return;
      document.querySelector<HTMLElement>('[data-testid="conversation-menu"]')?.click();
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return (
    <MemoryRouter initialEntries={['/c/k1']}>
      <StatusBellProvider items={[]}>
        <div className="hr-frame" data-dir={cfg.dir} data-sc={cfg.sc}>
          <AppShell mobileTitle={p.title} rail={<Rail collapsed={!RAIL_OPEN(cfg.sc) && !phone} title={p.title} />} main={main} />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- The review page ----------

let SRC = '';
function frameSource(theme: string) {
  if (!SRC) {
    const css = Array.from(document.head.querySelectorAll('style')).map((s) => s.textContent).join('\n');
    SRC = `<!doctype html><html lang="fi" data-theme="__THEME__"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF_JS.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
  }
  return SRC.replace('__THEME__', theme);
}

function Frame({cfg, label}: {cfg: Cfg; label: string}) {
  const w = WIN[cfg.sc];
  const h = HEIGHT(cfg.sc);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [name] = useState(() => `hdr:${JSON.stringify(cfg)}`);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);
  return (
    <figure className="hr-figure" data-sc={cfg.sc} data-testid={`fig-${cfg.sc}`}>
      <figcaption>{label}</figcaption>
      <div className="hr-box" ref={box} style={{height: h * scale, maxWidth: w}}>
        {scale ? <iframe name={name} srcDoc={frameSource(cfg.theme)} title={label} width={w} height={h} style={{transform: `scale(${scale})`}} /> : null}
      </div>
    </figure>
  );
}

const SCS: Sc[] = ['1280r', '1600r', '1000r', '860r', '1280p', '390'];

function Seg({label, value, set, a, b, ids}: {label: string; value: boolean; set: (v: boolean) => void; a: string; b: string; ids: [string, string]}) {
  return (
    <span className="hr-group" role="group" aria-label={label}>
      {label}{' '}
      <span className="hr-seg">
        <button type="button" data-testid={ids[0]} aria-pressed={!value} onClick={() => set(false)}>{a}</button>
        <button type="button" data-testid={ids[1]} aria-pressed={value} onClick={() => set(true)}>{b}</button>
      </span>
    </span>
  );
}

/** Every allocation side by side; the shown one is marked. */
function AllocTable({v}: {v: number}) {
  return (
    <div className="hr-table-wrap">
      <table className="hr-table" data-testid="alloc-table">
        <thead>
          <tr>
            <th scope="col">{T.tableAction}</th>
            <th scope="col">Nykyinen</th>
            {FULL.map((f, i) => (
              <th scope="col" key={f} data-current={i === v || undefined}>{f}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ACTIONS.map((a) => (
            <tr key={a.id}>
              <th scope="row">
                {a.name}
                {a.note ? <small> ({a.note})</small> : null}
              </th>
              <td data-current={v === -1 || undefined} data-place={NOW_PLACE[a.id]}>{T.places[NOW_PLACE[a.id]]}</td>
              {ALLOC.map((al, i) => (
                <td key={i} data-current={i === v || undefined} data-place={al[a.id]}>{T.places[al[a.id]]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const NOW_PLACE: Record<ActionId, Place> = {guide: 'title', editor: 'title', term: 'title', explain: 'menu', details: 'menu', rename: 'menu', archive: 'menu'};

function ReviewApp({v}: {v: number}) {
  const [theme] = useState(() => initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [now, setNowRaw] = useState(false);
  const [st, setSt] = useState<State>({dirty: false, guide: false, work: false, long: false});
  const [ready, setReady] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = 'fi';
  }, [theme]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.hdr === 'ready') setReady((s) => new Set(s).add(String(e.data.name)));
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  const reset = () => { setReady(new Set()); setMenu(false); };
  const setNow = (x: boolean) => { setNowRaw(x); reset(); };
  const put = (k: keyof State) => (x: boolean) => { setSt((s) => ({...s, [k]: x})); reset(); };
  const dir = (now ? 0 : v + 1) as Dir;
  const openMenus = () => {
    setMenu(true);
    for (const f of Array.from(document.querySelectorAll<HTMLIFrameElement>('.hr-box iframe'))) f.contentWindow?.postMessage({hdr: 'open'}, '*');
  };
  const relaunch = (next: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', next);
    q.set('v', String(v + 1));
    location.search = q.toString();
  };
  return (
    <div className="hr-review" data-direction={v} data-frames-ready={ready.size >= SCS.length || undefined}>
      <header className="hr-bar">
        <strong className="hr-title">{T.title}</strong>
        <ul className="hr-differs" data-testid="differs">
          {DIFFERS.map((d, i) => (
            <li key={d} data-current={(!now && i === v) || undefined}><strong>{FULL[i]}:</strong> {d}</li>
          ))}
        </ul>
        {now ? <p className="hr-decides" data-testid="decides">Näkyvissä nyt Nykyinen yläpalkki (Lukema) samoissa tilanteissa vertailua varten: otsikon vieressä Opas, Rinnakkain ja Paneeli, kaikki muu ⋯:ssa. Uusi otsikko ja Tilannekatsaus on poistettu siitäkin.</p> : <p className="hr-rule" data-testid="rule">{RULE[v]}</p>}
        <AllocTable v={now ? -1 : v} />
        <p className="hr-onetap">{now ? COMMON : <>{WIDTHS[v]} {COMMON}</>}</p>
        <div className="hr-controls">
          <Seg label={T.show} value={now} set={setNow} a={T.proposal} b={T.now} ids={['hr-prop', 'hr-now']} />
          <Seg label="Opas" value={st.guide} set={put('guide')} a="Ei opasta" b="Opas" ids={['hr-noguide', 'hr-guide']} />
          <Seg label="Git" value={st.dirty} set={put('dirty')} a="Puhdas" b="Muutoksia" ids={['hr-clean', 'hr-dirty']} />
          <Seg label="Vuoro" value={st.work} set={put('work')} a="Odottaa" b="Käynnissä" ids={['hr-idle', 'hr-work']} />
          <Seg label="Otsikko" value={st.long} set={put('long')} a="Lyhyt" b="Pitkä" ids={['hr-short', 'hr-long']} />
          <button type="button" className="hr-open" data-testid="hr-menu" aria-pressed={menu} onClick={openMenus}>Avaa ⋯-valikot</button>
          <label>
            {T.theme}{' '}
            <select data-testid="hr-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
        </div>
        <p className="hr-recommend" data-testid="recommend">{RECOMMEND}</p>
      </header>
      <main className="hr-page" key={`${dir}-${theme}-${st.dirty}-${st.guide}-${st.work}-${st.long}`}>
        {SCS.map((sc) => (
          <Frame key={sc} cfg={{theme, dir, sc, ...st}} label={T.scenes[sc]} />
        ))}
      </main>
    </div>
  );
}

// Host stand-in: only what the production shell asks for.
const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/server') return json({schema_version: 1, name: 'Habitat', administrator: false, version: '0.0.0-proto'});
  return new Response('', {status: 404});
};

const root = createRoot(document.getElementById('root')!);
if (FRAME) {
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.lang = 'fi';
  root.render(<FrameApp cfg={FRAME} />);
} else {
  const params = new URLSearchParams(location.search);
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === '' ? null : view));
    },
  };
  const variants = DIRECTIONS.map((_, v) => () => <ReviewApp key={v} v={v} />);
  const picker = document.createElement('nav');
  picker.className = 'proto-picker';
  picker.setAttribute('aria-label', 'Prototype variants');
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(DIRECTIONS.length - 1, Number(params.get('v') ?? 1) - 1 || 0));
  DIRECTIONS.forEach((n, i) => {
    const button = document.createElement('button');
    button.className = 'proto-picker-item';
    button.textContent = n;
    if (i === startAt) {
      button.setAttribute('data-active', '');
      button.setAttribute('aria-current', 'true');
    }
    picker.append(button);
  });
  document.body.append(picker);
  new Function('stage', 'variants', pickerSource)(stageSink, variants);
}
