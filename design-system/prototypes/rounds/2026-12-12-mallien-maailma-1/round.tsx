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
import {OnboardingFrame, OnboardingRoute, type OnboardingRouteStep} from '../../../../web/src/components/OnboardingFrame';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/Settings.css';
import '../../../../web/src/components/OnboardingSettings.css';
import '../../../../web/src/components/AIOfferList.css';
import '../../../../web/src/app/PiOnboarding.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {LINES, NAMES, SCENARIOS, type Scenario, T, VIEWS, type View} from './text';
import './round.css';

export const title = 'Mallien maailma · kierros 1';
export const check = {
  ready: '.mm-review[data-ready]',
  clicks: [
    ['[data-testid="mm-s-molemmat"]', '[data-testid="mm-world"] [data-testid="segment-cn"]', '[data-testid="mm-w-henkilo"]', '[data-testid="mm-s-kiina"]'],
    ['[data-testid="mm-w-henkilo"]', '[data-testid="ai-others-toggle"]', '[data-testid="mm-person-fold-toggle"]', '[data-testid="mm-s-eurooppa"]', '[data-testid="mm-w-yllapito"]', '[data-testid="mm-group-cn"]', '[data-testid="mm-w-henkilo"]'],
    ['[data-testid="mm-w-henkilo"]', '[data-testid="mm-s-eurooppa"]', '[data-testid="ai-others-toggle"]', '[data-testid="mm-w-yllapito"]'],
    ['[data-testid="mm-s-molemmat"]', '[data-testid="mm-w-henkilo"]', '[data-testid="mm-world-cn"]', '[data-testid="ai-option-glm-plan-choose"]', '[data-testid="mm-s-avain"]'],
  ],
};

// proto-onboarding-model-world, round 1. Jari asked that setup can say "run
// this on Chinese models" or "on these Western models". The axis: who
// decides the model world, and where.
//   0 Maailma ensin    the administrator, one up-front choice that filters
//                      everything after it (way, default, site key).
//   1 Kaksi ryhmää     the administrator, inside the existing offer setting:
//                      the offer becomes two groups of services to switch on.
//   2 Alue päättää     nobody: the server's location orders and folds.
//   3 Henkilö valitsee the new person, at the start of their AI step.
// The person's list keeps the agreed grouping by payment method (Tilaus /
// API-avain) in every direction; only what reaches it differs. Production
// pieces are used unchanged: OnboardingFrame, the AIOfferList and
// OnboardingSettings classes, Segmented, Badge, StatusMark, LetterMark and
// the dialog classes. Everything shown is synthetic.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']);
const noop = () => {};

// ---------- Registry (as agreed in ai-provider-registry rounds 2–3) ----------
type Region = 'global' | 'cn';
type World = 'cn' | 'west' | 'both';
type How = 'signin' | 'plan' | 'key';
type RouteId = 'chatgpt' | 'claude' | 'kimi-code' | 'glm-plan' | 'minimax-plan' | 'qwen-plan' | 'openai' | 'anthropic' | 'gemini' | 'xai' | 'deepseek' | 'moonshot';
type Route = {
  id: RouteId; how: How; name: string; mark: string; tone: 0 | 1 | 2 | 3;
  // US services do not serve mainland China, Hong Kong or Macao.
  us: boolean;
  pi: Partial<Record<Region, string>>;
  buy?: Partial<Record<Region, string>>; prefix?: string; editions?: boolean;
  note?: string; models: string[]; billedBy: string;
};
const ROUTES: Route[] = [
  {id: 'chatgpt', how: 'signin', name: 'ChatGPT', mark: 'Ch', tone: 1, us: true, pi: {global: 'openai-codex'}, models: ['GPT-6.1 Sol', 'GPT-6 Astra'], billedBy: 'OpenAI'},
  {id: 'claude', how: 'signin', name: 'Claude', mark: 'Cl', tone: 2, us: true, pi: {global: 'claude-bridge'}, models: ['Claude Opus 5.5', 'Claude Sonnet 5.5'], billedBy: 'Claude'},
  {id: 'kimi-code', how: 'plan', name: 'Kimi Code', mark: 'Ki', tone: 0, us: false, pi: {global: 'kimi-coding'}, buy: {global: 'kimi.com/code/console'}, prefix: 'sk-kimi-', note: T.kimiNote, models: ['Kimi K3.1 Pro', 'Kimi for Coding'], billedBy: 'Moonshot AI'},
  {id: 'glm-plan', how: 'plan', name: 'GLM Coding Plan', mark: 'GL', tone: 1, us: false, pi: {global: 'zai', cn: 'zai-coding-cn'}, buy: {global: 'z.ai/subscribe', cn: 'bigmodel.cn/glm-coding'}, models: ['GLM-5.3', 'GLM-5.3 Flash'], billedBy: 'Z.ai'},
  {id: 'minimax-plan', how: 'plan', name: 'MiniMax M Plan', mark: 'MM', tone: 2, us: false, pi: {global: 'minimax', cn: 'minimax-cn'}, buy: {global: 'platform.minimax.io', cn: 'platform.minimaxi.com'}, models: ['MiniMax-M3', 'MiniMax-M3.1-Flash'], billedBy: 'MiniMax'},
  {id: 'qwen-plan', how: 'plan', name: 'Qwen Token Plan', mark: 'Qw', tone: 3, us: false, pi: {global: 'qwen-token-plan', cn: 'qwen-token-plan-cn'}, buy: {global: 'modelstudio.console.alibabacloud.com', cn: 'bailian.console.aliyun.com'}, prefix: 'sk-sp-', editions: true, models: ['Qwen3.8 Max', 'Qwen3.8 Plus'], billedBy: 'Alibaba Cloud'},
  {id: 'openai', how: 'key', name: 'OpenAI', mark: 'OA', tone: 1, us: true, pi: {global: 'openai'}, buy: {global: 'platform.openai.com'}, prefix: 'sk-', models: ['GPT-6.1 Sol', 'GPT-6 Luna'], billedBy: 'OpenAI'},
  {id: 'anthropic', how: 'key', name: 'Anthropic', mark: 'An', tone: 2, us: true, pi: {global: 'anthropic'}, buy: {global: 'console.anthropic.com'}, prefix: 'sk-ant-', models: ['Claude Opus 5.5', 'Claude Sonnet 5.5'], billedBy: 'Anthropic'},
  {id: 'gemini', how: 'key', name: 'Google Gemini', mark: 'Ge', tone: 3, us: true, pi: {global: 'google'}, buy: {global: 'aistudio.google.com'}, note: T.geminiNote, models: ['Gemini 3.1 Pro', 'Gemini 3.5 Flash'], billedBy: 'Google'},
  {id: 'xai', how: 'key', name: 'xAI Grok', mark: 'xA', tone: 0, us: true, pi: {global: 'xai'}, buy: {global: 'console.x.ai'}, prefix: 'xai-', note: T.xaiNote, models: ['Grok 4.7'], billedBy: 'xAI'},
  {id: 'deepseek', how: 'key', name: 'DeepSeek', mark: 'DS', tone: 3, us: false, pi: {global: 'deepseek'}, buy: {global: 'platform.deepseek.com'}, prefix: 'sk-', models: ['DeepSeek V4 Pro', 'DeepSeek Flash'], billedBy: 'DeepSeek'},
  {id: 'moonshot', how: 'key', name: 'Kimi (Moonshot)', mark: 'Ki', tone: 0, us: false, pi: {global: 'moonshotai', cn: 'moonshotai-cn'}, buy: {global: 'platform.moonshot.ai', cn: 'platform.moonshot.cn'}, prefix: 'sk-', models: ['Kimi K3.1 Pro', 'Kimi K3'], billedBy: 'Moonshot AI'},
];
const route = (id: RouteId) => ROUTES.find((r) => r.id === id)!;
const regional = (r: Route) => !!r.pi.cn;
const regionName = (r: Route, g: Region) => (r.id === 'qwen-plan' ? T.regionsQwen : T.regions)[g];
const inWorld = (w: World) => (r: Route) => w === 'both' || (w === 'cn' ? !r.us : r.us);
const sharable = (r: Route) => r.how === 'key';
const optionName = (r: Route) => (r.how === 'signin' ? T.subName(r.name) : r.how === 'key' ? T.keyName(r.name) : r.name);
// Chinese services first (China server), or Western first (elsewhere).
const ordered = (rs: Route[], cnFirst: boolean) => [...rs].sort((a, b) => Number(cnFirst ? a.us : !a.us) - Number(cnFirst ? b.us : !b.us));
const piId = (r: Route, region: Region, edition?: 'personal' | 'team') => {
  const id = r.pi[region] ?? r.pi.global!;
  return r.editions && edition !== 'team' ? id.replace('qwen-token-plan', 'qwen-token-plan-individual') : id;
};

// ---------- The configuration a direction reads ----------
type Way = 'all' | 'default' | 'key';
type SiteKey = {route: RouteId; region: Region; suffix: string};
type Cfg = {region: Region; world: World; offered: RouteId[]; way: Way; suggested: RouteId; siteKey?: SiteKey};
const ids = (f: (r: Route) => boolean) => ROUTES.filter(f).map((r) => r.id);

function initial(d: number, s: Scenario): Cfg {
  switch (s) {
    case 'kiina': return {region: 'cn', world: 'cn', offered: ids((r) => !r.us), way: d === 3 ? 'all' : 'default', suggested: 'glm-plan'};
    // Alue päättää cannot hide the Chinese services; the closest it gets to
    // a Western server is the existing default suggestion.
    case 'eurooppa': return {region: 'global', world: 'west', offered: ids((r) => r.us), way: d === 2 ? 'default' : 'all', suggested: 'chatgpt'};
    case 'molemmat': return {region: 'global', world: 'both', offered: ids(() => true), way: 'all', suggested: 'chatgpt'};
    case 'avain': return {region: 'cn', world: 'cn', offered: ids((r) => !r.us), way: 'key', suggested: 'glm-plan', siteKey: {route: 'moonshot', region: 'cn', suffix: '3f9a'}};
  }
}

/** What reaches the person's list: offered routes in order, US services
 * folded as unavailable on a China server, and whether the person picks a
 * world first. */
function personOffer(d: number, cfg: Cfg, picked?: 'cn' | 'west'): {routes: Route[]; away: Route[]; chooser: boolean} {
  const cn = cfg.region === 'cn';
  const away = cn ? ROUTES.filter((r) => r.us) : [];
  if (d === 0) return {routes: ROUTES.filter(inWorld(cn ? 'cn' : cfg.world)), away: [], chooser: false};
  if (d === 1) return {routes: ordered(ROUTES.filter((r) => cfg.offered.includes(r.id) && !(cn && r.us)), cn), away, chooser: false};
  if (d === 2) return {routes: ordered(ROUTES.filter((r) => !(cn && r.us)), cn), away, chooser: false};
  if (cn) return {routes: ROUTES.filter((r) => !r.us), away, chooser: false};
  return {routes: picked ? ROUTES.filter(inWorld(picked)) : [], away: [], chooser: true};
}

// ---------- Shared pieces ----------
let toastSink: (m: string) => void = noop;

function Fold({label, testId, children, className}: {label: string; testId: string; children: ReactNode; className?: string}) {
  return (
    <details className={`mm-fold ${className ?? ''}`} data-testid={testId}>
      <summary data-testid={`${testId}-toggle`}>{label}</summary>
      <div className="mm-fold-body">{children}</div>
    </details>
  );
}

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

function KeyFlow({r, region: start, site, onSaved, onCancel}: {r: Route; region: Region; site?: boolean; onSaved: (region: Region, suffix: string) => void; onCancel?: () => void}) {
  const [region, setRegion] = useState<Region>(r.pi.cn ? start : 'global');
  const [edition, setEdition] = useState<'personal' | 'team'>('personal');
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
      {r.editions ? (
        <div className="mm-field">
          <span className="mm-field-l">{T.edition}</span>
          <Segmented label={T.edition} size="row" value={edition} onChange={setEdition}
            options={[{id: 'personal', label: T.editions.personal}, {id: 'team', label: T.editions.team}]} />
        </div>
      ) : null}
      {buy ? <p className="s-desc">{T.keyFrom(buy)} · <a href={`https://${buy}`}>{T.pricesThere}</a></p> : null}
      {r.note ? <p className="s-desc mm-note">{r.note}</p> : null}
      <label className="s-field">
        {T.keyLabel(r.name)}
        <input data-testid="mm-key-input" type="password" autoComplete="off" spellCheck={false} value={key} aria-invalid={wrong || undefined}
          placeholder={r.prefix ? `${r.prefix}…` : '…'} onChange={(e) => setKey(e.target.value)} />
      </label>
      <p className={`s-desc${wrong ? ' s-bad' : ''}`}>{wrong ? <span role="alert">{T.notThisKey(r.name, r.prefix!)}</span> : site ? T.siteKeyOnce : T.keyOnce}</p>
      <p className="s-desc mm-mono">{T.piProvider} <code>{piId(r, region, edition)}</code></p>
      <div className="mm-actions">
        {onCancel ? <Button size="row" onPress={onCancel}>{T.cancel}</Button> : null}
        <Button size="row" variant="primary" type="submit" data-testid="mm-key-save" isDisabled={!valid}>{T.saveKey}</Button>
      </div>
    </form>
  );
}

// ---------- The person's AI step ----------
function OptionRow({r, open, suggested, onChoose, children}: {r: Route; open: boolean; suggested: boolean; onChoose: () => void; children: ReactNode}) {
  const how = r.how === 'signin' ? T.signinHow(r.billedBy) : regional(r) ? `${(r.how === 'plan' ? T.inPlan : T.bills(r.billedBy)).replace(/\.$/, '')} · ${T.twoRegions}` : r.how === 'plan' ? T.inPlan : T.bills(r.billedBy);
  return (
    <li className="ah-ai-option" data-testid={`ai-option-${r.id}`} data-open={open} data-key={r.how === 'key'}>
      <button type="button" className="ah-ai-option-head" data-testid={`ai-option-${r.id}-choose`} aria-expanded={open} onClick={onChoose}>
        <span className="ah-ai-mark" aria-hidden="true">{r.mark}</span>
        <span className="ah-ai-option-text">
          <strong>{optionName(r)}{r.how === 'plan' ? <> <Badge label={T.planBadge} /></> : null}</strong>
          <small>{how}</small>
        </span>
        {suggested ? <span className="ah-ai-badge" data-testid="ai-suggestion">{T.suggestion}</span> : <span className="ah-ai-radio" aria-hidden="true" />}
      </button>
      {open ? <div className="ah-ai-option-body">{children}</div> : null}
    </li>
  );
}

function OfferList({routes, away, suggested, region, onConnected}: {routes: Route[]; away: Route[]; suggested?: Route; region: Region; onConnected: (r: Route, region?: Region) => void}) {
  const [choice, setChoice] = useState<RouteId | undefined>(suggested?.id ?? routes[0]?.id);
  const [others, setOthers] = useState(false);
  const body = (r: Route) => (r.how === 'signin' ? <SignInFlow r={r} onDone={() => onConnected(r)} />
    : <KeyFlow key={r.id} r={r} region={region} onSaved={(g) => onConnected(r, g)} />);
  const row = (r: Route) => <OptionRow key={r.id} r={r} open={choice === r.id} suggested={r === suggested} onChoose={() => setChoice(r.id)}>{body(r)}</OptionRow>;
  const groups = (among: Route[], withAway: boolean) => {
    const subs = among.filter((r) => r.how !== 'key');
    const keys = among.filter((r) => r.how === 'key');
    const awaySubs = withAway ? away.filter((r) => r.how !== 'key') : [];
    const awayKeys = withAway ? away.filter((r) => r.how === 'key') : [];
    const westSubs = subs.some((r) => r.us) || awaySubs.length > 0;
    return (
      <>
        {subs.length ? <><p className="ah-ai-group">{T.subscription}</p><ul className="ah-ai-options">{subs.map(row)}</ul>
          {westSubs && !awaySubs.length ? <p className="s-desc mm-aside">{T.notSubscriptions}</p> : null}</> : null}
        {keys.length ? <><p className="ah-ai-group">{T.keys}</p><ul className="ah-ai-options">{keys.map(row)}</ul></> : null}
        {awaySubs.length + awayKeys.length ? (
          <Fold testId="mm-person-fold" className="mm-away" label={T.foldUnavailable([...awaySubs, ...awayKeys].map((r) => r.name))}>
            <p className="s-desc">{T.foldUnavailableBody}</p>
          </Fold>
        ) : null}
      </>
    );
  };
  if (!suggested) return <div className="ah-ai-groups" data-testid="ai-options">{groups(routes, true)}</div>;
  return (
    <div className="ah-ai-groups" data-testid="ai-options">
      <ul className="ah-ai-options">{row(suggested)}</ul>
      <button type="button" className="ah-ai-more" data-testid="ai-others-toggle" aria-expanded={others}
        onClick={() => { if (others && choice !== suggested.id) setChoice(suggested.id); setOthers(!others); }}>
        <span aria-hidden="true">›</span> {T.others}
      </button>
      {others ? <div className="ah-ai-groups" data-testid="ai-others">{groups(routes.filter((r) => r !== suggested), true)}</div> : null}
    </div>
  );
}

function WorldCards({picked, onPick}: {picked?: 'cn' | 'west'; onPick: (w: 'cn' | 'west') => void}) {
  return (
    <div className="mm-worlds" role="group" aria-label={T.pickWorld}>
      {(['cn', 'west'] as const).map((w) => (
        <button key={w} type="button" className="mm-world-card" data-testid={`mm-world-${w}`} aria-pressed={picked === w} onClick={() => onPick(w)}>
          <span className="mm-world-marks" aria-hidden="true">{ROUTES.filter(inWorld(w)).filter((r, i, a) => a.findIndex((x) => x.mark === r.mark) === i).slice(0, 4).map((r) => <LetterMark key={r.id} mark={r.mark} tone={r.tone} small />)}</span>
          <strong>{T.worldCard[w].name}</strong>
          <span className="mm-world-who">{T.worldCard[w].who}</span>
          <small>{T.worldCard[w].how}</small>
        </button>
      ))}
    </div>
  );
}

const personRoute = (ai: boolean, at: 'ai' | 'instructions'): OnboardingRouteStep[] => [
  {id: 'github', note: 'mira-esim'}, {id: 'repositories', note: '2 repoa'},
  ...(ai ? [{id: 'ai' as const}] : []),
  {id: 'instructions'},
].map((s) => (at === 'instructions' && s.id === 'ai' ? {...s, note: ''} : s));

function PersonView({d, cfg}: {d: number; cfg: Cfg}) {
  const [picked, setPicked] = useState<'cn' | 'west'>();
  const [done, setDone] = useState<{r: Route; region?: Region}>();
  if (cfg.way === 'key' && cfg.siteKey) {
    const r = route(cfg.siteKey.route);
    return (
      <OnboardingRoute steps={personRoute(false, 'instructions')}>
        <OnboardingFrame step="instructions">
          <section className="ah-onboarding-step" data-testid="mm-person-sitekey">
            <header><p className="ah-eyebrow">{T.noteEyebrow}</p><h1>{T.noteTitle}</h1></header>
            <div className="mm-sitekey-card">
              <LetterMark mark={r.mark} tone={r.tone} />
              <div>
                <p>{T.siteKeyCard(r.name, regionName(r, cfg.siteKey.region))}</p>
                <p className="s-desc">{T.siteKeyModels} {r.models.join(', ')}</p>
                <p className="s-desc">{T.siteKeyBills(r.billedBy)}</p>
              </div>
            </div>
            <p className="s-desc">{T.noteRest}</p>
          </section>
        </OnboardingFrame>
      </OnboardingRoute>
    );
  }
  const offer = personOffer(d, cfg, picked);
  const suggested = cfg.way === 'default' ? offer.routes.find((r) => r.id === cfg.suggested) : undefined;
  const lead = suggested ? T.suggests(optionName(suggested))
    : d === 0 && cfg.world !== 'both' ? `${T.worldLead[cfg.region === 'cn' ? 'cn' : cfg.world]} ${T.chooseOne}`
    : offer.chooser ? T.pickWorldLead
    : cfg.region === 'cn' && d !== 0 ? `${T.chinaLead} ${T.chooseOne}` : T.chooseOne;
  return (
    <OnboardingRoute steps={personRoute(true, 'ai')}>
      <OnboardingFrame step="ai">
        <section className="ah-onboarding-step ah-ai-step" data-testid="mm-person-step" data-direction={d}>
          <header>
            <p className="ah-eyebrow">{T.eyebrow}</p>
            <h1>{offer.chooser && !picked ? T.pickWorld : T.stepTitle}</h1>
            {!done ? <p>{lead}</p> : null}
          </header>
          {done ? (
            <div className="mm-done" data-testid="mm-done">
              <p role="status"><StatusMark kind="success" tone="success" label={T.connected(optionName(done.r) + (done.region && regional(done.r) ? ` · ${regionName(done.r, done.region)}` : ''))} /></p>
              <div><Button size="row" variant="primary" onPress={() => toastSink(T.nextToast)}>{T.next}</Button></div>
            </div>
          ) : (
            <>
              {offer.chooser ? <WorldCards picked={picked} onPick={setPicked} /> : null}
              {offer.routes.length ? <OfferList key={`${picked}-${cfg.way}`} routes={offer.routes} away={offer.away} suggested={suggested} region={cfg.region}
                onConnected={(r, region) => setDone({r, region})} /> : null}
            </>
          )}
        </section>
      </OnboardingFrame>
      <div className="ah-onboarding-exit">
        <Button size="row" variant="quiet" onPress={() => toastSink(T.notInRound)}>{T.back}</Button>
        <Button size="row" variant="quiet" onPress={() => toastSink(T.notInRound)}>{T.abort}</Button>
      </div>
    </OnboardingRoute>
  );
}

// ---------- The administrator's onboarding settings ----------
function Effect({children}: {children: ReactNode}) {
  return <p className="ob-effect" data-testid="onboarding-effect"><strong>{T.personSees}</strong> {children}</p>;
}

function LocationField({cfg, set, desc}: {cfg: Cfg; set: (c: Partial<Cfg>) => void; desc: string}) {
  return (
    <div className="mm-field">
      <p className="ob-lbl">{T.location}</p>
      <Segmented data-testid="mm-location" label={T.location} size="row" value={cfg.region}
        onChange={(region) => set(region === 'cn' ? {region, world: 'cn', offered: cfg.offered.filter((id) => !route(id).us), suggested: route(cfg.suggested).us ? 'glm-plan' : cfg.suggested} : {region})}
        options={[{id: 'cn', label: T.locations.cn}, {id: 'global', label: T.locations.global}]} />
      <p className="ob-muted">{desc}</p>
    </div>
  );
}

function WayField({cfg, set, ways}: {cfg: Cfg; set: (c: Partial<Cfg>) => void; ways: Way[]}) {
  const label = {all: T.personChooses, default: T.wayDefault, key: T.waySiteKey};
  return (
    <div className="mm-field">
      <p className="ob-lbl">{T.way}</p>
      <Segmented data-testid="onboarding-ai-way" label={T.aiWay} size="row" value={cfg.way}
        onChange={(way) => set(way === 'key' || !cfg.siteKey ? {way} : {way, siteKey: undefined})}
        options={ways.map((id) => ({id, label: label[id]}))} />
    </div>
  );
}

function DefaultRadios({cfg, set, routes, away}: {cfg: Cfg; set: (c: Partial<Cfg>) => void; routes: Route[]; away?: Route[]}) {
  const radio = (r: Route, disabled = false) => (
    <label key={r.id} className="ob-choice">
      <input type="radio" name="mm-default" checked={cfg.suggested === r.id} disabled={disabled} onChange={() => set({suggested: r.id})} />
      <span><strong className="ob-choice-name">{optionName(r)}</strong><span className="ob-muted">{r.how === 'key' ? T.bills(r.billedBy) : r.how === 'plan' ? T.planBadge : T.inPlan}</span></span>
    </label>
  );
  return (
    <fieldset className="ob-choices" aria-label={T.defaultFor} data-testid="onboarding-ai-default">
      {routes.map((r) => radio(r))}
      {away?.length ? <Fold testId="mm-admin-fold" label={T.foldLabelNames(away.map((r) => r.name))}><div className="ob-choices">{away.map((r) => radio(r, true))}</div></Fold> : null}
    </fieldset>
  );
}

function SiteKeyField({cfg, set, routes, limit}: {cfg: Cfg; set: (c: Partial<Cfg>) => void; routes: Route[]; limit?: string}) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Route>();
  const k = cfg.siteKey;
  const r = k && route(k.route);
  const close = () => { setOpen(false); setPick(undefined); };
  return (
    <div className="mm-field" data-testid="mm-sitekey">
      <p className="ob-muted" data-testid="site-key-terms">
        {r && k ? <>{T.keySet(`${r.name} · ${regionName(r, k.region)}`)} <code data-testid="site-key-suffix">{r.prefix ?? ''}…{k.suffix}</code></> : T.keyNotSet}
      </p>
      <div className="mm-actions mm-actions-start">
        <Button size="row" data-testid="mm-sitekey-set" onPress={() => setOpen(true)}>{r ? T.changeKey : T.setKey}</Button>
        {r ? <Button size="row" variant="quiet" onPress={() => set({siteKey: undefined, way: 'all'})}>{T.removeKey}</Button> : null}
      </div>
      <p className="ob-muted">{limit ?? T.keyAny}</p>
      {open ? (
        <ModalOverlay className="ah-overlay" isOpen isDismissable onOpenChange={(o) => { if (!o) close(); }}>
          <Modal className="ah-modal s-key-dialog mm-dialog">
            <AriaDialog className="ah-dialog" data-testid="mm-dialog" aria-label={T.keyDialog}>
              <Heading slot="title" className="mm-dialog-h">{pick ? <LetterMark mark={pick.mark} tone={pick.tone} small /> : null}{pick ? `${T.keyDialog} · ${pick.name}` : T.keyDialog}</Heading>
              {pick ? <KeyFlow r={pick} region={cfg.region} site onCancel={() => setPick(undefined)}
                onSaved={(region, suffix) => { set({siteKey: {route: pick.id, region, suffix}, way: 'key'}); close(); }} /> : (
                <>
                  <p className="s-desc">{T.keyDialogLead}</p>
                  <div className="s-prov-opts mm-list">
                    {routes.map((x) => (
                      <button key={x.id} type="button" className="s-prov-opt" data-testid={`mm-keyopt-${x.id}`} onClick={() => setPick(x)}>
                        <LetterMark mark={x.mark} tone={x.tone} />
                        <span className="s-lbl"><strong>{x.name}</strong><span className="s-desc">{[x.buy?.global, regional(x) ? T.twoRegions : null].filter(Boolean).join(' · ')}</span></span>
                      </button>
                    ))}
                  </div>
                  <div className="mm-actions"><Button size="row" onPress={close}>{T.cancel}</Button></div>
                </>
              )}
            </AriaDialog>
          </Modal>
        </ModalOverlay>
      ) : null}
    </div>
  );
}

function OfferGroup({cfg, set, origin, disabled}: {cfg: Cfg; set: (c: Partial<Cfg>) => void; origin: 'cn' | 'west'; disabled?: boolean}) {
  const rs = ROUTES.filter(inWorld(origin));
  const on = rs.filter((r) => cfg.offered.includes(r.id));
  const groupRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (groupRef.current) groupRef.current.indeterminate = on.length > 0 && on.length < rs.length; });
  const toggle = (id: RouteId, v: boolean) => {
    const offered = v ? [...cfg.offered, id] : cfg.offered.filter((x) => x !== id);
    set({offered, suggested: offered.includes(cfg.suggested) ? cfg.suggested : (offered[0] ?? cfg.suggested)});
  };
  const name = origin === 'cn' ? T.groupCn : T.groupWest;
  return (
    <fieldset className="mm-group" data-testid={`mm-offer-${origin}`} disabled={disabled}>
      <legend className="mm-group-head">
        <label className="mm-check"><input ref={groupRef} type="checkbox" data-testid={`mm-group-${origin}`} aria-label={T.offerGroup(name)} checked={on.length === rs.length}
          onChange={(e) => { const offered = e.target.checked ? [...new Set([...cfg.offered, ...rs.map((r) => r.id)])] : cfg.offered.filter((id) => !rs.some((r) => r.id === id)); set({offered, suggested: offered.includes(cfg.suggested) ? cfg.suggested : (offered[0] ?? cfg.suggested)}); }} />
          <strong>{name}</strong><span className="ob-muted">{on.length}/{rs.length}</span></label>
      </legend>
      {origin === 'cn' ? (
        <div className="mm-field mm-indent">
          <span className="mm-field-l">{T.cnAccounts}</span>
          <Segmented data-testid="mm-cn-region" label={T.cnAccounts} size="row" value={cfg.region}
            onChange={(region) => set(region === 'cn' ? {region, offered: cfg.offered.filter((id) => !route(id).us), suggested: route(cfg.suggested).us ? 'glm-plan' : cfg.suggested} : {region})}
            options={[{id: 'global', label: T.regions.global}, {id: 'cn', label: T.regions.cn}]} />
          <span className="ob-muted">{T.cnAccountsDesc}</span>
        </div>
      ) : null}
      <ul className="mm-offer-rows">
        {rs.map((r) => (
          <li key={r.id} className="mm-offer-row" data-testid={`mm-offer-row-${r.id}`}>
            <label className="mm-check"><input type="checkbox" aria-label={T.offerRoute(r.name)} checked={cfg.offered.includes(r.id)} onChange={(e) => toggle(r.id, e.target.checked)} />
              <LetterMark mark={r.mark} tone={r.tone} small />
              <span className="mm-offer-name"><strong>{optionName(r)}</strong><span className="ob-muted">{r.how === 'key' ? T.bills(r.billedBy) : r.how === 'plan' ? T.planBadge : T.inPlan}</span></span></label>
            {cfg.way === 'default' && cfg.offered.includes(r.id) ? (
              <label className="mm-suggest"><input type="radio" name="mm-suggest" aria-label={T.suggestRoute(r.name)} checked={cfg.suggested === r.id} onChange={() => set({suggested: r.id})} />{T.suggest}</label>
            ) : null}
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function aiSettings(d: number, cfg: Cfg, set: (c: Partial<Cfg>) => void): {body: ReactNode; hint: string} {
  const cn = cfg.region === 'cn';
  const sk = cfg.siteKey && route(cfg.siteKey.route);
  const keyEffect = cfg.way === 'key' ? (sk ? T.effect.key(sk.name) : T.effect.untilStored) : undefined;
  const keyHint = sk ? T.routeHint.key(sk.name) : T.routeHint.all(0);
  if (d === 0) {
    const world: World = cn ? 'cn' : cfg.world;
    const rs = ROUTES.filter(inWorld(world));
    const worldName = T.worlds[world];
    const sugg = rs.find((r) => r.id === cfg.suggested) ?? rs[0];
    return {
      hint: cfg.way === 'key' ? keyHint : cfg.way === 'default' ? T.routeHint.default(optionName(sugg)) : world === 'both' ? T.routeHint.all(rs.length) : T.routeHint.world(worldName),
      body: <>
        <LocationField cfg={cfg} set={set} desc={T.locationDesc} />
        <div className="mm-field">
          <p className="ob-lbl">{T.models}</p>
          <Segmented data-testid="mm-world" label={T.models} size="row" value={world}
            onChange={(w) => { const next = ROUTES.filter(inWorld(w)); set({world: w, suggested: next.some((r) => r.id === cfg.suggested) ? cfg.suggested : next[0].id, ...(cfg.siteKey && !next.some((r) => r.id === cfg.siteKey!.route) ? {siteKey: undefined, way: 'all' as Way} : {})}); }}
            options={(['cn', 'west', 'both'] as World[]).map((id) => ({id, label: T.worlds[id], isDisabled: cn && id !== 'cn'}))} />
          <p className="ob-muted">{cn ? T.worldLocked : T.worldDesc[world]}</p>
        </div>
        <WayField cfg={cfg} set={set} ways={['all', 'default', 'key']} />
        {cfg.way === 'default' ? <DefaultRadios cfg={{...cfg, suggested: sugg.id}} set={set} routes={rs} /> : null}
        {cfg.way === 'key' ? <SiteKeyField cfg={cfg} set={set} routes={rs.filter(sharable)} limit={world === 'both' ? undefined : `${T.keyAny} ${T.keyWorld(worldName)}`} /> : null}
        <Effect>{keyEffect ?? (cfg.way === 'default' ? T.effect.one(optionName(sugg)) : world === 'both' ? T.effect.all(rs.length) : T.effect.allWorld(worldName, rs.length))}</Effect>
      </>,
    };
  }
  if (d === 1) {
    const offered = ROUTES.filter((r) => cfg.offered.includes(r.id) && !(cn && r.us));
    const sugg = offered.find((r) => r.id === cfg.suggested);
    return {
      hint: cfg.way === 'key' ? keyHint : cfg.way === 'default' && sugg ? T.routeHint.default(optionName(sugg)) : T.routeHint.all(offered.length),
      body: <>
        <WayField cfg={cfg} set={set} ways={['all', 'default', 'key']} />
        {cfg.way !== 'key' ? <>
          <OfferGroup cfg={cfg} set={set} origin="cn" />
          {cn ? <Fold testId="mm-admin-fold" label={T.foldLabelNames(ROUTES.filter((r) => r.us).map((r) => r.name))}><OfferGroup cfg={cfg} set={set} origin="west" disabled /></Fold>
            : <OfferGroup cfg={cfg} set={set} origin="west" />}
        </> : <SiteKeyField cfg={cfg} set={set} routes={ordered(ROUTES.filter(sharable).filter((r) => !(cn && r.us)), cn)} />}
        <Effect>{keyEffect ?? (!offered.length ? T.effect.none : cfg.way === 'default' && sugg ? T.effect.one(optionName(sugg)) : cn ? T.effect.allChina(offered.length) : T.effect.all(offered.length))}</Effect>
      </>,
    };
  }
  if (d === 2) {
    const here = ordered(ROUTES.filter((r) => !(cn && r.us)), cn);
    const away = cn ? ROUTES.filter((r) => r.us) : [];
    const sugg = here.find((r) => r.id === cfg.suggested) ?? here[0];
    return {
      hint: cfg.way === 'key' ? keyHint : cfg.way === 'default' ? T.routeHint.default(optionName(sugg)) : T.routeHint.all(here.length),
      body: <>
        <LocationField cfg={cfg} set={set} desc={T.locationServer} />
        <WayField cfg={cfg} set={set} ways={['all', 'default', 'key']} />
        {cfg.way === 'default' ? <DefaultRadios cfg={{...cfg, suggested: sugg.id}} set={set} routes={here} away={away} /> : null}
        {cfg.way === 'key' ? <SiteKeyField cfg={cfg} set={set} routes={here.filter(sharable)} /> : null}
        <Effect>{keyEffect ?? (cfg.way === 'default' ? T.effect.one(optionName(sugg)) : cn ? T.effect.allChina(here.length) : T.effect.allEurope(here.length))}</Effect>
      </>,
    };
  }
  const way: Way = cfg.way === 'default' ? 'all' : cfg.way;
  return {
    hint: way === 'key' ? keyHint : cn ? T.routeHint.world(T.worlds.cn) : T.routeHint.choose,
    body: <>
      <LocationField cfg={cfg} set={set} desc={T.locationServer} />
      <WayField cfg={{...cfg, way}} set={set} ways={['all', 'key']} />
      {way === 'key' ? <SiteKeyField cfg={cfg} set={set} routes={ordered(ROUTES.filter(sharable).filter((r) => !(cn && r.us)), cn)} /> : null}
      <Effect>{keyEffect ?? (cn ? T.effect.chooseChina : T.effect.choose)}</Effect>
    </>,
  };
}

function AdminView({d, cfg, set}: {d: number; cfg: Cfg; set: (c: Partial<Cfg>) => void}) {
  const {body, hint} = aiSettings(d, cfg, set);
  const skipped = cfg.way === 'key' && !!cfg.siteKey;
  const steps: [string, string, boolean][] = [
    ['github', T.hints.github, true], ['repositories', T.hints.repositories, true], ['ai', hint, !skipped], ['instructions', T.hints.instructions, true],
  ];
  let n = 0;
  return (
    <div className="mm-admin" data-testid="mm-admin" data-direction={d}>
      <p className="mm-crumb">{T.adminCrumb}</p>
      <h1 className="mm-admin-h">{T.adminTitle}</h1>
      <div className="ob-page" data-testid="onboarding-settings">
        <div className="ob-head"><p className="ob-lede">{T.lede}</p></div>
        <div className="ob-layout">
          <Surface pad="row" divided className="s-card ob-listcol">
            <p className="ob-eyebrow">{T.route}</p>
            <ol className="ob-steplist" aria-label={T.routeSteps}>
              {steps.map(([id, h, counted]) => {
                if (counted) n += 1;
                return (
                  <li key={id} className={counted ? undefined : 'ob-skipped'}>
                    <button type="button" data-testid={`onboarding-route-${id}`} aria-current={id === 'ai' ? 'step' : undefined} onClick={() => id !== 'ai' && toastSink(T.notInRound)}>
                      <span className="ob-num" aria-hidden="true">{counted ? n : '–'}</span>
                      <span className="ob-txt"><strong>{T.steps[id as keyof typeof T.steps]}</strong><small data-testid={`onboarding-route-${id}-hint`}>{h}</small></span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </Surface>
          <Surface className="s-card ob-cfg-card">
            <section className="ob-config" data-step="ai" aria-label={T.steps.ai}>
              <p className="ob-eyebrow">{T.yourSettings}</p>
              <h3>{T.steps.ai}</h3>
              {body}
              <p className="ob-muted">{T.addLater}</p>
            </section>
          </Surface>
        </div>
      </div>
    </div>
  );
}

// ---------- Review chrome ----------
const current = {
  s: (SCENARIOS as readonly string[]).includes(params.get('s') ?? '') ? (params.get('s') as Scenario) : 'kiina',
  w: (VIEWS as readonly string[]).includes(params.get('w') ?? '') ? (params.get('w') as View) : 'yllapito',
};

function App({direction}: {direction: number}) {
  const [s, setS] = useState<Scenario>(current.s);
  const [w, setW] = useState<View>(current.w);
  const [cfg, setCfg] = useState<Cfg>(() => initial(direction, current.s));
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
  const scenario = (next: Scenario) => { setS(next); setCfg(initial(direction, next)); setGeneration((g) => g + 1); };
  const relaunchTheme = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set('theme', value); p.set('v', String(direction + 1)); p.set('s', s); p.set('w', w);
    location.search = p.toString();
  };
  const set = (c: Partial<Cfg>) => setCfg((x) => ({...x, ...c}));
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
      <div className="mm-stage">
        {w === 'yllapito' ? <AdminView key={generation} d={direction} cfg={cfg} set={set} /> : <PersonView key={`${generation}-${JSON.stringify(cfg)}`} d={direction} cfg={cfg} />}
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
