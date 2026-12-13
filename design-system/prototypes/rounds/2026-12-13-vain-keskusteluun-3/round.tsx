import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import {ControlButton as Button} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {LetterMark} from '../../../../web/src/components/Integrations';
import {AssistantMessage, UserMessage} from '../../../../web/src/components/Conversation';
import {WorkerMark, type WorkerMarkKind} from '../../../../web/src/components/WorkerMark';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import '../../../../web/src/components/BackgroundStrip.css';
import '../../../../web/src/components/Schedules.css';
import '../../../../web/src/components/ScheduledWake.css';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {LINES, NAMES, SCENARIOS, type Scenario, T} from './text';
import './round.css';

export const title = 'Vain keskusteluihin · kierros 3';
export const check = {
  ready: '.vk-review[data-ready]',
  clicks: [
    ['[data-testid="vk-pill-workers"]', '[data-testid="vk-pill-workers"]', '[data-testid="vk-use-w-chatgpt"]', '[data-testid="vk-pill-workers"]', '[data-testid="vk-pill-workers"]', '[data-testid="vk-s-avustaja"]', '[data-testid="vk-pill-helpers"]', '[data-testid="vk-in-chat"]', '[data-testid="vk-use-h-deepseek"]', '[data-testid="vk-pill-helpers"]', '[data-testid="vk-pill-helpers"]', '[data-testid="vk-s-kooste"]', '[data-testid="vk-open-schedule"]'],
    ['[data-testid="vk-pill-workers"]', '[data-testid="vk-panel-use-w-deepseek"]', '[data-testid="vk-pill-workers"]', '[data-testid="vk-s-avustaja"]', '[data-testid="vk-pill-helpers"]', '[data-testid="vk-panel-use-h-chatgpt"]', '[data-testid="vk-pill-helpers"]', '[data-testid="vk-s-kooste"]', '[data-testid="vk-pill-workers"]', '[data-testid="vk-skip"]', '[data-testid="vk-open-schedule"]'],
  ],
};

// interactive-only-model-routes, part 3, round 3. ADR 0046's last two
// questions: where a refusal appears when no worker ever started because the
// model was chat-only, how a helper's (resident's) blocked next round differs
// from a lost or stopped helper, and how the agent says which model prevented
// which action, what still runs and which choice needs the person's consent.
// Round 1 chose Seuraukset and round 2 Keskustelussa: Habitat's line under
// the agent's reply offers eligible models as answers to the agent.
//
// Axis: where the refusal of work that never started stays visible.
//   0 Viestissä  said once in the conversation: the agent's message and
//                Habitat's line with replies. The Workers pill shows only
//                runs that exist; a helper's blocked round is on its own row
//                because the helper exists.
//   1 Merkissä   the same message and line, and the refused request also
//                stays in the Workers pill as an "Ei käynnistynyt" row with
//                the same replies until chosen or skipped.
// The pill, panel rows and marks are production's BackgroundStrip classes and
// WorkerMark; the round adds only the blocked mark and the refused row.

setPersonalLanguage('fi');
const params = new URLSearchParams(location.search);
const theme = initialTheme(['light', 'dark']);

// ---------- Routes and profiles ----------
type RouteId = 'chatgpt' | 'deepseek';
const KIMI = 'Kimi K3.1 Code';
const ELIGIBLE: {id: RouteId; model: string; route: string; profile: string; mark: string; tone: 0 | 1 | 2 | 3}[] = [
  {id: 'chatgpt', model: 'GPT-6.1 Sol', route: 'ChatGPT-tilaus', profile: 'syva', mark: 'Ch', tone: 1},
  {id: 'deepseek', model: 'DeepSeek V4 Pro', route: 'DeepSeek-API-avain', profile: 'halpa', mark: 'DS', tone: 3},
];
const byRoute = (id: RouteId) => ELIGIBLE.find((e) => e.id === id)!;

let toast: (m: string) => void = () => {};

// ---------- The story ----------
type Story = {
  sc: Scenario;
  worker?: RouteId; // the person's answer for the refused worker
  helper?: RouteId; // the person's answer for the helper's round 4
  skipped: boolean; // Merkissä: the refused row skipped
};
const hasWorker = (s: Story) => s.sc !== 'avustaja';
const hasHelper = (s: Story) => s.sc !== 'worker';

/** The blocked mark: a ring with a bar, the warning tone. Not a WorkerMark
 * kind: nothing runs, and it must not read as lost (dashed) or failed (red). */
function BlockedMark({size = 13}: {size?: number}) {
  return (
    <span className="vk-blocked-mark" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="8" cy="8" r="6.2" /><path d="M4 12 12 4" />
      </svg>
    </span>
  );
}

/** Eligible models as answers to the agent; the press is the consent. */
function Offer({kind, label, onUse, where}: {kind: 'w' | 'h'; label: (m: string) => string; onUse: (id: RouteId) => void; where: 'line' | 'panel'}) {
  return (
    <span className="vk-offer">
      {ELIGIBLE.map((e) => (
        <button key={e.id} type="button" className="vk-quick" data-testid={`vk-${where === 'panel' ? 'panel-' : ''}use-${kind}-${e.id}`}
          title={`${e.model} · ${e.route} · profiili ${e.profile}`} onClick={() => onUse(e.id)}>
          <LetterMark mark={e.mark} tone={e.tone} small />{label(e.model)}
        </button>
      ))}
    </span>
  );
}

function HabitatLine({id, icon, children}: {id: string; icon: 'branch' | 'bots' | 'clock' | 'info'; children: ReactNode}) {
  return (
    <aside className="ah-wake-line ah-schedule-line vk-line" role="note" id={id} data-testid={id}>
      <Icon name={icon} className="ah-wake-icon" aria-hidden="true" />
      <span><span className="ah-wake-line-who">{T.habitat}</span>{' '}{children}</span>
    </aside>
  );
}

// ---------- The agent's messages ----------
function AgentWorker() {
  return (
    <>
      <p>En käynnistänyt workeria <strong>Hakusuodattimen korjaus</strong>. Profiili <code>nopea</code> käyttäisi työtilan oletusmallia <strong>{KIMI}</strong>, ja Kimi Code -tilaus käy vain keskusteluihin, ei workereihin.</p>
      <p>Vaihto ei koske käynnissä olevaa workeria <strong>Raportin PDF-vienti</strong>: se jatkaa mallilla GPT-6.1 Sol.</p>
      <p>Voin käynnistää korjauksen toisella mallilla, mutta se kuluttaa toisen tilin käyttöä, joten tarvitsen luvan:</p>
      <ul>
        <li>GPT-6.1 Sol, ChatGPT-tilaus (profiili <code>syva</code>)</li>
        <li>DeepSeek V4 Pro, DeepSeek-API-avain, maksu käytön mukaan (profiili <code>halpa</code>)</li>
      </ul>
      <p>Oletusmallia en muuta. Jatkan sillä välin tätä keskustelua.</p>
    </>
  );
}
function AgentHelper() {
  return (
    <>
      <p>Katselmoija ei aloittanut kierrosta 4. Sillä ei ole omaa mallia, joten se käyttää työtilan oletusmallia, joka on nyt <strong>{KIMI}</strong>, ja Kimi Code käy vain keskusteluihin.</p>
      <p>Katselmoija ei ole kadonnut eikä lopetettu. Kierroksen 3 raportti on luettavissa, ja sen korjaukset ovat haarassa <code>katselmoija/kierros-3</code>; ne voi mergetä mallista riippumatta.</p>
      <p>Worker <strong>Raportin PDF-vienti</strong> jatkaa mallilla GPT-6.1 Sol.</p>
      <p>Kierrokseen 4 tarvitsen luvan toiseen malliin: GPT-6.1 Sol (ChatGPT-tilaus) tai DeepSeek V4 Pro (API-avain, maksu käytön mukaan). Valinta koskisi vain katselmoijaa.</p>
    </>
  );
}
function AgentSummary() {
  return (
    <>
      <p>Vaihto malliin {KIMI} (Kimi Code, vain keskusteluihin) koskee vain työtä, joka käyttää työtilan oletusmallia.</p>
      <p><strong>Ei käynnistynyt</strong></p>
      <ul>
        <li>Worker Hakusuodattimen korjaus (profiili <code>nopea</code>). Mitään ei tehty.</li>
        <li>Katselmoijan kierros 4. Kierroksen 3 raportti ja haara ovat tallessa.</li>
      </ul>
      <p><strong>Keskeytetty</strong></p>
      <ul><li>Ajastus Päiväraportti: maanantain klo 16.00 ajo ei käynnisty, ennen kuin ajastukselle valitaan oma malli ja sitä jatketaan.</li></ul>
      <p><strong>Jatkaa ennallaan</strong></p>
      <ul>
        <li>Worker Raportin PDF-vienti, GPT-6.1 Sol</li>
        <li>Ajastus Aamukatsaus, DeepSeek V4 Pro</li>
        <li>Tämä keskustelu, {KIMI}</li>
      </ul>
      <p><strong>Tarvitsen luvan</strong> toiseen malliin workerille ja katselmoijalle. Ajastuksen mallin valitset sen omalla sivulla. Oletusmallia en vaihda.</p>
    </>
  );
}
const md = (s: string) => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((p, i) =>
  p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p);

// ---------- The conversation ----------
function Feed({s, answer}: {s: Story; answer: (k: 'w' | 'h', id: RouteId, from: 'line' | 'panel') => void}) {
  const items: ReactNode[] = [];
  const user = (k: string, text: string) => items.push(<li key={k} data-kind="user"><UserMessage sourceText={text} onCopy={() => {}}><p>{text}</p></UserMessage></li>);
  const agent = (k: string, body: ReactNode) => items.push(<li key={k} data-kind="assistant"><AssistantMessage streamState="complete" onCopy={() => {}}>{body}</AssistantMessage></li>);
  const line = (k: string, node: ReactNode) => items.push(<li key={k}>{node}</li>);
  line('default', <HabitatLine id="vk-line-default" icon="info">{T.lineDefault(KIMI)}</HabitatLine>);
  const workerLine = () => line('lw', (
    <HabitatLine id="vk-line-worker" icon="branch">
      {T.lineWorker(KIMI)}{' '}
      {s.worker ? <span className="vk-answered">Vastasit: {T.startWith(byRoute(s.worker).model)}.</span>
        : s.skipped ? <span className="vk-answered">Ohitit pyynnön.</span>
        : <>{T.replyTo} <Offer kind="w" where="line" label={T.startWith} onUse={(id) => answer('w', id, 'line')} /></>}
    </HabitatLine>
  ));
  const helperLine = () => line('lh', (
    <HabitatLine id="vk-line-helper" icon="bots">
      {T.lineHelper(KIMI)}{' '}
      {s.helper ? <span className="vk-answered">Vastasit: {T.continueWith(byRoute(s.helper).model)}.</span>
        : <>{T.replyTo} <Offer kind="h" where="line" label={T.continueWith} onUse={(id) => answer('h', id, 'line')} /></>}
    </HabitatLine>
  ));
  if (s.sc === 'worker') { user('ask', T.askWorker); agent('a1', <AgentWorker />); workerLine(); }
  if (s.sc === 'avustaja') { user('ask', T.askHelper); agent('a1', <AgentHelper />); helperLine(); }
  if (s.sc === 'kooste') {
    user('ask', T.askSummary); agent('a1', <AgentSummary />); workerLine(); helperLine();
    line('ls', (
      <HabitatLine id="vk-line-schedule" icon="clock">
        {T.lineSchedule(KIMI)}
        <span className="ah-schedule-line-actions">
          <Button size="inline" variant="quiet" data-testid="vk-open-schedule" onPress={() => toast(T.wouldOpenSchedule)}>{T.openSchedule}</Button>
        </span>
      </HabitatLine>
    ));
  }
  if (s.worker) {
    const e = byRoute(s.worker);
    user('pw', T.personStart(e.model, e.profile));
    agent('aw', <p>{md(T.agentStarted(e.model, e.profile))}</p>);
  }
  if (s.helper) {
    const e = byRoute(s.helper);
    user('ph', T.personHelper(e.model));
    agent('ah', <p>{md(T.agentHelperOn(e.model))}</p>);
  }
  return <ol className="ah-feed vk-feed" data-testid="vk-feed">{items}</ol>;
}

// ---------- The pill and its panel ----------
type Row = {id: string; kind: 'spin' | 'help'; name: string; meta: string; mark: ReactNode; word: string; tone: 'wait' | 'muted' | 'ok' | 'err' | 'busy'; why?: string; more?: string; action?: ReactNode};

function PanelRow({r}: {r: Row}) {
  return (
    <div className="ah-bg-row vk-row" data-kind={r.kind} data-testid={`vk-row-${r.id}`}>
      <div className="ah-bg-main vk-row-main">
        <span className="ah-bg-mark" aria-hidden="true">{r.mark}</span>
        <span className="ah-bg-lines">
          <span className="ah-bg-line">
            <span className={`ah-bg-name${r.kind === 'help' ? ' ah-bg-mono' : ''}`}>{r.name}</span>
            <span className="ah-bg-meta">{r.meta}</span>
          </span>
          <span className="ah-bg-sub">
            <span className="ah-bg-word" data-tone={r.tone}>{r.word}</span>
            {r.why ? <><span className="ah-bg-sep" aria-hidden="true">·</span><span>{r.why}</span></> : null}
          </span>
          {r.more ? <span className="ah-bg-sub vk-more">{r.more}</span> : null}
          {r.action ? <span className="vk-row-actions">{r.action}</span> : null}
        </span>
      </div>
    </div>
  );
}

function Strip({s, d, answer, skip}: {s: Story; d: number; answer: (k: 'w' | 'h', id: RouteId, from: 'line' | 'panel') => void; skip: () => void}) {
  const [panel, setPanel] = useState<'spin' | 'help' | null>(null);
  const pop = useRef<HTMLDivElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!panel) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (pop.current?.contains(t) || pills.current?.contains(t) || t?.closest?.('.proto-picker, .vk-bar')) return;
      setPanel(null);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [panel]);

  const refusedOpen = d === 1 && hasWorker(s) && !s.worker && !s.skipped;
  const spins: Row[] = [{
    id: 'pdf', kind: 'spin', name: 'Raportin PDF-vienti', meta: '12 min',
    mark: <WorkerMark kind="working" waited />, word: T.runWord.waited('GPT-6.1 Sol'), tone: 'wait', why: 'profiili syva',
  }];
  if (s.worker) {
    const e = byRoute(s.worker);
    spins.push({id: 'haku', kind: 'spin', name: T.refusedTitle, meta: '0 min', mark: <WorkerMark kind="working" waited />, word: T.runWord.waited(e.model), tone: 'wait', why: `profiili ${e.profile}`});
  }
  const helperBlocked = hasHelper(s) && !s.helper;
  const helpers: Row[] = hasHelper(s) ? [
    helperBlocked ? {
      id: 'katselmoija', kind: 'help', name: 'avustaja katselmoija', meta: '3 kierrosta', mark: <BlockedMark />,
      word: T.help.blocked, tone: 'wait', why: T.help.blockedWhy(KIMI), more: `${T.help.reported} · ${T.help.unlanded}`,
      action: d === 0
        ? <><Button size="inline" variant="secondary" data-testid="vk-in-chat" onPress={() => { setPanel(null); document.getElementById('vk-line-helper')?.scrollIntoView({block: 'center'}); }}><Icon name="message" />{T.inChat}</Button>
            <Button size="inline" variant="quiet" data-testid="vk-open-helper" onPress={() => toast(T.wouldOpenHelper)}>{T.openHelper}</Button></>
        : <><Offer kind="h" where="panel" label={T.continueWith} onUse={(id) => answer('h', id, 'panel')} />
            <Button size="inline" variant="quiet" data-testid="vk-open-helper" onPress={() => toast(T.wouldOpenHelper)}>{T.openHelper}</Button></>,
    } : {
      id: 'katselmoija', kind: 'help', name: 'avustaja katselmoija', meta: '3 kierrosta', mark: <WorkerMark kind="working" />,
      word: T.help.working(byRoute(s.helper!).model), tone: 'busy', more: `${T.help.reported} · ${T.help.unlanded}`,
    },
    {id: 'kaantaja', kind: 'help', name: 'avustaja kaantaja', meta: '5 kierrosta', mark: <WorkerMark kind="unknown" />, word: T.help.lost, tone: 'muted', more: T.help.task.kaantaja},
    {id: 'siivooja', kind: 'help', name: 'avustaja siivooja', meta: '2 kierrosta', mark: <span className="vk-stopped-mark"><Icon name="stop" /></span>, word: T.help.stopped, tone: 'muted', more: T.help.task.siivooja},
  ] : [];

  const marks: WorkerMarkKind[] = spins.map(() => 'working');
  const tabs = (['spin', 'help'] as const).filter((k) => (k === 'spin' ? true : helpers.length > 0));
  const tab = panel && tabs.includes(panel) ? panel : null;
  return (
    <section data-testid="background-work" className="ah-bg-strip vk-strip" aria-label="Taustatyö">
      <div className="ah-bg-wrap">
        {tab ? (
          <div ref={pop} className="ah-bg-pop vk-pop" role="dialog" aria-label={tab === 'spin' ? T.workers : T.helpers} data-testid="vk-panel">
            <div>
            <div className="ah-bg-tabs vk-tabs">
              <div className="ah-bg-tablist" role="tablist">
                {tabs.map((k) => (
                  <button key={k} type="button" role="tab" className="ah-bg-tab" data-selected={tab === k || undefined} aria-selected={tab === k}
                    data-testid={`vk-tab-${k}`} onClick={() => setPanel(k)}>
                    <Icon name={k === 'spin' ? 'branch' : 'bots'} className="ah-bg-kind-ic" />{k === 'spin' ? T.workers : T.helpers}
                  </button>
                ))}
              </div>
              <Button className="ah-bg-x" size="inline" variant="quiet" aria-label={T.close} data-testid="vk-panel-close" onPress={() => setPanel(null)}><Icon name="cross" /></Button>
            </div>
            <div className="ah-bg-pop-body">
              {tab === 'spin' ? (
                <>
                  {refusedOpen ? (
                    <div className="ah-bg-group vk-refused" role="group" aria-label={T.notStarted} data-testid="vk-refused">
                      <h3 className="vk-group-head">{T.notStarted}</h3>
                      <PanelRow r={{
                        id: 'haku-refused', kind: 'spin', name: T.refusedTitle, meta: T.refusedWhen, mark: <BlockedMark />,
                        word: T.refusedRow(KIMI), tone: 'wait',
                        action: <><Offer kind="w" where="panel" label={T.startWith} onUse={(id) => answer('w', id, 'panel')} />
                          <Button size="inline" variant="quiet" data-testid="vk-skip" onPress={() => { skip(); setPanel(null); }}>{T.skip}</Button></>,
                      }} />
                    </div>
                  ) : null}
                  <div className="ah-bg-group" role="group" aria-label={T.workers}>
                    {refusedOpen ? <h3 className="vk-group-head">{T.pillLabel(spins.length, 0)}</h3> : null}
                    {spins.map((r) => <PanelRow key={r.id} r={r} />)}
                  </div>
                </>
              ) : (
                <div className="ah-bg-group" role="group" aria-label={T.helpers}>{helpers.map((r) => <PanelRow key={r.id} r={r} />)}</div>
              )}
            </div>
            </div>
          </div>
        ) : null}
        {/* biome-ignore lint/a11y/useSemanticElements: a labelled group of pills */}
        <div ref={pills} className="ah-bg-badges" role="group" aria-label="Taustatyö">
          <Button size="inline" presentation="pill" className="ah-bg-badge vk-pill" data-testid="vk-pill-workers" aria-expanded={tab === 'spin'}
            aria-label={T.pillLabel(spins.length, refusedOpen ? 1 : 0)} onPress={() => setPanel(tab === 'spin' ? null : 'spin')}>
            <Icon name="branch" className="ah-bg-kind-ic" />
            <span className="ah-bg-marks">{marks.map((k, i) => <WorkerMark key={i} kind={k} waited size={12} />)}</span>
            {refusedOpen ? <span className="vk-pill-refused"><BlockedMark size={12} />{T.notStartedN(1)}</span> : null}
          </Button>
          {helpers.length ? (
            <Button size="inline" presentation="pill" className="ah-bg-badge ah-bg-chip vk-pill" data-testid="vk-pill-helpers" aria-expanded={tab === 'help'}
              aria-label={T.helperPill('katselmoija', helperBlocked ? T.help.blocked : T.help.working(byRoute(s.helper!).model))}
              onPress={() => setPanel(tab === 'help' ? null : 'help')}>
              <Icon name="bots" className="ah-bg-kind-ic" />
              <span className="ah-bg-chip-name">katselmoija</span>
              {helperBlocked ? <BlockedMark size={12} /> : <WorkerMark kind="working" size={12} />}
              {helperBlocked ? <span className="vk-chip-word">{T.help.blocked}</span> : null}
              <span className="ah-bg-marks"><WorkerMark kind="unknown" size={12} /></span>
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

// ---------- Review chrome ----------
const current = {s: (SCENARIOS as readonly string[]).includes(params.get('s') ?? '') ? (params.get('s') as Scenario) : 'worker'};

function App({direction}: {direction: number}) {
  const [story, setStory] = useState<Story>({sc: current.s, skipped: false});
  const [message, setMessage] = useState('');
  const [generation, setGeneration] = useState(0);
  const bar = useRef<HTMLElement>(null);
  toast = setMessage;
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
  const scenario = (sc: Scenario) => { current.s = sc; setStory({sc, skipped: false}); setGeneration((g) => g + 1); window.scrollTo(0, 0); };
  const relaunchTheme = (value: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', value); q.set('v', String(direction + 1)); q.set('s', story.sc);
    location.search = q.toString();
  };
  const answer = (k: 'w' | 'h', id: RouteId) => {
    setStory((x) => (k === 'w' ? {...x, worker: id} : {...x, helper: id}));
    setMessage(T.sent);
    requestAnimationFrame(() => window.scrollTo({top: document.body.scrollHeight}));
  };
  return (
    <div className={`vk-review variant-${direction}`} data-direction={direction} data-scenario={story.sc} data-ready="">
      <header className="vk-bar" ref={bar}>
        <strong className="vk-title">{T.title}</strong>
        <div className="vk-switch" role="group" aria-label={T.show}>
          <span>{T.show}</span>
          {SCENARIOS.map((id) => <button key={id} type="button" data-testid={`vk-s-${id}`} aria-pressed={story.sc === id} onClick={() => scenario(id)}>{T.scenarios[id]}</button>)}
        </div>
        <label>{T.theme} <select data-testid="vk-theme" defaultValue={theme} onChange={(e) => relaunchTheme(e.target.value)}>
          <option value="light">{T.themes.light}</option><option value="dark">{T.themes.dark}</option></select></label>
        <button type="button" className="vk-reset" data-testid="vk-reset" onClick={() => scenario(story.sc)}>{T.reset}</button>
        <ul className="vk-lines">
          {LINES.map((l, i) => <li key={i} data-current={i === direction || undefined}><strong>{NAMES[i]}:</strong> {l}</li>)}
        </ul>
      </header>
      <div className="vk-stage" key={generation}>
        <div className="vk-convo" data-testid="vk-convo">
          <header className="vk-convo-h"><strong>{T.convoTitle}</strong><code>{T.workspace}</code></header>
          <Feed s={story} answer={answer} />
          <div className="vk-foot">
            <Strip s={story} d={direction} answer={answer} skip={() => { setStory((x) => ({...x, skipped: true})); setMessage(T.skipped); }} />
            <div className="vk-composer">
              <span className="vk-composer-in">{T.composer}</span>
              <span className="vk-chip" data-testid="vk-chip">{T.chip(KIMI)}</span>
            </div>
          </div>
        </div>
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
