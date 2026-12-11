import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit, kierros F4: Päivän ja Yön oma sävy";
export const check = {
  ready: '[data-testid="ladder-cmp"]',
  clicks: [
    ['[data-testid="ev-reply"]', '[data-testid="ev-read"]', '[data-testid="rail-wide"] li[data-testid="agent-item-haku"] a'],
    ['[data-testid="ev-worker"]', '[data-testid="ev-replay"]', '[data-testid="rail-phone-dark"] li[data-testid="agent-item-ohjeet"] a'],
    ['[data-testid="mo-live"]', '[data-testid="ev-reply"]', '[data-testid="rail-wide-dark"] li[data-testid="agent-item-reitti"] a', '[data-testid="ev-reset"]'],
    ['[data-testid="ev-reply"]', '[data-testid="ev-worker"]', '[data-testid="rail-wide"] li[data-testid="agent-item-kaannos"] a'],
    ['[data-testid="ev-reply"]', '[data-testid="ev-read"]', '[data-testid="rail-phone"] li[data-testid="agent-item-haku"] a'],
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
import { agentMark, markDrifts, subMarks } from "../../../../web/src/components/markState";
import { type AgentNavModel, NowSections, WorkspaceNavRow } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { T } from "./text";
import "./round.css";

// Status marks round F4 (proto-status-marks), a riff on round F3's decided
// direction 1 Indigo: Päivä and Yö may now have their own hue for the waiting
// family, so a direction is a pair (Päivä hue, Yö hue) and both themes are
// drawn side by side, each inside its own data-theme pane. Below is F3's
// header, kept for the form. F3 (proto-status-marks), a riff on round F's direction 1:
// the same form as F and F2, with no amber, yellow, ochre or brown anywhere
// on the page; four hues from across the wheel carry the whole waiting
// family (your turn, a worker waiting for you, the corner disc, permission).
// What follows is round F's header, kept for the form.
// Round F (proto-status-marks): "the agent waits for
// something", rethought. In production the person's turn is a resident that
// knocks at the door (and, past three workers, into the figure beside the
// mark), a read reply leaves a hollow resident in the door's corner, and a
// worker waiting for the person blinks. The round replaces the waiting
// family with one rule shared by all directions: the resident stays home,
// waiting stands still, only work moves, the turn hue is always the person's turn
// and Merkki's the turn hue disc says that something is asked. Three ways to carry
// the waiting:
// 1 Hiljaa kotona: colour and the resident only, no motion.
// 2 Ovi auki: the door's width is the gauge (shut, ajar, normal, wide).
// 3 Valo ikkunassa: a light fills the house on the person's turn.
// Workers stay Kiertolaiset (round A, dots in their own colours) and Kehät
// (round D) beyond seven. The production mark is the row's mark; the round
// restyles it through data attributes on its host and portals its own layer
// into production rows (Decor). No iframes, no network, all synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3 | 4 | 5;
/** The round's waiting family. hold = waits on something that is not the
 * person: its workers, a background process or a scheduled wake. */
type Fw = "work" | "hold" | "turn" | "read" | "done";
type Ask = "key" | "question";
type Load = { working: number; idle: number };
type Case = {
  id: keyof typeof T.cols;
  fw: Fw;
  load: Load;
  ask?: Ask;
  proc?: boolean;
  wake?: boolean;
  worker?: boolean;
};

const L = (working: number, idle = 0): Load => ({ working, idle });

/** Production's own state for a case, as agentMark maps it today. */
function prodInput(c: Pick<Case, "fw" | "load" | "ask" | "proc" | "worker">) {
  const anyWork = c.load.working > 0;
  return {
    activity: (c.fw === "work" ? "working" : c.proc ? "waiting_background" : "waiting") as "working" | "waiting" | "waiting_background",
    attentionLabel: c.fw === "turn" && !c.worker && c.ask !== "question" ? "x" : undefined,
    question: c.ask === "question",
    turnMark: c.fw === "read" ? ("read" as const) : undefined,
    spinoffWorking: anyWork,
    spinoffIdle: !anyWork && c.load.idle > 0,
  };
}

// ---------- Kiertolaiset and Kehät (rounds A and D) ----------

function wavePath(R: number, amp: number, crests: number, phase = 0): string {
  const n = Math.max(96, crests * 10);
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const r = R + amp * Math.sin(crests * a + phase);
    d += `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** The workers over production's mark: one dot each to seven in their own
 * colours (Kiertolaiset), concentric waves beyond (Kehät). A worker waiting
 * for the person is a steady dot in the direction hue; it never blinks. */
function Layer({ load, narrow = false }: { load: Load; narrow?: boolean }) {
  const subs = subMarks(load);
  const n = subs.length;
  if (!n) return null;
  const k = narrow ? 0.8 : 1;
  const R = narrow ? 7.1 : 5.6;
  const parts: ReactNode[] = [];
  if (n <= 7) {
    const r = (n <= 3 ? 1.3 : n <= 5 ? 1.15 : 1.0) * k;
    parts.push(
      <g key="dots" className="fw-spin" style={{ "--fw-dur": "16s" } as React.CSSProperties}>
        {subs.map((s: SubMarkState, i: number) => {
          const a = -Math.PI / 4 + (i * 2 * Math.PI) / n;
          return <circle key={i} className="oh-sub fw-sub" data-state={s} r={s === "waiting" ? Math.max(r, 1.45 * k) : r} cx={(R * Math.cos(a)).toFixed(2)} cy={(R * Math.sin(a)).toFixed(2)} />;
        })}
      </g>,
    );
  } else {
    const layers = n >= 32 ? 3 : n >= 16 ? 2 : 1;
    const tall = (n >= 12 && n < 16) || (n >= 24 && n < 32);
    const radii = narrow ? [[7.1], [6.4, 7.8], [6.0, 7.0, 8.0]][layers - 1] : [[5.6], [4.5, 6.7], [4.0, 5.6, 7.2]][layers - 1];
    const amp = (layers === 3 ? 0.42 : tall ? 0.85 : 0.45) * (narrow ? 0.55 : 1);
    radii.forEach((r, i) =>
      parts.push(
        <g key={`w${i}`} className="fw-spin" data-rev={i % 2 ? "" : undefined} style={{ "--fw-dur": `${14 + i * 4}s` } as React.CSSProperties}>
          <path className="fw-wave" d={wavePath(r, amp, 8, i * (Math.PI / 8))} />
        </g>,
      ),
    );
    const riders = Math.min(3, load.idle);
    const rr = layers >= 2 ? radii[radii.length - 1] : R;
    for (let i = 0; i < riders; i++) {
      const a = -Math.PI / 4 + (i * 2 * Math.PI) / 3;
      parts.push(<circle key={`r${i}`} className="oh-sub fw-sub" data-state="waiting" r={1.45 * k} cx={(rr * Math.cos(a)).toFixed(2)} cy={(rr * Math.sin(a)).toFixed(2)} />);
    }
  }
  return (
    <svg className="oh-mark fw-layer" data-variant={narrow ? "ring" : undefined} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      {parts}
    </svg>
  );
}

/** Merkki's disc on the mark's lower corner (round lupa-palkissa). */
function Disc({ kind }: { kind: Ask }) {
  return (
    <span className="fw-disc" aria-hidden="true">
      <Icon name={kind === "key" ? "key" : "question"} />
    </span>
  );
}

// ---------- The ladder: every waiting state in one row ----------

const CASES: Case[] = [
  { id: "work", fw: "work", load: L(0) },
  { id: "work3", fw: "work", load: L(3) },
  { id: "hold3", fw: "hold", load: L(3) },
  { id: "hold12", fw: "hold", load: L(12) },
  { id: "proc", fw: "hold", load: L(0), proc: true },
  { id: "wake", fw: "hold", load: L(0), wake: true },
  { id: "turn", fw: "turn", load: L(0) },
  { id: "worker", fw: "turn", load: L(2, 1), worker: true },
  { id: "key", fw: "turn", load: L(0), ask: "key" },
  { id: "ask", fw: "turn", load: L(0), ask: "question" },
  { id: "read", fw: "read", load: L(0) },
  { id: "read5", fw: "read", load: L(5) },
  { id: "done", fw: "done", load: L(0) },
];

/** One mark as the round draws it: production's mark under the round's
 * waiting family, the workers' layer and Merkki's disc. */
function RoundMark({ c, narrow }: { c: Case; narrow?: boolean }) {
  const state = agentMark(prodInput(c));
  const subs = c.load.working + c.load.idle > 0;
  if (narrow) {
    return (
      <span className="ah-now-dot fw-mini-dot" data-fw={c.fw} data-fw-subs={subs ? "" : undefined}>
        <span className="ah-now-dot-letters" aria-hidden="true">KS</span>
        <HabitatMark className="ah-now-dot-ring" variant="ring" state={state} size={40} />
        <Layer load={c.load} narrow />
        {c.ask ? <Disc kind={c.ask} /> : null}
      </span>
    );
  }
  return (
    <span className="fw-host" data-fw={c.fw} data-fw-subs={subs ? "" : undefined}>
      <HabitatMark state={state} size={20} />
      <Layer load={c.load} />
      {c.ask ? <Disc kind={c.ask} /> : null}
    </span>
  );
}

function Ladder({ v }: { v: V }) {
  const Mark = RoundMark;
  const row = (label: string, cell: (c: Case) => ReactNode, cls?: string) => (
    <tr className={cls}>
      <th scope="row" className="fw-rowhead">{label}</th>
      {CASES.map((c) => (
        <td key={c.id}>{cell(c)}</td>
      ))}
    </tr>
  );
  return (
    <div className="fw-scroll">
      <table className="ah-rail fw-ladder" data-testid={`ladder-${v}`}>
        <thead>
          <tr>
            <th scope="col" />
            {CASES.map((c) => (
              <th key={c.id} scope="col">{T.cols[c.id]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row(T.rowSize, (c) => <Mark c={c} />)}
          {row(T.zoomSize, (c) => <span className="fw-zoom"><Mark c={c} /></span>, "fw-zoom-row")}
          {row(T.narrowSize, (c) => <Mark c={c} narrow />)}
        </tbody>
      </table>
    </div>
  );
}


type Pair = { day: string; night: string };
/** Direction = pair (Päivä hue, Yö hue). Values are the waiting-family token's two values. */
const PAIRS: Pair[] = [
  { day: "#5a49d1", night: "#a99dff" }, // Indigo / Indigo (decided baseline)
  { day: "#5a49d1", night: "#62b8ff" }, // Indigo / Taivas
  { day: "#1a78dc", night: "#a99dff" }, // Taivas / Indigo
  { day: "#2d5fe0", night: "#62b8ff" }, // Syvä taivas / Taivas
  { day: "#b3249e", night: "#62b8ff" }, // Magenta / Taivas
];
type ThemeName = "light" | "dark";
const THEMES: ThemeName[] = ["light", "dark"];
const hueOf = (v: V, t: ThemeName) => (t === "light" ? PAIRS[v - 1].day : PAIRS[v - 1].night);
// Production token values the hue must stay clear of (colors.css).
const NEIGHBOURS = {
  light: { rail: "#eef2e8", work: "#2c6e3f", done: "#0f6f78" },
  dark: { rail: "#0a0f0d", work: "#8fe36b", done: "#86dba6" },
};
function lum(h: string) {
  const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}
function ratio(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)];
  return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(1);
}
function oklab(h: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** OKLab distance x100: under ~15 reads as the same family at 20 px. */
function dist(a: string, b: string) {
  const x = oklab(a);
  const y = oklab(b);
  return (100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])).toFixed(0);
}
/** A themed pane: tokens of one theme with the pair's hue for that theme. */
function Pane({ v, theme: t, className, children }: { v: V; theme: ThemeName; className?: string; children: ReactNode }) {
  return (
    <div data-theme={t} data-v={v} className={`fw-pane fw-on ${className ?? ""}`} style={{ "--tc": hueOf(v, t) } as React.CSSProperties}>
      {children}
    </div>
  );
}
/** The tokens each pair proposes, with contrast on the rail and distance from the neighbours. */
function Tokens() {
  const cell = (v: V, t: ThemeName) => {
    const h = hueOf(v, t);
    const n = NEIGHBOURS[t];
    return [
      <td key={`${t}h`}><i style={{ background: h }} />{h}</td>,
      <td key={`${t}c`}>{ratio(h, n.rail)} : 1</td>,
      <td key={`${t}w`}>{dist(h, n.work)}</td>,
      <td key={`${t}d`}>{dist(h, n.done)}</td>,
    ];
  };
  return (
    <table className="fw-tok" data-testid="tokens">
      <thead>
        <tr>
          <th rowSpan={2}>Suunta (Päivä / Yö)</th>
          <th colSpan={4}>Päivä (palkin tausta {NEIGHBOURS.light.rail}, vihreä {NEIGHBOURS.light.work}, sinivihreä {NEIGHBOURS.light.done})</th>
          <th colSpan={4}>Yö (palkin tausta {NEIGHBOURS.dark.rail}, vihreä {NEIGHBOURS.dark.work}, sinivihreä {NEIGHBOURS.dark.done})</th>
        </tr>
        <tr>
          {THEMES.flatMap((t) => [<th key={`${t}1`}>Väri</th>, <th key={`${t}2`}>Kontrasti</th>, <th key={`${t}3`}>Etäisyys työn vihreästä</th>, <th key={`${t}4`}>Etäisyys valmiin sinivihreästä</th>])}
        </tr>
      </thead>
      <tbody>
        {PAIRS.map((_, i) => (
          <tr key={i}>
            <th scope="row">{T.names[i]}</th>
            {cell((i + 1) as V, "light")}
            {cell((i + 1) as V, "dark")}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const CMP: Case["id"][] = ["work", "hold3", "turn", "worker", "key", "ask", "read", "done"];

/** Every pair: Päivä and Yö side by side, the same states in the same order. */
function Compare() {
  const cases = CASES.filter((c) => CMP.includes(c.id));
  return (
    <div className="fw-pairs" data-testid="ladder-cmp">
      {PAIRS.map((_, i) => {
        const v = (i + 1) as V;
        return (
          <section key={v} className="fw-pair">
            <h3 className="fw-pairhead">{T.names[i]}</h3>
            <div className="fw-sides">
              {THEMES.map((t) => (
                <Pane key={t} v={v} theme={t} className="fw-side">
                  <div className="fw-scroll">
                    <table className="ah-rail fw-ladder fw-cmp">
                      <thead>
                        <tr>
                          <th scope="col" className="fw-themehead">{T.themes[t]} <i style={{ background: hueOf(v, t) }} /></th>
                          {cases.map((c) => (
                            <th key={c.id} scope="col">{T.cols[c.id]}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <th scope="row" className="fw-rowhead">{T.rowSize}</th>
                          {cases.map((c) => (
                            <td key={c.id}><RoundMark c={c} /></td>
                          ))}
                        </tr>
                        <tr className="fw-zoom-row">
                          <th scope="row" className="fw-rowhead">{T.zoomSize}</th>
                          {cases.map((c) => (
                            <td key={c.id}><span className="fw-zoom"><RoundMark c={c} /></span></td>
                          ))}
                        </tr>
                        <tr>
                          <th scope="row" className="fw-rowhead">{T.narrowSize}</th>
                          {cases.map((c) => (
                            <td key={c.id}><RoundMark c={c} narrow /></td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </Pane>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------- Rails: one evening ----------

type Section = "yours" | "running" | "quiet";
type Row = Case & { rid: string; title: string; ws: string; section: Section; ago: number; said: string };
const WS = { sivu: "kotisivu", arkisto: "arkisto", palvelin: "kotipalvelin" };
const wsOf = (id: string) => ({ [WS.sivu]: "Kotisivu", [WS.arkisto]: "Arkisto", [WS.palvelin]: "Kotipalvelin" })[id] ?? id;

const BASE_ROWS: Row[] = [
  { rid: "tarkistus", id: "worker", title: "Käännösten tarkistus", ws: WS.sivu, section: "yours", ago: 2, said: "Worker odottaa sinua · 2 työskentelee", fw: "turn", load: L(2, 1), worker: true },
  { rid: "pakkaus", id: "turn", title: "Kuvien pakkaus", ws: WS.arkisto, section: "yours", ago: 4, said: "Uusi vastaus", fw: "turn", load: L(0) },
  { rid: "varmuus", id: "key", title: "Varmuuskopioiden siivous", ws: WS.palvelin, section: "yours", ago: 5, said: "Kysyy lupaa työkalulle", fw: "turn", load: L(0), ask: "key" },
  { rid: "kuvat", id: "turn", title: "Lomakuvien lajittelu", ws: WS.arkisto, section: "yours", ago: 7, said: "Kysyy sinulta", fw: "turn", load: L(0), ask: "question" },
  { rid: "reitti", id: "read5", title: "Retken reittikartta", ws: WS.sivu, section: "yours", ago: 30, said: "Luettu · odottaa vastaustasi · 5 workeria", fw: "read", load: L(5) },
  { rid: "haku", id: "work3", title: "Sivuston haku", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee · 3 workeria", fw: "work", load: L(3) },
  { rid: "kaannos", id: "hold12", title: "Sivuston käännökset", ws: WS.sivu, section: "running", ago: 3, said: "Odottaa workereitaan · 12", fw: "hold", load: L(12) },
  { rid: "ohjeet", id: "hold3", title: "Käyttöohjeiden päivitys", ws: WS.sivu, section: "running", ago: 6, said: "Odottaa workereitaan · 2", fw: "hold", load: L(2) },
  { rid: "testit", id: "proc", title: "Testikattavuus", ws: WS.palvelin, section: "running", ago: 8, said: "Odottaa taustatyötä", fw: "hold", load: L(0), proc: true },
  { rid: "raportti", id: "wake", title: "Viikkoraportti", ws: WS.palvelin, section: "quiet", ago: 50, said: "Odottaa herätystä", fw: "hold", load: L(0), wake: true },
  { rid: "levy", id: "done", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 90, said: "Valmis", fw: "done", load: L(0) },
];

function model(r: Row, sel: string): AgentNavModel {
  const p = prodInput(r);
  return {
    agentId: r.rid,
    href: `/c/${r.rid}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: wsOf(r.ws),
    changedAt: REAL_NOW - r.ago * 60_000,
    wakeAt: r.wake ? REAL_NOW + 9 * 3600_000 : undefined,
    activity: p.activity,
    attentionLabel: p.attentionLabel ? r.said : undefined,
    question: p.question,
    turnMark: p.turnMark,
    spinoffWorking: p.spinoffWorking,
    spinoffIdle: p.spinoffIdle || (r.worker && r.load.idle > 0),
    // The round draws the workers itself; production's dots stay off.
    spinoffCounts: undefined,
    backgroundRunning: false,
    activityLabel: r.said,
    controlLabel: "",
    detail: [wsOf(r.ws), r.said].join(" · "),
    selected: sel === r.rid,
  } as AgentNavModel;
}

type Part = { cls: string; parent: string; node: ReactNode };
type DecorItem = { key: string; li: string; attrs: Record<string, string>; parts: Part[] };

/** Portals the round's layer and disc into production rows and sets their
 * data attributes. A row that changes section remounts, so the slots are
 * found again after every change under the root. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.li, i.attrs, i.parts.map((p) => [p.cls, p.parent])]));
  React.useEffect(() => {
    const wanted = JSON.parse(sig) as [string, string, Record<string, string>, [string, string][]][];
    const sync = () => {
      const next: Record<string, HTMLElement> = {};
      for (const el of root.current?.querySelectorAll<HTMLElement>("[data-fw-row]") ?? []) {
        for (const k of Object.keys(el.dataset)) if (k.startsWith("fw")) delete el.dataset[k];
      }
      for (const el of root.current?.querySelectorAll<HTMLElement>(".fw-slot") ?? []) {
        if (!wanted.some(([key, , , parts]) => parts.some(([cls]) => el.dataset.slot === `${key}:${cls}`))) el.remove();
      }
      for (const [key, li, attrs, parts] of wanted) {
        const host = root.current?.querySelector<HTMLElement>(li);
        if (!host) continue;
        host.dataset.fwRow = "";
        for (const [k, val] of Object.entries(attrs)) host.dataset[k] = val;
        for (const [cls, parent] of parts) {
          const p = parent ? host.querySelector<HTMLElement>(parent) : host;
          if (!p) continue;
          let el = p.querySelector<HTMLElement>(`:scope > .fw-slot[data-slot="${key}:${cls}"]`);
          if (!el) {
            el = document.createElement("span");
            el.className = `fw-slot ${cls}`;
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
    const attrs: Record<string, string> = { fw: r.fw };
    if (r.load.working + r.load.idle > 0) attrs.fwSubs = "";
    const parent = narrow ? "a.ah-now-dot" : ".ah-row-mark-hit";
    const parts: Part[] = [];
    if (r.load.working + r.load.idle > 0) parts.push({ cls: "fw-over", parent, node: <Layer load={r.load} narrow={narrow} /> });
    if (r.ask) parts.push({ cls: "fw-corner", parent, node: <Disc kind={r.ask} /> });
    return { key: r.rid, li: `li[data-testid="agent-item-${r.rid}"]`, attrs, parts };
  });
  return (
    <div
      ref={root}
      className={`ah-rail fw-rail fw-on${narrow ? " ah-rail-collapsed fw-narrow" : ""}${phone ? " fw-phone-rail" : ""}`}
      data-testid={testId}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        const href = a.getAttribute("href") ?? "";
        if (href.startsWith("/c/")) {
          const id = href.slice(3);
          setSel(id);
          const r = rows.find((x) => x.rid === id);
          if (r) toastSink(T.selected(`${r.title} · ${r.said}`));
        } else toastSink(T.notHere);
      }}
    >
      <div className="ah-rail-content fw-rail-scroll">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />} />
        {workspaces && !narrow ? (
          <section className="ah-rail-workspaces fw-wslist" aria-label={T.workspaces}>
            <h2 className="ah-rail-section-head">{T.workspaces}</h2>
            <ul>
              {ws.map((w) => {
                const yoursN = rows.filter((r) => r.ws === w && r.section === "yours").length;
                const runningN = rows.filter((r) => r.ws === w && r.fw === "work").length;
                return (
                  <WorkspaceNavRow
                    key={w}
                    name={wsOf(w)}
                    href={`/w/${w}`}
                    hint={yoursN ? { kind: "attention", count: yoursN, text: T.badgeSaid(yoursN) } : runningN ? { kind: "working", count: runningN, text: `${runningN} työskentelee` } : undefined}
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

function Phone({ v, rows, sel, setSel, dark = false }: { v: V; rows: Row[]; sel: string; setSel: (id: string) => void; dark?: boolean }) {
  const total = rows.filter((r) => r.section === "yours").length;
  return (
    <div className="fw-phone" data-testid={dark ? "phone-dark" : "phone"}>
      <div className="fw-toolbar">
        <ControlButton size="row" variant="quiet" className="ah-navigation-open" aria-label={T.badgeSaid(total)} data-testid={dark ? "phone-menu-dark" : "phone-menu"}>
          <Icon name="menu" />
          <span className="ah-navigation-badge" aria-hidden="true">
            {total}
          </span>
        </ControlButton>
        <span className="fw-toolbar-title">{T.phoneTitle}</span>
      </div>
      <Rail v={v} rows={rows} sel={sel} setSel={setSel} phone testId={dark ? "rail-phone-dark" : "rail-phone"} />
    </div>
  );
}

// ---------- The review page ----------

function Stage({ v }: { v: V }) {
  const [rows, setRows] = useState<Row[]>(BASE_ROWS);
  const [sel, setSel] = useState("");
  const [still, setStill] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [replay, setReplay] = useState(0);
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
  const patch = (rid: string, f: (r: Row) => Partial<Row>) => setRows((old) => old.map((r) => (r.rid === rid ? { ...r, ...f(r) } : r)));
  const events: [string, string, () => void][] = [
    ["ev-reply", T.ev.reply, () => patch("haku", () => ({ fw: "turn", section: "yours", said: "Uusi vastaus · 3 workeria", ago: 0 }))],
    ["ev-read", T.ev.read, () => patch("haku", (r) => (r.fw === "turn" ? { fw: "read", said: "Luettu · odottaa vastaustasi · 3 workeria" } : {}))],
    ["ev-worker", T.ev.worker, () => patch("ohjeet", () => ({ fw: "turn", section: "yours", load: L(1, 1), worker: true, said: "Worker odottaa sinua · 1 työskentelee", ago: 0 }))],
    ["ev-replay", T.ev.replay, () => setReplay((n) => n + 1)],
    ["ev-reset", T.ev.reset, () => { setRows(BASE_ROWS); setSel(""); }],
  ];
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div className={`fw-review${still ? " fw-still" : ""}`}>
          <header className="ra-bar">
            <strong className="ra-title">{T.title}</strong>
            <p className="ra-intro">{T.intro}</p>
            <ol className="ra-lines" data-testid="direction-lines">
              {T.lines.map((l, i) => (
                <li key={l} data-current={i + 1 === v || undefined}>
                  <strong>{T.names[i]}</strong> {l}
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
              <span className="ra-events" role="group" aria-label={T.motion}>
                <span>{T.motion}</span>
                <button type="button" className="ra-event" data-testid="mo-live" aria-pressed={!still} onClick={() => setStill(false)}>{T.motions.live}</button>
                <button type="button" className="ra-event" data-testid="mo-still" aria-pressed={still} onClick={() => setStill(true)}>{T.motions.still}</button>
              </span>
              <span className="ra-events" role="group" aria-label={T.events}>
                <span>{T.events}</span>
                {events.map(([id, label, run]) => (
                  <button key={id} type="button" className="ra-event" data-testid={id} onClick={run}>{label}</button>
                ))}
              </span>
            </div>
          </header>
          <section className="fw-block">
            <h2><strong>{T.tokHead}.</strong> {T.tokLine}</h2>
            <div className="fw-scroll"><Tokens /></div>
          </section>
          <section className="fw-block fw-cmp-block" data-testid="cmp-block">
            <h2><strong>{T.cmpHead}.</strong> {T.cmpLine}</h2>
            <Compare />
          </section>
          <p className="fw-current">
            {T.current} <strong>{T.names[v - 1]}</strong>
          </p>
          <section className="fw-block">
            <h2><strong>{T.ladderHead}.</strong> {T.ladderLine}</h2>
            {THEMES.map((t) => (
              <Pane key={`${t}-${replay}`} v={v} theme={t} className="fw-ladderpane">
                <h3 className="fw-themetitle">{T.themes[t]}</h3>
                <Ladder v={v} />
              </Pane>
            ))}
          </section>
          <div className="fw-cols fw-themecols">
            {THEMES.map((t, ti) => (
              <Pane key={t} v={v} theme={t} className="fw-themecol">
                <h3 className="fw-themetitle">{T.themes[t]}</h3>
                <div className="fw-cols">
                  <figure className="fw-fig fw-fig-wide">
                    <figcaption>{T.colWide}</figcaption>
                    <Rail v={v} rows={rows} sel={sel} setSel={setSel} workspaces testId={ti ? "rail-wide-dark" : "rail-wide"} />
                  </figure>
                  <figure className="fw-fig fw-fig-narrow">
                    <figcaption>{T.colNarrow}</figcaption>
                    <Rail v={v} rows={rows} sel={sel} setSel={setSel} narrow testId={ti ? "rail-narrow-dark" : "rail-narrow"} />
                  </figure>
                  <figure className="fw-fig fw-fig-phone">
                    <figcaption>{T.colPhone}</figcaption>
                    <Phone v={v} rows={rows} sel={sel} setSel={setSel} dark={!!ti} />
                  </figure>
                </div>
              </Pane>
            ))}
          </div>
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
  button.textContent = T.short[i];
  if (i === startAt) {
    button.setAttribute("data-active", "");
    button.setAttribute("aria-current", "true");
  }
  picker.append(button);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
