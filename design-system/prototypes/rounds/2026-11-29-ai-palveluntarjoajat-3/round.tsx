import React, {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton as Button, Segmented, controlClassName} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {type ModelChoice} from '../../../../web/src/components/ModelPicker';
import {ModelChip} from '../../../../web/src/components/ModelChip';
import {modelDescription, modelDisplayName} from '../../../../web/src/components/modelPresentation';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/ModelPicker.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {LINES, NAMES, SCENARIOS, type Scenario, T} from './text';
import './round.css';

// AI provider registry, round 3: the composer's model picker only. Jari chose
// Pikavalinnat for Settings › Tekoäly (round 2): two groups by how you pay,
// Tilaukset and API-avaimet, in a fixed order, and two regions. The picker
// shows the connected routes in the same groups and order. The open axis is
// how a route and its model are chosen once there are a dozen routes instead
// of today's five-button row: a route field above the models, one list of
// every connected route's models, or routes and models side by side. The
// empty state (nothing connected) is the same in all three: Pikavalinnat's
// quick buttons, each opening that connection in the settings. Production
// pieces (the composer's disclosure and popover classes, md-row radios,
// ModelChip, Segmented, LetterMark, modelDisplayName) are used unchanged.
// Everything shown is synthetic; Pi's provider ids are Pi 1.5.2's.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']);
const noop = () => {};

// ---------- Registry: Pi 1.5.2's providers, Settings › Tekoäly's order ----------
type Region = 'global' | 'cn';
type Way = 'signin' | 'plan' | 'key';
type Group = 'sub' | 'key';
type RouteId = 'chatgpt' | 'claude' | 'kimi-code' | 'supergrok' | 'glm-plan' | 'minimax-plan' | 'qwen-plan' | 'openai' | 'anthropic' | 'gemini' | 'xai' | 'deepseek' | 'moonshot';
type M = [id: string, name: string, levels?: string[]];
type Route = {
  id: RouteId; way: Way; label: string; short: string; mark: string; tone: 0 | 1 | 2 | 3;
  // US services do not serve mainland China, Hong Kong or Macao.
  us: boolean;
  pi: Partial<Record<Region, string>>;
  editions?: boolean; note?: string; models: M[];
};
const L4 = ['off', 'low', 'medium', 'high'];
const L2 = ['off', 'high'];
const ROUTES: Route[] = [
  {id: 'chatgpt', way: 'signin', label: 'ChatGPT-tilaus', short: 'ChatGPT', mark: 'Ch', tone: 1, us: true, pi: {global: 'openai-codex'}, models: [['gpt-6.1-sol', 'GPT-6.1 Sol', [...L4, 'xhigh']], ['gpt-6-astra', 'GPT-6 Astra', [...L4, 'xhigh']], ['gpt-6-luna', 'GPT-6 Luna', L4]]},
  {id: 'claude', way: 'signin', label: 'Claude-tilaus', short: 'Claude', mark: 'Cl', tone: 2, us: true, pi: {global: 'claude-bridge'}, models: [['claude-opus-5-5', 'Claude Opus 5.5', [...L4, 'max']], ['claude-sonnet-5-5', 'Claude Sonnet 5.5', L4], ['claude-haiku-5-5', 'Claude Haiku 5.5', L4]]},
  {id: 'kimi-code', way: 'signin', label: 'Kimi Code -tilaus', short: 'Kimi Code', mark: 'Ki', tone: 0, us: false, pi: {global: 'kimi-coding'}, note: T.kimiNote, models: [['k3.1-pro', 'Kimi K3.1 Pro', L4], ['k3', 'Kimi K3', L4], ['kimi-for-coding', 'Kimi for Coding', L2]]},
  {id: 'supergrok', way: 'signin', label: 'SuperGrok-tilaus', short: 'SuperGrok', mark: 'xA', tone: 0, us: true, pi: {global: 'xai'}, note: T.grokNote, models: [['grok-4.7', 'Grok 4.7', L4], ['grok-4.6', 'Grok 4.6', L4], ['grok-4.3', 'Grok 4.3', L2]]},
  {id: 'glm-plan', way: 'plan', label: 'GLM Coding Plan', short: 'GLM', mark: 'GL', tone: 1, us: false, pi: {global: 'zai', cn: 'zai-coding-cn'}, models: [['glm-5.3', 'GLM-5.3', L4], ['glm-5.3-flash', 'GLM-5.3 Flash', L2], ['glm-4.6v', 'GLM-4.6V', L2]]},
  {id: 'minimax-plan', way: 'plan', label: 'MiniMax M Plan', short: 'MiniMax', mark: 'MM', tone: 2, us: false, pi: {global: 'minimax', cn: 'minimax-cn'}, models: [['MiniMax-M3', 'MiniMax-M3', L4], ['MiniMax-M3.1-Flash', 'MiniMax-M3.1-Flash', L2], ['MiniMax-M2.7', 'MiniMax-M2.7', L2]]},
  {id: 'qwen-plan', way: 'plan', label: 'Qwen Token Plan', short: 'Qwen', mark: 'Qw', tone: 3, us: false, pi: {global: 'qwen-token-plan', cn: 'qwen-token-plan-cn'}, editions: true, models: [['qwen3.8-max', 'Qwen3.8 Max', L4], ['qwen3.8-plus', 'Qwen3.8 Plus', L4], ['qwen3.7-flash', 'Qwen3.7 Flash', L2], ['deepseek-v4', 'DeepSeek V4', L2], ['glm-5.2', 'GLM-5.2', L4]]},
  {id: 'openai', way: 'key', label: 'OpenAI API', short: 'OpenAI', mark: 'OA', tone: 1, us: true, pi: {global: 'openai'}, models: [['gpt-6.1-sol', 'GPT-6.1 Sol', [...L4, 'xhigh']], ['gpt-6.1-terra', 'GPT-6.1 Terra', L4], ['gpt-6-luna', 'GPT-6 Luna', L4]]},
  {id: 'anthropic', way: 'key', label: 'Anthropic API', short: 'Anthropic', mark: 'An', tone: 2, us: true, pi: {global: 'anthropic'}, models: [['claude-opus-5-5', 'Claude Opus 5.5', [...L4, 'max']], ['claude-sonnet-5-5', 'Claude Sonnet 5.5', L4]]},
  {id: 'gemini', way: 'key', label: 'Gemini API', short: 'Google Gemini', mark: 'Ge', tone: 3, us: true, pi: {global: 'google'}, models: [['gemini-3.1-pro', 'Gemini 3.1 Pro', L4], ['gemini-3.5-flash', 'Gemini 3.5 Flash', L2]]},
  {id: 'xai', way: 'key', label: 'xAI API', short: 'xAI Grok', mark: 'xA', tone: 0, us: true, pi: {global: 'xai'}, models: [['grok-4.7', 'Grok 4.7', L4], ['grok-4.6', 'Grok 4.6', L4]]},
  {id: 'deepseek', way: 'key', label: 'DeepSeek API', short: 'DeepSeek', mark: 'DS', tone: 3, us: false, pi: {global: 'deepseek'}, models: [['deepseek-v4-pro', 'DeepSeek V4 Pro', L2], ['deepseek-flash', 'DeepSeek Flash', L2]]},
  {id: 'moonshot', way: 'key', label: 'Moonshot API', short: 'Kimi (Moonshot)', mark: 'Ki', tone: 0, us: false, pi: {global: 'moonshotai', cn: 'moonshotai-cn'}, models: [['kimi-k3.1-pro', 'Kimi K3.1 Pro', L4], ['kimi-k3', 'Kimi K3', L4], ['kimi-k2.7-code', 'Kimi K2.7 Code', L2]]},
];
const route = (id: RouteId) => ROUTES.find((r) => r.id === id)!;
const groupOf = (r: Route): Group => (r.way === 'key' ? 'key' : 'sub');
const regional = (r: Route) => !!r.pi.cn;

type Conn = {route: RouteId; region: Region; edition?: 'personal' | 'team'};
type Pick = {route: RouteId; model: string};
type State = {conns: Conn[]; china: boolean; pick?: Pick; thinking?: string};
const STATES: Record<Scenario, State> = {
  muutama: {conns: [{route: 'chatgpt', region: 'global'}, {route: 'glm-plan', region: 'cn'}, {route: 'deepseek', region: 'global'}], china: false, pick: {route: 'chatgpt', model: 'gpt-6.1-sol'}, thinking: 'medium'},
  monta: {conns: [
    {route: 'chatgpt', region: 'global'}, {route: 'claude', region: 'global'}, {route: 'kimi-code', region: 'global'}, {route: 'supergrok', region: 'global'},
    {route: 'glm-plan', region: 'global'}, {route: 'qwen-plan', region: 'global', edition: 'team'},
    {route: 'openai', region: 'global'}, {route: 'deepseek', region: 'global'}, {route: 'moonshot', region: 'cn'},
  ], china: false, pick: {route: 'claude', model: 'claude-sonnet-5-5'}, thinking: 'medium'},
  tyhja: {conns: [], china: false},
  kiina: {conns: [{route: 'chatgpt', region: 'global'}, {route: 'kimi-code', region: 'global'}, {route: 'glm-plan', region: 'cn'}, {route: 'minimax-plan', region: 'cn'}, {route: 'deepseek', region: 'global'}], china: true, pick: {route: 'glm-plan', model: 'glm-5.3'}, thinking: 'high'},
  'kiina-tyhja': {conns: [], china: true},
};

const piId = (r: Route, c: Conn) => {
  const id = r.pi[c.region] ?? r.pi.global!;
  return r.editions && c.edition !== 'team' ? id.replace('qwen-token-plan', 'qwen-token-plan-individual') : id;
};
const choices = (r: Route, c: Conn) => r.models.map(([id, name, levels]) => ({provider: piId(r, c), id, name, thinking_levels: levels ?? L4} as unknown as ModelChoice));
const meta = (r: Route, c: Conn) => [
  regional(r) ? (r.id === 'qwen-plan' ? T.regionsQwen : T.regions)[c.region] : null,
  r.editions ? T.editions[c.edition ?? 'personal'] : null,
  r.way === 'plan' ? T.planNote : null,
].filter(Boolean).join(' · ');
const unavailable = (st: State, r: Route) => st.china && r.us;
// Settings' order within each group; on a China server what cannot work goes last.
const grouped = (st: State) => (['sub', 'key'] as Group[]).map((g) => ({
  group: g,
  conns: ROUTES.filter((r) => groupOf(r) === g && (!st.china || !r.us)).concat(ROUTES.filter((r) => groupOf(r) === g && st.china && r.us))
    .map((r) => st.conns.find((c) => c.route === r.id)).filter((c): c is Conn => !!c),
})).filter((g) => g.conns.length);
const allChoices = (st: State) => st.conns.flatMap((c) => choices(route(c.route), c));

let toastSink: (m: string) => void = noop;

// ---------- Shared pieces of the picker ----------
function Mark({r, small = true}: {r: Route; small?: boolean}) { return <LetterMark mark={r.mark} tone={r.tone} small={small} />; }

function RouteLabel({r, c, count, off}: {r: Route; c: Conn; count?: boolean; off?: boolean}) {
  const m = [off ? T.unavailableHere : meta(r, c), count && !off ? T.models(r.models.length) : null].filter(Boolean).join(' · ');
  return (
    <span className="rq-rl">
      <Mark r={r} />
      <span className="rq-rl-t"><strong>{r.label}</strong>{m ? <span className="rq-rl-m">{m}</span> : null}</span>
    </span>
  );
}

function GroupHead({group}: {group: Group}) {
  return <h4 className="rq-gh" data-testid={`rq-gh-${group}`}>{group === 'sub' ? T.subscriptions : T.apiKeys}</h4>;
}

function RouteNote({st, r}: {st: State; r: Route}) {
  if (unavailable(st, r)) return <p className="md-note rq-bad" data-testid={`rq-unavailable-${r.id}`}>{T.unavailableLong}</p>;
  return r.note ? <p className="md-note" data-testid={`rq-note-${r.id}`}>{r.note}</p> : null;
}

function ModelRows({st, c, draft, setDraft, name}: {st: State; c: Conn; draft?: Pick; setDraft: (p: Pick) => void; name: string}) {
  const r = route(c.route);
  const models = choices(r, c);
  const off = unavailable(st, r);
  return (
    <div className="md-rows" data-testid={`rq-models-${r.id}`}>
      {models.map((m) => {
        const description = modelDescription(m.id);
        return (
          <label key={m.id} className="md-row">
            <input type="radio" name={name} data-testid={`model-${r.id}-${m.id}`} checked={draft?.route === r.id && draft.model === m.id} disabled={off}
              onChange={() => setDraft({route: r.id, model: m.id})} />
            <span className="md-t">{modelDisplayName(`${m.provider}/${m.id}`, models)}
              {description ? <span className="md-desc">{description}</span> : null}</span>
            {off ? <span className="md-note">{T.unavailableHere}</span> : null}
          </label>
        );
      })}
    </div>
  );
}

// ---------- The three directions ----------
// 0 Reitti ensin: production's provider row becomes one field; it opens the
//   connected routes grouped, and below are the chosen route's models only.
function RouteFirst({st, draft, setDraft}: {st: State; draft?: Pick; setDraft: (p: Pick) => void}) {
  const groups = grouped(st);
  const [current, setCurrent] = useState<RouteId>(draft?.route ?? groups[0].conns[0].route);
  const [list, setList] = useState(false);
  const c = st.conns.find((x) => x.route === current)!;
  const r = route(current);
  return (
    <div className="rq-d0">
      <div className="rq-field">
        <span className="rq-field-l">{T.provider}</span>
        <button type="button" className={`rq-route-field ${controlClassName({size: 'row'})}`} data-testid="rq-route-field" aria-expanded={list} onClick={() => setList((v) => !v)}>
          <RouteLabel r={r} c={c} /><Icon name="updown" />
        </button>
      </div>
      {list ? (
        <div className="rq-route-list" data-testid="rq-route-list">
          {groups.map((g) => (
            <section key={g.group}>
              <GroupHead group={g.group} />
              <div className="rq-ropts">
                {g.conns.map((x) => {
                  const xr = route(x.route);
                  return (
                    <button key={x.route} type="button" className="rq-ropt" data-testid={`rq-route-${x.route}`} aria-current={x.route === current || undefined} disabled={unavailable(st, xr)}
                      onClick={() => { setCurrent(x.route); setList(false); }}>
                      <RouteLabel r={xr} c={x} count off={unavailable(st, xr)} />
                      {x.route === current ? <Icon name="check" /> : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <>
          <RouteNote st={st} r={r} />
          <ModelRows st={st} c={c} draft={draft} setDraft={setDraft} name="rq-model" />
        </>
      )}
    </div>
  );
}

// 1 Yksi lista: no route choice; every connected route's models, grouped.
function OneList({st, draft, setDraft}: {st: State; draft?: Pick; setDraft: (p: Pick) => void}) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Open where the chosen model is, as a select does.
    box.current?.querySelector('input:checked')?.closest('section')?.scrollIntoView({block: 'nearest'});
  }, []);
  return (
    <div className="rq-d1" ref={box}>
      {grouped(st).map((g) => (
        <div key={g.group} className="rq-group">
          <GroupHead group={g.group} />
          {g.conns.map((c) => {
            const r = route(c.route);
            return (
              <section key={c.route} className="rq-sec" data-testid={`rq-sec-${c.route}`} data-off={unavailable(st, r) || undefined}>
                <div className="rq-sec-h"><RouteLabel r={r} c={c} /></div>
                <RouteNote st={st} r={r} />
                <ModelRows st={st} c={c} draft={draft} setDraft={setDraft} name="rq-model" />
              </section>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// 2 Kaksi palstaa: routes always visible on the left, the chosen route's
//   models on the right; on a phone the two are consecutive views.
function TwoPanes({st, draft, setDraft}: {st: State; draft?: Pick; setDraft: (p: Pick) => void}) {
  const groups = grouped(st);
  const [current, setCurrent] = useState<RouteId>(draft?.route ?? groups[0].conns[0].route);
  const [pane, setPane] = useState<'routes' | 'models'>('models');
  const c = st.conns.find((x) => x.route === current)!;
  const r = route(current);
  return (
    <div className="rq-d2" data-pane={pane} data-testid="rq-panes">
      <nav className="rq-pane-routes" aria-label={T.provider}>
        {groups.map((g) => (
          <section key={g.group}>
            <GroupHead group={g.group} />
            <div className="rq-ropts">
              {g.conns.map((x) => {
                const xr = route(x.route);
                return (
                  <button key={x.route} type="button" className="rq-ropt" data-testid={`rq-route-${x.route}`} aria-current={x.route === current || undefined} disabled={unavailable(st, xr)}
                    onClick={() => { setCurrent(x.route); setPane('models'); }}>
                    <RouteLabel r={xr} c={x} off={unavailable(st, xr)} />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </nav>
      <div className="rq-pane-models">
        <button type="button" className="rq-back" data-testid="rq-back" onClick={() => setPane('routes')}><Icon name="back" />{T.allProviders}</button>
        <div className="rq-sec-h"><RouteLabel r={r} c={c} count /></div>
        <RouteNote st={st} r={r} />
        <ModelRows st={st} c={c} draft={draft} setDraft={setDraft} name="rq-model" />
      </div>
    </div>
  );
}

// ---------- Nothing connected: the same in every direction ----------
function EmptyPicker({st}: {st: State}) {
  const quick = (r: Route) => (
    <button key={r.id} type="button" className="rq-quick" data-testid={`rq-quick-${r.id}`} onClick={() => toastSink(`${T.wouldOpen} ${T.opensSettings(r.way === 'signin' ? r.label : r.short)}`)}>
      <Mark r={r} />{r.short}
    </button>
  );
  return (
    <div className="rq-empty" data-testid="rq-empty">
      <p className="rq-empty-t"><strong>{T.emptyTitle}</strong></p>
      <p className="md-note">{T.emptyText}{st.china ? ` ${T.emptyChina}` : ''}</p>
      {(['sub', 'key'] as Group[]).map((g) => {
        const rs = ROUTES.filter((r) => groupOf(r) === g);
        const here = st.china ? rs.filter((r) => !r.us) : rs;
        const away = st.china ? rs.filter((r) => r.us) : [];
        return (
          <div key={g} className="rq-empty-g">
            <GroupHead group={g} />
            <div className="rq-quicks" data-testid={`rq-quicks-${g}`}>{here.map(quick)}</div>
            {away.length ? (
              <details className="rq-fold" data-testid={`rq-fold-${g}`}>
                <summary data-testid={`rq-fold-${g}-toggle`}>{T.foldLabelNames(away.map((r) => r.short))}</summary>
                <div className="rq-quicks">{away.map(quick)}</div>
              </details>
            ) : null}
          </div>
        );
      })}
      <a className="md-note" href="#asetukset/tekoaly" data-testid="rq-all-options">{T.allOptions}</a>
    </div>
  );
}

// ---------- The picker inside the composer's disclosure ----------
const LEVELS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

function Picker({direction, st, pick, thinking, onChoose}: {direction: number; st: State; pick?: Pick; thinking?: string; onChoose: (p: Pick, t?: string) => void}) {
  const [draft, setDraftRaw] = useState<Pick | undefined>(pick);
  const [level, setLevel] = useState(thinking);
  const levelsOf = (p?: Pick) => {
    if (!p) return [];
    const c = st.conns.find((x) => x.route === p.route)!;
    return choices(route(p.route), c).find((m) => m.id === p.model)?.thinking_levels ?? [];
  };
  const setDraft = (p: Pick) => {
    setDraftRaw(p);
    const supported = levelsOf(p);
    if (!supported.includes(level ?? '')) setLevel(supported.includes('medium') ? 'medium' : supported.at(-1));
  };
  if (!st.conns.length) return <EmptyPicker st={st} />;
  const supported = levelsOf(draft);
  const D = [RouteFirst, OneList, TwoPanes][direction];
  return (
    <div className="ah-pi-model-selector md-pick rq-picker-body">
      <D st={st} draft={draft} setDraft={setDraft} />
      <div className="md-think">
        <span>{T.thinking}</span>
        <Segmented label={T.thinking} className="md-seg" value={level} onChange={setLevel}
          options={LEVELS.map((l) => ({id: l, label: l, title: T.supportedLevel(l), isDisabled: !supported.includes(l)}))} />
        <p className="md-note md-think-about">{T.thinkingShort}</p>
      </div>
      <div className="md-picker-actions rq-actions">
        <span className="rq-links">
          <a className="md-note" data-testid="model-default-settings" href="#asetukset/tekoaly/oletusmalli">{T.changeDefault}</a>
          <a className="md-note" data-testid="rq-add-more" href="#asetukset/tekoaly">{T.addMore}</a>
        </span>
        <Button variant="primary" size="page" className="md-commit" data-testid="model-commit" isDisabled={!draft}
          onPress={() => { if (draft) onChoose(draft, level); }}>{T.choose}</Button>
      </div>
    </div>
  );
}

function Composer({direction, st}: {direction: number; st: State}) {
  const [pick, setPick] = useState<Pick | undefined>(st.pick);
  const [thinking, setThinking] = useState(st.thinking);
  const [open, setOpen] = useState(true);
  const [text, setText] = useState('');
  const details = useRef<HTMLDetailsElement>(null);
  const models = allChoices(st);
  const conn = pick && st.conns.find((c) => c.route === pick.route);
  const model = pick && conn ? `${piId(route(pick.route), conn)}/${pick.model}` : undefined;
  useEffect(() => {
    const dismiss = (e: PointerEvent) => {
      const el = details.current;
      if (el?.open && !e.composedPath().includes(el) && !(e.target as Element).closest?.('.rq-bar,.proto-picker,.rq-toast')) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss, true);
    return () => document.removeEventListener('pointerdown', dismiss, true);
  }, []);
  const close = () => { setOpen(false); details.current?.querySelector('summary')?.focus(); };
  return (
    <div className={`rq-conv rq-dir-${direction}`} data-testid="rq-page">
      <header className="rq-conv-h"><strong>{T.newConversation}</strong><code>{T.workspace}</code></header>
      <div className="rq-conv-body"><p>{T.emptyLead}</p></div>
      <div className="rq-composer">
        <textarea aria-label={T.placeholder} placeholder={T.placeholder} rows={2} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="rq-composer-bar">
          {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape closes the native disclosure. */}
          <details className="md-empty-picker" ref={details} open={open} data-testid="rq-disclosure"
            onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
            {model ? (
              <ModelChip as="summary" data-testid="composer-model-picker" model={model} thinking={thinking} models={models} className="md-pill" aria-label={T.pillLabel} />
            ) : (
              <summary data-testid="composer-model-picker" className={`ah-set-chip md-pill ${controlClassName({size: 'inline', presentation: 'pill'})}`} aria-label={T.pillLabel}>
                <span className="ah-set-model">{T.noModel}</span>
              </summary>
            )}
            <div className={`md-pop md-pop-up rq-pop rq-pop-${direction}`} data-testid="rq-picker">
              {open ? (
                <Picker direction={direction} st={st} pick={pick} thinking={thinking}
                  onChoose={(p, t) => { setPick(p); setThinking(t); close(); toastSink(T.chosen(models.find((m) => m.provider === piId(route(p.route), st.conns.find((c) => c.route === p.route)!) && m.id === p.model)!.name, route(p.route).label)); }} />
              ) : null}
            </div>
          </details>
          <span className="rq-send">
            {!model ? <span className="md-note">{T.sendNeedsModel}</span> : null}
            <Button variant="primary" size="row" data-testid="rq-send" isDisabled={!model || !text.trim()} onPress={() => toastSink(T.notInRound)}>{T.send}</Button>
          </span>
        </div>
      </div>
    </div>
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
      const where = a.getAttribute('href') ?? '';
      setMessage(`${T.wouldOpen} ${where.startsWith('#asetukset') ? T.opensSettings(where.includes('oletusmalli') ? 'Oletusmalli' : 'Tilaukset ja avaimet') : a.href}`);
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
      <div className="rq-stage"><Composer key={`${generation}-${s}`} direction={direction} st={STATES[s]} /></div>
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
