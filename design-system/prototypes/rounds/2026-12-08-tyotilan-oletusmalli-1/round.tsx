import {createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Button as AriaButton, Dialog, DialogTrigger, Popover} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/app/WorkspaceHeader.css';
import {ControlButton, Segmented} from '../../../../web/src/components/ControlElements';
import {DefaultModelRow} from '../../../../web/src/components/DefaultModelRow';
import {Icon} from '../../../../web/src/components/Icon';
import {ModelChip} from '../../../../web/src/components/ModelChip';
import {ModelField} from '../../../../web/src/components/ModelField';
import {ModelListPicker} from '../../../../web/src/components/ModelListPicker';
import {modelDisplayName} from '../../../../web/src/components/modelPresentation';
import {Surface} from '../../../../web/src/components/Surface';
import {WorkerModel} from '../../../../web/src/components/WorkerHeader';
import {WorkspaceStrip} from '../../../../web/src/components/WorkspaceStrip';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {DAY, DISPLAY, key, MODELS, NEW_TITLES, NOW, PARENT, PERSONAL, type Pick, type ProfileId, PROFILES, same, type Worker, WORKERS, WORKSPACES, WS_DEFAULT, type WsId} from './text';
import './round.css';

export const title = 'Työtilan oletusmalli 1: missä se asetetaan, mihin se tallentuu ja minkä mallin työntekijä saa';
export const check = {
  ready: '[data-testid="sec-where"]',
  clicks: [
    ['[data-testid="segment-kirjasto-api"]', '[data-testid="conv-model-gpt-6-astra"]', '[data-testid="also-default"]', '[data-testid="conv-commit"]', '[data-testid="segment-sonnet"]', '[data-testid="worker-start"]'],
    ['[data-testid="ws-model-tile"]', '[data-testid="tile-model-gpt-6-astra"]', '[data-testid="tile-commit"]', '[data-testid="segment-kirjasto-api"]', '[data-testid="conv-model-deepseek-chat"]', '[data-testid="also-default"]', '[data-testid="conv-commit"]', '[data-testid="worker-start"]', '[data-testid="segment-aurinkokello"]', '[data-testid="ws-model-tile"]', '[data-testid="tile-personal"]'],
    ['[data-testid="ws-row-kirjasto-api-trigger"]', '[data-testid="ws-row-kirjasto-api-model-claude-haiku-5-5"]', '[data-testid="ws-row-kirjasto-api-commit"]', '[data-testid="segment-kirjasto-api"]', '[data-testid="worker-start"]', '[data-testid="ws-reset-kirjasto-api"]'],
    ['[data-testid="ws-model-tile"]', '[data-testid="tile-model-gpt-6-astra"]', '[data-testid="tile-commit"]', '[data-testid="worker-start"]', '[data-testid="repo-commit"]', '[data-testid="worker-start"]', '[data-testid="segment-kirjasto-api"]', '[data-testid="conv-model-claude-opus-5-5"]', '[data-testid="also-default"]', '[data-testid="conv-commit"]', '[data-testid="repo-discard"]'],
  ],
};

// workspace-default-models, round 1. Today a person has one default model:
// Pi's ~/.pi/agent/settings.json, set in Settings › Tekoäly › Oletusmalli or
// with the composer's one-list picker. The round shows "Nykyään" first and
// then three directions on one axis: where the workspace default lives and
// who owns it.
//   1 · Työtilan ruutu  personal per-workspace setting, a Malli tile in the
//                       workspace header beside Ääni; workers: profile →
//                       workspace default → personal default.
//   2 · Asetusten lista personal per-workspace setting, a list under
//                       Settings › Tekoäly; workers: profile → the spawning
//                       conversation's model → workspace → personal.
//   3 · Repositoriossa  committed .pi/settings.json, shared with everyone
//                       who uses the repository; Pi reads it natively, so
//                       workers in worktrees get it from the commit.
// Shared: WorkspaceStrip, DefaultModelRow, ModelField, ModelListPicker,
// ModelChip, WorkerModel, Segmented, ControlButton and Surface from
// production. Round-local: the Malli tile, the composer box, the worker
// list and the storage card. Nothing is fetched.

setPersonalLanguage('fi');
const NAMES = ['Nyt', '1 · Ruutu', '2 · Lista', '3 · Repo'];
const LINES = [
  'Nyt: yksi oma oletus kaikille työtiloille (Asetukset › Tekoäly). Työntekijä saa profiilinsa mallin tai oman oletuksesi, eikä näkymä kerro kumman.',
  '1 · Ruutu (suositus): työtilan sivun yläriville tulee Malli-ruutu Äänen viereen. Oma asetuksesi, vain sinulle. Työntekijä: profiili → työtilan oletus → oma oletus.',
  '2 · Lista: Asetukset › Tekoäly saa listan Työtilojen oletukset. Oma asetuksesi. Työntekijä: profiili → käynnistäneen keskustelun malli → työtilan oletus → oma oletus.',
  '3 · Repo: oletus on repositorion tiedostossa .pi/settings.json, ja se koskee kaikkia repositorion käyttäjiä. Työntekijä: profiili → repositorion oletus (commitoitu) → oma oletus.',
];
const RECOMMEND = 'Suositus: 1 · Ruutu. Oletus asetetaan siellä, missä työtilaa katsotaan, ja sääntö on sama keskustelulle, apurille, spinoffille ja ajastukselle. Jos repositoriossa on jo .pi/settings.json, ruutu näyttää sen lähteenä (Pi lukee sen joka tapauksessa).';

const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(['light', 'dark']) as 'light' | 'dark';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(param.get('v') ?? 1) - 1));

// ---------- State ----------

type S = {
  ws: WsId;
  personal: Pick;
  /** Directions 1–2: the personal per-workspace default. Direction 3: the
   * working tree's .pi/settings.json, which a conversation in the main
   * checkout reads. */
  wsDef: Record<WsId, Pick | undefined>;
  /** Direction 3: the committed file, which a worker's worktree carries. */
  committed: Record<WsId, Pick | undefined>;
  /** The new conversation's own model, when the person chose one. */
  conv?: Pick;
  workers: Worker[];
  profile: ProfileId;
  next: number;
  note: string;
};
const fresh = (): S => ({ws: 'aurinkokello', personal: PERSONAL, wsDef: {...WS_DEFAULT}, committed: {...WS_DEFAULT}, workers: WORKERS, profile: 'capable', next: 0, note: ''});
type Ctx = {s: S; dir: number; set: (fn: (s: S) => Partial<S>) => void};
const C = createContext<Ctx>(null as never);
const use = () => useContext(C);

const name = (p?: Pick) => (p ? modelDisplayName(key(p), MODELS) : '');
const wsOf = (s: S) => WORKSPACES.find((w) => w.id === s.ws)!;
type Source = 'personal' | 'workspace' | 'repo' | 'profile' | 'parent';
type Resolved = {pick: Pick; source: Source};

/** What a new conversation in the workspace starts on. */
function conversationDefault(s: S, dir: number, ws: WsId = s.ws): Resolved {
  if (dir === 0) return {pick: s.personal, source: 'personal'};
  const own = s.wsDef[ws];
  if (own) return {pick: own, source: dir === 3 ? 'repo' : 'workspace'};
  return {pick: s.personal, source: 'personal'};
}
/** The worker rule of each direction. */
function workerModel(s: S, dir: number, w: Worker): Resolved {
  const prof = PROFILES[w.profile].model;
  if (prof) return {pick: prof, source: 'profile'};
  if (dir === 0) return {pick: s.personal, source: 'personal'};
  if (dir === 2 && w.kind !== 'ajastus') return {pick: PARENT.model, source: 'parent'};
  const def = dir === 3 ? s.committed[w.ws] : s.wsDef[w.ws];
  if (def) return {pick: def, source: dir === 3 ? 'repo' : 'workspace'};
  return {pick: s.personal, source: 'personal'};
}
const sourceWords = (r: Resolved, ws: WsId, w?: Worker): string => {
  switch (r.source) {
    case 'profile': return `profiilin ${PROFILES[w!.profile].label} malli`;
    case 'parent': return `sama kuin keskustelussa ”${PARENT.title}”`;
    case 'workspace': return `työtilan ${ws} oletus`;
    case 'repo': return `repositorion oletus (${ws}/.pi/settings.json)`;
    default: return 'oma oletuksesi';
  }
};

// ---------- Choosers ----------

/** The production one-list picker with a draft, as Settings and the composer use it. */
function Chooser({initial, prefix, onCommit, extra}: {initial: Pick; prefix: string; onCommit: (p: Pick) => void; extra?: ReactNode}) {
  const [draft, setDraft] = useState<Pick>(initial);
  const box = useRef<HTMLDivElement>(null);
  // The production picker scrolls its chosen route into view when it opens,
  // which on this long review page would move the whole page; keep the
  // reader where they were.
  const y = useRef(window.scrollY);
  useLayoutEffect(() => { window.scrollTo(0, y.current); }, []);
  // Give each radio a stable test id for the round's checks.
  useLayoutEffect(() => {
    box.current?.querySelectorAll<HTMLInputElement>('input[type=radio]').forEach((input) => {
      const row = input.closest('label');
      const m = MODELS.find((x) => row?.textContent?.includes(x.name.replace(/^Claude\s+/, '')));
      const sec = input.closest('section')?.querySelector('h3')?.textContent ?? '';
      const routeOk = m && (sec.includes('Claude') ? m.provider === 'claude-bridge' : sec.includes('ChatGPT') ? m.provider === 'openai-codex' : m.provider === 'deepseek');
      if (m && routeOk) row?.setAttribute('data-testid', `${prefix}-model-${m.id}`);
    });
    box.current?.querySelector('[data-testid="model-commit"]')?.setAttribute('data-testid', `${prefix}-commit`);
  });
  return (
    <div ref={box} className="wd-chooser">
      <ModelListPicker
        models={MODELS}
        ready={() => true}
        selected={{provider: draft.provider, model: draft.model}}
        thinking={draft.thinking}
        onSelect={(p) => setDraft({...p, thinking: draft.thinking})}
        onThinking={(t) => setDraft({...draft, thinking: t})}
        onCommit={() => onCommit(draft)}
      />
      {extra}
    </div>
  );
}

// ---------- §1 Where it is set ----------

function GlobalCard({desc}: {desc?: string}) {
  const {s, set} = use();
  return (
    <Surface pad="none" divided className="s-card">
      <DefaultModelRow provider={s.personal.provider} model={s.personal.model} thinking={s.personal.thinking} models={MODELS}>
        {((close: () => void) => <Chooser prefix="global" initial={s.personal} onCommit={(p) => { set(() => ({personal: p, note: `Oma oletus: ${name(p)}.`})); close(); }} />) as never}
      </DefaultModelRow>
      {desc ? <p className="wd-row-note">{desc}</p> : null}
    </Surface>
  );
}

function ModelTile() {
  const {s, dir, set} = use();
  const [open, setOpen] = useState(false);
  const r = conversationDefault(s, dir);
  const pending = dir === 3 && !same(s.wsDef[s.ws], s.committed[s.ws]) && s.wsDef[s.ws] !== s.committed[s.ws];
  const suffix = r.source === 'personal' ? 'oma oletus' : dir === 3 ? (pending ? 'ei commitoitu' : 'repositorio') : 'työtila';
  const choose = (p: Pick | undefined) => {
    set((x) => ({wsDef: {...x.wsDef, [x.ws]: p}, conv: undefined,
      note: dir === 3 ? (p ? `.pi/settings.json muuttui: ${name(p)}. Commitoi, jotta muut ja työntekijät saavat sen.` : '.pi/settings.json:n malli poistettu.') : p ? `Työtilan ${x.ws} oletus: ${name(p)}.` : `${x.ws} käyttää taas omaa oletustasi.`}));
    setOpen(false);
  };
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <AriaButton className="ws-item ws-square wd-tile" data-testid="ws-model-tile" data-source={r.source} aria-label={`Malli: ${name(r.pick)}, ${suffix}`}>
        <span className="ws-label"><Icon name="spark" />Malli</span>
        <span className="ws-box wd-tile-box">{name(r.pick)}</span>
        <span className="ws-value" data-testid="ws-model-value">
          <span className="ws-value-suffix" data-pending={pending || undefined}>{suffix}</span>
        </span>
      </AriaButton>
      <Popover placement="bottom end" offset={6} className="ah-popover ws-popover wd-popover">
        <Dialog className="ws-dialog wd-dialog" aria-label="Työtilan oletusmalli" data-testid="tile-dialog">
          <p className="wd-pop-head"><strong>Työtilan <code>{s.ws}</code> oletusmalli</strong></p>
          <p className="wd-pop-line">{dir === 3
            ? <>Tallentuu repositorion tiedostoon <code>.pi/settings.json</code>. Kun muutos on commitoitu, sama oletus on jokaisella, joka käyttää repositoriota, ja työntekijöillä.</>
            : <>Uudet keskustelut ja työntekijät tässä työtilassa. Asetus on vain sinun. Avoimet keskustelut eivät vaihdu.</>}</p>
          <Chooser prefix="tile" initial={r.pick} onCommit={choose} />
          <div className="wd-pop-actions">
            {s.wsDef[s.ws]
              ? <ControlButton variant="quiet" size="page" data-testid="tile-personal" onPress={() => choose(undefined)}>{dir === 3 ? 'Poista malli tiedostosta' : `Käytä omaa oletusta (${name(s.personal)})`}</ControlButton>
              : <span className="wd-muted">Nyt käytössä oma oletuksesi {name(s.personal)}.</span>}
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
function Strip({tile}: {tile: boolean}) {
  const {s} = use();
  const ws = wsOf(s);
  return (
    <WorkspaceStrip
      headingPath={<div className="ws-heading-path" data-testid="workspace-path"><code title={ws.path}>{ws.path}</code></div>}
      actions={tile ? <ModelTile /> : null}
      workspaceId={ws.id}
      name={ws.id}
      folder={ws.path}
      sound="kalimba"
      defaultSound="kalimba"
      length="short"
      enabled
      onChooseSound={() => {}}
      onPreview={() => {}}
    />
  );
}

function WsRows() {
  const {s, set} = use();
  return (
    <Surface pad="none" divided className="s-card" data-testid="ws-list">
      {WORKSPACES.map((w) => {
        const own = s.wsDef[w.id];
        return (
          <div key={w.id} className="wd-wsrow">
            <ModelField
              rowId={`ws-${w.id}`}
              testId={`ws-row-${w.id}`}
              label={w.id}
              description={own ? 'Oma oletus tälle työtilalle' : `Käyttää omaa oletustasi (${name(s.personal)})`}
              provider={(own ?? s.personal).provider}
              model={(own ?? s.personal).model}
              thinking={(own ?? s.personal).thinking}
              models={MODELS}
            >
              {(close) => <WsRowChooser ws={w.id} initial={own ?? s.personal} close={close} />}
            </ModelField>
            {own ? <ControlButton variant="quiet" size="inline" data-testid={`ws-reset-${w.id}`} className="wd-reset" onPress={() => set((x) => ({wsDef: {...x.wsDef, [w.id]: undefined}, note: `${w.id} käyttää taas omaa oletustasi.`}))}>Käytä omaa oletusta</ControlButton> : null}
          </div>
        );
      })}
      <p className="wd-row-note">Muut työtilat käyttävät omaa oletustasi. Työtila tulee listaan, kun sille valitaan malli täältä tai keskustelun mallivalitsimesta.</p>
    </Surface>
  );
}
function WsRowChooser({ws, initial, close}: {ws: WsId; initial: Pick; close: () => void}) {
  const {set} = use();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.querySelector('[data-testid="conv-commit"]')?.setAttribute('data-testid', `ws-row-${ws}-commit`);
  });
  return (
    <div ref={ref}>
      <Chooser prefix={`ws-row-${ws}`} initial={initial} onCommit={(p) => { set((x) => ({wsDef: {...x.wsDef, [ws]: p}, note: `Työtilan ${ws} oletus: ${name(p)}.`})); close(); }} />
    </div>
  );
}

function RepoPending() {
  const {s, set} = use();
  const tree = s.wsDef[s.ws];
  const head = s.committed[s.ws];
  if (same(tree, head) || tree === head) return null;
  const line = (p?: Pick) => (p ? `  "defaultProvider": "${p.provider}",\n  "defaultModel": "${p.model}",\n  "defaultThinkingLevel": "${p.thinking}"` : '  (ei mallia)');
  return (
    <Surface className="wd-pending" data-testid="repo-pending">
      <p><Icon name="warning" /> <strong>Muutos ei ole vielä commitoitu.</strong> Uudet keskustelut tässä kansiossa käyttävät jo uutta oletusta, mutta työntekijät aloittavat commitoidusta tilasta omissa worktreeissään eivätkä näe sitä. Muut käyttäjät saavat sen vasta pushin jälkeen.</p>
      <pre className="wd-diff" aria-label=".pi/settings.json, muutos"><span className="wd-del">{line(head).split('\n').map((l) => `-${l}`).join('\n')}</span>{'\n'}<span className="wd-add">{line(tree).split('\n').map((l) => `+${l}`).join('\n')}</span></pre>
      <div className="wd-pop-actions">
        <ControlButton variant="primary" size="page" data-testid="repo-commit" onPress={() => set((x) => ({committed: {...x.committed, [x.ws]: x.wsDef[x.ws]}, note: `Commitoitu: ”Aseta työtilan oletusmalli” (.pi/settings.json). Push jakaa sen muille.`}))}>Commitoi</ControlButton>
        <ControlButton variant="quiet" size="page" data-testid="repo-discard" onPress={() => set((x) => ({wsDef: {...x.wsDef, [x.ws]: x.committed[x.ws]}, note: 'Muutos peruttu.'}))}>Peru muutos</ControlButton>
      </div>
    </Surface>
  );
}

function Where() {
  const {dir} = use();
  return (
    <section className="wd-sec" data-testid="sec-where" aria-labelledby="h-where">
      <h2 id="h-where"><span className="wd-num">1</span> Missä oletus asetetaan</h2>
      {dir === 0 ? <>
        <p className="wd-lead">Asetukset › Tekoäly. Sama oletus kaikissa työtiloissa; työtilan sivulla ei ole mallia.</p>
        <GlobalCard />
        <p className="wd-sub">Työtilan sivun yläriville tänään:</p>
        <Strip tile={false} />
      </> : null}
      {dir === 1 ? <>
        <p className="wd-lead">Työtilan sivun yläriville tulee <strong>Malli</strong>-ruutu Äänen viereen. Kuten Ääni, se näyttää ”oma oletus”, kun työtilalla ei ole omaa valintaa.</p>
        <Strip tile />
        <p className="wd-sub">Asetukset › Tekoäly pysyy, ja rivin selite kertoo, että se on varavalinta:</p>
        <GlobalCard desc="Oma oletus on käytössä työtiloissa, joille et ole valinnut omaa mallia työtilan sivulla." />
      </> : null}
      {dir === 2 ? <>
        <p className="wd-lead">Kaikki oletukset yhdessä paikassa: Asetukset › Tekoäly saa listan <strong>Työtilojen oletukset</strong>. Työtilan sivulla ei ole mallia.</p>
        <GlobalCard />
        <h3 className="s-h3">Työtilojen oletukset</h3>
        <WsRows />
      </> : null}
      {dir === 3 ? <>
        <p className="wd-lead">Malli-ruutu kertoo repositorion oletuksen, ja sen muutos kirjoittaa repositorion tiedostoon <code>.pi/settings.json</code>. Muutos commitoidaan kuten muukin muutos.</p>
        <Strip tile />
        <RepoPending />
        <p className="wd-sub">Asetukset › Tekoäly on oma oletuksesi niissä repositorioissa, joissa tiedostoa ei ole:</p>
        <GlobalCard desc="Repositorion .pi/settings.json voittaa tämän, ja silloin vaihdat mallin keskustelukohtaisesti." />
      </> : null}
    </section>
  );
}

// ---------- §2 New conversation ----------

function NewConversation() {
  const {s, dir, set} = use();
  const r = conversationDefault(s, dir);
  const current = s.conv ?? r.pick;
  const [also, setAlso] = useState(false);
  const [gen, setGen] = useState(0);
  useEffect(() => { setAlso(false); setGen((g) => g + 1); }, [s.ws, dir]);
  const ref = useRef<HTMLDivElement>(null);
  const why = r.source === 'workspace'
    ? <>Työtilan oletus: <strong>{name(r.pick)}</strong>. Oma oletuksesi on {name(s.personal)}.</>
    : r.source === 'repo'
      ? <>Repositorion oletus (<code>.pi/settings.json</code>): <strong>{name(r.pick)}</strong>. Oma oletuksesi on {name(s.personal)}.</>
      : dir === 0
        ? <>Oma oletuksesi: <strong>{name(r.pick)}</strong>.</>
        : <>Oma oletuksesi: <strong>{name(r.pick)}</strong>. Työtilalla <code>{s.ws}</code> ei ole omaa oletusta.</>;
  const alsoText = dir === 0 ? 'Tee siitä myös uusien keskustelujen oletus' : dir === 3 ? 'Kirjoita se myös repositorion oletukseksi (.pi/settings.json, kaikille repositorion käyttäjille)' : `Tee siitä myös työtilan ${s.ws} oletus`;
  const commit = (p: Pick) => {
    const differs = !same(p, r.pick);
    set((x) => {
      if (!also) return {conv: differs ? p : undefined, note: differs ? `Tämä keskustelu: ${name(p)}. Oletusta ei muutettu.` : ''};
      if (dir === 0) return {personal: p, conv: undefined, note: `Oma oletus: ${name(p)}.`};
      return {wsDef: {...x.wsDef, [x.ws]: p}, conv: undefined, note: dir === 3 ? `.pi/settings.json muuttui: ${name(p)}. Commitoi kohdassa 1.` : `Työtilan ${x.ws} oletus: ${name(p)}.`};
    });
  };
  return (
    <section className="wd-sec" data-testid="sec-conversation" aria-labelledby="h-conv">
      <h2 id="h-conv"><span className="wd-num">2</span> Uusi keskustelu työtilassa <code>{s.ws}</code></h2>
      <p className="wd-lead">Mallivalitsin kertoo ensimmäisellä rivillään, mistä oletus tulee.</p>
      <Surface className="wd-composer" data-testid="composer">
        <div className="wd-input" aria-hidden="true">Kirjoita viesti…</div>
        <div className="wd-crow">
          <span className="wd-muted">{s.conv ? 'Keskustelun oma malli' : r.source === 'workspace' ? 'Työtilan oletus' : r.source === 'repo' ? 'Repositorion oletus' : 'Oma oletus'}</span>
          <ModelChip model={key(current)} thinking={current.thinking} models={MODELS} data-testid="conv-chip" />
        </div>
        <div className="wd-picker" ref={ref}>
          <p className="wd-why" data-testid="conv-why" data-source={s.conv ? 'conversation' : r.source}><Icon name="info" /> <span>{why}</span></p>
          <Chooser key={`${gen}-${key(current)}`} prefix="conv" initial={current} onCommit={commit}
            extra={<label className="wd-also"><input type="checkbox" data-testid="also-default" checked={also} onChange={(e) => setAlso(e.target.checked)} /> {alsoText}</label>} />
        </div>
      </Surface>
    </section>
  );
}

// ---------- §3 Workers ----------

const KIND_WORD: Record<Worker['kind'], string> = {spinoff: 'Spinoff', apuri: 'Apuri', ajastus: 'Ajastus'};
const RULES: string[][] = [
  ['Profiilin malli, jos profiili nimeää mallin (pi --model …)', 'Muuten Pi:n oma oletus (~/.pi/agent/settings.json)'],
  ['Profiilin malli, jos profiili nimeää mallin', 'Työtilan oletus (Malli-ruutu)', 'Oma oletus'],
  ['Profiilin malli, jos profiili nimeää mallin', 'Käynnistäneen keskustelun malli (ei ajastuksilla)', 'Työtilan oletus (Asetusten lista)', 'Oma oletus'],
  ['Profiilin malli, jos profiili nimeää mallin', 'Repositorion .pi/settings.json siinä commitissa, josta worktree tehtiin', 'Oma oletus'],
];
const STEP: Record<number, Partial<Record<Source, number>>> = {
  0: {profile: 0, personal: 1},
  1: {profile: 0, workspace: 1, personal: 2},
  2: {profile: 0, parent: 1, workspace: 2, personal: 3},
  3: {profile: 0, repo: 1, personal: 2},
};

function WorkerRow({w}: {w: Worker}) {
  const {s, dir} = use();
  const [open, setOpen] = useState(false);
  const r = workerModel(s, dir, w);
  const words = `${name(r.pick)} · ajattelutaso ${r.pick.thinking[0].toUpperCase()}${r.pick.thinking.slice(1)}`;
  return (
    <li className="wd-worker" data-testid={`worker-${w.id}`} data-source={r.source}>
      <div className="wd-wmain">
        <span className="wd-wkind">{KIND_WORD[w.kind]}</span>
        <span className="wd-wname">{w.title}</span>
        <WorkerModel name={name(r.pick)} words={words} open={open} onToggle={() => setOpen(!open)} />
      </div>
      <div className="wd-wfacts">
        <code>{w.ws}</code> · profiili <code>{PROFILES[w.profile].label}</code> · {w.kind === 'ajastus' ? w.at : `klo ${w.at}`}
      </div>
      {dir === 0
        ? (open ? <p className="wd-wwhy" data-testid={`worker-why-${w.id}`}>{words}</p> : null)
        : <p className="wd-wwhy" data-testid={`worker-why-${w.id}`}>Malli: {sourceWords(r, w.ws, w)}{r.source === 'repo' && !same(s.wsDef[w.ws], s.committed[w.ws]) && s.wsDef[w.ws] !== s.committed[w.ws] ? '. Commitoimaton muutos ei ole worktreessä.' : ''}</p>}
    </li>
  );
}

function Workers() {
  const {s, dir, set} = use();
  const start = () => set((x) => ({
    workers: [{id: `n${x.next}`, title: NEW_TITLES[x.next % NEW_TITLES.length], kind: 'spinoff', profile: x.profile, ws: x.ws, at: NOW}, ...x.workers],
    next: x.next + 1,
    note: `Työntekijä käynnistyi työtilassa ${x.ws} profiililla ${PROFILES[x.profile].label}.`,
  }));
  const preview = workerModel(s, dir, {id: 'p', title: '', kind: 'spinoff', profile: s.profile, ws: s.ws, at: NOW});
  const active = STEP[dir][preview.source];
  return (
    <section className="wd-sec" data-testid="sec-workers" aria-labelledby="h-workers">
      <h2 id="h-workers"><span className="wd-num">3</span> Työntekijät: spinoffit, apurit ja ajastukset</h2>
      <p className="wd-lead">{dir === 2
        ? <>Työntekijä jatkaa sillä mallilla, jolla keskustelu, josta se käynnistettiin, nyt toimii ({name(PARENT.model)} keskustelussa ”{PARENT.title}”). Ajastuksella ei ole keskustelua, joten se käyttää työtilan oletusta.</>
        : dir === 0
          ? <>Tänään työntekijän rivi näyttää mallin nimen, mutta ei syytä. Avaa mallisiru: se kertoo vain mallin ja ajattelutason.</>
          : <>Sama sääntö kaikille työntekijöille. Rivi kertoo, mistä malli tuli.</>}</p>
      <div className="wd-wgrid">
        <Surface className="wd-rules" data-testid="worker-rules">
          <p className="wd-kicker">Sääntö järjestyksessä</p>
          <ol>{RULES[dir].map((t, i) => <li key={t} aria-current={i === active ? 'step' : undefined}>{t}</li>)}</ol>
          <p className="wd-kicker">Käynnistä työtilassa <code>{s.ws}</code></p>
          <Segmented label="Taskfleet-profiili" data-testid="profile-switch" value={s.profile} onChange={(p) => set(() => ({profile: p}))}
            options={(Object.keys(PROFILES) as ProfileId[]).map((id) => ({id, label: PROFILES[id].label}))} />
          <p className="wd-muted wd-profline"><code>{PROFILES[s.profile].line}</code></p>
          <p className="wd-preview" data-testid="worker-preview">Saisi mallin <strong>{name(preview.pick)}</strong>: {sourceWords(preview, s.ws, {id: 'p', title: '', kind: 'spinoff', profile: s.profile, ws: s.ws, at: NOW})}.</p>
          <ControlButton variant="primary" size="page" data-testid="worker-start" onPress={start}><Icon name="plus" /> Käynnistä työntekijä</ControlButton>
        </Surface>
        <ul className="wd-workers" aria-label="Työntekijät">{s.workers.map((w) => <WorkerRow key={w.id} w={w} />)}</ul>
      </div>
    </section>
  );
}

// ---------- §4 Stored where ----------

function Stored() {
  const {s, dir} = use();
  const own = s.wsDef;
  const json = (o: Record<string, string>) => JSON.stringify(o, null, 2);
  const p = s.personal;
  const personalJson = json({defaultProvider: p.provider, defaultModel: p.model, defaultThinkingLevel: p.thinking});
  const rows: [string, ReactNode][] = dir === 0
    ? [['Missä', <code key="a">~/.pi/agent/settings.json</code>], ['Kuka näkee', 'Vain sinä, kaikissa työtiloissa'], ['SSH ja terminaali', 'Sama oletus, koska Pi lukee saman tiedoston']]
    : dir === 3
      ? [['Missä', <code key="a">{s.ws}/.pi/settings.json</code>], ['Kuka näkee', 'Kaikki, jotka käyttävät repositoriota: muut ihmiset, heidän agenttinsa ja työntekijät'], ['SSH ja terminaali', 'Sama oletus: Pi lukee projektin asetukset itse ja ne voittavat oman oletuksesi'], ['Työntekijät', 'Worktree saa tiedoston commitista. Commitoimaton muutos ei ole siellä']]
      : [['Missä', 'Habitatin henkilökohtaisissa asetuksissa palvelimella, kuten työtilan ääni'], ['Kuka näkee', 'Vain sinä. Muut repositorion käyttäjät eivät näe valintaasi'], ['SSH ja terminaali', `Terminaalissa itse käynnistetty pi käyttää omaa oletustasi (${name(p)}), koska Pi ei tunne Habitatin asetusta`], ['Työntekijät', 'Habitat antaa mallin työntekijälle käynnistyksessä (--model), joten worktree ei tarvitse tiedostoa']];
  const file = dir === 0 || dir === 3 ? null : json(Object.fromEntries(WORKSPACES.filter((w) => own[w.id]).map((w) => [w.id, key(own[w.id]!)])));
  return (
    <section className="wd-sec" data-testid="sec-stored" aria-labelledby="h-stored">
      <h2 id="h-stored"><span className="wd-num">4</span> Mihin oletus tallentuu ja mitä näkymä siitä sanoo</h2>
      <Surface pad="none" divided className="s-card wd-stored">
        {rows.map(([k, v]) => <div key={k} className="s-row"><div className="s-lbl"><strong>{k}</strong></div><div className="wd-stored-v">{v}</div></div>)}
      </Surface>
      <div className="wd-files">
        {dir === 3 ? <figure><figcaption><code>{s.ws}/.pi/settings.json</code> (työpuu)</figcaption><pre>{own[s.ws] ? json({defaultProvider: own[s.ws]!.provider, defaultModel: own[s.ws]!.model, defaultThinkingLevel: own[s.ws]!.thinking}) : '{}'}</pre></figure> : null}
        {file !== null ? <figure><figcaption>Henkilökohtainen asetus, työtiloittain</figcaption><pre>{file === '{}' ? '{} (ei työtilakohtaisia oletuksia)' : file}</pre></figure> : null}
        <figure><figcaption><code>~/.pi/agent/settings.json</code> (oma oletus)</figcaption><pre>{personalJson}</pre></figure>
      </div>
    </section>
  );
}

// ---------- Review chrome ----------

function Stage() {
  const {s, set} = use();
  return (
    <>
      <div className="wd-wsbar">
        <span className="wd-muted">Työtila</span>
        <Segmented label="Työtila" data-testid="ws-switch" value={s.ws} onChange={(ws) => set(() => ({ws, conv: undefined}))}
          options={WORKSPACES.map((w) => ({id: w.id, label: w.id}))} />
        <span className="wd-muted wd-hint">{wsOf(s).about}</span>
      </div>
      <Where />
      <NewConversation />
      <Workers />
      <Stored />
    </>
  );
}

function App({direction}: {direction: number}) {
  const [theme, setTheme] = useState(reviewTheme);
  const [s, setS] = useState<S>(fresh);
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
  useEffect(() => { if (!s.note) return; const id = setTimeout(() => setS((p) => ({...p, note: ''})), 4000); return () => clearTimeout(id); }, [s.note]);
  // The production picker's links lead to Settings; here they stay on the page.
  useEffect(() => {
    const stop = (e: MouseEvent) => { const a = (e.target as Element).closest?.('a[href^="/"]'); if (a) { e.preventDefault(); setS((p) => ({...p, note: 'Linkki vie tuotannossa Asetuksiin › Tekoäly.'})); } };
    document.addEventListener('click', stop, true);
    return () => document.removeEventListener('click', stop, true);
  }, []);
  const set = (fn: (s: S) => Partial<S>) => setS((p) => ({...p, ...fn(p)}));
  return (
    <C.Provider value={{s, dir: direction, set}}>
      <div className={`wd-review variant-${direction}`} data-direction={direction}>
        <header className="rq-bar" ref={bar}>
          <strong>{title}</strong>
          <label>Teema <select id="theme" value={theme} onChange={(e) => { reviewTheme = e.target.value as typeof reviewTheme; setTheme(reviewTheme); }}>
            <option value="light">Päivä</option><option value="dark">Yö</option></select></label>
          <span className="rq-state">Simuloitu: ei verkkoa, nimet keksittyjä. {DISPLAY}, {DAY} klo {NOW}.</span>
          <ol className="rq-lines" data-testid="direction-lines">
            {LINES.map((l, i) => <li key={i} aria-current={i === direction ? 'true' : undefined}>{l}</li>)}
          </ol>
          <p className="rq-recommend" data-testid="recommendation">{RECOMMEND}</p>
          <ControlButton variant="quiet" size="inline" data-testid="restart" onPress={() => setS(fresh())}><Icon name="refresh" /> Alusta</ControlButton>
        </header>
        <main className="wd-stage">
          <Stage />
        </main>
        {s.note ? <p className="rq-toast" role="status" data-testid="rq-toast">{s.note}</p> : null}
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
