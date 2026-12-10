import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit, kierros C2: moninpeli rivissä, uudet keinot";
export const check = {
  ready: '[data-testid="rail-evening"]',
  clicks: [
    ['[data-testid="ev-write"]', '[data-testid="ev-msg"]', '[data-testid="ev-join"]', '[data-testid="rail-phone"] li[data-testid="agent-item-retki"] a'],
    ['[data-testid="ev-msg"]', '[data-testid="ev-join"]', '[data-testid="ev-write"]', '[data-testid="rail-evening"] li[data-testid="agent-item-retki"] a'],
    ['[data-testid="ev-ask"]', '[data-testid="ev-write"]', '[data-testid="ev-join"]', '[data-testid="rq-reset"]', '[data-testid="rail-catalog"] li[data-testid="agent-item-c-lupa-paikalla"] a'],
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
import { listOf, T } from "./text";
import "./round.css";

// Status marks round C2 (proto-status-marks): multiplayer in the row, new
// ideas after round C's three marks (a second disc, a second door, a halo)
// were all rejected. None of these adds a dot or a ring to the mark:
// 1 Kasvot: the people as initials at the row's end, before the age; the
//   mark stays the agent's and its sub-agents'.
// 2 Toinen rivi: a shared row has a second line that says the people's
//   state in words; the mark stays the agent's.
// 3 Puhekupla: a shared conversation's mark changes form into a speech
//   bubble, a tail on the ring's lower left, and the tail carries the state.
// Present is the people chip's green dot (multiplayer step "Merkki") in all
// three. The base is the chosen Merkki (yellow corner disc: key = permission
// or a participant's request, question mark = an agent question; bold title
// = something unread for you) and the production mark with its sub-agent
// dots. Everything is portalled into production rows (Decor), so the rows and
// the mark stay production components. No iframes, no network. All synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3;
type Kind = "approval" | "request" | "question";
type Section = "yours" | "running" | "quiet";
/** A shared conversation's people as the row would know them. `people` are
 * the participants besides you; `invited` is the owner's view: invitations
 * sent and not yet taken up; `last` is the newest unread human message. */
type Mp = {
  people: string[];
  present?: string[];
  writing?: string;
  unread?: number;
  last?: { who: string; text: string };
  invited?: string[];
};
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
const VE = ["Ville", "Eero"];
const CATALOG: Row[] = [
  // Sinun vuorosi
  C({ id: "lupa-paikalla", title: "Lupa, Ville paikalla", section: "yours", said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true, mp: { people: VE, present: ["Ville"] }, ago: 1 }),
  C({ id: "pyynto-kirjoittaa", title: "Villen pyyntö, Ville kirjoittaa", section: "yours", said: "Villen pyyntö odottaa päätöstäsi", ask: "request", unseen: true, mp: { people: VE, present: ["Ville"], writing: "Ville" }, ago: 2 }),
  C({ id: "kysyy-jaettu", title: "Kysyy, jaettu, ei ketään", section: "yours", said: "Kysyy sinulta", ask: "question", unseen: true, mp: { people: VE }, ago: 3 }),
  C({ id: "lupa-workerit", title: "Lupa, 2 workeria, kaksi paikalla", section: "yours", said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true, workers: { working: 2, idle: 0 }, mp: { people: VE, present: ["Ville", "Eero"] }, ago: 3 }),
  C({ id: "vastaus-viestit", title: "Uusi vastaus, 2 viestiä ihmisiltä", section: "yours", said: "Uusi vastaus", reply: "new", unseen: true, mp: { people: VE, unread: 2, last: { who: "Eero", text: "Minä tuon kartat" } }, ago: 4 }),
  C({ id: "luettu-paikalla", title: "Luettu, Eero paikalla", section: "yours", said: "Luettu · odottaa vastaustasi", reply: "read", mp: { people: VE, present: ["Eero"] }, ago: 20 }),
  C({ id: "worker-odottaa", title: "Worker odottaa, jaettu", section: "yours", said: "Worker pysähtyi · odottaa agenttia", act: "waiting", workers: { working: 0, idle: 1 }, mp: { people: VE }, ago: 12 }),
  C({ id: "kutsuttiin", title: "Sinut kutsuttiin, avaamatta", section: "yours", said: "Aino kutsui sinut", reply: "new", unseen: true, ws: WS.kuoro, mp: { people: ["Aino"], present: ["Aino"] }, ago: 6 }),
  // Käynnissä
  C({ id: "tyo-jaettu", title: "Työskentelee, jaettu", section: "running", said: "Työskentelee", act: "working", mp: { people: VE }, ago: 1 }),
  C({ id: "tyo-paikalla", title: "Työskentelee, Eero paikalla", section: "running", said: "Työskentelee", act: "working", mp: { people: VE, present: ["Eero"] }, ago: 1 }),
  C({ id: "tyo-kirjoittaa", title: "Työskentelee, Eero kirjoittaa", section: "running", said: "Työskentelee", act: "working", mp: { people: VE, present: ["Eero"], writing: "Eero" }, ago: 1 }),
  C({ id: "tyo-kolme", title: "Työskentelee, kolme paikalla", section: "running", said: "Työskentelee", act: "working", mp: { people: ["Eero", "Ville", "Kaisa", "Oona"], present: ["Eero", "Ville", "Kaisa"] }, ago: 2 }),
  C({ id: "workerit-paikalla", title: "2 workeria, Eero paikalla", section: "running", said: "Worker työskentelee", act: "waiting", workers: { working: 2, idle: 0 }, mp: { people: VE, present: ["Eero"] }, ago: 3 }),
  C({ id: "workerit-viisi", title: "5 workeria, Eero kirjoittaa", section: "running", said: "Workerit työskentelevät", act: "waiting", workers: { working: 5, idle: 0 }, mp: { people: VE, present: ["Eero"], writing: "Eero" }, ago: 3 }),
  C({ id: "tausta-kutsu", title: "Taustatyö, kutsu odottaa", section: "running", said: "Odottaa taustatyötä · npm test", act: "waiting_background", bg: true, mp: { people: [], invited: ["Oona"] }, ws: WS.sivu, ago: 4 }),
  C({ id: "kaatui-viesti", title: "Pi kaatui, 1 viesti ihmiseltä", section: "running", said: "Pi kaatui", failed: true, act: "closed", unseen: true, mp: { people: VE, unread: 1, last: { who: "Ville", text: "Jumittuiko se?" } }, ago: 15 }),
  // Hiljaiset
  C({ id: "valmis-jaettu", title: "Valmis, jaettu, ei ketään", section: "quiet", said: "Odottaa", act: "waiting", mp: { people: VE }, ago: 50 }),
  C({ id: "valmis-kutsu", title: "Valmis, kutsuit Kaisan, ei liittynyt", section: "quiet", said: "Odottaa", act: "waiting", mp: { people: [], invited: ["Kaisa"] }, ws: WS.kuoro, ago: 60 }),
  C({ id: "valmis-viesti", title: "Valmis, 3 viestiä ihmisiltä", section: "quiet", said: "Odottaa", act: "waiting", unseen: true, mp: { people: VE, unread: 3, last: { who: "Ville", text: "Lähdetäänkö jo kahdeksalta?" } }, ago: 9 }),
  C({ id: "palvelu-paikalla", title: "Palvelu käynnissä, Ville paikalla", section: "quiet", said: "Odottaa · taustalla: http-palvelin", act: "waiting", bg: true, mp: { people: VE, present: ["Ville"] }, ws: WS.sivu, ago: 90 }),
  C({ id: "viesti-paikalla", title: "Ville paikalla ja 1 viesti", section: "quiet", said: "Odottaa", act: "waiting", unseen: true, mp: { people: VE, present: ["Ville"], unread: 1, last: { who: "Ville", text: "Katsoitko jo budjetin?" } }, ago: 7 }),
  C({ id: "yksin", title: "Ei jaettu (vertailuksi)", section: "quiet", said: "Odottaa", act: "waiting", ws: WS.palvelin, ago: 400 }),
];

// ---------- Aino's evening: the states as they combine ----------

const EVENING: Row[] = [
  { id: "varmuus", title: "Varmuuskopioiden siivous", ws: WS.palvelin, section: "yours", ago: 2, said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true },
  { id: "retki", title: "Kerhon kevätretki", ws: WS.kerho, section: "yours", ago: 6, said: "Villen pyyntö odottaa päätöstäsi", ask: "request", unseen: true, mp: { people: VE, present: ["Ville"] } },
  { id: "lomakuvat", title: "Lomakuvien lajittelu", ws: WS.kuvat, section: "yours", ago: 15, said: "Kysyy sinulta", ask: "question", unseen: true },
  { id: "kirje", title: "Jäsenkirje joulukuulle", ws: WS.kerho, section: "yours", ago: 31, said: "Luettu · odottaa vastaustasi", reply: "read", mp: { people: ["Ville"], unread: 1, last: { who: "Ville", text: "Lisää kevätretken päivä" } } },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee", act: "working", mp: { people: ["Eero"], present: ["Eero"] } },
  { id: "kaannos", title: "Sivuston käännökset", ws: WS.sivu, section: "running", ago: 3, said: "Työskentelee", act: "working", workers: { working: 2, idle: 0 }, mp: { people: ["Eero", "Oona"] } },
  { id: "ajurit", title: "Tulostimen ajurit", ws: WS.palvelin, section: "running", ago: 5, said: "Odottaa taustatyötä · asennus", act: "waiting_background", bg: true },
  { id: "levy", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 40, said: "Odottaa herätystä", act: "waiting", wakeIn: 140 },
  { id: "nuotit", title: "Joulukonsertin nuotit", ws: WS.kuoro, section: "quiet", ago: 12, said: "Odottaa", act: "waiting", unseen: true, mp: { people: ["Mirja"], unread: 3, last: { who: "Mirja", text: "Altot puuttuvat vielä" }, invited: ["Kaisa"] } },
  { id: "favicon", title: "Favicon ja otsikot", ws: WS.sivu, section: "quiet", ago: 2900, said: "Odottaa", act: "waiting" },
];

/** The evening after the reviewer's events. */
function eveningOf(s: Story): Row[] {
  return EVENING.map((r) => {
    if (r.id === "galleria" && r.mp) {
      const mp = { ...r.mp, writing: s.writing ? "Eero" : undefined };
      return s.asked
        ? { ...r, mp, section: "yours" as const, ask: "approval" as const, unseen: true, said: "Agentti kysyy lupaa työkalulle", ago: 0 }
        : { ...r, mp };
    }
    if (r.id === "retki" && r.mp && s.msg) return { ...r, mp: { ...r.mp, unread: 2, last: { who: "Ville", text: "Varataanko bussi?" } }, ago: 0 };
    if (r.id === "nuotit" && r.mp && s.joined)
      return { ...r, mp: { ...r.mp, people: ["Mirja", "Kaisa"], present: ["Kaisa"], invited: undefined }, ago: 0 };
    return r;
  });
}

function peopleSaid(mp?: Mp) {
  if (!mp) return [];
  return [
    T.shared,
    mp.writing ? `${T.writing(mp.writing)}…` : mp.present?.length ? T.present(mp.present) : null,
    mp.unread ? T.unread(mp.unread) : null,
    mp.invited?.length ? T.invitedN(mp.invited.length) : null,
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
  <span className="rc2-dots" aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
);

/** The one state a single sign shows: the most immediate first. */
type PK = "writing" | "unread" | "present" | "invited" | "shared";
function peopleState(mp: Mp): PK {
  if (mp.writing) return "writing";
  if (mp.unread) return "unread";
  if (mp.present?.length) return "present";
  if (mp.invited?.length) return "invited";
  return "shared";
}

/** A person's own hue from the palette, stable by name. The accent (glyph 0)
 * is the agent's, green (3) is presence and orange (4) is too near your
 * turn's yellow, so people take the blue, violet, plum and slate glyphs. */
const PEOPLE_HUES = [1, 2, 5, 6];
function hueOf(name: string) {
  let h = 0;
  for (const c of name) h = (h * 13 + c.charCodeAt(0)) >>> 0;
  return `var(--ah-glyph-${PEOPLE_HUES[h % PEOPLE_HUES.length]})`;
}

// ---------- 1 Kasvot: initials at the row's end ----------

type Face = { who: string; k: "writing" | "present" | "invited" | "away" };
function facesOf(mp: Mp): Face[] {
  const present = mp.present ?? [];
  const out: Face[] = [];
  if (mp.writing) out.push({ who: mp.writing, k: "writing" });
  for (const p of present) if (p !== mp.writing) out.push({ who: p, k: "present" });
  for (const p of mp.invited ?? []) out.push({ who: p, k: "invited" });
  // Nobody here: the participants, hollow, so a shared row is still shared.
  if (!out.length) for (const p of mp.people) out.push({ who: p, k: "away" });
  return out;
}

function FaceDisc({ f }: { f: Face }) {
  return (
    <span className="rc2-face" data-k={f.k} style={{ "--rc2-hue": hueOf(f.who) } as React.CSSProperties}>
      {f.k === "writing" ? <Dots /> : f.who[0]}
    </span>
  );
}

function Faces({ mp, narrow = false }: { mp: Mp; narrow?: boolean }) {
  const all = facesOf(mp);
  if (narrow) {
    // The narrow cell has room for one: the most immediate person, or the
    // count of new messages when nobody is here.
    const first = all.find((f) => f.k !== "away");
    return (
      <span className="rc2-nfaces" aria-hidden="true">
        {first ? <FaceDisc f={first} /> : mp.unread ? <b className="rc2-count">{mp.unread}</b> : null}
      </span>
    );
  }
  const max = 3;
  const shown = all.slice(0, all.length > max ? max - 1 : max);
  const more = all.length - shown.length;
  return (
    <span className="rc2-faces" aria-hidden="true">
      {mp.unread ? <b className="rc2-count">{mp.unread}</b> : null}
      <span className="rc2-stack">
        {shown.map((f) => (
          <FaceDisc key={f.who + f.k} f={f} />
        ))}
        {more > 0 ? <span className="rc2-face rc2-more">+{more}</span> : null}
      </span>
    </span>
  );
}

// ---------- 2 Toinen rivi: the people's line under the title ----------

function PeopleLine({ mp }: { mp: Mp }) {
  const k = peopleState(mp);
  const someone = (mp.present?.length ?? 0) > 0;
  // The glyph says presence whatever the words say: green when someone is
  // here, as the people chip's dot.
  const glyph = someone ? "present" : k === "unread" ? "unread" : k;
  return (
    <span className="rc2-line" data-k={k} aria-hidden="true">
      <i className="rc2-glyph" data-k={glyph} />
      {k === "writing" ? (
        <span className="rc2-words">
          {T.writing(mp.writing ?? "")}
          <Dots />
        </span>
      ) : k === "unread" && mp.last ? (
        <>
          <span className="rc2-words">
            <b>{mp.last.who}:</b> {mp.last.text}
          </span>
          {(mp.unread ?? 0) > 1 ? <b className="rc2-count">{mp.unread}</b> : null}
        </>
      ) : k === "present" ? (
        <span className="rc2-words">{T.present(mp.present ?? [])}</span>
      ) : k === "invited" ? (
        <span className="rc2-words">{T.invited(listOf(mp.invited ?? []))}</span>
      ) : (
        <span className="rc2-words">{listOf(mp.people)}</span>
      )}
    </span>
  );
}

/** The narrow rail has no words: the line becomes a short bar under the mark. */
function NarrowLine({ mp }: { mp: Mp }) {
  const k = peopleState(mp);
  const someone = (mp.present?.length ?? 0) > 0;
  return <i className="rc2-nline" data-k={someone && k !== "writing" ? "present" : k} aria-hidden="true" />;
}

// ---------- 3 Puhekupla: the mark becomes a speech bubble ----------

/** The tail on the ring's lower left, in the mark's own coordinates
 * (viewBox -12…12; the ring is the rounded square ±9 with radius 5). The
 * fill covers the ring's corner so ring and tail read as one outline. */
const TAIL_FILL = "M-1.6 9 L-11 12.2 L-9 2.6 Z";
const TAIL_EDGE = "M-1.6 9 L-11 12.2 L-9 2.6";
function Tail({ mp }: { mp: Mp }) {
  const k = peopleState(mp);
  const someone = (mp.present?.length ?? 0) > 0;
  // Unread with someone present: the tail stays green (someone is here) and
  // the bold title tells the news.
  const fill = k === "writing" || someone ? "present" : k;
  return (
    <svg className="rc2-tail" viewBox="-12 -12 24 24" aria-hidden="true" focusable="false" data-k={fill}>
      <path className="rc2-tail-fill" d={TAIL_FILL} />
      <path className="rc2-tail-edge" d={TAIL_EDGE} />
      {k === "writing" ? (
        <g className="rc2-tail-talk">
          <circle r={1.05} cx={-14.6} cy={13.6} />
          <circle r={1.05} cx={-17.6} cy={13.6} />
          <circle r={1.05} cx={-20.6} cy={13.6} />
        </g>
      ) : null}
    </svg>
  );
}

/** The variant's marks on one rail: wide rows or narrow dots. */
function decorFor(rows: Row[], v: V, narrow: boolean): DecorItem[] {
  return rows.map((r) => {
    const parts: Part[] = [];
    const attrs: Record<string, string> = { rcmV: String(v) };
    if (r.unseen) attrs.rcmUnseen = "";
    if (r.mp) {
      attrs.rcmShared = "";
      attrs.rcmK = peopleState(r.mp);
    }
    const markParent = narrow ? "a.ah-now-dot" : ".ah-row-mark-hit";
    if (r.mp) {
      if (v === 1) parts.push(narrow ? { cls: "rc2-nf", parent: markParent, node: <Faces mp={r.mp} narrow /> } : { cls: "rc2-f", parent: "a.ah-nav-link", node: <Faces mp={r.mp} /> });
      if (v === 2) parts.push(narrow ? { cls: "rc2-nl", parent: markParent, node: <NarrowLine mp={r.mp} /> } : { cls: "rc2-l", parent: "a.ah-nav-link", node: <PeopleLine mp={r.mp} /> });
      if (v === 3) parts.push({ cls: "rcm-over", parent: markParent, node: <Tail mp={r.mp} /> });
    }
    if (r.ask) parts.push({ cls: "rcm-corner", parent: markParent, node: <AskDisc kind={r.ask} /> });
    return { key: r.id, li: `li[data-testid="agent-item-${r.id}"]`, attrs, parts };
  });
}

/** A workspace row's people: the people chip's green dot when someone is
 * present in one of its active conversations. The same in all three
 * directions; the round's axis is the conversation row. */
const WsPeople = () => <i className="rc2-ws-dot" aria-hidden="true" />;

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
          if (present) parts.push({ cls: "rcm-ws-people", parent: "a", node: <WsPeople /> });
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

// ---------- The direction's legend: the real mark in a row-like sample ----------

function Sample({ v, mp, state = "done", ask, subs, title = T.sampleTitle, bold = false }: { v: V; mp?: Mp; state?: MarkState; ask?: Kind; subs?: { working: number; idle: number }; title?: string; bold?: boolean }) {
  return (
    <span className="rc2-sample" data-rcm-v={v} data-rcm-shared={mp ? "" : undefined}>
      <span className="rc2-sample-mark">
        <HabitatMark className="ah-row-mark" state={state} size={20} subs={subMarks(subs)} />
        {v === 3 && mp ? (
          <span className="rcm-slot rcm-over">
            <Tail mp={mp} />
          </span>
        ) : null}
        {ask ? (
          <span className="rcm-slot rcm-corner">
            <AskDisc kind={ask} />
          </span>
        ) : null}
      </span>
      <span className="rc2-sample-text">
        <span className="rc2-sample-title" data-bold={bold || undefined}>
          {title}
        </span>
        {v === 2 && mp ? <PeopleLine mp={mp} /> : null}
      </span>
      {v === 1 && mp ? <Faces mp={mp} /> : null}
    </span>
  );
}

const LEGEND: { mp: Mp; text: string; bold?: boolean }[] = [
  { mp: { people: VE }, text: "jaettu, ei ketään paikalla" },
  { mp: { people: [], invited: ["Kaisa"] }, text: "kutsu odottaa, ei liittynyt" },
  { mp: { people: VE, present: ["Ville"] }, text: "joku paikalla" },
  { mp: { people: ["Eero", "Ville", "Kaisa", "Oona"], present: ["Eero", "Ville", "Kaisa"] }, text: "kolme paikalla" },
  { mp: { people: VE, present: ["Eero"], writing: "Eero" }, text: "joku kirjoittaa" },
  { mp: { people: VE, unread: 2, last: { who: "Ville", text: "Lähdetäänkö jo kahdeksalta?" } }, text: "uusia viestejä ihmisiltä", bold: true },
];

function Legend({ v }: { v: V }) {
  const working = agentMark({ activity: "working" });
  const writing: Mp = { people: VE, present: ["Eero"], writing: "Eero" };
  const present: Mp = { people: VE, present: ["Ville"] };
  return (
    <div className="rc2-legend" data-testid="legend">
      <ul>
        <li className="rc2-legend-head">{T.legendHead}</li>
        {LEGEND.map((l) => (
          <li key={l.text}>
            <Sample v={v} mp={l.mp} bold={l.bold} />
            <span>{l.text}</span>
          </li>
        ))}
        <li>
          <Sample v={v} mp={present} state="waiting" ask="approval" bold />
          <span>lupa ja joku paikalla</span>
        </li>
        <li>
          <Sample v={v} mp={writing} state={working} subs={{ working: 2, idle: 0 }} />
          <span>2 workeria ja joku kirjoittaa</span>
        </li>
        <li>
          <Sample v={v} />
          <span>ei jaettu (vertailuksi)</span>
        </li>
      </ul>
      <p className="rc2-legend-head">{T.zoomHead}</p>
      <div className="rc2-zoom" data-testid="legend-zoom">
        <Sample v={v} mp={{ people: VE }} />
        <Sample v={v} mp={{ people: [], invited: ["Kaisa"] }} state={working} />
        <Sample v={v} mp={present} state="waiting" ask="approval" bold />
        <Sample v={v} mp={writing} state={working} subs={{ working: 2, idle: 0 }} />
        <Sample v={v} mp={{ people: VE, unread: 2, last: { who: "Ville", text: "Lähdetäänkö?" } }} bold />
      </div>
    </div>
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
            </figure>
            <figure className="rcm-fig rcm-fig-narrow">
              <figcaption>{T.colEveningNarrow}</figcaption>
              <Rail v={v} s={s} set={set} rows={evening} narrow testId="rail-evening-narrow" />
            </figure>
            <figure className="rcm-fig rcm-fig-phone">
              <figcaption>{T.colPhone}</figcaption>
              <Phone v={v} s={s} set={set} />
            </figure>
            <figure className="rcm-fig rc2-fig-legend">
              <figcaption>{T.colLegend}</figcaption>
              <Legend v={v} />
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
