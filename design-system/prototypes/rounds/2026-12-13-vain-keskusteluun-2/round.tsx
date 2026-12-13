import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {Dialog as AriaDialog, Heading, Modal, ModalOverlay} from 'react-aria-components';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton as Button, Segmented} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Badge} from '../../../../web/src/components/Status';
import {Callout} from '../../../../web/src/components/Callout';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {AssistantMessage, UserMessage} from '../../../../web/src/components/Conversation';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Schedules.css';
import '../../../../web/src/components/ScheduledWake.css';
import '../../../../web/src/components/ModelPicker.css';
import '../../../../web/src/components/ModelListPicker.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {LINES, NAMES, SCENARIOS, type Scenario, T} from './text';
import './round.css';

export const title = 'Vain keskusteluihin · kierros 2';
export const check = {
  ready: '.kk-review[data-ready]',
  clicks: [
    ['[data-testid="kk-new"]', '[data-testid="kk-use-deepseek-0"]', '[data-testid="kk-dialog-save"]', '[data-testid="kk-s-ei-sopivaa"]', '[data-testid="kk-new"]', '[data-testid="kk-connect"]', '[data-testid="kk-dialog-cancel"]', '[data-testid="kk-s-keskeytynyt"]', '[data-testid="kk-row-paiva"]', '[data-testid="kk-run-now"]', '[data-testid="kk-resume"]', '[data-testid="kk-m-chatgpt-0"]', '[data-testid="kk-dialog-save"]', '[data-testid="kk-run-now"]', '[data-testid="kk-resume"]'],
    ['[data-testid="kk-use-deepseek-0"]', '[data-testid="kk-open-created"]', '[data-testid="kk-s-ei-sopivaa"]', '[data-testid="kk-connect"]', '[data-testid="kk-s-keskeytynyt"]', '[data-testid="kk-row-paiva"]', '[data-testid="kk-run-now"]', '[data-testid="kk-resume"]', '[data-testid="kk-m-chatgpt-0"]', '[data-testid="kk-model-choose"]', '[data-testid="kk-run-now"]', '[data-testid="kk-resume"]'],
  ],
};

// interactive-only-model-routes, part 3, round 2. ADR 0046's third question:
// can someone spot that a schedule inherits a chat-only default, repair a
// paused schedule by giving it its own model and resume it without changing
// the chat's model? Round 1 chose Seuraukset (Settings tells beforehand which
// schedules pause); this round draws where the repair happens.
//
// Production has no schedule form: agents create and change schedules in a
// conversation, and the Ajastukset place only runs, pauses, resumes and
// deletes. Axis: how much of the schedule the person edits directly.
//   0 Ikkuna         a schedule dialog on the Ajastukset place (Uusi
//                    ajastus, Muokkaa) with every field, the model among them.
//   1 Keskustelussa  creation stays with the agent; Habitat's line under the
//                    refused create offers eligible models as replies. On the
//                    place only the model changes directly.
// Same states in both. Production classes and pieces where they exist
// (Ajastukset rows and detail, Callout, Badge, Segmented, messages, Habitat's
// line). Everything shown is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']);

// ---------- Routes ----------
type RouteId = 'chatgpt' | 'kimi-code' | 'deepseek';
type Route = {id: RouteId; name: string; mark: string; tone: 0 | 1 | 2 | 3; chatOnly?: boolean; key?: boolean; models: string[]};
const ROUTES: Route[] = [
  {id: 'chatgpt', name: T.subName('ChatGPT'), mark: 'Ch', tone: 1, models: ['GPT-6.1 Sol', 'GPT-6 Luna']},
  {id: 'kimi-code', name: 'Kimi Code', mark: 'Ki', tone: 0, chatOnly: true, models: ['Kimi K3.1 Code', 'Kimi K3 Code Lite']},
  {id: 'deepseek', name: 'DeepSeek', mark: 'DS', tone: 3, key: true, models: ['DeepSeek V4 Pro', 'DeepSeek Flash']},
];
const route = (id: RouteId) => ROUTES.find((r) => r.id === id)!;
type Pick = {route: RouteId; model: number};
type Choice = Pick | 'default';
const DEF: Pick = {route: 'kimi-code', model: 0};
const modelName = (p: Pick) => route(p.route).models[p.model];
const resolve = (c: Choice) => (c === 'default' ? DEF : c);
const chatOnly = (c: Choice) => !!route(resolve(c).route).chatOnly;
const same = (a: Choice, b: Choice) => (a === 'default' || b === 'default' ? a === b : a.route === b.route && a.model === b.model);

// ---------- Schedules ----------
type Every = 'daily' | 'weekdays' | 'weekly';
type Run = {when: string; state: 'done' | 'refused' | 'running'; what: string; model?: string};
type Sched = {
  id: string; name: string; every: Every; time: string; workspace: string; prompt: string; model: Choice;
  notify: 'attention' | 'always'; state: 'active' | 'paused'; pausedBy?: 'model' | 'person'; next: string; runs: Run[];
};
const NOW = 'su 13.12. 14.05';
const PAIVA_PROMPT = 'Kirjoita päiväraportti työtilasta kotisivu: mitä muuttui tänään, mitkä testit kaatuivat ja mikä jäi kesken. Lyhyesti, enintään kymmenen riviä.';
const AAMU: Sched = {
  id: 'aamu', name: 'Aamukatsaus', every: 'daily', time: '7.30', workspace: 'kotisivu', model: {route: 'deepseek', model: 0},
  prompt: 'Käy läpi yön aikana tulleet issuet ja kerro kolmella rivillä, mihin kannattaa tarttua ensin.', notify: 'attention',
  state: 'active', next: 'ma 14.12. klo 7.30',
  runs: [{when: 'su 13.12. 7.30', state: 'done', what: '3 min'}, {when: 'la 12.12. 7.30', state: 'done', what: '2 min'}],
};
const PAIVA: Sched = {
  id: 'paiva', name: 'Päiväraportti', every: 'weekdays', time: '16.00', workspace: 'kotisivu', model: 'default', prompt: PAIVA_PROMPT,
  notify: 'attention', state: 'paused', pausedBy: 'model', next: 'ma 14.12. klo 16.00',
  runs: [
    {when: 'ke 9.12. 16.00', state: 'refused', what: T.refusedWhat('Kimi K3.1 Code'), model: 'Kimi K3.1 Code'},
    {when: 'ti 8.12. 16.00', state: 'done', what: '4 min', model: 'GPT-6.1 Sol'},
    {when: 'ma 7.12. 16.00', state: 'done', what: '5 min', model: 'GPT-6.1 Sol'},
  ],
};
const DRAFT: Sched = {...PAIVA, id: 'uusi', state: 'active', pausedBy: undefined, runs: []};
type Start = {conns: RouteId[]; schedules: Sched[]};
const START: Record<Scenario, Start> = {
  'uusi': {conns: ['chatgpt', 'kimi-code', 'deepseek'], schedules: [AAMU]},
  'ei-sopivaa': {conns: ['kimi-code'], schedules: []},
  'keskeytynyt': {conns: ['chatgpt', 'kimi-code', 'deepseek'], schedules: [PAIVA, AAMU]},
};
const cadence = (s: Pick2) => `${T.every[s.every]} klo ${s.time}`;
type Pick2 = {every: Every; time: string};
const blocked = (s: Sched) => chatOnly(s.model);
const health = (s: Sched): 'ok' | 'paused' | 'model' => (s.state === 'active' ? 'ok' : s.pausedBy === 'model' && blocked(s) ? 'model' : 'paused');
const eligible = (conns: RouteId[]) => conns.filter((id) => !route(id).chatOnly).map((id) => ({route: id, model: 0}) as Pick);

let say: (m: string) => void = () => {};
let toast: (m: string) => void = () => {};

// ---------- Shared pieces ----------
function ChatOnlyBadge() {
  return <span className="kk-badge"><Badge label={T.chatOnly} tone="info" /></span>;
}

function ModelLabel({c}: {c: Choice}) {
  const p = resolve(c);
  return c === 'default'
    ? <span className="kk-model-label">{T.modelDefault(modelName(p))}{chatOnly(c) ? <> <ChatOnlyBadge /></> : null}</span>
    : <span className="kk-model-label">{T.modelOwn(modelName(p))}</span>;
}

/** Eligible models as one-tap answers, or the way to connect one. */
function Offer({conns, onUse, label = T.use}: {conns: RouteId[]; onUse: (p: Pick) => void; label?: (m: string) => string}) {
  const list = eligible(conns);
  if (!list.length) {
    return <button type="button" className="kk-linkish" data-testid="kk-connect" onClick={() => toast(T.settingsLink)}>{T.connectOther}</button>;
  }
  return (
    <span className="kk-offer">
      {list.map((p) => {
        const r = route(p.route);
        return (
          <button key={p.route} type="button" className="kk-quick" data-testid={`kk-use-${p.route}-${p.model}`} onClick={() => onUse(p)}>
            <LetterMark mark={r.mark} tone={r.tone} small />{label(modelName(p))}
          </button>
        );
      })}
    </span>
  );
}

/** The model list for one schedule: Default with what it resolves to and
 * where it comes from, then every connected model; chat-only ones disabled
 * with the reason. */
function ModelChoice({conns, value, onChange}: {conns: RouteId[]; value: Choice; onChange: (c: Choice) => void}) {
  const d = resolve('default');
  const groups: [string, RouteId[]][] = [[T.subscriptions, conns.filter((id) => !route(id).key)], [T.apiKeys, conns.filter((id) => route(id).key)]];
  return (
    <div className="ml-list kk-choice" role="radiogroup" aria-label={T.fModel} data-testid="kk-model-list">
      <div className="md-rows">
        <label className="md-row kk-def-row" data-testid="kk-m-default" data-off={chatOnly('default') || undefined}>
          <input type="radio" name="kk-model" checked={value === 'default'} onChange={() => onChange('default')} />
          <span className="md-t">
            <strong>{T.def}</strong> <span className="md-note">{T.defNow(modelName(d), route(d.route).name)}</span>
            <span className="md-note kk-from">{T.defFrom}</span>
            {chatOnly('default') ? <span className="kk-off"><Icon name="warning" />{T.defOff(modelName(d))}</span> : null}
          </span>
        </label>
      </div>
      {groups.map(([h, ids]) => ids.length ? (
        <div key={h} className="ml-group">
          <h3 className="ml-gh">{h}</h3>
          {ids.map((id) => {
            const r = route(id);
            return (
              <section key={id} className="ml-sec" data-off={r.chatOnly || undefined}>
                <h4 className="ml-route kk-route"><LetterMark mark={r.mark} tone={r.tone} small /><span>{r.name}</span>{r.chatOnly ? <ChatOnlyBadge /> : null}</h4>
                {r.chatOnly ? <p className="md-note kk-off-note">{T.notForSchedules}</p> : null}
                <div className="md-rows">
                  {r.models.map((m, i) => {
                    const p = {route: id, model: i};
                    return (
                      <label key={m} className="md-row" data-testid={`kk-m-${id}-${i}`}>
                        <input type="radio" name="kk-model" disabled={r.chatOnly}
                          checked={value !== 'default' && same(value, p)} onChange={() => onChange(p)} />
                        <span className="md-t">{m}</span>
                      </label>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : null)}
      <p className="md-note kk-own-note">{T.ownNote}</p>
    </div>
  );
}

// ---------- Direction 0: the schedule dialog ----------
type DialogMode = {mode: 'new'} | {mode: 'edit'; id: string; focusModel?: boolean};

function ScheduleDialog({conns, base, mode, onClose, onSave}: {
  conns: RouteId[]; base: Sched; mode: DialogMode; onClose: () => void; onSave: (s: Sched, resume: boolean) => void;
}) {
  const [s, set] = useState<Sched>(base);
  const modelRef = useRef<HTMLFieldSetElement>(null);
  const patch = (p: Partial<Sched>) => set((x) => ({...x, ...p}));
  const isNew = mode.mode === 'new';
  const paused = !isNew && base.state === 'paused';
  const bad = blocked(s);
  useEffect(() => {
    if (mode.mode === 'edit' && mode.focusModel) modelRef.current?.scrollIntoView({block: 'start'});
  }, [mode]);
  return (
    <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) onClose(); }}>
      <Modal className="ah-modal kk-dialog">
        <AriaDialog className="ah-dialog" data-testid="kk-dialog" aria-label={isNew ? T.newTitle : T.editTitle(base.name)}>
          <form className="kk-form" onSubmit={(e) => { e.preventDefault(); if (!bad) onSave(s, false); }}>
            <Heading slot="title" className="kk-dialog-h">{isNew ? T.newTitle : T.editTitle(base.name)}</Heading>
            <label className="kk-field">{T.fName}<input value={s.name} onChange={(e) => patch({name: e.target.value})} /></label>
            <label className="kk-field">{T.fPrompt}
              <textarea rows={3} value={s.prompt} onChange={(e) => patch({prompt: e.target.value})} />
              <span className="md-note">{T.fPromptHint}</span>
            </label>
            <div className="kk-row2">
              <div className="kk-field"><span>{T.fWhen}</span>
                <Segmented label={T.fWhen} size="row" value={s.every} onChange={(v) => patch({every: v})}
                  options={(['daily', 'weekdays', 'weekly'] as Every[]).map((id) => ({id, label: T.every[id]}))} /></div>
              <label className="kk-field kk-time">{T.fTime}<input value={s.time} inputMode="decimal" onChange={(e) => patch({time: e.target.value})} /></label>
            </div>
            <label className="kk-field">{T.fWorkspace}
              <select value={s.workspace} onChange={(e) => patch({workspace: e.target.value})}><option>kotisivu</option><option>raportit</option></select></label>
            <fieldset className="kk-field kk-model-field" ref={modelRef}>
              <legend>{T.fModel}</legend>
              {bad ? (
                <Callout tone="warning" data-testid="kk-blocked" role="status"
                  title={eligible(conns).length ? T.blocked(modelName(DEF)) : T.blockedNone(modelName(DEF))}>
                  <Offer conns={conns} onUse={(p) => patch({model: p})} />
                </Callout>
              ) : null}
              <ModelChoice conns={conns} value={s.model} onChange={(m) => patch({model: m})} />
            </fieldset>
            <div className="kk-field"><span>{T.fNotify}</span>
              <Segmented label={T.fNotify} size="row" value={s.notify} onChange={(v) => patch({notify: v})}
                options={[{id: 'attention', label: T.notify.attention}, {id: 'always', label: T.notify.always}]} /></div>
            {!bad && paused ? <p className="md-note" data-testid="kk-still-paused">{T.stillPaused(base.next)}</p> : null}
            <div className="ah-dialog-actions">
              <Button size="row" data-testid="kk-dialog-cancel" onPress={onClose}>{T.cancel}</Button>
              <Button size="row" variant={paused ? 'secondary' : 'primary'} type="submit" data-testid="kk-dialog-save" isDisabled={bad}>{isNew ? T.create : T.save}</Button>
              {paused ? <Button size="row" variant="primary" data-testid="kk-dialog-save-resume" isDisabled={bad} onPress={() => onSave(s, true)}>{T.saveResume}</Button> : null}
            </div>
          </form>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

// ---------- The Ajastukset place (both directions) ----------
type Place = {
  d: number; conns: RouteId[]; schedules: Sched[]; chosen?: string; narrow: boolean; said: string;
  choose: (id?: string) => void; update: (id: string, f: (s: Sched) => Sched) => void;
  openDialog: (m: DialogMode) => void;
};

function Row({s, current, onOpen}: {s: Sched; current: boolean; onOpen: () => void}) {
  const h = health(s);
  return (
    <li>
      <button type="button" className="sc-row" data-testid={`kk-row-${s.id}`} data-state={h === 'ok' ? 'ok' : 'paused'} aria-current={current || undefined} onClick={onOpen}>
        <span className="sc-row-name">{s.name}</span>
        <span className="sc-row-state"><Badge label={T.health[h]} tone={h === 'ok' ? 'success' : h === 'model' ? 'warning' : 'neutral'} /></span>
        <span className="sc-row-meta"><Icon name="clock" /><span>{cadence(s)}</span><span aria-hidden="true">·</span><code>{s.workspace}</code></span>
        <span className="sc-row-meta"><ModelLabel c={s.model} /></span>
        <span className="sc-row-meta" data-testid={`kk-row-why-${s.id}`}>
          {s.state === 'active' ? `${T.nextRun} ${s.next}` : h === 'model' ? T.noRunsModel(modelName(DEF)) : s.pausedBy === 'person' ? T.noRunsPerson : T.fixedTitle(modelName(resolve(s.model)))}
        </span>
      </button>
    </li>
  );
}

function ModelPanel({p, s, onClose}: {p: Place; s: Sched; onClose: () => void}) {
  const [draft, setDraft] = useState<Choice>(s.model);
  return (
    <div className="kk-model-panel" data-testid="kk-model-panel">
      <ModelChoice conns={p.conns} value={draft} onChange={setDraft} />
      {chatOnly(draft) ? <p className="kk-off"><Icon name="warning" />{T.resumeBlocked(modelName(resolve(draft)))}</p> : null}
      <div className="md-picker-actions kk-actions-end">
        <Button size="row" onPress={onClose}>{T.cancel}</Button>
        <Button size="row" variant="primary" data-testid="kk-model-choose" isDisabled={chatOnly(draft) || same(draft, s.model)}
          onPress={() => { p.update(s.id, (x) => ({...x, model: draft})); say(T.modelSaved(s.name, modelName(resolve(draft)))); onClose(); }}>{T.choose}</Button>
      </div>
    </div>
  );
}

function Detail({p, s}: {p: Place; s: Sched}) {
  const [panel, setPanel] = useState(false);
  const h = health(s);
  const fix = () => (p.d === 0 ? p.openDialog({mode: 'edit', id: s.id, focusModel: true}) : setPanel(true));
  const runNow = () => {
    if (blocked(s)) {
      p.update(s.id, (x) => ({...x, runs: [{when: NOW, state: 'refused', what: `${T.refusedWhat(modelName(DEF))} · ${T.runNowWhat}`, model: modelName(DEF)}, ...x.runs]}));
      say(T.runRefused(modelName(DEF)));
      return;
    }
    const m = modelName(resolve(s.model));
    p.update(s.id, (x) => ({...x, runs: [{when: NOW, state: 'running', what: T.runNowWhat, model: m}, ...x.runs.map((r) => (r.state === 'running' ? {...r, state: 'done' as const, what: '1 min'} : r))]}));
    say(T.runStarted(m, s.state === 'paused'));
  };
  const resume = () => {
    if (blocked(s)) { say(T.resumeBlocked(modelName(DEF))); fix(); return; }
    p.update(s.id, (x) => ({...x, state: 'active', pausedBy: undefined}));
    say(T.resumed(s.name, s.next));
  };
  const fixed = s.state === 'paused' && s.pausedBy === 'model' && !blocked(s);
  return (
    <article className="sc-detail" data-testid="kk-detail" data-schedule={s.id}>
      {p.narrow ? <Button className="sc-back" variant="quiet" size="row" presentation="back" data-testid="kk-back" onPress={() => p.choose(undefined)}>{T.back}</Button> : null}
      <header className="sc-detail-head">
        <div className="sc-detail-title"><h2>{s.name}</h2><Badge label={T.health[h]} tone={h === 'ok' ? 'success' : h === 'model' ? 'warning' : 'neutral'} /></div>
        <div className="sc-actions">
          <Button size="row" variant="secondary" data-testid="kk-run-now" onPress={runNow}><Icon name="run" />{T.runNow}</Button>
          {s.state === 'active'
            ? <Button size="row" variant="secondary" data-testid="kk-pause" onPress={() => { p.update(s.id, (x) => ({...x, state: 'paused', pausedBy: 'person'})); say(T.paused(s.name)); }}><Icon name="stop" />{T.pause}</Button>
            : <Button size="row" variant={fixed ? 'primary' : 'secondary'} data-testid="kk-resume" onPress={resume}><Icon name="restore" />{T.resume}</Button>}
          {p.d === 0 ? <Button size="row" variant="secondary" data-testid="kk-edit" onPress={() => p.openDialog({mode: 'edit', id: s.id})}><Icon name="pencil" />{T.edit}</Button> : null}
        </div>
      </header>
      {h === 'model' ? (
        <Callout tone="warning" data-testid="kk-paused-notice" title={T.pausedTitle}
          action={p.d === 0 ? <Button size="row" variant="secondary" data-testid="kk-fix" onPress={fix}>{T.chooseModel}</Button> : undefined}>
          <p>{T.pausedBody(modelName(DEF), 'ke 9.12.')}</p>
          <p>{T.pausedHow}</p>
          {p.d === 1 ? (
            <p className="kk-offer-line">
              <Offer conns={p.conns} onUse={(m) => { p.update(s.id, (x) => ({...x, model: m})); say(T.modelSaved(s.name, modelName(m))); }} />
              <button type="button" className="kk-linkish" data-testid="kk-fix" onClick={fix}>{T.chooseModel}…</button>
            </p>
          ) : null}
        </Callout>
      ) : fixed ? (
        <Callout tone="ok" data-testid="kk-fixed-notice" title={T.fixedTitle(modelName(resolve(s.model)))}
          action={<Button size="row" variant="secondary" data-testid="kk-resume-notice" onPress={resume}>{T.resumeAt(s.next)}</Button>}>
          <p>{T.fixedBody(s.next)}</p>
        </Callout>
      ) : null}
      <section className="sc-hero">
        <div className="sc-when" data-paused={s.state !== 'active' || undefined}>
          <Icon name="clock" className="sc-when-icon" aria-hidden="true" />
          <div>
            <p className="sc-when-main">{cadence(s)}</p>
            <p className="sc-when-sub">
              {s.state === 'active' ? <>{T.nextRun} <strong>{s.next}</strong></> : h === 'model' ? T.noRunsModel(modelName(DEF)) : T.fixedTitle(modelName(resolve(s.model)))}
              <span aria-hidden="true"> · </span>{T.inWorkspace} <code>{s.workspace}</code><span aria-hidden="true"> · </span><code>Europe/Helsinki</code>
            </p>
          </div>
        </div>
        <div className="kk-model-line" data-testid="kk-model-line">
          <span className="sc-label">{T.modelLabel}</span>
          <ModelLabel c={s.model} />
          {p.d === 1 && !panel ? <Button size="inline" variant="quiet" data-testid="kk-model-change" onPress={() => setPanel(true)}>{T.chooseModel}</Button> : null}
        </div>
        {panel ? <ModelPanel p={p} s={s} onClose={() => setPanel(false)} /> : null}
        <section className="sc-prompt">
          <h3 className="sc-label">{T.promptLabel}</h3>
          <ol className="ah-feed sc-feed">
            <li data-kind="user">
              <UserMessage speaker={T.scheduler} sourceText={s.prompt} onCopy={() => {}}><p>{s.prompt}</p></UserMessage>
            </li>
          </ol>
          {p.d === 1 ? <Button size="inline" variant="quiet" className="sc-change" data-testid="kk-change-chat" onPress={() => toast(T.notInRound)}><Icon name="message" />{T.changeInChat}</Button> : null}
        </section>
      </section>
      <div className="sc-stack">
        <details className="sc-item" open data-testid="kk-runs">
          <summary>{T.panes.runs}<small>{s.runs.length ? T.runsSummary(s.runs.length, s.runs[0].when) : ''}</small></summary>
          <div className="sc-panel">
            <div className="sc-pane">
              <ol className="sc-runs">
                {s.runs.map((r, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the list is this round's own order.
                  <li key={i} data-state={r.state === 'refused' ? 'failed' : r.state}>
                    <div className="sc-run">
                      <span className="sc-run-icon" aria-hidden="true">{r.state === 'running' ? <span className="sc-pulse" /> : <Icon name={r.state === 'refused' ? 'slash' : 'check'} />}</span>
                      <span className="sc-run-when">{r.when}</span>
                      <span className="sc-run-state">{T.runStates[r.state]}</span>
                      <span className="sc-run-what">{r.what}{r.model ? <code className="sc-run-model">{r.model}</code> : null}</span>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="sc-note">{T.runsNote}</p>
            </div>
          </div>
        </details>
        <details className="sc-item">
          <summary>{T.panes.settings}<small>{modelName(resolve(s.model))}</small></summary>
          <div className="sc-panel">
            <dl className="sc-pane sc-facts">
              <div><dt>{T.facts.model}</dt><dd><ModelLabel c={s.model} /></dd></div>
              <div><dt>{T.facts.notify}</dt><dd>{T.notifyAttention}</dd></div>
              <div><dt>{T.facts.workspace}</dt><dd><code>{s.workspace}</code></dd></div>
              <div><dt>{T.facts.zone}</dt><dd><code>Europe/Helsinki</code></dd></div>
            </dl>
          </div>
        </details>
      </div>
    </article>
  );
}

function PlaceView({p}: {p: Place}) {
  const active = p.schedules.filter((s) => s.state === 'active').length;
  const attention = p.schedules.filter((s) => health(s) === 'model').length;
  const chosen = p.schedules.find((s) => s.id === p.chosen) ?? (p.narrow ? undefined : p.schedules[0]);
  return (
    <section className="sc-page kk-page" data-testid="kk-place">
      <header className="kk-place-h">
        <div>
          <h1>{T.place}</h1>
          <p className="sc-note">{T.lead(active, attention)}{p.d === 1 ? ` ${T.leadAsk}` : ''}</p>
        </div>
        {p.d === 0 ? <Button size="row" variant="primary" data-testid="kk-new" onPress={() => p.openDialog({mode: 'new'})}><Icon name="plus" />{T.newSchedule}</Button> : null}
      </header>
      {p.said ? <p className="sc-said" role="status" data-testid="kk-said">{p.said}</p> : null}
      {!p.schedules.length ? <p className="sc-empty">{p.d === 0 ? 'Ei vielä ajastuksia.' : 'Ei vielä ajastuksia. Pyydä agenttia missä tahansa keskustelussa tekemään jotain toistuvasti.'}</p> : (
        <div className="sc-layout">
          {!p.narrow || !p.chosen ? (
            <ul className="sc-list" aria-label={T.place}>
              {p.schedules.map((s) => <Row key={s.id} s={s} current={chosen?.id === s.id} onOpen={() => p.choose(s.id)} />)}
            </ul>
          ) : null}
          {chosen && (!p.narrow || p.chosen) ? <div className="sc-detail-pane"><Detail key={chosen.id} p={p} s={chosen} /></div> : null}
        </div>
      )}
    </section>
  );
}

// ---------- Direction 1: creating in the conversation ----------
function ConversationView({conns, onCreated}: {conns: RouteId[]; onCreated: (s: Sched) => void}) {
  const [picked, setPicked] = useState<Pick>();
  const none = !eligible(conns).length;
  return (
    <div className="kk-convo" data-testid="kk-convo">
      <header className="kk-convo-h"><strong>{T.convoTitle}</strong><code>kotisivu</code></header>
      <ol className="ah-feed kk-feed">
        <li data-kind="user"><UserMessage sourceText={T.personAsk} onCopy={() => {}}><p>{T.personAsk}</p></UserMessage></li>
        <li data-kind="assistant">
          <AssistantMessage streamState="complete" onCopy={() => {}}>
            <p>{none ? T.agentNone : T.agentTried}</p>
            <p className="md-note kk-placeholder">{T.agentPlaceholder}</p>
          </AssistantMessage>
        </li>
        <li>
          <aside className="ah-wake-line ah-schedule-line kk-line" role="note" data-testid="kk-line-refused">
            <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
            <span className="ah-wake-line-who">{T.habitat}</span>{' '}
            <span>
              {T.lineRefused(modelName(DEF))}{' '}
              {none ? <>{T.lineNone} </> : picked ? null : <>{T.lineOffer} </>}
              {picked ? null : <Offer conns={conns} onUse={setPicked} />}
            </span>
          </aside>
        </li>
        {picked ? (
          <>
            <li data-kind="user"><UserMessage sourceText={T.personPick(modelName(picked))} onCopy={() => {}}><p>{T.personPick(modelName(picked))}</p></UserMessage></li>
            <li data-kind="assistant"><AssistantMessage streamState="complete" onCopy={() => {}}><p>{T.agentDone(modelName(picked))}</p></AssistantMessage></li>
            <li>
              <aside className="ah-wake-line ah-schedule-line" role="note" data-testid="kk-line-created">
                <Icon name="clock" className="ah-wake-icon" aria-hidden="true" />
                <span className="ah-wake-line-who">{T.habitat}</span>{' '}
                <span>{T.lineCreated(modelName(picked))}
                  <span className="ah-schedule-line-actions">
                    <Button size="inline" variant="quiet" data-testid="kk-open-created" onPress={() => onCreated({...DRAFT, id: 'paiva', model: picked})}>{T.openSchedule}</Button>
                  </span>
                </span>
              </aside>
            </li>
          </>
        ) : null}
      </ol>
      <div className="kk-composer">
        <span className="kk-composer-in">{T.composer}</span>
        <span className="kk-chip" data-testid="kk-chip">{T.chip(modelName(DEF))}</span>
      </div>
    </div>
  );
}

// ---------- Review chrome ----------
const current = {s: (SCENARIOS as readonly string[]).includes(params.get('s') ?? '') ? (params.get('s') as Scenario) : 'uusi'};
const narrowQuery = window.matchMedia('(max-width: 800px)');

function App({direction}: {direction: number}) {
  const [sc, setSc] = useState<Scenario>(current.s);
  const [schedules, setSchedules] = useState<Sched[]>(START[current.s].schedules);
  const [chosen, setChosen] = useState<string>();
  const [dialog, setDialog] = useState<DialogMode | undefined>();
  const [convo, setConvo] = useState(direction === 1 && current.s !== 'keskeytynyt');
  const [said, setSaid] = useState('');
  const [message, setMessage] = useState('');
  const [narrow, setNarrow] = useState(narrowQuery.matches);
  const [generation, setGeneration] = useState(0);
  const bar = useRef<HTMLElement>(null);
  say = setSaid;
  toast = setMessage;
  const conns = START[sc].conns;
  useEffect(() => { current.s = sc; }, [sc]);
  useEffect(() => { const f = () => setNarrow(narrowQuery.matches); narrowQuery.addEventListener('change', f); return () => narrowQuery.removeEventListener('change', f); }, []);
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
  useEffect(() => { if (!message) return; const id = setTimeout(() => setMessage(''), 4000); return () => clearTimeout(id); }, [message]);
  const scenario = (next: Scenario) => {
    setSc(next); setSchedules(START[next].schedules); setChosen(undefined); setSaid('');
    setDialog(undefined);
    setConvo(direction === 1 && next !== 'keskeytynyt');
    setGeneration((g) => g + 1);
    window.scrollTo(0, 0);
  };
  const relaunchTheme = (value: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', value); q.set('v', String(direction + 1)); q.set('s', sc);
    location.search = q.toString();
  };
  const update = (id: string, f: (s: Sched) => Sched) => setSchedules((all) => all.map((s) => (s.id === id ? f(s) : s)));
  const p: Place = {d: direction, conns, schedules, chosen, narrow, said, choose: setChosen, update, openDialog: setDialog};
  const editing = dialog?.mode === 'edit' ? schedules.find((s) => s.id === dialog.id) : undefined;
  return (
    <div className={`kk-review variant-${direction}`} data-direction={direction} data-scenario={sc} data-ready="">
      <header className="kk-bar" ref={bar}>
        <strong className="kk-title">{T.title}</strong>
        <div className="kk-switch" role="group" aria-label={T.show}>
          <span>{T.show}</span>
          {SCENARIOS.map((id) => <button key={id} type="button" data-testid={`kk-s-${id}`} aria-pressed={sc === id} onClick={() => scenario(id)}>{T.scenarios[id]}</button>)}
        </div>
        <label>{T.theme} <select data-testid="kk-theme" defaultValue={theme} onChange={(e) => relaunchTheme(e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" className="kk-reset" data-testid="kk-reset" onClick={() => scenario(sc)}>{T.reset}</button>
        <ul className="kk-lines">
          {LINES.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}:</strong> {l}</li>)}
        </ul>
      </header>
      <div className="kk-stage" key={generation}>
        {convo
          ? <ConversationView conns={conns} onCreated={(s) => { setSchedules((all) => [s, ...all.filter((x) => x.id !== s.id)]); setChosen(s.id); setConvo(false); setSaid(T.created(s.name, s.next)); }} />
          : <PlaceView p={p} />}
      </div>
      {dialog && (dialog.mode === 'new' || editing) ? (
        <ScheduleDialog key={JSON.stringify(dialog)} conns={conns} mode={dialog} base={editing ?? DRAFT}
          onClose={() => setDialog(undefined)}
          onSave={(s, resume) => {
            setDialog(undefined);
            if (dialog.mode === 'new') {
              const made = {...s, id: 'paiva'};
              setSchedules((all) => [made, ...all]); setChosen(made.id); setSaid(T.created(made.name, made.next));
            } else {
              update(s.id, () => (resume ? {...s, state: 'active', pausedBy: undefined} : s));
              setSaid(resume ? T.resumed(s.name, s.next) : T.modelSaved(s.name, modelName(resolve(s.model))));
            }
          }} />
      ) : null}
      {message ? <p className="kk-toast" role="status" data-testid="kk-toast">{message}</p> : null}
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
