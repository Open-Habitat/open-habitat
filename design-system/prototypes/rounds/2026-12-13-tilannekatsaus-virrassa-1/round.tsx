import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import type {Recap} from '../../../../web/src/app/conversations';
import {AgentTurn, ThinkingRow, type TurnStep} from '../../../../web/src/components/AgentTurn';
import {BashToolCard} from '../../../../web/src/components/BashToolCard';
import {AssistantMessage, Composer, ConversationTimeline, ToolRow, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Icon} from '../../../../web/src/components/Icon';
import {Markdown} from '../../../../web/src/components/Markdown';
import {RecapCard, relativeRecapAge} from '../../../../web/src/components/RecapCard';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {AWAY, BEFORE, DIFFERS, DIRECTIONS, FULL, type Item, LATER, type Phase, PHASES, RECAP_1, RECAP_2, RECOMMEND, type RState, RSTATES, type Scroll, SCROLLS, T, TITLE, type Work} from './text';
import './round.css';

export const title = 'Tilannekatsaus viestivirrassa · kierros 1';
export const check = {
  ready: '[data-frames-ready]',
  clicks: [
    ['[data-testid="rc-scroll-up"]', '[data-testid="rc-phase-moved"]', '[data-testid="rc-phase-newer"]', '[data-testid="rc-state-pending"]', '[data-testid="rc-state-failed"]', '[data-testid="rc-closed"]'],
    ['[data-testid="rc-scroll-end"]', '[data-testid="rc-phase-moved"]', '[data-testid="rc-phase-newer"]', '[data-testid="rc-state-pending"]', '[data-testid="rc-state-failed"]', '[data-testid="rc-closed"]'],
    ['[data-testid="rc-scroll-up"]', '[data-testid="rc-phase-moved"]', '[data-testid="rc-phase-newer"]', '[data-testid="rc-state-pending"]', '[data-testid="rc-state-failed"]', '[data-testid="rc-closed"]'],
  ],
};

// proto-recap-in-stream, round 1 (13.12.2026). The maintainer moved the
// Tilannekatsaus out of the header and asked for its card at the level of
// the messages: it scrolls with the stream, keeps its settings button and
// can be closed. Axis: where in the stream the card lives.
//   1 Perässä        appended after the latest message when the recap is
//                    made; opens at the end; a stale card leaves.
//   2 Lukukohdassa   at the Uutta-kun-olit-poissa divider, above what came
//                    while away; the conversation opens there.
//   3 Rivi           a one-line entry where the recap was made that
//                    expands to the card; older recaps stay as lines.
// Each window is a same-document srcdoc frame at a real width running the
// production RecapCard, ConversationTimeline (with its since-away divider),
// AgentTurn, ToolRow, BashToolCard and Composer. All content is invented.

setPersonalLanguage('fi');
const noop = () => {};
// The review's clock: 10.25 local time on 13.12.2026 (UTC+2), or 10.40 after
// the newer recap.
const NOW: Record<Phase, number> = {back: Date.UTC(2026, 11, 13, 8, 25), moved: Date.UTC(2026, 11, 13, 8, 34), newer: Date.UTC(2026, 11, 13, 8, 40)};
const at = (hhmm: string) => {
  const [h, m] = hhmm.split('.').map(Number);
  return new Date(Date.UTC(2026, 11, 13, h - 2, m)).toISOString();
};

type Sc = 'desktop' | 'phone';
type Cfg = {theme: 'light' | 'dark'; dir: number; sc: Sc; phase: Phase; rstate: RState; closed: boolean; scroll: Scroll; nonce: number};
const FRAME: Cfg | null = window.name.startsWith('rc:') ? (JSON.parse(window.name.slice(3)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const SIZE: Record<Sc, {w: number; h: number}> = {desktop: {w: 920, h: 680}, phone: {w: 390, h: 720}};

// ---------- The conversation's model ----------

type Model = {
  items: Item[];
  recap: Recap;
  /** Older recap and the message it was made through, when one exists. */
  older?: Recap;
  /** The since-away divider: first new message and how many came. */
  away?: {first: string; ids: string[]};
};

function model(phase: Phase): Model {
  if (phase === 'back') return {items: [...BEFORE, ...AWAY], recap: RECAP_1, away: {first: 'a4', ids: AWAY.map((i) => i.id)}};
  // The person replied in the same visit: the divider stays, all read.
  if (phase === 'moved') return {items: [...BEFORE, ...AWAY, ...LATER], recap: RECAP_1, away: {first: 'a4', ids: AWAY.map((i) => i.id)}};
  // They left at 10.32 and came back at 10.40: one new reply and a newer recap.
  return {items: [...BEFORE, ...AWAY, ...LATER], recap: RECAP_2, older: RECAP_1, away: {first: 'a6', ids: ['a6']}};
}
const timeOf = (items: Item[], id: string) => items.find((i) => i.id === id)?.time ?? '';
const firstSentence = (text: string) => text.split(/(?<=[.!?])\s+/)[0] ?? text;

// ---------- Messages and work ----------

function Tool({w}: {w: Work}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ah-pi-tool-use">
      <ToolRow name="bash" targetText={w.cmd} state="succeeded" statusLabel="valmis" durationText={`0:${String(w.secs).padStart(2, '0')}`} expanded={open} onToggle={() => setOpen(!open)}>
        <BashToolCard command={w.cmd} output={w.out} running={false} />
      </ToolRow>
    </div>
  );
}

function Message({item}: {item: Item}) {
  if (item.k === 'me')
    return (
      <UserMessage sourceText={item.text} onCopy={noop} time={item.time}>
        <Markdown text={item.text} />
      </UserMessage>
    );
  if (!item.work && !item.think)
    return (
      <AssistantMessage streamState="complete" time={item.time} onCopy={noop}>
        <Markdown text={item.text} />
      </AssistantMessage>
    );
  const done = Date.parse(at(item.time));
  const steps: TurnStep[] = [];
  if (item.think) steps.push({kind: 'thinking', key: 't', at: done - 60_000, node: <div className="ah-live-work"><ThinkingRow text={item.think} live={false} /></div>} as TurnStep);
  item.work?.forEach((w, i) => steps.push({kind: 'tool', key: `w${i}`, at: done - 30_000, node: <div className="ah-live-work"><Tool w={w} /></div>} as TurnStep));
  steps.push({kind: 'text', key: 'reply', text: item.text, at: done, node: <Markdown text={item.text} />} as TurnStep);
  return <AgentTurn startedAt={done - (item.work?.reduce((s, w) => s + w.secs, 0) ?? 0) * 1000 - 90_000} steps={steps} />;
}

// ---------- The recap in each direction ----------

type Ctl = {
  rstate: RState;
  now: number;
  onDismiss: () => void;
  onRefresh: () => void;
  onSettings: () => void;
};

/** The production card, unchanged. */
function Card({recap, latestAt, ctl, extra}: {recap: Recap; latestAt: string; ctl: Ctl; extra?: ReactNode}) {
  const host = useRef<HTMLDivElement>(null);
  const [heading, setHeading] = useState<Element | null>(null);
  useLayoutEffect(() => {
    setHeading(host.current?.querySelector('.ah-recap-heading') ?? null);
  });
  return (
    <div ref={host} className="rc-card" data-testid="rc-card">
      <RecapCard
        recap={ctl.rstate === 'pending' ? null : recap}
        latestAt={latestAt}
        now={ctl.now}
        pending={ctl.rstate === 'pending'}
        error={ctl.rstate === 'failed'}
        failure={ctl.rstate === 'failed' ? 'model_timeout' : undefined}
        unavailable={false}
        onRequest={ctl.onRefresh}
        onDismiss={ctl.onDismiss}
        settingsHref="#asetukset/tilannekatsaus"
        onOpenSettings={ctl.onSettings}
      />
      {extra && heading ? createPortal(extra, heading) : null}
    </div>
  );
}

/** Direction 3: the one-line entry. */
function Line({recap, latestAt, ctl, older, onExpand}: {recap: Recap; latestAt: string; ctl: Ctl; older?: boolean; onExpand: () => void}) {
  const state = older ? 'ready' : ctl.rstate;
  const age = relativeRecapAge(Date.parse(latestAt), ctl.now);
  return (
    <div className="rc-line" data-state={state} data-older={older || undefined} data-testid={older ? 'rc-line-older' : 'rc-line'}>
      <button type="button" className="rc-line-main" aria-expanded={false} onClick={state === 'ready' ? onExpand : ctl.onRefresh} disabled={state === 'pending'}>
        <Icon name="recap" />
        <strong>Tilannekatsaus</strong>
        <span className="rc-line-age">{older ? `${T.older} · ${new Date(recap.generated_at).toLocaleTimeString('fi-FI', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Helsinki'})}` : age}</span>
        <span className="rc-line-text">
          {state === 'pending' ? T.lineCreating : state === 'failed' ? `${T.lineFailed} ${T.retry}.` : firstSentence(recap.recap)}
        </span>
        {state === 'pending' ? <span className="rc-line-spin" aria-hidden="true" /> : state === 'ready' ? <Icon name="down" /> : <Icon name="refresh" />}
      </button>
      {older ? null : (
        <>
          <a className="rc-line-icon" href="#asetukset/tilannekatsaus" aria-label="Tilannekatsauksen asetukset" title="Tilannekatsauksen asetukset" onClick={(e) => { e.preventDefault(); ctl.onSettings(); }}>
            <Icon name="gear" />
          </a>
          <ControlButton className="rc-line-x" variant="quiet" size="inline" presentation="icon" aria-label="Sulje katsaus" onPress={ctl.onDismiss}>
            <Icon name="cross" />
          </ControlButton>
        </>
      )}
    </div>
  );
}

function Expandable({recap, latestAt, ctl, older}: {recap: Recap; latestAt: string; ctl: Ctl; older?: boolean}) {
  const [open, setOpen] = useState(false);
  if (!open || (!older && ctl.rstate !== 'ready')) return <Line recap={recap} latestAt={latestAt} ctl={ctl} older={older} onExpand={() => setOpen(true)} />;
  const fold = (
    <ControlButton className="rc-fold" variant="quiet" size="inline" presentation="icon" aria-label={T.fold} onPress={() => setOpen(false)}>
      <Icon name="up" />
    </ControlButton>
  );
  // An older recap is history: it opens read-only, without refresh or close.
  const ctlOpen: Ctl = older ? {...ctl, rstate: 'ready'} : ctl;
  return <Card recap={recap} latestAt={latestAt} ctl={older ? {...ctlOpen, onDismiss: () => setOpen(false)} : ctlOpen} extra={fold} />;
}

// ---------- One frame: a conversation column ----------

function Conversation({cfg}: {cfg: Cfg}) {
  const m = model(cfg.phase);
  const stream = useRef<HTMLElement | null>(null);
  const [settings, setSettings] = useState(false);
  const post = (patch: Partial<Cfg>) => parent.postMessage({rc: 'set', patch}, '*');
  const ctl: Ctl = {
    rstate: cfg.rstate,
    now: NOW[cfg.phase],
    onDismiss: () => post({closed: true}),
    onRefresh: () => post({rstate: 'pending'}),
    onSettings: () => setSettings(true),
  };
  const dir = cfg.dir;
  const latestOf = (r: Recap) => at(timeOf(m.items, r.through));

  // Where the recap rows go: after a message id, or before one.
  const after = new Map<string, ReactNode>();
  const before = new Map<string, ReactNode>();
  let awayFirst = m.away?.first;
  let dividerExtra: ReactNode = null;
  if (dir === 0) {
    // Only a current recap is shown: a message after it takes it away until
    // the next one; the older one is not drawn.
    const current = cfg.phase !== 'moved' || cfg.rstate !== 'ready';
    if (current && !cfg.closed) after.set(cfg.phase === 'moved' ? 'a6' : m.recap.through, <Card recap={m.recap} latestAt={latestOf(m.recap)} ctl={ctl} />);
  } else if (dir === 1) {
    if (m.away) {
      if (!cfg.closed) {
        before.set(m.away.first, <Card recap={m.recap} latestAt={latestOf(m.recap)} ctl={ctl} />);
        awayFirst = 'rc-recap';
      } else
        dividerExtra = (
          <ControlButton className="rc-divider-show" data-testid="rc-show" variant="quiet" size="inline" onPress={() => post({closed: false})}>
            <Icon name="recap" /> {T.showRecap}
          </ControlButton>
        );
    }
  } else {
    if (m.older) after.set(m.older.through, <Expandable key="older" recap={m.older} latestAt={latestOf(m.older)} ctl={ctl} older />);
    if (!cfg.closed) after.set(m.recap.through, <Expandable key={`cur-${m.recap.through}`} recap={m.recap} latestAt={latestOf(m.recap)} ctl={ctl} />);
  }

  const rows = m.items.flatMap((i) => {
    const out: {id: string; kind?: string; awayEntry?: string; content: ReactNode}[] = [];
    const b = before.get(i.id);
    if (b) out.push({id: 'rc-recap', kind: 'recap', awayEntry: 'rc-recap', content: b});
    out.push({id: i.id, kind: i.k === 'me' ? 'user' : 'assistant', awayEntry: m.away?.ids.includes(i.id) ? i.id : undefined, content: <div data-item={i.id}><Message item={i} /></div>});
    const a = after.get(i.id);
    if (a) out.push({id: `rc-after-${i.id}`, kind: 'recap', content: a});
    return out;
  });

  // The divider's own button (direction 2, closed), portalled into the
  // production divider.
  const [divider, setDivider] = useState<Element | null>(null);
  useLayoutEffect(() => {
    setDivider(document.querySelector('.ah-since-away-divider'));
  });

  // Scroll: the direction's opening place, the end, or up in the history.
  // biome-ignore lint/correctness/useExhaustiveDependencies: placement follows the page's controls only.
  useLayoutEffect(() => {
    const el = stream.current;
    if (!el) return;
    const place = () => {
      const top = (sel: string) => {
        const t = el.querySelector<HTMLElement>(sel);
        return t ? t.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 12 : 0;
      };
      if (cfg.scroll === 'up') el.scrollTop = top('[data-item="m2"]');
      else if (cfg.scroll === 'open' && dir === 1 && m.away) el.scrollTop = top('.ah-since-away-divider');
      else el.scrollTop = el.scrollHeight;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el.firstElementChild ?? el);
    const stop = () => ro.disconnect();
    el.addEventListener('wheel', stop, {once: true});
    el.addEventListener('touchstart', stop, {once: true});
    const timer = window.setTimeout(stop, 1500);
    return () => { ro.disconnect(); window.clearTimeout(timer); };
  }, [cfg.scroll, cfg.phase, cfg.closed, cfg.rstate, cfg.dir, cfg.nonce]);

  // The field takes the focus when a conversation opens, as in production;
  // in a review window two blinking carets would only distract.
  // Focus the reader did not ask for in this window is let go.
  useEffect(() => {
    let asked = false;
    const ask = () => { asked = true; };
    const onFocus = (e: FocusEvent) => {
      if (!asked && e.target instanceof HTMLElement && e.target.matches('textarea, input')) e.target.blur();
    };
    (document.activeElement as HTMLElement | null)?.blur?.();
    document.addEventListener('pointerdown', ask, true);
    document.addEventListener('keydown', ask, true);
    document.addEventListener('focusin', onFocus, true);
    return () => {
      document.removeEventListener('pointerdown', ask, true);
      document.removeEventListener('keydown', ask, true);
      document.removeEventListener('focusin', onFocus, true);
    };
  }, []);

  const total = m.away?.ids.length ?? 0;
  return (
    <>
    <ConversationFrame>
      <ConversationStream streamRef={(el) => { stream.current = el; }}>
        <ConversationTimeline
          state="ready"
          onJumpToLatest={noop}
          emptyLabel={null}
          items={rows}
          sinceAway={m.away ? {first: awayFirst, total, remaining: cfg.phase === 'moved' ? [] : m.away.ids, dividerSeen: true, showJump: false, jump: noop} : undefined}
        />
      </ConversationStream>
      <Composer value="" onChange={noop} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={noop} onSteer={noop} onFollowUp={noop} idlePlaceholder={T.input} />
      {dividerExtra && divider ? createPortal(dividerExtra, divider) : null}
    </ConversationFrame>
    {settings ? (
      <div className="rc-sheet" role="dialog" aria-label={T.settingsTitle} data-testid="rc-settings">
        <strong>{T.settingsTitle}</strong>
        <p>{T.settingsBody}</p>
        <dl>
          {T.settingsRows.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
        <ControlButton variant="secondary" size="inline" onPress={() => setSettings(false)}>{T.close}</ControlButton>
      </div>
    ) : null}
    </>
  );
}

function FrameApp({init}: {init: Cfg}) {
  const [cfg, setCfg] = useState(init);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.rc === 'cfg') setCfg(e.data.cfg as Cfg);
    };
    window.addEventListener('message', on);
    parent.postMessage({rc: 'ready', name: window.name}, '*');
    return () => window.removeEventListener('message', on);
  }, []);
  return (
    <MemoryRouter initialEntries={['/c/k1']}>
      <div className="rc-frame" data-dir={cfg.dir} data-sc={cfg.sc}>
        <Conversation key={`${cfg.dir}-${cfg.phase}`} cfg={cfg} />
      </div>
    </MemoryRouter>
  );
}

// ---------- The review page ----------

let SRC = '';
function frameSource(theme: string) {
  if (!SRC) {
    const css = Array.from(document.head.querySelectorAll('style')).map((s) => s.textContent).join('\n');
    SRC = `<!doctype html><html lang="fi" data-theme="__THEME__"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF_JS.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
  }
  return SRC.replace('__THEME__', theme);
}

function Frame({cfg, label}: {cfg: Cfg; label: string}) {
  const size = SIZE[cfg.sc];
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);
  const [name] = useState(() => `rc:${JSON.stringify(cfg)}`);
  const [src] = useState(() => frameSource(cfg.theme));
  useLayoutEffect(() => {
    const b = box.current;
    if (!b) return;
    const fit = () => setScale(Math.min(1, b.clientWidth / size.w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    return () => ro.disconnect();
  }, [size.w]);
  const latest = useRef(cfg);
  latest.current = cfg;
  useEffect(() => {
    el.current?.contentWindow?.postMessage({rc: 'cfg', cfg}, '*');
  }, [cfg]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.rc === 'ready' && e.data.name === name) el.current?.contentWindow?.postMessage({rc: 'cfg', cfg: latest.current}, '*');
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [name]);
  return (
    <figure className="rc-figure" data-sc={cfg.sc} data-testid={`fig-${cfg.sc}`}>
      <figcaption>{label}</figcaption>
      <div className="rc-box" ref={box} style={{height: size.h * scale + 2, maxWidth: size.w + 2}}>
        {scale ? <iframe ref={el} name={name} srcDoc={src} title={label} width={size.w} height={size.h} style={scale < 1 ? {transform: `scale(${scale})`} : undefined} /> : null}
      </div>
    </figure>
  );
}

// The picker unmounts the page between directions; the chosen state stays.
const KEEP: {phase: Phase; rstate: RState; closed: boolean; scroll: Scroll} = {phase: 'back', rstate: 'ready', closed: false, scroll: 'open'};

function Seg<V extends string>({label, value, options, onPick, id}: {label: string; value: V; options: {id: V; label: string}[]; onPick: (v: V) => void; id: string}) {
  return (
    <span className="rc-group" role="group" aria-label={label}>
      {label}{' '}
      <span className="rc-seg">
        {options.map((o) => (
          <button key={o.id} type="button" data-testid={`rc-${id}-${o.id}`} aria-pressed={value === o.id} onClick={() => onPick(o.id)}>{o.label}</button>
        ))}
      </span>
    </span>
  );
}

function ReviewApp({v}: {v: number}) {
  const [theme] = useState(() => initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [phase, setPhase] = useState<Phase>(KEEP.phase);
  const [rstate, setRstate] = useState<RState>(KEEP.rstate);
  const [closed, setClosed] = useState(KEEP.closed);
  const [scroll, setScroll] = useState<Scroll>(KEEP.scroll);
  const [nonce, setNonce] = useState(0);
  const [ready, setReady] = useState<Set<string>>(new Set());
  useEffect(() => {
    Object.assign(KEEP, {phase, rstate, closed, scroll});
  }, [phase, rstate, closed, scroll]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = 'fi';
  }, [theme]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.rc === 'ready') setReady((s) => new Set(s).add(String(e.data.name)));
      if (e.data?.rc === 'set') {
        const p = e.data.patch as Partial<Cfg>;
        if (p.closed !== undefined) setClosed(p.closed);
        if (p.rstate) setRstate(p.rstate);
      }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  // A refresh pressed in a window finishes after a moment, as a real one would.
  const pressed = useRef(false);
  useEffect(() => {
    if (rstate !== 'pending' || !pressed.current) return;
    const id = window.setTimeout(() => { pressed.current = false; setRstate('ready'); }, 1800);
    return () => window.clearTimeout(id);
  }, [rstate]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.rc === 'set' && e.data.patch?.rstate === 'pending') pressed.current = true;
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  const relaunch = (next: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', next);
    q.set('v', String(v + 1));
    location.search = q.toString();
  };
  const cfg = (sc: Sc): Cfg => ({theme, dir: v, sc, phase, rstate, closed, scroll, nonce});
  return (
    <div className="rc-review" data-direction={v} data-frames-ready={ready.size >= 2 || undefined}>
      <header className="rc-bar">
        <strong className="rc-h">{TITLE}</strong>
        <ol className="rc-differs" data-testid="differs">
          {DIRECTIONS.map((d, i) => (
            <li key={d} data-current={i === v || undefined}><strong>{d} · {FULL[i]}.</strong> {DIFFERS[i]}</li>
          ))}
        </ol>
        <div className="rc-controls">
          <Seg label={T.phase} id="phase" value={phase} options={PHASES} onPick={(p) => { setPhase(p); setClosed(false); setRstate('ready'); setNonce(nonce + 1); }} />
          <Seg label={T.state} id="state" value={rstate} options={RSTATES} onPick={(s) => { pressed.current = false; setRstate(s); }} />
          <span className="rc-group">
            <span className="rc-seg">
              <button type="button" data-testid="rc-closed" aria-pressed={closed} onClick={() => setClosed(!closed)}>{T.closed}</button>
            </span>
          </span>
          <Seg label={T.scroll} id="scroll" value={scroll} options={SCROLLS} onPick={(s) => { setScroll(s); setNonce(nonce + 1); }} />
          <label>
            {T.theme}{' '}
            <select data-testid="rc-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
        </div>
        <p className="rc-note" data-testid="phase-note">{PHASES.find((p) => p.id === phase)?.note}</p>
        <p className="rc-recommend" data-testid="recommend">{RECOMMEND}</p>
      </header>
      <main className="rc-page">
        <Frame cfg={cfg('desktop')} label={T.scenes.desktop} />
        <Frame cfg={cfg('phone')} label={T.scenes.phone} />
      </main>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
if (FRAME) {
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.lang = 'fi';
  root.render(<FrameApp init={FRAME} />);
} else {
  const params = new URLSearchParams(location.search);
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === '' ? null : view));
    },
  };
  const variants = DIRECTIONS.map((_, v) => () => <ReviewApp key={v} v={v} />);
  const picker = document.createElement('nav');
  picker.className = 'proto-picker';
  picker.setAttribute('aria-label', 'Prototype variants');
  // Every window has the composer docked at its bottom centre, where the
  // picker would cover it (PICKER.md's one allowed modification).
  picker.dataset.position = 'top';
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(DIRECTIONS.length - 1, Number(params.get('v') ?? 1) - 1 || 0));
  DIRECTIONS.forEach((n, i) => {
    const button = document.createElement('button');
    button.className = 'proto-picker-item';
    button.textContent = n;
    if (i === startAt) {
      button.setAttribute('data-active', '');
      button.setAttribute('aria-current', 'true');
    }
    picker.append(button);
  });
  document.body.append(picker);
  new Function('stage', 'variants', pickerSource)(stageSink, variants);
}
