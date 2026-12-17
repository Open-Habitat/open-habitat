import React, { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OfferActions, OfferCard, OfferMark } from "../../../../web/src/components/OfferCard";
import { ComposerQuote, OfferReplyButton, SentQuote } from "../../../../web/src/components/ReplyQuote";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { type ViewSummary, ViewOfferCard, viewDownload, viewFacts } from "../../../../web/src/components/ViewOffer";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { factSeparator } from "../../../../web/src/i18n/facts";
import { statusText } from "../../../../web/src/text/status";
import "./round.css";

// view-replies, round 1: how answers given in a view get back to the
// conversation. The example is media review: an agent made 8 images (or 3
// short clips) and the person answers each one: keep, redo, or a comment.
// The axis is who draws the answer controls and who writes the text that
// reaches the message field:
//
// 1 Otsakkeen painike: the agent's own HTML view draws everything; Habitat
//   adds one button to the view header ("Vie vastaukset viestiin") that
//   asks the view for its answer summary over a narrow channel and puts the
//   text, as the view wrote it, into the message field. Never sent by
//   itself; length-bounded; nothing happens when the view gives nothing.
// 2 Habitat piirtää: the agent supplies data only (files, a question and
//   the allowed answers); Habitat draws the grid and its controls in the
//   panel, and writes the text itself.
// 3 Kortin rivit: no view at all. The offer card in the conversation gets
//   per-file answer controls, and the answers gather live into the message
//   field's quote; the field stays for the person's own words.
//
// Each direction also shows one non-review use of the same mechanism
// ("Muu käyttö"): a form (1), an approval (2) and a choice between options
// (3).

export const title = "Näkymän vastaukset viestiin 1";
export const check = {
  ready: "#step-1",
  clicks: [
    [
      "[data-testid=view-answers]",
      "#step-4", "[data-testid=view-answers]",
      "#step-5", "[data-testid=view-answers]",
      "#set-leikkeet", "#step-1", "[data-testid=view-answers]", "[data-testid=send]",
      "#set-muu", "#step-1", "[data-testid=view-answers]",
      "#theme-contrast", "#step-2",
    ],
    [
      "[data-testid=review-ans][data-item=k06][data-opt=keep]", "[data-testid=review-comment][data-item=k07]",
      "[data-testid=review-take]", "[data-testid=send]",
      "#set-muu", "#step-1", "[data-testid=review-ans][data-item=l2][data-opt=ok]", "[data-testid=review-take]",
      "#step-4", "#theme-contrast", "#set-leikkeet", "#step-2",
    ],
    [
      "[data-testid=card-ans][data-item=k06][data-opt=keep]", "[data-testid=card-comment][data-item=k07]",
      "[data-testid=answer-drop][data-item=k01]", "[data-testid=answers-send]",
      "#set-muu", "#step-1", "[data-testid=card-ans][data-item=g2][data-opt=pick]",
      "#set-leikkeet", "#step-2", "#theme-contrast", "#step-3",
    ],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Otsakkeen painike", "2 Habitat piirtää", "3 Kortin rivit"];
const axes = [
  "Agentin oma näkymä piirtää kaiken. Habitatin painike näkymän otsakkeessa hakee näkymän yhteenvedon viestikenttään, sellaisena kuin näkymä sen kirjoitti.",
  "Agentti antaa vain tiedot: tiedostot, kysymyksen ja sallitut vastaukset. Habitat piirtää ruudukon ja kirjoittaa tekstin viestikenttään.",
  "Ei näkymää lainkaan. Vastaukset annetaan suoraan keskustelun kortilla, ja ne kertyvät heti viestikentän lainaukseen.",
];
const LIMIT = 4000;
const fmtN = (n: number) => n.toLocaleString("fi-FI");

/* ---------- Fictional content ---------- */

type Motif = "cup" | "cups" | "bag" | "sun" | "beans" | "door" | "snow" | "doc" | "logo-a" | "logo-b" | "logo-c";
type Item = { id: string; name: string; alt: string; motif: Motif; pal: [string, string, string]; dur?: string; line?: string };
type Opt = { id: string; label: string; icon: IconName; verb: string };
type SetId = "kuvat" | "leikkeet" | "muu";
type Content = {
  title: string;
  kind: "images" | "clips" | "form" | "approval" | "choice";
  items: Item[];
  opts: Opt[];
  single?: boolean;
  ask: string;
  facts: string;
  user: string;
  agent: string;
  after: string;
};

const KUVAT: Item[] = [
  { id: "k01", name: "kampanja-01.png", alt: "Kahvikuppi aamuvalossa ikkunalaudalla", motif: "cup", pal: ["#f6d7a7", "#e9a96a", "#7a4a2a"] },
  { id: "k02", name: "kampanja-02.png", alt: "Tumma kahvipussi ja papuja", motif: "bag", pal: ["#5a4a42", "#2d2420", "#b98b5e"] },
  { id: "k03", name: "kampanja-03.png", alt: "Terassi huhtikuun auringossa", motif: "sun", pal: ["#bfe0f2", "#f7e4b8", "#e7a33e"] },
  { id: "k04", name: "kampanja-04.png", alt: "Kuppi lumisella pöydällä", motif: "snow", pal: ["#dfe8f0", "#b7c9d8", "#6b7f92"] },
  { id: "k05", name: "kampanja-05.png", alt: "Kaksi kuppia vierekkäin", motif: "cups", pal: ["#f3e1cf", "#d9b08c", "#6d4931"] },
  { id: "k06", name: "kampanja-06.png", alt: "Paahtimon ovi ja kyltti", motif: "door", pal: ["#cfd9c5", "#9db08b", "#3e5a3a"] },
  { id: "k07", name: "kampanja-07.png", alt: "Pavut lähikuvana", motif: "beans", pal: ["#8a5a3c", "#4e3022", "#c98d5d"] },
  { id: "k08", name: "kampanja-08.png", alt: "Vaalea kevätpaketti", motif: "bag", pal: ["#f4efe2", "#e3d6b8", "#d07a52"] },
];
const LEIKKEET: Item[] = [
  { id: "c1", name: "hoyry.mp4", alt: "Höyry nousee kupista", motif: "cup", pal: ["#f2d2b0", "#c88a5a", "#6a3d22"], dur: "0.06" },
  { id: "c2", name: "pussin-avaus.mp4", alt: "Kahvipussi avataan", motif: "bag", pal: ["#efe6d6", "#cdb894", "#b5552f"], dur: "0.08" },
  { id: "c3", name: "terassi.mp4", alt: "Terassi ja aurinko", motif: "sun", pal: ["#c4e2f3", "#f5e1b0", "#e49a33"], dur: "0.05" },
];
const LASKUT: Item[] = [
  { id: "l1", name: "lasku-0412.pdf", alt: "Lasku", motif: "doc", pal: ["", "", ""], line: "Painotalo Arkki · kampanjajulisteet · 1 240,00 €" },
  { id: "l2", name: "lasku-0415.pdf", alt: "Lasku", motif: "doc", pal: ["", "", ""], line: "Kuvaamo Valo · tuotekuvaus 2 pv · 2 900,00 €" },
  { id: "l3", name: "lasku-0418.pdf", alt: "Lasku", motif: "doc", pal: ["", "", ""], line: "Somemedia Oy · mainospaikat huhtikuu · 3 500,00 €" },
  { id: "l4", name: "lasku-0421.pdf", alt: "Lasku", motif: "doc", pal: ["", "", ""], line: "Painotalo Arkki · lisäpainos · 410,00 €" },
];
const LOGOT: Item[] = [
  { id: "g1", name: "logo-a.svg", alt: "Pyöreä leima", motif: "logo-a", pal: ["#f7f2ea", "#2f4a3a", "#c7803d"] },
  { id: "g2", name: "logo-b.svg", alt: "Pelkkä nimi", motif: "logo-b", pal: ["#f7f2ea", "#2f4a3a", "#c7803d"] },
  { id: "g3", name: "logo-c.svg", alt: "Papu ja aalto", motif: "logo-c", pal: ["#f7f2ea", "#2f4a3a", "#c7803d"] },
];

const KEEP: Opt[] = [
  { id: "keep", label: "Pidä", icon: "check", verb: "pidä" },
  { id: "redo", label: "Tee uudelleen", icon: "refresh", verb: "tee uudelleen" },
];
const IMAGES: Content = {
  title: "Kevätkampanjan kuvat", kind: "images", items: KUVAT, opts: KEEP, facts: "8 kuvaa · 2,4 Mt",
  ask: "Kerro jokaisesta kuvasta: pidetäänkö vai teenkö uudelleen? Kommentti auttaa, jos jokin on pielessä.",
  user: "Tee kevätkampanjaan kahdeksan kuvaa Lumon kahvipaketeista. Sama lämmin aamuvalo kaikkiin.",
  agent: "Tein kahdeksan kuvaa. Kerro jokaisesta, pidetäänkö se vai teenkö uudelleen; kommentti auttaa, jos jokin on pielessä.",
  after: "Selvä. Pidän kuvat 01, 03 ja 05. Teen 02:n uudelleen vaaleammalla pussilla, jotta logo erottuu, ja 04:n ilman lunta. Teen ne nyt.",
};
const CLIPS: Content = {
  title: "Kevätkampanjan leikkeet", kind: "clips", items: LEIKKEET, opts: KEEP, facts: "3 videota · 19 s · 14 Mt",
  ask: "Kerro jokaisesta leikkeestä: pidetäänkö vai teenkö uudelleen?",
  user: "Tee samasta aiheesta kolme lyhyttä leikettä someen, 5–8 sekuntia.",
  agent: "Tein kolme leikettä. Kerro jokaisesta, pidetäänkö se vai teenkö uudelleen.",
  after: "Selvä. Pidän höyryleikkeen ja hidastan pussin avauksen puoleen nopeuteen.",
};
const FORM: Content = {
  title: "Kesäkampanjan brief", kind: "form", items: [], opts: [], facts: "Näkymä · 1 tiedosto · 18 kt",
  ask: "", user: "Tee kesäkampanjasta brief-lomake, jonka täytän. Kysy vain se, mitä tarvitset.",
  agent: "Lomake on näkymässä. Täytä se ja tuo vastaukset tähän, niin teen niistä kampanjasuunnitelman.",
  after: "Kiitos. Teen suunnitelman 18–35-vuotiaille Instagramiin ja kahvilan ikkunaan, budjetti 6 000 €.",
};
const APPROVAL: Content = {
  title: "Huhtikuun ostolaskut", kind: "approval", items: LASKUT, facts: "4 PDF-tiedostoa · 1,1 Mt",
  opts: [
    { id: "ok", label: "Hyväksy", icon: "check", verb: "hyväksy" },
    { id: "hold", label: "Pidätä", icon: "stop", verb: "pidätä" },
  ],
  ask: "Merkitse jokainen lasku: hyväksytäänkö maksuun vai pidätetäänkö?",
  user: "Käy läpi huhtikuun markkinoinnin ostolaskut ja tarkista ne tilauksia vasten.",
  agent: "Neljä laskua odottaa hyväksyntää. Kaikki vastaavat tilauksia, paitsi 0418, jossa on yksi mainospaikka enemmän kuin tilattiin.",
  after: "Selvä. Vien hyväksytyt maksuun ja kirjoitan Somemedialle kysymyksen ylimääräisestä paikasta.",
};
const CHOICE: Content = {
  title: "Logoehdotukset", kind: "choice", items: LOGOT, single: true, facts: "3 SVG-kuvaa · 46 kt",
  opts: [{ id: "pick", label: "Valitse tämä", icon: "check", verb: "valittu" }],
  ask: "Valitse yksi ehdotus.",
  user: "Tee paahtimolle kolme logoehdotusta, joista valitsen yhden.",
  agent: "Tein kolme ehdotusta: pyöreä leima, pelkkä nimi sekä papu ja aalto. Valitse yksi, niin viimeistelen sen.",
  after: "Selvä. Viimeistelen pelkän nimen ja teen siitä vaakaversion kylttiin.",
};
const CONTENT: Record<number, Record<SetId, Content>> = {
  0: { kuvat: IMAGES, leikkeet: CLIPS, muu: FORM },
  1: { kuvat: IMAGES, leikkeet: CLIPS, muu: APPROVAL },
  2: { kuvat: IMAGES, leikkeet: CLIPS, muu: CHOICE },
};

type A = { a?: string; c?: string };
type Ans = Record<string, A>;
const PARTIAL: Record<string, Ans> = {
  images: {
    k01: { a: "keep" },
    k02: { a: "redo", c: "Pussi on liian tumma, logo ei erotu." },
    k03: { a: "keep" },
    k04: { c: "Kokeile ilman lunta, huhtikuussa sitä ei enää ole." },
    k05: { a: "keep" },
  },
  clips: { c1: { a: "keep" }, c2: { a: "redo", c: "Liian nopea, hidasta puoleen." } },
  approval: { l1: { a: "ok" }, l3: { a: "hold", c: "Yksi paikka enemmän kuin tilattiin." } },
  choice: {},
  form: {},
};
const ADDED = "Muuten hyvä. Pidä uusissa versioissa sama valo kuin 01:ssä.";
const addedFor = (c: Content) =>
  c.kind === "images" ? ADDED : c.kind === "form" ? "Aloituspäivä sovitaan ensi viikolla." : c.kind === "approval" ? "Tarkista vielä loput." : "Muuten hyvä.";

type Form = { goal: string; who: string; budget: string; ch: string[]; start: string };
const FORM_PARTIAL: Form = { goal: "Kylmä uutekahvi tutuksi kesän uutuutena", who: "18–35-vuotiaat kaupunkilaiset", budget: "6 000", ch: ["Instagram", "Kahvilan ikkuna"], start: "" };

/* ---------- Text ---------- */

const answered = (c: Content, ans: Ans) => c.items.filter((i) => ans[i.id]?.a || ans[i.id]?.c).length;
const opt = (c: Content, id?: string) => c.opts.find((o) => o.id === id);
const short = (name: string) => name.replace(/\.(png|mp4|pdf|svg)$/, "");

/** What the agent's own view writes when asked: its own format, not
 * Habitat's. Habitat cannot read or check it, only show it. */
function viewText(c: Content, ans: Ans, form: Form): string {
  if (c.kind === "form") {
    return [
      "BRIEF: Kesäkampanja",
      `Tavoite: ${form.goal || "-"}`,
      `Kohderyhmä: ${form.who || "-"}`,
      `Budjetti: ${form.budget ? `${form.budget} €` : "-"}`,
      `Kanavat: ${form.ch.join(", ") || "-"}`,
      `Aloitus: ${form.start || "ei päätetty"}`,
    ].join("\n");
  }
  const by = (id: string) => c.items.filter((i) => ans[i.id]?.a === id).map((i) => short(i.name));
  const notes = c.items.filter((i) => ans[i.id]?.c).map((i) => `${short(i.name)}: ${ans[i.id].c}`);
  const open = c.items.filter((i) => !ans[i.id]?.a && !ans[i.id]?.c).map((i) => short(i.name));
  return [
    `ARVIO: ${c.title}`,
    by("keep").length ? `PIDÄ: ${by("keep").join(", ")}` : "",
    by("redo").length ? `UUDELLEEN: ${by("redo").join(", ")}` : "",
    notes.length ? `KOMMENTIT:\n${notes.map((n) => `  ${n}`).join("\n")}` : "",
    open.length ? `AVOIN: ${open.join(", ")}` : "",
  ].filter(Boolean).join("\n");
}

/** The text Habitat writes from structured answers (2 and 3): the same
 * shape for every use, file names verbatim. */
function habitatLines(c: Content, ans: Ans): string[] {
  return c.items
    .filter((i) => ans[i.id]?.a || ans[i.id]?.c)
    .map((i) => {
      const x = ans[i.id];
      const o = opt(c, x.a);
      return `- ${i.name}: ${[o ? o.verb : "kommentti", x.c ? `”${x.c}”` : ""].filter(Boolean).join(", ")}`;
    });
}
function habitatText(c: Content, ans: Ans): string {
  const n = answered(c, ans);
  if (c.single) {
    const pick = c.items.find((i) => ans[i.id]?.a === "pick");
    return `Valinta: ${c.title}\n${pick ? `- ${pick.name} (${pick.alt.toLowerCase()})${ans[pick.id].c ? `: ”${ans[pick.id].c}”` : ""}` : "- ei valintaa"}`;
  }
  const open = c.items.filter((i) => !ans[i.id]?.a && !ans[i.id]?.c).map((i) => i.name);
  return [`Vastaukset: ${c.title} (${n}/${c.items.length})`, ...habitatLines(c, ans), open.length ? `- ei vastausta: ${open.join(", ")}` : ""].filter(Boolean).join("\n");
}

/* ---------- Fictional pictures (content, so not theme colours) ---------- */

function Art({ it }: { it: Item }) {
  const id = useId().replace(/:/g, "");
  const [a, b, c] = it.pal;
  if (it.motif === "doc") return <span className="vr-doc"><OfferMark kind="pdf" /></span>;
  const shape = (() => {
    switch (it.motif) {
      case "cup":
      case "snow":
        return (
          <>
            {it.motif === "snow" ? <path d="M0 92 Q40 80 80 90 T160 86 V120 H0Z" fill="#fff" opacity=".9" /> : <rect y="88" width="160" height="32" fill={c} opacity=".35" />}
            <ellipse cx="80" cy="90" rx="34" ry="7" fill="#fff" opacity=".85" />
            <path d="M58 58 H102 V80 Q102 90 80 90 Q58 90 58 80Z" fill="#fff" />
            <path d="M102 64 Q114 64 112 74 Q110 80 101 79" stroke="#fff" strokeWidth="4" fill="none" />
            <path d="M72 50 q-6 -8 0 -16 M84 50 q-6 -8 0 -16" stroke="#fff" strokeWidth="2.5" fill="none" opacity=".7" />
          </>
        );
      case "cups":
        return (
          <>
            <rect y="88" width="160" height="32" fill={c} opacity=".35" />
            <path d="M34 60 H70 V80 Q70 88 52 88 Q34 88 34 80Z" fill="#fff" />
            <path d="M90 56 H126 V80 Q126 88 108 88 Q90 88 90 80Z" fill={c} />
          </>
        );
      case "bag":
        return (
          <>
            <rect y="96" width="160" height="24" fill={c} opacity=".4" />
            <path d="M58 26 H102 L106 98 H54Z" fill={c} />
            <rect x="66" y="52" width="28" height="22" rx="2" fill="#fff" opacity=".85" />
            <circle cx="40" cy="104" r="4" fill={c} />
            <circle cx="122" cy="102" r="4" fill={c} />
          </>
        );
      case "sun":
        return (
          <>
            <circle cx="118" cy="32" r="16" fill={c} />
            <rect y="84" width="160" height="36" fill="#8a6a4a" opacity=".5" />
            <path d="M40 84 V50 M22 50 H58 L40 36Z" stroke="#fff" strokeWidth="3" fill="#fff" />
            <rect x="70" y="72" width="30" height="4" fill="#fff" />
          </>
        );
      case "door":
        return (
          <>
            <rect x="56" y="30" width="48" height="90" rx="22" fill={c} />
            <rect x="46" y="14" width="68" height="12" rx="2" fill="#fff" opacity=".9" />
          </>
        );
      case "beans":
        return (
          <>
            {[[30, 40], [70, 30], [110, 50], [50, 80], [95, 88], [130, 95], [20, 100]].map(([x, y], i) => (
              <g key={i} transform={`rotate(${i * 37} ${x} ${y})`}>
                <ellipse cx={x} cy={y} rx="16" ry="11" fill={c} />
                <path d={`M${x - 12} ${y} Q${x} ${y - 4} ${x + 12} ${y}`} stroke={b} strokeWidth="2" fill="none" />
              </g>
            ))}
          </>
        );
      case "logo-a":
        return (
          <>
            <circle cx="80" cy="60" r="38" fill="none" stroke={b} strokeWidth="5" />
            <circle cx="80" cy="60" r="28" fill={c} />
            <text x="80" y="66" textAnchor="middle" fontSize="16" fontWeight="700" fill="#fff" fontFamily="Georgia, serif">LUMO</text>
          </>
        );
      case "logo-b":
        return <text x="80" y="70" textAnchor="middle" fontSize="30" fontWeight="700" letterSpacing="6" fill={b} fontFamily="Georgia, serif">LUMO</text>;
      default:
        return (
          <>
            <ellipse cx="62" cy="58" rx="20" ry="28" fill={c} transform="rotate(-20 62 58)" />
            <path d="M54 34 Q66 58 58 84" stroke={a} strokeWidth="3" fill="none" />
            <path d="M88 72 Q104 58 120 72 T152 72" stroke={b} strokeWidth="5" fill="none" />
            <text x="118" y="54" textAnchor="middle" fontSize="15" fontWeight="700" fill={b} fontFamily="Georgia, serif">lumo</text>
          </>
        );
    }
  })();
  return (
    <svg className="vr-art" viewBox="0 0 160 120" role="img" aria-label={it.alt} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={it.motif.startsWith("logo") ? a : b} />
        </linearGradient>
      </defs>
      <rect width="160" height="120" fill={`url(#g${id})`} />
      {shape}
    </svg>
  );
}

function Thumb({ it }: { it: Item }) {
  return (
    <span className="vr-thumb" data-kind={it.motif === "doc" ? "doc" : it.dur ? "clip" : "image"}>
      <Art it={it} />
      {it.dur ? (
        <span className="vr-dur">
          <Icon name="run" />
          {it.dur}
        </span>
      ) : null}
    </span>
  );
}

/* ---------- The shared conversation ---------- */

function OwnerRail() {
  const status = useText(statusText);
  const row = {
    agentId: "a-kevat", href: "/c/a-kevat", title: "Kevätkampanja", workspaceId: "markkinointi", workspaceName: "Markkinointi",
    changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: true,
  } as unknown as AgentNavModel;
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="1"
      listState="ready"
      adaptive={{
        places: [
          { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" },
          { id: "shares", testId: "rail-shares", label: "Tuotokset", href: "/shares" },
        ],
        search: { label: "Hae", keyHint: "/", onOpen: noop },
        filter: false,
      }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" aria-label="Markkinointi">
          <h2 className="ah-rail-section-head">Markkinointi</h2>
          <ul>
            <AgentNavItem {...row} now={Date.now()} />
          </ul>
        </section>
      }
    >
      <WorkspaceNavRow name="Markkinointi" href="/workspaces/markkinointi" />
    </WorkspaceRail>
  );
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 760px)");
    const f = () => setNarrow(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return narrow;
}

const EARLIER = [
  "Mikä on kevätkampanjan aikataulu?",
  "Kuvat ja leikkeet ovat valmiina 24.3., some alkaa 1.4. ja julisteet ovat kahvilassa 7.4. alkaen.",
];

type Sent = { text: string; time: string };
type SceneProps = {
  v: number;
  c: Content;
  card: ReactNode;
  panel: ReactNode;
  panelOpen: boolean;
  closePanel: () => void;
  draft: string;
  setDraft: (t: string) => void;
  fieldQuote?: ReactNode;
  onSend: (text: string) => void;
  sent: Sent | null;
  sentQuote?: ReactNode;
};

/** The conversation, its offer card, the composer and the panel: the
 * production shell, with only the card, the panel body and the field's
 * quote coming from the direction. */
function Scene({ c, card, panel, panelOpen, closePanel, draft, setDraft, fieldQuote, onSend, sent, sentQuote }: SceneProps) {
  const [width, setWidth] = useState(620);
  const end = useRef<HTMLDivElement>(null);
  // The card (or the sent reply) is what the state is about: bring it
  // into the visible conversation once the timeline has laid out.
  useLayoutEffect(() => {
    // Only the conversation's own scroller moves: scrollIntoView would
    // also scroll the page and the panel under the pointer.
    const go = () => {
      const target = sent ? end.current : document.querySelector<HTMLElement>(".vr-app .ah-offer");
      let s = target?.parentElement ?? null;
      while (s && !(s.scrollHeight > s.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      if (!target || !s) return;
      const box = s.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      s.scrollTop = Math.max(0, s.scrollTop + r.bottom - box.bottom + 16);
    };
    go();
    const t = window.setTimeout(go, 120);
    return () => window.clearTimeout(t);
  }, [sent]);
  const items = [
    ...EARLIER.map((t, i) => ({
      id: `e${i}`,
      kind: i % 2 ? "assistant" : "user",
      content: i % 2 ? <AssistantMessage onCopy={noop}><Markdown text={t} /></AssistantMessage> : <UserMessage sourceText={t} onCopy={noop} />,
    })),
    { id: "u1", kind: "user", content: <UserMessage sourceText={c.user} onCopy={noop} /> },
    { id: "a1", kind: "assistant", content: <AssistantMessage onCopy={noop}><Markdown text={c.agent} /></AssistantMessage> },
    { id: "card", kind: "notice", content: card },
    ...(sent
      ? [
          { id: "sent", kind: "user", content: <UserMessage sourceText={sent.text} quote={sentQuote} time={sent.time} onCopy={noop} /> },
          { id: "reply", kind: "assistant", content: <AssistantMessage streamState="complete" onCopy={noop}><Markdown text={c.after} /></AssistantMessage> },
          { id: "end", kind: "notice", content: <div ref={end} /> },
        ]
      : []),
  ];
  return (
    <AppShell
      mobileTitle="Kevätkampanja"
      rail={<OwnerRail />}
      main={
        <ViewSplit open={panelOpen} expanded={false} width={width} min={360} max={900} panel={panel} onResize={(n) => setWidth(n)} onReset={() => setWidth(620)} onShowConversation={closePanel}>
          <ConversationFrame>
            <AgentHeader
              title="Kevätkampanja"
              activityLabel=""
              activityKind="neutral"
              activityAnimated={false}
              controlLabel=""
              workspaceLabel="Markkinointi"
              workspaceHref="/workspaces/markkinointi"
              detailsExpanded={false}
              onToggleDetails={noop}
            />
            <ConversationStream label="Kevätkampanja">
              <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
            </ConversationStream>
            <Composer
              value={draft}
              onChange={setDraft}
              activity="idle"
              selectedWorkingMode="steer"
              onModeChange={noop}
              onSendNow={(t) => onSend(t ?? draft)}
              onSteer={(t) => onSend(t ?? draft)}
              onFollowUp={(t) => onSend(t ?? draft)}
              fieldQuote={fieldQuote}
            />
          </ConversationFrame>
        </ViewSplit>
      }
    />
  );
}

/** Two buttons and a comment, as a Habitat control: the same segmented
 * group for every use; the labels come from the agent, bounded. */
function AnswerButtons({ c, it, ans, set, testid, compact }: { c: Content; it: Item; ans: Ans; set: (id: string, a: A) => void; testid: string; compact?: boolean }) {
  const x = ans[it.id] ?? {};
  return (
    <span className="vr-seg" role={c.single ? "radiogroup" : "group"} aria-label={`Vastaus: ${it.name}`}>
      {c.opts.map((o) => (
        <ControlButton
          key={o.id}
          size="row"
          variant={x.a === o.id ? "primary" : "secondary"}
          data-testid={testid}
          data-item={it.id}
          data-opt={o.id}
          aria-pressed={x.a === o.id}
          aria-label={compact ? `${o.label}: ${it.name}` : undefined}
          title={compact ? o.label : undefined}
          onPress={() => {
            if (c.single) {
              for (const other of c.items) if (other.id !== it.id && ans[other.id]?.a) set(other.id, { ...ans[other.id], a: undefined });
            }
            set(it.id, { ...x, a: x.a === o.id ? undefined : o.id });
          }}
        >
          <Icon name={o.icon} />
          {compact ? null : <span>{o.label}</span>}
        </ControlButton>
      ))}
    </span>
  );
}

/* ---------- 1 Otsakkeen painike ---------- */

/** The agent's own HTML, as the view frame would run it: its own look,
 * its own controls. Habitat sees none of this. */
function AgentView({ c, ans, setA, form, setForm, mode }: { c: Content; ans: Ans; setA: (id: string, a: A) => void; form: Form; setForm: (f: Form) => void; mode: Mode1 }) {
  if (c.kind === "form") {
    const ch = ["Instagram", "TikTok", "Kahvilan ikkuna", "Uutiskirje"];
    return (
      <div className="vr-agent">
        <p className="vr-agent-k">Paahtimo Lumo · kesä 2027</p>
        <h3>Kesäkampanjan brief</h3>
        <label>Tavoite<textarea rows={2} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} /></label>
        <label>Kohderyhmä<input value={form.who} onChange={(e) => setForm({ ...form, who: e.target.value })} /></label>
        <label>Budjetti (€)<input value={form.budget} inputMode="numeric" onChange={(e) => setForm({ ...form, budget: e.target.value })} /></label>
        <fieldset>
          <legend>Kanavat</legend>
          {ch.map((k) => (
            <label key={k} className="vr-agent-check">
              <input type="checkbox" checked={form.ch.includes(k)} onChange={() => setForm({ ...form, ch: form.ch.includes(k) ? form.ch.filter((x) => x !== k) : [...form.ch, k] })} />
              {k}
            </label>
          ))}
        </fieldset>
        <label>Aloituspäivä<input value={form.start} placeholder="pp.kk.vvvv" onChange={(e) => setForm({ ...form, start: e.target.value })} /></label>
      </div>
    );
  }
  return (
    <div className="vr-agent">
      <p className="vr-agent-k">Paahtimo Lumo · arvio</p>
      <h3>{c.title}</h3>
      <p className="vr-agent-count">{answered(c, ans)}/{c.items.length} arvioitu</p>
      <ul className="vr-agent-grid">
        {c.items.map((it) => {
          const x = ans[it.id] ?? {};
          return (
            <li key={it.id} data-a={x.a}>
              <Thumb it={it} />
              <span className="vr-agent-name">{it.name}</span>
              <span className="vr-agent-btns">
                <button type="button" data-agent-ans={`${it.id}:keep`} aria-pressed={x.a === "keep"} onClick={() => setA(it.id, { ...x, a: x.a === "keep" ? undefined : "keep" })}>Pidä</button>
                <button type="button" aria-pressed={x.a === "redo"} onClick={() => setA(it.id, { ...x, a: x.a === "redo" ? undefined : "redo" })}>Uudelleen</button>
              </span>
              <textarea rows={2} placeholder="Kommentti" value={x.c ?? ""} onChange={(e) => setA(it.id, { ...x, c: e.target.value || undefined })} />
            </li>
          );
        })}
      </ul>
      {mode === "none" ? <p className="vr-agent-foot">Tämä näkymä on tehty ennen kuin Habitat osasi hakea vastauksia.</p> : null}
    </div>
  );
}

type Mode1 = "ok" | "none" | "long";
type Note = { tone: "ok" | "warn"; text: string } | null;

function Direction1({ v, set, step }: { v: number; set: SetId; step: number }) {
  const narrow = useNarrow();
  const c = CONTENT[0][set];
  const mode: Mode1 = step === 4 ? "none" : step === 5 ? "long" : "ok";
  const [ans, setAns] = useState<Ans>(PARTIAL[c.kind]);
  const [form, setForm] = useState<Form>(FORM_PARTIAL);
  const [open, setOpen] = useState(step !== 3 && !(step === 2 && narrow));
  const [note, setNote] = useState<Note>(null);
  const first = viewText(c, PARTIAL[c.kind], FORM_PARTIAL);
  const [pulled, setPulled] = useState<string | null>(step === 2 ? first : null);
  const [draft, setDraft] = useState(step === 2 ? `${first}\n\n${addedFor(c)}` : "");
  const [sent, setSent] = useState<Sent | null>(step === 3 ? { text: first, time: "10.42" } : null);
  const setA = (id: string, a: A) => setAns((s) => ({ ...s, [id]: a }));
  const view: ViewSummary = { view_id: `v-${c.kind}`, title: c.title, entry: "index.html", files: c.kind === "form" ? 1 : c.items.length + 1, bytes: c.kind === "form" ? 18_400 : 2_480_000, created_at: "2026-12-17T08:31:00Z" };

  const pull = () => {
    if (mode === "none") {
      setNote({ tone: "warn", text: "Näkymä ei antanut vastauksia. Se ei ehkä osaa: kopioi tarvitsemasi itse tai pyydä agenttia lisäämään näkymään yhteenveto." });
      return;
    }
    const text = mode === "long" ? `${viewText(c, ans, form)}\n${"x".repeat(5_312)}` : viewText(c, ans, form);
    if (text.length > LIMIT) {
      setNote({ tone: "warn", text: `Näkymän vastaukset ovat ${fmtN(5_312)} merkkiä, viestiin mahtuu ${fmtN(LIMIT)}. Habitat ei lyhennä niitä, koska lopusta katoaisi vastauksia. Pyydä agenttia tiivistämään yhteenveto.` });
      return;
    }
    // A second press replaces the text this view put there earlier and
    // keeps whatever the person wrote around it.
    const next = pulled && draft.includes(pulled) ? draft.replace(pulled, text) : draft.trim() ? `${draft.trimEnd()}\n\n${text}` : text;
    setDraft(next);
    setPulled(text);
    setNote({ tone: "ok", text: `Viestikentässä: ${fmtN(text.length)} merkkiä näkymän tekstiä. Mitään ei lähetetty.` });
    if (narrow) setOpen(false);
    window.setTimeout(() => document.querySelector<HTMLTextAreaElement>(".vr-app textarea[aria-label]")?.focus(), 0);
  };
  const send = (t: string) => {
    if (!t.trim()) return;
    setSent({ text: t, time: "10.42" });
    setDraft("");
    setPulled(null);
    setNote(null);
  };
  const header = (
    <ViewHeader
      kind="view"
      title={c.title}
      facts={viewFacts(view).join(factSeparator())}
      expanded={false}
      onToggleExpanded={noop}
      onClose={() => setOpen(false)}
      actions={
        <>
          <ControlButton
            size="row"
            variant="secondary"
            className="vr-pull"
            data-testid="view-answers"
            aria-label="Vie vastaukset viestiin"
            title="Hakee näkymän vastaukset viestikenttään. Mitään ei lähetetä."
            onPress={pull}
          >
            <Icon name="reply" />
            <span className="vr-pull-label">Vie vastaukset viestiin</span>
          </ControlButton>
          <OfferActions label={c.title} onTab={noop} download={viewDownload(view)} />
        </>
      }
    />
  );
  const panel = open ? (
    <section className="ah-view-pane" aria-label={c.title} data-testid="view-panel">
      {header}
      {note ? (
        <p className="vr-note" data-tone={note.tone} role="status">
          <Icon name={note.tone === "ok" ? "check" : "info"} />
          <span>{note.text}</span>
        </p>
      ) : null}
      <div className="ah-view-frame vr-frame">
        <AgentView c={c} ans={ans} setA={setA} form={form} setForm={setForm} mode={mode} />
      </div>
      <p className="ah-view-note">Sisältö on erillään Habitatista eikä pääse verkkoon.</p>
    </section>
  ) : null;
  const quote = pulled && draft.includes(pulled) ? (
    <>
      <ComposerQuote excerpt="" heading="Vastaukset näkymästä" offer={{ kind: "view", title: c.title }} onJump={() => setOpen(true)} onRemove={() => setPulled(null)} />
      <p className="vr-prov" data-testid="view-text-note">
        <Icon name="info" />
        <span>Teksti tuli näkymästä, jonka agentti kirjoitti. Lue se ennen lähettämistä · {fmtN(draft.length)}/{fmtN(LIMIT)}</span>
      </p>
    </>
  ) : undefined;
  return (
    <Scene
      v={v}
      c={c}
      card={
        <div className="ah-offer-row">
          <ViewOfferCard
            view={view}
            open={open}
            onToggle={() => setOpen((o) => !o)}
            onOpenTab={noop}
            reply={<OfferReplyButton title={c.title} active={false} onReply={noop} />}
          />
        </div>
      }
      panel={panel}
      panelOpen={open}
      closePanel={() => setOpen(false)}
      draft={draft}
      setDraft={setDraft}
      fieldQuote={quote}
      onSend={send}
      sent={sent}
      sentQuote={<SentQuote entryKey="card" excerpt="" offer={{ kind: "view", title: c.title }} />}
    />
  );
}

/* ---------- 2 Habitat piirtää ---------- */

function ReviewGrid({ c, ans, setA, comment, setComment, taken, onTake, sentAt }: {
  c: Content; ans: Ans; setA: (id: string, a: A) => void; comment: string | null; setComment: (id: string | null) => void;
  taken: string | null; onTake: () => void; sentAt: string | null;
}) {
  const n = answered(c, ans);
  return (
    <div className="vr-review" data-kind={c.kind}>
      <div className="vr-review-scroll">
        <p className="vr-ask">
          <span className="vr-ask-k">Agentti kysyy</span>
          {c.ask}
        </p>
        <ul className="vr-grid" data-kind={c.kind}>
          {c.items.map((it) => {
            const x = ans[it.id] ?? {};
            const editing = comment === it.id || !!x.c;
            return (
              <li key={it.id} className="vr-tile" data-answer={x.a}>
                <Thumb it={it} />
                <span className="vr-tile-text">
                  <span className="vr-tile-name">{it.name}</span>
                  {it.line ? <span className="ah-offer-facts">{it.line}</span> : null}
                </span>
                <span className="vr-tile-ctl">
                  <AnswerButtons c={c} it={it} ans={ans} set={setA} testid="review-ans" />
                  <ControlButton
                    size="row"
                    variant="quiet"
                    data-testid="review-comment"
                    data-item={it.id}
                    aria-label={`Kommentti: ${it.name}`}
                    title="Kommentti"
                    aria-expanded={editing}
                    onPress={() => setComment(comment === it.id ? null : it.id)}
                  >
                    <Icon name="message" />
                  </ControlButton>
                </span>
                {editing ? (
                  <textarea
                    className="vr-comment"
                    rows={2}
                    aria-label={`Kommentti: ${it.name}`}
                    placeholder="Kommentti agentille"
                    maxLength={280}
                    value={x.c ?? ""}
                    onChange={(e) => setA(it.id, { ...x, c: e.target.value || undefined })}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="vr-made">Habitat piirsi tämän agentin antamista tiedostoista ja vaihtoehdoista. Vastaukset ovat vain tässä selaimessa, kunnes lähetät ne viestinä.</p>
      </div>
      <div className="vr-take">
        <span className="vr-take-count" role="status">
          <b>{n}/{c.items.length}</b> vastattu
          {sentAt ? ` · lähetetty klo ${sentAt}` : taken ? " · viestikentässä" : ""}
        </span>
        <ControlButton size="row" variant="primary" data-testid="review-take" isDisabled={n === 0} onPress={onTake}>
          <Icon name="reply" />
          <span>{taken ? "Päivitä viestiin" : "Vie vastaukset viestiin"}</span>
        </ControlButton>
      </div>
    </div>
  );
}

function Direction2({ v, set, step }: { v: number; set: SetId; step: number }) {
  const narrow = useNarrow();
  const c = CONTENT[1][set];
  const invalid = step === 4;
  const [ans, setAns] = useState<Ans>(PARTIAL[c.kind]);
  const first = habitatText(c, PARTIAL[c.kind]);
  const [open, setOpen] = useState(!invalid && step !== 3 && !(step === 2 && narrow));
  const [comment, setComment] = useState<string | null>(null);
  const [taken, setTaken] = useState<string | null>(step === 2 ? first : null);
  const [draft, setDraft] = useState(step === 2 ? `${first}\n\n${addedFor(c)}` : "");
  const [sent, setSent] = useState<Sent | null>(step === 3 ? { text: first, time: "10.42" } : null);
  const setA = (id: string, a: A) => setAns((s) => ({ ...s, [id]: a }));
  const take = () => {
    const text = habitatText(c, ans);
    setDraft((d) => (taken && d.includes(taken) ? d.replace(taken, text) : d.trim() ? `${d.trimEnd()}\n\n${text}` : text));
    setTaken(text);
    if (narrow) setOpen(false);
    window.setTimeout(() => document.querySelector<HTMLTextAreaElement>(".vr-app textarea[aria-label]")?.focus(), 0);
  };
  const send = (t: string) => {
    if (!t.trim()) return;
    setSent({ text: t, time: "10.42" });
    setDraft("");
    setTaken(null);
  };
  const n = answered(c, ans);
  const facts = invalid ? ["14 tiedostoa"] : [c.facts.split(" · ")[0], "arvioitava", `${n}/${c.items.length} vastattu`];
  const card = (
    <div className="ah-offer-row">
      <OfferCard
        data-testid="review-offer"
        aria-label={`Arvioitava: ${c.title}`}
        kind={c.kind === "approval" ? "pdf" : "folder"}
        title={c.title}
        facts={facts}
        open={open}
        onToggle={invalid ? undefined : () => setOpen((o) => !o)}
        reply={invalid ? undefined : <OfferReplyButton title={c.title} active={false} onReply={noop} />}
        media={
          invalid ? null : (
            <span className="ah-file-offer-strip vr-strip">
              {c.items.map((it) => (
                <span key={it.id} data-answer={ans[it.id]?.a}>
                  <Thumb it={it} />
                </span>
              ))}
            </span>
          )
        }
        status={
          invalid ? (
            <span className="ah-offer-facts vr-refused" role="status" data-testid="review-refused">
              <Icon name="warning" /> Arviota ei voi näyttää: siinä on 14 tiedostoa, Habitat näyttää enintään 12. Agentti voi jakaa sen kahteen.
            </span>
          ) : null
        }
      />
    </div>
  );
  const panel = open ? (
    <section className="ah-view-pane vr-pane" aria-label={c.title} data-testid="review-panel">
      <ViewHeader
        kind={c.kind === "approval" ? "pdf" : "folder"}
        title={c.title}
        facts={[c.facts, "Habitat näyttää"].join(factSeparator())}
        expanded={false}
        onToggleExpanded={noop}
        onClose={() => setOpen(false)}
        actions={<OfferActions label={c.title} onTab={noop} download={{ href: "#", name: "kevat.zip", label: "Lataa" }} />}
      />
      <ReviewGrid c={c} ans={ans} setA={setA} comment={comment} setComment={setComment} taken={taken && draft.includes(taken) ? taken : null} onTake={take} sentAt={sent && !taken ? sent.time : null} />
    </section>
  ) : null;
  const quote = taken && draft.includes(taken) ? (
    <ComposerQuote excerpt="" heading={c.kind === "approval" ? "Vastaukset hyväksyntään" : "Vastaukset arvioon"} offer={{ kind: "files", title: c.title }} onJump={() => setOpen(true)} onRemove={() => setTaken(null)} />
  ) : undefined;
  return (
    <Scene
      v={v}
      c={c}
      card={card}
      panel={panel}
      panelOpen={open}
      closePanel={() => setOpen(false)}
      draft={draft}
      setDraft={setDraft}
      fieldQuote={quote}
      onSend={send}
      sent={sent}
      sentQuote={<SentQuote entryKey="card" excerpt="" offer={{ kind: "files", title: c.title }} />}
    />
  );
}

/* ---------- 3 Kortin rivit ---------- */

function Direction3({ v, set, step }: { v: number; set: SetId; step: number }) {
  const c = CONTENT[2][set];
  const start = step === 3 ? {} : step === 2 && c.kind === "images" ? (({ k01: _, ...rest }) => rest)(PARTIAL[c.kind]) : PARTIAL[c.kind];
  const [ans, setAns] = useState<Ans>(start);
  const [sentAns, setSentAns] = useState<Ans>(step === 3 ? PARTIAL[c.kind] : {});
  const [comment, setComment] = useState<string | null>(null);
  const [draft, setDraft] = useState(step === 2 ? addedFor(c) : "");
  const [sent, setSent] = useState<Sent | null>(step === 3 ? { text: habitatText(c, PARTIAL[c.kind]), time: "10.42" } : null);
  const setA = (id: string, a: A) => setAns((s) => ({ ...s, [id]: a }));
  const n = answered(c, ans);
  const send = (t: string) => {
    if (!t.trim() && !n) return;
    const text = [n ? habitatText(c, ans) : "", t.trim()].filter(Boolean).join("\n\n");
    setSent({ text, time: "10.42" });
    setSentAns(ans);
    setAns({});
    setDraft("");
    setComment(null);
  };
  const lines = c.items.filter((i) => ans[i.id]?.a || ans[i.id]?.c);
  const card = (
    <div className="ah-offer-row">
      <OfferCard
        data-testid="file-offer"
        aria-label={`Tiedostot: ${c.title}`}
        kind={c.kind === "choice" ? "svg" : "folder"}
        title={c.title}
        facts={[c.facts]}
        reply={<OfferReplyButton title={c.title} active={false} onReply={noop} />}
        media={
          <span className="vr-cardrows" data-kind={c.kind}>
            <span className="vr-cardrows-ask">{c.ask}</span>
            <ul className="vr-cardgrid" data-kind={c.kind}>
              {c.items.map((it) => {
                const x = ans[it.id] ?? {};
                const was = sentAns[it.id];
                return (
                  <li key={it.id} className="vr-ctile" data-answer={x.a}>
                    <Thumb it={it} />
                    <span className="vr-ctile-name" title={it.name}>{c.single ? it.alt : it.name}</span>
                    <span className="vr-ctile-ctl">
                      <AnswerButtons c={c} it={it} ans={ans} set={setA} testid="card-ans" compact={!c.single} />
                      <ControlButton
                        size="row"
                        variant={x.c ? "secondary" : "quiet"}
                        data-testid="card-comment"
                        data-item={it.id}
                        aria-label={`Kommentti: ${it.name}`}
                        title={x.c ? `Kommentti: ${x.c}` : "Kommentti"}
                        aria-expanded={comment === it.id}
                        onPress={() => setComment(comment === it.id ? null : it.id)}
                      >
                        <Icon name="message" />
                      </ControlButton>
                    </span>
                    {was && (was.a || was.c) && !x.a && !x.c ? (
                      <span className="vr-ctile-was">Lähetetty: {opt(c, was.a)?.verb ?? "kommentti"}</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {comment ? (
              <label className="vr-cardcomment">
                <span>Kommentti: <code>{c.items.find((i) => i.id === comment)?.name}</code></span>
                <span className="vr-cardcomment-row">
                  <input
                    autoFocus
                    maxLength={280}
                    placeholder="Mitä agentin pitäisi tietää?"
                    value={ans[comment]?.c ?? ""}
                    onChange={(e) => setA(comment, { ...ans[comment], c: e.target.value || undefined })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "Escape") setComment(null);
                    }}
                  />
                  <ControlButton size="row" variant="secondary" onPress={() => setComment(null)}>Valmis</ControlButton>
                </span>
              </label>
            ) : null}
          </span>
        }
      />
    </div>
  );
  const quote = lines.length ? (
    <Surface level="sunken" pad="row" className="ah-reply-quote vr-answers" data-testid="answers-quote" role="group" aria-label={`Vastaukset: ${c.title}`}>
      <div className="ah-reply-quote-head">
        <Icon name="reply" />
        <span>{c.single ? "Valinta" : `Vastaukset ${n}/${c.items.length}`} · {c.title}</span>
        <span className="ah-reply-quote-tools">
          {/* The production send button needs text in the field; answers
              alone are a message too, so the quote offers its own send
              while the field is empty. */}
          {draft.trim() ? null : (
            <ControlButton data-testid="answers-send" variant="primary" size="row" onPress={() => send("")}>
              Lähetä vastaukset
            </ControlButton>
          )}
          <ControlButton data-testid="answers-clear" aria-label="Poista kaikki vastaukset" variant="quiet" size="row" presentation="messageIcon" onPress={() => setAns({})}>
            <Icon name="cross" />
          </ControlButton>
        </span>
      </div>
      <ul className="vr-answer-list">
        {lines.map((it) => {
          const x = ans[it.id];
          return (
            <li key={it.id}>
              <code>{it.name}</code>
              <span className="vr-answer-what">
                {opt(c, x.a)?.verb ?? "kommentti"}
                {x.c ? <q>{x.c}</q> : null}
              </span>
              <ControlButton data-testid="answer-drop" data-item={it.id} aria-label={`Poista vastaus: ${it.name}`} variant="quiet" size="row" presentation="messageIcon" onPress={() => setA(it.id, {})}>
                <Icon name="cross" />
              </ControlButton>
            </li>
          );
        })}
      </ul>
    </Surface>
  ) : undefined;
  return (
    <Scene
      v={v}
      c={c}
      card={card}
      panel={null}
      panelOpen={false}
      closePanel={noop}
      draft={draft}
      setDraft={setDraft}
      fieldQuote={quote}
      onSend={(t) => send(t)}
      sent={sent}
      sentQuote={<SentQuote entryKey="card" excerpt="" offer={{ kind: "files", title: c.title }} />}
    />
  );
}

/* ---------- The page ---------- */

const STEPS = ["Osittain vastattu", "Viestikentässä, muokattu", "Lähetetty"];
const EXTRA: Record<number, string[]> = { 0: ["Näkymällä ei yhteenvetoa", "Yli pituusrajan"], 1: ["Agentin tiedot eivät kelpaa"], 2: [] };
const SETS: [SetId, string][] = [["kuvat", "8 kuvaa"], ["leikkeet", "3 leikettä"], ["muu", "Muu käyttö"]];
const OTHER = ["lomake", "hyväksyntä", "valinta"];

function App({ v }: { v: number }) {
  const [step, setStep] = useState(1);
  const [set, setSet] = useState<SetId>("kuvat");
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const f = () => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const pickTheme = (t: string) => {
    document.documentElement.dataset.theme = t;
    setTheme(t);
  };
  const steps = [...STEPS, ...EXTRA[v]];
  const D = [Direction1, Direction2, Direction3][v];
  return (
    <MemoryRouter initialEntries={["/c/a-kevat"]}>
      <StatusBellProvider items={[]}>
        <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
          <p className="lab-axis"><b>{names[v]}</b> · {axes[v]} Muu käyttö: {OTHER[v]}.</p>
          <div className="lab-row">
            {SETS.map(([id, l]) => (
              <button key={id} id={`set-${id}`} type="button" aria-pressed={set === id} onClick={() => setSet(id)}>{id === "muu" ? `${l}: ${OTHER[v]}` : l}</button>
            ))}
            <span className="lab-sep" />
            {steps.map((s, i) => (
              <button key={s} id={`step-${i + 1}`} type="button" aria-pressed={step === i + 1} onClick={() => setStep(i + 1)}>{i + 1} {s}</button>
            ))}
            <span className="lab-sep" />
            {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
              <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => pickTheme(t)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="vr-app" data-direction={v + 1}>
          <D key={`${set}-${step}`} v={v} set={set} step={step} />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = names.map((_, v) => () => <App key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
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
void React;
