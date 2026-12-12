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
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/ModelPicker.css';
import '../../../../web/src/components/ModelListPicker.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {LINES, NAMES, SCENARIOS, type Scenario, T, VIEWS, type View} from './text';
import './round.css';

export const title = 'Vain keskusteluihin · kierros 1';
export const check = {
  ready: '.vk-review[data-ready]',
  clicks: [
    ['[data-testid="vk-quick-kimi-code"]', '[data-testid="vk-simulate"]', '[data-testid="vk-key-save"]', '[data-testid="vk-default-trigger"]', '[data-testid="vk-default-list"] [data-testid="vk-m-kimi-code-0"]', '[data-testid="vk-default-choose"]', '[data-testid="vk-w-valitsin"]', '[data-testid="vk-m-chatgpt-1"]', '[data-testid="vk-m-kimi-code-1"]', '[data-testid="vk-pick-choose"]'],
    ['[data-testid="vk-quick-kimi-code"]', '[data-testid="vk-dialog-cancel"]', '[data-testid="vk-s-kytketty"]', '[data-testid="vk-w-valitsin"]', '[data-testid="vk-m-kimi-code-0"]', '[data-testid="vk-scope"] [data-testid="segment-default"]', '[data-testid="vk-pick-choose"]', '[data-testid="vk-w-tekoaly"]', '[data-testid="vk-conn-kimi-code"] summary', '[data-testid="vk-s-oma"]', '[data-testid="vk-default-trigger"]', '[data-testid="vk-default-list"] [data-testid="vk-m-chatgpt-0"]', '[data-testid="vk-default-choose"]', '[data-testid="vk-default-trigger"]', '[data-testid="vk-default-list"] [data-testid="vk-m-kimi-code-0"]', '[data-testid="vk-default-choose"]', '[data-testid="vk-impact-confirm"]'],
    ['[data-testid="vk-quick-qwen-plan"]', '[data-testid="vk-region"] [data-testid="segment-bj"]', '[data-testid="vk-dialog-cancel"]', '[data-testid="vk-s-perii"]', '[data-testid="vk-bg-quick-chatgpt-0"]', '[data-testid="vk-bg-trigger"]', '[data-testid="vk-bg-list"] [data-testid="vk-m-same"]', '[data-testid="vk-bg-choose"]', '[data-testid="vk-w-valitsin"]', '[data-testid="vk-m-chatgpt-0"]', '[data-testid="vk-pick-choose"]'],
  ],
};

// interactive-only-model-routes, part 3, round 1. ADR 0046 decides that a
// chat-only plan (Kimi Code, Qwen Token Plan) can talk but never works
// unattended, and that a schedule inheriting the default pauses at its next
// start instead of moving to another account. This round asks how the person
// learns that before and while choosing such a plan: in Settings › Tekoäly
// (Pikavalinnat, from the AI-settings rounds) and in the model picker (Yksi
// lista). Axis: how much of the consequence the interface shows, and where.
//   0 Merkki          a "Vain keskusteluihin" label wherever the plan shows
//                     and one sentence of what it rules out; making it the
//                     default asks nothing, the row says afterwards that
//                     inheriting schedules pause.
//   1 Seuraukset      before connecting, a list of what the plan is for;
//                     before it becomes the default, the person's own
//                     schedules with what continues and what pauses.
//   2 Taustaoletus    the default splits into a chat default and a
//                     background default; a chat-only chat default asks for a
//                     background model so nothing pauses silently.
// Same states in every direction. Production classes and pieces where they
// exist (settings rows, model list, Segmented, Badge, StatusMark, LetterMark,
// dialog). Everything shown is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']);
const noop = () => {};

// ---------- Registry (as in the AI-settings rounds) ----------
type How = 'signin' | 'plan' | 'key';
type RouteId = 'chatgpt' | 'claude' | 'glm-plan' | 'minimax-plan' | 'kimi-code' | 'qwen-plan' | 'openai' | 'anthropic' | 'deepseek';
type Route = {id: RouteId; how: How; name: string; mark: string; tone: 0 | 1 | 2 | 3; chatOnly?: boolean; pi: string; billedBy: string; models: string[]; prefix?: string; buy?: string};
const ROUTES: Route[] = [
  {id: 'chatgpt', how: 'signin', name: 'ChatGPT', mark: 'Ch', tone: 1, pi: 'openai-codex', billedBy: 'OpenAI', models: ['GPT-6.1 Sol', 'GPT-6 Luna']},
  {id: 'claude', how: 'signin', name: 'Claude', mark: 'Cl', tone: 2, pi: 'claude-bridge', billedBy: 'Claude', models: ['Claude Opus 5.5', 'Claude Sonnet 5.5']},
  {id: 'kimi-code', how: 'plan', name: 'Kimi Code', mark: 'Ki', tone: 0, chatOnly: true, pi: 'kimi-coding', billedBy: 'Moonshot AI', models: ['Kimi K3.1 Code', 'Kimi K3 Code Lite'], prefix: 'sk-kimi-', buy: 'kimi.com/code'},
  {id: 'qwen-plan', how: 'plan', name: 'Qwen Token Plan', mark: 'Qw', tone: 3, chatOnly: true, pi: 'qwen-token-plan', billedBy: 'Alibaba Cloud', models: ['Qwen 4 Coder Max', 'Qwen 4 Coder Plus'], prefix: 'sk-', buy: 'qwencloud.com/token-plan'},
  {id: 'glm-plan', how: 'plan', name: 'GLM Coding Plan', mark: 'GL', tone: 1, pi: 'zai', billedBy: 'Z.ai', models: ['GLM-5.3', 'GLM-5.3 Flash'], buy: 'z.ai/subscribe'},
  {id: 'minimax-plan', how: 'plan', name: 'MiniMax M Plan', mark: 'MM', tone: 2, pi: 'minimax', billedBy: 'MiniMax', models: ['MiniMax-M3'], buy: 'platform.minimax.io'},
  {id: 'openai', how: 'key', name: 'OpenAI', mark: 'OA', tone: 1, pi: 'openai', billedBy: 'OpenAI', models: ['GPT-6.1 Sol'], prefix: 'sk-', buy: 'platform.openai.com'},
  {id: 'anthropic', how: 'key', name: 'Anthropic', mark: 'An', tone: 2, pi: 'anthropic', billedBy: 'Anthropic', models: ['Claude Sonnet 5.5'], prefix: 'sk-ant-', buy: 'console.anthropic.com'},
  {id: 'deepseek', how: 'key', name: 'DeepSeek', mark: 'DS', tone: 3, pi: 'deepseek', billedBy: 'DeepSeek', models: ['DeepSeek V4 Pro', 'DeepSeek Flash'], prefix: 'sk-', buy: 'platform.deepseek.com'},
];
const route = (id: RouteId) => ROUTES.find((r) => r.id === id)!;
const routeName = (r: Route) => (r.how === 'signin' ? T.subName(r.name) : r.name);
type Group = 'sub' | 'key';
const groupOf = (r: Route): Group => (r.how === 'key' ? 'key' : 'sub');

// ---------- State ----------
type Pick = {route: RouteId; model: number};
type Conn = {route: RouteId; region?: string; plan?: 'personal' | 'team'; suffix?: string};
type Schedule = {name: string; cadence: string; next: string; own?: Pick};
type Bg = 'same' | Pick;
const same = (a?: Pick, b?: Pick) => !!a && !!b && a.route === b.route && a.model === b.model;
const modelName = (p: Pick) => route(p.route).models[p.model];
const chatOnly = (p?: Pick) => !!p && !!route(p.route).chatOnly;

const AAMU: Schedule = {name: 'Aamukatsaus', cadence: 'joka päivä 7.30', next: 'huomenna 7.30', own: {route: 'deepseek', model: 0}};
const PAIVA: Schedule = {name: 'Päiväraportti', cadence: 'arkisin 16.00', next: 'tänään 16.00'};
const BASE: Conn[] = [{route: 'chatgpt'}, {route: 'deepseek', suffix: '19b0'}];
const KIMI: Conn = {route: 'kimi-code', region: T.regions.cn, suffix: 'k3x9'};
const SOL: Pick = {route: 'chatgpt', model: 0};
const K3: Pick = {route: 'kimi-code', model: 0};
type Start = {conns: Conn[]; def: Pick; schedules: Schedule[]; chat: Pick};
const START: Record<Scenario, Start> = {
  ei: {conns: BASE, def: SOL, schedules: [AAMU, PAIVA], chat: SOL},
  kytketty: {conns: [...BASE, KIMI], def: SOL, schedules: [AAMU, PAIVA], chat: SOL},
  oma: {conns: [...BASE, KIMI], def: K3, schedules: [AAMU], chat: K3},
  perii: {conns: [...BASE, KIMI], def: K3, schedules: [PAIVA], chat: K3},
};
const ORDER = ROUTES.map((r) => r.id);
const sorted = (cs: Conn[]) => [...cs].sort((a, b) => ORDER.indexOf(a.route) - ORDER.indexOf(b.route));

type St = {
  d: number; conns: Conn[]; def: Pick; bg: Bg; schedules: Schedule[]; chat: Pick;
  setConns: (f: (c: Conn[]) => Conn[]) => void; setDef: (p: Pick) => void; setBg: (b: Bg) => void; setChat: (p: Pick) => void;
  go: (v: View) => void;
};
/** The model background work resolves to: direction 2 has its own default. */
const bgModel = (s: St) => (s.d === 2 && s.bg !== 'same' ? s.bg : s.def);
const inheritors = (s: St) => s.schedules.filter((x) => !x.own);

let toastSink: (m: string) => void = noop;

// ---------- Small shared pieces ----------
function ChatOnlyBadge() {
  return <span className="vk-badge" data-testid="vk-chat-only"><Badge label={T.chatOnly} tone="info" /></span>;
}

function CanList({compact}: {compact?: boolean}) {
  return (
    <ul className={`vk-can${compact ? ' vk-can-compact' : ''}`} data-testid="vk-can">
      {T.canList.map(([k, t]) => (
        <li key={t} data-k={k}><span className="vk-can-i" aria-hidden="true"><Icon name={k === 'ok' ? 'check' : 'cross'} /></span>
          <span><span className="vk-sr">{k === 'ok' ? 'Käy: ' : 'Ei käy: '}</span>{t}</span></li>
      ))}
    </ul>
  );
}

/** Seuraukset: what the person's own schedules do if this model is the default. */
function Impact({model, schedules, testId = 'vk-impact'}: {model: Pick; schedules: Schedule[]; testId?: string}) {
  return (
    <div className="vk-impact" data-testid={testId}>
      <p className="vk-impact-h">{T.ifDefault(modelName(model))}</p>
      <p className="s-desc">{T.impactLead}</p>
      {schedules.length ? (
        <ul className="vk-sched">
          {schedules.map((x) => (
            <li key={x.name} data-pauses={!x.own || undefined}>
              <span className="vk-sched-n"><Icon name="clock" /><strong>{x.name}</strong><span className="s-desc">{x.cadence}</span></span>
              {x.own ? <StatusMark kind="success" tone="success" label={T.continues(modelName(x.own))} />
                : <StatusMark tone="warning" label={T.pauses(x.next)} />}
              {!x.own ? <button type="button" className="vk-linkish" onClick={() => toastSink(T.nextRound)}>{T.giveOwn(x.name)}</button> : null}
            </li>
          ))}
        </ul>
      ) : <p className="s-desc">{T.noSchedules}</p>}
      <p className="s-desc">{T.newWorkers}</p>
    </div>
  );
}

// ---------- Model list (Yksi lista), shared by the picker and the settings rows ----------
function ModelList({conns, value, onDraft, name, sameOption, disableChatOnly, extra}: {
  conns: Conn[]; value: Pick | 'same' | undefined; onDraft: (p: Pick | 'same') => void; name: string;
  sameOption?: string; disableChatOnly?: boolean; extra?: (p: Pick) => ReactNode;
}) {
  const groups: Group[] = ['sub', 'key'];
  return (
    <div className="ml-list" data-testid="model-list">
      {sameOption ? (
        <div className="md-rows vk-same">
          <label className="md-row">
            <input type="radio" name={name} data-testid="vk-m-same" checked={value === 'same'} onChange={() => onDraft('same')} />
            <span className="md-t">{T.sameAsChat}<span className="md-note"> · {sameOption}</span></span>
          </label>
        </div>
      ) : null}
      {groups.map((g) => {
        const cs = sorted(conns).filter((c) => groupOf(route(c.route)) === g);
        return cs.length ? (
          <div key={g} className="ml-group">
            <h2 className="ml-gh">{g === 'sub' ? T.subscriptions : T.apiKeys}</h2>
            {cs.map((c) => {
              const r = route(c.route);
              const off = disableChatOnly && r.chatOnly;
              return (
                <section key={r.id} className="ml-sec" data-testid={`vk-route-${r.id}`} data-off={off || undefined}>
                  <h3 className="ml-route"><LetterMark mark={r.mark} tone={r.tone} small />
                    <span>{routeName(r)}{c.region ? <span className="md-note"> · {c.region}</span> : null}</span>
                    {r.chatOnly ? <ChatOnlyBadge /> : null}</h3>
                  {off ? <p className="md-note">{T.bgOff}</p> : null}
                  <div className="md-rows">
                    {r.models.map((m, i) => {
                      const p = {route: r.id, model: i};
                      return (
                        <label key={m} className="md-row">
                          <input type="radio" name={name} data-testid={`vk-m-${r.id}-${i}`} disabled={off}
                            checked={value !== 'same' && same(value, p)} onChange={() => onDraft(p)} />
                          <span className="vk-glyph" aria-hidden="true">{m.slice(0, 1)}</span>
                          <span className="md-t">{m}{extra?.(p)}</span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : null;
      })}
    </div>
  );
}

// ---------- Add dialog ----------
function ChatOnlyIntro({d, r}: {d: number; r: Route}) {
  if (d === 1) {
    return (
      <div className="vk-intro" data-testid="vk-dialog-limit">
        <p className="vk-intro-h"><ChatOnlyBadge />{T.terms(r.name)}</p>
        <p className="vk-intro-t">{T.canTitle}</p>
        <CanList />
        <p className="s-desc">{T.canDefault}</p>
      </div>
    );
  }
  return (
    <div className="vk-intro" data-testid="vk-dialog-limit">
      <p className="vk-intro-h"><ChatOnlyBadge />{T.terms(r.name)}</p>
      <p className="s-desc">{d === 0 ? T.rulesOut : `${T.rulesOut} ${T.bgNote}`}</p>
    </div>
  );
}

function AddDialog({d, r, onAdd, onClose}: {d: number; r: Route; onAdd: (c: Conn) => void; onClose: () => void}) {
  const [key, setKey] = useState('');
  const [region, setRegion] = useState<'sg' | 'bj'>('sg');
  const [plan, setPlan] = useState<'personal' | 'team'>('personal');
  const qwen = r.id === 'qwen-plan';
  const pi = qwen ? `qwen-token-plan${plan === 'personal' ? '-individual' : ''}${region === 'bj' ? '-cn' : ''}` : r.pi;
  const valid = key.length >= 12 && (!r.prefix || key.startsWith(r.prefix));
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) onClose(); }}>
      <Modal className="ah-modal s-key-dialog vk-dialog">
        <AriaDialog className="ah-dialog" data-testid="vk-dialog" aria-label={T.addTitle(r.name)}>
          <form className="vk-flow" data-route={r.id}
            onSubmit={(e) => { e.preventDefault(); if (valid) onAdd({route: r.id, region: qwen ? T.regions[region] : r.id === 'kimi-code' ? T.regions.cn : undefined, plan: qwen ? plan : undefined, suffix: key.slice(-4)}); }}>
            <Heading slot="title" className="vk-dialog-h"><LetterMark mark={r.mark} tone={r.tone} small />{T.addTitle(r.name)}</Heading>
            {r.chatOnly ? <ChatOnlyIntro d={d} r={r} /> : null}
            <p className="s-desc">{T.planLead(r.billedBy)}{r.buy ? <> · <a href={`https://${r.buy}`}>{r.buy}</a></> : null}</p>
            {qwen ? (
              <>
                <div className="vk-field"><span className="vk-field-l">{T.region}</span>
                  <Segmented data-testid="vk-region" label={T.region} size="row" value={region} onChange={setRegion}
                    options={[{id: 'sg', label: T.regions.sg}, {id: 'bj', label: T.regions.bj}]} /></div>
                <div className="vk-field"><span className="vk-field-l">{T.plan}</span>
                  <Segmented data-testid="vk-plan" label={T.plan} size="row" value={plan} onChange={setPlan}
                    options={[{id: 'personal', label: T.plans.personal}, {id: 'team', label: T.plans.team}]} /></div>
              </>
            ) : r.id === 'kimi-code' ? <p className="s-desc">{T.region}: {T.regions.cn}</p> : null}
            <label className="s-field">
              {T.keyLabel(r.name)}
              <input data-testid="vk-key-input" type="password" autoComplete="off" spellCheck={false} value={key}
                placeholder={r.prefix ? `${r.prefix}…` : '…'} onChange={(e) => setKey(e.target.value)} />
            </label>
            <p className="s-desc">{T.keyOnce}</p>
            <p className="s-desc vk-mono">{T.piProvider} <code>{pi}</code></p>
            <button type="button" className="vk-control" data-testid="vk-simulate" onClick={() => setKey(`${r.prefix ?? ''}esim0000k3x9`)}>{T.simulateKey}</button>
            <div className="ah-dialog-actions">
              <Button size="row" data-testid="vk-dialog-cancel" onPress={onClose}>{T.cancel}</Button>
              <Button size="row" variant="primary" type="submit" data-testid="vk-key-save" isDisabled={!valid}>{T.saveKey}</Button>
            </div>
          </form>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

// ---------- Settings › Tekoäly ----------
function SettingsShell({children}: {children: ReactNode}) {
  return (
    <div className="vk-shell" data-testid="vk-settings">
      <nav className="s-nav vk-nav" aria-label={T.settings}>
        <h1>{T.settings}</h1>
        {T.nav.map(([id, label, icon]) => (
          <button key={id} type="button" className="s-nav-i" aria-current={id === 'tekoaly' ? 'page' : undefined} onClick={() => toastSink(T.notInRound)}>
            <Icon name={icon as Parameters<typeof Icon>[0]['name']} />{label}
          </button>
        ))}
      </nav>
      <main className="vk-main">{children}</main>
    </div>
  );
}

/** A settings row whose value opens the model list inline (production ModelField's look). */
function ModelRow({id, label, desc, value, auto, open, setOpen, children, warn}: {
  id: string; label: string; desc: string; value: Pick; auto?: boolean; open: boolean; setOpen: (o: boolean) => void; children: ReactNode; warn?: ReactNode;
}) {
  const r = route(value.route);
  return (
    <>
      <div className="s-row dm-row vk-model-row" data-testid={`vk-${id}-row`}>
        <div className="s-lbl"><strong>{label}</strong><span className="s-desc">{desc}</span></div>
        <div className="s-val">
          <button type="button" className="dm-field ah-control vk-field-btn" data-testid={`vk-${id}-trigger`} aria-expanded={open} onClick={() => setOpen(!open)}>
            {auto ? <span className="dm-auto">{T.sameAsChat}</span> : null}
            <LetterMark mark={r.mark} tone={r.tone} small />
            <span className="dm-model">{modelName(value)}</span>
            <span className="dm-route">{routeName(r)}</span>
            {r.chatOnly ? <ChatOnlyBadge /> : null}
            <Icon name="updown" />
          </button>
        </div>
      </div>
      {warn}
      {open ? <div className="s-row vk-inline" data-testid={`vk-${id}-list`}>{children}</div> : null}
    </>
  );
}

function DefaultCard({s}: {s: St}) {
  const [open, setOpen] = useState<'default' | 'bg' | undefined>();
  const [draft, setDraft] = useState<Pick | 'same'>(s.def);
  const [confirm, setConfirm] = useState<Pick>();
  const openList = (which: 'default' | 'bg') => (o: boolean) => {
    setConfirm(undefined);
    setOpen(o ? which : undefined);
    setDraft(which === 'bg' ? s.bg : s.def);
  };
  const saveDef = (p: Pick) => { s.setDef(p); setOpen(undefined); setConfirm(undefined); toastSink(T.saved(modelName(p))); };
  const chooseDef = () => {
    if (draft === 'same') return;
    if (s.d === 1 && chatOnly(draft) && !same(draft, s.def)) { setConfirm(draft); return; }
    saveDef(draft);
  };
  const actions = (testId: string, onChoose: () => void) => (
    <div className="md-picker-actions vk-list-actions">
      <Button size="row" onPress={() => setOpen(undefined)}>{T.cancel}</Button>
      <Button size="row" variant="primary" data-testid={testId} onPress={onChoose}>{T.choose}</Button>
    </div>
  );
  const paused = inheritors(s);
  const restricted = chatOnly(bgModel(s));

  if (s.d === 2) {
    const needs = chatOnly(s.def) && s.bg === 'same';
    const eligible = sorted(s.conns).flatMap((c) => route(c.route).chatOnly ? [] : route(c.route).models.map((_, i) => ({route: c.route, model: i})));
    const bgShown = s.bg === 'same' ? s.def : s.bg;
    return (
      <div className="s-card" data-testid="vk-defaults">
        <ModelRow id="default" label={T.chatDefault} desc={T.chatDefaultDesc} value={s.def} open={open === 'default'} setOpen={openList('default')}>
          <ModelList conns={s.conns} value={draft} onDraft={setDraft} name="vk-default" />
          {actions('vk-default-choose', chooseDef)}
        </ModelRow>
        <ModelRow id="bg" label={T.bgDefault} desc={T.bgDefaultDesc} value={bgShown} auto={s.bg === 'same'} open={open === 'bg'} setOpen={openList('bg')}
          warn={needs ? (
            <div className="s-row vk-warnrow" data-testid="vk-bg-needs">
              <StatusMark tone="warning" label={T.bgNeeds(modelName(s.def))} />
              <div className="vk-quicks">
                {eligible.map((p) => {
                  const r = route(p.route);
                  return <button key={`${p.route}-${p.model}`} type="button" className="vk-quick" data-testid={`vk-bg-quick-${p.route}-${p.model}`}
                    onClick={() => { s.setBg(p); toastSink(T.bgSaved(modelName(p))); }}><LetterMark mark={r.mark} tone={r.tone} small />{modelName(p)}</button>;
                })}
              </div>
              <p className="s-desc">{paused.length ? T.bgPausedSchedules(paused.map((x) => x.name).join(', ')) : T.bgNoSchedules}</p>
            </div>
          ) : null}>
          <ModelList conns={s.conns} value={draft} onDraft={setDraft} name="vk-bg" disableChatOnly sameOption={modelName(s.def)} />
          {actions('vk-bg-choose', () => { s.setBg(draft); setOpen(undefined); toastSink(draft === 'same' ? `${T.bgDefault}: ${T.sameAsChat}.` : T.bgSaved(modelName(draft))); })}
        </ModelRow>
      </div>
    );
  }

  return (
    <div className="s-card" data-testid="vk-defaults">
      <ModelRow id="default" label={T.defaultModel} desc={T.forNew} value={s.def} open={open === 'default'} setOpen={openList('default')}
        warn={restricted ? (
          s.d === 0 ? (
            <div className="s-row vk-warnrow" data-testid="vk-default-warn"><StatusMark tone="warning" label={`${T.chatOnly}: ${T.inheritWarn}`} /></div>
          ) : paused.length ? (
            <div className="s-row vk-warnrow" data-testid="vk-default-warn">
              {paused.map((x) => (
                <p key={x.name} className="vk-warnline"><StatusMark tone="warning" label={T.pausedRow(x.name, x.next)} />{' '}
                  <button type="button" className="vk-linkish" onClick={() => toastSink(T.nextRound)}>{T.openSchedule}</button></p>
              ))}
            </div>
          ) : null
        ) : null}>
        {confirm ? (
          <>
            <Impact model={confirm} schedules={s.schedules} />
            <div className="md-picker-actions vk-list-actions">
              <Button size="row" data-testid="vk-impact-back" onPress={() => setConfirm(undefined)}>{T.back}</Button>
              <Button size="row" variant="primary" data-testid="vk-impact-confirm" onPress={() => saveDef(confirm)}>{T.makeDefault}</Button>
            </div>
          </>
        ) : (
          <>
            <ModelList conns={s.conns} value={draft} onDraft={setDraft} name="vk-default" />
            {actions('vk-default-choose', chooseDef)}
          </>
        )}
      </ModelRow>
    </div>
  );
}

function ConnRow({d, c, onRemove}: {d: number; c: Conn; onRemove: () => void}) {
  const r = route(c.route);
  const desc = r.how === 'signin' ? T.connDescSignin(r.billedBy) : r.how === 'plan' ? T.connDescPlan(c.region ?? r.billedBy, c.plan ? T.plans[c.plan] : undefined) : T.connDescKey(r.billedBy, c.suffix ?? '0000');
  return (
    <div className="s-row s-marked vk-conn" data-testid={`vk-conn-${r.id}`}>
      <LetterMark mark={r.mark} tone={r.tone} />
      <div className="s-lbl">
        <strong className="s-key-name vk-name">{routeName(r)}{r.how === 'plan' ? <Badge label={T.planBadge} /> : null}{r.chatOnly ? <ChatOnlyBadge /> : null}</strong>
        <span className="s-desc">{desc}{r.how === 'key' || r.how === 'plan' ? '' : ''}</span>
        {r.chatOnly && d === 0 ? <span className="s-desc">{T.rulesOut}</span> : null}
        {r.chatOnly && d === 2 ? <span className="s-desc">{T.bgNote}</span> : null}
      </div>
      <div className="s-val">
        {r.how === 'signin' ? <StatusMark kind="success" tone="success" label={T.signedIn} /> : null}
        <Button size="row" variant="secondary" onPress={() => toastSink(T.notInRound)}>{r.how === 'signin' ? T.signInAgain : T.change}</Button>
        <Button size="row" variant="quiet" data-testid={`vk-remove-${r.id}`} onPress={onRemove}>{T.remove}</Button>
      </div>
      <div className="s-key-models"><span className="s-desc">{T.opens}</span>
        <ul className="s-model-chips">{r.models.map((m) => <li key={m}>{m}</li>)}</ul></div>
      {r.chatOnly && d === 1 ? (
        <details className="vk-fold"><summary>{T.canFold}</summary><CanList compact /></details>
      ) : null}
    </div>
  );
}

function GroupCard({d, group, conns, open, remove}: {d: number; group: Group; conns: Conn[]; open: (r: Route) => void; remove: (id: RouteId) => void}) {
  const mine = sorted(conns).filter((c) => groupOf(route(c.route)) === group);
  const rest = ROUTES.filter((r) => groupOf(r) === group && !conns.some((c) => c.route === r.id));
  return (
    <>
      <h3 className="s-h3">{group === 'sub' ? T.subscriptions : T.apiKeys}{mine.length ? <span className="s-count">{mine.length}</span> : null}</h3>
      <div className="s-card" data-testid={`vk-group-${group}`}>
        {mine.map((c) => <ConnRow key={c.route} d={d} c={c} onRemove={() => remove(c.route)} />)}
        {rest.length ? (
          <div className="s-row vk-quick-row">
            <p className="s-desc">{group === 'sub' ? T.quickSubs : T.quickKeys}</p>
            <div className="vk-quicks" data-testid={`vk-quicks-${group}`}>
              {rest.map((r) => (
                <button key={r.id} type="button" className="vk-quick" data-testid={`vk-quick-${r.id}`} data-chat-only={r.chatOnly || undefined}
                  onClick={() => (r.how === 'signin' ? toastSink(T.notInRound) : open(r))}>
                  <LetterMark mark={r.mark} tone={r.tone} small />{r.name}
                  {r.chatOnly ? <span className="vk-tag">{T.chatOnlyLower}</span> : null}
                </button>
              ))}
            </div>
            {group === 'sub' ? <p className="s-desc">{T.notSubscriptions}</p> : null}
          </div>
        ) : null}
      </div>
    </>
  );
}

function SettingsView({s}: {s: St}) {
  const [adding, setAdding] = useState<Route>();
  const remove = (id: RouteId) => { s.setConns((cs) => cs.filter((c) => c.route !== id)); toastSink(T.removed(route(id).name)); };
  const add = (c: Conn) => { s.setConns((cs) => [...cs.filter((x) => x.route !== c.route), c]); setAdding(undefined); toastSink(T.connected(routeName(route(c.route)))); };
  return (
    <SettingsShell>
      <h2>{T.ai}</h2>
      <div className="s-stack">
        <p className="s-intro">{T.aiIntro}</p>
        <DefaultCard key={`${s.d}-${JSON.stringify([s.def, s.bg])}`} s={s} />
        <GroupCard d={s.d} group="sub" conns={s.conns} open={setAdding} remove={remove} />
        <GroupCard d={s.d} group="key" conns={s.conns} open={setAdding} remove={remove} />
      </div>
      {adding ? <AddDialog d={s.d} r={adding} onAdd={add} onClose={() => setAdding(undefined)} /> : null}
    </SettingsShell>
  );
}

// ---------- Model picker (Yksi lista) in a conversation ----------
function PickerView({s}: {s: St}) {
  const [draft, setDraft] = useState<Pick>(s.chat);
  const [scope, setScope] = useState<'chat' | 'default'>('chat');
  const changed = !same(draft, s.chat);
  const toDefault = s.d === 1 && scope === 'default';
  const choose = () => {
    s.setChat(draft);
    if (toDefault) { s.setDef(draft); toastSink(T.chosenAndDefault(modelName(draft))); } else toastSink(T.chosen(modelName(draft)));
  };
  const defMark = (p: Pick) => (same(p, s.def) ? <span className="md-note"> · {T.defaultMark}</span> : null);
  const bg = bgModel(s);
  return (
    <div className="vk-convo" data-testid="vk-picker-view">
      <header className="vk-convo-h"><strong>{T.conversation}</strong><span className="s-desc"><code>{T.workspace}</code></span></header>
      <div className="vk-convo-body">
        <section className="vk-pop" aria-label={T.pickerTitle} data-testid="vk-picker">
          <h1 className="vk-pop-h">{T.pickerTitle}</h1>
          <div className="md-pick ml-pick">
            <ModelList conns={s.conns} value={draft} onDraft={(p) => p !== 'same' && setDraft(p)} name="vk-model" extra={defMark} />
            {s.d === 1 ? (
              <div className="vk-scope-row">
                <span className="vk-field-l">{T.scope}</span>
                <Segmented data-testid="vk-scope" label={T.scope} size="row" value={scope} onChange={setScope}
                  options={[{id: 'chat', label: T.scopeChat}, {id: 'default', label: T.scopeDefault}]} />
              </div>
            ) : null}
            {toDefault && chatOnly(draft) && !same(draft, s.def) ? <Impact model={draft} schedules={s.schedules} testId="vk-picker-impact" /> : null}
            {changed ? (
              <p className="md-note vk-note" data-testid="vk-pick-note">
                {T.nextTurn(modelName(draft))} {chatOnly(draft) && s.d === 0 ? `${T.chatOnly}: ${T.rulesOut.charAt(0).toLowerCase()}${T.rulesOut.slice(1)} ` : ''}{T.stillRuns}
              </p>
            ) : null}
            {s.d === 2 ? (
              <dl className="vk-defaults-mini" data-testid="vk-picker-defaults">
                <div><dt>{T.defaultIs}</dt><dd>{modelName(s.def)}</dd></div>
                <div><dt>{T.bgIs}</dt><dd>{chatOnly(bg) ? <StatusMark tone="warning" label={T.bgMissing(modelName(bg))} /> : <>{modelName(bg)} <span className="md-note">· {T.bgLine}</span></>}</dd></div>
              </dl>
            ) : null}
            <div className="md-picker-actions ml-actions">
              <span className="ml-links">
                <button type="button" className="vk-linkish md-note" data-testid="vk-change-default" onClick={() => s.go('tekoaly')}>{T.changeDefault}</button>
                <button type="button" className="vk-linkish md-note" onClick={() => s.go('tekoaly')}>{T.addMore}</button>
              </span>
              <Button variant="primary" size="page" data-testid="vk-pick-choose" isDisabled={!changed && !toDefault} onPress={choose}>
                {toDefault ? T.chooseAndDefault : s.d === 1 ? T.choose : T.chooseHere}
              </Button>
            </div>
          </div>
        </section>
        <button type="button" className="vk-worker" data-testid="vk-worker" title={T.workerOn('GPT-6.1 Sol')} onClick={() => toastSink(T.workerRound)}>
          <StatusMark tone="info" label={T.workerChip} /><span className="md-note">{T.workerOn('GPT-6.1 Sol')}</span>
        </button>
        <div className="vk-composer">
          <span className="vk-composer-in">{T.composerPlaceholder}</span>
          <span className="vk-chip" data-testid="vk-chip">{modelName(s.chat)}{chatOnly(s.chat) ? <span className="vk-chip-tag"> · {T.chatOnlyLower}</span> : null}</span>
        </div>
      </div>
    </div>
  );
}

// ---------- Review chrome ----------
const current = {
  s: (SCENARIOS as readonly string[]).includes(params.get('s') ?? '') ? (params.get('s') as Scenario) : 'ei',
  w: (VIEWS as readonly string[]).includes(params.get('w') ?? '') ? (params.get('w') as View) : 'tekoaly',
};

function App({direction}: {direction: number}) {
  const [sc, setSc] = useState<Scenario>(current.s);
  const [w, setW] = useState<View>(current.w);
  const [conns, setConns] = useState<Conn[]>(START[current.s].conns);
  const [def, setDef] = useState<Pick>(START[current.s].def);
  const [bg, setBg] = useState<Bg>('same');
  const [chat, setChat] = useState<Pick>(START[current.s].chat);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState('');
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  useEffect(() => { current.s = sc; current.w = w; }, [sc, w]);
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
    const st = START[next];
    setSc(next); setConns(st.conns); setDef(st.def); setBg('same'); setChat(st.chat); setGeneration((g) => g + 1);
  };
  const relaunchTheme = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set('theme', value); p.set('v', String(direction + 1)); p.set('s', sc); p.set('w', w);
    location.search = p.toString();
  };
  const s: St = {d: direction, conns, def, bg, schedules: START[sc].schedules, chat, setConns, setDef, setBg, setChat, go: setW};
  return (
    <div className={`vk-review variant-${direction}`} data-direction={direction} data-scenario={sc} data-view={w} data-ready="">
      <header className="vk-bar" ref={bar}>
        <strong className="vk-title">{T.title}</strong>
        <div className="vk-switch" role="group" aria-label={T.show}>
          <span>{T.show}</span>
          {SCENARIOS.map((id) => <button key={id} type="button" data-testid={`vk-s-${id}`} aria-pressed={sc === id} onClick={() => scenario(id)}>{T.scenarios[id]}</button>)}
        </div>
        <div className="vk-switch" role="group" aria-label={T.who}>
          <span>{T.who}</span>
          {VIEWS.map((id) => <button key={id} type="button" data-testid={`vk-w-${id}`} aria-pressed={w === id} onClick={() => setW(id)}>{T.views[id]}</button>)}
        </div>
        <label>{T.theme} <select data-testid="vk-theme" defaultValue={theme} onChange={(e) => relaunchTheme(e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" className="vk-reset" data-testid="vk-reset" onClick={() => scenario(sc)}>{T.reset}</button>
        <ul className="vk-lines" data-testid="direction-lines">
          {LINES.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}:</strong> {l}</li>)}
        </ul>
      </header>
      <div className="vk-stage" key={generation}>
        {w === 'tekoaly' ? <SettingsView s={s} /> : <PickerView key={JSON.stringify([conns, chat, def, bg])} s={s} />}
      </div>
      {message ? <p className="vk-toast" role="status" data-testid="vk-toast">{message}</p> : null}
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
