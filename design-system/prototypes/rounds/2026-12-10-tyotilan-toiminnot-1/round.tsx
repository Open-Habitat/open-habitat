import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import type {Workspace} from '../../../../web/src/app/snapshot';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {WorkspaceActions, WorkspacePathCopy} from '../../../../web/src/components/WorkspaceActions';
import {WorkspaceGitLayer} from '../../../../web/src/components/WorkspaceGitLayer';
import {WorkspaceIcon, type WorkspaceIconModel} from '../../../../web/src/components/WorkspaceIcon';
import {WorkspaceStrip} from '../../../../web/src/components/WorkspaceStrip';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import '../../../../web/src/components/components.css';
// After the components, as WorkspacePage imports them, so the C2a rules win over the strip's own.
import '../../../../web/src/app/WorkspacePage.css';
import '../../../../web/src/app/WorkspaceHeader.css';
import {FRAMES, LINES, NAMES, RECOMMEND, T} from './text';
import './round.css';

export const title = 'Työtilan toiminnot 1: Moninpeli matalaksi painikkeeksi ja pienet painikkeet sarakkeeksi';
export const check = {
  ready: '[data-testid="f1280"] [data-testid="workspace-strip"]',
  clicks: [
    ['[data-testid="f1280"] [data-testid="start-multiplayer"]', '[data-testid="f1280"] [data-testid="workspace-archive"]', '[data-testid="f1280"] [data-testid="workspace-restore"]'],
    ['[data-testid="f1280"] [data-testid="start-multiplayer"]', '[data-testid="f1280"] [data-testid="workspace-archive"]', '[data-testid="f1280"] [data-testid="workspace-restore"]', '[data-testid="f1000"] [data-testid="new-worktree"]', '[data-testid="f390"] [data-testid="delete-workspace"]'],
    ['[data-testid="f1280"] [data-testid="start-multiplayer"]', '[data-testid="f1280"] [data-testid="conversation-start"]', '[data-testid="f1000"] [data-testid="start-multiplayer"]', '[data-testid="f390"] [data-testid="workspace-archive"]'],
    ['[data-testid="f1280"] [data-testid="start-multiplayer"]', '[data-testid="f1280"] [data-testid="open-github"]', '[data-testid="f1280"] [data-testid="workspace-archive"]', '[data-testid="f390"] [data-testid="new-worktree"]', '[data-testid="f390"] [data-testid="workspace-restore"]'],
  ],
};

// proto-workspace-header-actions, round 1. The C2a workspace header keeps
// its tiles (Kuvake, Nimi, Ääni, Malli); only the action area changes.
// Today Moninpeli is a sibling of the action column inside the strip, so the
// strip's align-items: stretch makes it a 120 px tall tile. Directions:
//   Nyt            production as it is (WorkspaceActions + Moninpeli).
//   1 · Sarake     Uusi keskustelu, Moninpeli, Uusi worktree stacked, all
//                  but the green secondary; GitHub, Piilota and Poista as a
//                  vertical column at the right edge.
//   2 · Pari       the same stack, but Moninpeli is a soft-green partner of
//                  Uusi keskustelu: both start a conversation.
//   3 · Git-rivillä Moninpeli last in the stack; the icon buttons leave the
//                  header for the Git row under it, beside the branch.
// Every frame is a real-width box (1600, 1280, narrow 1000, phone 390); the
// header's container query (≤ 760 px) wraps the action area as production
// does. Production pieces: WorkspaceStrip, WorkspaceActions (Nyt),
// WorkspacePathCopy, WorkspaceGitLayer, WorkspaceIcon, ControlButton, Icon.
// Round-local: the action area of directions 1–3, the Malli tile (a static
// copy of WorkspaceModelTile's face, which would fetch), and the rail stub.

setPersonalLanguage('fi');
const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1 || 0));

const ICON: WorkspaceIconModel = {name: T.workspace, glyph: {letters: 'KS', hue: 150}, show: {kind: 'glyph'}, source: 'derived'};
const ws = (hidden: boolean): Workspace => ({
  workspace_id: 'ws_proto_kirjasto',
  path: T.fullPath,
  name: T.workspace,
  kind: 'git_main_worktree',
  git_remote: 'github',
  git_summary: {branch: 'main', dirty_count: 0, github_repo: T.repo},
  visibility: hidden ? 'hidden' : 'visible',
  mutation_state: 'allowed',
  presence: 'present',
  facts: [],
} as unknown as Workspace);

type Act = {hidden: boolean; toggle: () => void; say: (m: string) => void};

// ---------- Buttons, as production writes them ----------

const Start = ({a}: {a: Act}) => (
  <ControlButton variant="primary" size="row" className="ah-c2a-primary" data-testid="conversation-start" aria-label="Aloita uusi agenttikeskustelu" onPress={() => a.say(T.saidNew)}>
    <Icon name="plus" />Uusi keskustelu
  </ControlButton>
);
const Worktree = ({a}: {a: Act}) => (
  <ControlButton variant="secondary" size="row" className="ah-c2a-worktree" data-testid="new-worktree" aria-label={`Uusi worktree-agentti työtilassa ${T.workspace}`} title="Uusi worktree-agentti: oma worktree ja haara nykyisestä haarasta" onPress={() => a.say(T.saidWorktree)}>
    <Icon name="worktreeNew" /><span>Uusi worktree</span>
  </ControlButton>
);
const Multiplayer = ({a, soft = false, icon = true}: {a: Act; soft?: boolean; icon?: boolean}) => (
  <ControlButton variant="secondary" size="row" className={`hx-mp${soft ? ' hx-mp-soft' : ''}`} data-testid="start-multiplayer" isDisabled={a.hidden} title={a.hidden ? T.mpHidden : T.mpHint} onPress={() => a.say(T.saidMp)}>
    {icon ? <Icon name="users" /> : null}<span>Moninpeli</span>
  </ControlButton>
);
const GitHub = ({a}: {a: Act}) => (
  <ControlButton variant="secondary" size="row" presentation="icon" data-testid="open-github" aria-label="Avaa GitHubissa" title={`Avaa GitHubissa · ${T.repo}`} onPress={() => a.say(T.saidGitHub)}>
    <Icon name="github" />
  </ControlButton>
);
const Hide = ({a}: {a: Act}) => (
  <ControlButton variant="secondary" size="row" presentation="icon" data-testid={a.hidden ? 'workspace-restore' : 'workspace-archive'} aria-label={a.hidden ? 'Palauta työtila näkyviin' : 'Piilota työtila'} title={a.hidden ? 'Palauta työtila näkyviin sivupalkkiin' : 'Piilota: siirtää työtilan sivupalkin Piilotetut-ryhmään. Tiedostot ja keskustelut säilyvät.'} onPress={a.toggle}>
    <Icon name={a.hidden ? 'eye' : 'eyeOff'} />
  </ControlButton>
);
const Delete = ({a}: {a: Act}) => (
  <ControlButton variant="secondary" size="row" presentation="icon" className="ah-c2a-delete" data-testid="delete-workspace" aria-label="Poista työtila…" title="Poista työtila…" onPress={() => a.say(T.saidDelete)}>
    <Icon name="trash" />
  </ControlButton>
);
const Icons = ({a}: {a: Act}) => (
  <>
    <GitHub a={a} />
    <Hide a={a} />
    <span className="ah-c2a-delete-gap" aria-hidden="true" />
    <Delete a={a} />
  </>
);

// ---------- The action area of each direction ----------

function Actions({dir, a}: {dir: number; a: Act}) {
  if (dir === 0) {
    // Production: WorkspaceActions, then StartMultiplayer's button as the
    // strip's next child, which the strip stretches to the tiles' height.
    return (
      <>
        <WorkspaceActions page workspace={ws(a.hidden)} onNew={() => a.say(T.saidNew)} onNewWorktree={() => a.say(T.saidWorktree)} onHide={a.toggle} settingsAvailable onDelete={() => a.say(T.saidDelete)} />
        {a.hidden ? null : (
          <ControlButton variant="secondary" size="row" data-testid="start-multiplayer" onPress={() => a.say(T.saidMp)}>Moninpeli</ControlButton>
        )}
      </>
    );
  }
  const stack = dir === 3
    ? [<Start key="s" a={a} />, <Worktree key="w" a={a} />, <Multiplayer key="m" a={a} />]
    : [<Start key="s" a={a} />, <Multiplayer key="m" a={a} soft={dir === 2} />, <Worktree key="w" a={a} />];
  return (
    // biome-ignore lint/a11y/useSemanticElements: action group is not a form fieldset.
    <div className="hx-actions" data-dir={dir} data-testid="workspace-actions" role="group" aria-label="Työtilan toiminnot">
      <div className="hx-stack">{stack}</div>
      {dir === 3 ? null : <div className="hx-icons"><Icons a={a} /></div>}
    </div>
  );
}

/** WorkspaceModelTile's face with a fixed value; the real one reads the
 * person's preferences from the host. */
const ModelTile = ({a}: {a: Act}) => (
  <button type="button" className="ws-item ws-square ws-model-square hx-model" data-testid="strip-model" onClick={() => a.say(T.saidModel)}>
    <span className="ws-label">Malli</span>
    <span className="ws-box"><Icon name="agent" /></span>
    <span className="ws-value"><span className="ws-value-name">{T.model}</span><span className="ws-value-suffix"> · oma oletus</span></span>
  </button>
);

function Page({dir, a}: {dir: number; a: Act}) {
  const [git, setGit] = useState(false);
  return (
    <div className="ah-workspace-page hx-page" data-header-c2a>
      <WorkspaceStrip
        headingPath={
          <div className="ws-heading-path" data-testid="workspace-path">
            <code title={T.fullPath}>{T.path}</code>
            <WorkspacePathCopy path={T.fullPath} inline />
          </div>
        }
        modelTile={<ModelTile a={a} />}
        actions={<Actions dir={dir} a={a} />}
        workspaceId="ws_proto_kirjasto"
        icon={<WorkspaceIcon icon={ICON} size="l" />}
        iconFrom="derived"
        name={T.workspace}
        folder={T.path}
        onRename={() => a.say(T.saidRename)}
        sound="kalimba"
        defaultSound="kalimba"
        length="short"
        enabled={false}
        onChooseSound={() => a.say(T.saidSound)}
        onPreview={() => {}}
      />
      {a.hidden ? <span className="ah-workspace-hidden">Piilotettu · tiedostot ja keskustelut säilyvät ·</span> : null}
      <div className="ah-workspace-git hx-git">
        <WorkspaceGitLayer label="main · ei muutoksia" title={`Git · ${T.workspace}`} open={git} onOpenChange={setGit}>
          <p role="status">{T.gitBody}</p>
        </WorkspaceGitLayer>
        <span className="ah-workspace-summary">{T.summary}</span>
        {dir === 3 ? (
          // biome-ignore lint/a11y/useSemanticElements: action group is not a form fieldset.
          <div className="hx-git-icons" role="group" aria-label="Työtilan muut toiminnot"><Icons a={a} /></div>
        ) : null}
      </div>
      <section className="hx-open" aria-label="Avoimet keskustelut">
        <h2>Avoimet <span>{T.open.length}</span></h2>
        <ul>{T.open.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
    </div>
  );
}

function Frame({f, dir, a}: {f: (typeof FRAMES)[number]; dir: number; a: Act}) {
  return (
    <section className="hx-frame" aria-label={f.label}>
      <h2 className="hx-frame-title">{f.label}</h2>
      <div className="hx-scroll">
        <div className={`hx-window${f.phone ? ' hx-phone' : ''}`} style={{width: f.w}} data-testid={f.id}>
          {f.phone ? null : (
            <nav className="hx-rail" aria-label="Sivupalkki (kuvitettu)">
              <p className="hx-rail-head">Työtilat</p>
              {T.rail.map((n) => <p key={n} className="hx-rail-row" data-current={n === T.workspace || undefined}>{n}</p>)}
            </nav>
          )}
          <main className="hx-main"><Page dir={dir} a={a} /></main>
        </div>
      </div>
    </section>
  );
}

function App({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [hidden, setHidden] = useState(false);
  const [note, setNote] = useState('');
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
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 3500); return () => clearTimeout(id); }, [note]);
  const a: Act = {hidden, say: setNote, toggle: () => { setNote(hidden ? T.saidRestore : T.saidHide); setHidden(!hidden); }};
  return (
    <div className="hx-review" data-direction={direction}>
      <header className="rq-bar" ref={bar}>
        <strong>{title}</strong>
        <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
          <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
        <span className="rq-state">Simuloitu: ei verkkoa, nimet keksittyjä. Painikkeet kertovat, mitä tuotannossa tapahtuisi.</span>
        <p className="rq-line" data-testid="direction-line">{LINES[direction]}</p>
        <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
      </header>
      <div className="hx-stage">
        {FRAMES.map((f) => <Frame key={f.id} f={f} dir={direction} a={a} />)}
      </div>
      {note ? <p className="rq-toast" role="status" data-testid="rq-toast">{note}</p> : null}
    </div>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
// Keep the shared picker wiring intact: its stage writes become React commits.
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', ' ');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
