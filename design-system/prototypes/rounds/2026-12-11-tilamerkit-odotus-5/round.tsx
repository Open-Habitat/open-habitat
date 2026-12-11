import React, { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit, kierros F5: Yön indigo ja vihreä";
export const check = {
  ready: '[data-testid="grid"]',
  clicks: [
    ['[data-testid="mo-live"]', '[data-testid="mo-still"]', '[data-testid="rail-wide"] li[data-testid="agent-item-pakkaus"] a'],
    ['[data-testid="mo-live"]', '[data-testid="rail-wide"] li[data-testid="agent-item-tarkistus"] a', '[data-testid="mo-still"]'],
    ['[data-testid="mo-still"]', '[data-testid="rail-wide"] li[data-testid="agent-item-haku"] a'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark, type MarkAsk, type MarkState, type MarkWorkers } from "../../../../web/src/components/HabitatMark";
import { type AgentNavModel, NowSections } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { dist, fit, fromLch, lch, ratio } from "./color";
import { T } from "./text";
import "./round.css";

// Status marks round F5 (proto-status-marks): Päivä is settled (Syvä taivas),
// Yö keeps indigo but brighter, and the night green (working mark and the
// accent) is toned down so the two sit together. The marks are production's
// HabitatMark; a pane only overrides the tokens the candidates change
// (--ah-turn* and the --ah-accent family). No iframes, no network, synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

const RAIL = "#0a0f0d";
const MINT = "#86dba6";
const GREEN0 = "#8fe36b";

type Indigo = { id: string; name: string; hex: string };
// Brighter steps at the current hue (288), as much chroma as sRGB holds.
const INDIGOS: Indigo[] = [
  { id: "I0", name: "nykyinen", hex: "#a99dff" },
  { id: "I1", name: "kirkkaampi", hex: fit(0.79, 288, 0.17) },
  { id: "I2", name: "kirkas", hex: fit(0.83, 288, 0.17) },
  { id: "I3", name: "kirkkain", hex: fit(0.87, 288, 0.17) },
];

type Green = { id: string; name: string; L: number; C: number; h: number; hex: string; set: Record<string, string> };
/** The accent family of a green, derived the way production's night values relate to #8fe36b. */
function greenSet(L: number, C: number, h: number): { hex: string; set: Record<string, string> } {
  const at = (l: number, c: number) => fit(l, h, c);
  const hex = at(L, C);
  return {
    hex,
    set: {
      "--ah-accent": hex,
      "--ah-accent-ink": at(L + 0.035, C),
      "--ah-accent-soft": at(0.27, 0.05),
      "--ah-accent-line": at(0.58, Math.min(C, 0.1)),
      "--ah-accent-hover": at(L + 0.03, C),
      "--ah-accent-press": at(L + 0.065, C),
      "--ah-focus": hex,
    },
  };
}
const g1 = greenSet(0.78, 0.13, 137);
const g2 = greenSet(0.7, 0.12, 138);
const GREENS: Green[] = [
  { id: "G0", name: "nykyinen", L: 0.836, C: 0.176, h: 137, hex: GREEN0, set: {} },
  { id: "G1", name: "rauhallisempi", L: 0.78, C: 0.13, h: 137, hex: g1.hex, set: g1.set },
  { id: "G2", name: "rauhallisin", L: 0.7, C: 0.12, h: 138, hex: g2.hex, set: g2.set },
];

/** Token overrides of one pane: the waiting-family hue and a green's accent family. */
function tones(turn: string, green?: Green): CSSProperties {
  return {
    "--ah-turn": turn,
    "--ah-turn-line": turn,
    "--ah-turn-soft": "color-mix(in srgb, " + turn + " 13%, var(--ah-surface))",
    ...(green?.set ?? {}),
  } as CSSProperties;
}
function Pane({ t, turn, green, className, children }: { t: "light" | "dark"; turn: string; green?: Green; className?: string; children: ReactNode }) {
  return (
    <div data-theme={t} className={`fw-pane ${className ?? ""}`} style={tones(turn, green)}>
      {children}
    </div>
  );
}

// ---------- The six states ----------

type St = { id: keyof typeof T.states; state: MarkState; workers?: MarkWorkers; ask?: MarkAsk };
const STATES: St[] = [
  { id: "work", state: "working" },
  { id: "turn", state: "waiting" },
  { id: "worker", state: "waiting", workers: { working: 2, idle: 1 } },
  { id: "key", state: "waiting", ask: "permission" },
  { id: "read", state: "read" },
  { id: "done", state: "done" },
];

function States() {
  return (
    <div className="fw-states">
      {STATES.map((s) => (
        <div key={s.id} className="fw-lab">{T.states[s.id]}</div>
      ))}
      {STATES.map((s) => (
        <div key={s.id} className="fw-m">
          <HabitatMark state={s.state} size={20} workers={s.workers} ask={s.ask} />
        </div>
      ))}
      {STATES.map((s) => (
        <div key={s.id} className="fw-m fw-zr">
          <span className="fw-z">
            <HabitatMark state={s.state} size={20} workers={s.workers} ask={s.ask} />
          </span>
        </div>
      ))}
    </div>
  );
}

const sw = (hex: string) => <i style={{ background: hex }} />;

function Reference() {
  return (
    <section className="fw-block fw-ref">
      <h2><strong>{T.refHead}.</strong> {T.refLine}</h2>
      <Pane t="light" turn="#2d5fe0" className="fw-refpane">
        <States />
      </Pane>
    </section>
  );
}

function Tokens() {
  return (
    <section className="fw-block" data-testid="tokens">
      <h2><strong>{T.tokHead}.</strong> {T.tokLine}</h2>
      <div className="fw-scroll">
        <table className="fw-tok">
          <thead>
            <tr>
              <th>{T.indigo}</th><th>Väri</th><th>L / C / h</th><th>Kontrasti</th><th>Etäisyys mintusta</th>
              {GREENS.map((g) => <th key={g.id}>Etäisyys {g.id}:stä</th>)}
            </tr>
          </thead>
          <tbody>
            {INDIGOS.map((i) => {
              const c = lch(i.hex);
              return (
                <tr key={i.id}>
                  <th scope="row">{i.id} {i.name}</th>
                  <td>{sw(i.hex)}{i.hex}</td>
                  <td>{c.L.toFixed(2)} / {c.C.toFixed(2)} / {Math.round(c.h)}</td>
                  <td>{ratio(i.hex, RAIL)} : 1</td>
                  <td>{dist(i.hex, MINT)}</td>
                  {GREENS.map((g) => <td key={g.id}>{dist(i.hex, g.hex)}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
        <table className="fw-tok">
          <thead>
            <tr>
              <th>{T.green}</th><th>Väri</th><th>L / C / h</th><th>Kontrasti</th><th>Etäisyys mintusta</th><th>Etäisyys G0:sta</th>
            </tr>
          </thead>
          <tbody>
            {GREENS.map((g) => {
              const c = lch(g.hex);
              return (
                <tr key={g.id}>
                  <th scope="row">{g.id} {g.name}</th>
                  <td>{sw(g.hex)}{g.hex}</td>
                  <td>{c.L.toFixed(2)} / {c.C.toFixed(2)} / {Math.round(c.h)}</td>
                  <td>{ratio(g.hex, RAIL)} : 1</td>
                  <td>{dist(g.hex, MINT)}</td>
                  <td>{dist(g.hex, GREEN0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Grid() {
  return (
    <section className="fw-block">
      <h2><strong>{T.gridHead}.</strong> {T.gridLine}</h2>
      <div className="fw-grid" data-testid="grid">
        {INDIGOS.flatMap((i) =>
          GREENS.map((g) => (
            <Pane key={`${i.id}${g.id}`} t="dark" turn={i.hex} green={g} className="fw-cell">
              <h3 className="fw-cellhead">
                {sw(i.hex)}{i.id} {sw(g.hex)}{g.id}
                <span>indigo ↔ vihreä {dist(i.hex, g.hex)}</span>
              </h3>
              <States />
            </Pane>
          )),
        )}
      </div>
    </section>
  );
}

function Strip() {
  return (
    <section className="fw-block">
      <h2><strong>{T.stripHead}.</strong> {T.stripLine}</h2>
      <div className="fw-strips" data-testid="strip">
        {GREENS.map((g) => (
          <Pane key={g.id} t="dark" turn={INDIGOS[2].hex} green={g}>
            <h3 className="fw-cellhead">{sw(g.hex)}{g.id} {g.name} <span>{g.hex}</span></h3>
            <div className="fw-strip">
              <div className="fw-line">
                <ControlButton size="row" variant="primary">Lähetä</ControlButton>
                <ControlButton size="row" variant="secondary">Peruuta</ControlButton>
                <ControlButton size="row" variant="quiet">Lisää</ControlButton>
              </div>
              <div className="fw-line">
                <span>Katso <a href="#strip" onClick={(e) => e.preventDefault()}>muutokset</a> ennen kuin jatkat.</span>
              </div>
              <div className="fw-line">
                <span className="fw-field">Kysy agentilta…</span>
                <span className="fw-chip">{T.strip.chip}</span>
              </div>
              <div className="fw-line">
                <span className="fw-prow">
                  <HabitatMark state="working" size={20} />
                  {T.strip.working}
                </span>
              </div>
              <small>{T.strip.primary} · {T.strip.link} · {T.strip.focus} · {T.strip.chip} · {T.strip.working}</small>
            </div>
          </Pane>
        ))}
      </div>
    </section>
  );
}

// ---------- A rail in Yö for the chosen pair ----------

type Section = "yours" | "running" | "quiet";
type Row = { rid: string; title: string; section: Section; ago: number; said: string; model: Partial<AgentNavModel> };
const ROWS: Row[] = [
  { rid: "tarkistus", title: "Käännösten tarkistus", section: "yours", ago: 2, said: "Worker odottaa sinua · 2 työskentelee", model: { spinoffIdle: true, spinoffWorking: true, spinoffCounts: { working: 2, idle: 1 } } },
  { rid: "pakkaus", title: "Kuvien pakkaus", section: "yours", ago: 4, said: "Uusi vastaus", model: { attentionLabel: "Uusi vastaus" } },
  { rid: "varmuus", title: "Varmuuskopioiden siivous", section: "yours", ago: 5, said: "Kysyy lupaa työkalulle", model: { attentionLabel: "Kysyy lupaa", question: true, askKind: "permission" } },
  { rid: "reitti", title: "Retken reittikartta", section: "yours", ago: 30, said: "Luettu · odottaa vastaustasi", model: { attentionLabel: "Luettu", turnMark: "read" } },
  { rid: "haku", title: "Sivuston haku", section: "running", ago: 1, said: "Työskentelee · 3 workeria", model: { activity: "working", spinoffWorking: true, spinoffCounts: { working: 3, idle: 0 } } },
  { rid: "testit", title: "Testikattavuus", section: "running", ago: 8, said: "Työskentelee", model: { activity: "working" } },
  { rid: "levy", title: "Levytilan seuranta", section: "quiet", ago: 90, said: "Valmis", model: { activity: "waiting" } },
];

function model(r: Row, sel: string): AgentNavModel {
  return {
    agentId: r.rid,
    href: `/c/${r.rid}`,
    title: r.title,
    workspaceId: "kotisivu",
    workspaceName: "Kotisivu",
    changedAt: REAL_NOW - r.ago * 60_000,
    activityLabel: r.said,
    controlLabel: "",
    detail: `Kotisivu · ${r.said}`,
    selected: sel === r.rid,
    ...r.model,
  } as AgentNavModel;
}

function Rail({ narrow = false, sel, setSel, testId }: { narrow?: boolean; sel: string; setSel: (id: string) => void; testId: string }) {
  const by = (sec: Section) => ROWS.filter((r) => r.section === sec).sort((a, b) => a.ago - b.ago).map((r) => model(r, sel));
  return (
    <div
      className={`ah-rail fw-rail${narrow ? " ah-rail-collapsed fw-narrow" : ""}`}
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
          const r = ROWS.find((x) => x.rid === id);
          if (r) toastSink(T.selected(`${r.title} · ${r.said}`));
        } else toastSink(T.notHere);
      }}
    >
      <div className="ah-rail-content">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />} />
      </div>
    </div>
  );
}

const PAIRS: [number, number][] = [[1, 1], [2, 1], [2, 2]];

function Stage({ v }: { v: number }) {
  const [sel, setSel] = useState("");
  const [still, setStill] = useState(true);
  const [message, setMessage] = useState("");
  const ref = useRef<HTMLDivElement>(null);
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
  const [ii, gi] = PAIRS[v - 1];
  const ind = INDIGOS[ii];
  const gre = GREENS[gi];
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div ref={ref} className={`fw-review${still ? " fw-still" : ""}`}>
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
            </div>
          </header>
          <Reference />
          <Tokens />
          <Grid />
          <Strip />
          <section className="fw-block">
            <h2><strong>{T.railHead}.</strong> {T.current} <strong>{ind.id} + {gre.id}</strong> ({ind.hex}, {gre.hex})</h2>
            <Pane t="dark" turn={ind.hex} green={gre}>
              <div className="fw-cols">
                <figure className="fw-fig fw-fig-wide">
                  <figcaption>{T.colWide}</figcaption>
                  <Rail sel={sel} setSel={setSel} testId="rail-wide" />
                </figure>
                <figure className="fw-fig fw-fig-narrow">
                  <figcaption>{T.colNarrow}</figcaption>
                  <Rail narrow sel={sel} setSel={setSel} testId="rail-narrow" />
                </figure>
              </div>
            </Pane>
          </section>
          {message ? <p className="ra-toast" role="status">{message}</p> : null}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

window.fetch = async () => new Response("", { status: 404 });

document.documentElement.dataset.theme = theme;
document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
const stageSink = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
const variants = T.names.map((_, i) => () => <Stage key={i} v={i + 1} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(T.names.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
T.names.forEach((_n, i) => {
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
void fromLch;
