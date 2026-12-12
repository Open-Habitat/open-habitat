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
import {HeaderActivity} from '../../../../web/src/components/HeaderShortening';
import {Icon, type IconName} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {ModelChip} from '../../../../web/src/components/ModelChip';
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {Menu} from '../../../../web/src/components/Overlays';
import {PhoneHeaderFacts, usePhoneHeaderReadout} from '../../../../web/src/components/PhoneHeaderFacts';
import {kindMark} from '../../../../web/src/components/Status';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {TerminalToggle} from '../../../../web/src/components/TerminalPanel';
import {ViewHeader, ViewSplit} from '../../../../web/src/components/ViewPanel';
import {liveText, setPersonalLanguage, useText} from '../../../../web/src/i18n';
import {statusText} from '../../../../web/src/text/status';
import {CONTEXT, DECIDES, DIRECTIONS, FULL, GIT, MODEL, ONE_TAP, PANEL_FACTS, PANEL_TITLE, RAIL_ROWS, RECOMMEND, T, TITLE, USER_1, USER_2, AGENT_1, AGENT_2, WORKSPACE} from './text';
import './round.css';

export const title = 'Keskustelun yläpalkki ahtaassa tilassa · kierros 1';
export const check = {
  ready: '.hr-review[data-frames-ready]',
  clicks: [
    ['[data-testid="hr-now"]', '[data-testid="hr-prop"]'],
    ['[data-testid="hr-now"]', '[data-testid="hr-prop"]'],
    ['[data-testid="hr-now"]', '[data-testid="hr-prop"]'],
    ['[data-testid="hr-now"]', '[data-testid="hr-prop"]'],
  ],
};

// proto-header-crowding, round 1 (audit findings D2, D3, D6). The conversation
// header carries up to ten controls, so the title collapses beside an open
// panel or with the rail open, and phone targets are small. The axis: where
// the header's secondary actions live.
//   1 · Toinen rivi   always two rows: identity above, tools and readings below.
//   2 · Valikko       one row: title, state, three panel buttons; the rest in ⋯.
//   3 · Kentän luona  panel buttons and the context ring move above the field.
//   4 · Lukemarivi    the phone header at every width: a readout under the title.
// Direction 0 is the production header, for comparison. Every frame is the
// production shell (rail, split, header parts, composer) at a real width in a
// same-document srcdoc frame, so the production media queries answer for that
// width. All content is invented.

setPersonalLanguage('fi');
const noop = () => {};
const pending = () => new Promise<never>(() => {});
// The composer's aids row (Komennot, Tiedosto, mic) as the product draws it.
const SOURCES = {
  commands: async () => ({answered_by: 'running' as const, commands: []}),
  files: async () => ({files: [], matched: 0, truncated: false}),
  workspaceName: WORKSPACE,
} as never;
const SPEECH = {onOpenSettings: noop, deps: {mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error('no stream in a view'); }, now: () => Date.now(), setInterval: (run: () => void, ms: number) => window.setInterval(run, ms), clearInterval: (id: number) => window.clearInterval(id)}} as never;
const REAL_NOW = Date.now();

type Sc = '1600' | '1280' | '1000' | '390';
type Dir = 0 | 1 | 2 | 3 | 4;
type Cfg = {theme: 'light' | 'dark'; dir: Dir; sc: Sc; work?: boolean};
const FRAME: Cfg | null = window.name.startsWith('hdr:') ? (JSON.parse(window.name.slice(4)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const SIZE: Record<Sc, {w: number; h: number}> = {'1600': {w: 1600, h: 620}, '1280': {w: 1280, h: 620}, '1000': {w: 1000, h: 620}, '390': {w: 390, h: 760}};

// ---------- Header parts: production components with stand-in state ----------

type Toggles = {guide: boolean; editor: boolean; term: boolean; explain: boolean};
type Parts = {
  dot: ReactNode;
  title: ReactNode;
  workspace: ReactNode;
  git: ReactNode;
  ctx: ReactNode;
  model: ReactNode;
  guide: (label: boolean) => ReactNode;
  editor: ReactNode;
  term: ReactNode;
  explain: ReactNode;
  details: ReactNode;
  toggles: Toggles;
  flip: (k: keyof Toggles) => void;
};

function useParts(): Parts {
  const [toggles, setToggles] = useState<Toggles>({guide: false, editor: false, term: false, explain: false});
  const [gitOpen, setGitOpen] = useState(false);
  const flip = (k: keyof Toggles) => setToggles((t) => ({...t, [k]: !t[k]}));
  return {
    toggles,
    flip,
    dot: <HeaderActivity label={T.state} mark={kindMark('neutral', false)} kind="neutral" />,
    title: (
      <div className="ah-title-row" data-testid="conversation-title">
        <h1 data-testid="workspace-title" title={TITLE}>
          <button type="button" className="ah-title-rename" data-testid="conversation-rename" title={T.menuRename}>{TITLE}</button>
        </h1>
      </div>
    ),
    workspace: <a className="ah-header-workspace" data-testid="conversation-workspace" href="#workspace" onClick={(e) => e.preventDefault()}>{WORKSPACE}</a>,
    git: (
      <GitStatusChip facts={GIT} open={gitOpen} onOpenChange={setGitOpen}>
        <p className="hr-git-layer">{GIT.branch} · 2 julkaisematonta commitia · 3 muuttunutta tiedostoa</p>
      </GitStatusChip>
    ),
    ctx: <ContextRing usage={CONTEXT} open={false} onToggle={noop} />,
    model: <ModelChip compact model={MODEL} thinking="medium" />,
    guide: (label) => (
      <ControlButton data-testid="guide-toggle" size="row" variant="quiet" className="ah-guide-toggle" aria-label={toggles.guide ? T.guideOn : T.guide} title={T.guide} aria-pressed={toggles.guide} onPress={() => flip('guide')}>
        <Icon name="scroll" />{label ? <> <span className="ah-guide-toggle-label">{T.guide}</span></> : null}
      </ControlButton>
    ),
    editor: (
      <span className="ah-editor-controls">
        <ControlButton data-testid="toggle-editor" size="row" variant="quiet" className={`ah-editor-toggle${toggles.editor ? ' ah-editor-toggle-on' : ''}`} aria-label={T.editor} title={T.editor} aria-pressed={toggles.editor} onPress={() => flip('editor')}>
          <Icon name="editor" />
        </ControlButton>
      </span>
    ),
    term: <TerminalToggle open={toggles.term} count={0} onPress={() => flip('term')} />,
    explain: (
      <ControlButton data-testid="explain-toggle" size="row" variant="quiet" className="ah-topbar-icon ah-explain-toggle" aria-label={T.explain} title={T.explain} aria-pressed={toggles.explain} onPress={() => flip('explain')}>
        <Icon name="explain" />
      </ControlButton>
    ),
    details: (
      <ControlButton data-testid="workspace-details" size="row" variant="quiet" className="ah-details-toggle ah-topbar-icon" aria-label={T.details} title={T.details}>
        <Icon name="info" />
      </ControlButton>
    ),
  };
}

type Item = {id: string; label: string; description?: string; run: () => void};
const mi = (id: string, label: string, description?: string, run: () => void = noop): Item => ({id, label, description, run});
const GIT_SUMMARY = `${GIT.branch} ↑${GIT.ahead} ●${GIT.dirty_count}`;
const CTX_SUMMARY = '71 % täynnä · lähellä tiivistystä';
const MODEL_SUMMARY = 'Opus 5.5 · ajattelutaso Medium';

/** The ⋯ menu: what each direction keeps out of the row. */
function menuItems(dir: Dir, phone: boolean, narrow: boolean, p: Parts): Item[] {
  const toggles = [
    mi('guide', 'Opas', undefined, () => p.flip('guide')),
    mi('editor', 'Editori rinnalle', undefined, () => p.flip('editor')),
    mi('terminal', 'Pääte', undefined, () => p.flip('term')),
  ];
  const facts = [mi('workspace', T.menuWorkspace, WORKSPACE), mi('git', 'Git', GIT_SUMMARY), mi('context', 'Konteksti', CTX_SUMMARY), mi('model', 'Malli', MODEL_SUMMARY)];
  const acts = [mi('rename', T.menuRename), mi('retitle', T.menuRetitle), mi('recap', T.menuRecap), mi('archive', T.menuArchive)];
  const explain = mi('explain', T.menuExplain, undefined, () => p.flip('explain'));
  const details = mi('details', T.menuDetails);
  const ws = mi('workspace', T.menuWorkspace, WORKSPACE);
  const small = phone || narrow;
  if (dir === 1) return [...(narrow && !phone ? [ws] : []), ...acts, ...(phone ? [details] : [])];
  if (dir === 2) return small ? [...toggles, ...facts, explain, details, ...acts] : [...facts, explain, details, ...acts];
  if (dir === 3) return small ? [ws, explain, details, ...acts] : [ws, ...acts];
  return small ? [...toggles, explain, details, ...acts] : [explain, details, ...acts];
}

function More({dir, phone, narrow, p, attention}: {dir: Dir; phone: boolean; narrow: boolean; p: Parts; attention?: boolean}) {
  const items = menuItems(dir, phone, narrow, p);
  return (
    <span className="hr-more-wrap" data-attention={attention || undefined}>
      <Menu
        label={T.openMenu}
        trigger={<Icon name="more" />}
        triggerPresentation="icon"
        triggerClassName="ah-header-more hr-more"
        triggerTestId="conversation-menu"
        placement="bottom end"
        heading={<p className="ah-header-full-title">{TITLE}</p>}
        items={items}
        onAction={(id) => items.find((i) => i.id === id)?.run()}
      />
      {attention ? <i className="hr-more-dot" aria-hidden="true" /> : null}
    </span>
  );
}

/** Hidden readers for the phone readout: it reads the chips' own data. */
function Sensors({row, children}: {row: React.RefObject<HTMLDivElement | null>; children: ReactNode}) {
  return <div className="hr-sensors" ref={row} hidden>{children}</div>;
}

function Readout({row, p, dir}: {row: React.RefObject<HTMLDivElement | null>; p: Parts; dir: Dir}) {
  const readout = usePhoneHeaderReadout(row);
  return (
    <PhoneHeaderFacts
      row={row}
      readout={readout}
      workspace={WORKSPACE}
      onWorkspace={noop}
      showModel={dir !== 3}
      onDetails={noop}
      activity={<span className="hr-readout-state">{T.state}</span>}
    />
  );
}

/** The column's width decides, at fixed limits, what stays in the row: no
 * measuring of content, so the same width always gives the same header. */
function useNarrow(ref: React.RefObject<HTMLElement | null>, limit: number) {
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setNarrow(el.clientWidth < limit);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, limit]);
  return narrow;
}

/** The four directions. Desktop rows reuse the production classes so chips,
 * icons and the title look as in the product. */
function ProtoHeader({dir, phone, p}: {dir: Dir; phone: boolean; p: Parts}) {
  const head = useRef<HTMLElement>(null);
  const sensors = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(head, dir === 1 || dir === 3 ? 460 : 520);
  const small = phone || narrow;
  const attention = dir === 2; // the context ring is at 71 %: ⋯ carries the warning
  const more = <More dir={dir} phone={phone} narrow={narrow} p={p} attention={attention} />;
  const common = {ref: head, className: `ah-agent-header hr-head${phone ? ' hr-phone' : ''}`, 'data-dir': dir, 'data-narrow': narrow || undefined, 'data-activity': 'neutral'} as const;
  if (phone) {
    const readout = <Readout row={sensors} p={p} dir={dir} />;
    return (
      <header {...common}>
        <Sensors row={sensors}>
          {p.git}
          {dir === 3 ? null : p.ctx}
          {dir === 3 ? null : p.model}
        </Sensors>
        <div className="hr-line hr-top">
          {p.dot}
          {dir === 4 ? <div className="hr-block">{p.title}{readout}</div> : p.title}
          {more}
        </div>
        {dir === 1 ? (
          <div className="hr-line hr-tools">
            {readout}
            {p.guide(false)}{p.editor}{p.term}{p.explain}
          </div>
        ) : null}
        {dir === 3 ? <div className="hr-line hr-tools">{readout}</div> : null}
      </header>
    );
  }
  if (dir === 1) {
    return (
      <header {...common}>
        <div className="hr-line hr-top">{p.dot}{p.title}{p.details}{more}</div>
        <div className="hr-line hr-tools">
          {p.workspace}{p.git}{p.ctx}{p.model}
          <span className="hr-grow" />
          {p.guide(!narrow)}{p.editor}{p.term}{p.explain}
        </div>
      </header>
    );
  }
  if (dir === 2) {
    return (
      <header {...common}>
        <div className="hr-line hr-top">{p.dot}{p.title}{small ? null : <>{p.guide(false)}{p.editor}{p.term}</>}{more}</div>
      </header>
    );
  }
  if (dir === 3) {
    return (
      <header {...common}>
        <div className="hr-line hr-top">{p.dot}{p.title}{p.git}{small ? null : <>{p.explain}{p.details}</>}{more}</div>
      </header>
    );
  }
  return (
    <header {...common}>
      <div className="hr-line hr-top">{p.dot}{p.title}{small ? null : <>{p.guide(false)}{p.editor}{p.term}</>}{more}</div>
      <div className="hr-line hr-read">{p.workspace}{p.git}{p.ctx}{p.model}</div>
    </header>
  );
}

/** Direction 3: the working surfaces' controls sit above the field. */
function Strip({p, phone}: {p: Parts; phone: boolean}) {
  return (
    <section className="hr-strip" aria-label="Työpinnat" data-testid="tool-strip">
      {p.guide(!phone)}{p.editor}{p.term}
      <span className="hr-grow" />
      {p.ctx}
    </section>
  );
}

// ---------- The production header, fully loaded, for comparison ----------

function NowHeader({p, phone}: {p: Parts; phone: boolean}) {
  return (
    <AgentHeader
      title={TITLE}
      workspaceLabel={WORKSPACE}
      workspaceHref={`/workspaces/${WORKSPACE}`}
      activityLabel={T.state}
      activityKind="neutral"
      controlLabel=""
      detailsExpanded={false}
      onToggleDetails={noop}
      settings={{model: MODEL, thinking: 'medium'}}
      gitStatus={p.git}
      contextIndicator={p.ctx}
      modelPicker={p.model}
      guideControl={p.guide(!phone)}
      editorControl={p.editor}
      terminal={p.term}
      rename={{availability: {state: 'enabled'}, onSave: async () => {}}}
      recapAction={{availability: {state: 'enabled'}, onPress: noop}}
      titleAction={{label: T.menuRetitle, availability: {state: 'enabled'}, onPress: noop}}
      archive={{state: 'active', eligible: true, busy: false, onArchive: noop, onRestore: noop}}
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

function Rail() {
  const status = useText(statusText);
  const rows: AgentNavModel[] = RAIL_ROWS.map((r, i) => ({
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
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
      collapsed={false}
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
      now={<NowSections yours={[]} running={rows} />}
    />
  );
}

function Panel() {
  return (
    <section className="ah-view-pane" aria-label={PANEL_TITLE} data-testid="view-panel">
      <ViewHeader title={PANEL_TITLE} facts={PANEL_FACTS} expanded={false} onToggleExpanded={noop} onClose={noop} />
      <div className="ah-view-frame hr-panel-body">
        <h3>Kevään kysely · tulokset</h3>
        <div className="hr-bars">
          {[['Asiakaspalvelu', 78], ['Vastausaika', 72], ['Tuotteet', 69], ['Hinnoittelun selkeys', 54]].map(([k, v]) => (
            <p key={k}><span>{k}</span><i style={{width: `${v}%`}} /><b>{v} %</b></p>
          ))}
        </div>
      </div>
    </section>
  );
}

function FrameApp({cfg}: {cfg: Cfg}) {
  const p = useParts();
  const phone = cfg.sc === '390';
  const panel = cfg.sc === '1600' || cfg.sc === '1280';
  const conversation = (
    <ConversationFrame>
      {cfg.dir === 0 ? <NowHeader p={p} phone={phone} /> : <ProtoHeader dir={cfg.dir} phone={phone} p={p} />}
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
        beforeField={cfg.dir === 3 ? <Strip p={p} phone={phone} /> : undefined}
        modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
      />
    </ConversationFrame>
  );
  const width = SIZE[cfg.sc].w;
  // The production split: half the window, but the conversation keeps 360.
  const [total, setTotal] = useState(width - 340);
  useLayoutEffect(() => {
    const m = document.getElementById('main');
    if (m) setTotal(m.clientWidth);
  }, []);
  const panelWidth = Math.min(Math.max(Math.round(width * 0.5), 320), Math.max(320, total - 360));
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
  // The review page asks a frame to open its menu or readout, so the check
  // and the reader see the same thing without clicking inside the frame.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.hdr !== 'open') return;
      document.querySelector<HTMLElement>(e.data.what === 'readout' ? '[data-testid="phone-header-facts"]' : '[data-testid="conversation-menu"]')?.click();
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return (
    <MemoryRouter initialEntries={['/c/k1']}>
      <StatusBellProvider items={[]}>
        <div className="hr-frame" data-dir={cfg.dir} data-sc={cfg.sc}>
          <AppShell mobileTitle={TITLE} rail={<Rail />} main={main} />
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
  const size = SIZE[cfg.sc];
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [name] = useState(() => `hdr:${JSON.stringify(cfg)}`);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / size.w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.w]);
  return (
    <figure className="hr-figure" data-sc={cfg.sc} data-testid={`fig-${cfg.sc}`}>
      <figcaption>{label}</figcaption>
      <div className="hr-box" ref={box} style={{height: size.h * scale, maxWidth: size.w}}>
        {scale ? <iframe name={name} srcDoc={frameSource(cfg.theme)} title={label} width={size.w} height={size.h} style={{transform: `scale(${scale})`}} /> : null}
      </div>
    </figure>
  );
}

const SCS: Sc[] = ['1600', '1280', '1000', '390'];

function ReviewApp({v}: {v: number}) {
  const [theme] = useState(() => initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [now, setNow] = useState(false);
  const [ready, setReady] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<'' | 'menu' | 'readout'>('');
  const [work, setWork] = useState(false);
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
  const dir = (now ? 0 : v + 1) as Dir;
  const ask = (what: 'menu' | 'readout') => {
    setOpen(what);
    for (const f of Array.from(document.querySelectorAll<HTMLIFrameElement>('.hr-box iframe'))) f.contentWindow?.postMessage({hdr: 'open', what}, '*');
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
        <p className="hr-decides" data-testid="decides">{now ? 'Nykyinen yläpalkki tuotannossa, samoissa tilanteissa vertailua varten.' : <><strong>{FULL[v]}.</strong> {DECIDES[v]}</>}</p>
        {now ? null : <p className="hr-onetap" data-testid="one-tap">{ONE_TAP[v]}</p>}
        <div className="hr-controls">
          <span className="hr-group" role="group" aria-label={T.compare}>
            {T.compare}{' '}
            <span className="hr-seg">
              <button type="button" data-testid="hr-prop" aria-pressed={!now} onClick={() => { setNow(false); setReady(new Set()); setOpen(''); }}>{T.proposal}</button>
              <button type="button" data-testid="hr-now" aria-pressed={now} onClick={() => { setNow(true); setReady(new Set()); setOpen(''); }}>{T.now}</button>
            </span>
          </span>
          <span className="hr-group" role="group" aria-label="Kenttä">
            Kenttä{' '}
            <span className="hr-seg">
              <button type="button" data-testid="hr-idle" aria-pressed={!work} onClick={() => { setWork(false); setReady(new Set()); setOpen(''); }}>Lepää</button>
              <button type="button" data-testid="hr-work" aria-pressed={work} onClick={() => { setWork(true); setReady(new Set()); setOpen(''); }}>Agentti työskentelee</button>
            </span>
          </span>
          <span className="hr-group" role="group" aria-label="Avaa">
            Avaa{' '}
            <span className="hr-seg">
              <button type="button" data-testid="hr-menu" aria-pressed={open === 'menu'} onClick={() => ask('menu')}>⋯-valikko</button>
              <button type="button" data-testid="hr-readout" aria-pressed={open === 'readout'} onClick={() => ask('readout')}>Puhelimen lukema</button>
            </span>
          </span>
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
      <main className="hr-page" key={`${dir}-${theme}-${work}`}>
        {SCS.map((sc) => (
          <Frame key={sc} cfg={{theme, dir, sc, work}} label={T.scenes[sc]} />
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
void liveText;
