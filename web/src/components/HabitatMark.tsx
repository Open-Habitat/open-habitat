import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import "./HabitatMark.css";
import { Icon } from "./Icon";

/** The Open Habitat mark: the ring is the habitat, the dot is its resident
 * (the agent), the opening is the door. As a state indicator the state shows
 * in both shape and colour, so it survives 14–16 px, reduced motion and
 * forced colours (the mark is drawn with currentColor). Around the resident
 * the same mark carries the agent's workers (orbiting dots up to seven, then
 * a wave whose crests and height rise with every step to 32), its processes
 * (a spindle, one arc each) and, in a corner, what it asks (a key for a
 * permission, a question mark for a question). */
export type MarkState =
  | "idle"
  | "thinking"
  | "working"
  | "waiting"
  | "read"
  | "background"
  | "done"
  | "error"
  | "unknown"
  | "awaited"
  | "stopping"
  | "loading"
  | "intro"
  | "queued"
  | "uploading"
  | "saving";

/** What the agent asks of the person: a tool permission or a question. */
export type MarkAsk = "permission" | "question";

/** What the agent waits for besides the person: the centre of the
 * background mark shows it. Workers themselves orbit, so their centre is
 * empty. */
export type MarkWait = "another_person" | "worker" | "process" | "wake";

/** The agent's workers: those at work and those at rest at their own
 * prompt, which wait for the person. */
export interface MarkWorkers {
  working: number;
  idle: number;
}

/** The workers and processes are drawn from this size up; below it the mark
 * is only the agent's state. */
export const SUB_DOT_MIN_SIZE = 20;
/** Workers are separate dots up to here; from the next one they are a wave. */
export const WAVE_FROM = 8;

const RING =
  "M9 -2v6a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5z";
/** The open ring's share of the path; the rest is the door. */
const OPEN = 81.3;

// ---------- The workers' scale (status-marks round "Harjat ja korkeus") ----------

/** The counts the table is written at; between them the values are
 * interpolated, above the last they stay. */
const STEPS = [8, 10, 12, 16, 20, 24, 32] as const;
type Series = (number | null)[];
type OrbitKey = "A" | "B" | "C";
const _ = null;
/** A: the workers' own orbit; B: a second wave just inside the ring turning
 * the other way; C: a third round the resident. Crests and height rise or
 * hold at every step, so every step reads. The tempo of A is the dots'. */
const TABLE: Record<OrbitKey, { crests: Series; amp: Series; dur: Series }> = {
  A: {
    crests: [8, 10, 12, 14, 16, 18, 20],
    amp: [0.42, 0.58, 0.74, 0.86, 0.98, 1.08, 1.18],
    dur: [16, 16, 16, 16, 16, 16, 16],
  },
  B: {
    crests: [_, _, _, 10, 13, 16, 20],
    amp: [_, _, _, 0.24, 0.32, 0.4, 0.48],
    dur: [_, _, _, 20, 20, 20, 20],
  },
  C: {
    crests: [_, _, _, _, _, _, 7],
    amp: [_, _, _, _, _, _, 0.5],
    dur: [_, _, _, _, _, _, 24],
  },
};
/** Where the orbits run: the wide mark, and the narrow rail's ring round the
 * workspace letters, where waves are flatter. */
const RADII = {
  wide: { A: 5.4, B: 7.35, C: 3.35 },
  narrow: { A: 7.0, B: 8.05, C: 5.95 },
};
const NARROW_AMP = 0.55;
/** Round the resident the processes' spindle runs (Kehrä) on the inner
 * orbit, so the wave's third orbit gives way while processes run. */
const SPINDLE_R = { wide: 3.2, narrow: 5.3 };
/** From eight workers the dots become beads on a thread that melts into the
 * wave by sixteen. */
const BEAD = [1.0, 0.78, 0.5, 0, 0, 0, 0];
const THREAD = [0.5, 0.72, 0.92, 1.1, 1.1, 1.1, 1.1];

function at(series: Series, n: number): number | null {
  if (n < STEPS[0]) return null;
  const i = STEPS.findIndex((s) => s >= n);
  if (i === -1) return series[series.length - 1];
  if (STEPS[i] === n) return series[i];
  const lo = series[i - 1];
  const hi = series[i];
  if (lo === null) return null; // an orbit appears only at its own step
  if (hi === null) return lo;
  const t = (n - STEPS[i - 1]) / (STEPS[i] - STEPS[i - 1]);
  return lo + (hi - lo) * t;
}

interface Wave {
  key: OrbitKey;
  R: number;
  crests: number;
  amp: number;
  dur: number;
  rev: boolean;
}

function waves(n: number, narrow: boolean, processes: number): Wave[] {
  const out: Wave[] = [];
  for (const key of ["A", "B", "C"] as const) {
    // The spindle holds the inner orbit while a process runs.
    if (key === "C" && processes > 0) continue;
    const crests = at(TABLE[key].crests, n);
    if (crests === null) continue;
    out.push({
      key,
      R: RADII[narrow ? "narrow" : "wide"][key],
      crests: Math.round(crests),
      amp: (at(TABLE[key].amp, n) ?? 0) * (narrow ? NARROW_AMP : 1),
      dur: at(TABLE[key].dur, n) ?? 16,
      rev: key === "B",
    });
  }
  return out;
}

const pathCache = new Map<string, string>();
function wavePath(R: number, amp: number, crests: number, phase: number) {
  const key = `${R}|${amp.toFixed(3)}|${crests}|${phase.toFixed(3)}`;
  const hit = pathCache.get(key);
  if (hit) return hit;
  const n = Math.max(160, crests * 16);
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const r = R + amp * Math.sin(crests * a + phase);
    d += `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  d += "Z";
  pathCache.set(key, d);
  return d;
}

/** The angle of the first dot or crest: evenly spaced, half a step past the
 * door. */
const firstAngle = (n: number) => -Math.PI / 4 + Math.PI / n;

/** One arc per process, as a dash pattern over a path of length 100. One
 * process is a long arc with a single gap, so it reads as a spindle and not
 * as a smile under the resident. */
function arcDash(n: number): string {
  const gap = n === 1 ? 28 : n === 2 ? 14 : n <= 4 ? 9 : 6;
  const seg = n === 1 ? 72 : 100 / n - gap;
  return `${seg.toFixed(2)} ${gap.toFixed(2)}`;
}

/** The negative delay that puts a turn of `dur` seconds at the page clock's
 * phase when it starts. */
function spinDelay(dur: number): string {
  return (-((performance.now() / 1000) % dur || 0)).toFixed(3);
}

/** A group turning round the mark's centre. Its phase follows the page
 * clock, so a dot group replaced by a wave at the same tempo (seven to
 * eight workers) carries on from the same angle instead of starting over,
 * and every row's group is at the same angle. The turn is a transform
 * animation on the group, so the browser composites it and the main thread
 * is not asked for a frame; the wave's path is drawn once. */
function Spin({
  dur,
  rev,
  className,
  children,
}: {
  dur: number;
  rev?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [delay] = useState(() => -((performance.now() / 1000) % dur || 0));
  return (
    <g
      className={`oh-spin${className ? ` ${className}` : ""}`}
      data-rev={rev ? "" : undefined}
      data-dur={dur}
      style={
        {
          "--oh-spin-dur": `${dur}s`,
          animationDelay: `${delay}s`,
        } as CSSProperties
      }
    >
      {children}
    </g>
  );
}

// One observer for every mark that moves: a mark outside the viewport, or
// clipped by the rail's scroll, has its animations taken away (data-offscreen
// in HabitatMark.css), so a long list animates only the rows in sight. When
// a mark comes back, its turning groups are given the page clock's phase
// again, so every row stays at the same angle as the others.
let observer: IntersectionObserver | undefined;
function observe(el: SVGSVGElement): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  observer ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      const mark = e.target as SVGSVGElement;
      mark.toggleAttribute("data-offscreen", !e.isIntersecting);
      if (e.isIntersecting)
        for (const group of mark.querySelectorAll<SVGGElement>(".oh-spin"))
          group.style.animationDelay = `${spinDelay(Number(group.dataset.dur))}s`;
    }
  });
  observer.observe(el);
  return () => observer?.unobserve(el);
}

function Workers({
  workers,
  narrow,
  processes,
}: {
  workers: MarkWorkers;
  narrow: boolean;
  processes: number;
}) {
  const n = workers.working + workers.idle;
  const k = narrow ? 0.8 : 1;
  const radii = RADII[narrow ? "narrow" : "wide"];
  if (n < 1) return null;
  if (n < WAVE_FROM) {
    // Workers waiting for the person first, as the mark's own order.
    const kinds = [
      ...Array<"waiting">(workers.idle).fill("waiting"),
      ...Array<"working">(workers.working).fill("working"),
    ];
    const r = (n <= 3 ? 1.3 : n <= 5 ? 1.15 : 1.0) * k;
    return (
      <Spin dur={16} className="oh-orbit">
        {kinds.map((kind, i) => {
          const a = firstAngle(n) + (i * 2 * Math.PI) / n;
          return (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: dots are positional
              key={i}
              className="oh-sub"
              data-state={kind}
              data-breathe={n <= 3 && kind === "working" ? "" : undefined}
              r={kind === "waiting" ? Math.max(r, 1.25 * k) : r}
              cx={(radii.A * Math.cos(a)).toFixed(2)}
              cy={(radii.A * Math.sin(a)).toFixed(2)}
            />
          );
        })}
      </Spin>
    );
  }
  const ws = waves(n, narrow, processes);
  const bead = at(BEAD, n) ?? 0;
  const thread = at(THREAD, n) ?? 1.1;
  const riders = Math.min(3, workers.idle);
  return (
    <>
      {ws.map((w) => {
        const a0 = firstAngle(w.crests);
        const phase = w.key === "A" ? Math.PI / 2 - w.crests * a0 : 0;
        return (
          <Spin key={`${w.key}${w.dur}`} dur={w.dur} rev={w.rev}>
            <path
              className="oh-wave"
              data-orbit={w.key}
              d={wavePath(w.R, w.amp, w.crests, phase)}
              style={w.key === "A" ? { strokeWidth: thread * k } : undefined}
            />
            {w.key === "A" && bead > 0
              ? Array.from({ length: w.crests }, (_unused, i) => {
                  const a = a0 + (i * 2 * Math.PI) / w.crests;
                  const r = w.R + w.amp;
                  return (
                    <circle
                      // biome-ignore lint/suspicious/noArrayIndexKey: beads are positional
                      key={i}
                      className="oh-sub"
                      data-state="working"
                      r={(bead * k).toFixed(2)}
                      cx={(r * Math.cos(a)).toFixed(2)}
                      cy={(r * Math.sin(a)).toFixed(2)}
                    />
                  );
                })
              : null}
            {w.key === "A"
              ? // Workers waiting for the person ride the first wave as
                // steady dots in the turn colour (at most three), so "a
                // worker waits for you" survives any count. They share the
                // wave's group: one animation fewer per mark.
                Array.from({ length: riders }, (_unused, i) => {
                  const a = Math.PI / 12 + (i * 2 * Math.PI) / 3;
                  return (
                    <circle
                      // biome-ignore lint/suspicious/noArrayIndexKey: riders are positional
                      key={`r${i}`}
                      className="oh-sub"
                      data-state="waiting"
                      r={1.3 * k}
                      cx={(w.R * Math.cos(a)).toFixed(2)}
                      cy={(w.R * Math.sin(a)).toFixed(2)}
                    />
                  );
                })
              : null}
          </Spin>
        );
      })}
    </>
  );
}

/** The corner disc: the person's turn colour with a key (a permission) or a
 * question mark (a question). It is the same colour as the turn it belongs
 * to and is told apart by its form. */
function Disc({ ask, narrow }: { ask: MarkAsk; narrow: boolean }) {
  const cx = narrow ? 7.8 : 9.6;
  const cy = narrow ? 7.8 : 8.4;
  const r = narrow ? 4.8 : 8.4;
  const rim = narrow ? 0.9 : 1.8;
  const icon = r * 1.08;
  return (
    <g className="oh-disc" data-ask={ask}>
      <circle className="oh-disc-rim" cx={cx} cy={cy} r={r + rim} />
      <circle className="oh-disc-fill" cx={cx} cy={cy} r={r} />
      <Icon
        className="oh-disc-icon"
        name={ask === "permission" ? "key" : "question"}
        x={cx - icon / 2}
        y={cy - icon / 2}
        width={icon}
        height={icon}
        strokeWidth={2.4}
      />
    </g>
  );
}

/** The glyph of direction 2 (Merkissä) at the resident's place, or a small
 * badge in the corner of the narrow ring. */
function WaitGlyph({ kind, narrow }: { kind: MarkWait; narrow: boolean }) {
  const glyph =
    kind === "process" ? (
      <path d="M-4.2 -3.2 -1 0 -4.2 3.2M.8 3.4H4.6" />
    ) : kind === "another_person" ? (
      <>
        <circle className="oh-wait-fill" cy={-2.7} r={2.3} />
        <path className="oh-wait-fill" d="M-4.4 4.9a4.4 4.1 0 0 1 8.8 0z" />
      </>
    ) : (
      <path d="M0 -4.8V0L3.6 2.2" />
    );
  return narrow ? (
    <g className="oh-wait" data-kind={kind} transform="translate(7.8 7.8)">
      <circle className="oh-wait-rim" r={5.5} />
      <circle className="oh-wait-badge" r={4.4} />
      <g transform="scale(.58)">{glyph}</g>
    </g>
  ) : (
    <g className="oh-wait" data-kind={kind}>
      {glyph}
    </g>
  );
}

export function HabitatMark({
  state = "idle",
  size = 16,
  workers,
  processes = 0,
  ask,
  wait,
  label,
  className,
  title,
  variant = "mark",
  progress,
  "data-testid": testId,
}: {
  /** The mark as a progress figure (an attachment's upload, 0–1): a faint
   * whole mark with the ring drawn over it clockwise from the door, and
   * nobody home until the host has the file. Used with the upload states
   * (queued, uploading, saving, done, error), never an agent's. */
  progress?: number;
  state?: MarkState;
  /** "ring" draws only the habitat around something else (the narrow
   * rail's workspace icon). */
  variant?: "mark" | "ring";
  /** Rendered size in CSS pixels. */
  size?: number;
  /** The agent's workers: dots up to seven in their own colours, then a
   * wave. Drawn from SUB_DOT_MIN_SIZE up. */
  workers?: MarkWorkers;
  /** Processes the agent runs: one arc each of a spindle round the
   * resident (at most eight are drawn). */
  processes?: number;
  /** What the agent asks of the person: a corner disc with a key or a
   * question mark. */
  ask?: MarkAsk;
  /** What the agent waits for besides the person, shown in the background
   * mark's centre (or as a corner badge in the narrow ring). */
  wait?: MarkWait;
  /** Name the mark for assistive technology; otherwise it is decorative and
   * the state is said in words beside it. */
  label?: string;
  className?: string;
  title?: string;
  "data-testid"?: string;
}) {
  const narrow = variant === "ring";
  const layered = narrow || size >= SUB_DOT_MIN_SIZE;
  const nWorkers = layered && workers ? workers.working + workers.idle : 0;
  const nProcesses = layered ? Math.max(0, Math.floor(processes)) : 0;
  const drawn =
    progress === undefined || variant !== "mark"
      ? undefined
      : Math.min(1, Math.max(0, progress));
  const drawnAsk =
    ask && (narrow || size >= SUB_DOT_MIN_SIZE) ? ask : undefined;
  const drawnWait =
    wait && state === "background" && (narrow || size >= SUB_DOT_MIN_SIZE)
      ? wait
      : undefined;
  // The resident steps back to make room for what turns round it.
  const dotR = nProcesses ? 1.75 : nWorkers ? 2 : 2.5;
  const ref = useRef<SVGSVGElement>(null);
  // Watched for its whole life, whatever its state: a state that moves can
  // be entered while the mark is out of sight.
  useEffect(() => {
    const el = ref.current;
    return el ? observe(el) : undefined;
  }, []);
  const spindle = useMemo(
    () => (nProcesses ? arcDash(Math.min(8, nProcesses)) : undefined),
    [nProcesses],
  );
  return (
    <svg
      ref={ref}
      className={`oh-mark${className ? ` ${className}` : ""}`}
      data-state={state}
      data-variant={narrow ? "ring" : undefined}
      data-progress={drawn === undefined ? undefined : drawn.toFixed(2)}
      data-workers={nWorkers || undefined}
      data-processes={nProcesses || undefined}
      data-ask={drawnAsk}
      data-wait={drawnWait}
      data-testid={testId}
      viewBox="-12 -12 24 24"
      width={size}
      height={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {drawn === undefined ? null : (
        <path className="oh-track" pathLength={100} d={RING} />
      )}
      <path
        className="oh-ring"
        pathLength={100}
        d={RING}
        style={
          drawn === undefined || !(state === "uploading" || state === "error")
            ? undefined
            : { strokeDasharray: `${(drawn * OPEN).toFixed(2)} 100` }
        }
      />
      {narrow ? (
        // The narrow rail has the workspace icon where the resident would
        // be; only a failure puts a resident (hollow) at the door.
        state === "error" ? (
          <circle className="oh-dot oh-door" r={1.8} cx={7.4} cy={-7.4} />
        ) : null
      ) : (
        <circle className="oh-dot" r={dotR} />
      )}
      {nWorkers && workers ? (
        <Workers workers={workers} narrow={narrow} processes={nProcesses} />
      ) : null}
      {spindle && !drawnWait ? (
        <Spin dur={10} rev className="oh-spindle-turn">
          <circle
            className="oh-spindle"
            r={SPINDLE_R[narrow ? "narrow" : "wide"]}
            pathLength={100}
            strokeDasharray={spindle}
          />
        </Spin>
      ) : null}
      {drawnWait && drawnWait !== "worker" ? (
        <WaitGlyph kind={drawnWait} narrow={narrow} />
      ) : null}
      {drawnAsk ? <Disc ask={drawnAsk} narrow={narrow} /> : null}
    </svg>
  );
}
