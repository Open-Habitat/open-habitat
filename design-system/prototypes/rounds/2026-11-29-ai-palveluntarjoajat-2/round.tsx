import React, {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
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
import {type ModelChoice} from '../../../../web/src/components/ModelPicker';
import {ModelChip} from '../../../../web/src/components/ModelChip';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {LINES, NAMES, SCENARIOS, type Scenario, T} from './text';
import './round.css';

// AI provider registry, round 2: Settings › Tekoäly only. Jari chose the
// grouping by how you pay (Tilaukset / API-avaimet, a coding plan being a
// subscription with a key) and the two regions. The open axis is how much of
// the offer the page itself shows: only what is connected (today's API-key
// pattern), every offered route as a row (today's subscription pattern), or
// connected rows with the rest as quick buttons. The add flow, the region
// choice and the China-server fold are the same flow in all three; only the
// door into it differs. Production pieces (settings rows and cards,
// LetterMark, StatusMark, Badge, Segmented, ModelChip, the dialog classes)
// are used unchanged. Everything shown is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']);
const noop = () => {};

// ---------- Registry: Pi 1.5.2's providers after the terms check ----------
export type Region = 'global' | 'cn';
type Way = 'signin' | 'plan' | 'key';
type Group = 'sub' | 'key';
type RouteId = 'chatgpt' | 'claude' | 'kimi-code' | 'glm-plan' | 'minimax-plan' | 'qwen-plan' | 'openai' | 'anthropic' | 'gemini' | 'xai' | 'deepseek' | 'moonshot';
type Route = {
  id: RouteId; way: Way; name: string; mark: string; tone: 0 | 1 | 2 | 3;
  // US services do not serve mainland China, Hong Kong or Macao.
  us: boolean;
  // Pi's provider id per region; one entry when the route has no region.
  pi: Partial<Record<Region, string>>;
  what: string; buy?: Partial<Record<Region, string>>; prefix?: string; editions?: boolean;
  note?: string; models: string[]; billedBy: string;
};
const ROUTES: Route[] = [
  {id: 'chatgpt', way: 'signin', name: 'ChatGPT', mark: 'Ch', tone: 1, us: true, pi: {global: 'openai-codex'}, what: 'ChatGPT Plus tai Pro, kirjautuminen OpenAI:n sivulla', models: ['GPT-6.1 Sol', 'GPT-6 Astra', 'GPT-6 Luna'], billedBy: 'OpenAI'},
  {id: 'claude', way: 'signin', name: 'Claude', mark: 'Cl', tone: 2, us: true, pi: {global: 'claude-bridge'}, what: 'Claude Pro tai Max, kirjautuminen Clauden sivulla', models: ['Claude Opus 5.5', 'Claude Sonnet 5.5', 'Claude Haiku 5.5'], billedBy: 'Anthropic'},
  {id: 'kimi-code', way: 'plan', name: 'Kimi Code', mark: 'Ki', tone: 0, us: false, pi: {global: 'kimi-coding'}, what: 'Kimin jäsenyys Plus tai ylempi, avain Kimi Code Consolesta', buy: {global: 'kimi.com/code/console'}, prefix: 'sk-kimi-', note: T.kimiNote, models: ['Kimi K3.1 Pro', 'Kimi K3', 'Kimi for Coding'], billedBy: 'Moonshot AI'},
  {id: 'glm-plan', way: 'plan', name: 'GLM Coding Plan', mark: 'GL', tone: 1, us: false, pi: {global: 'zai', cn: 'zai-coding-cn'}, what: 'Z.ai:n coding plan, avain tilauksen sivulta', buy: {global: 'z.ai/subscribe', cn: 'bigmodel.cn/glm-coding'}, models: ['GLM-5.3', 'GLM-5.3 Flash', 'GLM-4.6V'], billedBy: 'Z.ai'},
  {id: 'minimax-plan', way: 'plan', name: 'MiniMax M Plan', mark: 'MM', tone: 2, us: false, pi: {global: 'minimax', cn: 'minimax-cn'}, what: 'MiniMaxin M Plan, avain tilauksen sivulta', buy: {global: 'platform.minimax.io', cn: 'platform.minimaxi.com'}, models: ['MiniMax-M3', 'MiniMax-M3.1-Flash', 'MiniMax-M2.7'], billedBy: 'MiniMax'},
  {id: 'qwen-plan', way: 'plan', name: 'Qwen Token Plan', mark: 'Qw', tone: 3, us: false, pi: {global: 'qwen-token-plan', cn: 'qwen-token-plan-cn'}, what: 'Alibaba Cloudin Token Plan, henkilö- tai tiimipaketti', buy: {global: 'modelstudio.console.alibabacloud.com', cn: 'bailian.console.aliyun.com'}, prefix: 'sk-sp-', editions: true, models: ['Qwen3.8 Max', 'Qwen3.8 Plus', 'Qwen3.7 Flash', 'DeepSeek V4', 'GLM-5.2'], billedBy: 'Alibaba Cloud'},
  {id: 'openai', way: 'key', name: 'OpenAI', mark: 'OA', tone: 1, us: true, pi: {global: 'openai'}, what: 'platform.openai.com', prefix: 'sk-', models: ['GPT-6.1 Sol', 'GPT-6.1 Terra', 'GPT-6 Luna'], billedBy: 'OpenAI'},
  {id: 'anthropic', way: 'key', name: 'Anthropic', mark: 'An', tone: 2, us: true, pi: {global: 'anthropic'}, what: 'console.anthropic.com', prefix: 'sk-ant-', models: ['Claude Opus 5.5', 'Claude Sonnet 5.5'], billedBy: 'Anthropic'},
  {id: 'gemini', way: 'key', name: 'Google Gemini', mark: 'Ge', tone: 3, us: true, pi: {global: 'google'}, what: 'aistudio.google.com', note: T.geminiNote, models: ['Gemini 3.1 Pro', 'Gemini 3.5 Flash'], billedBy: 'Google'},
  {id: 'xai', way: 'key', name: 'xAI Grok', mark: 'xA', tone: 0, us: true, pi: {global: 'xai'}, what: 'console.x.ai', prefix: 'xai-', note: T.xaiNote, models: ['Grok 4.7', 'Grok 4.6'], billedBy: 'xAI'},
  {id: 'deepseek', way: 'key', name: 'DeepSeek', mark: 'DS', tone: 3, us: false, pi: {global: 'deepseek'}, what: 'platform.deepseek.com', prefix: 'sk-', models: ['DeepSeek V4 Pro', 'DeepSeek Flash'], billedBy: 'DeepSeek'},
  {id: 'moonshot', way: 'key', name: 'Kimi (Moonshot)', mark: 'Ki', tone: 0, us: false, pi: {global: 'moonshotai', cn: 'moonshotai-cn'}, what: 'platform.moonshot.ai · moonshot.cn', prefix: 'sk-', models: ['Kimi K3.1 Pro', 'Kimi K3', 'Kimi K2.7 Code'], billedBy: 'Moonshot AI'},
];
const route = (id: RouteId) => ROUTES.find((r) => r.id === id)!;
const groupOf = (r: Route): Group => (r.way === 'key' ? 'key' : 'sub');
const regional = (r: Route) => !!r.pi.cn;
const regionName = (r: Route, g: Region) => (r.id === 'qwen-plan' ? T.regionsQwen : T.regions)[g];

type Conn = {route: RouteId; region: Region; suffix?: string; edition?: 'personal' | 'team'};
const STATES: Record<Scenario, {conns: Conn[]; china: boolean; open?: {id: RouteId}}> = {
  tyhja: {conns: [], china: false},
  muutama: {conns: [{route: 'chatgpt', region: 'global'}, {route: 'glm-plan', region: 'cn', suffix: 'a41c'}, {route: 'deepseek', region: 'global', suffix: '9f2e'}], china: false},
  lisays: {conns: [{route: 'chatgpt', region: 'global'}, {route: 'glm-plan', region: 'cn', suffix: 'a41c'}, {route: 'deepseek', region: 'global', suffix: '9f2e'}], china: false, open: {id: 'minimax-plan'}},
  kiina: {conns: [{route: 'kimi-code', region: 'global', suffix: '7d03'}, {route: 'glm-plan', region: 'cn', suffix: 'a41c'}, {route: 'deepseek', region: 'global', suffix: '9f2e'}], china: true},
};

const piId = (r: Route, region: Region, edition?: 'personal' | 'team') => {
  const id = r.pi[region] ?? r.pi.global!;
  return r.editions && edition !== 'team' ? id.replace('qwen-token-plan', 'qwen-token-plan-individual') : id;
};
const choice = (r: Route, c: Conn) => r.models.map((name, i) => ({provider: piId(r, c.region, c.edition), id: `${r.id}-${i}`, name, thinking_levels: ['off', 'low', 'medium', 'high']} as unknown as ModelChoice));

// ---------- Shared pieces ----------
let toastSink: (m: string) => void = noop;

function Mark({r, small}: {r: Route; small?: boolean}) { return <LetterMark mark={r.mark} tone={r.tone} small={small} />; }

function Shell({children}: {children: ReactNode}) {
  return (
    <div className="rq-shell" data-testid="rq-page">
      <nav className="s-nav rq-nav" aria-label={T.settings}>
        <h1>{T.settings}</h1>
        {T.nav.map(([id, label, icon]) => (
          <button key={id} type="button" className="s-nav-i" aria-current={id === 'tekoaly' ? 'page' : undefined} onClick={() => toastSink(T.notInRound)}>
            <Icon name={icon as Parameters<typeof Icon>[0]['name']} />{label}
          </button>
        ))}
      </nav>
      <main className="rq-main">{children}</main>
    </div>
  );
}

function TopCard({conns}: {conns: Conn[]}) {
  const [work, setWork] = useState<'hidden' | 'visible'>('hidden');
  const first = conns[0];
  const r = first && route(first.route);
  const models = r ? choice(r, first) : [];
  return (
    <div className="s-card">
      <div className="s-row" data-settings-row="default-model">
        <div className="s-lbl"><strong>{T.defaultModel}</strong>
          <span className="s-desc">{r ? T.defaultModelDesc(r.name + (regional(r) ? ` · ${regionName(r, first.region)}` : '')) : T.noDefault}</span></div>
        <div className="s-val">
          {r ? <button type="button" className="rq-chip-btn" onClick={() => toastSink(T.notInRound)}><ModelChip model={`${models[0].provider}/${models[0].id}`} thinking="medium" models={models} /></button>
            : <span className="s-desc">{T.noModel}</span>}
        </div>
      </div>
      <div className="s-row" data-settings-row="agent-work">
        <div className="s-lbl"><strong>{T.agentWork}</strong><span className="s-desc">{T.agentWorkDesc}</span></div>
        <div className="s-val"><Segmented size="row" label={T.agentWork} value={work} onChange={setWork} options={[{id: 'hidden', label: T.hidden}, {id: 'visible', label: T.visible}]} /></div>
      </div>
    </div>
  );
}

function connDesc(r: Route, c: Conn) {
  if (r.way === 'signin') return T.signedInModels(r.models);
  const parts: string[] = [];
  if (regional(r)) parts.push(regionName(r, c.region));
  if (r.editions) parts.push(T.editions[c.edition ?? 'personal']);
  if (c.suffix) parts.push(`${r.prefix ?? ''}…${c.suffix}`);
  parts.push(r.way === 'plan' ? T.inPlan : T.billedBy(r.billedBy));
  return parts.join(' · ');
}

function ConnRow({c, onRemove, onChange, unavailable}: {c: Conn; onRemove: () => void; onChange: () => void; unavailable?: boolean}) {
  const r = route(c.route);
  return (
    <div className="s-row s-marked" data-testid={`rq-conn-${r.id}`}>
      <Mark r={r} />
      <div className="s-lbl">
        <strong className="s-key-name">{r.way === 'signin' ? T.subName(r.name) : r.name}{r.way === 'plan' ? <> <Badge label={T.planBadge} /></> : null}</strong>
        <span className="s-desc">{unavailable ? T.unavailableHere : connDesc(r, c)}</span>
      </div>
      <div className="s-val">
        {r.way === 'signin' ? <StatusMark kind="success" tone="success" label={T.signedIn} /> : null}
        <Button size="row" variant="secondary" data-testid={`rq-change-${r.id}`} onPress={onChange}>{r.way === 'signin' ? T.signInAgain : T.change}</Button>
        <Button size="row" variant="quiet" data-testid={`rq-remove-${r.id}`} onPress={onRemove}>{T.remove}</Button>
      </div>
      {r.way !== 'signin' ? (
        <div className="s-key-models"><span className="s-desc">{T.opens}</span>
          <ul className="s-model-chips">{r.models.map((m) => <li key={m}>{m}</li>)}</ul></div>
      ) : null}
    </div>
  );
}

// ---------- The add flow (the same in every direction) ----------
function SignInFlow({r, onDone}: {r: Route; onDone: (c: Conn) => void}) {
  const [done, setDone] = useState(false);
  return (
    <div className="rq-flow" data-testid="rq-signin" data-route={r.id}>
      {r.id === 'chatgpt' ? (
        <>
          <p>{T.chatgptLead}</p>
          <div className="rq-code" data-testid="rq-code"><code>KQ7M-4TXP</code>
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
      <p className="s-desc">{T.ownUserOnly}</p>
      {done ? <p role="status" data-testid="rq-signed"><StatusMark kind="success" tone="success" label={T.doneSignIn(r.name)} /></p>
        : <p role="status" className="rq-wait"><StatusMark tone="info" animated label={T.waiting} /></p>}
      {!done ? <button type="button" className="rq-control" data-testid="rq-simulate" onClick={() => { setDone(true); onDone({route: r.id, region: 'global'}); }}>{T.simulate}</button> : null}
    </div>
  );
}

function KeyFlow({r, china, current, onSaved, onCancel}: {r: Route; china: boolean; current?: Conn; onSaved: (c: Conn) => void; onCancel: () => void}) {
  const [region, setRegion] = useState<Region>(current?.region ?? (china ? 'cn' : 'global'));
  const [edition, setEdition] = useState<'personal' | 'team'>(current?.edition ?? 'personal');
  const [key, setKey] = useState('');
  const buy = r.buy?.[region] ?? r.buy?.global;
  const valid = key.length >= 12 && (!r.prefix || key.startsWith(r.prefix));
  const wrong = key !== '' && !!r.prefix && !key.startsWith(r.prefix.slice(0, Math.min(key.length, r.prefix.length)));
  return (
    <form className="rq-flow" data-testid="rq-keyform" data-route={r.id} data-region={region}
      onSubmit={(e) => { e.preventDefault(); if (valid) onSaved({route: r.id, region, edition: r.editions ? edition : undefined, suffix: key.slice(-4)}); }}>
      <p className="s-desc">{r.way === 'plan' ? T.planLead(r.billedBy) : T.keyLead(r.billedBy)}</p>
      {regional(r) ? (
        <div className="rq-field">
          <span className="rq-field-l" id={`rq-region-${r.id}`}>{T.region}</span>
          <Segmented data-testid="rq-region" label={T.region} size="row" value={region} onChange={setRegion}
            options={(['global', 'cn'] as Region[]).map((g) => ({id: g, label: regionName(r, g)}))} />
          <span className="s-desc">{china ? T.regionHelpChina : T.regionHelp}</span>
        </div>
      ) : null}
      {r.editions ? (
        <div className="rq-field">
          <span className="rq-field-l">{T.edition}</span>
          <Segmented data-testid="rq-edition" label={T.edition} size="row" value={edition} onChange={setEdition}
            options={[{id: 'personal', label: T.editions.personal}, {id: 'team', label: T.editions.team}]} />
        </div>
      ) : null}
      {buy ? <p className="s-desc">{T.keyFrom(buy)} · <a href={`https://${buy}`}>{T.pricesThere}</a></p> : null}
      {r.note ? <p className="s-desc rq-note" data-testid="rq-note">{r.note}</p> : null}
      <label className="s-field">
        {T.keyLabel(r.name)}
        <input data-testid="rq-key-input" type="password" autoComplete="off" spellCheck={false} value={key} aria-invalid={wrong || undefined}
          placeholder={r.prefix ? `${r.prefix}…` : '…'} onChange={(e) => setKey(e.target.value)} />
      </label>
      <p className={`s-desc${wrong ? ' s-bad' : ''}`}>{wrong ? <span role="alert">{T.notThisKey(r.name, r.prefix!)}</span> : current?.suffix ? T.replaces(`${r.prefix ?? ''}…${current.suffix}`) : T.keyOnce}</p>
      <p className="s-desc rq-mono" data-testid="rq-pi-id">{T.piProvider} <code>{piId(r, region, edition)}</code></p>
      <div className="ah-dialog-actions">
        <Button size="row" data-testid="rq-cancel" onPress={onCancel}>{T.cancel}</Button>
        <Button size="row" variant="primary" type="submit" data-testid="rq-key-save" isDisabled={!valid}>{T.saveKey}</Button>
      </div>
    </form>
  );
}

function OptionButton({r, connected, onClick}: {r: Route; connected: boolean; onClick: () => void}) {
  return (
    <button type="button" className="s-prov-opt" data-testid={`rq-opt-${r.id}`} onClick={onClick}>
      <Mark r={r} />
      <span className="s-lbl"><strong>{r.way === 'signin' ? T.subName(r.name) : r.name}</strong><span className="s-desc">{[r.what, regional(r) ? T.twoRegions : null].filter(Boolean).join(' · ')}</span></span>
      {connected ? <Badge label={T.connected} tone="success" /> : null}
    </button>
  );
}

type Step = {kind: 'group'; group: Group} | {kind: 'route'; id: RouteId; from?: Group};

function Fold({label, testId, children}: {label: string; testId: string; children: ReactNode}) {
  return (
    <details className="rq-fold" data-testid={testId}>
      <summary data-testid={`${testId}-toggle`}>{label}</summary>
      <div className="rq-fold-body">{children}</div>
    </details>
  );
}

function AddDialog({step, setStep, conns, china, onAdd, onClose}: {step: Step; setStep: (s: Step) => void; conns: Conn[]; china: boolean; onAdd: (c: Conn) => void; onClose: () => void}) {
  const finish = (c: Conn) => { onAdd(c); window.setTimeout(onClose, step.kind === 'route' && route(step.id).way === 'signin' ? 900 : 0); };
  let title: string;
  let body: ReactNode;
  if (step.kind === 'group') {
    const rs = ROUTES.filter((r) => groupOf(r) === step.group);
    const here = china ? rs.filter((r) => !r.us) : rs;
    const away = china ? rs.filter((r) => r.us) : [];
    const opt = (r: Route) => <OptionButton key={r.id} r={r} connected={conns.some((c) => c.route === r.id)} onClick={() => setStep({kind: 'route', id: r.id, from: step.group})} />;
    title = step.group === 'sub' ? T.addSubscription : T.addKey;
    body = (
      <>
        <p className="s-desc">{step.group === 'sub' ? T.subIntro : T.keyIntro}</p>
        <div className="s-prov-opts rq-list" data-testid="rq-options">{here.map(opt)}</div>
        {away.length ? <Fold testId="rq-fold-dialog" label={T.foldLabel(away.length)}><div className="s-prov-opts rq-list rq-away">{away.map(opt)}</div></Fold> : null}
        {step.group === 'sub' ? <p className="s-desc">{T.notSubscriptions}</p> : null}
        <div className="ah-dialog-actions"><Button size="row" data-testid="rq-cancel" onPress={onClose}>{T.cancel}</Button></div>
      </>
    );
  } else {
    const r = route(step.id);
    const current = conns.find((c) => c.route === r.id);
    title = r.way === 'signin' ? T.signInTitle(r.name) : current ? T.changeTitle(r.name) : T.addTitle(r.name);
    body = (
      <>
        {step.from ? <button type="button" className="rq-back" data-testid="rq-back" onClick={() => setStep({kind: 'group', group: step.from!})}><Icon name="back" />{T.back}</button> : null}
        {china && r.us ? <p className="s-desc rq-note">{T.unavailableHere}</p> : null}
        {r.way === 'signin' ? <SignInFlow r={r} onDone={finish} /> : <KeyFlow r={r} china={china} current={current} onSaved={finish} onCancel={onClose} />}
      </>
    );
  }
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) onClose(); }}>
      <Modal className="ah-modal s-key-dialog rq-dialog">
        <AriaDialog className="ah-dialog" data-testid="rq-dialog" data-step={step.kind} aria-label={title}>
          <Heading slot="title" className="rq-dialog-h">{step.kind === 'route' ? <Mark r={route(step.id)} small /> : null}{title}</Heading>
          {body}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

// ---------- Settings › Tekoäly in three directions ----------
// 0 Vain kytketyt: a group lists only what is connected; Lisää… opens the
//   group's routes in the dialog (production's API-key pattern).
// 1 Koko tarjonta: every offered route is a row; one not connected has its
//   own Kirjaudu… / Lisää avain… (production's subscription pattern).
// 2 Pikavalinnat: connected rows, and the rest as small buttons on the
//   group's add row that open a route's flow directly.
function GroupCard({direction, group, conns, china, open, remove}: {direction: number; group: Group; conns: Conn[]; china: boolean; open: (s: Step) => void; remove: (id: RouteId) => void}) {
  const rs = ROUTES.filter((r) => groupOf(r) === group);
  const mine = conns.filter((c) => groupOf(route(c.route)) === group);
  const rest = rs.filter((r) => !conns.some((c) => c.route === r.id));
  const restHere = china ? rest.filter((r) => !r.us) : rest;
  const restAway = china ? rest.filter((r) => r.us) : [];
  const row = (c: Conn) => <ConnRow key={c.route} c={c} unavailable={china && route(c.route).us} onRemove={() => remove(c.route)} onChange={() => open({kind: 'route', id: c.route})} />;
  const head = <h3 className="s-h3">{group === 'sub' ? T.subscriptions : T.apiKeys}{mine.length ? <span className="s-count">{mine.length}</span> : null}</h3>;
  const testId = `rq-group-${group}`;
  if (direction === 1) {
    const offer = (r: Route) => (
      <div key={r.id} className="s-row s-marked rq-offer" data-testid={`rq-offer-${r.id}`}>
        <Mark r={r} />
        <div className="s-lbl"><strong>{r.way === 'signin' ? T.subName(r.name) : r.name}{r.way === 'plan' ? <> <Badge label={T.planBadge} /></> : null}</strong>
          <span className="s-desc">{[r.what, regional(r) ? T.twoRegions : null].filter(Boolean).join(' · ')}</span></div>
        <div className="s-val"><Button size="row" data-testid={`rq-connect-${r.id}`} onPress={() => open({kind: 'route', id: r.id})}>{r.way === 'signin' ? T.signInShort : T.addKeyShort}</Button></div>
      </div>
    );
    return (
      <>
        {head}
        <div className="s-card" data-testid={testId}>
          {mine.map(row)}
          {restHere.map(offer)}
          {restAway.length ? <div className="s-row rq-fold-row"><Fold testId={`rq-fold-${group}`} label={T.foldLabelNames(restAway.map((r) => r.name))}>{restAway.map(offer)}</Fold></div> : null}
          {group === 'sub' ? <div className="s-row"><p className="s-desc">{T.notSubscriptions}</p></div> : null}
        </div>
      </>
    );
  }
  const quick = (r: Route) => (
    <button key={r.id} type="button" className="rq-quick" data-testid={`rq-quick-${r.id}`} onClick={() => open({kind: 'route', id: r.id})}>
      <Mark r={r} small />{r.name}
    </button>
  );
  return (
    <>
      {head}
      <div className="s-card" data-testid={testId}>
        {mine.map(row)}
        {direction === 0 ? (
          <div className="s-row s-key-add">
            <p className="s-desc" data-testid={`rq-missing-${group}`}>{mine.length ? T.moreAvailable(restHere.length, group) : group === 'sub' ? T.noSubs : T.noKeys}</p>
            <div className="s-val"><Button size="row" data-testid={`rq-add-${group}`} onPress={() => open({kind: 'group', group})}><Icon name="plus" />{group === 'sub' ? T.addSubscription : T.addKey}</Button></div>
          </div>
        ) : (
          <div className="s-row rq-quick-row">
            <p className="s-desc">{mine.length ? (group === 'sub' ? T.quickSubs : T.quickKeys) : group === 'sub' ? T.noSubs : T.noKeys}</p>
            <div className="rq-quicks" data-testid={`rq-quicks-${group}`}>{restHere.map(quick)}</div>
            {restAway.length ? <Fold testId={`rq-fold-${group}`} label={T.foldLabelNames(restAway.map((r) => r.name))}><div className="rq-quicks">{restAway.map(quick)}</div></Fold> : null}
          </div>
        )}
      </div>
    </>
  );
}

function SettingsPage({direction, s}: {direction: number; s: Scenario}) {
  const st = STATES[s];
  const [conns, setConns] = useState<Conn[]>(st.conns);
  const [step, setStep] = useState<Step | null>(st.open ? {kind: 'route', id: st.open.id, from: direction === 0 ? 'sub' : undefined} : null);
  const add = (c: Conn) => setConns((cs) => [...cs.filter((x) => x.route !== c.route), c]);
  const remove = (id: RouteId) => { setConns((cs) => cs.filter((c) => c.route !== id)); toastSink(T.removed(route(id).name)); };
  return (
    <Shell>
      <h2>{T.ai}</h2>
      <div className="s-stack">
        <p className="s-intro">{T.aiIntro}</p>
        {st.china ? <p className="s-desc rq-server" data-testid="rq-server-china"><Icon name="server" />{T.chinaServer}</p> : null}
        <TopCard conns={conns} />
        <GroupCard direction={direction} group="sub" conns={conns} china={st.china} open={setStep} remove={remove} />
        <GroupCard direction={direction} group="key" conns={conns} china={st.china} open={setStep} remove={remove} />
      </div>
      {step ? <AddDialog step={step} setStep={setStep} conns={conns} china={st.china} onAdd={add} onClose={() => setStep(null)} /> : null}
    </Shell>
  );
}

// ---------- Review chrome ----------
const current = {s: (SCENARIOS as readonly string[]).includes(params.get('s') ?? '') ? (params.get('s') as Scenario) : 'muutama'};

function App({direction}: {direction: number}) {
  const [s, setS] = useState<Scenario>(current.s);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  useEffect(() => { current.s = s; }, [s]);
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
  const relaunchTheme = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set('theme', value); p.set('v', String(direction + 1)); p.set('s', s);
    location.search = p.toString();
  };
  return (
    <div className={`rq-review variant-${direction}`} data-direction={direction} data-scenario={s}>
      <header className="rq-bar" ref={bar}>
        <strong className="rq-title">{T.title}</strong>
        <label>{T.show} <select data-testid="rq-scenario" value={s} onChange={(e) => { setS(e.target.value as Scenario); setGeneration((g) => g + 1); }}>
          {SCENARIOS.map((id) => <option key={id} value={id}>{T.scenarios[id]}</option>)}
        </select></label>
        <label>{T.theme} <select data-testid="rq-theme" defaultValue={theme} onChange={(e) => relaunchTheme(e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" data-testid="rq-reset" onClick={() => setGeneration((g) => g + 1)}>{T.reset}</button>
        <ul className="rq-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}:</strong> {l}</li>)}
        </ul>
      </header>
      <div className="rq-stage"><SettingsPage key={`${generation}-${s}`} direction={direction} s={s} /></div>
      {message ? <p className="rq-toast" role="status" data-testid="rq-toast">{message}</p> : null}
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
const stageSink = {set innerHTML(view: ReactNode) { flushSync(() => root.render(view === '' ? null : view)); }};
const variants = NAMES.map((_, direction) => () => <App key={direction} direction={direction} />);
const picker = document.createElement('nav');
picker.className = 'proto-picker'; picker.setAttribute('aria-label', 'Prototype variants');
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(params.get('v') ?? 1) - 1));
NAMES.forEach((n, i) => {
  const button = document.createElement('button');
  button.className = 'proto-picker-item'; button.textContent = n;
  if (i === startAt) { button.setAttribute('data-active', ''); button.setAttribute('aria-current', 'true'); }
  picker.append(button);
});
document.body.append(picker);
new Function('stage', 'variants', pickerSource)(stageSink, variants);
