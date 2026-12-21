import "./clock";
import React, { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { AssistantMessage, UserMessage } from "../../../../web/src/components/Conversation";
import { HabitatMark, type MarkState } from "../../../../web/src/components/HabitatMark";
import { ConversationFrame } from "../../../../web/src/components/ConversationFrame";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, type AgentNavModel, NowSections } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { publishRowPeople } from "../../../../web/src/components/rowPeople";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { wakeFull, wakeShort } from "../../../../web/src/components/wakeTime";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { PHASES, type Row, rowsOf, SCENES, type SceneId, type Section, type Target, type TargetKind, WS } from "./data";
import "./round.css";

// proto-status-marks: how a conversation shows that its agent waits for
// something other than the person (round F's open questions 2 and 3).
// The same in every direction: the door turns only while the agent itself
// works, and every such wait is the decided still mark (accent, dim resident).
// The axis is where the row says what is waited for:
// 1 nowhere (the description only), 2 in the mark, 3 at the row's end.
//
// Production: NowSections, AgentNavItem, NowDot, QuietSection, HabitatMark,
// RowFaces, AgentHeader, UserMessage, AssistantMessage. Round-own: the glyphs
// (2) and the row-end target (3), portalled into the production rows.

export const title = "Tilamerkit · agentti odottaa muuta kuin sinua";
export const check = {
  ready: '[data-testid="rail-wide"]',
  clicks: [
    ["#s-vaiheet", "#next", "#next", "#next", "#s-monta", "#s-pitka", "#s-poikki", "#s-a", "#today", "#today", '[data-testid="rail-wide"] [data-testid="agent-item-vienti"] a'],
    ["#s-vaiheet", "#next", "#next", "#next", "#s-monta", "#s-pitka", "#s-poikki", "#s-a", "#today", "#today", '[data-testid="rail-wide"] [data-testid="agent-item-toimitus"] a'],
    ["#s-vaiheet", "#next", "#next", "#next", "#s-monta", "#s-pitka", "#s-poikki", "#s-a", "#today", "#today", '[data-testid="rail-wide"] [data-testid="agent-item-syksy"] a'],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
type V = 0 | 1 | 2;
const NAMES = ["1 Sama merkki", "2 Merkissä", "3 Rivillä"];
const LINES = [
  "Merkki on paikallaan ja sen piste himmeä, odottipa agentti mitä tahansa. Rivin nykyiset merkit kertovat lajin: kiertävät workerit, prosessin kehrä, kasvot tai kello.",
  "Merkin keskellä pisteen tilalla on se, mitä odotetaan: prosessi, ihminen tai kello. Workereita odottaessa keskusta on tyhjä ja workerit kiertävät sitä.",
  "Merkki on sama kuin suunnassa 1, ja rivin lopussa iän paikalla lukee, mitä odotetaan: 3 workeria, vienti, Eero tai 14.30.",
];

/* ---------- The glyphs of direction 2, in the mark's own coordinates ---------- */

const GLYPH: Record<TargetKind, ReactNode> = {
  // The workers already orbit: the middle is empty and they are what is left.
  workers: null,
  process: <path d="M-4.2 -3.2 -1 0 -4.2 3.2M.8 3.4H4.6" />,
  person: (
    <>
      <circle className="tm-fill" cy={-2.7} r={2.3} />
      <path className="tm-fill" d="M-4.4 4.9a4.4 4.1 0 0 1 8.8 0z" />
    </>
  ),
  // The ring is the clock's face.
  wake: <path d="M0 -4.8V0L3.6 2.2" />,
};

function Glyph({ kind, size, narrow = false }: { kind: TargetKind; size: number; narrow?: boolean }) {
  return (
    <svg className="tm-glyph" data-kind={kind} viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      {narrow && kind === "workers" ? null : narrow ? (
        <g transform="translate(7.8 7.8)">
          <circle className="tm-badge-rim" r={5.5} />
          <circle className="tm-badge" r={4.4} />
          <g transform="scale(.58)">{GLYPH[kind]}</g>
        </g>
      ) : (
        GLYPH[kind]
      )}
    </svg>
  );
}

const ICON: Record<TargetKind, IconName> = { workers: "bots", process: "terminal", person: "user", wake: "clock" };

function End({ waits, wake, face = false }: { waits: Target[]; wake?: string; face?: boolean }) {
  const [first, ...rest] = waits;
  return (
    <span className="ah-nav-time ah-nav-wake tm-end">
      {/* The row's own face already stands before the person's name. */}
      {face && first.kind === "person" ? null : <Icon name={ICON[first.kind]} className="ah-nav-wake-icon" aria-hidden="true" />}
      <span className="tm-end-text">{first.kind === "wake" ? wake : first.text}</span>
      {rest.length ? <span className="tm-more">+{rest.length}</span> : null}
    </span>
  );
}

/* ---------- Rows ---------- */

const NOW = Date.now();
const MIN = 60_000;
const wakeText = (r: Row) => (r.wakeAt === undefined ? undefined : wakeShort(r.wakeAt, NOW));
const saidOf = (r: Row) => (r.waits?.length === 1 && r.waits[0].kind === "wake" ? `Odottaa herätystä ${wakeFull(r.wakeAt!, NOW)}` : r.said);

/** The production row model. In a direction every wait is the held mark; with
 * `today` the row carries what production derives now. */
function model(r: Row, today: boolean, sel: string): AgentNavModel {
  const state: MarkState = today ? r.today : r.does === "holding" ? "background" : r.today;
  const ws = WS[r.ws];
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: ws.name,
    workspaceIcon: { name: ws.name, glyph: { letters: ws.letters, hue: ws.hue }, show: { kind: "glyph" }, source: "Kirjaintunnus" },
    activity: state === "working" ? "working" : state === "background" ? "waiting_background" : state === "unknown" ? "unknown" : "waiting",
    activityLabel: r.said,
    attentionLabel: r.does === "reply" ? "Uusi vastaus" : undefined,
    turnMark: r.does === "read" ? "read" : undefined,
    controlLabel: "",
    detail: `${ws.name} · ${saidOf(r)}`,
    changedAt: NOW - r.ago * MIN,
    waitSince: r.waits && r.wakeAt === undefined ? NOW - r.ago * MIN : undefined,
    wakeAt: r.wakeAt,
    spinoffCounts: r.workers,
    processCount: r.processes,
    askKind: r.ask,
    selected: r.id === sel,
  };
}

/** Portals a direction's own parts into the production rows. A row that
 * changes section remounts, so its slot is found again after each change. */
function Decor({ root, rows, v, narrow }: { root: React.RefObject<HTMLElement | null>; rows: Row[]; v: V; narrow: boolean }) {
  const wanted = useMemo(() => (v === 0 || (narrow && v === 2) ? [] : rows.filter((r) => r.does === "holding" && r.waits)), [rows, v, narrow]);
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const made = new Set<HTMLElement>();
    const sync = () => {
      const next: Record<string, HTMLElement> = {};
      for (const r of wanted) {
        const li = el.querySelector<HTMLElement>(`li[data-testid="agent-item-${r.id}"]`);
        const parent = li?.querySelector<HTMLElement>(v === 2 ? "a.ah-nav-link" : narrow ? "a.ah-now-dot" : ".ah-row-mark-hit");
        if (!li || !parent) continue;
        let slot = parent.querySelector<HTMLElement>(":scope > .tm-slot");
        if (!slot) {
          slot = document.createElement("span");
          slot.className = "tm-slot";
          slot.dataset.v = String(v + 1);
          parent.append(slot);
          made.add(slot);
        }
        next[r.id] = slot;
      }
      setSlots((old) => (Object.keys(old).length === Object.keys(next).length && Object.keys(next).every((k) => old[k] === next[k]) ? old : next));
    };
    sync();
    const o = new MutationObserver(sync);
    o.observe(el, { childList: true, subtree: true });
    return () => {
      o.disconnect();
      setSlots({});
      // React empties the portals first; the hosts go after it.
      setTimeout(() => { for (const s of made) s.remove(); });
    };
  }, [root, wanted, v, narrow]);
  return (
    <>
      {wanted.map((r) =>
        slots[r.id]
          ? createPortal(v === 2 ? <End waits={r.waits!} wake={wakeText(r)} face={!!r.people} /> : <Glyph kind={r.waits![0].kind} size={narrow ? 40 : 20} narrow={narrow} />, slots[r.id], r.id)
          : null,
      )}
    </>
  );
}

function Rail({ v, rows, today, sel, onSelect, narrow = false }: { v: V; rows: Row[]; today: boolean; sel: string; onSelect: (id: string) => void; narrow?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState(false);
  const by = (s: Section) => rows.filter((r) => r.section === s).map((r) => model(r, today, sel));
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: catches the production rows' own links.
    <div
      ref={root}
      className={`ah-rail tm-rail${narrow ? " ah-rail-collapsed tm-narrow" : ""}`}
      data-testid={narrow ? "rail-narrow" : "rail-wide"}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        onSelect((a.getAttribute("href") ?? "").slice(3));
      }}
    >
      <div className="ah-rail-content">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />
      </div>
      {today ? null : <Decor root={root} rows={rows} v={v} narrow={narrow} />}
    </div>
  );
}

/* ---------- Close up: today beside the direction ---------- */

type Sample = { id: string; words: string; now: MarkState; next: MarkState; target?: Target; workers?: number; processes?: number };
const SAMPLES: Sample[] = [
  { id: "own", words: "Työskentelee itse", now: "working", next: "working" },
  { id: "workers", words: "Odottaa workereita", now: "working", next: "background", target: { kind: "workers", text: "3 workeria" }, workers: 3 },
  { id: "process", words: "Odottaa prosessia", now: "background", next: "background", target: { kind: "process", text: "vienti" }, processes: 1 },
  { id: "person", words: "Odottaa toista ihmistä", now: "done", next: "background", target: { kind: "person", text: "Eero" } },
  { id: "wake", words: "Odottaa herätystä", now: "done", next: "background", target: { kind: "wake", text: "14.30" } },
  { id: "done", words: "Valmis", now: "done", next: "done" },
];

function Mark({ s, v, size, narrow = false }: { s: Sample; v?: V; size: number; narrow?: boolean }) {
  const glyph = v === 1 && s.target;
  return (
    <span className="tm-mark" data-glyph={!!glyph || undefined}>
      <HabitatMark state={v === undefined ? s.now : s.next} size={size} variant={narrow ? "ring" : "mark"} workers={s.workers ? { working: s.workers, idle: 0 } : undefined} processes={s.processes} />
      {narrow ? <span className="tm-letters">ES</span> : null}
      {glyph ? <Glyph kind={glyph.kind} size={size} narrow={narrow} /> : null}
    </span>
  );
}

function CloseUp({ v }: { v: V }) {
  return (
    <table className="tm-close" data-testid="close-up">
      <thead>
        <tr><th scope="col">Tila</th><th scope="col">Nyt</th><th scope="col">{NAMES[v].slice(2)}</th><th scope="col">Kapea</th></tr>
      </thead>
      <tbody>
        {SAMPLES.map((s) => (
          <tr key={s.id}>
            <th scope="row">{s.words}</th>
            <td><Mark s={s} size={48} /></td>
            <td>
              <span className="tm-pair">
                <Mark s={s} v={v} size={48} />
                <Mark s={s} v={v} size={20} />
                {v === 2 && s.target ? <End waits={[s.target]} wake={s.target.text} /> : null}
              </span>
            </td>
            <td><Mark s={s} v={v} size={40} narrow /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------- The open conversation ---------- */

function Conversation({ r, today }: { r: Row; today: boolean }) {
  const mark: MarkState = !today && r.does === "holding" ? "background" : r.today;
  return (
    <section className="tm-conversation" aria-label={r.title} data-testid="conversation">
      <ConversationFrame>
      <AgentHeader title={r.title} activityLabel={saidOf(r)} activityMark={mark} activityKind="neutral" controlLabel="" workspaceLabel={WS[r.ws].name} workspaceHref="/w" detailsExpanded={false} onToggleDetails={noop} />
      <div className="tm-messages">
        <UserMessage sourceText={r.you} time="10.02" onCopy={noop} />
        <AssistantMessage time="10.04" streamState="complete" onCopy={noop}><Markdown text={r.agent} /></AssistantMessage>
      </div>
      </ConversationFrame>
    </section>
  );
}

/* ---------- The page. What was picked survives a change of direction. ---------- */

let kept: { scene: SceneId; phase: number; today: boolean; sel: string } = { scene: "a", phase: 0, today: false, sel: "kevat" };

function Page({ v }: { v: V }) {
  const [s, setS] = useState(kept);
  kept = s;
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const rows = useMemo(() => rowsOf(s.scene, s.phase), [s.scene, s.phase]);
  // The faces are a production store of their own.
  useEffect(() => {
    for (const r of rows) publishRowPeople(r.id, r.people);
    return () => { for (const r of rows) publishRowPeople(r.id, undefined); };
  }, [rows]);
  const open = rows.find((r) => r.id === s.sel) ?? rows[0];
  const scene = SCENES.find((x) => x.id === s.scene)!;
  const select = (id: string) => setS((x) => ({ ...x, sel: id }));
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div className="tm-page" data-v={v + 1}>
          <header className="tm-lab">
            <ol className="tm-lines">
              {LINES.map((l, i) => (
                <li key={l} data-current={i === v || undefined}><b>{NAMES[i]}</b> {l}</li>
              ))}
            </ol>
            <div className="tm-controls" role="group" aria-label="Tilanne">
              {SCENES.map((x) => (
                <button key={x.id} id={`s-${x.id}`} type="button" aria-pressed={x.id === s.scene} onClick={() => setS((o) => ({ ...o, scene: x.id, phase: 0, sel: x.id === "vaiheet" ? "kevat" : o.sel }))}>{x.label}</button>
              ))}
              <span className="tm-sep" />
              <button id="today" type="button" aria-pressed={s.today} onClick={() => setS((o) => ({ ...o, today: !o.today }))}>Näytä palkit kuten nyt</button>
              <span className="tm-sep" />
              {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
                <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>
              ))}
            </div>
            <p className="tm-hint">
              {scene.hint}
              {s.scene === "vaiheet" ? (
                <>
                  {" "}<b>{s.phase + 1}/{PHASES.length} {PHASES[s.phase].label}.</b>{" "}
                  <button id="next" type="button" onClick={() => setS((o) => ({ ...o, phase: (o.phase + 1) % PHASES.length }))}>{s.phase + 1 < PHASES.length ? "Seuraava vaihe" : "Alusta"}</button>
                </>
              ) : null}
            </p>
          </header>
          <div className="tm-cols">
            <figure className="tm-fig tm-fig-wide">
              <figcaption>Palkki{s.today ? " (kuten nyt)" : ""}</figcaption>
              <Rail v={v} rows={rows} today={s.today} sel={open.id} onSelect={select} />
            </figure>
            <figure className="tm-fig tm-fig-narrow">
              <figcaption>Kapea</figcaption>
              <Rail v={v} rows={rows} today={s.today} sel={open.id} onSelect={select} narrow />
            </figure>
            <figure className="tm-fig tm-fig-close">
              <figcaption>Lähikuva</figcaption>
              <CloseUp v={v} />
            </figure>
            <figure className="tm-fig tm-fig-conv">
              <figcaption>Avoin keskustelu</figcaption>
              <Conversation r={open} today={s.today} />
            </figure>
          </div>
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// No host: the page makes no requests.
window.fetch = async () => new Response("", { status: 404 });

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = NAMES.map((_, i) => () => <Page key={++revision} v={i as V} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + NAMES.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try {
      history.replaceState(...args);
    } catch {
      /* Opaque preview frame. */
    }
  },
});
