import {type ReactNode, useEffect, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/EditorSplit.css';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {EditorHeaderActions} from '../../../../web/src/components/EditorHeader';
import {Icon} from '../../../../web/src/components/Icon';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {CONVERSATION, FILES, type File, NOTE, RECOMMEND, SETUPS} from './text';
import './round.css';

export const title = 'Editorin rivitys · kierros 1';
export const check = {
  ready: '[data-testid="w-stage"]',
  clicks: [
    ['[data-testid="w-tab-laskut"]', '[data-testid="w-tab-lista"]', '[data-testid="hide-conversation"]'],
    ['[data-testid="w-tab-laskut"]', '[data-testid="w-tab-viikko"]', '[data-testid="hide-conversation"]'],
    ['[data-testid="w-wrap-toggle"]', '[data-testid="w-tab-laskut"]', '[data-testid="w-wrap-toggle"]', '[data-testid="hide-conversation"]'],
    ['[data-testid="w-tab-laskut"]', '[data-testid="w-tab-viikko"]', '[data-testid="hide-conversation"]'],
  ],
};

// editor-wrap, round 1. A household person writes prose in the workspace
// editor and is bothered by scrolling sideways. The axis: what decides where
// a line ends, and so what Habitat configures.
//   1 · Kaikki rivittyy   one setting, everything wraps at the window edge.
//   2 · Teksti rivittyy   language-scoped: prose wraps, code does not.
//   3 · Näkyvä kytkin     prose wraps by default and a Rivitys button in
//                         Habitat's editor bar flips the open file.
//   4 · Lukuleveys        Markdown wraps at 80 columns, centred.
// Habitat parts are production (EditorHeaderActions, ControlButton, Icon,
// the ah-editor-* layout and tokens). The code-server frame and the phone's
// CodeMirror are mock-ups with a VS Code-like palette of their own.

setPersonalLanguage('fi');
const startAt = Math.max(0, Math.min(SETUPS.length - 1, Number(new URLSearchParams(location.search).get('v') ?? 1) - 1));
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';

function usePhone() {
  const q = '(max-width: 800px)';
  const [phone, setPhone] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q); const f = () => setPhone(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return phone;
}

/** The text of one file: wrapped lines carry their number once. */
function Lines({file, wrap, bounded}: {file: File; wrap: boolean; bounded: boolean}) {
  return (
    <div className={`wr-lines${wrap ? ' wrap' : ''}${bounded ? ' bounded' : ''}`} data-testid="w-lines" data-wrap={wrap ? 'on' : 'off'}>
      {file.lines.map((l, i) => (
        <div className="wr-line" key={i}><span className="wr-num" aria-hidden="true">{i + 1}</span><span className="wr-text">{l || ' '}</span></div>
      ))}
    </div>
  );
}

function Minimap({file}: {file: File}) {
  return <div className="wr-mini" aria-hidden="true">{file.lines.map((l, i) => <i key={i} style={{width: `${Math.min(100, 8 + l.length / 3)}%`}} />)}</div>;
}

function Tabs({file, setFile, cls}: {file: File; setFile: (f: File) => void; cls: string}) {
  return (
    <div className={cls} role="tablist" aria-label="Avoimet tiedostot">
      {FILES.map((f) => (
        <button key={f.id} type="button" role="tab" aria-selected={f.id === file.id} className="wr-tab" data-testid={`w-tab-${f.id}`} onClick={() => setFile(f)}>{f.name}</button>
      ))}
    </div>
  );
}

/** A code-server-like frame: explorer, tabs, editor with minimap, status bar. */
function Frame({file, setFile, wrap, centred}: {file: File; setFile: (f: File) => void; wrap: boolean; centred: boolean}) {
  const bounded = centred && file.kind === 'prose';
  return (
    <div className="wr-vs" data-testid="w-frame" aria-label="Editori (mallinnus)">
      <aside className="wr-explorer" aria-hidden="true">
        <b>TYÖTILA</b>
        {FILES.map((f) => <span key={f.id} data-on={f.id === file.id ? '' : undefined}><Icon name="file" />{f.name}</span>)}
      </aside>
      <div className="wr-editor">
        <Tabs file={file} setFile={setFile} cls="wr-tabs" />
        <div className={`wr-area${centred ? ' centred' : ''}`}>
          <div className="wr-scroll" tabIndex={0} aria-label={`${file.name}, ${wrap ? 'rivitetty' : 'vaakavieritettävä'}`}>
            <Lines file={file} wrap={wrap} bounded={bounded} />
          </div>
          <Minimap file={file} />
        </div>
        <footer className="wr-status"><span>Rivi 3, sarake 1</span><span>Välilyönnit: 4</span><span>UTF-8</span><span>{file.lang}</span></footer>
      </div>
    </div>
  );
}

/** The phone's editor is Habitat's own CodeMirror 6, not code-server. */
function Cm({file, setFile, wrap}: {file: File; setFile: (f: File) => void; wrap: boolean}) {
  return (
    <div className="wr-cm" data-testid="w-frame" aria-label="Editori puhelimessa (mallinnus)">
      <Tabs file={file} setFile={setFile} cls="wr-tabs wr-tabs-phone" />
      <div className="wr-scroll" tabIndex={0} aria-label={`${file.name}, ${wrap ? 'rivitetty' : 'vaakavieritettävä'}`}>
        <Lines file={file} wrap={wrap} bounded={false} />
      </div>
    </div>
  );
}

function Conversation() {
  return (
    <div className="ah-editor-conversation wr-conv" data-testid="w-conversation">
      <div className="wr-conv-body">
        <p className="wr-me">{CONVERSATION.me}</p>
        <p className="wr-agent">{CONVERSATION.agent}</p>
        <span className="wr-chip"><Icon name="file" />{CONVERSATION.chip}</span>
      </div>
      <p className="wr-composer"><span>{CONVERSATION.composer}</span><Icon name="forward" /></p>
    </div>
  );
}

function Workspace({direction}: {direction: number}) {
  const setup = SETUPS[direction];
  const phone = usePhone();
  const [file, setFile] = useState(FILES[0]);
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [collapsed, setCollapsed] = useState(false);
  const wrap = over[file.id] ?? setup.wraps[file.kind];
  const toggle = direction === 2;
  return (
    <div className={`ah-editor-split ah-editor-open wr-split${collapsed ? ' wr-collapsed' : ''}`} data-testid="w-stage" data-direction={direction + 1}>
      <section className="ah-editor-pane" aria-label="Editori">
        <header className="ah-editor-header" data-testid="editor-header">
          <h2>{phone ? 'Editori' : 'VS Code'}</h2>
          <span className="wr-actions">
            {toggle ? (
              <Button size="row" variant="quiet" aria-pressed={wrap} data-testid="w-wrap-toggle" title="Rivitä pitkät rivit tässä tiedostossa" onPress={() => setOver({...over, [file.id]: !wrap})}>
                <Icon name="wrap" />Rivitys: {wrap ? 'päällä' : 'pois'}
              </Button>
            ) : null}
            <EditorHeaderActions collapsed={collapsed} onToggleCollapsed={() => setCollapsed(!collapsed)} onClose={() => undefined} />
          </span>
        </header>
        {phone ? <Cm file={file} setFile={setFile} wrap={wrap} /> : <Frame file={file} setFile={setFile} wrap={wrap} centred={direction === 3} />}
      </section>
      {collapsed ? null : <Conversation />}
    </div>
  );
}

function Notes({direction}: {direction: number}) {
  const s = SETUPS[direction];
  return (
    <section className="wr-notes" aria-label="Mitä Habitat tekee" data-testid="w-notes">
      <div><h3>Habitat kirjoittaa code-serverin asetuksiin</h3><pre>{s.json}</pre><p className="wr-small">{s.phone}</p></div>
      <div><h3>Ihminen näkee</h3><ul>{s.sees.map((t) => <li key={t}>{t}</li>)}</ul></div>
      <div><h3>Hinta</h3><p>{s.cost}</p></div>
    </section>
  );
}

function Page({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  return (
    <div className="wr-review" data-direction={direction + 1}>
      <header className="wr-bar">
        <strong>{title}</strong>
        <label>Teema <select value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="wr-note">{NOTE}</span>
        <p className="wr-decides" data-testid="direction-line"><b>{SETUPS[direction].name}.</b> {SETUPS[direction].line.replace(/^Päättää: /, 'Päättää: ')}</p>
      </header>
      <main className="wr-main"><Workspace key={direction} direction={direction} /><Notes direction={direction} /></main>
      <p className="wr-recommend">{RECOMMEND}</p>
    </div>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = SETUPS.map((_, direction) => () => <Page key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
SETUPS.forEach((s, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = ['Kaikki', 'Teksti', 'Kytkin', 'Leveys'][i];
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
