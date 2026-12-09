import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/Integrations.css';
import {AccountSettings, AccountShelf} from '../../../../web/src/components/Account';
import {Callout} from '../../../../web/src/components/Callout';
import {CloneCard, type CloneCardView, type DetailsState, type RepoChoice, RepoDetails, RepoFinder} from '../../../../web/src/components/ClonePage';
import {ControlButton as Button, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {AppShell, NowSections, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {StatusMark} from '../../../../web/src/components/Status';
import {StatusBellProvider} from '../../../../web/src/components/StatusBell';
import {Surface} from '../../../../web/src/components/Surface';
import {arrange, type CatalogRepo, exactName, largeKiB} from '../../../../web/src/components/repoCatalog';
import {PiModelsProvider} from '../../../../web/src/app/PiModels';
import type {Workspace} from '../../../../web/src/app/snapshot';
import {connectionStatus} from '../../../../web/src/app/WorkspaceRailView';
import {liveText, setPersonalLanguage} from '../../../../web/src/i18n';
import {newWorkspacePageText} from '../../../../web/src/text/newWorkspacePage';
import {CLONED, CODE, DAY, DEVICE_URL, DISPLAY, EXISTING, HOST, LINES, LOGIN, NAMES, NOW, RECOMMEND, REPOS, SAML_ORG, T} from './text';
import './round.css';

export const title = 'GitHub koodipalveluna paikallisen kirjautumisen jälkeen · kierros 1';
export const check = {
  ready: '[data-testid="browser-window"]',
  clicks: [
    ['[data-testid="code-host-new-workspace"]', '[data-testid="restart"]'],
    ['[data-testid="gh-get-code"]', '[data-testid="sim-expire"]', '[data-testid="gh-new-code"]', '[data-testid="sim-deny"]', '[data-testid="gh-retry"]', '[data-testid="gh-get-code"]', '[data-testid="sim-approve"]', '[data-testid="gh-choose-repo"]', '[data-testid="repository-option-kettulabs/tilaus-ui"] >> nth=0', '[data-testid="repository-clone"]', '[data-testid="sim-clone-done"]', '[data-testid="guide-scn-pick-saml"]', '[data-testid="guide-scn-connected"]', '[data-testid="gh-disconnect"]', '[data-testid="gh-disc-go"]', '[data-testid="guide-scn-existing"]'],
    ['[data-testid="gh-get-code"]', '[data-testid="sim-expire"]', '[data-testid="gh-new-code"]', '[data-testid="sim-approve"]', '[data-testid="gh-choose-repo"]', '[data-testid="repository-option-kettulabs/tilaus-ui"] >> nth=0', '[data-testid="repository-clone"]', '[data-testid="sim-clone-done"]', '[data-testid="guide-scn-pick-cloned"]', '[data-testid="guide-scn-connected"]', '[data-testid="gh-disconnect"]', '[data-testid="gh-disc-go"]', '[data-testid="guide-scn-existing"]'],
  ],
};

// GitHub as a code host after local sign-in, round 1 (issue
// github-code-host-after-sign-in). Direction is settled: the person's own
// native gh sign-in on their Unix account, independent of Habitat sign-in;
// GitHub decides access, the picker chooses work, Disconnect is local.
// The picker's axis is where the connection and the first repository
// choice happen:
//   0 · Nykyinen  production Settings › Koodipalvelut for a local-sign-in
//                 person: no GitHub card at all.
//   1 · Ikkuna    Connect GitHub opens a Habitat dialog (the shortened
//                 connect-dialog pattern); success leads to Uusi työtila,
//                 where the repository is chosen beside the other sources.
//   2 · Kortissa  consent, device code and result open inside the GitHub
//                 card, and the first repository is chosen in the same card.
// Production, unchanged: AccountSettings (Settings shell and the Gitea and
// GitLab rows), AppShell, WorkspaceRail, AccountShelf, Surface, StatusMark,
// LetterMark, ControlButton, Segmented, Callout, RepoFinder, RepoDetails,
// CloneCard and the ig-* dialog styles. Round's own: the GitHub card, the
// dialog body and the browser window. Nothing is fetched: /api answers are
// synthetic, and every account, organisation and repository is invented.

setPersonalLanguage('fi');
const nw = liveText(newWorkspacePageText);
const noop = () => {};
const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The page's own clock: GitHub's pushed_at dates are read against it. */
const CLOCK = Date.parse('2026-12-09T12:10:00Z');

// ---------- State ----------

type Phase = 'idle' | 'consent' | 'code' | 'expired' | 'denied' | 'done';
type Stage = 'reserving' | 'connecting' | 'receiving' | 'checkout' | 'verifying';
type Clone = {name: string; mode: 'full' | 'blobless'; state: 'running' | 'confirmed'; stage: Stage; percent: number};
type S = {
  /** gh already had a login when Habitat first looked. */
  existing: boolean;
  phase: Phase;
  login: string;
  page: 'settings' | 'new';
  /** Direction 2: the picker is open inside the card. */
  picking: boolean;
  query: string;
  selected?: string;
  clone?: Clone;
  cloned: string[];
  disc: boolean;
  /** The disconnect has just happened. */
  notice: boolean;
};
const fresh = (): S => ({existing: false, phase: 'consent', login: '', page: 'settings', picking: false, query: '', cloned: [CLONED], disc: false, notice: false});
type Ctx = {s: S; dir: number; set: (fn: (s: S) => Partial<S>) => void; toast: (m: string) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);

type Scn = 'before' | 'existing' | 'connect' | 'connected' | 'pick' | 'pick-saml' | 'pick-cloned' | 'disc';
const SCNS: [Scn, string][] = [
  ['before', 'Ennen yhdistämistä'],
  ['existing', 'gh:ssa valmiina tunnus'],
  ['connect', 'Yhdistäminen koodilla'],
  ['connected', 'Yhdistetty'],
  ['pick', 'Repon valinta'],
  ['pick-saml', 'Organisaatio vaatii SSO:n'],
  ['pick-cloned', 'Jo kloonattu repo'],
  ['disc', 'Yhteyden katkaisu'],
];
const connectedState = (p: Partial<S> = {}): Partial<S> => ({existing: false, phase: 'idle', login: LOGIN, page: 'settings', picking: false, query: '', selected: undefined, disc: false, notice: false, ...p});
function scenario(scn: Scn, dir: number): Partial<S> {
  const pick = (p: Partial<S>) => connectedState(dir === 1 ? {page: 'new', ...p} : {picking: true, ...p});
  switch (scn) {
    case 'before': return {...fresh(), phase: 'idle'};
    case 'existing': return {...fresh(), phase: 'idle', existing: true};
    case 'connect': return {...fresh()};
    case 'connected': return connectedState();
    case 'pick': return pick({});
    case 'pick-saml': return pick({query: `${SAML_ORG}/raportit`});
    case 'pick-cloned': return pick({selected: CLONED});
    case 'disc': return connectedState({disc: true});
  }
}
function current(s: S): Scn {
  if (s.disc || s.notice) return 'disc';
  if (s.page === 'new' || s.picking) return s.query.includes(SAML_ORG) ? 'pick-saml' : s.selected === CLONED ? 'pick-cloned' : 'pick';
  if (s.phase !== 'idle') return 'connect';
  if (s.login) return 'connected';
  return s.existing ? 'existing' : 'before';
}

// ---------- Synthetic host ----------

const json = (value: unknown) => new Response(JSON.stringify(value), {headers: {'content-type': 'application/json'}});
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, 'http://prototype.test/').pathname;
  if (!path.startsWith('/api/')) return realFetch(input, init);
  if (path === '/api/v1/server') return json({schema_version: 1, name: 'habitat', administrator: false, version: '0.9.0'});
  if (path === '/api/v1/integrations') return json({
    schema_version: 1,
    providers: [
      {id: 'gitea', available: true, login: 'personal_token', services: ['git']},
      {id: 'gitlab', available: true, login: 'personal_token', services: ['git']},
    ],
    accounts: [], skill: 'current',
    gitea: {state: 'ok', connections: []},
    gitlab: {state: 'ok', connections: []},
  });
  if (path === '/api/v1/account/git-identity') return json({schema_version: 1, name: DISPLAY, email: 'aino@example.org', source: '~/.gitconfig', suggested_name: DISPLAY, suggested_email: 'aino@example.org', emails: []});
  if (path === '/api/v1/pi/models') return json({schema_version: 1, catalog_status: 'native_cached', models: []});
  return new Response('', {status: 404});
};

/** The snapshot's workspaces: what ~/src holds, cloned earlier or here. */
const workspacesOf = (s: S) => s.cloned.map((full) => {
  const name = full.slice(full.indexOf('/') + 1);
  return {workspace_id: `ws-${name}`, name, display_name: name, path: `~/src/${name}`, presence: 'present', git_summary: {github_repo: full}} as unknown as Workspace;
});

// ---------- Shared pieces: the same words in every direction ----------

/** Consent before anything starts at GitHub. With an existing gh login the
 * same disclosure confirms its use instead of starting a sign-in. */
function Consent({onCancel}: {onCancel: () => void}) {
  const {s, set} = use();
  return (
    <div className="gh-flow" data-testid="gh-consent">
      <p className="ig-p">{T.lead}</p>
      <p className="gh-risk" data-testid="gh-risk"><Icon name="shield" /><span>{T.risk}</span></p>
      <p className="gh-fine">{T.scopes}</p>
      <p className="gh-fine"><Icon name="check" />{T.keeps}</p>
      <div className="ig-row">
        <Button data-testid="gh-cancel" size="page" variant="secondary" onPress={onCancel}>{T.cancel}</Button>
        {s.existing
          ? <Button data-testid="gh-use-existing-go" size="page" variant="primary" onPress={() => set(() => ({phase: 'done', login: EXISTING, existing: false}))}>{T.useExisting}</Button>
          : <Button data-testid="gh-get-code" size="page" variant="primary" onPress={() => set(() => ({phase: 'code'}))}>{T.getCode}</Button>}
      </div>
    </div>
  );
}

function Code({onCancel}: {onCancel: () => void}) {
  const {toast} = use();
  return (
    <div className="gh-flow" data-testid="gh-code">
      <p className="ig-p">{T.codeHow}</p>
      <div className="ig-code">
        <span className="ig-code-v" data-testid="gh-code-value" aria-hidden="true">{CODE}</span>
        <span className="ig-sr">Koodi {CODE.split('').join(' ')}</span>
        <Button size="row" variant="secondary" presentation="icon" aria-label={T.copyCode} onPress={() => toast(T.copied)}><Icon name="copy" /></Button>
      </div>
      <div className="ig-row start">
        <Button data-testid="gh-open" size="page" variant="primary" onPress={() => toast(`https://${DEVICE_URL} avautuisi uuteen välilehteen.`)}><Icon name="external" />{T.open}</Button>
      </div>
      <p className="ig-wait" role="status"><span className="ig-spin" aria-hidden="true" /><span>{T.waiting}</span></p>
      <div className="ig-row">
        <Button data-testid="gh-cancel" size="page" variant="secondary" onPress={onCancel}>{T.cancel}</Button>
      </div>
    </div>
  );
}

function Failed({kind, onClose}: {kind: 'expired' | 'denied'; onClose: () => void}) {
  const {set} = use();
  const expired = kind === 'expired';
  return (
    <div className="gh-flow" data-testid={`gh-${kind}`}>
      <Callout tone="warning" title={expired ? T.expiredTitle : T.deniedTitle}><p>{expired ? T.expiredBody : T.deniedBody}</p></Callout>
      <div className="ig-row">
        <Button data-testid="gh-close" size="page" variant="secondary" onPress={onClose}>{T.close}</Button>
        {expired
          ? <Button data-testid="gh-new-code" size="page" variant="primary" onPress={() => set(() => ({phase: 'code'}))}><Icon name="refresh" />{T.newCode}</Button>
          : <Button data-testid="gh-retry" size="page" variant="primary" onPress={() => set(() => ({phase: 'consent'}))}><Icon name="refresh" />{T.retry}</Button>}
      </div>
    </div>
  );
}

function Done({onLater}: {onLater: () => void}) {
  const {s, dir, set} = use();
  return (
    <div className="gh-flow" data-testid="gh-done">
      <p className="ig-result ok" role="status"><Icon name="check" /><span><b>{T.doneLead(s.login)}</b></span></p>
      <p className="ig-p">{T.doneBody}</p>
      <div className="ig-row">
        <Button data-testid="gh-later" size="page" variant="secondary" onPress={onLater}>{T.later}</Button>
        <Button data-testid="gh-choose-repo" size="page" variant="primary" onPress={() => set(() => (dir === 1 ? {phase: 'idle', page: 'new'} : {phase: 'idle', picking: true}))}>{T.chooseRepo}</Button>
      </div>
    </div>
  );
}

function FlowBody() {
  const {s, set, toast} = use();
  const close = () => set(() => ({phase: 'idle'}));
  const cancel = () => { close(); toast(T.cancelled); };
  if (s.phase === 'consent') return <Consent onCancel={cancel} />;
  if (s.phase === 'code') return <Code onCancel={cancel} />;
  if (s.phase === 'expired' || s.phase === 'denied') return <Failed kind={s.phase} onClose={close} />;
  if (s.phase === 'done') return <Done onLater={close} />;
  return null;
}
const flowTitle = (s: S) => (s.phase === 'code' ? T.codeTitle : s.existing ? T.useExisting : T.title);

function DiscBody() {
  const {s, set, toast} = use();
  const running = s.clone?.state === 'running';
  return (
    <div className="gh-flow" data-testid="gh-disc">
      <ul className="gh-effects">
        <li data-kind="loses"><Icon name="cross" /><span>{T.discLoses(s.login)}</span></li>
        <li data-kind="keeps"><Icon name="check" /><span>{T.discKeeps}</span></li>
        <li data-kind="remote"><Icon name="github" /><span>{T.discGitHub}</span></li>
      </ul>
      <p className="gh-fine"><Icon name="key" />{T.discAssert}</p>
      {running ? <p className="gh-fine gh-bad" data-testid="gh-disc-blocked">{T.discBlocked}</p> : null}
      <div className="ig-row">
        <Button data-testid="gh-disc-cancel" size="page" variant="secondary" onPress={() => set(() => ({disc: false}))}>{T.cancel}</Button>
        <Button data-testid="gh-disc-go" size="page" variant="danger" isDisabled={running} onPress={() => {
          toast(T.discAsked);
          set(() => ({disc: false, notice: true, login: '', phase: 'idle', picking: false, selected: undefined, query: ''}));
        }}>{T.discGo}</Button>
      </div>
    </div>
  );
}

// ---------- The GitHub card (directions 1 and 2) ----------

function GitHubCard() {
  const {s, dir, set} = use();
  const inline = dir === 2;
  const connected = !!s.login;
  const busy = s.phase !== 'idle';
  return (
    <Surface pad="none" divided className="s-card gh-card" data-testid="gh-card" data-state={connected ? 'connected' : s.existing ? 'existing' : 'none'}>
      <div className="s-row s-marked" data-settings-row="github">
        <LetterMark mark="GH" tone={0} />
        <div className="s-lbl">
          <strong>GitHub</strong>
          <span className="s-desc" data-testid="gh-desc">{connected ? T.signedInAs(s.login) : s.existing ? T.existingDesc(EXISTING) : T.notConnectedDesc}</span>
        </div>
        <div className="s-val">
          {connected
            ? <StatusMark kind="success" tone="success" label={T.works} />
            : s.existing ? <StatusMark kind="neutral" tone="info" label={T.existingLabel} /> : <StatusMark tone="neutral" label={T.notConnected} />}
          {!connected && !(inline && busy) ? (
            <Button data-testid={s.existing ? 'gh-use-existing' : 'gh-connect'} size="row" variant="primary" onPress={() => set(() => ({phase: 'consent', notice: false}))}>
              {s.existing ? T.useExisting : T.connect}
            </Button>
          ) : null}
        </div>
        {s.notice ? <p className="s-editor" role="status" data-testid="gh-disc-notice">{T.discDone}</p> : null}
      </div>
      {s.existing && !connected && !busy ? (
        <div className="s-row"><p className="s-desc">{T.otherAccount} <code>gh auth logout</code></p></div>
      ) : null}
      {inline && busy ? (
        <div className="s-row gh-inline" data-testid="gh-inline-flow" role="group" aria-label={flowTitle(s)}>
          <p className="gh-inline-h"><strong>{flowTitle(s)}</strong></p>
          <FlowBody />
        </div>
      ) : null}
      {connected ? (
        <div className="s-row" data-testid="gh-footer">
          <span className="s-desc" data-testid="github-scopes">{T.scopesLine}</span>
          <div className="s-val">
            {!(inline && s.picking) ? (
              <Button data-testid="gh-open-repo" size="row" variant="secondary" onPress={() => set(() => (inline ? {picking: true, disc: false} : {page: 'new'}))}>{T.openRepo}</Button>
            ) : null}
            {!(inline && s.disc) ? <Button data-testid="gh-disconnect" size="row" variant="quiet" onPress={() => set(() => ({disc: true, picking: false}))}>{T.disconnect}</Button> : null}
          </div>
        </div>
      ) : null}
      {inline && connected && s.picking ? (
        <div className="s-row gh-inline gh-inline-pick" data-testid="gh-inline-pick">
          <div className="gh-inline-top">
            <p className="gh-inline-h"><strong>{T.pickTitle}</strong></p>
            <Button data-testid="gh-close-picker" size="row" variant="quiet" onPress={() => set(() => ({picking: false, selected: undefined, query: ''}))}><Icon name="cross" />{T.closePicker}</Button>
          </div>
          <Picker inline />
        </div>
      ) : null}
      {inline && connected && s.disc ? (
        <div className="s-row gh-inline" data-testid="gh-inline-disc" data-tone="danger" role="group" aria-label={T.discTitle}>
          <p className="gh-inline-h"><strong>{T.discTitle}</strong></p>
          <DiscBody />
        </div>
      ) : null}
    </Surface>
  );
}

/** Direction 1's dialog: the shortened connect dialog, inside the window. */
function Dialog() {
  const {s, set, toast} = use();
  const disc = s.disc;
  if (!disc && s.phase === 'idle') return null;
  const close = () => { set(() => (disc ? {disc: false} : {phase: 'idle'})); if (!disc && s.phase !== 'done') toast(T.cancelled); };
  return (
    <div className="gh-layer" data-testid="gh-dialog-layer">
      <div className="gh-scrim" />
      <div className="ah-modal ig-dlg gh-dlg">
        <div className="ah-dialog" role="dialog" aria-modal="true" aria-labelledby="gh-dlg-h" data-testid="gh-dialog" data-phase={disc ? 'disconnect' : s.phase}>
          <div className="ig-dh">
            <LetterMark mark="GH" tone={0} small />
            <h2 id="gh-dlg-h">{disc ? T.discTitle : flowTitle(s)}</h2>
            <Button data-testid="gh-x" size="row" variant="quiet" presentation="icon" aria-label={T.close} onPress={close}><Icon name="cross" /></Button>
          </div>
          <div className="ig-flow">{disc ? <DiscBody /> : <FlowBody />}</div>
        </div>
      </div>
    </div>
  );
}

// ---------- Choosing a repository (shared production components) ----------

function Picker({inline = false}: {inline?: boolean}) {
  const {s, set, toast} = use();
  const [since, setSince] = useState<'0' | '30' | '90' | '365'>('0');
  const choice = (r: CatalogRepo): RepoChoice => ({
    ...r,
    href: `#repo=${r.full_name}`,
    selected: s.selected === r.full_name,
    workspace: s.cloned.includes(r.full_name) ? 'same' : undefined,
    mark: s.cloned.includes(r.full_name) ? {label: 'Työtila', tone: 'ok'} : s.clone?.name === r.full_name && s.clone.state === 'running' ? {label: 'Kloonataan', tone: 'run'} : undefined,
  });
  const repos = REPOS.map(choice);
  const arrangement = arrange(repos, {login: s.login, query: s.query, since, now: CLOCK, taken: (r) => s.cloned.includes(r.full_name)});
  const exact = exactName(s.query);
  const hit = exact && repos.find((r) => r.full_name.toLowerCase() === exact.toLowerCase());
  const lookup = !exact ? undefined
    : hit ? {state: 'found' as const, name: exact, repo: hit}
      : exact.toLowerCase().startsWith(`${SAML_ORG}/`) ? {state: 'restricted' as const, name: exact, reason: T.samlNote(SAML_ORG)}
        : {state: 'not_found' as const, name: exact};
  const selected = REPOS.find((r) => r.full_name === s.selected);
  const running = s.clone?.state === 'running' && s.clone.name === s.selected;
  const details: DetailsState = !selected ? {kind: 'ready'}
    : running ? {kind: 'job'}
      : s.cloned.includes(selected.full_name) ? {kind: 'workspace', path: `~/src/${selected.full_name.split('/')[1]}`, onOpen: () => toast(T.openWorkspace(selected.full_name.split('/')[1]))}
        : {kind: 'ready'};
  const [modes, setModes] = useState<Record<string, 'full' | 'blobless'>>({});
  // RepoFinder's rows are links to a route; this page has none, so a click
  // selects in the round's state instead.
  const intercept = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a[href]');
    const href = a?.getAttribute('href') ?? '';
    if (href.startsWith('#repo=')) { e.preventDefault(); set(() => ({selected: href.slice(6)})); }
    else if (href === '#all') { e.preventDefault(); set(() => ({selected: undefined})); }
    else if (href.startsWith('#')) e.preventDefault();
  };
  const startClone = () => {
    if (!selected) return;
    const mode = (selected.size_kib ?? 0) >= largeKiB ? (modes[selected.full_name] ?? 'full') : 'full';
    set(() => ({clone: {name: selected.full_name, mode, state: 'running', stage: 'receiving', percent: 18}}));
  };
  const job = s.clone;
  const view: CloneCardView | undefined = job ? {kind: 'job', full_name: job.name, mode: job.mode, state: job.state, stage: job.stage, percent: job.percent, received_bytes: Math.round((REPOS.find((r) => r.full_name === job.name)?.size_kib ?? 0) * 1024 * job.percent / 100)} : undefined;
  const samlRefused = lookup?.state === 'restricted';
  return (
    <div className={`gh-picker${inline ? ' gh-picker-inline' : ''}`} data-testid="gh-picker" onClickCapture={intercept}>
      {view ? (
        <div className="gh-jobs">
          <CloneCard view={view} large={(REPOS.find((r) => r.full_name === view.full_name)?.size_kib ?? 0) >= largeKiB}
            onOpen={view.state === 'confirmed' ? () => toast(T.openWorkspace(view.full_name.split('/')[1])) : undefined}
            onCancel={() => { set(() => ({clone: undefined})); toast('Kloonaus peruttu. Keskeneräinen kansio poistettiin.'); }}
            onDismiss={() => set(() => ({clone: undefined}))} onRetry={noop} onRestart={noop} onRemove={noop} />
        </div>
      ) : null}
      <p className="gh-account" data-testid="gh-account"><LetterMark mark="GH" tone={0} small /><span>{T.pickLead(s.login)} {T.missing}</span></p>
      <div className="ah-clone-pick" data-selected={s.selected ? '' : undefined}>
        <RepoFinder arrangement={arrangement} query={s.query} onQuery={(q) => set(() => ({query: q}))} since={since} onSince={setSince} now={CLOCK} lookup={lookup} state="ready" />
        <RepoDetails key={s.selected ?? 'none'} repo={selected} now={CLOCK} back="#all" free={{free_bytes: 42_000_000_000}} state={details}
          mode={(selected && modes[selected.full_name]) ?? 'full'} onMode={(m) => selected && setModes((o) => ({...o, [selected.full_name]: m}))} onClone={startClone} />
      </div>
      {samlRefused ? (
        <div className="gh-saml" data-testid="gh-saml">
          <Button data-testid="gh-saml-fix" size="row" variant="secondary" onPress={() => toast(`https://github.com/orgs/${SAML_ORG}/sso avautuisi uuteen välilehteen.`)}><Icon name="external" />{T.samlFix}</Button>
        </div>
      ) : null}
    </div>
  );
}

/** Direction 1's place for the choice: Uusi työtila as production lays it
 * out, with the account named above the list. */
function NewPage() {
  const {s, set} = use();
  const connected = !!s.login;
  return (
    <div className="ah-clone-page gh-newpage" data-testid="gh-newpage">
      <header className="ah-clone-head">
        <h1>{nw.title}</h1>
        <p>{nw.intro('github', <span className="ah-mono">~/src</span>)}</p>
      </header>
      <section className="ah-clone-card" aria-label={nw.source}>
        <Segmented label={nw.source} size="row" value="github" onChange={noop}
          options={[{id: 'github', label: nw.cloneGitHub, icon: <Icon name="github" />}, {id: 'directory', label: nw.newDirectory, icon: <Icon name="folderPlus" />}]} />
        {connected ? <Picker /> : (
          <Callout tone="info" title="GitHub ei ole yhdistetty" data-testid="gh-newpage-connect"
            action={<Button data-testid="gh-newpage-connect-btn" size="row" variant="primary" onPress={() => set(() => ({phase: 'consent', notice: false}))}><Icon name="github" />{T.connect}</Button>}>
            <p>Yhdistä oma GitHub-tilisi, niin sen repot näkyvät tässä.</p>
          </Callout>
        )}
      </section>
    </div>
  );
}

// ---------- Habitat ----------

function Rail() {
  const {dir, set, toast} = use();
  const status = connectionStatus('live' as never, 'confirmed');
  return (
    <WorkspaceRail collapsed={false} serverLabel="habitat" connectionLabel={status.label} connectionTone={status.tone}
      sessionActions={<AccountShelf profile={{name: DISPLAY, email: '', avatar_url: ''}} onSettings={() => set(() => ({page: 'settings'}))} onLogout={() => toast('Uloskirjautuminen ei ole tässä demossa.')} />}
      adaptive={{places: [{id: 'home', testId: 'home-link', label: 'Etusivu', href: '/workspaces'}], search: {label: 'Hae', keyHint: 'Ctrl K', onOpen: noop}, filter: false}}
      now={<NowSections yours={[]} running={[]} />}
      onCreateWorkspace={() => (dir === 1 ? set(() => ({page: 'new'})) : toast('Uusi työtila -sivu on tämän suunnan ulkopuolella.'))}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      // biome-ignore lint/suspicious/noExplicitAny: the round passes what the rail draws here.
      {...({} as any)} />
  );
}

function SettingsView() {
  const {s, dir, set, toast} = use();
  const host = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (dir === 0) return;
    // The card goes where production's GitHub card stands: after the intro,
    // before the Gitea and GitLab rows.
    const find = () => {
      const gitea = host.current?.querySelector('.s-gitea');
      if (!gitea) return false;
      let el = gitea.previousElementSibling as HTMLElement | null;
      if (!el?.classList.contains('gh-slot')) { el = document.createElement('div'); el.className = 'gh-slot'; gitea.before(el); }
      setSlot(el);
      return true;
    };
    if (find()) return;
    const o = new MutationObserver(() => { if (find()) o.disconnect(); });
    if (host.current) o.observe(host.current, {childList: true, subtree: true});
    return () => o.disconnect();
  }, [dir]);
  const github = s.cloned.length > 0;
  return (
    <div className="ah-settings-layer" data-testid="settings-layer" ref={host}>
      <div className="ah-state">
        <AccountSettings signInProvider="local" profile={{name: DISPLAY, email: '', avatar_url: ''}} name={DISPLAY} csrf="prototype"
          routeSection="koodipalvelut" workspaces={workspacesOf(s)}
          // The imported list's trouble line follows the native state; the
          // production card itself stays hidden for a local person.
          nativeState={dir === 0 || !github ? undefined : s.login ? 'connected' : 'disconnected'}
          onNewWorkspace={() => (dir === 1 ? set(() => ({page: 'new'})) : toast('Uusi työtila -sivu on tämän suunnan ulkopuolella.'))}
          onNavigate={(p) => { if (!p.includes('koodipalvelut')) toast('Muut osiot eivät ole tässä demossa.'); }}
          onClose={() => toast('Etusivu ei ole tässä demossa.')} />
      </div>
      {slot && dir > 0 ? createPortal(<GitHubCard />, slot) : null}
    </div>
  );
}

function Browser({children}: {children: ReactNode}) {
  const {s} = use();
  const url = `${HOST}${s.page === 'new' ? '/workspaces/new' : '/settings/koodipalvelut'}`;
  return (
    <section className="gh-browser" data-testid="browser-window" aria-label="Selain (simuloitu)">
      <header>
        <span className="gh-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="gh-url"><Icon name="lock" /><span>{url}</span></span>
      </header>
      <div className="gh-viewport">{children}</div>
    </section>
  );
}

function Stage() {
  const {s, dir} = use();
  return (
    <Browser>
      <div className="gh-shell">
        <StatusBellProvider items={[]}>
          <AppShell mobileTitle="" rail={<Rail />} main={s.page === 'new' && dir === 1 ? <div className="gh-page-scroll"><NewPage /></div> : <SettingsView />} />
        </StatusBellProvider>
      </div>
      {dir === 1 ? <Dialog /> : null}
    </Browser>
  );
}

// ---------- The guide ----------

function hint(s: S, dir: number): string {
  const where = dir === 1 ? 'Habitatin ikkunassa' : 'GitHub-kortin sisällä';
  if (dir === 0) return 'Tuotanto sellaisenaan: Koodipalvelut näyttää paikallisesti kirjautuneelle vain Gitean ja GitLabin. Tuodut työtilat listaa silti GitHubista aiemmin päätteessä kloonatun resepti-api:n. Vaihda suuntaa yläreunasta.';
  if (s.disc) return s.clone?.state === 'running' ? 'Kloonaus on kesken, joten katkaisu odottaa.' : `Katkaisu kertoo ${where}, mitä lähtee ja mitä jää. Vahvista ja katkaise kysyisi pääsyavaimen.`;
  if (s.notice) return 'Yhteys katkaistu. Tuodut työtilat näyttää resepti-api:n yhä, ja sen rivi kertoo, ettei push onnistu ennen uutta yhteyttä. Kortti tarjoaa yhdistämistä uudelleen.';
  switch (s.phase) {
    case 'consent': return s.existing ? `Valmis gh-tunnus otetaan käyttöön vasta, kun sama lupa on luettu ${where}. Koodia ei tarvita.` : `Ennen koodia Habitat kertoo ${where}, mitä yhdistäminen antaa agenteille. Jatka hakee koodin palvelimen gh:lta.`;
    case 'code': return 'Koodi ja GitHubin osoite. Hyväksyntä tapahtuu omassa selaimessasi GitHubissa; simuloi alta, mitä GitHub vastasi.';
    case 'expired': return 'Koodi vanheni. Uusi koodi alkaa alusta; vanhaa hyväksyntää ei käytetä.';
    case 'denied': return 'Peruit GitHubissa. Yritä uudelleen palaa lupaan.';
    case 'done': return dir === 1 ? 'Yhdistetty. Valitse repo vie Uusi työtila -sivulle.' : 'Yhdistetty. Valitse repo avaa listan samaan korttiin.';
  }
  if (s.page === 'new' || s.picking) {
    if (s.clone?.state === 'running') return 'Kloonaus käynnissä. Sivulta voi poistua; palvelin jatkaa. Simuloi valmistuminen alta.';
    if (s.clone?.state === 'confirmed') return 'Valmis: Avaa työtila vie työtilaan.';
    if (s.query.includes(SAML_ORG)) return 'Organisaation repo ei näy listassa, koska sen SSO:ta ei ole hyväksytty GitHub CLI:lle. Haku kertoo syyn ja korjauksen; Habitat ei päätä pääsystä.';
    if (s.selected === CLONED) return 'Jo kloonattu repo: Avaa työtila, ei uutta kloonia.';
    return 'Hae tai valitse repo. Lukko merkitsee yksityisen. kettulabs/infra on iso, joten se tarjoaa kevyen kloonin.';
  }
  if (s.login) return 'Kortti kertoo tunnuksen ja oikeudet. Avaa repo työtilaksi tai katkaise yhteys.';
  if (s.existing) return 'Palvelimen gh:ssa on jo tunnus. Habitat ei korvaa sitä eikä yhdistä toista tiliä ohi sen; Käytä tätä tunnusta näyttää saman luvan.';
  return 'Kortti ennen yhdistämistä. Yhdistä GitHub aloittaa.';
}

function Guide({restart}: {restart: () => void}) {
  const {s, dir, set} = use();
  const now = current(s);
  const sims: [string, string, () => void][] = [];
  if (dir > 0 && s.phase === 'code') sims.push(
    ['sim-approve', 'GitHub hyväksyi', () => set(() => ({phase: 'done', login: LOGIN}))],
    ['sim-expire', 'Koodi vanheni', () => set(() => ({phase: 'expired'}))],
    ['sim-deny', 'Peruit GitHubissa', () => set(() => ({phase: 'denied'}))],
  );
  if (dir > 0 && s.clone?.state === 'running') sims.push(['sim-clone-done', 'Kloonaus valmis', () => set((p) => ({clone: {...p.clone!, state: 'confirmed', stage: 'verifying', percent: 100}, cloned: [...p.cloned, p.clone!.name]}))]);
  return (
    <aside className="gh-guide" data-testid="guide" aria-label="Demon tilanteet">
      <p className="gh-kicker">Tilanne</p>
      <ol>
        {SCNS.map(([scn, label], i) => (
          <li key={scn} aria-current={dir > 0 && scn === now ? 'step' : undefined}>
            <button type="button" data-testid={`guide-scn-${scn}`} disabled={dir === 0} onClick={() => set(() => scenario(scn, dir))}><span className="gh-gdot">{i + 1}</span>{label}</button>
          </li>
        ))}
      </ol>
      <div className="gh-next" data-testid="guide-hint" role="status">
        <p className="gh-kicker">Seuraava askel</p>
        <p>{hint(s, dir)}</p>
        {sims.length ? (
          <div className="gh-sims" role="group" aria-label="Simuloi">
            {sims.map(([id, label, go]) => <button key={id} type="button" data-testid={id} onClick={go}>{label}</button>)}
          </div>
        ) : null}
      </div>
      <button type="button" className="gh-restart" data-testid="restart" onClick={restart}><Icon name="refresh" /> Aloita alusta</button>
    </aside>
  );
}

// ---------- Review chrome ----------

function App({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [s, setS] = useState<S>(() => (direction === 0 ? {...fresh(), phase: 'idle'} : fresh()));
  const [note, setNote] = useState('');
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
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; document.documentElement.lang = 'fi'; }, [theme]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 4000); return () => clearTimeout(id); }, [note]);
  // The clone advances on the page's own clock; with reduced motion it
  // waits for the guide's "Kloonaus valmis" so a capture can settle.
  useEffect(() => {
    if (reduced || s.clone?.state !== 'running') return;
    const id = setTimeout(() => setS((p) => {
      if (!p.clone || p.clone.state !== 'running') return p;
      const percent = Math.min(100, p.clone.percent + 17);
      return percent >= 100
        ? {...p, clone: {...p.clone, state: 'confirmed', stage: 'verifying', percent: 100}, cloned: [...p.cloned, p.clone.name]}
        : {...p, clone: {...p.clone, percent, stage: percent > 85 ? 'checkout' : 'receiving'}};
    }), 900);
    return () => clearTimeout(id);
  }, [s.clone]);
  const set = (fn: (s: S) => Partial<S>) => setS((p) => ({...p, ...fn(p)}));
  const restart = () => { setS(direction === 0 ? {...fresh(), phase: 'idle'} : fresh()); setNote(''); setGen((g) => g + 1); };
  return (
    <C.Provider value={{s, dir: direction, set, toast: setNote}}>
      <div className={`gh-review variant-${direction}`} data-direction={direction}>
        <header className="rq-bar" ref={bar}>
          <strong>{title}</strong>
          <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
            <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
          <span className="rq-state">Simuloitu: ei verkkoa, nimet, tilit ja repot keksittyjä. Kello on {DAY} klo {NOW}.</span>
          <ol className="rq-lines" data-testid="direction-lines">
            {LINES.map((l, i) => <li key={l} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
          </ol>
          <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
        </header>
        <div className="gh-body">
          <Guide restart={restart} />
          <main className="gh-stage" key={gen}>
            <PiModelsProvider enabled={false}>
              <MemoryRouter initialEntries={['/settings/koodipalvelut']}>
                <Stage />
              </MemoryRouter>
            </PiModelsProvider>
          </main>
        </div>
        {note ? <p className="rq-toast" role="status" data-testid="rq-toast">{note}</p> : null}
      </div>
    </C.Provider>
  );
}

const reactRoot = createRoot(document.getElementById('root')!);
// Keep the shared reference wiring intact: its stage writes become React commits.
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => reactRoot.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n.replaceAll(' ', '\u00a0');
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
