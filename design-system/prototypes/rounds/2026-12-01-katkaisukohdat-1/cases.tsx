import {type ReactNode, useLayoutEffect, useRef, useState} from 'react';
import {clampConversationWidth, conversationMin, defaultConversationWidth, editorMin, maxConversationWidth} from '../../../../web/src/app/editor';
import {AccountShelf} from '../../../../web/src/components/Account';
import {BrowserEditor} from '../../../../web/src/components/BrowserEditor';
import {AssistantMessage, ConversationTimeline, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {EditorSplit} from '../../../../web/src/components/EditorSplit';
import {Markdown} from '../../../../web/src/components/Markdown';
import {AgentHeader, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail} from '../../../../web/src/components/Navigation';
import {OfferActions} from '../../../../web/src/components/OfferCard';
import {viewDownload} from '../../../../web/src/components/ViewOffer';
import {ViewHeader, ViewSplit} from '../../../../web/src/components/ViewPanel';
import {ComposerModelPicker} from '../../../../web/src/components/ComposerModelPicker';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {HomeWorkspaces} from '../../../../web/src/components/HomeWorkspaces';
import {type ModelChoice, ModelPicker} from '../../../../web/src/components/ModelPicker';
import {AccountSettings} from '../../../../web/src/components/Account';
import {settingsSection} from '../../../../web/src/app/settingsRoute';
import {useLocation, useNavigate} from 'react-router';
import {Composer} from '../../../../web/src/components/composer/Composer';
import type {Viewport} from './harness';
import {type Case, fact, isShown, minHeight, minWidth, reachable, widthOf} from './kit';

const noop = () => {};

// ---------------------------------------------------------------- the app

function Rail({collapsed, onToggle}: {collapsed: boolean; onToggle: () => void}) {
  return (
    <WorkspaceRail
      adaptive={{places: [], search: {label: 'Hae', keyHint: 'Ctrl K', onOpen: noop}, filter: false}}
      collapsed={collapsed}
      serverLabel="esimerkki.test"
      connectionLabel="Yhdistetty"
      connectionTone="success"
      filterValue=""
      resultSummary="3 työtilaa"
      listState="ready"
      now={
        <NowSections
          collapsed={collapsed}
          yours={[
            {agentId: 'pi:example', title: 'Lokakuun kuukausiraportti', href: '/agents/pi:example', activityLabel: 'Uusi vastaus', controlLabel: '', attentionLabel: 'Uusi', workspaceId: 'ws_budjetti', workspaceName: 'budjetti-2027', detail: 'budjetti-2027 · Uusi vastaus', selected: true},
            {agentId: 'pi:asks', title: 'Etusivun kuvagalleria', href: '/agents/pi:asks', activityLabel: 'Kysyy sinulta', controlLabel: '', question: true, workspaceId: 'ws_kotisivu', workspaceName: 'kotisivu', detail: 'kotisivu · Kysyy sinulta'},
          ]}
          running={[
            {agentId: 'pi:working', title: 'Laskutusnäkymän taulukko', href: '/agents/pi:working', activity: 'working', activityLabel: 'Työskentelee', controlLabel: '', workspaceId: 'ws_asiakas', workspaceName: 'asiakasportaali', detail: 'asiakasportaali · Työskentelee'},
          ]}
        />
      }
      onToggle={onToggle}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf name="Alice Example" onSettings={noop} onLogout={noop} />}
    >
      <WorkspaceNavRow name="budjetti-2027" href="/workspaces/ws_budjetti" selected />
      <WorkspaceNavRow name="kotisivu" href="/workspaces/ws_kotisivu" />
      <WorkspaceNavRow name="asiakasportaali" href="/workspaces/ws_asiakas" />
    </WorkspaceRail>
  );
}

function Shell({children, collapsed: initially = false, title = 'Lokakuun kuukausiraportti'}: {children: ReactNode; collapsed?: boolean; title?: string}) {
  const [collapsed, setCollapsed] = useState(initially);
  return <AppShell mobileTitle={title} rail={<Rail collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />} main={children} />;
}

const answer = `Kokosin lokakuun luvut raporttiin. Myynti oli **84 600 €**, ja kolme suurinta asiakasta toivat siitä 61 %.

| Asiakas | Myynti | Muutos |
| --- | ---: | ---: |
| Pohjolan Kaluste | 24 100 € | +8 % |
| Saaristo Logistiikka | 17 900 € | −3 % |
| Kuusela & Pojat | 9 600 € | +21 % |

Raportti on tiedostossa \`raportit/2026-10.html\`. Haluatko, että lisään vertailun syyskuuhun?`;

const models: ModelChoice[] = [
  {id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5'},
  {id: 'claude-opus-5-5', name: 'Claude Opus 5.5'},
  {id: 'claude-fable-5-2', name: 'Claude Fable 5.2 1M'},
  {id: 'claude-sonnet-5', name: 'Claude Sonnet 5'},
].map((m) => ({...m, provider: 'claude-bridge', thinking_levels: ['off', 'low', 'medium', 'high']})) as ModelChoice[];

function Picker() {
  const [selected, setSelected] = useState('claude-opus-5-5');
  const [thinking, setThinking] = useState('medium');
  return (
    <ComposerModelPicker model={`claude-bridge/${selected}`} thinking={thinking} models={models}>
      {(close) => (
        <>
          <ModelPicker models={models} selected={selected} thinking={thinking} onSelect={setSelected} onThinking={setThinking} />
          <div className="md-picker-actions">
            <a href="/settings/ai#default-model">Muuta oletusmallia</a>
            <ControlButton variant="primary" size="page" onPress={close}>Valitse</ControlButton>
          </div>
        </>
      )}
    </ComposerModelPicker>
  );
}

function Conversation({picker = false}: {picker?: boolean}) {
  const [value, setValue] = useState('');
  const [details, setDetails] = useState(false);
  return (
    <ConversationFrame>
      <AgentHeader
        title="Lokakuun kuukausiraportti"
        activityLabel="Odottaa sinua"
        controlLabel=""
        workspaceLabel="budjetti-2027"
        workspaceHref="/workspaces/ws_budjetti"
        detailsExpanded={details}
        onToggleDetails={() => setDetails(!details)}
        settings={{model: 'claude-opus-5-5', thinking: 'medium'}}
      />
      <ConversationStream>
        <ConversationTimeline
          state="ready"
          onJumpToLatest={noop}
          items={[
            {id: 'u', content: <UserMessage sourceText="Tee lokakuun myynnistä raportti ja näytä kolme suurinta asiakasta." onCopy={noop} />},
            {id: 'a', content: <AssistantMessage onCopy={noop}><Markdown text={answer} /></AssistantMessage>},
          ]}
        />
      </ConversationStream>
      <Composer
        value={value}
        onChange={setValue}
        activity="idle"
        selectedWorkingMode="steer"
        onModeChange={noop}
        onSendNow={noop}
        onSteer={noop}
        onFollowUp={noop}
        queue={undefined}
        onRestoreQueue={noop}
        modelPicker={picker ? <Picker /> : undefined}
        sources={{commands: async () => ({answered_by: 'running', commands: []}), files: async () => ({files: [], matched: 0, truncated: false}), tree: async () => ({folders: [], changed: 0, truncated: false}), workspaceName: 'budjetti-2027'}}
      />
    </ConversationFrame>
  );
}

/** The split's own width, as ResizeObserver reports it. */
function useBox(vp: Viewport) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState(vp.w);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setBox(el.clientWidth);
    read();
    const o = new ResizeObserver(read);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, box] as const;
}

// ------------------------------------------------- a view beside the conversation

const view = {view_id: 'vabcdefghijklmnopqrstuvwxyz', title: 'Myyntiraportti.html', entry: 'Myyntiraportti.html', files: 1, bytes: 24576, created_at: '2026-10-25T12:00:00Z'};
const viewPanelMin = 320, viewConversationMin = 360, divider = 1;

/** ViewHost.tsx's sizing: half the window by default, bounded by
 * panelBounds(total). Production gives it window.innerWidth; the proposal
 * gives it the split's own width. */
function ViewCase({vp, measure}: {vp: Viewport; measure: 'window' | 'split'}) {
  const [ref, box] = useBox(vp);
  const total = measure === 'window' ? vp.w : box;
  const [width, setWidth] = useState(Math.round(vp.w * 0.5));
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState(false);
  // The proposal also counts the divider's own pixel (G in breakpoints.md).
  const max = Math.max(viewPanelMin, total - viewConversationMin - (measure === 'split' ? divider : 0));
  const shown = Math.min(Math.max(width, viewPanelMin), max);
  return (
    <div className="bk-split-box" ref={ref}>
      <ViewSplit
        open={open}
        expanded={expanded}
        width={shown}
        min={viewPanelMin}
        max={max}
        onResize={setWidth}
        onReset={() => setWidth(Math.round(vp.w * 0.5))}
        onShowConversation={() => setExpanded(false)}
        panel={
          <section className="ah-view-pane" aria-label="Näkymä Myyntiraportti.html" data-testid="view-panel">
            <ViewHeader
              title={view.title}
              expanded={expanded}
              onToggleExpanded={() => setExpanded(!expanded)}
              actions={<OfferActions label={view.title} onTab={noop} download={viewDownload(view)} />}
              onClose={() => setOpen(false)}
            />
            {/* The agent's page is an isolated frame in production; here its content is drawn in place. */}
            <div className="ah-view-frame"><Report /></div>
          </section>
        }
      >
        <Conversation />
      </ViewSplit>
    </div>
  );
}

function Report() {
  return (
    <div className="bk-report">
      <h4>Lokakuun myynti</h4>
      <p className="bk-report-total">84 600 €</p>
      <div className="bk-bars" aria-hidden="true">{[62, 48, 71, 55, 84].map((h, i) => <span key={i} style={{height: `${h}%`}} />)}</div>
      <table>
        <tbody>
          <tr><td>Pohjolan Kaluste</td><td>24 100 €</td></tr>
          <tr><td>Saaristo Logistiikka</td><td>17 900 €</td></tr>
          <tr><td>Kuusela &amp; Pojat</td><td>9 600 €</td></tr>
        </tbody>
      </table>
    </div>
  );
}

const viewProbes = [
  fact((root) => { const w = widthOf(root, '.ah-rail'); return w ? {ok: true, text: `Navigaatio ${Math.round(w)} px, jaolle jää ${Math.round(widthOf(root, '.bk-split-box') ?? 0)} px`} : undefined; }),
  minWidth('.ah-view-conversation', 'Keskustelu', viewConversationMin, 'vähimmäisleveys on'),
  minWidth('.ah-view-pane', 'Näkymä', viewPanelMin, 'vähimmäisleveys on'),
  fact((root) => isShown(root, '.ah-view-pane') && !isShown(root, '.ah-view-conversation') ? {ok: true, text: 'Näkymä peittää keskustelun; Sulje palaa keskusteluun'} : undefined),
  reachable('[data-testid="view-panel"] button[aria-label^="Sulje"], [data-testid="view-panel"] [data-testid="close-view"]', 'Näkymän Sulje'),
];

// ------------------------------------------------ the editor beside the conversation

const source = `package raportti

import (
\t"fmt"
\t"sort"
)

// Suurimmat palauttaa n suurinta asiakasta myynnin mukaan.
func Suurimmat(myynti map[string]float64, n int) []string {
\tnimet := make([]string, 0, len(myynti))
\tfor nimi := range myynti {
\t\tnimet = append(nimet, nimi)
\t}
\tsort.Slice(nimet, func(i, j int) bool { return myynti[nimet[i]] > myynti[nimet[j]] })
\tif len(nimet) > n {
\t\tnimet = nimet[:n]
\t}
\treturn nimet
}

func Tulosta(myynti map[string]float64) {
\tfor _, nimi := range Suurimmat(myynti, 3) {
\t\tfmt.Printf("%-24s %10.2f €\\n", nimi, myynti[nimi])
\t}
}
`;

function Editor() {
  const [picker, setPicker] = useState(false);
  return (
    <BrowserEditor
      document={{path: 'raportti/suurimmat.go', content: source, revision: 0}}
      directories={{'': {entries: [{name: 'raportti', kind: 'directory'}, {name: 'main.go', kind: 'file'}]}, raportti: {entries: [{name: 'suurimmat.go', kind: 'file'}]}}}
      onLoadDirectory={noop}
      picker={picker}
      dirty={false}
      saving={false}
      loading={false}
      onPicker={() => setPicker(!picker)}
      onOpen={() => setPicker(false)}
      onChange={noop}
      onSave={noop}
      onReload={noop}
      onImportNow={noop}
      onUndoImport={noop}
      onReimport={noop}
    />
  );
}

const editorSplitMin = editorMin + conversationMin;

/** WorkspaceEditor.tsx's sizing. Production clamps the conversation column
 * against window.innerWidth and stacks the panes at a window of 800 px or
 * less. The proposal clamps against the split's own width, and where the
 * split cannot hold both minimums it shows one surface at a time behind the
 * strip production already has; the stack stays where the window is narrow
 * and tall enough for both stacked minimums. */
function EditorCase({vp, rule}: {vp: Viewport; rule: 'window' | 'split'}) {
  const [ref, box] = useBox(vp);
  const total = rule === 'window' ? vp.w : box - divider;
  const [width, setWidth] = useState(defaultConversationWidth(vp.w));
  const [collapsed, setCollapsed] = useState(false);
  const [surface, setSurface] = useState<'editor' | 'conversation'>('editor');
  const stacks = vp.w <= 800 && vp.h > 600;
  const single = rule === 'split' && box < editorSplitMin + divider && !stacks;
  const showConversation = single && surface === 'conversation';
  return (
    <div className={`bk-split-box${single ? ' bk-single' : ''}${showConversation ? ' bk-single-conversation' : ''}`} ref={ref}>
      {showConversation ? (
        <button type="button" className="ah-editor-strip bk-return" data-testid="show-editor" aria-label="Näytä editori" title="Näytä editori" onClick={() => setSurface('editor')}>
          <span className="ah-editor-strip-label">Editori</span>
        </button>
      ) : null}
      <EditorSplit
        open
        collapsed={single ? !showConversation : collapsed}
        width={clampConversationWidth(width, total)}
        min={conversationMin}
        max={maxConversationWidth(total)}
        editor={<Editor />}
        strip={{label: 'Odottaa sinua', working: false, unread: true}}
        onResize={(next) => setWidth(next)}
        onCollapse={single ? noop : setCollapsed}
        onReset={() => setWidth(defaultConversationWidth(vp.w))}
        onShowConversation={() => (single ? setSurface('conversation') : setCollapsed(false))}
      >
        <Conversation />
      </EditorSplit>
    </div>
  );
}

const editorProbes = [
  fact((root) => { const w = widthOf(root, '.ah-rail'); return w ? {ok: true, text: `Navigaatio ${Math.round(w)} px, jaolle jää ${Math.round(widthOf(root, '.bk-split-box') ?? 0)} px`} : undefined; }),
  fact((root) => {
    const pane = root.querySelector('.ah-editor-pane'), conv = root.querySelector('.ah-editor-conversation');
    if (!pane || !conv || !isShown(root, '.ah-editor-pane') || !isShown(root, '.ah-editor-conversation')) return undefined;
    const stacked = getComputedStyle(pane.parentElement!).flexDirection === 'column';
    return stacked ? {ok: true, text: 'Editori ja keskustelu ovat pinossa'} : undefined;
  }),
  (root: HTMLElement, vp: Viewport) => {
    const split = root.querySelector('.ah-editor-split');
    const stacked = split ? getComputedStyle(split).flexDirection === 'column' : false;
    if (stacked) return [...minHeight('.ah-editor-pane', 'Editori', 235, 'pinon vähimmäiskorkeus on')(root, vp), ...minHeight('.ah-editor-conversation', 'Keskustelu', 330, 'pinon vähimmäiskorkeus on')(root, vp)];
    // One surface at a time takes the whole split, whatever its width.
    if (root.querySelector('.bk-single')) return [];
    return [...minWidth('.ah-editor-pane', 'Editori', editorMin, 'mitoitustavoite on')(root, vp), ...minWidth('.ah-editor-conversation', 'Keskustelu', conversationMin, 'vähimmäisleveys on')(root, vp)];
  },
  fact((root) => isShown(root, '.ah-editor-strip:not(.bk-return)') ? {ok: true, text: 'Yksi pinta kerrallaan: editori, ja keskustelu palaa reunan kaistasta'} : undefined),
  fact((root) => isShown(root, '.bk-return') ? {ok: true, text: 'Yksi pinta kerrallaan: keskustelu, ja editori palaa reunan kaistasta'} : undefined),
];

// ------------------------------------------------------------ home and settings

export const RECAPS: Record<string, string> = {
  'pi:example': 'Kokosin lokakuun luvut raporttiin. Haluatko, että lisään vertailun syyskuuhun?',
  'pi:asks': 'Galleriaan mahtuu kolme tai neljä kuvaa rinnakkain. Kumman valitsen?',
  'pi:working': 'Lisään taulukkoon sarakkeen eräpäivälle ja lajittelun.',
  'pi:quiet': 'Aukioloajat on päivitetty joulun ajalle, ja muutos on commitoitu.',
};
const workspaces = [
  {workspace_id: 'ws_budjetti', name: 'budjetti-2027'},
  {workspace_id: 'ws_kotisivu', name: 'kotisivu'},
] as never[];
const conversation = (id: string, title: string, workspace: string, extra: object) => ({id, href: `/agents/${id}`, title, workspace, workspaceId: workspace === 'budjetti-2027' ? 'ws_budjetti' : 'ws_kotisivu', browserSession: true, process: 'daemon_managed_live', ...extra});
const conversations = [
  conversation('pi:example', 'Lokakuun kuukausiraportti', 'budjetti-2027', {attention: 'new'}),
  conversation('pi:working', 'Laskutusnäkymän taulukko ja eräpäivien lajittelu', 'budjetti-2027', {command: 'accepted'}),
  conversation('pi:asks', 'Etusivun kuvagalleria', 'kotisivu', {pendingQuestion: true}),
  conversation('pi:quiet', 'Kirjaston aukioloajat joulun ajalle', 'kotisivu', {}),
] as never[];

function Home({rule}: {rule: 'window' | 'content'}) {
  return (
    <Shell title="Etusivu">
      <div className={rule === 'content' ? 'bk-content-columns' : undefined}>
        <HomeWorkspaces workspaces={workspaces} conversations={conversations} onCreate={noop} onNew={noop} />
      </div>
    </Shell>
  );
}

function Settings({rule}: {rule: 'window' | 'content'}) {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <Shell title="Asetukset">
      <div className={rule === 'content' ? 'bk-content-rules' : undefined} style={{display: 'contents'}}>
        <AccountSettings name="Alice Example" onClose={noop} onLogout={noop} routeSection={settingsSection(location.pathname)} onNavigate={navigate} />
      </div>
    </Shell>
  );
}

const columns = (els: Element[]) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size;
const homeProbes = [
  fact((root) => {
    const grid = root.querySelector('.ah-home-grid');
    if (!grid) return undefined;
    const cards = [...grid.children], w = cards[0].getBoundingClientRect().width;
    const wrapped = cards.filter((c) => { const t = c.querySelector('.ah-home-card-title'); return t ? t.getBoundingClientRect().height > parseFloat(getComputedStyle(t).lineHeight) * 1.5 : false; });
    return {ok: !wrapped.length, el: wrapped[0] ?? grid, text: `Korttialue ${Math.round(grid.getBoundingClientRect().width)} px, ${columns(cards)} ${columns(cards) === 1 ? 'palsta' : 'palstaa'}, kortti ${Math.round(w)} px${wrapped.length ? `: ${wrapped.length} otsikko rivittyy` : ''}`};
  }),
];
const soundProbes = [
  fact((root) => {
    const grid = root.querySelector('.ss-tiles');
    if (!grid) return undefined;
    const tiles = [...grid.children], w = tiles[0].getBoundingClientRect().width;
    const wrapped = tiles.filter((t) => { const name = t.querySelector('.ss-tile-name'); return name ? name.getClientRects().length > 0 && name.getBoundingClientRect().height > parseFloat(getComputedStyle(name).lineHeight) * 1.5 : false; });
    return {ok: !wrapped.length, el: wrapped[0] ?? grid, text: `Äänten alue ${Math.round(grid.getBoundingClientRect().width)} px, ${columns(tiles)} rinnakkain, laatta ${Math.round(w)} px${wrapped.length ? `: ${wrapped.length} nimeä rivittyy` : ''}`};
  }),
];
const settings = (id: string, title: string, w: number, h: number) => {
  const row = pair(id, title, w, h, {label: 'ikkunan leveys päättää laattojen määrän (rajat 1100, 900 ja 600 px)', render: () => <Settings rule="window" />}, {label: 'laatat täyttävät oman palstansa, vähintään 132 px kukin', render: () => <Settings rule="content" />}, soundProbes);
  return {...row, frames: row.frames.map((f) => ({...f, route: '/settings/sounds'}))};
};

const sheetOr = (selector: string, name: string) => fact((root) => {
  const el = root.querySelector(selector);
  if (!el) return {ok: false, text: `${name} ei auennut`};
  const f = root.getBoundingClientRect(), r = el.getBoundingClientRect();
  const sheet = Math.abs(f.bottom - r.bottom) <= 12 && r.width >= f.width - 24;
  return {ok: true, text: `${name} on ${sheet ? 'alalaidan arkki koko leveydellä' : `ankkuroitu valikko, ${Math.round(r.width)} px leveä`}`};
});
const accountProbes = [
  fact((root) => ({ok: true, text: root.querySelector('.ah-mobile-toolbar') && getComputedStyle(root.querySelector('.ah-mobile-toolbar')!).display !== 'none' ? 'Navigaatio on laatikko' : 'Navigaatio on palsta'})),
  sheetOr('.ah-account-menu', 'Tilivalikko'),
  reachable('.ah-account-menu [role="menuitem"]:last-of-type, .ah-account-menu [data-testid="logout-open"]', 'Valikon viimeinen rivi'),
];
const modelProbes = [
  sheetOr('[data-testid="composer-model-menu"]', 'Mallin valinta'),
  reachable('[data-testid="composer-model-menu"] .md-picker-actions button', 'Valitse-painike'),
  fact((root) => {
    const menu = root.querySelector('[data-testid="composer-model-menu"]'), field = root.querySelector('.ah-composer textarea, .ah-composer [contenteditable]');
    if (!menu || !field) return undefined;
    const m = menu.getBoundingClientRect(), c = field.getBoundingClientRect();
    const covered = m.top < c.bottom && m.bottom > c.top && m.left < c.right && m.right > c.left;
    return {ok: true, text: covered ? 'Valikko peittää kirjoituskentän' : 'Kirjoituskenttä jää näkyviin valikon alle'};
  }),
];

// ------------------------------------------------------------------ cases

const pair = (id: string, title: string, w: number, h: number, now: {label: string; render: (vp: Viewport) => ReactNode}, next: {label: string; render: (vp: Viewport) => ReactNode}, probes: Case['rows'][number]['frames'][number]['probes'], alt?: {label: string; render: (vp: Viewport) => ReactNode}, open?: string[]): Case['rows'][number] => ({
  id, title,
  frames: [
    {side: 'now', w, h, probes, open, ...now},
    {side: 'next', w, h, probes, open, ...next},
    ...(alt ? [{side: 'alt' as const, w, h, probes, open, ...alt}] : []),
  ],
});

const viewNow = {label: 'näkymän leveys lasketaan ikkunasta', render: (vp: Viewport) => <Shell><ViewCase vp={vp} measure="window" /></Shell>};
const viewNext = {label: 'näkymän leveys lasketaan jaon omasta tilasta', render: (vp: Viewport) => <Shell><ViewCase vp={vp} measure="split" /></Shell>};
const editorNow = {label: 'keskustelun leveys lasketaan ikkunasta; pino vasta 800 px:n ikkunassa', render: (vp: Viewport) => <Shell><EditorCase vp={vp} rule="window" /></Shell>};
const editorNext = {label: 'jako mittaa itsensä; alle 880 px:n jaossa yksi pinta kerrallaan', render: (vp: Viewport) => <Shell><EditorCase vp={vp} rule="split" /></Shell>};

export const CASES: Case[] = [
  {
    id: 'navigaatio',
    title: '1. Navigaatio auki, 801–1100 px',
    note: 'Heti 800 px:n yläpuolella navigaatio vie 296 px, joten sisältö on kapeampi kuin puhelimessa. Näkymäpaneelin leveys ja sen rajat lasketaan silti koko ikkunasta.',
    rows: [
      pair('nav-820', 'Näkymä auki, navigaatio auki', 820, 700, viewNow, viewNext, viewProbes),
      pair('nav-1024', 'Näkymä auki, navigaatio auki', 1024, 768, viewNow, viewNext, viewProbes, {label: 'navigaatio kapenee itse paneelin ajaksi (kysymys 2)', render: (vp) => <Shell collapsed><ViewCase vp={vp} measure="split" /></Shell>}),
      pair('nav-1100', 'Näkymä auki, navigaatio auki', 1100, 768, viewNow, viewNext, viewProbes),
    ],
  },
  {
    id: 'editori',
    title: '2. Editori auki keskustelun vieressä',
    note: 'Editorin mitoitus tavoittelee 560 px editorille ja 320 px keskustelulle (880 px), mutta laskee ne ikkunasta. Navigaation vieressä jako on kapeampi, ja editori puristuu.',
    rows: [
      pair('ed-1024', 'Editori auki, navigaatio auki', 1024, 768, editorNow, editorNext, editorProbes),
      pair('ed-1280', 'Editori auki, navigaatio auki', 1280, 800, editorNow, editorNext, editorProbes),
    ],
  },
  {
    id: 'vaaka',
    title: '3. Puhelin vaakasuunnassa (matala ikkuna)',
    note: 'Leveys voi ylittää 800 px, vaikka korkeutta on alle 400 px. Leveä vaakapuhelin saa työpöydän kehyksen ja navigaation, kapeampi saa pinon, jonka vähimmäiskorkeudet (235 + 330 px) eivät mahdu ruutuun.',
    rows: [
      pair('land-844', 'Editori auki', 844, 390, editorNow, editorNext, editorProbes),
      pair('land-740', 'Editori auki', 740, 360, editorNow, editorNext, editorProbes),
      pair('land-view-844', 'Näkymä auki', 844, 390, viewNow, viewNext, viewProbes),
    ],
  },
  {
    id: 'valikot',
    title: '4. Tilivalikko ja koko näytön valikot, 700–800 px',
    note: 'Navigaatio on laatikko 800 px:stä alaspäin, mutta tilivalikko muuttuu alalaidan arkiksi vasta 700 px:ssä ja mallin valinta 760 px:ssä.',
    rows: [
      pair('menu-720', 'Tilivalikko auki laatikosta', 720, 800, {label: 'laatikko, ja sen päällä ankkuroitu valikko (raja 700 px)', render: () => <Shell><Conversation /></Shell>}, {label: 'laatikko, ja valikko alalaidan arkkina kuten puhelimessa (raja 800 px)', render: () => <Shell><Conversation /></Shell>}, accountProbes, undefined, ['[data-testid="navigation-open"]', '.ah-account-shelf button']),
      pair('menu-780', 'Mallin valinta auki', 780, 700, {label: 'ankkuroitu valikko kentän yllä (raja 760 px)', render: () => <Shell><Conversation picker /></Shell>}, {label: 'alalaidan arkki (raja 800 px)', render: () => <Shell><Conversation picker /></Shell>}, modelProbes, undefined, ['[data-testid="composer-model-picker"]']),
    ],
  },
  {
    id: 'sisalto',
    title: '5. Rivit ja kortit oman palstansa mukaan',
    note: 'Sama sisältöpalsta voi olla kapea leveässä ikkunassa (navigaatio auki) ja leveä kapeassa. Ikkunan leveyttä kysyvä sääntö osuu silloin väärään kohtaan.',
    rows: [
      pair('home-1024', 'Etusivun kortit, navigaatio auki', 1024, 768, {label: 'kaksi palstaa, koska ikkuna on yli 700 px', render: () => <Home rule="window" />}, {label: 'korttialue alle 760 px: yksi palsta', render: () => <Home rule="content" />}, homeProbes),
      pair('home-690', 'Etusivun kortit, navigaatio laatikossa', 690, 768, {label: 'yksi palsta, koska ikkuna on alle 700 px', render: () => <Home rule="window" />}, {label: 'korttialue alle 760 px: yksi palsta', render: () => <Home rule="content" />}, homeProbes),
      settings('set-1280', 'Asetukset: äänet, leveä ikkuna', 1280, 800),
      settings('set-860', 'Asetukset: äänet, kapea ikkuna', 860, 760),
    ],
  },
];
