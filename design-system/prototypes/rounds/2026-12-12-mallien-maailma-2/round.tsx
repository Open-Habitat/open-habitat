import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Dialog as AriaDialog, Heading, Modal, ModalOverlay} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton as Button, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Badge, StatusMark} from '../../../../web/src/components/Status';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {Surface} from '../../../../web/src/components/Surface';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/OnboardingSettings.css';
import '../../../../web/src/components/ModelPicker.css';
import '../../../../web/src/components/ModelListPicker.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {LINES, NAMES, SCENARIOS, type Scenario, T, VIEWS, type View} from './text';
import './round.css';

export const title = 'Mallien maailma · kierros 2';
export const check = {
  ready: '.mm-review[data-ready]',
  clicks: [
    ['[data-testid="mm-w-tekoaly"]', '[data-testid="mm-fold-sub-toggle"]', '[data-testid="mm-quick-glm-plan"]', '[data-testid="mm-dialog-cancel"]', '[data-testid="mm-w-valitsin"]', '[data-testid="mm-w-palvelin"]', '[data-testid="mm-world"] [data-testid="segment-cn"]', '[data-testid="mm-save"]', '[data-testid="mm-w-tekoaly"]', '[data-testid="mm-s-kiina"]'],
    ['[data-testid="mm-w-valitsin"]', '[data-testid="mm-model-chatgpt-0"]', '[data-testid="mm-choose"]', '[data-testid="mm-w-tekoaly"]', '[data-testid="mm-remove-deepseek"]', '[data-testid="mm-w-palvelin"]', '[data-testid="mm-world"] [data-testid="segment-both"]', '[data-testid="mm-save"]', '[data-testid="mm-w-valitsin"]', '[data-testid="mm-s-kiina"]', '[data-testid="mm-w-kayttoonotto"]'],
  ],
};

// proto-onboarding-model-world, round 2. Round 1 chose Maailma: the
// administrator sets the server's location and its model world (Chinese /
// Western / both). The question left open, and this round's axis: is the
// world only the default, or a limit for the whole server?
//   0 Oletus  location and world shape onboarding and the order of what is
//             offered; the other world stays connectable in Settings ›
//             Tekoäly, folded with the reason, and works everywhere.
//   1 Rajaus  the world limits the whole server: Settings › Tekoäly and the
//             model picker never offer the other world; the person sees why
//             and who decides, and what was connected before stays unused.
// Both directions share the same states, the same server setting page and
// the same people. Production pieces are used unchanged where they exist:
// the settings and onboarding classes, the model list classes, Segmented,
// Badge, StatusMark, LetterMark and the dialog classes. Everything shown is
// synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']);
const noop = () => {};

// ---------- Registry (ai-provider-registry rounds 2–3 and part 1) ----------
// Kimi Code and Qwen Token Plan are interactive-only and not offered in
// Settings yet (part 1), so they are absent here; Qwen has one plan per region.
type Region = 'global' | 'cn';
type World = 'cn' | 'west' | 'both';
type How = 'signin' | 'plan' | 'key';
type RouteId = 'chatgpt' | 'claude' | 'glm-plan' | 'minimax-plan' | 'openai' | 'anthropic' | 'gemini' | 'xai' | 'deepseek' | 'moonshot';
type Route = {
  id: RouteId; how: How; name: string; mark: string; tone: 0 | 1 | 2 | 3;
  us: boolean; pi: Partial<Record<Region, string>>; buy?: Partial<Record<Region, string>>;
  prefix?: string; note?: string; models: string[]; billedBy: string;
};
const ROUTES: Route[] = [
  {id: 'chatgpt', how: 'signin', name: 'ChatGPT', mark: 'Ch', tone: 1, us: true, pi: {global: 'openai-codex'}, models: ['GPT-6.1 Sol', 'GPT-6 Astra'], billedBy: 'OpenAI'},
  {id: 'claude', how: 'signin', name: 'Claude', mark: 'Cl', tone: 2, us: true, pi: {global: 'claude-bridge'}, models: ['Claude Opus 5.5', 'Claude Sonnet 5.5'], billedBy: 'Claude'},
  {id: 'glm-plan', how: 'plan', name: 'GLM Coding Plan', mark: 'GL', tone: 1, us: false, pi: {global: 'zai', cn: 'zai-coding-cn'}, buy: {global: 'z.ai/subscribe', cn: 'bigmodel.cn/glm-coding'}, models: ['GLM-5.3', 'GLM-5.3 Flash'], billedBy: 'Z.ai'},
  {id: 'minimax-plan', how: 'plan', name: 'MiniMax M Plan', mark: 'MM', tone: 2, us: false, pi: {global: 'minimax', cn: 'minimax-cn'}, buy: {global: 'platform.minimax.io', cn: 'platform.minimaxi.com'}, models: ['MiniMax-M3', 'MiniMax-M3.1-Flash'], billedBy: 'MiniMax'},
  {id: 'openai', how: 'key', name: 'OpenAI', mark: 'OA', tone: 1, us: true, pi: {global: 'openai'}, buy: {global: 'platform.openai.com'}, prefix: 'sk-', models: ['GPT-6.1 Sol', 'GPT-6 Luna'], billedBy: 'OpenAI'},
  {id: 'anthropic', how: 'key', name: 'Anthropic', mark: 'An', tone: 2, us: true, pi: {global: 'anthropic'}, buy: {global: 'console.anthropic.com'}, prefix: 'sk-ant-', models: ['Claude Opus 5.5', 'Claude Sonnet 5.5'], billedBy: 'Anthropic'},
  {id: 'gemini', how: 'key', name: 'Google Gemini', mark: 'Ge', tone: 3, us: true, pi: {global: 'google'}, buy: {global: 'aistudio.google.com'}, note: T.geminiNote, models: ['Gemini 3.1 Pro', 'Gemini 3.5 Flash'], billedBy: 'Google'},
  {id: 'xai', how: 'key', name: 'xAI Grok', mark: 'xA', tone: 0, us: true, pi: {global: 'xai'}, buy: {global: 'console.x.ai'}, prefix: 'xai-', note: T.xaiNote, models: ['Grok 4.7'], billedBy: 'xAI'},
  {id: 'deepseek', how: 'key', name: 'DeepSeek', mark: 'DS', tone: 3, us: false, pi: {global: 'deepseek'}, buy: {global: 'platform.deepseek.com'}, prefix: 'sk-', models: ['DeepSeek V4 Pro', 'DeepSeek Flash'], billedBy: 'DeepSeek'},
  {id: 'moonshot', how: 'key', name: 'Kimi (Moonshot)', mark: 'Ki', tone: 0, us: false, pi: {global: 'moonshotai', cn: 'moonshotai-cn'}, buy: {global: 'platform.moonshot.ai', cn: 'platform.moonshot.cn'}, prefix: 'sk-', models: ['Kimi K3.1 Pro', 'Kimi K3'], billedBy: 'Moonshot AI'},
];
const route = (id: RouteId) => ROUTES.find((r) => r.id === id)!;
const regional = (r: Route) => !!r.pi.cn;
const regionName = (r: Route, g: Region) => T.regions[g] ?? r.id;
const inWorld = (w: World) => (r: Route) => w === 'both' || (w === 'cn' ? !r.us : r.us);
const routeName = (r: Route) => (r.how === 'signin' ? T.subName(r.name) : r.name);
type Group = 'sub' | 'key';
const groupOf = (r: Route): Group => (r.how === 'key' ? 'key' : 'sub');

// ---------- State ----------
type Setting = {region: Region; world: World};
type Conn = {route: RouteId; region: Region; suffix?: string};
type Pick = {route: RouteId; model: number};
type Person = {name: string; conns: Conn[]};
// The first person is the one whose Settings and picker the round shows.
const PEOPLE: Record<Scenario, Person[]> = {
  kiina: [
    {name: 'Mira Esimerkki', conns: [{route: 'glm-plan', region: 'cn'}, {route: 'moonshot', region: 'cn', suffix: 'a41c'}, {route: 'openai', region: 'global', suffix: '7d2e'}]},
    {name: 'Veli Testinen', conns: [{route: 'minimax-plan', region: 'cn'}]},
    {name: 'Oona Kokeilu', conns: [{route: 'deepseek', region: 'global', suffix: '19b0'}]},
  ],
  eurooppa: [
    {name: 'Mira Esimerkki', conns: [{route: 'chatgpt', region: 'global'}, {route: 'anthropic', region: 'global', suffix: '5c8f'}, {route: 'deepseek', region: 'global', suffix: '19b0'}]},
    {name: 'Veli Testinen', conns: [{route: 'claude', region: 'global'}, {route: 'glm-plan', region: 'global'}]},
    {name: 'Oona Kokeilu', conns: [{route: 'openai', region: 'global', suffix: '7d2e'}]},
    {name: 'Aada Malli', conns: [{route: 'minimax-plan', region: 'global'}]},
  ],
  molemmat: [
    {name: 'Mira Esimerkki', conns: [{route: 'chatgpt', region: 'global'}, {route: 'glm-plan', region: 'global'}, {route: 'deepseek', region: 'global', suffix: '19b0'}]},
    {name: 'Veli Testinen', conns: [{route: 'claude', region: 'global'}, {route: 'moonshot', region: 'global', suffix: '2e7a'}]},
    {name: 'Oona Kokeilu', conns: [{route: 'gemini', region: 'global', suffix: 'f310'}]},
  ],
};
const SETTINGS: Record<Scenario, Setting> = {kiina: {region: 'cn', world: 'cn'}, eurooppa: {region: 'global', world: 'west'}, molemmat: {region: 'global', world: 'both'}};
// Mira's current model. On the Western server it is still DeepSeek, picked
// before the server's world was set: under Rajaus that pick is no longer offered.
const PICKS: Record<Scenario, Pick> = {kiina: {route: 'glm-plan', model: 0}, eurooppa: {route: 'deepseek', model: 0}, molemmat: {route: 'chatgpt', model: 0}};

const effWorld = (s: Setting): World => (s.region === 'cn' ? 'cn' : s.world);
/** US services cannot be reached from a mainland China server, whatever the direction. */
const unreachable = (s: Setting, r: Route) => s.region === 'cn' && r.us;
/** Outside the server's world, but reachable. */
const outside = (s: Setting, r: Route) => !inWorld(effWorld(s))(r) && !unreachable(s, r);
/** World first, then the rest, in registry order. */
const ordered = <X,>(xs: X[], s: Setting, r: (x: X) => Route) => [...xs].sort((a, b) => Number(!inWorld(effWorld(s))(r(a))) - Number(!inWorld(effWorld(s))(r(b))));

let toastSink: (m: string) => void = noop;

// ---------- Add flows (as in the registry rounds) ----------
function SignInFlow({r, onDone}: {r: Route; onDone: () => void}) {
  return (
    <div className="mm-flow" data-testid="mm-signin" data-route={r.id}>
      {r.id === 'chatgpt' ? (
        <>
          <p>{T.chatgptLead}</p>
          <div className="mm-code"><code>KQ7M-4TXP</code>
            <Button size="row" onPress={() => toastSink(T.notInRound)}><Icon name="copy" />{T.copyCode}</Button>
            <Button size="row" variant="primary" onPress={() => toastSink(`${T.wouldOpen} https://auth.openai.com/codex/device`)}><Icon name="external" />{T.openPage}</Button>
          </div>
        </>
      ) : (
        <>
          <p>{T.claudeLead}</p>
          <div><Button size="row" variant="primary" onPress={() => toastSink(`${T.wouldOpen} https://claude.ai`)}><Icon name="external" />{T.claudeOpen}</Button></div>
          <label className="s-field">{T.claudeCode}<input type="text" autoComplete="off" spellCheck={false} placeholder="…" /></label>
        </>
      )}
      <p role="status" className="mm-wait"><StatusMark tone="info" label={T.waiting} /></p>
      <button type="button" className="mm-control" data-testid="mm-simulate" onClick={onDone}>{T.simulate}</button>
    </div>
  );
}

function KeyFlow({r, region: start, onSaved, onCancel}: {r: Route; region: Region; onSaved: (region: Region, suffix: string) => void; onCancel: () => void}) {
  const [region, setRegion] = useState<Region>(r.pi.cn ? start : 'global');
  const [key, setKey] = useState('');
  const buy = r.buy?.[region] ?? r.buy?.global;
  const valid = key.length >= 12 && (!r.prefix || key.startsWith(r.prefix));
  const wrong = key !== '' && !!r.prefix && !key.startsWith(r.prefix.slice(0, Math.min(key.length, r.prefix.length)));
  return (
    <form className="mm-flow" data-testid="mm-keyform" data-route={r.id} data-region={region}
      onSubmit={(e) => { e.preventDefault(); if (valid) onSaved(region, key.slice(-4)); }}>
      <p className="s-desc">{r.how === 'plan' ? T.planLead(r.billedBy) : T.keyLead(r.billedBy)}</p>
      {regional(r) ? (
        <div className="mm-field">
          <span className="mm-field-l">{T.region}</span>
          <Segmented data-testid="mm-region" label={T.region} size="row" value={region} onChange={setRegion}
            options={(['global', 'cn'] as Region[]).map((g) => ({id: g, label: regionName(r, g)}))} />
          <span className="s-desc">{start === 'cn' ? T.regionHelpChina : T.regionHelp}</span>
        </div>
      ) : null}
      {buy ? <p className="s-desc">{T.keyFrom(buy)} · <a href={`https://${buy}`}>{T.pricesThere}</a></p> : null}
      {r.note ? <p className="s-desc mm-note">{r.note}</p> : null}
      <label className="s-field">
        {T.keyLabel(r.name)}
        <input data-testid="mm-key-input" type="password" autoComplete="off" spellCheck={false} value={key} aria-invalid={wrong || undefined}
          placeholder={r.prefix ? `${r.prefix}…` : '…'} onChange={(e) => setKey(e.target.value)} />
      </label>
      <p className={`s-desc${wrong ? ' s-bad' : ''}`}>{wrong ? <span role="alert">{T.notThisKey(r.name, r.prefix!)}</span> : T.keyOnce}</p>
      <p className="s-desc mm-mono">{T.piProvider} <code>{r.pi[region] ?? r.pi.global}</code></p>
      <div className="ah-dialog-actions">
        <Button size="row" data-testid="mm-dialog-cancel" onPress={onCancel}>{T.cancel}</Button>
        <Button size="row" variant="primary" type="submit" data-testid="mm-key-save" isDisabled={!valid}>{T.saveKey}</Button>
      </div>
    </form>
  );
}

function AddDialog({r, region, onAdd, onClose}: {r: Route; region: Region; onAdd: (c: Conn) => void; onClose: () => void}) {
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) onClose(); }}>
      <Modal className="ah-modal s-key-dialog mm-dialog">
        <AriaDialog className="ah-dialog" data-testid="mm-dialog" aria-label={T.addTitle(routeName(r))}>
          <Heading slot="title" className="mm-dialog-h"><LetterMark mark={r.mark} tone={r.tone} small />{T.addTitle(routeName(r))}</Heading>
          {r.how === 'signin' ? (
            <>
              <SignInFlow r={r} onDone={() => onAdd({route: r.id, region: 'global'})} />
              <div className="ah-dialog-actions"><Button size="row" data-testid="mm-dialog-cancel" onPress={onClose}>{T.cancel}</Button></div>
            </>
          ) : <KeyFlow r={r} region={region} onCancel={onClose} onSaved={(g, suffix) => onAdd({route: r.id, region: g, suffix})} />}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

// ---------- Person: Asetukset › Tekoäly (Pikavalinnat) ----------
function Fold({label, testId, children}: {label: string; testId: string; children: ReactNode}) {
  return (
    <details className="mm-fold" data-testid={testId}>
      <summary data-testid={`${testId}-toggle`}>{label}</summary>
      <div className="mm-fold-body">{children}</div>
    </details>
  );
}

function SettingsShell({children}: {children: ReactNode}) {
  return (
    <div className="mm-shell" data-testid="mm-settings">
      <nav className="s-nav mm-nav" aria-label={T.settings}>
        <h1>{T.settings}</h1>
        {T.nav.map(([id, label, icon]) => (
          <button key={id} type="button" className="s-nav-i" aria-current={id === 'tekoaly' ? 'page' : undefined} onClick={() => toastSink(T.notInRound)}>
            <Icon name={icon as Parameters<typeof Icon>[0]['name']} />{label}
          </button>
        ))}
      </nav>
      <main className="mm-main">{children}</main>
    </div>
  );
}

type RowState = 'ok' | 'outside' | 'limited' | 'unreachable';
function ConnRow({c, state, onRemove, onChange}: {c: Conn; state: RowState; onRemove: () => void; onChange: () => void}) {
  const r = route(c.route);
  const base = r.how === 'signin' ? T.connDesc.signin(r.billedBy) : r.how === 'plan' ? T.connDesc.plan(regionName(r, c.region)) : T.connDesc.key(regional(r) ? regionName(r, c.region) : r.billedBy, c.suffix ?? '0000');
  const desc = state === 'unreachable' ? T.unavailableHere : state === 'limited' ? T.limitedHere : state === 'outside' ? `${base} · ${T.outsideWorld}` : base;
  const off = state === 'limited' || state === 'unreachable';
  return (
    <div className="s-row s-marked mm-conn" data-testid={`mm-conn-${r.id}`} data-state={state}>
      <LetterMark mark={r.mark} tone={r.tone} />
      <div className="s-lbl">
        <strong className="s-key-name">{routeName(r)}{r.how === 'plan' ? <> <Badge label={T.planBadge} /></> : null}</strong>
        <span className="s-desc">{off ? <StatusMark tone={state === 'limited' ? 'warning' : 'neutral'} label={desc} /> : desc}</span>
      </div>
      <div className="s-val">
        {!off && r.how === 'signin' ? <StatusMark kind="success" tone="success" label={T.signedIn} /> : null}
        {!off ? <Button size="row" variant="secondary" data-testid={`mm-change-${r.id}`} onPress={onChange}>{r.how === 'signin' ? T.signInAgain : T.change}</Button> : null}
        <Button size="row" variant="quiet" data-testid={`mm-remove-${r.id}`} onPress={onRemove}>{T.remove}</Button>
      </div>
      {!off ? (
        <div className="s-key-models"><span className="s-desc">{T.opens}</span>
          <ul className="s-model-chips">{r.models.map((m) => <li key={m}>{m}</li>)}</ul></div>
      ) : null}
    </div>
  );
}

function GroupCard({d, group, setting, conns, open, remove}: {d: number; group: Group; setting: Setting; conns: Conn[]; open: (r: Route) => void; remove: (id: RouteId) => void}) {
  const world = effWorld(setting);
  const mine = ordered(conns.filter((c) => groupOf(route(c.route)) === group), setting, (c) => route(c.route));
  const rest = ROUTES.filter((r) => groupOf(r) === group && !conns.some((c) => c.route === r.id));
  const restHere = rest.filter(inWorld(world));
  const restOther = rest.filter((r) => outside(setting, r));
  const restAway = rest.filter((r) => unreachable(setting, r));
  const state = (r: Route): RowState => (unreachable(setting, r) ? 'unreachable' : outside(setting, r) ? (d === 1 ? 'limited' : 'outside') : 'ok');
  const quick = (r: Route) => (
    <button key={r.id} type="button" className="mm-quick" data-testid={`mm-quick-${r.id}`} onClick={() => open(r)}>
      <LetterMark mark={r.mark} tone={r.tone} small />{r.name}
    </button>
  );
  const otherWorld = world === 'cn' ? T.worldsLower.west : T.worldsLower.cn;
  return (
    <>
      <h3 className="s-h3">{group === 'sub' ? T.subscriptions : T.apiKeys}{mine.length ? <span className="s-count">{mine.length}</span> : null}</h3>
      <div className="s-card" data-testid={`mm-group-${group}`}>
        {mine.map((c) => <ConnRow key={c.route} c={c} state={state(route(c.route))} onRemove={() => remove(c.route)} onChange={() => open(route(c.route))} />)}
        <div className="s-row mm-quick-row">
          <p className="s-desc">{mine.length ? (group === 'sub' ? T.quickSubs : T.quickKeys) : group === 'sub' ? T.noSubs : T.noKeys}</p>
          {restHere.length ? <div className="mm-quicks" data-testid={`mm-quicks-${group}`}>{restHere.map(quick)}</div> : null}
          {d === 0 && restOther.length ? (
            <Fold testId={`mm-fold-${group}`} label={T.otherFold(otherWorld, restOther.map((r) => r.name))}>
              <p className="s-desc">{T.otherFoldBody(T.worldsLower[world])}</p>
              <div className="mm-quicks">{restOther.map(quick)}</div>
            </Fold>
          ) : null}
          {d === 0 && restAway.length ? (
            <Fold testId={`mm-away-${group}`} label={T.foldUnavailable(restAway.map((r) => r.name))}>
              <p className="s-desc">{T.foldUnavailableBody}</p>
            </Fold>
          ) : null}
          {group === 'sub' && (world !== 'cn' || d === 0) ? <p className="s-desc">{T.notSubscriptions}</p> : null}
        </div>
      </div>
    </>
  );
}

function ServerLine({d, setting}: {d: number; setting: Setting}) {
  const world = effWorld(setting);
  const text = d === 0 ? T.serverLineOletus[world]
    : world === 'cn' && setting.region !== 'cn' ? T.serverLineRajausCnWorld : T.serverLineRajaus[world];
  return <p className="s-desc mm-server" data-testid="mm-server-line" data-limit={d === 1 && world !== 'both' ? '' : undefined}><Icon name="server" />{text}</p>;
}

function SettingsView({d, setting, conns, setConns}: {d: number; setting: Setting; conns: Conn[]; setConns: (f: (c: Conn[]) => Conn[]) => void}) {
  const [adding, setAdding] = useState<Route>();
  const remove = (id: RouteId) => { setConns((cs) => cs.filter((c) => c.route !== id)); toastSink(T.removed(route(id).name)); };
  const add = (c: Conn) => { setConns((cs) => [...cs.filter((x) => x.route !== c.route), c]); setAdding(undefined); toastSink(T.connected(routeName(route(c.route)))); };
  return (
    <SettingsShell>
      <h2>{T.ai}</h2>
      <div className="s-stack">
        <p className="s-intro">{T.aiIntro}</p>
        <ServerLine d={d} setting={setting} />
        <GroupCard d={d} group="sub" setting={setting} conns={conns} open={setAdding} remove={remove} />
        <GroupCard d={d} group="key" setting={setting} conns={conns} open={setAdding} remove={remove} />
      </div>
      {adding ? <AddDialog r={adding} region={setting.region} onAdd={add} onClose={() => setAdding(undefined)} /> : null}
    </SettingsShell>
  );
}

// ---------- Person: model picker (Yksi lista) ----------
function PickerView({d, setting, conns, pick, setPick, goSettings}: {d: number; setting: Setting; conns: Conn[]; pick?: Pick; setPick: (p: Pick) => void; goSettings: () => void}) {
  const [draft, setDraft] = useState<Pick | undefined>(pick);
  const limited = d === 1 ? conns.filter((c) => outside(setting, route(c.route))) : [];
  const shown = ordered(conns.filter((c) => !limited.includes(c)), setting, (c) => route(c.route));
  const usable = (p?: Pick) => !!p && shown.some((c) => c.route === p.route) && !unreachable(setting, route(p.route));
  const label = (p?: Pick) => (p ? route(p.route).models[p.model] : T.noModel);
  const draftLimited = !!draft && limited.some((c) => c.route === draft.route);
  const groups: Group[] = ['sub', 'key'];
  const anyUsable = shown.some((c) => !unreachable(setting, route(c.route)));
  const world = effWorld(setting);
  return (
    <div className="mm-convo" data-testid="mm-picker-view">
      <header className="mm-convo-h"><strong>{T.newConversation}</strong><span className="s-desc"><code>{T.workspace}</code></span></header>
      <div className="mm-convo-body">
        <section className="mm-pop" aria-label={T.pickerTitle} data-testid="mm-picker">
          <h1 className="mm-pop-h">{T.pickerTitle}</h1>
          {!anyUsable ? (
            <div className="ml-empty" data-testid="model-list-empty">
              <p><strong>{T.emptyTitle}</strong></p>
              <p className="md-note">{T.emptyText}</p>
              {groups.map((g) => {
                const rs = ROUTES.filter((r) => groupOf(r) === g && inWorld(world)(r));
                return rs.length ? (
                  <div key={g} className="ml-empty-g">
                    <h2 className="ml-gh">{g === 'sub' ? T.subscriptions : T.apiKeys}</h2>
                    <div className="ml-quicks">{rs.map((r) => <button key={r.id} type="button" className="ml-quick" onClick={goSettings}><LetterMark mark={r.mark} tone={r.tone} small />{r.name}</button>)}</div>
                  </div>
                ) : null;
              })}
              <button type="button" className="mm-linkish md-note" onClick={goSettings}>{T.allOptions}</button>
            </div>
          ) : (
            <div className="md-pick ml-pick">
              {draftLimited ? <p role="alert" className="mm-alert" data-testid="mm-current-limited">{T.currentLimited(label(draft))}</p> : null}
              <div className="ml-list" data-testid="model-list">
                {groups.map((g) => {
                  const cs = shown.filter((c) => groupOf(route(c.route)) === g);
                  return cs.length ? (
                    <div key={g} className="ml-group">
                      <h2 className="ml-gh">{g === 'sub' ? T.subscriptions : T.apiKeys}</h2>
                      {cs.map((c) => {
                        const r = route(c.route);
                        const off = unreachable(setting, r);
                        return (
                          <section key={r.id} className="ml-sec" data-testid={`mm-route-${r.id}`} data-off={off || undefined}>
                            <h3 className="ml-route"><LetterMark mark={r.mark} tone={r.tone} small /><span>{routeName(r)}{regional(r) ? <span className="md-note"> · {regionName(r, c.region)}</span> : null}</span></h3>
                            {off ? <p className="md-note">{T.pickerOff}</p> : null}
                            <div className="md-rows">
                              {r.models.map((m, i) => (
                                <label key={m} className="md-row">
                                  <input type="radio" name="mm-model" data-testid={`mm-model-${r.id}-${i}`} disabled={off}
                                    checked={draft?.route === r.id && draft.model === i} onChange={() => setDraft({route: r.id, model: i})} />
                                  <span className="mm-glyph" aria-hidden="true">{m.slice(0, 1)}</span>
                                  <span className="md-t">{m}</span>
                                </label>
                              ))}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  ) : null;
                })}
              </div>
              {limited.length ? (
                <p className="md-note mm-limited" data-testid="mm-picker-limited">
                  <StatusMark tone="warning" label={T.pickerLimited(limited.map((c) => route(c.route).name))} />{' '}
                  <button type="button" className="mm-linkish" onClick={goSettings}>{T.pickerLimitedLink}</button>
                </p>
              ) : null}
              <div className="md-picker-actions ml-actions">
                <span className="ml-links">
                  <button type="button" className="mm-linkish md-note" onClick={() => toastSink(T.notInRound)}>{T.changeDefault}</button>
                  <button type="button" className="mm-linkish md-note" onClick={goSettings}>{T.addMore}</button>
                </span>
                <Button variant="primary" size="page" data-testid="mm-choose" isDisabled={!usable(draft)}
                  onPress={() => { if (draft) { setPick(draft); toastSink(T.chosen(label(draft))); } }}>{T.choose}</Button>
              </div>
            </div>
          )}
        </section>
        <div className="mm-composer">
          <span className="mm-composer-in">{T.composerPlaceholder}</span>
          <span className="mm-chip" data-testid="mm-chip" data-off={!usable(pick) || undefined}>{usable(pick) ? label(pick) : T.noModel}</span>
        </div>
      </div>
    </div>
  );
}

// ---------- Administrator: Palvelimen ylläpito › Palvelin ----------
function AdminShell({current, go, children}: {current: string; go: (v: View) => void; children: ReactNode}) {
  return (
    <div className="mm-shell" data-testid="mm-admin">
      <nav className="s-nav mm-nav" aria-label={T.adminCrumb}>
        <h1>{T.adminCrumb}</h1>
        {T.adminNav.map(([id, label]) => (
          <button key={id} type="button" className="s-nav-i" aria-current={id === current ? 'page' : undefined}
            onClick={() => (id === 'palvelin' || id === 'kayttoonotto' ? go(id) : toastSink(T.notInRound))}>{label}</button>
        ))}
      </nav>
      <main className="mm-main">{children}</main>
    </div>
  );
}

function ServerView({d, s, saved, save, go}: {d: number; s: Scenario; saved: Setting; save: (x: Setting) => void; go: (v: View) => void}) {
  const [draft, setDraft] = useState<Setting>(saved);
  const world = effWorld(draft);
  const dirty = draft.region !== saved.region || effWorld(draft) !== effWorld(saved);
  // People whose connections fall outside the new world, where they were inside before.
  const affected = PEOPLE[s].map((p) => ({p, out: p.conns.filter((c) => {
    const r = route(c.route);
    return !inWorld(world)(r) && !unreachable(draft, r) && (inWorld(effWorld(saved))(r) || unreachable(saved, r));
  })})).filter((x) => x.out.length);
  const conns = affected.reduce((n, x) => n + x.out.length, 0);
  const lines = world === 'both' ? (d === 0 ? T.meansOletusBoth : T.meansRajausBoth) : (d === 0 ? T.meansOletus : T.meansRajaus)(T.worldsLower[world]);
  return (
    <AdminShell current="palvelin" go={go}>
      <h2>{T.serverTitle}</h2>
      <div className="s-stack">
        <p className="s-intro">{T.serverLede}</p>
        <div className="s-card">
          <div className="s-row"><div className="s-lbl"><strong>{T.serverName}</strong></div><div className="s-val"><code>{T.serverNameValue}</code></div></div>
        </div>
        <h3 className="s-h3">{T.aiSection}</h3>
        <div className="s-card" data-testid="mm-server-ai">
          <div className="s-row mm-stack-row">
            <div className="s-lbl"><strong>{T.location}</strong><span className="s-desc">{T.locationDesc}</span></div>
            <Segmented data-testid="mm-location" label={T.location} size="row" value={draft.region}
              onChange={(region) => setDraft(region === 'cn' ? {region, world: 'cn'} : {...draft, region})}
              options={[{id: 'cn', label: T.locations.cn}, {id: 'global', label: T.locations.global}]} />
          </div>
          <div className="s-row mm-stack-row">
            <div className="s-lbl"><strong>{T.models}</strong><span className="s-desc">{draft.region === 'cn' ? T.worldLocked : T.worldDesc[world]}</span></div>
            <Segmented data-testid="mm-world" label={T.models} size="row" value={world}
              onChange={(w) => setDraft({...draft, world: w})}
              options={(['cn', 'west', 'both'] as World[]).map((id) => ({id, label: T.worlds[id], isDisabled: draft.region === 'cn' && id !== 'cn'}))} />
          </div>
          <div className="s-row mm-stack-row" data-testid="mm-means">
            <div className="s-lbl"><strong>{T.means}</strong>
              <ul className="mm-means">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
              {d === 1 && world !== 'both' ? <p className="s-desc mm-note" data-testid="mm-terminal-note">{T.terminalNote}</p> : null}
            </div>
          </div>
          {dirty ? (
            <div className="s-row mm-stack-row mm-impact" data-testid="mm-impact">
              <div className="s-lbl">
                <strong><StatusMark tone="warning" label={T.pending} /></strong>
                <p className="mm-impact-h">{T.impactTitle}</p>
                {affected.length ? (
                  <>
                    <p className="s-desc">{T.impactCount(affected.length, conns)}</p>
                    <ul className="mm-people">
                      {affected.map(({p, out}) => (
                        <li key={p.name}><strong>{p.name}</strong>
                          <span className="mm-people-c">{out.map((c) => <span key={c.route} className="mm-tag"><LetterMark mark={route(c.route).mark} tone={route(c.route).tone} small />{routeName(route(c.route))}</span>)}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="s-desc">{d === 0 ? T.impactOletus : T.impactRajaus}</p>
                  </>
                ) : <p className="s-desc">{T.impactNone}</p>}
              </div>
              <div className="mm-actions">
                <Button size="row" data-testid="mm-cancel" onPress={() => setDraft(saved)}>{T.cancel}</Button>
                <Button size="row" variant="primary" data-testid="mm-save" onPress={() => { save(draft); toastSink(T.saved); }}>{T.save}</Button>
              </div>
            </div>
          ) : <div className="s-row"><p className="s-desc">{T.noChange}</p></div>}
        </div>
      </div>
    </AdminShell>
  );
}

// ---------- Administrator: Käyttöönotto › AI-tili ----------
function OnboardingView({d, setting, go}: {d: number; setting: Setting; go: (v: View) => void}) {
  const [way, setWay] = useState<'all' | 'default' | 'key'>('all');
  const world = effWorld(setting);
  const rs = ROUTES.filter((r) => inWorld(world)(r) && !unreachable(setting, r));
  const sugg = rs[0];
  const summary = world === 'both' ? T.serverSummaryBoth(T.locations[setting.region]) : T.serverSummary(T.locations[setting.region], T.worldsLower[world]);
  const hint = way === 'key' ? T.ways.key : way === 'default' ? `${T.ways.default}: ${routeName(sugg)}` : world === 'both' ? T.routeHintAll : T.routeHintWorld(T.worlds[world]);
  const steps: [keyof typeof T.steps, string][] = [['github', T.hints.github], ['repositories', T.hints.repositories], ['ai', hint], ['instructions', T.hints.instructions]];
  return (
    <AdminShell current="kayttoonotto" go={go}>
      <h2>{T.obTitle}</h2>
      <div className="ob-page" data-testid="onboarding-settings">
        <div className="ob-head"><p className="ob-lede">{T.obLede}</p></div>
        <div className="ob-layout">
          <Surface pad="row" divided className="s-card ob-listcol">
            <p className="ob-eyebrow">{T.route}</p>
            <ol className="ob-steplist" aria-label={T.routeSteps}>
              {steps.map(([id, h], i) => (
                <li key={id}><button type="button" aria-current={id === 'ai' ? 'step' : undefined} onClick={() => id !== 'ai' && toastSink(T.notInRound)}>
                  <span className="ob-num" aria-hidden="true">{i + 1}</span>
                  <span className="ob-txt"><strong>{T.steps[id]}</strong><small>{h}</small></span>
                </button></li>
              ))}
            </ol>
          </Surface>
          <Surface className="s-card ob-cfg-card">
            <section className="ob-config" data-step="ai" aria-label={T.steps.ai}>
              <p className="ob-eyebrow">{T.yourSettings}</p>
              <h3>{T.steps.ai}</h3>
              <div className="mm-summary" data-testid="mm-ob-server">
                <span className="mm-field-l">{T.serverSays}</span>
                <span>{summary}</span>
                <button type="button" className="mm-linkish" data-testid="mm-ob-change" onClick={() => go('palvelin')}>{T.changeInServer} ›</button>
              </div>
              <div className="mm-field">
                <p className="ob-lbl">{T.way}</p>
                <Segmented data-testid="onboarding-ai-way" label={T.way} size="row" value={way} onChange={setWay}
                  options={(['all', 'default', 'key'] as const).map((id) => ({id, label: T.ways[id]}))} />
              </div>
              <p className="ob-effect" data-testid="onboarding-effect"><strong>{T.personSees}</strong> {way === 'key' ? T.obEffectKey : way === 'default' ? T.obEffectDefault(routeName(sugg)) : T.obEffect(rs.length, rs.map((r) => r.name).join(', '))}</p>
              <p className="ob-muted">{d === 0 ? T.addLaterOletus : T.addLaterRajaus}</p>
            </section>
          </Surface>
        </div>
      </div>
    </AdminShell>
  );
}

// ---------- Review chrome ----------
const current = {
  s: (SCENARIOS as readonly string[]).includes(params.get('s') ?? '') ? (params.get('s') as Scenario) : 'eurooppa',
  w: (VIEWS as readonly string[]).includes(params.get('w') ?? '') ? (params.get('w') as View) : 'palvelin',
};

function App({direction}: {direction: number}) {
  const [s, setS] = useState<Scenario>(current.s);
  const [w, setW] = useState<View>(current.w);
  const [setting, setSetting] = useState<Setting>(SETTINGS[current.s]);
  const [conns, setConns] = useState<Conn[]>(PEOPLE[current.s][0].conns);
  const [pick, setPick] = useState<Pick | undefined>(PICKS[current.s]);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  useEffect(() => { current.s = s; current.w = w; }, [s, w]);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--review-h', `${el.getBoundingClientRect().height}px`);
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = 'fi'; }, []);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.closest('.proto-picker')) return;
      e.preventDefault();
      setMessage(`${T.wouldOpen} ${a.href}`);
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 4000); return () => clearTimeout(id); }, [message]);
  useEffect(() => { window.scrollTo(0, 0); }, [w]);
  const scenario = (next: Scenario) => {
    setS(next); setSetting(SETTINGS[next]); setConns(PEOPLE[next][0].conns); setPick(PICKS[next]); setGeneration((g) => g + 1);
  };
  const relaunchTheme = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set('theme', value); p.set('v', String(direction + 1)); p.set('s', s); p.set('w', w);
    location.search = p.toString();
  };
  return (
    <div className={`mm-review variant-${direction}`} data-direction={direction} data-scenario={s} data-view={w} data-ready="">
      <header className="mm-bar" ref={bar}>
        <strong className="mm-title">{T.title}</strong>
        <div className="mm-switch" role="group" aria-label={T.show}>
          <span>{T.show}</span>
          {SCENARIOS.map((id) => <button key={id} type="button" data-testid={`mm-s-${id}`} aria-pressed={s === id} onClick={() => scenario(id)}>{T.scenarios[id]}</button>)}
        </div>
        <div className="mm-switch" role="group" aria-label={T.who}>
          <span>{T.who}</span>
          {VIEWS.map((id) => <button key={id} type="button" data-testid={`mm-w-${id}`} aria-pressed={w === id} onClick={() => setW(id)}>{T.views[id]}</button>)}
        </div>
        <label>{T.theme} <select data-testid="mm-theme" defaultValue={theme} onChange={(e) => relaunchTheme(e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" className="mm-reset" data-testid="mm-reset" onClick={() => scenario(s)}>{T.reset}</button>
        <ul className="mm-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}:</strong> {l}</li>)}
        </ul>
      </header>
      <div className="mm-stage" key={generation}>
        {w === 'palvelin' ? <ServerView d={direction} s={s} saved={setting} save={setSetting} go={setW} />
          : w === 'kayttoonotto' ? <OnboardingView d={direction} setting={setting} go={setW} />
          : w === 'tekoaly' ? <SettingsView d={direction} setting={setting} conns={conns} setConns={setConns} />
          : <PickerView key={JSON.stringify([setting, conns, pick])} d={direction} setting={setting} conns={conns} pick={pick} setPick={setPick} goSettings={() => setW('tekoaly')} />}
      </div>
      {message ? <p className="mm-toast" role="status" data-testid="mm-toast">{message}</p> : null}
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => root.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1 || 0));
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
