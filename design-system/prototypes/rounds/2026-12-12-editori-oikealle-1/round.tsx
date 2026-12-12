import {type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
// The panel's header (ViewHeader) uses the editor split's header rules.
import '../../../../web/src/components/EditorSplit.css';
import {AccountShelf} from '../../../../web/src/components/Account';
import {AssistantMessage, Composer, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {OfferMark} from '../../../../web/src/components/OfferCard';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {type ViewSummary, ViewOfferCard, viewFacts} from '../../../../web/src/components/ViewOffer';
import {ViewHeader} from '../../../../web/src/components/ViewPanel';
import {FileLinkContext, type FileLinks} from '../../../../web/src/components/fileRefs';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {AXIS, CONVO, CONVO_TEXT, type Dir, FILES, type FileId, LINES, NAMES, OWNER, RECOMMEND, TREE, VIEW_ROWS, VIEW_TITLE, WS} from './text';
import './round.css';

export const title = 'Editori oikealle · kierros 1';
export const check = {
  ready: '[data-testid="frame-main"]',
  clicks: [
    ['.ah-file-link >> nth=1', '[data-testid="go-view"]', '[data-testid="go-editor"]'],
    ['.ah-file-link >> nth=1', '[data-testid="go-view"]', '[data-testid="go-editor"]'],
    ['.ah-file-link >> nth=1', '[data-testid="go-view"]', '[data-testid="go-editor"]'],
    ['.ah-file-link >> nth=1', '[data-testid="go-view"]', '[data-testid="go-editor"]'],
  ],
};

// proto-editor-right-panel, round 1 (12.12.2026). Today the editor
// (WorkspaceEditor + EditorSplit) opens on the left, conversation a column
// on its right, while views, files, the server browser and guides open on the
// right through ViewHost's one slot (ViewSplit). The slot has no tab strip:
// one occupant at a time, and "own tab" means a browser tab. This round puts
// the editor on the right in four ways; see the lines at the top of the page.
//
// Production: AppShell, WorkspaceRail, NowSections, AccountShelf, AgentHeader
// (its editorControl slot), ConversationFrame/Stream, ConversationTimeline,
// UserMessage, AssistantMessage, Markdown with the real FileLinkContext (the
// file links are production's), Composer, ViewOfferCard, ViewHeader,
// OfferMark, ControlButton, Icon and the panel's own classes (ah-view-*,
// ah-offer-pane-*, ah-editor-strip). The round's own: the layout rules below
// (ViewHost's bounds: panel >= 320, conversation >= 360, the panel covers the
// conversation under 680 px), the tab strip, the back row, the side-by-side
// split, the swap, and stand-ins for VS Code and for a view's content (no
// iframes, no network).
setPersonalLanguage('fi');

const params = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1 || 0));
const noop = () => {};
const PHONE = '(max-width: 800px)';
const MIN_PANEL = 320;
const MIN_CONV = 360;
const EDITOR_MIN = 480;
const COVER_BELOW = 680;
const SBS_MIN = 880; // right side wide enough for editor + view beside each other
const NARROW = 340;
const LEFT_WIDE = MIN_CONV + MIN_PANEL + EDITOR_MIN;

const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)));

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

// ---------- State ----------

type Occ = 'editor' | 'view';
type S = {
  editor: boolean;
  view: boolean;
  active: Occ;
  /** Order the two were opened in (tab order). */
  order: Occ[];
  file: FileId;
  line?: number;
  linkText?: string;
  side: 'right' | 'left';
  expanded: boolean;
  /** Where the panel covers the conversation (phone), the person went back to it. */
  hidden: boolean;
  w: Partial<Record<Occ | 'shared', number>>;
};
const initial = (): S => ({editor: true, view: true, active: 'editor', order: ['editor', 'view'], file: 'jasenet', line: 5, linkText: 'src/jasenet.ts:5', side: 'right', expanded: false, hidden: true, w: {}});

const VIEW: ViewSummary = {view_id: 'vk3qzm7d2xw4a6b5c7e2f3g4h5j', title: VIEW_TITLE, entry: 'index.html', files: 3, bytes: 482304, created_at: '2026-12-12T09:20:10+02:00'};

// ---------- Stand-ins for what the panel holds (the real ones are frames) ----------

function hl(line: string): ReactNode[] {
  const parts = line.split(/(\/\/.*|\/\*\*.*\*\/|'[^']*'|`[^`]*`|\b(?:import|from|export|type|function|return|const|if|throw|new)\b|\b\d+\b)/g);
  return parts.map((p, i) => {
    if (!p) return null;
    const cls = /^(\/\/|\/\*\*)/.test(p) ? 'c' : /^['`]/.test(p) ? 's' : /^\d+$/.test(p) ? 'n' : /^(import|from|export|type|function|return|const|if|throw|new)$/.test(p) ? 'k' : '';
    return cls ? <span key={i} className={`eo-t-${cls}`}>{p}</span> : p;
  });
}

function EditorBody({file, line, onFile, browser}: {file: FileId; line?: number; onFile: (f: FileId) => void; browser: boolean}) {
  const f = FILES[file];
  return (
    <div className="eo-code" data-testid="editor-body" data-browser={browser || undefined}>
      <nav className="eo-code-tree" aria-label="Tiedostot">
        <strong>{WS}</strong>
        {TREE.map((p) => {
          const id = (Object.keys(FILES) as FileId[]).find((k) => FILES[k].path === p);
          return id
            ? <button type="button" key={p} aria-current={id === file ? 'true' : undefined} onClick={() => onFile(id)}>{p}</button>
            : <span key={p}>{p}</span>;
        })}
      </nav>
      <div className="eo-code-main">
        <div className="eo-code-tabs" role="tablist" aria-label="Avoimet tiedostot">
          {(Object.keys(FILES) as FileId[]).map((id) => (
            <button type="button" role="tab" key={id} aria-selected={id === file} onClick={() => onFile(id)}>{FILES[id].path.split('/').pop()}</button>
          ))}
        </div>
        <p className="eo-code-crumb">{f.path}</p>
        <pre className="eo-code-lines" tabIndex={0} aria-label={f.path}>
          {f.lines.map((l, i) => (
            <span key={i} className="eo-line" data-hit={line === i + 1 || undefined}><i aria-hidden="true">{i + 1}</i>{hl(l)}{'\n'}</span>
          ))}
        </pre>
      </div>
    </div>
  );
}

function ViewBody() {
  return (
    <div className="eo-viewbody" data-testid="view-body">
      <h3>{VIEW_TITLE}</h3>
      <p className="eo-view-lede"><strong>198</strong> / 207 jäsentä on maksanut. Avoimia 9.</p>
      <ul className="eo-bars" aria-label="Maksaneita kuukausittain">
        {VIEW_ROWS.map(([m, paid, all]) => (
          <li key={m}><span>{m}</span><span className="eo-meter"><span style={{width: `${(paid / all) * 100}%`}} /></span><b>{paid}</b></li>
        ))}
      </ul>
      <p className="eo-view-note">Viitenumeron perusteella yhdistetty. Avoimet maksut: maksut-avoimet.csv.</p>
    </div>
  );
}

// ---------- The conversation ----------

function Conversation({s, links, view, onView, onEditorToggle, parked}: {
  s: S; links: FileLinks; view: boolean; onView: () => void; onEditorToggle: () => void; parked?: ReactNode;
}) {
  const [draft, setDraft] = useState('');
  const items = useMemo(() => [
    {id: 'm1', kind: 'user', content: <UserMessage sourceText={CONVO_TEXT.me1} onCopy={noop} time="09.12"><Markdown text={CONVO_TEXT.me1} /></UserMessage>},
    {id: 'a1', kind: 'assistant', content: <AssistantMessage streamState="complete" time="09.20" onCopy={noop}><Markdown text={CONVO_TEXT.agent1} /></AssistantMessage>},
    {id: 'offer', kind: undefined, content: (
      <div className="ah-offer-row">
        <ViewOfferCard view={VIEW} open={view} onToggle={onView} onOpenTab={noop} />
      </div>
    )},
    {id: 'm2', kind: 'user', content: <UserMessage sourceText={CONVO_TEXT.me2} onCopy={noop} time="09.31"><Markdown text={CONVO_TEXT.me2} /></UserMessage>},
    {id: 'a2', kind: 'assistant', content: <AssistantMessage streamState="complete" time="09.31" onCopy={noop}><Markdown text={CONVO_TEXT.agent2} /></AssistantMessage>},
  ], [view, onView]);
  const editorOn = s.editor;
  return (
    <FileLinkContext.Provider value={links}>
      <ConversationFrame className="eo-convo-frame">
        <AgentHeader title={CONVO} workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop}
          editorControl={(
            <span className="ah-editor-controls">
              <ControlButton data-testid="toggle-editor" size="row" variant="quiet" className={`ah-editor-toggle${editorOn ? ' ah-editor-toggle-on' : ''}`}
                aria-label={editorOn ? 'Sulje editori' : 'Avaa editori'} title={editorOn ? 'Sulje editori' : 'Avaa editori'} aria-pressed={editorOn} onPress={onEditorToggle}>
                <Icon name="editor" />
              </ControlButton>
            </span>
          )} />
        {parked}
        <ConversationStream>
          <ConversationTimeline state="ready" onJumpToLatest={noop} showJumpToLatest={false} emptyLabel={null} items={items as never} />
        </ConversationStream>
        <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop}
          onSendNow={noop} onSteer={noop} onFollowUp={noop} idlePlaceholder="Kirjoita agentille" />
      </ConversationFrame>
    </FileLinkContext.Provider>
  );
}

// ---------- The right side ----------

const facts = {
  editor: (browser: boolean, file: FileId) => `${browser ? 'Selaimen editori' : 'VS Code'} · ${FILES[file].path.split('/').pop()}`,
  view: () => viewFacts(VIEW).join(' · '),
};

function Stage({dir, phoneBox = false}: {dir: Dir; phoneBox?: boolean}) {
  const [s, setS] = useState<S>(initial);
  const phoneMedia = useMedia(PHONE);
  const phone = phoneBox || phoneMedia;
  const mainRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(() => (phoneBox ? 390 : window.innerWidth));
  useLayoutEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ----- What is open and where it shows -----
  const any = s.editor || s.view;
  const both = s.editor && s.view;
  const cur: Occ = s[s.active] ? s.active : s.editor ? 'editor' : 'view';
  const cover = W < COVER_BELOW;
  const sbs = dir === 3 && both && !cover && W - 380 >= SBS_MIN;
  const left = dir === 2 && s.side === 'left' && s.editor && !cover;
  const leftWide = left && W >= LEFT_WIDE;
  const wide = dir === 3 ? cur : undefined;

  const key: Occ | 'shared' = dir === 1 ? cur : 'shared';
  const defW = (occ: Occ) => Math.round(W * (dir === 1 ? (occ === 'editor' ? 0.62 : 0.45) : 0.5));
  const minP = cur === 'editor' ? clamp(EDITOR_MIN, MIN_PANEL, Math.max(MIN_PANEL, W - MIN_CONV)) : MIN_PANEL;
  const maxP = Math.max(minP, W - MIN_CONV);
  const panelW = clamp(s.w[key] ?? defW(cur), minP, maxP);

  type Place = {visible: boolean; cover: boolean; style: CSSProperties};
  const place = (occ: Occ): Place => {
    const open = s[occ];
    const hiddenPlace: Place = {visible: false, cover: false, style: {}};
    if (!open || !any) return hiddenPlace;
    if (cover) return {visible: cur === occ && !s.hidden, cover: true, style: {}};
    if (sbs) {
      const R = W - 380;
      const big = R - NARROW;
      const w = s.expanded ? undefined : wide === occ ? big : NARROW;
      return {visible: true, cover: false, style: w ? {flex: `0 0 ${w}px`, order: occ === 'editor' ? 2 : 3} : {flex: 1, order: occ === 'editor' ? 2 : 3}};
    }
    if (left) {
      if (occ === 'editor') return {visible: true, cover: false, style: {flex: 1, order: 0, minWidth: EDITOR_MIN}};
      if (leftWide) return {visible: true, cover: false, style: {flex: `0 0 ${MIN_PANEL + 40}px`, order: 3}};
      return {visible: cur === 'view', cover: true, style: {}};
    }
    const visible = cur === occ;
    return {visible, cover: false, style: s.expanded ? {flex: 1, order: 2} : {flex: `0 0 ${panelW}px`, width: panelW, order: 2}};
  };
  const pe = place('editor');
  const pv = place('view');
  const panelVisible = pe.visible || pv.visible;
  const tabbed = (dir === 0 || (dir === 3 && !sbs)) && any;
  const slot = (dir === 1 || (dir === 2 && !leftWide)) && both;
  const covering = (pe.visible && pe.cover) || (pv.visible && pv.cover);
  const convFixed = left && !s.expanded ? clamp(W * 0.3, MIN_CONV, 640) : undefined;
  const convHidden = (s.expanded && panelVisible && !covering);
  const compactRail = s.editor && !phone;

  // ----- Actions -----
  const go = (occ: Occ) => setS((p) => ({...p, active: occ, hidden: false}));
  const openFile = (ref: {path: string; line?: number}, text: string) => {
    const file: FileId = ref.path.endsWith('maksut.ts') ? 'maksut' : 'jasenet';
    setS((p) => ({...p, editor: true, active: dir === 2 && p.side === 'left' ? p.active : 'editor', file, line: ref.line, linkText: text, hidden: false,
      order: p.order.includes('editor') ? p.order : [...p.order, 'editor']}));
  };
  const toggleEditor = () => setS((p) => {
    // Pressed while it is in front: close it; otherwise bring it to the front.
    if (p.editor && pe.visible) return {...p, editor: false, active: p.view ? 'view' : p.active, order: p.order.filter((o) => o !== 'editor')};
    return {...p, editor: true, active: 'editor', hidden: false, order: p.order.includes('editor') ? p.order : [...p.order, 'editor']};
  });
  const toggleView = () => setS((p) => {
    if (p.view && pv.visible) return {...p, view: false, active: p.editor ? 'editor' : p.active, order: p.order.filter((o) => o !== 'view')};
    return {...p, view: true, active: 'view', hidden: false, order: p.order.includes('view') ? p.order : [...p.order, 'view']};
  });
  const close = (occ: Occ) => setS((p) => ({...p, [occ]: false, active: occ === p.active ? (occ === 'editor' ? 'view' : 'editor') : p.active, order: p.order.filter((o) => o !== occ)}));

  const links: FileLinks = useMemo(() => ({open: (ref, text) => openFile(ref, text), opened: s.editor ? s.linkText : undefined, workspace: WS, home: '/home/aino'}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s.editor, s.linkText, dir]);

  // ----- Dragging the divider -----
  const drag = useRef<{x: number; w: number} | null>(null);
  const setWidth = (next: number) => setS((p) => ({...p, w: {...p.w, [key]: clamp(next, minP, maxP)}}));
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {x: e.clientX, w: panelW};
    mainRef.current?.classList.add('ah-view-dragging');
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => { if (drag.current) setWidth(drag.current.w - (e.clientX - drag.current.x)); };
  const up = () => { drag.current = null; mainRef.current?.classList.remove('ah-view-dragging'); };
  const keys = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 96 : 32;
    const next = e.key === 'ArrowLeft' ? panelW + step : e.key === 'ArrowRight' ? panelW - step : e.key === 'Home' ? maxP : e.key === 'End' ? minP : undefined;
    if (next === undefined) return;
    e.preventDefault();
    // The picker below also takes the arrow keys, for switching directions.
    e.stopPropagation();
    setWidth(next);
  };

  // ----- Pieces -----
  const expandButton = !cover && !left ? (
    <ControlButton data-testid="expand-view" size="row" variant="quiet" aria-label={s.expanded ? 'Palauta rinnakkain' : 'Laajenna'} title={s.expanded ? 'Palauta keskustelu viereen' : 'Piilota keskustelu'}
      aria-pressed={s.expanded} onPress={() => setS((p) => ({...p, expanded: !p.expanded}))}>
      <Icon name={s.expanded ? 'forward' : 'back'} />
    </ControlButton>
  ) : null;
  const swapButton = dir === 2 && !cover ? (
    <ControlButton data-testid="swap-side" size="row" variant="quiet" aria-pressed={s.side === 'left'}
      aria-label={s.side === 'left' ? 'Editori oikealle' : 'Editori vasemmalle'} title={s.side === 'left' ? 'Siirrä editori oikealle puolelle' : 'Siirrä editori keskustelun vasemmalle puolelle'}
      onPress={() => setS((p) => ({...p, side: p.side === 'left' ? 'right' : 'left', expanded: false}))}>
      <span aria-hidden="true">⇄</span>
    </ControlButton>
  ) : null;

  const nav = (occ: Occ) => {
    // The row above the header: back to the conversation (a covering panel)
    // and, in a single slot, back to the one it displaced.
    const other: Occ = occ === 'editor' ? 'view' : 'editor';
    const showChip = slot && s[other];
    const showConv = covering;
    if (!showChip && !showConv) return null;
    return (
      <div className="eo-nav">
        {showConv ? (
          <button type="button" className="ah-offer-pane-back" data-testid="go-conv" onClick={() => setS((p) => ({...p, hidden: true}))}>
            <Icon name="back" /> Keskustelu
          </button>
        ) : <span />}
        {showChip ? (
          <button type="button" className="ah-offer-pane-back" data-testid={`go-${other}`} onClick={() => go(other)}>
            Takaisin: {other === 'editor' ? `Editori · ${FILES[s.file].path.split('/').pop()}` : VIEW_TITLE} <Icon name="forward" />
          </button>
        ) : null}
      </div>
    );
  };

  const tabs = tabbed ? (
    <div className="eo-tabbar">
      {covering ? (
        <button type="button" className="ah-offer-pane-back eo-conv-back" data-testid="go-conv" onClick={() => setS((p) => ({...p, hidden: true}))}>
          <Icon name="back" /> Keskustelu
        </button>
      ) : null}
      <div role="tablist" aria-label="Oikean puolen asiat" className="eo-tabs">
        {s.order.filter((o) => s[o]).map((o) => (
          <span key={o} className="eo-tab" data-kind={o} data-active={cur === o || undefined}>
            <button type="button" role="tab" data-testid={`go-${o}`} aria-selected={cur === o} onClick={() => go(o)}>
              <OfferMark kind={o === 'editor' ? 'code' : 'view'} size="s" />
              <span>{o === 'editor' ? 'Editori' : VIEW_TITLE}</span>
            </button>
            <ControlButton size="row" variant="quiet" aria-label={o === 'editor' ? 'Sulje editori' : `Sulje ${VIEW_TITLE}`} title="Sulje välilehti" onPress={() => close(o)}><Icon name="cross" /></ControlButton>
          </span>
        ))}
      </div>
      <span className="ah-editor-controls">{expandButton}</span>
    </div>
  ) : null;

  const content = (occ: Occ) => occ === 'editor'
    ? <EditorBody file={s.file} line={s.line} onFile={(f) => setS((q) => ({...q, file: f, line: undefined, linkText: undefined}))} browser={cover} />
    : <ViewBody />;
  const viewNote = <p className="ah-view-note">Näkymän sisältö ajetaan omassa kehyksessään; tämä on sen synteettinen vastine.</p>;
  const tabPlace = pe.visible ? pe : pv;

  /** One section with the tab strip: the occupants stay mounted inside it. */
  const tabPane = tabbed ? (
    <section className="eo-pane" data-pane="tabs" data-cover={tabPlace.cover || undefined} hidden={!panelVisible} aria-label="Oikea puoli" style={tabPlace.style} data-testid="pane-tabs">
      {tabs}
      {(['editor', 'view'] as Occ[]).filter((o) => s[o]).map((o) => (
        <div key={o} className="eo-pane-body" hidden={cur !== o} data-testid={`body-${o}`}>
          {content(o)}
          {o === 'view' ? viewNote : null}
        </div>
      ))}
    </section>
  ) : null;

  const pane = (occ: Occ, p: Place) => {
    if (!s[occ] || tabbed) return null;
    const header = (
      <ViewHeader kind={occ === 'editor' ? 'code' : 'view'} title={occ === 'editor' ? 'Editori' : VIEW_TITLE}
        facts={occ === 'editor' ? facts.editor(cover, s.file) : facts.view()} expanded={s.expanded}
        onToggleExpanded={() => setS((q) => ({...q, expanded: !q.expanded}))} onClose={() => close(occ)}
        actions={sbs ? (
          <ControlButton data-testid={`go-${occ}`} size="row" variant="quiet" aria-pressed={wide === occ} aria-label={`Laajenna: ${occ === 'editor' ? 'Editori' : VIEW_TITLE}`} title="Tee tästä leveä"
            onPress={() => go(occ)}><Icon name="expand" /></ControlButton>
        ) : occ === 'editor' ? swapButton : undefined} />
    );
    return (
      <section key={occ} className="eo-pane" data-pane={occ} data-cover={p.cover || undefined} hidden={!p.visible}
        aria-label={occ === 'editor' ? 'Editori' : VIEW_TITLE} style={p.style} data-testid={`pane-${occ}`}>
        {p.visible ? nav(occ) : null}
        {header}
        <div className="eo-pane-body">{content(occ)}</div>
        {occ === 'view' ? viewNote : null}
      </section>
    );
  };

  const showDivider = !cover && !s.expanded && !sbs && !left && panelVisible;
  const mode = cover ? 'cover' : sbs ? 'sbs' : left ? (leftWide ? 'left-wide' : 'left') : panelVisible ? (tabbed ? 'tabs' : 'slot') : 'none';

  const mainNode = (
    <div ref={mainRef} className="eo-main" data-dir={dir + 1} data-mode={mode} data-testid="eo-main"
      data-cover={covering || undefined}>
      <div className="eo-conv" data-testid="conversation" inert={convHidden} hidden={convHidden} style={{order: left ? 1 : 0, ...(convFixed ? {flex: `0 0 ${convFixed}px`} : {})}} data-left={left || undefined}>
        <Conversation s={s} links={links} view={s.view && pv.visible} onView={toggleView} onEditorToggle={toggleEditor}
          parked={cover && any && s.hidden ? (
            // The way back to the right side on a phone: the header's editor
            // control is not shown there, so what is open waits in one pill.
            <div className="eo-parked">
              <button type="button" data-testid="show-panel" onClick={() => setS((p) => ({...p, hidden: false}))}>
                <span>Avoinna: {[s.editor ? `Editori · ${FILES[s.file].path.split('/').pop()}` : '', s.view ? VIEW_TITLE : ''].filter(Boolean).join(' · ')}</span>
                <Icon name="forward" />
              </button>
            </div>
          ) : null} />
      </div>
      {s.expanded && panelVisible && !covering ? (
        <button data-testid="show-conversation" type="button" className="ah-editor-strip" style={{order: left ? 1 : 0}} aria-label="Näytä keskustelu" title="Näytä keskustelu"
          onClick={() => setS((p) => ({...p, expanded: false}))}>
          <span className="ah-editor-strip-label">Keskustelu</span>
        </button>
      ) : null}
      {showDivider ? (
        // biome-ignore lint/a11y/useSemanticElements: the ARIA separator pattern, as ViewSplit.
        <div data-testid="resize-view" className="ah-view-divider" role="separator" aria-orientation="vertical" aria-label="Paneelin leveys"
          aria-valuemin={minP} aria-valuemax={maxP} aria-valuenow={panelW} aria-valuetext={`${panelW} px`} tabIndex={0} style={{order: 1}}
          title="Vedä leveyttä, tuplaklikkaus palauttaa" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onDoubleClick={() => setS((p) => ({...p, w: {...p.w, [key]: undefined}}))} onKeyDown={keys} />
      ) : null}
      {tabPane}
      {pane('editor', pe)}
      {pane('view', pv)}
    </div>
  );

  const rows: AgentNavModel[] = [
    {agentId: 'pi:rekisteri', title: CONVO, href: `/workspaces/${WS}?conversation=rekisteri`, activity: 'closed', activityLabel: '', turnMark: 'read',
      detail: 'Tuonti valmis', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: Date.now() - 19 * 60_000, selected: true},
    {agentId: 'pi:kevat', title: 'Kevätkokouksen kutsu', href: `/workspaces/${WS}?conversation=kevat`, activity: 'closed', activityLabel: '', turnMark: 'read',
      detail: 'Luonnos valmis', controlLabel: '', workspaceId: WS, workspaceName: WS, changedAt: Date.now() - 3 * 3600_000},
  ];
  const rail = (
    <WorkspaceRail collapsed={compactRail} serverLabel="Habitat" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="2" listState="ready"
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: '/', onOpen: noop}, filter: false}}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      now={<NowSections yours={rows} running={[]} />}
      sessionActions={<AccountShelf profile={{name: OWNER, email: '', avatar_url: ''}} onSettings={noop} onLogout={noop} />}>
      <WorkspaceNavRow name={WS} href={`/workspaces/${WS}`} />
    </WorkspaceRail>
  );

  if (phoneBox) {
    return (
      <div className="eo-phonebox" data-testid="frame-main">
        <StatusBellProvider items={[]}>{mainNode}</StatusBellProvider>
      </div>
    );
  }
  return (
    <div className="eo-frame-inner" data-testid="frame-main">
      <StatusBellProvider items={[]}>
        <AppShell mobileTitle={CONVO} rail={rail} main={<div className="eo-main-wrap" id="main">{mainNode}</div>} />
      </StatusBellProvider>
    </div>
  );
}

// ---------- Review page ----------

type WidthMode = 'window' | 1600 | 1280 | 1000 | 390;

function Seg<T extends string | number>({value, options, onChange, name}: {value: T; options: [T, string][]; onChange: (v: T) => void; name: string}) {
  return (
    <span className="eo-seg" role="group" aria-label={name}>
      {options.map(([v, l]) => <button key={String(v)} type="button" data-testid={`${name}-${v}`} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}
    </span>
  );
}

let openings = 0;

function Page({direction}: {direction: Dir}) {
  const [opening] = useState(() => ++openings);
  const [theme, setTheme] = useState(reviewTheme);
  const [width, setWidth] = useState<WidthMode>('window');
  const [gen, setGen] = useState(0);
  const desktop = useMedia('(min-width: 801px)');
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  const holder = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(1200);
  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return;
    const m = () => { const c = getComputedStyle(el); setAvail(el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - 2); };
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const mode: WidthMode = desktop ? width : 'window';
  const key = `${opening}-${gen}-${direction}`;
  const sim = typeof mode === 'number' && mode !== 390 ? mode : undefined;
  const zoom = sim ? Math.min(1, avail / sim) : 1;
  return (
    <div className="eo-review" data-direction={direction + 1}>
      <header className="eo-bar">
        <strong>{title}</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="eo-decides" data-testid="decides">{LINES[direction]}</span>
      </header>
      <div className="eo-controls">
        {desktop ? (
          <Seg name="width" value={mode} options={[['window', 'Tämä ikkuna'], [1600, '1600'], [1280, '1280'], [1000, '1000'], [390, 'Puhelin 390']]} onChange={setWidth} />
        ) : <span className="eo-hint">Tämä ikkuna on puhelinleveä: sovelluksen oma puhelinasettelu.</span>}
        <button type="button" className="eo-sim" data-testid="restart" onClick={() => setGen((g) => g + 1)}>Alusta</button>
        <span className="eo-hint">Kokeile: tiedostolinkit viestissä, näkymäkortti, editorin painike otsikossa, välilehdet/Takaisin-rivi, ⇄ (3), leveyden vedin.</span>
      </div>
      <div className="eo-stage" ref={holder}>
        {mode === 390 ? (
          <figure className="eo-col eo-phone">
            <figcaption>Puhelin, 390 px (ilman sivupalkkia; oikea puhelin avaa tämän sivun omalla leveydellään)</figcaption>
            <Stage key={key + '-p'} dir={direction} phoneBox />
          </figure>
        ) : (
          <figure className="eo-col eo-desk">
            <figcaption>{sim ? `Työpöytä ${sim} px${zoom < 1 ? ` (pienennetty ${Math.round(zoom * 100)} %)` : ''}` : 'Tämä ikkuna'}</figcaption>
            <div className="eo-frame" data-sim={sim} style={sim ? {width: sim, zoom} : undefined}>
              <Stage key={key} dir={direction} />
            </div>
          </figure>
        )}
      </div>
      <section className="eo-notes">
        <h2>Suunnat</h2>
        <ol className="eo-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
        </ol>
        <p className="eo-axis">{AXIS}</p>
        <p className="eo-recommend">{RECOMMEND}</p>
        <p className="eo-state">Simuloitu: ei verkkoa, ei kehyksiä, kaikki keksittyä. Editorin ja näkymän sisältö on vastine.</p>
        <h2>Sama kaikissa suunnissa</h2>
        <ul>
          <li>Tiedostolinkki viestissä avaa tiedoston editoriin ja merkitsee linkin avatuksi; editori pysyy hengissä, kun sen eteen tulee muuta.</li>
          <li>Editorin ollessa auki sivupalkki kutistuu kapeaksi kuten tänään; puhelimella sivupalkki on vetolaatikko.</li>
          <li>Paneeli on vähintään 320 px ja keskustelu vähintään 360 px (ViewHostin rajat); editori vähintään 480 px. Alle 680 px paneeli peittää keskustelun, ja ”Keskustelu” palauttaa sen sulkematta mitään.</li>
          <li>Puhelimella editori on selaimen oma (tänään VS Code vaihtuu CodeMirroriin alle 800 px), ja se on samalla tavalla oikean puolen asia kuin näkymä.</li>
          <li>Näkymä, tiedosto, palvelinselain ja opas käyttäytyvät kuten näkymä tässä; tässä kierroksessa asukkaina ovat vain editori ja yksi näkymä.</li>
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

const PICKER_SHORT = ['1 Välilehdet', '2 Yksi', '3 Puoli', '4 Rinnakkain'];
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
  button.textContent = (matchMedia('(max-width: 480px)').matches ? PICKER_SHORT[i] : n).replaceAll(' ', '\u00a0');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
