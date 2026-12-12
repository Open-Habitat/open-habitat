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
import {AXIS, CONVO, CONVO_TEXT, type Dir, FILES0, LINES, NAMES, OPEN0, OWNER, RECENT0, RECOMMEND, TAP, VIEW_ROWS, VIEW_TITLE, WS} from './text';
import './round.css';

export const title = 'Editori oikealle · kierros 2';
export const check = {
  ready: '[data-testid="frame-main"]',
  clicks: [
    // Docked tree stays open after a pick; a narrow editor's sheet closes: the last step opens the new-file form or the sheet.
    ['.ah-file-link >> nth=1', '[data-testid="files-toggle"]', '[data-testid="tree-file-src/maksut.test.ts"]', '.eo-files-btn[aria-pressed="false"], [data-testid="new-file"]'],
    ['.ah-file-link >> nth=1', '[data-testid="quick-open"]', '[data-testid="qo-item-1"]', '[data-testid="quick-open"]', '[data-testid="qo-browse"]'],
    ['.ah-file-link >> nth=1', '[data-testid="crumb-1"]', '[data-testid="menu-file-src/csv.ts"]', '[data-testid="crumb-0"]', '[data-testid="menu-folder-data"]'],
    ['.ah-file-link >> nth=1', '[data-testid="files-toggle"]', '[data-testid="tree-file-src/maksut.test.ts"]', '[data-testid="files-toggle"]', '[data-testid="new-file"]'],
  ],
};

// proto-editor-right-panel, round 2 (12.12.2026). Round 1 chose "Yksi paikka":
// the editor is one resident of the right side's single slot like a view, a new
// one displaces the old, "Takaisin: …" returns. This round riffs on the
// editor's file browser, which need not be on screen all the time. The base
// (slot, widths, Takaisin row, phone cover) is round 1's direction 2; the four
// directions differ only in how a person gets from one file to another.
//
// Production: AppShell, WorkspaceRail, NowSections, AccountShelf, AgentHeader,
// ConversationFrame/Stream, ConversationTimeline, UserMessage, AssistantMessage,
// Markdown with the real FileLinkContext, Composer, ViewOfferCard, ViewHeader,
// OfferMark, ControlButton, Icon and the panel's classes. The round's own: the
// layout rules, the editor's file-switching chrome (Habitat's row above the
// editor frame) and stand-ins for VS Code and a view's content.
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
const NARROW_CODE = 560; // editor body narrower than this cannot hold a docked tree

const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)));
const base = (p: string) => p.split('/').pop() ?? p;
const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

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
type Start = 'editor' | 'chat';
type S = {
  editor: boolean;
  view: boolean;
  active: Occ;
  files: Record<string, string[]>;
  /** The editor's own tab strip, in the order opened. */
  open: string[];
  recent: string[];
  cur: string;
  line?: number;
  linkText?: string;
  expanded: boolean;
  /** Where the panel covers the conversation (phone), the person went back to it. */
  hidden: boolean;
  w: Partial<Record<Occ, number>>;
};
const initial = (start: Start): S => ({
  editor: start === 'editor', view: true, active: start === 'editor' ? 'editor' : 'view', files: FILES0, open: start === 'editor' ? OPEN0 : [],
  recent: RECENT0, cur: 'src/jasenet.ts', line: start === 'editor' ? 5 : undefined, linkText: start === 'editor' ? 'src/jasenet.ts:5' : undefined,
  expanded: false, hidden: true, w: {},
});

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

// ---------- The editor: Habitat's file-switching row above the (stand-in) editor frame ----------

type Entry = {name: string; path: string; folder: boolean};
/** The direct children of a folder: folders first, then files, by name. */
function childrenOf(files: Record<string, string[]>, folder: string): Entry[] {
  const out = new Map<string, Entry>();
  for (const p of Object.keys(files)) {
    if (folder && !p.startsWith(`${folder}/`)) continue;
    const rest = folder ? p.slice(folder.length + 1) : p;
    const [first, ...more] = rest.split('/');
    const path = folder ? `${folder}/${first}` : first;
    if (!out.has(path)) out.set(path, {name: first, path, folder: more.length > 0});
  }
  return [...out.values()].sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name, 'fi'));
}

type Create = (path: string) => string | null;

function NewFileForm({prefix, onCreate, onCancel}: {prefix: string; onCreate: Create; onCancel: () => void}) {
  const [name, setName] = useState(prefix);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, []);
  const submit = () => { const e = onCreate(name); if (e) setError(e); };
  return (
    <form className="eo-new" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <label>
        <span>Uuden tiedoston nimi</span>
        <input ref={ref} data-testid="new-file-input" value={name} spellCheck={false} aria-invalid={error ? true : undefined} aria-describedby={error ? 'eo-new-err' : undefined}
          onChange={(e) => { setName(e.target.value); setError(null); }}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); } }} />
      </label>
      <span className="eo-new-actions">
        <button type="submit" data-testid="new-file-create">Luo</button>
        <button type="button" onClick={onCancel}>Peru</button>
      </span>
      {error ? <p id="eo-new-err" className="eo-new-err" role="alert">{error}</p> : null}
    </form>
  );
}

function Tree({files, cur, onPick, onCreate, label}: {files: Record<string, string[]>; cur: string; onPick: (p: string) => void; onCreate: Create; label: string}) {
  const [openDirs, setOpenDirs] = useState<string[]>(() => (dirOf(cur) ? [dirOf(cur)] : []));
  const [creating, setCreating] = useState(false);
  const rows = (folder: string, depth: number): ReactNode[] => childrenOf(files, folder).flatMap((e) => {
    const style = {paddingLeft: `calc(var(--ah-s2) + ${depth} * var(--ah-s4))`} as CSSProperties;
    if (!e.folder) {
      return [<button type="button" key={e.path} className="eo-tree-row" style={style} data-testid={`tree-file-${e.path}`} aria-current={e.path === cur ? 'true' : undefined} onClick={() => onPick(e.path)}>
        <Icon name="file" />{e.name}</button>];
    }
    const open = openDirs.includes(e.path);
    return [
      <button type="button" key={e.path} className="eo-tree-row" style={style} data-testid={`tree-folder-${e.path}`} aria-expanded={open}
        onClick={() => setOpenDirs((d) => (open ? d.filter((x) => x !== e.path) : [...d, e.path]))}>
        <Icon name={open ? 'down' : 'forward'} />{e.name}</button>,
      ...(open ? rows(e.path, depth + 1) : []),
    ];
  });
  return (
    <nav className="eo-tree" aria-label={label}>
      <div className="eo-tree-head">
        <strong>{WS}</strong>
        <button type="button" data-testid="new-file" aria-expanded={creating} onClick={() => setCreating((c) => !c)}><Icon name="plus" />Uusi tiedosto</button>
      </div>
      {creating ? <NewFileForm prefix={dirOf(cur) ? `${dirOf(cur)}/` : ''} onCreate={onCreate} onCancel={() => setCreating(false)} /> : null}
      <div className="eo-tree-rows">{rows('', 0)}</div>
    </nav>
  );
}

/** Pikahaku: type a name, arrows and Enter. Empty query lists the recent files. */
function QuickOpen({files, cur, recent, onPick, onCreate, onClose}: {files: Record<string, string[]>; cur: string; recent: string[]; onPick: (p: string) => void; onCreate: Create; onClose: () => void}) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const [browse, setBrowse] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, [browse]);
  const query = q.trim().toLowerCase();
  const all = Object.keys(files);
  const hits = query
    ? all.filter((p) => p.toLowerCase().includes(query)).sort((a, b) => Number(base(b).toLowerCase().startsWith(query)) - Number(base(a).toLowerCase().startsWith(query)) || a.localeCompare(b, 'fi')).slice(0, 8)
    : recent.filter((p) => all.includes(p)).slice(0, 6);
  const newPath = q.trim() && !all.includes(q.trim()) ? (q.trim().includes('/') ? q.trim() : `${dirOf(cur) ? `${dirOf(cur)}/` : ''}${q.trim()}`) : null;
  const items: {key: string; label: string; hint?: string; run: () => void; create?: boolean}[] = [
    ...hits.map((p) => ({key: p, label: base(p), hint: dirOf(p) || WS, run: () => onPick(p)})),
    ...(newPath ? [{key: 'new', label: `Luo tiedosto ${newPath}`, create: true, run: () => { const e = onCreate(newPath); if (e) setErr(e); }}] : []),
  ];
  const at = Math.min(idx, Math.max(0, items.length - 1));
  const key = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setIdx(Math.min(items.length - 1, at + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setIdx(Math.max(0, at - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); items[at]?.run(); }
    else e.stopPropagation();
  };
  return (
    <div className="eo-pop eo-qo" role="dialog" aria-label="Avaa tiedosto" data-testid="qo-pop">
      {browse ? (
        <>
          <button type="button" className="eo-qo-back" onClick={() => setBrowse(false)}><Icon name="back" />Hae nimellä</button>
          <Tree files={files} cur={cur} onPick={onPick} onCreate={onCreate} label="Kansiot" />
        </>
      ) : (
        <>
          <label className="eo-qo-field">
            <Icon name="search" />
            <input ref={ref} data-testid="qo-input" role="combobox" aria-expanded="true" aria-controls="eo-qo-list" aria-activedescendant={items[at] ? `eo-qo-${at}` : undefined}
              placeholder="Tiedoston nimi" value={q} spellCheck={false} onChange={(e) => { setQ(e.target.value); setIdx(0); }} onKeyDown={key} />
          </label>
          <ul id="eo-qo-list" role="listbox" aria-label={query ? 'Osumat' : 'Viimeksi avatut'}>
            {!query ? <li className="eo-qo-cap" role="presentation">Viimeksi avatut</li> : null}
            {items.map((it, i) => (
              <li key={it.key} id={`eo-qo-${i}`} role="option" aria-selected={i === at} data-create={it.create || undefined}>
                <button type="button" tabIndex={-1} data-testid={`qo-item-${i}`} onMouseEnter={() => setIdx(i)} onClick={it.run}>
                  <Icon name={it.create ? 'plus' : 'file'} /><span>{it.label}</span>{it.hint ? <small>{it.hint}</small> : null}
                </button>
              </li>
            ))}
            {err ? <li className="eo-qo-cap" role="alert">{err}</li> : null}
            {query && !items.length ? <li className="eo-qo-cap" role="presentation">Ei osumia</li> : null}
          </ul>
          <button type="button" className="eo-qo-browse" data-testid="qo-browse" onClick={() => setBrowse(true)}><Icon name="folder" />Selaa kansioita</button>
        </>
      )}
    </div>
  );
}

/** Polku: each segment opens the folder's files; the list also creates a file there. */
function Crumb({files, cur, onPick, onCreate}: {files: Record<string, string[]>; cur: string; onPick: (p: string) => void; onCreate: Create}) {
  const parts = cur.split('/');
  const segs = [{label: WS, folder: ''}, ...parts.slice(0, -1).map((p, i) => ({label: p, folder: parts.slice(0, i + 1).join('/')})), {label: parts[parts.length - 1], folder: dirOf(cur)}];
  const [menu, setMenu] = useState<number | null>(null);
  const [folder, setFolder] = useState('');
  const [creating, setCreating] = useState(false);
  const [left, setLeft] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = barRef.current; if (el) el.scrollLeft = el.scrollWidth; }, [cur]);
  const show = (i: number, el: HTMLElement) => {
    if (menu === i) { setMenu(null); return; }
    setMenu(i); setFolder(segs[i].folder); setCreating(false); setLeft(el.offsetLeft - (barRef.current?.scrollLeft ?? 0));
  };
  const entries = childrenOf(files, folder);
  const close = () => setMenu(null);
  return (
    <div className="eo-crumb-wrap" onKeyDown={(e) => { if (e.key === 'Escape' && menu !== null) { e.stopPropagation(); close(); } }}>
      <div className="eo-crumb" ref={barRef} role="group" aria-label="Tiedoston polku">
        {segs.map((s, i) => (
          <span key={`${s.folder}/${s.label}`} className="eo-crumb-seg" data-last={i === segs.length - 1 || undefined}>
            {i ? <span className="eo-crumb-sep" aria-hidden="true">›</span> : null}
            <button type="button" data-testid={`crumb-${i}`} aria-haspopup="true" aria-expanded={menu === i} onClick={(e) => show(i, e.currentTarget)}>{s.label}</button>
          </span>
        ))}
      </div>
      {menu !== null ? (
        <>
          <div className="eo-scrim" aria-hidden="true" data-transparent="" data-below="" onClick={close} />
          <div className="eo-pop eo-menu" role="menu" aria-label={`Kansio ${folder || WS}`} style={{left: Math.max(0, left)}} data-testid="crumb-menu">
            {folder ? (
              <button type="button" role="menuitem" className="eo-menu-row" data-testid="menu-up" onClick={() => setFolder(dirOf(folder))}><Icon name="back" />{dirOf(folder) || WS}</button>
            ) : null}
            {entries.map((e) => (e.folder ? (
              <button type="button" role="menuitem" key={e.path} className="eo-menu-row" data-testid={`menu-folder-${e.path}`} onClick={() => setFolder(e.path)}><Icon name="folder" />{e.name}<Icon name="forward" /></button>
            ) : (
              <button type="button" role="menuitem" key={e.path} className="eo-menu-row" data-testid={`menu-file-${e.path}`} aria-current={e.path === cur ? 'true' : undefined}
                onClick={() => { onPick(e.path); close(); }}><Icon name="file" />{e.name}</button>
            )))}
            {creating ? (
              <NewFileForm prefix={folder ? `${folder}/` : ''} onCreate={onCreate} onCancel={() => setCreating(false)} />
            ) : (
              <button type="button" className="eo-menu-row eo-menu-new" data-testid="menu-new" onClick={() => setCreating(true)}><Icon name="plus" />Uusi tiedosto tähän kansioon</button>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

function EditorBody({dir, s, onOpen, onCreate}: {dir: Dir; s: S; onOpen: (p: string) => void; onCreate: Create}) {
  const root = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [tree, setTree] = useState(false);
  const [quick, setQuick] = useState(false);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const m = () => setNarrow(el.clientWidth < NARROW_CODE);
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const lines = s.files[s.cur] ?? [''];
  const empty = lines.length === 1 && lines[0] === '';
  // 1 docks a tree where there is room; where there is not (and in 4) the tree is a sheet that closes on pick.
  const sheet = dir === 3 || (dir === 0 && narrow);
  const docked = dir === 0 && !narrow && tree;
  const pick = (p: string) => { onOpen(p); if (sheet) setTree(false); setQuick(false); };
  const create: Create = (p) => { const e = onCreate(p); if (!e) { setTree(false); setQuick(false); } return e; };
  const toggle = (
    <button type="button" className="eo-files-btn" data-testid="files-toggle" aria-pressed={tree} aria-label="Tiedostot" title={tree ? 'Piilota tiedostot' : 'Näytä tiedostot'} onClick={() => setTree((t) => !t)}>
      <Icon name="folder" /><span>Tiedostot</span>
    </button>
  );
  return (
    <div className="eo-code" ref={root} data-testid="editor-body" data-browser={narrow || undefined} data-docked={docked || undefined}
      onKeyDown={(e) => {
        if (dir === 1 && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); setQuick(true); }
        if (e.key === 'Escape' && sheet && tree) setTree(false);
      }}>
      <div className="eo-ebar" data-dir={dir + 1}>
        {dir === 0 || dir === 3 ? <>{toggle}<span className="eo-ebar-path">{s.cur}</span></> : null}
        {dir === 1 ? (
          <button type="button" className="eo-qo-btn" data-testid="quick-open" aria-expanded={quick} aria-haspopup="dialog" onClick={() => setQuick((q) => !q)}>
            <Icon name="search" /><span className="eo-ebar-path">{s.cur}</span><kbd>Ctrl P</kbd>
          </button>
        ) : null}
        {dir === 2 ? <Crumb files={s.files} cur={s.cur} onPick={pick} onCreate={create} /> : null}
      </div>
      <div className="eo-code-tabs" role="tablist" aria-label="Avoimet tiedostot">
        {s.open.map((p) => (
          <button type="button" role="tab" key={p} data-testid={`tab-${p}`} title={p} aria-selected={p === s.cur} onClick={() => onOpen(p)}>{base(p)}</button>
        ))}
      </div>
      <div className="eo-code-row">
        {docked ? <Tree files={s.files} cur={s.cur} onPick={pick} onCreate={create} label="Tiedostot" /> : null}
        <pre className="eo-code-lines" tabIndex={0} aria-label={s.cur}>
          {lines.map((l, i) => (
            <span key={i} className="eo-line" data-hit={s.line === i + 1 || undefined}><i aria-hidden="true">{i + 1}</i>{hl(l)}{'\n'}</span>
          ))}
          {empty ? <span className="eo-fresh">Tyhjä tiedosto: kirjoita tähän.</span> : null}
        </pre>
      </div>
      {sheet && tree ? (
        <>
          <div className="eo-scrim" aria-hidden="true" data-below="" data-testid="sheet-scrim" onClick={() => setTree(false)} />
          <div className="eo-sheet" role="dialog" aria-label="Tiedostot" data-testid="sheet">
            <Tree files={s.files} cur={s.cur} onPick={pick} onCreate={create} label="Tiedostot" />
          </div>
        </>
      ) : null}
      {dir === 1 && quick ? (
        <>
          <div className="eo-scrim" aria-hidden="true" data-transparent="" data-below="" onClick={() => setQuick(false)} />
          <QuickOpen files={s.files} cur={s.cur} recent={s.recent} onPick={pick} onCreate={create} onClose={() => setQuick(false)} />
        </>
      ) : null}
    </div>
  );
}

// ---------- The right side ----------

function Stage({dir, start, phoneBox = false}: {dir: Dir; start: Start; phoneBox?: boolean}) {
  const [s, setS] = useState<S>(() => initial(start));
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

  // ----- What is open and where it shows (one slot: the active occupant) -----
  const any = s.editor || s.view;
  const both = s.editor && s.view;
  const cur: Occ = s[s.active] ? s.active : s.editor ? 'editor' : 'view';
  const cover = W < COVER_BELOW;
  const defW = (occ: Occ) => Math.round(W * (occ === 'editor' ? 0.62 : 0.45));
  const minP = cur === 'editor' ? clamp(EDITOR_MIN, MIN_PANEL, Math.max(MIN_PANEL, W - MIN_CONV)) : MIN_PANEL;
  const maxP = Math.max(minP, W - MIN_CONV);
  const panelW = clamp(s.w[cur] ?? defW(cur), minP, maxP);
  const visible = (occ: Occ) => s[occ] && any && cur === occ && (!cover || !s.hidden);
  const pe = visible('editor');
  const pv = visible('view');
  const panelVisible = pe || pv;
  const covering = cover && panelVisible;
  const convHidden = s.expanded && panelVisible && !covering;
  const compactRail = s.editor && !phone;

  // ----- Actions -----
  const go = (occ: Occ) => setS((p) => ({...p, active: occ, hidden: false}));
  const touch = (p: S, path: string, line?: number): S => ({...p, cur: path, line, linkText: undefined, open: p.open.includes(path) ? p.open : [...p.open, path], recent: [path, ...p.recent.filter((x) => x !== path)]});
  /** A file link in the conversation: the common case, no file browser involved. */
  const openFile = (ref: {path: string; line?: number}, text: string) => {
    setS((p) => {
      const path = Object.keys(p.files).find((k) => k === ref.path || k.endsWith(`/${ref.path}`)) ?? 'src/jasenet.ts';
      return {...touch(p, path, ref.line), linkText: text, editor: true, active: 'editor', hidden: false};
    });
  };
  const openPath = (path: string) => setS((p) => touch(p, path));
  const createFile: Create = (raw) => {
    const path = raw.trim();
    if (!path || path.endsWith('/')) return 'Anna tiedoston nimi, esimerkiksi src/uusi.ts';
    if (path.startsWith('/') || path.split('/').some((x) => x === '..' || x === '.' || x === '')) return 'Polku ei saa alkaa /-merkillä eikä sisältää tyhjiä osia tai ..-osia';
    setS((p) => touch(p.files[path] ? p : {...p, files: {...p.files, [path]: ['']}}, path));
    return null;
  };
  const toggleEditor = () => setS((p) => {
    // Pressed while it is in front: close it; otherwise bring it to the front.
    if (p.editor && pe) return {...p, editor: false, active: p.view ? 'view' : p.active};
    return {...p, editor: true, active: 'editor', hidden: false};
  });
  const toggleView = () => setS((p) => {
    if (p.view && pv) return {...p, view: false, active: p.editor ? 'editor' : p.active};
    return {...p, view: true, active: 'view', hidden: false};
  });
  const close = (occ: Occ) => setS((p) => ({...p, [occ]: false, active: occ === p.active ? (occ === 'editor' ? 'view' : 'editor') : p.active}));

  const links: FileLinks = useMemo(() => ({open: (ref, text) => openFile(ref, text), opened: s.editor ? s.linkText : undefined, workspace: WS, home: '/home/aino'}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s.editor, s.linkText]);

  // ----- Dragging the divider -----
  const drag = useRef<{x: number; w: number} | null>(null);
  const setWidth = (next: number) => setS((p) => ({...p, w: {...p.w, [cur]: clamp(next, minP, maxP)}}));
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
  const nav = (occ: Occ) => {
    // The row above the header: back to the conversation (a covering panel)
    // and, in the single slot, back to the one it displaced.
    const other: Occ = occ === 'editor' ? 'view' : 'editor';
    const showChip = both;
    if (!showChip && !covering) return null;
    return (
      <div className="eo-nav">
        {covering ? (
          <button type="button" className="ah-offer-pane-back" data-testid="go-conv" onClick={() => setS((p) => ({...p, hidden: true}))}>
            <Icon name="back" /> Keskustelu
          </button>
        ) : <span />}
        {showChip ? (
          <button type="button" className="ah-offer-pane-back" data-testid={`go-${other}`} onClick={() => go(other)}>
            Takaisin: {other === 'editor' ? `Editori · ${base(s.cur)}` : VIEW_TITLE} <Icon name="forward" />
          </button>
        ) : null}
      </div>
    );
  };

  const viewNote = <p className="ah-view-note">Näkymän sisältö ajetaan omassa kehyksessään; tämä on sen synteettinen vastine.</p>;
  const pane = (occ: Occ, vis: boolean) => {
    if (!s[occ]) return null;
    const style: CSSProperties = covering ? {} : s.expanded ? {flex: 1, order: 2} : {flex: `0 0 ${panelW}px`, width: panelW, order: 2};
    return (
      <section key={occ} className="eo-pane" data-pane={occ} data-cover={(vis && cover) || undefined} hidden={!vis}
        aria-label={occ === 'editor' ? 'Editori' : VIEW_TITLE} style={style} data-testid={`pane-${occ}`}>
        {vis ? nav(occ) : null}
        <ViewHeader kind={occ === 'editor' ? 'code' : 'view'} title={occ === 'editor' ? 'Editori' : VIEW_TITLE}
          facts={occ === 'editor' ? `${cover ? 'Selaimen editori' : 'VS Code'} · ${base(s.cur)}` : viewFacts(VIEW).join(' · ')} expanded={s.expanded}
          onToggleExpanded={() => setS((q) => ({...q, expanded: !q.expanded}))} onClose={() => close(occ)} />
        <div className="eo-pane-body">
          {occ === 'editor' ? <EditorBody dir={dir} s={s} onOpen={openPath} onCreate={createFile} /> : <ViewBody />}
        </div>
        {occ === 'view' ? viewNote : null}
      </section>
    );
  };

  const showDivider = !cover && !s.expanded && panelVisible;
  const mode = cover ? 'cover' : panelVisible ? 'slot' : 'none';

  const mainNode = (
    <div ref={mainRef} className="eo-main" data-dir={dir + 1} data-mode={mode} data-testid="eo-main" data-cover={covering || undefined}>
      <div className="eo-conv" data-testid="conversation" inert={convHidden} hidden={convHidden}>
        <Conversation s={s} links={links} view={s.view && pv} onView={toggleView} onEditorToggle={toggleEditor}
          parked={cover && any && s.hidden ? (
            // The way back to the right side on a phone: the header's editor
            // control is not shown there, so what is open waits in one pill.
            <div className="eo-parked">
              <button type="button" data-testid="show-panel" onClick={() => setS((p) => ({...p, hidden: false}))}>
                <span>Avoinna: {[s.editor ? `Editori · ${base(s.cur)}` : '', s.view ? VIEW_TITLE : ''].filter(Boolean).join(' · ')}</span>
                <Icon name="forward" />
              </button>
            </div>
          ) : null} />
      </div>
      {s.expanded && panelVisible && !covering ? (
        <button data-testid="show-conversation" type="button" className="ah-editor-strip" aria-label="Näytä keskustelu" title="Näytä keskustelu"
          onClick={() => setS((p) => ({...p, expanded: false}))}>
          <span className="ah-editor-strip-label">Keskustelu</span>
        </button>
      ) : null}
      {showDivider ? (
        // biome-ignore lint/a11y/useSemanticElements: the ARIA separator pattern, as ViewSplit.
        <div data-testid="resize-view" className="ah-view-divider" role="separator" aria-orientation="vertical" aria-label="Paneelin leveys"
          aria-valuemin={minP} aria-valuemax={maxP} aria-valuenow={panelW} aria-valuetext={`${panelW} px`} tabIndex={0} style={{order: 1}}
          title="Vedä leveyttä, tuplaklikkaus palauttaa" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onDoubleClick={() => setS((p) => ({...p, w: {...p.w, [cur]: undefined}}))} onKeyDown={keys} />
      ) : null}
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
  const [start, setStart] = useState<Start>('editor');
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
        <button type="button" className="eo-sim" data-testid="restart" onClick={() => { setStart('editor'); setGen((g) => g + 1); }}>Alusta: editori auki</button>
        <button type="button" className="eo-sim" data-testid="restart-chat" onClick={() => { setStart('chat'); setGen((g) => g + 1); }}>Alusta: vain keskustelu ja näkymä</button>
        <span className="eo-hint">Kokeile: tiedostolinkki viestissä (yleisin), toinen tiedosto, uusi tiedosto, Takaisin-rivi, leveyden vedin.</span>
      </div>
      <div className="eo-stage" ref={holder}>
        {mode === 390 ? (
          <figure className="eo-col eo-phone">
            <figcaption>Puhelin, 390 px (ilman sivupalkkia; oikea puhelin avaa tämän sivun omalla leveydellään)</figcaption>
            <Stage key={key + '-p'} dir={direction} start={start} phoneBox />
          </figure>
        ) : (
          <figure className="eo-col eo-desk">
            <figcaption>{sim ? `Työpöytä ${sim} px${zoom < 1 ? ` (pienennetty ${Math.round(zoom * 100)} %)` : ''}` : 'Tämä ikkuna'}</figcaption>
            <div className="eo-frame" data-sim={sim} style={sim ? {width: sim, zoom} : undefined}>
              <Stage key={key} dir={direction} start={start} />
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
        <h2>Yhden napautuksen päässä</h2>
        <ul className="eo-tap" data-testid="tap-lines">
          {TAP[direction].map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="eo-recommend">{RECOMMEND}</p>
        <p className="eo-state">Simuloitu: ei verkkoa, ei kehyksiä, kaikki keksittyä. Editorin ja näkymän sisältö on vastine.</p>
        <h2>Sama kaikissa suunnissa</h2>
        <ul>
          <li>Pohja on Yksi paikka: editori on oikean puolen yksi asukas kuten näkymä, uusi syrjäyttää edellisen ja ”Takaisin: …” palauttaa. Editori avautuu leveämpänä (62 %), alle 680 px paneeli peittää keskustelun.</li>
          <li>Tiedostolinkki keskustelussa avaa tiedoston suoraan editoriin ja rivin kohdalle, ilman tiedostonvalitsinta. Se on yleisin tapa, ja tässä kierroksessa kaikissa sama.</li>
          <li>Avatut tiedostot ovat välilehtinä koodin yllä (tässä editorin kehyksen oma rivi). Tiedostoja ei suljeta tässä kierroksessa.</li>
          <li>Tiedostonvalitsin on Habitatin oma rivi editorikehyksen yllä; kehyksen oma tiedostopuu piilotetaan (oletus, ei tarkistettu elävässä VS Codessa). Puhelimella editori on selaimen oma.</li>
          <li>Uusi tiedosto: nimi kirjoitetaan polkuna (esimerkiksi src/uusi.ts), jo olemassa oleva nimi vain avataan, virheellinen polku sanoo syyn. Tiedosto ilmestyy tyhjänä ja välilehdelle; tallennus ei kuulu kierrokseen.</li>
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

const PICKER_SHORT = ['1 Sivupuu', '2 Pikahaku', '3 Polku', '4 Arkki'];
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
