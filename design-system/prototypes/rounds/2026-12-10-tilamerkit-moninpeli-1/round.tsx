import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit, kierros C: moninpeli samassa merkissä";
export const check = {
  ready: '[data-testid="rail-evening"]',
  clicks: [
    ['[data-testid="ev-write"]', '[data-testid="ev-ask"]', '[data-testid="rail-phone"] li[data-testid="agent-item-galleria"] a'],
    ['[data-testid="ev-msg"]', '[data-testid="ev-join"]', '[data-testid="ev-write"]', '[data-testid="rail-evening"] li[data-testid="agent-item-retki"] a'],
    ['[data-testid="ev-ask"]', '[data-testid="ev-join"]', '[data-testid="rq-reset"]', '[data-testid="rail-catalog"] li[data-testid="agent-item-c-lupa-paikalla"] a'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark, type MarkState } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { agentMark, subMarks } from "../../../../web/src/components/markState";
import { type AgentNavModel, NowSections, WorkspaceNavRow } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { T } from "./text";
import "./round.css";

// Status marks round C (proto-status-marks): multiplayer inside the row's
// own mark instead of a people glyph before the title. The base is the
// chosen Merkki (a turn-coloured disc on the mark's lower right corner: key
// = permission or a participant's request, question mark = an agent
// question; bold title = something unread for you) and the production mark
// with its sub-agent dots. Three ways to draw the people into the mark:
// 1 Toinen kiekko: a people disc on the opposite (upper left) corner.
// 2 Toinen ovi: a second door in the ring's lower left corner, and the
//   people at it, in the mark's own language of door and resident.
// 3 Kehä: a halo outside the ring, one arc per person present.
// The marks are portalled into production rows (Decor), so the rows and the
// mark stay production components. No iframes, no network. All synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3;
type Kind = "approval" | "request" | "question";
type Section = "yours" | "running" | "quiet";
/** A shared conversation's people as the row would know them. `invited` is
 * the owner's view: invitations sent and not yet taken up. */
type Mp = { present?: string[]; writing?: string; unread?: number; invited?: number };
type Row = {
  id: string;
  title: string;
  ws: string;
  section: Section;
  ago: number;
  /** The words the row says about its state (production: activityLabel). */
  said: string;
  act?: "working" | "waiting" | "waiting_background" | "closed";
  reply?: "new" | "read";
  ask?: Kind;
  failed?: boolean;
  workers?: { working: number; idle: number };
  bg?: boolean;
  wakeIn?: number;
  unseen?: boolean;
  mp?: Mp;
};
type Story = { writing: boolean; asked: boolean; msg: boolean; joined: boolean; sel: string };
const initialStory = (): Story => ({ writing: false, asked: false, msg: false, joined: false, sel: "" });

const WS = { palvelin: "kotipalvelin", kuvat: "lomakuvat", sivu: "kotisivu", kerho: "pyorakerho", kuoro: "kuoro" };
const wsOf = (id: string) =>
  ({ [WS.palvelin]: "Kotipalvelin", [WS.kuvat]: "Lomakuvat", [WS.sivu]: "Kotisivu", [WS.kerho]: "Pyöräkerho", [WS.kuoro]: "Kuoro" })[id] ?? id;

// ---------- Every multiplayer state and its combinations, one row each ----------

const C = (r: Omit<Row, "ws" | "ago"> & { ws?: string; ago?: number }): Row => ({ ws: WS.kerho, ago: 5, ...r, id: `c-${r.id}` });
const CATALOG: Row[] = [
  // Sinun vuorosi
  C({ id: "lupa-paikalla", title: "Lupa, Ville paikalla", section: "yours", said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true, mp: { present: ["Ville"] }, ago: 1 }),
  C({ id: "pyynto-kirjoittaa", title: "Villen pyyntö, Ville kirjoittaa", section: "yours", said: "Villen pyyntö odottaa päätöstäsi", ask: "request", unseen: true, mp: { present: ["Ville"], writing: "Ville" }, ago: 2 }),
  C({ id: "kysyy-jaettu", title: "Kysyy, jaettu, ei ketään", section: "yours", said: "Kysyy sinulta", ask: "question", unseen: true, mp: {}, ago: 3 }),
  C({ id: "lupa-workerit", title: "Lupa, 2 workeria, kaksi paikalla", section: "yours", said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true, workers: { working: 2, idle: 0 }, mp: { present: ["Ville", "Eero"] }, ago: 3 }),
  C({ id: "vastaus-viestit", title: "Uusi vastaus, 2 viestiä ihmisiltä", section: "yours", said: "Uusi vastaus", reply: "new", unseen: true, mp: { unread: 2 }, ago: 4 }),
  C({ id: "luettu-paikalla", title: "Luettu, Eero paikalla", section: "yours", said: "Luettu · odottaa vastaustasi", reply: "read", mp: { present: ["Eero"] }, ago: 20 }),
  C({ id: "worker-odottaa", title: "Worker odottaa, jaettu", section: "yours", said: "Worker pysähtyi · odottaa agenttia", act: "waiting", workers: { working: 0, idle: 1 }, mp: {}, ago: 12 }),
  C({ id: "kutsuttiin", title: "Sinut kutsuttiin, avaamatta", section: "yours", said: "Aino kutsui sinut", reply: "new", unseen: true, ws: WS.kuoro, mp: { present: ["Aino"] }, ago: 6 }),
  // Käynnissä
  C({ id: "tyo-jaettu", title: "Työskentelee, jaettu", section: "running", said: "Työskentelee", act: "working", mp: {}, ago: 1 }),
  C({ id: "tyo-paikalla", title: "Työskentelee, Eero paikalla", section: "running", said: "Työskentelee", act: "working", mp: { present: ["Eero"] }, ago: 1 }),
  C({ id: "tyo-kirjoittaa", title: "Työskentelee, Eero kirjoittaa", section: "running", said: "Työskentelee", act: "working", mp: { present: ["Eero"], writing: "Eero" }, ago: 1 }),
  C({ id: "tyo-kolme", title: "Työskentelee, kolme paikalla", section: "running", said: "Työskentelee", act: "working", mp: { present: ["Eero", "Ville", "Kaisa"] }, ago: 2 }),
  C({ id: "workerit-paikalla", title: "2 workeria, Eero paikalla", section: "running", said: "Worker työskentelee", act: "waiting", workers: { working: 2, idle: 0 }, mp: { present: ["Eero"] }, ago: 3 }),
  C({ id: "workerit-viisi", title: "5 workeria, Eero kirjoittaa", section: "running", said: "Workerit työskentelevät", act: "waiting", workers: { working: 5, idle: 0 }, mp: { present: ["Eero"], writing: "Eero" }, ago: 3 }),
  C({ id: "tausta-kutsu", title: "Taustatyö, kutsu odottaa", section: "running", said: "Odottaa taustatyötä · npm test", act: "waiting_background", bg: true, mp: { invited: 1 }, ws: WS.sivu, ago: 4 }),
  C({ id: "kaatui-viesti", title: "Pi kaatui, 1 viesti ihmiseltä", section: "running", said: "Pi kaatui", failed: true, act: "closed", unseen: true, mp: { unread: 1 }, ago: 15 }),
  // Hiljaiset
  C({ id: "valmis-jaettu", title: "Valmis, jaettu, ei ketään", section: "quiet", said: "Odottaa", act: "waiting", mp: {}, ago: 50 }),
  C({ id: "valmis-kutsu", title: "Valmis, kutsuit Kaisan, ei liittynyt", section: "quiet", said: "Odottaa", act: "waiting", mp: { invited: 1 }, ws: WS.kuoro, ago: 60 }),
  C({ id: "valmis-viesti", title: "Valmis, 3 viestiä ihmisiltä", section: "quiet", said: "Odottaa", act: "waiting", unseen: true, mp: { unread: 3 }, ago: 9 }),
  C({ id: "palvelu-paikalla", title: "Palvelu käynnissä, Ville paikalla", section: "quiet", said: "Odottaa · taustalla: http-palvelin", act: "waiting", bg: true, mp: { present: ["Ville"] }, ws: WS.sivu, ago: 90 }),
  C({ id: "viesti-paikalla", title: "Ville paikalla ja 1 viesti", section: "quiet", said: "Odottaa", act: "waiting", unseen: true, mp: { present: ["Ville"], unread: 1 }, ago: 7 }),
  C({ id: "yksin", title: "Ei jaettu (vertailuksi)", section: "quiet", said: "Odottaa", act: "waiting", ws: WS.palvelin, ago: 400 }),
];

// ---------- Aino's evening: the states as they combine ----------

const EVENING: Row[] = [
  { id: "varmuus", title: "Varmuuskopioiden siivous", ws: WS.palvelin, section: "yours", ago: 2, said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true },
  { id: "retki", title: "Kerhon kevätretki", ws: WS.kerho, section: "yours", ago: 6, said: "Villen pyyntö odottaa päätöstäsi", ask: "request", unseen: true, mp: { present: ["Ville"] } },
  { id: "lomakuvat", title: "Lomakuvien lajittelu", ws: WS.kuvat, section: "yours", ago: 15, said: "Kysyy sinulta", ask: "question", unseen: true },
  { id: "kirje", title: "Jäsenkirje joulukuulle", ws: WS.kerho, section: "yours", ago: 31, said: "Luettu · odottaa vastaustasi", reply: "read", mp: { unread: 1 } },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee", act: "working", mp: { present: ["Eero"] } },
  { id: "kaannos", title: "Sivuston käännökset", ws: WS.sivu, section: "running", ago: 3, said: "Työskentelee", act: "working", workers: { working: 2, idle: 0 }, mp: {} },
  { id: "ajurit", title: "Tulostimen ajurit", ws: WS.palvelin, section: "running", ago: 5, said: "Odottaa taustatyötä · asennus", act: "waiting_background", bg: true },
  { id: "levy", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 40, said: "Odottaa herätystä", act: "waiting", wakeIn: 140 },
  { id: "nuotit", title: "Joulukonsertin nuotit", ws: WS.kuoro, section: "quiet", ago: 12, said: "Odottaa", act: "waiting", unseen: true, mp: { unread: 3, invited: 1 } },
  { id: "favicon", title: "Favicon ja otsikot", ws: WS.sivu, section: "quiet", ago: 2900, said: "Odottaa", act: "waiting" },
];

/** The evening after the reviewer's events. */
function eveningOf(s: Story): Row[] {
  return EVENING.map((r) => {
    if (r.id === "galleria") {
      const mp = { ...r.mp, writing: s.writing ? "Eero" : undefined };
      return s.asked
        ? { ...r, mp, section: "yours" as const, ask: "approval" as const, unseen: true, said: "Agentti kysyy lupaa työkalulle", ago: 0 }
        : { ...r, mp };
    }
    if (r.id === "retki" && s.msg) return { ...r, mp: { ...r.mp, unread: 2 }, ago: 0 };
    if (r.id === "nuotit" && s.joined) return { ...r, mp: { unread: 3, present: ["Kaisa"] }, ago: 0 };
    return r;
  });
}

function peopleSaid(mp?: Mp) {
  if (!mp) return [];
  return [
    T.shared,
    mp.writing ? T.writing(mp.writing) : mp.present?.length ? T.present(mp.present) : null,
    mp.unread ? T.unread(mp.unread) : null,
    mp.invited ? T.invited(mp.invited) : null,
  ].filter(Boolean) as string[];
}

function navAgent(r: Row) {
  return {
    activity: (r.ask ? "working" : (r.act ?? "waiting")) as AgentNavModel["activity"],
    attentionLabel: r.reply === "new" && !r.ask ? r.said : undefined,
    question: !!r.ask,
    turnMark: r.reply === "read" ? ("read" as const) : undefined,
    failed: r.failed,
    spinoffWorking: (r.workers?.working ?? 0) > 0,
    spinoffIdle: !r.workers?.working && (r.workers?.idle ?? 0) > 0,
  };
}

function model(r: Row, s: Story): AgentNavModel {
  return {
    ...navAgent(r),
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: wsOf(r.ws),
    changedAt: REAL_NOW - r.ago * 60_000,
    wakeAt: r.wakeIn ? REAL_NOW + r.wakeIn * 60_000 : undefined,
    spinoffCounts: r.workers,
    backgroundRunning: r.bg,
    activityLabel: r.said,
    controlLabel: "",
    detail: [wsOf(r.ws), r.said, ...peopleSaid(r.mp)].join(" · "),
    selected: s.sel === r.id,
  };
}

// ---------- Marks placed inside production rows ----------

type Part = { cls: string; parent: string; node: ReactNode };
type DecorItem = { key: string; li: string; attrs?: Record<string, string>; parts: Part[] };

/** Portals the round's marks into production rows and sets their data
 * attributes. A row that changes section remounts, so the slots are found
 * again after every change under the root. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.li, i.attrs ?? {}, i.parts.map((p) => [p.cls, p.parent])]));
  React.useEffect(() => {
    const wanted = JSON.parse(sig) as [string, string, Record<string, string>, [string, string][]][];
    const sync = () => {
      const next: Record<string, HTMLElement> = {};
      for (const el of root.current?.querySelectorAll<HTMLElement>("[data-rcm]") ?? []) {
        for (const k of Object.keys(el.dataset)) if (k.startsWith("rcm")) delete el.dataset[k];
      }
      for (const el of root.current?.querySelectorAll<HTMLElement>(".rcm-slot") ?? []) {
        if (!wanted.some(([key, , , parts]) => parts.some(([cls]) => el.dataset.slot === `${key}:${cls}`))) el.remove();
      }
      for (const [key, li, attrs, parts] of wanted) {
        const host = root.current?.querySelector<HTMLElement>(li);
        if (!host) continue;
        host.dataset.rcm = "";
        for (const [k, v] of Object.entries(attrs)) host.dataset[k] = v;
        for (const [cls, parent] of parts) {
          const p = parent ? host.querySelector<HTMLElement>(parent) : host;
          if (!p) continue;
          let el = p.querySelector<HTMLElement>(`:scope > .rcm-slot[data-slot="${key}:${cls}"]`);
          if (!el) {
            el = document.createElement("span");
            el.className = `rcm-slot ${cls}`;
            el.dataset.slot = `${key}:${cls}`;
            p.append(el);
          }
          next[`${key}:${cls}`] = el;
        }
      }
      setSlots((old) => (Object.keys(old).length === Object.keys(next).length && Object.entries(next).every(([k, v]) => old[k] === v) ? old : next));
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

// ---------- The chosen Merkki disc: your move, lower right ----------

const KIND_ICON: Record<Kind, "key" | "question"> = { approval: "key", request: "key", question: "question" };
function AskDisc({ kind }: { kind: Kind }) {
  return (
    <span className="rcm-disc" data-fam="turn" aria-hidden="true">
      <Icon name={KIND_ICON[kind]} />
    </span>
  );
}
const Dots = () => (
  <span className="rcm-dots">
    <i />
    <i />
    <i />
  </span>
);

// ---------- The people, three ways ----------

/** Which one state the people's single sign shows in 1: the most immediate. */
function peopleState(mp: Mp): "writing" | "unread" | "present" | "invited" | "shared" {
  if (mp.writing) return "writing";
  if (mp.unread) return "unread";
  if (mp.present?.length) return "present";
  if (mp.invited) return "invited";
  return "shared";
}

/** 1 Toinen kiekko: the people's own disc on the upper left corner. */
function PeopleDisc({ mp }: { mp: Mp }) {
  const st = peopleState(mp);
  const n = mp.present?.length ?? 0;
  return (
    <span className="rcm-disc rcm-pdisc" data-fam="people" data-k={st} data-with-present={(st === "unread" && n > 0) || undefined} aria-hidden="true">
      {st === "writing" ? <Dots /> : st === "unread" ? <b>{mp.unread}</b> : st === "present" && n > 1 ? <b>{n}</b> : null}
    </span>
  );
}

// The ring's lower left corner in the mark's own coordinates (viewBox -12…12):
// the arc's midpoint, where the second door is cut.
const DOOR = -7.54;

/** 2 Toinen ovi: the people at the second door. Drawn over the production
 * mark, whose ring the round's CSS opens at the same corner. */
function PeopleDoor({ mp }: { mp: Mp }) {
  const present = mp.present ?? [];
  const writing = !!mp.writing;
  return (
    <svg className="rcm-door" viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      {/* Unread messages: a letter on the doormat, just outside the door. */}
      {mp.unread ? <circle className="rcm-letter" r={2.3} cx={DOOR - 2.7} cy={-DOOR + 2.7} /> : null}
      {/* Invited, not joined: an empty outline waiting outside. */}
      {!present.length && !mp.unread && mp.invited ? <circle className="rcm-invited" r={2} cx={DOOR - 2.7} cy={-DOOR + 2.7} /> : null}
      {/* More than one present: the next waits along the outer wall. */}
      {present.length > 1 ? <circle className="rcm-guest rcm-guest-2" r={1.9} cx={-12.2} cy={2.2} /> : null}
      {present.length ? <circle className="rcm-guest" data-writing={writing || undefined} r={2.9} cx={DOOR} cy={-DOOR} /> : null}
    </svg>
  );
}

/** 3 Kehä: a halo outside the ring, one arc per person present. */
function PeopleHalo({ mp }: { mp: Mp }) {
  const n = Math.min(4, mp.present?.length ?? 0);
  const gap = 12;
  const dash = n ? `${(100 - gap * n) / n} ${gap}` : undefined;
  const st = n ? "present" : mp.invited ? "invited" : "shared";
  return (
    <>
      <svg className="rcm-halo" viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
        <rect
          className="rcm-halo-line"
          data-k={st}
          data-writing={(n > 0 && !!mp.writing) || undefined}
          x={-12}
          y={-12}
          width={24}
          height={24}
          rx={7.2}
          pathLength={100}
          style={dash ? { strokeDasharray: dash, strokeDashoffset: -gap / 2 } : undefined}
        />
      </svg>
      {mp.unread ? (
        <span className="rcm-disc rcm-hcount" data-fam="news" aria-hidden="true">
          <b>{mp.unread}</b>
        </span>
      ) : null}
    </>
  );
}

function People({ mp, v }: { mp: Mp; v: V }) {
  return v === 1 ? <PeopleDisc mp={mp} /> : v === 2 ? <PeopleDoor mp={mp} /> : <PeopleHalo mp={mp} />;
}

/** The variant's marks on one rail: wide rows or narrow dots. */
function decorFor(rows: Row[], v: V, narrow: boolean): DecorItem[] {
  return rows.map((r) => {
    const parts: Part[] = [];
    const attrs: Record<string, string> = { rcmV: String(v) };
    if (r.unseen) attrs.rcmUnseen = "";
    if (r.mp) attrs.rcmShared = "";
    const parent = narrow ? "a.ah-now-dot" : ".ah-row-mark-hit";
    if (r.mp) parts.push({ cls: "rcm-over", parent, node: <People mp={r.mp} v={v} /> });
    if (r.ask) parts.push({ cls: "rcm-corner", parent, node: <AskDisc kind={r.ask} /> });
    return { key: r.id, li: `li[data-testid="agent-item-${r.id}"]`, attrs, parts };
  });
}

/** A workspace row's people: someone present in one of its active
 * conversations, drawn in the direction's own language. */
function WsPeople({ v }: { v: V }) {
  if (v === 1) return <span className="rcm-disc rcm-ws-disc" data-fam="people" data-k="present" aria-hidden="true" />;
  // The guest who stands at the door, without the door: a workspace row
  // has no ring to open.
  if (v === 2)
    return (
      <svg className="rcm-ws-door" viewBox="-6 -6 12 12" aria-hidden="true" focusable="false">
        <circle r={3.4} />
      </svg>
    );
  return (
    <svg className="rcm-ws-halo" viewBox="-6 -6 12 12" aria-hidden="true" focusable="false">
      <rect x={-5} y={-5} width={10} height={10} rx={3.6} />
    </svg>
  );
}

// ---------- One rail ----------

type Set = (f: (s: Story) => Story) => void;

function Rail({ v, s, set, rows, narrow = false, phone = false, workspaces = false, testId }: { v: V; s: Story; set: Set; rows: Row[]; narrow?: boolean; phone?: boolean; workspaces?: boolean; testId: string }) {
  const root = useRef<HTMLDivElement>(null);
  const by = (sec: Section) =>
    rows
      .filter((r) => r.section === sec)
      .sort((a, b) => a.ago - b.ago)
      .map((r) => model(r, s));
  const ws = [...new Set(rows.map((r) => r.ws))].sort();
  const wsDecor: DecorItem[] =
    workspaces && !narrow
      ? ws.flatMap((w) => {
          const mine = rows.filter((r) => r.ws === w);
          const ask = mine.find((r) => r.ask)?.ask;
          const present = mine.some((r) => r.mp?.present?.length && r.section !== "quiet");
          const parts: Part[] = [];
          if (ask) parts.push({ cls: "rcm-ws-ask", parent: "a", node: <AskDisc kind={ask} /> });
          if (present) parts.push({ cls: "rcm-ws-people", parent: "a", node: <WsPeople v={v} /> });
          return parts.length ? [{ key: `ws-${w}`, li: `li:has(> a[data-workspace-name="${wsOf(w)}"])`, attrs: { rcmWs: String(v) }, parts }] : [];
        })
      : [];
  const decor = [...decorFor(rows, v, narrow), ...wsDecor];
  return (
    <div
      ref={root}
      className={`ah-rail rcm-rail${narrow ? " ah-rail-collapsed rcm-narrow" : ""}${phone ? " rcm-phone-rail" : ""}`}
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
          set((x) => ({ ...x, sel: id }));
          const r = rows.find((x) => x.id === id);
          if (r) toastSink(T.selected([r.title, r.said, ...peopleSaid(r.mp)].join(" · ")));
        } else toastSink(T.notHere);
      }}
    >
      <div className="ah-rail-content">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />} />
        {workspaces && !narrow ? (
          <section className="ah-rail-workspaces rcm-wslist" aria-label={T.workspaces}>
            <h2 className="ah-rail-section-head">{T.workspaces}</h2>
            <ul>
              {ws.map((w) => {
                const yoursN = rows.filter((r) => r.ws === w && r.section === "yours").length;
                const asks = rows.filter((r) => r.ws === w && r.ask).length;
                const runningN = rows.filter((r) => r.ws === w && r.section === "running" && !r.failed).length;
                return (
                  <WorkspaceNavRow
                    key={w}
                    name={wsOf(w)}
                    href={`/w/${w}`}
                    hint={yoursN ? { kind: "attention", count: yoursN, text: asks ? `${yoursN} odottaa sinua · ${T.wsAsks(asks)}` : `${yoursN} odottaa sinua` } : runningN ? { kind: "working", count: runningN, text: `${runningN} työskentelee` } : undefined}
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

// ---------- The phone: toolbar with the menu badge and the drawer ----------

function Phone({ v, s, set }: { v: V; s: Story; set: Set }) {
  const rows = eveningOf(s);
  const total = rows.filter((r) => r.section === "yours").length;
  const asks = rows.filter((r) => r.ask).length;
  return (
    <div className="rcm-phone" data-testid="phone">
      <div className="rcm-toolbar">
        <ControlButton size="row" variant="quiet" className="ah-navigation-open" aria-label={T.badgeSaid(asks, total)} data-testid="phone-menu">
          <Icon name="menu" />
          {total ? (
            <span className="ah-navigation-badge rcm-badge" aria-hidden="true">
              {total}
              {asks ? <Icon name="key" /> : null}
            </span>
          ) : null}
        </ControlButton>
        <span className="rcm-toolbar-title">{T.phoneTitle}</span>
      </div>
      <Rail v={v} s={s} set={set} rows={rows} phone testId="rail-phone" />
    </div>
  );
}

// ---------- The direction's legend: the real mark with the people on it ----------

function Sample({ v, mp, state = "done", ask, subs }: { v: V; mp?: Mp; state?: MarkState; ask?: Kind; subs?: { working: number; idle: number } }) {
  return (
    <span className="rcm-sample" data-rcm-v={v} data-rcm-shared={mp ? "" : undefined}>
      <HabitatMark className="ah-row-mark" state={state} size={20} subs={subMarks(subs)} />
      {mp ? (
        <span className="rcm-slot rcm-over">
          <People mp={mp} v={v} />
        </span>
      ) : null}
      {ask ? (
        <span className="rcm-slot rcm-corner">
          <AskDisc kind={ask} />
        </span>
      ) : null}
    </span>
  );
}

const LEGEND: { mp: Mp; text: string }[] = [
  { mp: {}, text: "jaettu, ei ketään" },
  { mp: { invited: 1 }, text: "kutsu odottaa, ei liittynyt" },
  { mp: { present: ["x"] }, text: "joku paikalla" },
  { mp: { present: ["x", "y"] }, text: "kaksi paikalla" },
  { mp: { present: ["x"], writing: "x" }, text: "joku kirjoittaa" },
  { mp: { unread: 2 }, text: "uusia viestejä ihmisiltä" },
];

function Legend({ v }: { v: V }) {
  const working = agentMark({ activity: "working" });
  return (
    <ul className="rcm-legend" data-testid="legend">
      <li className="rcm-legend-head">{T.legendHead}</li>
      {LEGEND.map((l) => (
        <li key={l.text}>
          <Sample v={v} mp={l.mp} />
          <span>{l.text}</span>
        </li>
      ))}
      <li>
        <Sample v={v} mp={{ present: ["x"] }} state="waiting" ask="approval" />
        <span>lupa ja joku paikalla</span>
      </li>
      <li>
        <Sample v={v} mp={{ present: ["x"], writing: "x" }} state={working} subs={{ working: 2, idle: 0 }} />
        <span>2 workeria ja joku kirjoittaa</span>
      </li>
      <li>
        <strong>{T.legendBold}</strong>
        <span>{T.legendBoldSaid}</span>
      </li>
    </ul>
  );
}

// ---------- The review page ----------

function Stage({ v }: { v: V }) {
  const [s, setS] = useState<Story>(initialStory);
  const [message, setMessage] = useState("");
  toastSink = setMessage;
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(t);
  }, [message]);
  const set: Set = (f) => setS(f);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(v));
    location.search = p.toString();
  };
  const evening = eveningOf(s);
  const ev = (id: string, label: string, on: boolean, f: (x: Story) => Story) => (
    <button type="button" className="ra-event" data-testid={id} disabled={on} onClick={() => setS(f)}>
      {label}
    </button>
  );
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div className="ra-review" data-v={v}>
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
              <span className="ra-events">
                <span>{T.events}</span>
                {ev("ev-write", T.evWrite, s.writing, (x) => ({ ...x, writing: true }))}
                {ev("ev-ask", T.evAsk, s.asked, (x) => ({ ...x, asked: true }))}
                {ev("ev-msg", T.evMsg, s.msg, (x) => ({ ...x, msg: true }))}
                {ev("ev-join", T.evJoin, s.joined, (x) => ({ ...x, joined: true }))}
                <button type="button" className="ra-event" data-testid="rq-reset" onClick={() => setS(initialStory())}>
                  {T.reset}
                </button>
              </span>
            </div>
          </header>
          <div className="rcm-cols">
            <figure className="rcm-fig rcm-fig-wide">
              <figcaption>{T.colCatalog}</figcaption>
              <Rail v={v} s={s} set={set} rows={CATALOG} testId="rail-catalog" />
            </figure>
            <figure className="rcm-fig rcm-fig-narrow">
              <figcaption>{T.colCatalogNarrow}</figcaption>
              <Rail v={v} s={s} set={set} rows={CATALOG} narrow testId="rail-catalog-narrow" />
            </figure>
            <figure className="rcm-fig rcm-fig-wide">
              <figcaption>{T.colEvening}</figcaption>
              <Rail v={v} s={s} set={set} rows={evening} workspaces testId="rail-evening" />
              <Legend v={v} />
            </figure>
            <figure className="rcm-fig rcm-fig-narrow">
              <figcaption>{T.colEveningNarrow}</figcaption>
              <Rail v={v} s={s} set={set} rows={evening} narrow testId="rail-evening-narrow" />
            </figure>
            <figure className="rcm-fig rcm-fig-phone">
              <figcaption>{T.colPhone}</figcaption>
              <Phone v={v} s={s} set={set} />
            </figure>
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
  button.textContent = n;
  if (i === startAt) {
    button.setAttribute("data-active", "");
    button.setAttribute("aria-current", "true");
  }
  picker.append(button);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
