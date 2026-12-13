import {type ReactNode, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {MemoryRouter} from 'react-router';
import pickerSource from '../../lib/picker.js?raw';
import '../../lib/picker.css';
import {initialTheme} from '../../lib/view-theme.js';
import '../../../../design-system/styles.css';
import '../../../../web/src/app.css';
import '../../../../web/src/components/components.css';
import {AgentTurn, ThinkingRow, type TurnStep} from '../../../../web/src/components/AgentTurn';
import {BashToolCard} from '../../../../web/src/components/BashToolCard';
import {ConversationTimeline, ToolRow, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {ControlButton} from '../../../../web/src/components/ControlElements';
import {Markdown} from '../../../../web/src/components/Markdown';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {setWorkPreference} from '../../../../web/src/workPreference';
import {CALLS, type Call, DECIDES, DIRECTIONS, END, FULL, JUMPS, ONE_TAP, RECOMMEND, SCENARIOS, type Scenario, T, TITLE} from './text';
import './round.css';

export const title = 'Työkortin viimeisin tuloste · kierros 1';
export const check = {
  ready: '.tk-review[data-frames-ready]',
  clicks: [
    ['[data-testid="tk-scn-silent"]', '[data-testid="tk-jump-45"]', '[data-testid="tk-work-visible"]'],
    ['[data-testid="tk-scn-progress"]', '[data-testid="tk-jump-15"]', '[data-testid="tk-work-visible"]'],
    ['[data-testid="tk-scn-silent"]', '[data-testid="tk-jump-45"]', '[data-testid="tk-scn-many"]', '[data-testid="tk-work-visible"]'],
    ['[data-testid="tk-scn-build"]', '[data-testid="tk-jump-15"]', '[data-testid="tk-work-visible"]'],
  ],
};

// tool-card-elapsed-time, prototype round 1. A running call's latest output:
// does it tell a slow call from a stuck one without making the conversation
// noisy? The axis: when and where the output shows.
//   Nykyinen        production as it is, with the elapsed time mocked in the
//                   tool row's existing duration slot (another worker builds it).
//   1 · Rivi         the running card stays one row; its latest line under it
//                    after 1.5 s; the info row carries it while work is hidden.
//   2 · Kun kestää   nothing for 10 s; then the latest line and how long ago,
//                    or "Ei tulostetta 0:35" for a silent call.
//   3 · Kurkistus    nothing inline; Tuloste on the info row (and hover on a
//                    card on desktop) shows the last five lines.
// Each window is a same-document srcdoc frame at a real width running the
// production AgentTurn, ToolRow and BashToolCard. The page owns one clock and
// posts it to the frames, so desktop and phone show the same moment. With
// reduced motion the clock starts paused at 15 s. All content is invented.

setPersonalLanguage('fi');
const noop = () => {};

type Sc = 'desktop' | 'phone';
type Work = 'hidden' | 'visible';
type Cfg = {theme: 'light' | 'dark'; dir: number; sc: Sc; scn: Scenario; work: Work; t: number};
const FRAME: Cfg | null = window.name.startsWith('tk:') ? (JSON.parse(window.name.slice(3)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const SIZE: Record<Sc, {w: number; h: number}> = {desktop: {w: 760, h: 600}, phone: {w: 390, h: 700}};

// ---------- Output model ----------

/** Output written by `t`, each line reduced to what a terminal would show:
 * after a carriage return only the last segment, without ANSI colour codes. */
function outputAt(call: Call, t: number): string {
  const raw = call.out.filter(([at]) => at <= t).map(([, s]) => s).join('');
  return raw
    .replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
    .split('\n')
    .map((line) => {
      const parts = line.split('\r').filter((p) => p.length);
      return parts.at(-1) ?? '';
    })
    .join('\n');
}

/** The last line that has something on it, as one summary line: runs of a
 * repeated character (a progress bar's fill, padding) shrink to three and an
 * ellipsis, so the figure after a bar survives a narrow column. */
function latestLine(text: string): string | undefined {
  const lines = text.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
  const last = lines.at(-1);
  return last === undefined ? undefined : compact(last);
}
const compact = (line: string) => line.replace(/(\S)\1{9,}/g, (_, c: string) => `${c.repeat(3)}…`).replace(/\s{2,}/g, ' ');

function lastOutputAt(call: Call, t: number): number | undefined {
  return call.out.filter(([at]) => at <= t).at(-1)?.[0];
}

const clock = (s: number) => {
  const n = Math.max(0, Math.floor(s));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};
const took = (s: number) => {
  if (s < 1) return T.under1;
  const n = Math.round(s);
  return n < 60 ? T.seconds(n) : T.minSec(Math.floor(n / 60), String(n % 60).padStart(2, '0'));
};
const runningCall = (calls: Call[], t: number) => calls.find((c) => t >= c.start && t < c.end);

// ---------- Directions' pieces ----------

/** The one dimmed line under a running card or the info row. */
function Line({call, t, dir, quietOnly = false}: {call: Call; t: number; dir: number; quietOnly?: boolean}) {
  const elapsed = t - call.start;
  const line = latestLine(outputAt(call, t));
  if (dir === 1) {
    if (elapsed < 1.5 || !line || quietOnly) return null;
    return (
      <div className="tk-line" data-testid="tk-line">
        <code>{line}</code>
      </div>
    );
  }
  if (dir === 2) {
    if (elapsed < 10) return null;
    const last = lastOutputAt(call, t);
    return (
      <div className="tk-line" data-testid="tk-line" data-quiet={!line || undefined}>
        {line && !quietOnly ? <code>{line}</code> : null}
        <span className="tk-meta">
          {line && last !== undefined ? T.ago(t - last) : T.silent(clock(elapsed))}
        </span>
      </div>
    );
  }
  return null;
}

function Peek({call, t}: {call: Call; t: number}) {
  const lines = outputAt(call, t).split('\n').filter((l) => l.trim()).slice(-5).map(compact);
  const last = lastOutputAt(call, t);
  return (
    <div className="tk-peek" role="dialog" aria-label={T.peekTitle(call.cmd)} data-testid="tk-peek">
      <header>{T.peekTitle(call.cmd)}</header>
      {lines.length ? <pre>{lines.join('\n')}</pre> : <p>{T.peekEmpty}</p>}
      <footer>
        {last !== undefined && lines.length ? T.peekAgo(t - last) : T.silent(clock(t - call.start))}
      </footer>
    </div>
  );
}

function ProtoTool({call, t, dir}: {call: Call; t: number; dir: number}) {
  const running = t < call.end;
  const [choice, setChoice] = useState<boolean>();
  const [hover, setHover] = useState(false);
  const hoverTimer = useRef<number>();
  // Production opens a running call and closes it when it ends (PiToolUse);
  // the directions keep it one row unless the person opens it.
  const expanded = choice ?? (dir === 0 ? running : false);
  const elapsed = Math.min(t, call.end) - call.start;
  const output = outputAt(call, t);
  const peekable = dir === 3 && running;
  return (
    <div
      className="tk-tool"
      data-dir={dir}
      onPointerEnter={(e) => {
        if (!peekable || e.pointerType !== 'mouse' || expanded) return;
        hoverTimer.current = window.setTimeout(() => setHover(true), 400);
      }}
      onPointerLeave={() => {
        window.clearTimeout(hoverTimer.current);
        setHover(false);
      }}
    >
      <div className={`ah-pi-tool-use${running ? ' ah-live-tool-row' : ''}`}>
      <ToolRow
        name="bash"
        targetText={call.cmd}
        state={running ? 'running' : 'succeeded'}
        statusLabel={running ? 'ajossa' : 'valmis'}
        durationText={running ? clock(elapsed) : took(elapsed)}
        expanded={expanded}
        onToggle={() => {
          setHover(false);
          setChoice(!expanded);
        }}
      >
        <BashToolCard command={call.cmd} output={output || (running ? undefined : '')} running={running} />
      </ToolRow>
      </div>
      {running && (dir === 1 || dir === 2) && (!expanded || dir === 2) ? (
        <Line call={call} t={t} dir={dir} quietOnly={expanded} />
      ) : null}
      {peekable && hover && !expanded ? <Peek call={call} t={t} /> : null}
    </div>
  );
}

/** Under the info row while work is hidden (AgentTurn's slot under it). */
function InfoLine({calls, t, dir, workOpen}: {calls: Call[]; t: number; dir: number; workOpen: boolean}) {
  const [peek, setPeek] = useState(false);
  const call = runningCall(calls, t);
  // The same 1.5 s grace as a line: a one-second call must not flash a button.
  if (workOpen || dir === 0 || !call || t - call.start < 1.5) return null;
  if (dir === 3)
    return (
      <div className="tk-info tk-info-peek">
        <ControlButton size="inline" variant="quiet" data-testid="tk-peek-button" aria-expanded={peek} onPress={() => setPeek(!peek)}>
          {T.peek} · <code>{call.cmd.split(' ')[0]}</code>
        </ControlButton>
        {peek ? <Peek call={call} t={t} /> : null}
      </div>
    );
  return (
    <div className="tk-info">
      <Line call={call} t={t} dir={dir} />
    </div>
  );
}

function Turn({cfg}: {cfg: Cfg}) {
  const calls = CALLS[cfg.scn];
  const t = cfg.t;
  const [workOpen, setWorkOpen] = useState(cfg.work === 'visible');
  useEffect(() => {
    const sync = () => window.setTimeout(() => {
      const b = document.querySelector('[data-testid="turn-work-toggle"]');
      if (b) setWorkOpen(b.getAttribute('aria-expanded') === 'true');
    }, 0);
    document.addEventListener('click', sync);
    return () => document.removeEventListener('click', sync);
  }, []);
  const steps: TurnStep[] = [
    {kind: 'thinking', key: 'th', node: <div className="ah-live-work"><ThinkingRow text={T.think} /></div>},
    ...calls.filter((c) => c.start <= t).map((c, i): TurnStep => ({kind: 'tool', key: `c${i}`, node: <div className="ah-live-work"><ProtoTool call={c} t={t} dir={cfg.dir} /></div>})),
  ];
  return (
    <AgentTurn
      working
      activity={runningCall(calls, t) ? T.activity : undefined}
      duration={clock(20 + t)}
      steps={steps}
      browser={<InfoLine calls={calls} t={t} dir={cfg.dir} workOpen={workOpen} />}
    />
  );
}

function FrameApp({init}: {init: Cfg}) {
  const [cfg, setCfg] = useState(init);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.tk === 'cfg') setCfg(e.data.cfg as Cfg);
    };
    window.addEventListener('message', on);
    parent.postMessage({tk: 'ready', name: window.name}, '*');
    return () => window.removeEventListener('message', on);
  }, []);
  // AgentTurn reads the person's work preference when it mounts, so a change
  // of Työ, scenario or direction mounts the turn again.
  setWorkPreference(cfg.work);
  return (
    <MemoryRouter initialEntries={['/c/k1']}>
      <div className="tk-frame" data-dir={cfg.dir} data-sc={cfg.sc}>
        <ConversationFrame>
          <ConversationStream>
            <ConversationTimeline
              state="ready"
              historyMode="pagedAccessible"
              onJumpToLatest={noop}
              emptyLabel={null}
              items={[
                {id: 'q', kind: 'user' as const, content: <UserMessage sourceText={T.user} onCopy={noop} time="10.00"><Markdown text={T.user} /></UserMessage>},
                {id: 'a', kind: 'assistant' as const, content: <Turn key={`${cfg.dir}-${cfg.scn}-${cfg.work}`} cfg={cfg} />},
              ]}
            />
          </ConversationStream>
        </ConversationFrame>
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
  // The first config travels in the frame's name; later ones by message, so
  // the frames never reload while the clock runs or a control changes.
  const [name] = useState(() => `tk:${JSON.stringify(cfg)}`);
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
    el.current?.contentWindow?.postMessage({tk: 'cfg', cfg}, '*');
  }, [cfg]);
  // A frame that loads after the clock moved catches up when it is ready.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.tk === 'ready' && e.data.name === name) el.current?.contentWindow?.postMessage({tk: 'cfg', cfg: latest.current}, '*');
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [name]);
  return (
    <figure className="tk-figure" data-sc={cfg.sc} data-testid={`fig-${cfg.sc}`}>
      <figcaption>{label}</figcaption>
      <div className="tk-box" ref={box} style={{height: size.h * scale, maxWidth: size.w}}>
        {scale ? <iframe ref={el} name={name} srcDoc={src} title={label} width={size.w} height={size.h} style={{transform: `scale(${scale})`}} /> : null}
      </div>
    </figure>
  );
}

const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
// The picker unmounts the page between directions; the chosen moment stays.
const KEEP: {scn: Scenario; work: Work; t: number; playing: boolean} = {scn: 'build', work: 'hidden', t: reduced ? 15 : 0, playing: !reduced};

function ReviewApp({v}: {v: number}) {
  const [theme] = useState(() => initialTheme(['light', 'dark']) as 'light' | 'dark');
  const [scn, setScn] = useState<Scenario>(KEEP.scn);
  const [work, setWork] = useState<Work>(KEEP.work);
  const [t, setT] = useState(KEEP.t);
  const [playing, setPlaying] = useState(KEEP.playing);
  const [run, setRun] = useState(0);
  useEffect(() => {
    Object.assign(KEEP, {scn, work, t, playing});
  }, [scn, work, t, playing]);
  const [ready, setReady] = useState<Set<string>>(new Set());
    useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = 'fi';
  }, [theme]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.tk === 'ready') setReady((s) => new Set(s).add(String(e.data.name)));
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - t * 1000;
    const id = window.setInterval(() => {
      const next = (performance.now() - start) / 1000;
      if (next >= END[scn]) {
        setT(END[scn]);
        setPlaying(false);
      } else setT(Math.round(next * 10) / 10);
    }, 100);
    return () => window.clearInterval(id);
    // The interval restarts only when play starts or the scenario changes.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  }, [playing, scn, run]);
  const relaunch = (next: string) => {
    const q = new URLSearchParams(location.search);
    q.set('theme', next);
    q.set('v', String(v + 1));
    location.search = q.toString();
  };
  const at = (s: number) => {
    setPlaying(false);
    setT(Math.min(s, END[scn]));
  };
  const cfg = (sc: Sc): Cfg => ({theme, dir: v, sc, scn, work, t});
  return (
    <div className="tk-review" data-direction={v} data-frames-ready={ready.size >= 2 || undefined}>
      <header className="tk-bar">
        <strong className="tk-h">{TITLE}</strong>
        <p className="tk-decides" data-testid="decides"><strong>{FULL[v]}.</strong> {DECIDES[v]}</p>
        <p className="tk-onetap" data-testid="one-tap">{ONE_TAP[v]}</p>
        <div className="tk-controls">
          <span className="tk-group" role="group" aria-label={T.scenario}>
            {T.scenario}{' '}
            <span className="tk-seg">
              {SCENARIOS.map((k) => (
                <button key={k.id} type="button" data-testid={`tk-scn-${k.id}`} aria-pressed={scn === k.id} onClick={() => { setScn(k.id); setT(Math.min(t, END[k.id])); }}>{k.label}</button>
              ))}
            </span>
          </span>
          <span className="tk-group" role="group" aria-label={T.work}>
            {T.work}{' '}
            <span className="tk-seg">
              <button type="button" data-testid="tk-work-hidden" aria-pressed={work === 'hidden'} onClick={() => setWork('hidden')}>{T.workHidden}</button>
              <button type="button" data-testid="tk-work-visible" aria-pressed={work === 'visible'} onClick={() => setWork('visible')}>{T.workVisible}</button>
            </span>
          </span>
          <span className="tk-group" role="group" aria-label={T.time}>
            {T.time} <output className="tk-clock" data-testid="tk-clock">{clock(t)}</output>
            <span className="tk-seg">
              <button type="button" data-testid="tk-play" onClick={() => { setT(0); setPlaying(true); setRun(run + 1); }}>{T.play}</button>
              <button type="button" data-testid="tk-pause" aria-pressed={!playing} onClick={() => setPlaying(!playing)}>{playing ? T.pause : T.resume}</button>
              {JUMPS.map((s) => (
                <button key={s} type="button" data-testid={`tk-jump-${s}`} aria-pressed={!playing && t === s} onClick={() => at(s)}>{T.jump(s)}</button>
              ))}
              <button type="button" data-testid="tk-jump-end" aria-pressed={!playing && t === END[scn]} onClick={() => at(END[scn])}>{T.end}</button>
            </span>
          </span>
          <label>
            {T.theme}{' '}
            <select data-testid="tk-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
        </div>
        <p className="tk-recommend" data-testid="recommend">{RECOMMEND}</p>
      </header>
      <main className="tk-page">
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
