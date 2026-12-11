import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit: Sisäkkäin, energia kasvaa määrän mukana";
export const check = {
  ready: '[data-testid="scale-1"]',
  clicks: [
    ['[data-testid="st-new"]', '[data-testid="scale-1"] [data-size="20"] tbody:nth-of-type(2) tr:first-child td:nth-of-type(9) .sm-pick', '[data-testid="sub-plus"]', '[data-testid="motion"]', '[data-testid="rail-wide"] li[data-testid="agent-item-kaannos"] a'],
    ['[data-testid="st-worker"]', '[data-testid="live-v3"]', '[data-testid="idle-plus"]', '[data-testid="st-key"]', '[data-testid="rail-phone"] li[data-testid="agent-item-arkisto"] a'],
    ['[data-testid="st-read"]', '[data-testid="live-step"]', '[data-testid="proc-plus"]', '[data-testid="sub-minus"]', '[data-testid="rail-wide"] li[data-testid="agent-item-lupa"] a'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark, type MarkState, type SubMarkState } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { agentMark, subMarks } from "../../../../web/src/components/markState";
import { type AgentNavModel, NowSections, WorkspaceNavRow } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { T } from "./text";
import "./round.css";

// Status marks (proto-status-marks), wave round 2. The wave round chose
// direction 2 Sisäkkäin: past seven, production's orbiting dots merge into
// one wave orbiting the mark; at 16 a second wave gets its own orbit just
// inside the ring, counter-rotating, and later a third orbits the resident.
// The correction: energy grows with the count, so the wavelength gets
// *shorter* (more crests round the orbit) at every step, never longer.
// The directions differ in what else carries the energy:
// 1 Harjat: crests only; height and tempo stay those of the dots.
// 2 Harjat ja korkeus: crests, and the crests grow taller.
// 3 Harjat, vauhti ja sisärata: crests, the orbits turn faster, and the
//   inner orbit round the resident arrives already at 24.
// Every series is a table over the strip's counts, checked at load to rise
// monotonically (a falling step logs a console error, which fails
// check-round). 7 -> 8 is continuous: the wave is born on the dots' orbit
// with one crest per worker, at the dots' tempo, and the eight dots ride
// its crests as beads that melt into it by 16. Processes are bars under
// the mark and the Merkki key disc sits on the lower right, as in round 1.
// Production's mark (state colour, resident, door) stays as it is; the
// round draws its layer over it and portals it into production rows. No
// iframes, no network. Everything is synthetic.
// The page itself animates one sample only: dozens of orbiting marks at
// once made it stutter. Every strip, Kokeile and rail mark is drawn in its
// reduced-motion form; the live sample in the sticky header animates the
// chosen direction, state and count (click or arrow keys on a strip), with
// its row-size copy as the only other moving mark, and it pauses while it
// is off-screen.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3;
type Load = { working: number; idle: number; procs: number };
/** The row's turn: the agent works, or one of the three yellow states, or
 * it asks permission (the key disc). */
type Turn = "working" | "new" | "worker" | "read" | "key";
const TURNS: Turn[] = ["working", "new", "worker", "read", "key"];

// ---------- The energy model (production viewBox -12..12) ----------

/** The counts the tables are written at, which are also the strip's wave
 * columns. Between them the values are interpolated; above 32 they stay. */
const STEPS = [8, 10, 12, 16, 20, 24, 32] as const;

/** One orbit's series over STEPS; null before the orbit appears. */
type Series = { crests: (number | null)[]; amp: (number | null)[]; dur: (number | null)[] };
/** A: the dots' orbit; B: just inside the ring, counter-rotating; C: round
 * the resident. */
type Orbits = { A: Series; B: Series; C: Series };

const _ = null;
const TABLES: Record<V, Orbits> = {
  // 1 Harjat: only the crests multiply. Height and tempo are those of the
  // dots (16 s), so a calm mark stays calm and the count reads from the
  // wave's texture alone.
  1: {
    A: { crests: [8, 10, 12, 14, 16, 18, 20], amp: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6], dur: [16, 16, 16, 16, 16, 16, 16] },
    B: { crests: [_, _, _, 10, 13, 16, 20], amp: [_, _, _, 0.38, 0.38, 0.38, 0.38], dur: [_, _, _, 20, 20, 20, 20] },
    C: { crests: [_, _, _, _, _, _, 7], amp: [_, _, _, _, _, _, 0.4], dur: [_, _, _, _, _, _, 24] },
  },
  // 2 Harjat ja korkeus: crests multiply and stand taller; amplitude
  // survives 20 px where crests alone blur into a band.
  2: {
    A: { crests: [8, 10, 12, 14, 16, 18, 20], amp: [0.42, 0.58, 0.74, 0.86, 0.98, 1.08, 1.18], dur: [16, 16, 16, 16, 16, 16, 16] },
    B: { crests: [_, _, _, 10, 13, 16, 20], amp: [_, _, _, 0.24, 0.32, 0.4, 0.48], dur: [_, _, _, 20, 20, 20, 20] },
    C: { crests: [_, _, _, _, _, _, 7], amp: [_, _, _, _, _, _, 0.5], dur: [_, _, _, _, _, _, 24] },
  },
  // 3 Harjat, vauhti ja sisärata: crests multiply and every orbit turns
  // faster; the inner orbit is the third channel and comes at 24.
  3: {
    A: { crests: [8, 10, 12, 14, 16, 18, 20], amp: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6], dur: [16, 13, 10.5, 8.5, 7, 5.8, 4.6] },
    B: { crests: [_, _, _, 10, 13, 16, 20], amp: [_, _, _, 0.38, 0.38, 0.38, 0.38], dur: [_, _, _, 13, 10.5, 8.5, 6.5] },
    C: { crests: [_, _, _, _, _, 5, 7], amp: [_, _, _, _, _, 0.4, 0.4], dur: [_, _, _, _, _, 11, 8] },
  },
};

/** Where the orbits run; narrow is the collapsed rail's ring round the
 * workspace letters, where the waves are flatter. */
const RADII = { wide: { A: 5.4, B: 7.35, C: 3.35 }, narrow: { A: 7.0, B: 8.05, C: 5.95 } };
const NARROW_AMP = 0.55;

/** The beads the dots become: at 8 they are the dots of 7 at full size,
 * joined by a thin thread; the beads shrink on the crests while the thread
 * thickens, until at 16 they have melted into the wave. */
const BEAD = [1.0, 0.78, 0.5, 0, 0, 0, 0];
const THREAD = [0.5, 0.72, 0.92, 1.1, 1.1, 1.1, 1.1];

function at(series: (number | null)[], n: number): number | null {
  if (n < STEPS[0]) return null;
  let i = STEPS.findIndex((s) => s >= n);
  if (i === -1) return series[series.length - 1];
  if (STEPS[i] === n) return series[i];
  const lo = series[i - 1];
  const hi = series[i];
  if (lo === null) return null; // orbits appear only at their own step
  if (hi === null) return lo;
  const t = (n - STEPS[i - 1]) / (STEPS[i] - STEPS[i - 1]);
  return lo + (hi - lo) * t;
}

type Wave = { key: "A" | "B" | "C"; R: number; crests: number; amp: number; dur: number; rev: boolean };

function waves(v: V, n: number, narrow: boolean): Wave[] {
  const out: Wave[] = [];
  for (const key of ["A", "B", "C"] as const) {
    const s = TABLES[v][key];
    const crests = at(s.crests, n);
    if (crests === null) continue;
    const amp = (at(s.amp, n) ?? 0) * (narrow ? NARROW_AMP : 1);
    out.push({ key, R: RADII[narrow ? "narrow" : "wide"][key], crests: Math.round(crests), amp, dur: at(s.dur, n) ?? 16, rev: key === "B" });
  }
  return out;
}

/** The energy at a count, summed for the page's table and the monotonic
 * check: crests on all orbits, the tallest crest, the fastest turn. */
function energy(v: V, n: number) {
  const w = waves(v, n, false);
  return {
    crests: w.reduce((s, x) => s + x.crests, 0),
    amp: Math.max(0, ...w.map((x) => x.amp)),
    turn: Math.min(16, ...w.map((x) => x.dur)),
    orbits: w.length,
  };
}

// Every series must rise (or hold) step by step, and every step must change
// something you can see: two or more crests, or a taller crest, or a
// faster turn. A falling step is the bug round 1 had.
for (const v of [1, 2, 3] as V[]) {
  for (const key of ["A", "B", "C"] as const) {
    const s = TABLES[v][key];
    for (let i = 1; i < STEPS.length; i++) {
      const [c0, c1, a0, a1, d0, d1] = [s.crests[i - 1], s.crests[i], s.amp[i - 1], s.amp[i], s.dur[i - 1], s.dur[i]];
      if (c0 !== null && c1 !== null && (c1 < c0 || (a0 ?? 0) > (a1 ?? 0) || (d0 ?? 0) < (d1 ?? 0)))
        console.error(`aalto-2: direction ${v} orbit ${key} falls at ${STEPS[i]}`);
    }
  }
  for (let i = 1; i < STEPS.length; i++) {
    const a = energy(v, STEPS[i - 1]);
    const b = energy(v, STEPS[i]);
    if (!(b.crests - a.crests >= 2 || b.amp - a.amp >= 0.08 || a.turn / b.turn >= 1.15)) console.error(`aalto-2: direction ${v} step ${STEPS[i]} is not perceptible`);
  }
}

// ---------- Motion: on, or still as under reduced motion ----------

/** The page can be stilled by hand to judge the reduced-motion frame
 * without changing the device setting; the device setting stills it too. */
let stillNow = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stillSubs = new Set<() => void>();
function setStill(x: boolean) {
  stillNow = x;
  document.documentElement.toggleAttribute("data-sm-still", x);
  for (const f of stillSubs) f();
}
function useStill(): boolean {
  return React.useSyncExternalStore(
    (f) => {
      stillSubs.add(f);
      return () => stillSubs.delete(f);
    },
    () => stillNow,
  );
}

function wavePath(R: number, amp: number, crests: number, phase = 0): string {
  const n = Math.max(160, crests * 16);
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const r = R + amp * Math.sin(crests * a + phase);
    d += `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** The angle of the first dot or crest: evenly spaced, half a step past
 * the door. In the yellow states the resident stands at the door, and
 * production's first dot (towards the door) hides under it in a still
 * frame. */
const firstAngle = (n: number) => -Math.PI / 4 + Math.PI / n;

/** A group turning round the mark's centre. Its phase follows the page
 * clock, so a dot group replaced by a wave at the same tempo (7 -> 8)
 * carries on from the same angle instead of starting over. */
function Spin({ dur, rev, children }: { dur: number; rev?: boolean; children: ReactNode }) {
  const [delay] = useState(() => -((performance.now() / 1000) % dur));
  return (
    <g className="sm-spin" data-rev={rev ? "" : undefined} style={{ "--sm-dur": `${dur}s`, animationDelay: `${delay.toFixed(3)}s` } as React.CSSProperties}>
      {children}
    </g>
  );
}

function Dots({ subs, R, k }: { subs: SubMarkState[]; R: number; k: number }) {
  const n = subs.length;
  const r = (n <= 3 ? 1.3 : n <= 5 ? 1.15 : 1.0) * k;
  return (
    <Spin key={16} dur={16}>
      {subs.map((s, i) => {
        const a = firstAngle(n) + (i * 2 * Math.PI) / n;
        return <circle key={i} className="oh-sub sm-sub" data-state={s} r={s === "waiting" ? Math.max(r, 1.25 * k) : r} cx={(R * Math.cos(a)).toFixed(2)} cy={(R * Math.sin(a)).toFixed(2)} />;
      })}
    </Spin>
  );
}

/** One orbiting wave. On the first orbit the crests start where the dots
 * stood, and while the dots are melting in they ride the crests as beads. */
function WaveG({ w, bead, thread, k }: { w: Wave; bead: number; thread?: number; k: number }) {
  const a0 = firstAngle(w.crests);
  const phase = w.key === "A" ? Math.PI / 2 - w.crests * a0 : 0;
  return (
    <Spin key={`${w.key}${w.dur}`} dur={w.dur} rev={w.rev}>
      <path className="sm-wave" data-orbit={w.key} style={thread ? { strokeWidth: thread * k } : undefined} d={wavePath(w.R, w.amp, w.crests, phase)} />
      {bead > 0
        ? Array.from({ length: w.crests }, (_, i) => {
            const a = a0 + (i * 2 * Math.PI) / w.crests;
            const r = w.R + w.amp;
            return <circle key={i} className="oh-sub sm-sub sm-bead" data-state="working" r={(bead * k).toFixed(2)} cx={(r * Math.cos(a)).toFixed(2)} cy={(r * Math.sin(a)).toFixed(2)} />;
          })
        : null}
    </Spin>
  );
}

/** Workers that wait for the person ride the first wave as yellow dots (at
 * most three), so "a worker waits for you" survives any count. They turn
 * with the first wave. */
function Riders({ idle, w, k }: { idle: number; w: Wave; k: number }) {
  const n = Math.min(3, idle);
  if (!n) return null;
  return (
    <Spin key={`r${w.dur}`} dur={w.dur}>
      {Array.from({ length: n }, (_, i) => {
        const a = Math.PI / 12 + (i * 2 * Math.PI) / 3;
        return <circle key={i} className="oh-sub sm-sub" data-state="waiting" r={1.3 * k} cx={(w.R * Math.cos(a)).toFixed(2)} cy={(w.R * Math.sin(a)).toFixed(2)} />;
      })}
    </Spin>
  );
}

/** Processes: bars under the ring like a house's foundation, one each, at
 * most six (round D's recommendation, as in round 1). With the key disc
 * they move left so the disc covers none. */
function Bars({ procs, narrow, disc }: { procs: number; narrow: boolean; disc: boolean }) {
  const m = Math.min(6, procs);
  if (!m) return null;
  const w = narrow ? 2 : 2.4;
  const gap = narrow ? 0.9 : 1;
  const total = m * w + (m - 1) * gap;
  const x0 = disc ? Math.min(-total / 2, 2.6 - total) : -total / 2;
  const y = narrow ? 10.4 : 10.9;
  return (
    <g className="sm-base">
      {Array.from({ length: m }, (_, i) => (
        <rect key={i} className="sm-bar" style={{ animationDelay: `${(-i * 0.45).toFixed(2)}s` }} x={(x0 + i * (w + gap)).toFixed(2)} y={y} width={w} height={narrow ? 0.9 : 1.1} rx={0.45} />
      ))}
    </g>
  );
}

/** The round's layer over production's mark: the workers and processes. */
function Layer({ v, load, state, narrow = false, disc = false }: { v: V; load: Load; state: MarkState; narrow?: boolean; disc?: boolean }) {
  const subs = subMarks({ working: load.working, idle: load.idle });
  const n = subs.length;
  const k = narrow ? 0.8 : 1;
  const parts: ReactNode[] = [];
  if (n > 0 && n < STEPS[0]) parts.push(<Dots key="dots" subs={subs} R={RADII[narrow ? "narrow" : "wide"].A} k={k} />);
  const ws = waves(v, n, narrow);
  const bead = n >= STEPS[0] ? (at(BEAD, n) ?? 0) : 0;
  const thread = n >= STEPS[0] ? (at(THREAD, n) ?? 1.1) : 1.1;
  for (const w of ws) parts.push(<WaveG key={w.key} w={w} bead={w.key === "A" ? bead : 0} thread={w.key === "A" ? thread : undefined} k={k} />);
  if (ws.length) parts.push(<Riders key="riders" idle={load.idle} w={ws[0]} k={k} />);
  parts.push(<Bars key="bars" procs={load.procs} narrow={narrow} disc={disc} />);
  if (!n && !load.procs) return null;
  return (
    <svg className="oh-mark sm-layer" data-state={state} data-variant={narrow ? "ring" : undefined} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      {parts}
    </svg>
  );
}

// ---------- Turn states ----------

/** The production mark state of a row: round A's rule that a worker
 * waiting for you wins over running workers. */
function turnState(turn: Turn, load: Load): MarkState {
  return agentMark({
    activity: turn === "working" || turn === "key" ? "working" : "waiting",
    attentionLabel: turn === "new" ? "Uusi vastaus" : undefined,
    question: turn === "key",
    turnMark: turn === "read" ? "read" : undefined,
    spinoffWorking: turn !== "worker" && load.working > 0,
    spinoffIdle: turn === "worker",
  });
}

/** The Merkki disc on the mark's lower right corner. */
function KeyDisc() {
  return (
    <span className="sm-disc" aria-hidden="true">
      <Icon name="key" />
    </span>
  );
}

/** One mark as the strip draws it: production's mark plus the layer. */
function Cell({ v, load, turn, size = 20 }: { v: V; load: Load; turn: Turn; size?: number }) {
  const state = turnState(turn, load);
  return (
    <span className="sm-host" style={{ width: size, height: size, "--sm-s": `${size}px` } as React.CSSProperties} data-sm-subs={load.working + load.idle > 0 ? "" : undefined} data-sm-turn={turn}>
      <HabitatMark state={state} size={size} />
      <Layer v={v} load={load} state={state} disc={turn === "key"} />
      {turn === "key" ? <KeyDisc /> : null}
    </span>
  );
}

/** A strip cell's load: all workers work, except on "Worker odottaa
 * sinua", where one of them waits for you (none to show at zero). */
function stripLoad(turn: Turn, c: number, procs: number): Load | null {
  if (turn === "worker") return c ? { working: c - 1, idle: 1, procs } : null;
  return { working: c, idle: 0, procs };
}

// ---------- The strip ----------

const COUNTS = [0, 1, 3, 5, 7, 8, 10, 12, 16, 20, 24, 32];
const PROCS = [0, 2];

type Live = { v: V; load: Load };
const liveKey = (v: V, turn: Turn, l: Load) => `${v}:${turn}:${l.working}:${l.idle}:${l.procs}`;

/** Arrow keys on a strip move the choice to the neighbouring cell, skipping
 * the empty "–" cells, and choose it. */
function stripKeys(e: React.KeyboardEvent<HTMLTableElement>) {
  const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button.sm-pick");
  if (!d || !btn) return;
  // The picker switches direction on arrows at the document; inside a strip
  // they move the choice instead.
  e.preventDefault();
  e.stopPropagation();
  const rows = [...e.currentTarget.querySelectorAll("tbody tr")];
  const grid = rows.map((tr) => [...tr.querySelectorAll("td")]);
  let r = rows.indexOf(btn.closest("tr")!);
  let c = grid[r].indexOf(btn.closest("td")!);
  for (;;) {
    r += d[0];
    c += d[1];
    if (r < 0 || r >= grid.length || c < 0 || c >= grid[r].length) return;
    const next = grid[r][c].querySelector<HTMLButtonElement>("button.sm-pick");
    if (next) {
      next.focus();
      next.click();
      return;
    }
  }
}

/** A direction's strips. Memoised on the chosen cell's key (empty when the
 * sample shows another direction), so choosing redraws one or two scales
 * and not the hundreds of marks on the page. */
const Scale = React.memo(function Scale({ v, focus, current, recommended, chosen, pick }: { v: V; focus: Turn; current: boolean; recommended: boolean; chosen: string; pick: (v: V, turn: Turn, load: Load) => void }) {
  const keysOf = (turns: Turn[]) => turns.flatMap((t) => PROCS.flatMap((p) => COUNTS.map((c) => stripLoad(t, c, p)).filter((l): l is Load => !!l).map((l) => liveKey(v, t, l))));
  const has20 = keysOf(TURNS).includes(chosen);
  const has60 = keysOf([focus]).includes(chosen);
  const head = (size: number) => (
    <thead>
      <tr>
        <th scope="col" className="sm-rowhead" colSpan={2}>
          {size === 20 ? T.countHead : ""}
        </th>
        {COUNTS.map((c) => (
          <th key={c} scope="col">
            {c}
          </th>
        ))}
      </tr>
    </thead>
  );
  const row = (turn: Turn, p: number, size: number, first: boolean, hasChosen: boolean) => (
    <tr key={`${turn}-${p}`} data-first={first || undefined}>
      {first ? (
        <th scope="rowgroup" rowSpan={2} className="sm-rowhead sm-turnhead">
          {T.states[turn]}
        </th>
      ) : null}
      <th scope="row" className="sm-prochead" title={p ? `${p} prosessia` : "ei prosesseja"}>
        {p}
      </th>
      {COUNTS.map((c) => {
        const load = stripLoad(turn, c, p);
        if (!load)
          return (
            <td key={c}>
              <span className="sm-none">{T.noCell}</span>
            </td>
          );
        const on = liveKey(v, turn, load) === chosen;
        const entry = hasChosen ? on : first && p === PROCS[0] && turn === (size === 20 ? TURNS[0] : focus) && c === (turn === "worker" ? COUNTS[1] : COUNTS[0]);
        return (
          <td key={c}>
            <button type="button" className="sm-pick" aria-pressed={on} tabIndex={entry ? 0 : -1} aria-label={T.pickLabel(T.names[v - 1], T.states[turn], c, p)} onClick={() => pick(v, turn, load)}>
              <Cell v={v} load={load} turn={turn} size={size} />
            </button>
          </td>
        );
      })}
    </tr>
  );
  return (
    <section className="sm-scale" data-testid={`scale-${v}`} data-current={current || undefined}>
      <h2>
        <strong>{T.names[v - 1]}</strong>
        {recommended ? <em className="sm-rec">{T.recommended}</em> : null} {T.lines[v - 1]}
      </h2>
      <div className="sm-grids">
        <figure>
          <figcaption>{T.scaleHead}</figcaption>
          <table className="sm-grid" data-size={20} data-v={v} onKeyDown={stripKeys}>
            {head(20)}
            {TURNS.map((t) => (
              <tbody key={t}>{PROCS.map((p, i) => row(t, p, 20, i === 0, has20))}</tbody>
            ))}
          </table>
        </figure>
        <figure className="sm-zoom">
          <figcaption>{T.zoomHead(T.states[focus])}</figcaption>
          <table className="sm-grid" data-size={60} data-v={v} onKeyDown={stripKeys}>
            {head(60)}
            <tbody>{PROCS.map((p, i) => row(focus, p, 60, i === 0, has60))}</tbody>
          </table>
        </figure>
        <EnergyTable v={v} />
      </div>
    </section>
  );
});

/** The energy at every wave column, in numbers, so each step can be read
 * to go the right way. */
function EnergyTable({ v }: { v: V }) {
  const rows = STEPS.map((n) => ({ n, ...energy(v, n) }));
  return (
    <figure className="sm-energy">
      <figcaption>{T.energyHead}</figcaption>
      <table className="sm-grid sm-etable" data-testid={`energy-${v}`}>
        <thead>
          <tr>
            <th scope="col" className="sm-rowhead">
              {T.countHead}
            </th>
            {rows.map((r) => (
              <th key={r.n} scope="col">
                {r.n}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="sm-rowhead">
              {T.eCrests}
            </th>
            {rows.map((r) => (
              <td key={r.n}>{r.crests}</td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="sm-rowhead">
              {T.eAmp}
            </th>
            {rows.map((r) => (
              <td key={r.n}>{r.amp.toFixed(2).replace(".", ",")}</td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="sm-rowhead">
              {T.eTurn}
            </th>
            {rows.map((r) => (
              <td key={r.n}>{String(Number(r.turn.toFixed(1))).replace(".", ",")}</td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="sm-rowhead">
              {T.eOrbits}
            </th>
            {rows.map((r) => (
              <td key={r.n}>{r.orbits}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </figure>
  );
}

/** The one live sample. It animates the chosen direction, state and count
 * at 120 px with its 20 px row-size copy (the page's only other moving
 * mark), can step through the counts by itself, and pauses while it is
 * off-screen. Under reduced motion or Liike pois it is still too; stepping
 * still runs there when asked for, because it changes the count in place
 * rather than moving anything. */
const CYCLE = [3, 5, 7, 8, 10, 12, 16, 20, 24, 32];
function LiveSample({ live, setLive, turn }: { live: Live; setLive: (f: (l: Live) => Live) => void; turn: Turn }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(true);
  // While stepping, the count lives here so a step redraws only the sample.
  const [stepN, setStepN] = useState<number | null>(null);
  const stepping = stepN !== null;
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  React.useEffect(() => {
    if (!stepping || !seen) return;
    const t = setInterval(() => setStepN((n) => CYCLE.find((c) => c > (n ?? 0)) ?? CYCLE[0]), 1800);
    return () => clearInterval(t);
  }, [stepping, seen]);
  const load = stepN === null ? live.load : { ...live.load, working: Math.max(0, stepN - live.load.idle) };
  /** Stops stepping and keeps the count it reached. */
  const settle = (f: (l: Load) => Load = (l) => l) => {
    setStepN(null);
    setLive((l) => ({ ...l, load: f(load) }));
  };
  // A new choice from the strip or the direction buttons ends stepping.
  React.useEffect(() => setStepN(null), [live]);
  const setLoad = (f: (l: Load) => Load) => settle(f);
  const step = (id: string, label: string, f: (l: Load) => Load) => (
    <button type="button" className="ra-event sm-step" data-testid={id} aria-label={label} onClick={() => setLoad(f)}>
      {id.endsWith("plus") ? "+" : "−"}
    </button>
  );
  const clamp = (x: number, hi: number) => Math.max(0, Math.min(hi, x));
  return (
    <section ref={ref} className="sm-live" data-testid="live" data-sm-live="" data-sm-offscreen={seen ? undefined : ""} aria-label={T.liveHead}>
      <div className="sm-live-marks">
        <Cell v={live.v} load={load} turn={turn} size={120} />
        <Cell v={live.v} load={load} turn={turn} size={20} />
      </div>
      <div className="sm-live-body">
        <p className="sm-live-what" data-testid="live-what">
          <strong>{T.liveHead}:</strong> {T.names[live.v - 1]} · {T.states[turn]} · {T.said(load.working + load.idle, load.idle, load.procs) || T.noWork}
        </p>
        <div className="sm-live-controls">
          <span className="ra-events" role="group" aria-label={T.liveDirection}>
            {([1, 2, 3] as V[]).map((x) => (
              <button key={x} type="button" className="ra-event" data-testid={`live-v${x}`} aria-pressed={live.v === x} onClick={() => setLive((l) => ({ ...l, v: x }))}>
                {x}
              </button>
            ))}
          </span>
          <span>
            {T.workers} {step("sub-minus", T.minus, (l) => ({ ...l, working: clamp(l.working - (l.working > 16 ? 4 : l.working > 12 ? 2 : 1), 40) }))}
            <output data-testid="sub-count">{load.working + load.idle}</output>
            {step("sub-plus", T.plus, (l) => ({ ...l, working: clamp(l.working + (l.working >= 16 ? 4 : l.working >= 12 ? 2 : 1), 40) }))}
          </span>
          <span>
            {T.waitingWorkers} {step("idle-minus", T.minus, (l) => ({ ...l, idle: clamp(l.idle - 1, 4) }))}
            <output>{load.idle}</output>
            {step("idle-plus", T.plus, (l) => ({ ...l, idle: clamp(l.idle + 1, 4) }))}
          </span>
          <span>
            {T.processes} {step("proc-minus", T.minus, (l) => ({ ...l, procs: clamp(l.procs - 1, 8) }))}
            <output data-testid="proc-count">{load.procs}</output>
            {step("proc-plus", T.plus, (l) => ({ ...l, procs: clamp(l.procs + 1, 8) }))}
          </span>
          <button type="button" className="ra-event" data-testid="live-step" aria-pressed={stepping} onClick={() => (stepping ? settle() : setStepN(load.working + load.idle))}>
            {T.cycleHead}
          </button>
        </div>
        <p className="sm-live-hint">{T.liveHint}</p>
      </div>
    </section>
  );
}

/** All three directions side by side at the live sample's load, still. */
function Try({ load, turn }: { load: Load; turn: Turn }) {
  return (
    <section className="sm-try" data-testid="try">
      <h2>
        <strong>{T.tryHead}</strong> · {T.states[turn]} · {T.said(load.working + load.idle, load.idle, load.procs) || T.noWork}
      </h2>
      <div className="sm-try-marks">
        {([1, 2, 3] as V[]).map((v) => (
          <figure key={v}>
            <Cell v={v} load={load} turn={turn} size={20} />
            <Cell v={v} load={load} turn={turn} size={60} />
            <figcaption>{T.names[v - 1]}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

// ---------- Rails: a heavy evening ----------

type Section = "yours" | "running" | "quiet";
type Row = { id: string; title: string; ws: string; section: Section; ago: number; said: string; turn: Turn; act?: "working" | "waiting" | "waiting_background"; load: Load; unseen?: boolean };
const WS = { sivu: "kotisivu", arkisto: "arkisto", palvelin: "kotipalvelin" };
const wsOf = (id: string) => ({ [WS.sivu]: "Kotisivu", [WS.arkisto]: "Arkisto", [WS.palvelin]: "Kotipalvelin" })[id] ?? id;
const L = (working: number, idle = 0, procs = 0): Load => ({ working, idle, procs });

const BASE_ROWS: Row[] = [
  { id: "lupa", title: "Varmuuskopioiden siivous", ws: WS.palvelin, section: "yours", ago: 1, said: "Kysyy lupaa työkalulle", turn: "key", load: L(16, 0, 1), unseen: true },
  { id: "tarkistus", title: "Käännösten tarkistus", ws: WS.sivu, section: "yours", ago: 2, said: "Worker pysähtyi · odottaa sinua", turn: "worker", load: L(3, 1), unseen: true },
  { id: "pakkaus", title: "Kuvien pakkaus", ws: WS.arkisto, section: "yours", ago: 4, said: "Uusi vastaus", turn: "new", load: L(12, 0, 2), unseen: true },
  { id: "haku", title: "Sivuston haku", ws: WS.sivu, section: "yours", ago: 30, said: "Luettu · odottaa vastaustasi", turn: "read", load: L(5) },
  { id: "kaannos", title: "Sivuston käännökset 24 kielelle", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee", turn: "working", act: "working", load: L(24) },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 2, said: "Työskentelee", turn: "working", act: "working", load: L(0, 0, 2) },
  { id: "testit", title: "Testikattavuus", ws: WS.palvelin, section: "running", ago: 3, said: "Odottaa taustatyötä", turn: "working", act: "waiting_background", load: L(8, 0, 3) },
  { id: "arkisto", title: "Arkiston indeksointi", ws: WS.arkisto, section: "running", ago: 5, said: "Worker työskentelee", turn: "working", act: "waiting", load: L(32, 0, 1) },
  { id: "ohjeet", title: "Käyttöohjeiden päivitys", ws: WS.sivu, section: "running", ago: 6, said: "Worker työskentelee", turn: "working", act: "waiting", load: L(7) },
  { id: "ajurit", title: "Tulostimen ajurit", ws: WS.palvelin, section: "running", ago: 8, said: "Odottaa taustatyötä", turn: "working", act: "waiting_background", load: L(0, 0, 1) },
  { id: "kehitys", title: "Kehityspalvelin", ws: WS.sivu, section: "quiet", ago: 40, said: "Odottaa", turn: "working", act: "waiting", load: L(0, 0, 1) },
  { id: "levy", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 90, said: "Odottaa", turn: "working", act: "waiting", load: L(0) },
];

function rowState(r: Row): MarkState {
  if (r.turn !== "working") return turnState(r.turn, r.load);
  return agentMark({ activity: r.act, spinoffWorking: r.load.working > 0, spinoffIdle: !r.load.working && r.load.idle > 0 });
}

function model(r: Row, sel: string): AgentNavModel {
  const extra = T.said(r.load.working + r.load.idle, r.load.idle, r.load.procs);
  const yellow = r.turn !== "working";
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: wsOf(r.ws),
    changedAt: REAL_NOW - r.ago * 60_000,
    activity: yellow ? (r.turn === "key" ? "working" : "waiting") : (r.act ?? "waiting"),
    attentionLabel: r.turn === "new" ? r.said : undefined,
    question: r.turn === "key",
    turnMark: r.turn === "read" ? "read" : undefined,
    // A worker waiting for you keeps the row the person's turn (round A).
    spinoffWorking: r.turn === "worker" ? false : r.load.working > 0,
    spinoffIdle: r.turn === "worker" || (!r.load.working && r.load.idle > 0),
    // The round draws the workers and processes itself: production's dots,
    // drifting door and service dot stay off.
    spinoffCounts: undefined,
    backgroundRunning: false,
    activityLabel: r.said,
    controlLabel: "",
    detail: [wsOf(r.ws), r.said, extra].filter(Boolean).join(" · "),
    selected: sel === r.id,
  };
}

type Part = { cls: string; parent: string; node: ReactNode };
type DecorItem = { key: string; li: string; attrs: Record<string, string>; parts: Part[] };

/** Portals the round's layer into production rows and sets their data
 * attributes. A row that changes section remounts, so the slots are found
 * again after every change under the root. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.li, i.attrs, i.parts.map((p) => [p.cls, p.parent])]));
  React.useEffect(() => {
    const wanted = JSON.parse(sig) as [string, string, Record<string, string>, [string, string][]][];
    const sync = () => {
      const next: Record<string, HTMLElement> = {};
      for (const el of root.current?.querySelectorAll<HTMLElement>("[data-sm]") ?? []) {
        for (const k of Object.keys(el.dataset)) if (k.startsWith("sm")) delete el.dataset[k];
      }
      for (const el of root.current?.querySelectorAll<HTMLElement>(".sm-slot") ?? []) {
        if (!wanted.some(([key, , , parts]) => parts.some(([cls]) => el.dataset.slot === `${key}:${cls}`))) el.remove();
      }
      for (const [key, li, attrs, parts] of wanted) {
        const host = root.current?.querySelector<HTMLElement>(li);
        if (!host) continue;
        host.dataset.sm = "";
        for (const [k, val] of Object.entries(attrs)) host.dataset[k] = val;
        for (const [cls, parent] of parts) {
          const p = parent ? host.querySelector<HTMLElement>(parent) : host;
          if (!p) continue;
          let el = p.querySelector<HTMLElement>(`:scope > .sm-slot[data-slot="${key}:${cls}"]`);
          if (!el) {
            el = document.createElement("span");
            el.className = `sm-slot ${cls}`;
            el.dataset.slot = `${key}:${cls}`;
            p.append(el);
          }
          next[`${key}:${cls}`] = el;
        }
      }
      setSlots((old) => (Object.keys(old).length === Object.keys(next).length && Object.entries(next).every(([k, val]) => old[k] === val) ? old : next));
    };
    sync();
    let frame = 0;
    const o = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    });
    if (root.current) o.observe(root.current, { childList: true, subtree: true });
    return () => {
      o.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [root, sig]);
  return (
    <>
      {items.map((it) => (
        <Fragment key={it.key}>{it.parts.map((p) => (slots[`${it.key}:${p.cls}`] ? <Fragment key={p.cls}>{createPortal(p.node, slots[`${it.key}:${p.cls}`])}</Fragment> : null))}</Fragment>
      ))}
    </>
  );
}

function Rail({ v, rows, sel, setSel, narrow = false, phone = false, workspaces = false, testId }: { v: V; rows: Row[]; sel: string; setSel: (id: string) => void; narrow?: boolean; phone?: boolean; workspaces?: boolean; testId: string }) {
  const root = useRef<HTMLDivElement>(null);
  const by = (sec: Section) =>
    rows
      .filter((r) => r.section === sec)
      .sort((a, b) => a.ago - b.ago)
      .map((r) => model(r, sel));
  const ws = [...new Set(rows.map((r) => r.ws))].sort();
  const decor: DecorItem[] = rows.map((r) => {
    const state = rowState(r);
    const parent = narrow ? "a.ah-now-dot" : ".ah-row-mark-hit";
    const attrs: Record<string, string> = { smV: String(v) };
    if (r.load.working + r.load.idle > 0) attrs.smSubs = "";
    if (r.turn === "worker") attrs.smTurn = "worker";
    if (r.unseen) attrs.smUnseen = "";
    const parts: Part[] = [{ cls: "sm-over", parent, node: <Layer v={v} load={r.load} state={state} narrow={narrow} disc={r.turn === "key"} /> }];
    if (r.turn === "key") parts.push({ cls: "sm-corner", parent, node: <KeyDisc /> });
    return { key: r.id, li: `li[data-testid="agent-item-${r.id}"]`, attrs, parts };
  });
  return (
    <div
      ref={root}
      className={`ah-rail sm-rail${narrow ? " ah-rail-collapsed sm-narrow" : ""}${phone ? " sm-phone-rail" : ""}`}
      data-testid={testId}
      data-v={v}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        const href = a.getAttribute("href") ?? "";
        if (href.startsWith("/c/")) {
          const id = href.slice(3);
          setSel(id);
          const r = rows.find((x) => x.id === id);
          if (r) toastSink(T.selected([r.title, r.said, T.said(r.load.working + r.load.idle, r.load.idle, r.load.procs)].filter(Boolean).join(" · ")));
        } else toastSink(T.notHere);
      }}
    >
      <div className="ah-rail-content sm-scroll">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />} />
        {workspaces && !narrow ? (
          <section className="ah-rail-workspaces sm-wslist" aria-label="Työtilat">
            <h2 className="ah-rail-section-head">Työtilat</h2>
            <ul>
              {ws.map((w) => {
                const yoursN = rows.filter((r) => r.ws === w && r.section === "yours").length;
                const runningN = rows.filter((r) => r.ws === w && r.section === "running").length;
                return (
                  <WorkspaceNavRow
                    key={w}
                    name={wsOf(w)}
                    href={`/w/${w}`}
                    hint={yoursN ? { kind: "attention", count: yoursN, text: `${yoursN} odottaa sinua` } : runningN ? { kind: "working", text: `${runningN} työskentelee` } : undefined}
                    summary={[yoursN ? `${yoursN} odottaa sinua` : "", runningN ? `${runningN} työskentelee` : ""].filter(Boolean).join(" · ")}
                  />
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
      <Decor root={root} items={decor} />
    </div>
  );
}

function Phone({ v, sel, setSel }: { v: V; sel: string; setSel: (id: string) => void }) {
  const total = BASE_ROWS.filter((r) => r.section === "yours").length;
  return (
    <div className="sm-phone" data-testid="phone">
      <div className="sm-toolbar">
        <ControlButton size="row" variant="quiet" className="ah-navigation-open" aria-label={T.badgeSaid(total)} data-testid="phone-menu">
          <Icon name="menu" />
          <span className="ah-navigation-badge" aria-hidden="true">
            {total}
          </span>
        </ControlButton>
        <span className="sm-toolbar-title">{T.phoneTitle}</span>
      </div>
      <Rail v={v} rows={BASE_ROWS} sel={sel} setSel={setSel} phone testId="rail-phone" />
    </div>
  );
}

// ---------- The review page ----------

/** The recommended direction; result.md gives the reasons. */
const RECOMMENDED: V = 2;

/** The selected direction's rails; memoised so the live sample's changes
 * do not redraw them. */
const Rails = React.memo(function Rails({ v, sel, setSel }: { v: V; sel: string; setSel: (id: string) => void }) {
  return (
    <>
      <p className="sm-current">
        {T.current} <strong>{T.names[v - 1]}</strong>
      </p>
      <div className="sm-cols">
        <figure className="sm-fig sm-fig-wide">
          <figcaption>{T.colWide}</figcaption>
          <Rail v={v} rows={BASE_ROWS} sel={sel} setSel={setSel} workspaces testId="rail-wide" />
        </figure>
        <figure className="sm-fig sm-fig-narrow">
          <figcaption>{T.colNarrow}</figcaption>
          <Rail v={v} rows={BASE_ROWS} sel={sel} setSel={setSel} narrow testId="rail-narrow" />
        </figure>
        <figure className="sm-fig sm-fig-phone">
          <figcaption>{T.colPhone}</figcaption>
          <Phone v={v} sel={sel} setSel={setSel} />
        </figure>
      </div>
    </>
  );
});

function Stage({ v }: { v: V }) {
  const [focus, setFocus] = useState<Turn>("working");
  const still = useStill();
  const [live, setLive] = useState<Live>({ v, load: { working: 8, idle: 0, procs: 2 } });
  const pick = React.useCallback((x: V, turn: Turn, load: Load) => {
    setLive({ v: x, load });
    setFocus(turn);
  }, []);
  const [sel, setSel] = useState("");
  const [message, setMessage] = useState("");
  toastSink = setMessage;
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(t);
  }, [message]);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(v));
    location.search = p.toString();
  };
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div className="ra-review" data-v={v}>
          <div className="ra-top">
          <header className="ra-bar">
            <strong className="ra-title">{T.title}</strong>
            <p className="ra-intro">{T.intro}</p>
            <ol className="ra-lines" data-testid="direction-lines">
              {T.lines.map((l, i) => (
                <li key={l} data-current={i + 1 === v || undefined}>
                  <strong>{T.names[i]}</strong>
                  {i + 1 === RECOMMENDED ? <em className="sm-rec">{T.recommended}</em> : null} {l}
                </li>
              ))}
            </ol>
            <div className="ra-controls">
              <label>
                {T.theme}{" "}
                <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
                  <option value="light">{T.themes.light}</option>
                  <option value="dark">{T.themes.dark}</option>
                </select>
              </label>
              <button type="button" className="ra-event" data-testid="motion" aria-pressed={still} onClick={() => setStill(!still)}>
                {T.still}
              </button>
              <span className="ra-events" role="group" aria-label={T.focusHead}>
                <span>{T.focusHead}</span>
                {TURNS.map((s) => (
                  <button key={s} type="button" className="ra-event" data-testid={`st-${s}`} aria-pressed={focus === s} onClick={() => setFocus(s)}>
                    {T.states[s]}
                  </button>
                ))}
              </span>
            </div>
          </header>
          <LiveSample live={live} setLive={setLive} turn={focus} />
          </div>
          {([1, 2, 3] as V[]).map((x) => (
            <Scale key={x} v={x} focus={focus} current={x === v} recommended={x === RECOMMENDED} chosen={live.v === x ? liveKey(x, focus, live.load) : ""} pick={pick} />
          ))}
          <Try load={live.load} turn={focus} />
          <Rails v={v} sel={sel} setSel={setSel} />
          {message ? (
            <p className="ra-toast" role="status">
              {message}
            </p>
          ) : null}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- No host: the page makes no requests ----------

window.fetch = async () => new Response("", { status: 404 });

document.documentElement.dataset.theme = theme;
document.documentElement.lang = "fi";
document.documentElement.toggleAttribute("data-sm-still", stillNow);
const root = createRoot(document.getElementById("root")!);
const stageSink = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
const variants = T.names.map((_, i) => () => <Stage key={i} v={(i + 1) as V} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(T.names.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
T.names.forEach((n, i) => {
  const button = document.createElement("button");
  button.className = "proto-picker-item";
  button.textContent = n;
  if (i === startAt) {
    button.setAttribute("data-active", "");
    button.setAttribute("aria-current", "true");
  }
  picker.append(button);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
