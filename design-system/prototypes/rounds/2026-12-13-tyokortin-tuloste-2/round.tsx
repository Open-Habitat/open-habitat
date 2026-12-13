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
import {AgentTurn, ThinkingRow, type TurnStep} from '../../../../web/src/components/AgentTurn';
import {BashToolCard} from '../../../../web/src/components/BashToolCard';
import {ConversationTimeline, ToolRow, UserMessage} from '../../../../web/src/components/Conversation';
import {ConversationFrame, ConversationStream} from '../../../../web/src/components/ConversationFrame';
import {Markdown} from '../../../../web/src/components/Markdown';
import {setPersonalLanguage} from '../../../../web/src/i18n';
import {setWorkPreference} from '../../../../web/src/workPreference';
import {type Call, DECIDES, DIRECTIONS, FULL, JUMPS, ONE_TAP, RECOMMEND, SCENARIOS, STORIES, type Scenario, type Seg, type Story, T, TITLE, type Think} from './text';
import './round.css';

export const title = 'Työn rivi · tulosterivi, kierros 2';
export const check = {
  ready: '.tk-review[data-frames-ready]',
  clicks: [
    ['[data-testid="tk-scn-silent"]', '[data-testid="tk-jump-45"]', '[data-testid="tk-work-visible"]'],
    ['[data-testid="tk-scn-progress"]', '[data-testid="tk-jump-20"]'],
    ['[data-testid="tk-scn-build"]', '[data-testid="tk-jump-20"]', '[data-testid="tk-work-visible"]'],
    ['[data-testid="tk-scn-many"]', '[data-testid="tk-jump-end"]'],
  ],
};

// tool-card-elapsed-time, output-line round 2. Riffs on round 1's "Rivi"
// under Jari's conditions: the line is always there while the agent works,
// it shows thinking too, and it is exactly one line high. The variants
// differ in what the line says and how it changes between states:
//   1 · Viimeisin  under the working strip: the freshest thing, cut at its end;
//                  "ei tulostetta 0:35" on the right after 5 s of silence.
//   2 · Tilarivi   no new row: the strip itself names the step, its own
//                  clock and the latest line.
//   3 · Häntä      under the strip, anchored at the newest end, with a pulse
//                  on each new output and "hiljaa 0:12" after 3 s.
//   4 · Polku      under the strip: finished calls as ✓ marks, then the
//                  current step; stays under the stage row when the turn ends.
// Every variant waits 0.8 s before showing a new step, so a call or thought
// that ends sooner never flashes (the strip's activity uses the same grace).
// Each window is a same-document srcdoc frame at a real width running the
// production AgentTurn, ToolRow and BashToolCard. The page owns one clock and
// posts it to the frames. All content is invented.

setPersonalLanguage('fi');
const noop = () => {};
const GRACE = 0.8;
const BASE = Date.UTC(2026, 11, 13, 8, 0, 0);

type Sc = 'desktop' | 'phone';
type Work = 'hidden' | 'visible';
type Cfg = {theme: 'light' | 'dark'; dir: number; sc: Sc; scn: Scenario; work: Work; t: number};
const FRAME: Cfg | null = window.name.startsWith('tk:') ? (JSON.parse(window.name.slice(3)) as Cfg) : null;
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? '';
const SIZE: Record<Sc, {w: number; h: number}> = {desktop: {w: 760, h: 560}, phone: {w: 390, h: 680}};

// ---------- Model: what the turn has produced by `t` ----------

/** Output written by `t`, each line reduced to what a terminal would show:
 * after a carriage return only the last segment, without ANSI colour codes. */
function outputAt(call: Call, t: number): string {
  const raw = call.out.filter(([at]) => at <= t).map(([, s]) => s).join('');
  return raw
    .replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
    .split('\n')
    .map((line) => line.split('\r').filter((p) => p.length).at(-1) ?? '')
    .join('\n');
}
/** Runs of one repeated character (a bar's fill) shrink to three and an ellipsis. */
const compact = (line: string) => line.replace(/(\S)\1{9,}/g, (_, c: string) => `${c.repeat(3)}…`).replace(/\s{2,}/g, ' ');
function latestLine(call: Call, t: number): string | undefined {
  const last = outputAt(call, t).split('\n').map((l) => l.trimEnd()).filter((l) => l.trim()).at(-1);
  return last === undefined ? undefined : compact(last.trim());
}
const lastOutputAt = (call: Call, t: number) => call.out.filter(([at]) => at <= t).at(-1)?.[0];
const outputCount = (call: Call, t: number) => call.out.filter(([at]) => at <= t).length;

/** Thinking streams in at an even pace and is complete when the step ends. */
function thoughtAt(seg: Think, t: number): string {
  const f = Math.max(0, Math.min(1, (t - seg.start) / (seg.end - seg.start)));
  return seg.text.slice(0, Math.floor(seg.text.length * f));
}
/** The sentence being written: the last one, or the previous if the last has barely begun. */
function latestSentence(text: string): string | undefined {
  const parts = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const last = parts.at(-1);
  if (last && last.length < 12 && parts.length > 1) return parts.at(-2);
  return last;
}

/** The step the line shows: the latest that has lasted GRACE seconds. A step
 * that ends sooner never takes the line; the previous one stays in place. */
function shownSeg(story: Story, t: number): Seg | undefined {
  return story.segs.filter((s) => s.start + GRACE <= t && s.end > s.start + GRACE).at(-1);
}
const isRunning = (seg: Seg, t: number) => t < seg.end;

const clock = (s: number) => {
  const n = Math.max(0, Math.floor(s));
  return n >= 3600
    ? `${Math.floor(n / 3600)}:${String(Math.floor((n % 3600) / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
    : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};
/** A command as a short mark: no `timeout N`, the program's base name and
 * its first plain arguments, nothing after a pipe. */
function short(cmd: string): string {
  const words = cmd.split('|')[0].trim().split(/\s+/);
  if (words[0] === 'timeout') words.splice(0, 2);
  const out: string[] = [];
  for (const w of words) {
    if (w.startsWith('-') || w.includes('>') || out.length >= 3) break;
    out.push(out.length ? w : (w.split('/').at(-1) ?? w));
  }
  return out.join(' ');
}
/** Seconds since the call last printed (or started) while it runs. */
function silence(call: Call, t: number) {
  return t - (lastOutputAt(call, t) ?? call.start);
}

// ---------- The line's content in each variant ----------

type Piece = {text: string; cls?: string};

function V1({story, t}: {story: Story; t: number}) {
  const seg = shownSeg(story, t);
  let main: Piece[] = [{text: T.thinkingWait, cls: 'tk-say'}];
  let meta: string | undefined;
  if (seg?.kind === 'think') {
    const s = latestSentence(thoughtAt(seg, t));
    main = s ? [{text: `${T.thinkingNow} · `, cls: 'tk-say'}, {text: s, cls: 'tk-thought'}] : [{text: T.thinkingWait, cls: 'tk-say'}];
  } else if (seg?.kind === 'call') {
    const at = Math.min(t, seg.end);
    const line = latestLine(seg, at);
    main = line ? [{text: line, cls: 'tk-out'}] : [{text: `$ ${seg.cmd}`, cls: 'tk-out tk-cmd'}];
    if (isRunning(seg, t) && silence(seg, t) >= 5) meta = T.silent(clock(silence(seg, t)));
  }
  return (
    <div className="tk-line" data-v="1" data-testid="tk-line">
      <span className="tk-main">{main.map((p, i) => <span key={i} className={p.cls}>{p.text}</span>)}</span>
      {meta ? <span className="tk-meta">{meta}</span> : null}
    </div>
  );
}

/** Anchored at the end: when the text is wider than the line, its start goes
 * under a fade and the newest characters stay visible. */
function Tail({children, className}: {children: ReactNode; className?: string}) {
  const box = useRef<HTMLSpanElement>(null);
  const [over, setOver] = useState(false);
  useLayoutEffect(() => {
    // The inner span's own width: an end-anchored overflow is not scrollable,
    // so the box's scrollWidth would not see it.
    const b = box.current;
    const inner = b?.firstElementChild as HTMLElement | null;
    if (b && inner) setOver(inner.offsetWidth > b.clientWidth + 1);
  });
  return (
    <span ref={box} className={`tk-tail ${className ?? ''}`} data-over={over || undefined}>
      <span className="tk-tail-in">{children}</span>
    </span>
  );
}

function V3({story, t}: {story: Story; t: number}) {
  const seg = shownSeg(story, t);
  let body: ReactNode = <span className="tk-say">{T.thinkingWait}</span>;
  let beat = 0;
  let quiet: number | undefined;
  if (seg?.kind === 'think') {
    const text = thoughtAt(seg, t);
    // The whole thought streams; the newest words are at the right edge.
    body = text ? <span className="tk-thought">{text}</span> : <span className="tk-say">{T.thinkingWait}</span>;
    beat = Math.floor(text.length / 24);
  } else if (seg?.kind === 'call') {
    const at = Math.min(t, seg.end);
    const line = latestLine(seg, at);
    body = <span className="tk-out">{line ?? `$ ${seg.cmd}`}</span>;
    beat = outputCount(seg, at);
    if (isRunning(seg, t) && silence(seg, t) >= 3) quiet = silence(seg, t);
  }
  return (
    <div className="tk-line" data-v="3" data-testid="tk-line">
      {quiet !== undefined ? (
        <span className="tk-meta tk-quiet">{T.quiet(clock(quiet))}</span>
      ) : (
        <span className="tk-beat" aria-hidden="true" key={`${seg?.start ?? -1}-${beat}`} />
      )}
      <Tail className="tk-main">{body}</Tail>
    </div>
  );
}

function V4({story, t, ended}: {story: Story; t: number; ended: boolean}) {
  const seg = shownSeg(story, t);
  const done = story.segs.filter((s): s is Call => s.kind === 'call' && s.end <= t);
  const marks = done.map((c, i) => (
    <span key={i} className="tk-mark">
      <span className="tk-ok" aria-hidden="true">✓</span> {short(c.cmd)}
    </span>
  ));
  let now: ReactNode = null;
  if (!ended) {
    if (!seg) now = <span className="tk-say">{T.thinkingWait}</span>;
    else if (seg.kind === 'think') {
      const s = latestSentence(thoughtAt(seg, t));
      now = (
        <span className="tk-now">
          <span className="tk-say">{T.thinkingNow}</span>
          {s ? <span className="tk-thought"> · {s}</span> : null}
        </span>
      );
    } else if (isRunning(seg, t)) {
      const line = latestLine(seg, t);
      const quiet = silence(seg, t) >= 5;
      now = (
        <span className="tk-now">
          <span className="tk-say">{short(seg.cmd)}</span>
          {line && !quiet ? <span className="tk-out"> › {line}</span> : null}
          {quiet ? <span className="tk-meta"> › {T.silent(clock(silence(seg, t)))}</span> : null}
        </span>
      );
    }
  }
  const items = [...marks, ...(now ? [<span key="now">{now}</span>] : [])];
  const joined = items.flatMap((el, i) => (i ? [<span key={`s${i}`} className="tk-sep"> · </span>, el] : [el]));
  return (
    <div className="tk-line" data-v="4" data-ended={ended || undefined} data-testid="tk-line">
      {ended ? <span className="tk-main tk-trail">{joined}</span> : <Tail className="tk-trail">{joined}</Tail>}
    </div>
  );
}

/** Variant 2: the working strip says it. It takes the place of the strip's
 * status (Agentti työskentelee · Ajaa bash · 1:12), hidden by round CSS. */
function V2({story, t}: {story: Story; t: number}) {
  const seg = shownSeg(story, t);
  let name = T.thinkingNow;
  let since = 0;
  let detail: ReactNode = null;
  if (!seg) since = t;
  else if (seg.kind === 'think') {
    // Thinking around a call too short to show is one thought: its clock
    // runs from the end of the last call the strip did show.
    const prev = story.segs.filter((s) => s.kind === 'call' && s.end <= seg.start && s.end - s.start > GRACE).at(-1);
    since = t - (prev?.end ?? 0);
    const s = latestSentence(thoughtAt(seg, t));
    detail = s ? <span className="tk-thought">{s}</span> : null;
  } else {
    // A finished call keeps the strip until the next step has lasted GRACE.
    name = short(seg.cmd);
    since = Math.min(t, seg.end) - seg.start;
    const line = latestLine(seg, Math.min(t, seg.end));
    if (isRunning(seg, t) && silence(seg, t) >= 5) detail = <span className="tk-meta">{T.silent(clock(silence(seg, t)))}</span>;
    else if (line) detail = <span className="tk-out">{line}</span>;
  }
  return (
    <span className="tk-strip" data-testid="tk-line">
      <span className="tk-strip-name">{name}</span>
      <span className="tk-strip-clock">{clock(since)}</span>
      {detail ? <span className="tk-strip-detail">{detail}</span> : null}
    </span>
  );
}

// ---------- The turn ----------

function ProtoTool({call, t}: {call: Call; t: number}) {
  const running = t < call.end;
  const [open, setOpen] = useState(false);
  const elapsed = Math.min(t, call.end) - call.start;
  const output = outputAt(call, t);
  return (
    <div className={`ah-pi-tool-use${running ? ' ah-live-tool-row' : ''}`}>
      <ToolRow
        name="bash"
        targetText={call.cmd}
        state={running ? 'running' : 'succeeded'}
        statusLabel={running ? 'ajossa' : 'valmis'}
        durationText={clock(elapsed)}
        expanded={open}
        onToggle={() => setOpen(!open)}
      >
        <BashToolCard command={call.cmd} output={output || (running ? undefined : '')} running={running} />
      </ToolRow>
    </div>
  );
}

/** Finds a node in the frame after each commit, for a portal into AgentTurn. */
function useNode(selector: string, deps: unknown[]) {
  const [node, setNode] = useState<Element | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the caller names when to look again.
  useLayoutEffect(() => {
    const found = document.querySelector(selector);
    if (found !== node) setNode(found);
  }, deps);
  return node;
}

function Turn({cfg}: {cfg: Cfg}) {
  const story = STORIES[cfg.scn];
  const t = cfg.t;
  const ended = t >= story.end;
  const shown = shownSeg(story, t);
  const steps: TurnStep[] = story.segs
    .filter((s) => s.start <= t)
    .map((s, i): TurnStep => {
      const at = s.end <= t ? BASE + s.end * 1000 : undefined;
      if (s.kind === 'think')
        return {kind: 'thinking', key: `s${i}`, at, node: <div className="ah-live-work"><ThinkingRow text={s.end <= t ? s.text : thoughtAt(s, t) || '…'} live={s.end > t} /></div>};
      return {kind: 'tool', key: `s${i}`, at, node: <div className="ah-live-work"><ProtoTool call={s} t={t} /></div>};
    });
  if (ended) steps.push({kind: 'text', key: 'reply', text: story.reply, at: BASE + story.end * 1000, node: <Markdown text={story.reply} />});
  const strip = useNode('.ah-turn-working', [ended, cfg.dir]);
  const stage = useNode('.ah-turn-stage', [ended, cfg.dir]);
  let line: ReactNode = null;
  if (!ended) {
    if (cfg.dir === 0) line = <V1 story={story} t={t} />;
    if (cfg.dir === 2) line = <V3 story={story} t={t} />;
    if (cfg.dir === 3) line = <V4 story={story} t={t} ended={false} />;
  }
  // The strip's own activity waits out the same grace, so a fast call does
  // not flash "Ajaa bash" there either.
  const activity = shown?.kind === 'call' && isRunning(shown, t) ? T.runs('bash') : undefined;
  return (
    <>
      <AgentTurn
        working={!ended}
        startedAt={BASE}
        activity={activity}
        duration={clock(t)}
        steps={steps}
        browser={line ? <div className="tk-info">{line}</div> : null}
      />
      {cfg.dir === 1 && !ended && strip ? createPortal(<V2 story={story} t={t} />, strip) : null}
      {cfg.dir === 3 && ended && stage ? createPortal(<V4 story={story} t={t} ended />, stage) : null}
    </>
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
                {id: 'a', kind: 'assistant' as const, content: <Turn key={`${cfg.dir}-${cfg.scn}-${cfg.work}-${cfg.t >= STORIES[cfg.scn].end}`} cfg={cfg} />},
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
const KEEP: {scn: Scenario; work: Work; t: number; playing: boolean} = {scn: 'build', work: 'hidden', t: reduced ? 20 : 0, playing: !reduced};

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
      if (next >= STORIES[scn].end) {
        setT(STORIES[scn].end);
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
    setT(Math.min(s, STORIES[scn].end));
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
                <button key={k.id} type="button" data-testid={`tk-scn-${k.id}`} aria-pressed={scn === k.id} onClick={() => { setScn(k.id); setT(Math.min(t, STORIES[k.id].end)); }}>{k.label}</button>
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
              <button type="button" data-testid="tk-jump-end" aria-pressed={!playing && t === STORIES[scn].end} onClick={() => at(STORIES[scn].end)}>{T.end}</button>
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
