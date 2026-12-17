import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../lib/picker.css";
import "../../../../web/src/components/ReplyQuote.css";
import "./round.css";

export const title = "Avoimet kysymykset 3 · Oikea paneeli";
// One story in every direction: open the questions, a direct yes, jump to
// the asking message, a quoted answer the agent closes, a view opened into
// the panel, a worker's question arriving beside the view, the questions of
// another conversation, back again, a live blocking question, everything set
// aside, Palauta, none left, Alkuun. The selectors differ only where the
// direction's own controls differ.
export const check = {
  ready: "#rail-yours",
  clicks: [
    [
      "#qchip",
      "#q-teenko-yes",
      "#q-paiva-jump",
      "#qchip",
      "#q-paiva-quote",
      "#send",
      "#open-view",
      "#s-worker",
      "#s-obsolete",
      "#tab-q",
      "#q-termi-quote",
      "#send",
      "#qchip",
      "#scope-all",
      "#q-muutto-yes",
      "#q-korko-go",
      "#q-korko-quote",
      "#send",
      "#row-kevat",
      "#s-live",
      "#qchip",
      "#live-yes",
      "#q-budjetti-notnow",
      "#q-tilaajat-notnow",
      "#restore",
      "#s-zero",
      "#reset",
    ],
    [
      "#qchip",
      "#q-teenko-yes",
      "#q-paiva-jump",
      "#qchip",
      "#q-paiva-quote",
      "#send",
      "#open-view",
      "#s-worker",
      "#s-obsolete",
      "#slot-questions",
      "#q-termi-quote",
      "#send",
      "#qchip",
      "#elsewhere-laina",
      "#q-korko-quote",
      "#send",
      "#row-kevat",
      "#s-live",
      "#live-yes",
      "#q-budjetti-notnow",
      "#q-tilaajat-notnow",
      "#slot-questions",
      "#restore",
      "#s-zero",
      "#reset",
    ],
    [
      "#qchip",
      "#q-teenko-yes",
      "#q-paiva-jump",
      "#qchip",
      "#q-paiva-quote",
      "#send",
      "#open-view",
      "#s-worker",
      "#s-obsolete",
      "#strip-toggle",
      "#q-termi-quote",
      "#send",
      "#qchip",
      "#elsewhere-laina",
      "#q-korko-quote",
      "#send",
      "#row-kevat",
      "#s-live",
      "#live-yes",
      "#strip-toggle",
      "#q-budjetti-notnow",
      "#q-tilaajat-notnow",
      "#restore",
      "#s-zero",
      "#reset",
    ],
  ],
};
document.documentElement.dataset.theme = initialTheme([
  "light",
  "dark",
  "contrast",
]);
const names = ["Välilehti", "Oletus", "Kaistale"];
const descriptions = [
  "Kysymykset ovat paneelin yksi kohde näkymän ja editorin rinnalla; sinä avaat sen, välilehdet vaihtavat.",
  "Paneeli avautuu itse kysymyksiin, kun keskustelu on Sinun vuorosi; näkymä syrjäyttää ne ja Takaisin-rivi tuo ne takaisin.",
  "Kysymykset ovat yhden rivin kaistale paneelin yläreunassa; se pysyy minkä tahansa näkymän päällä ja avautuu listaksi.",
];
const param = Number(new URLSearchParams(location.search).get("v")) - 1;
const phone = () => matchMedia("(max-width: 760px)").matches;

function Picker({
  index,
  select,
}: {
  index: number;
  select: (n: number) => void;
}) {
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const picker = nav.current!;
    const highlight = picker.querySelector<HTMLElement>(
      ".proto-picker-highlight",
    )!;
    function move() {
      const target = picker.querySelector<HTMLElement>("[data-active]")!;
      highlight.style.width = `${target.offsetWidth}px`;
      highlight.style.transform = `translateX(${target.offsetLeft}px)`;
    }
    function keys(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ||
        el.isContentEditable
      )
        return;
      if (/^[123]$/.test(e.key)) select(Number(e.key) - 1);
      if (e.key === "ArrowRight") select((index + 1) % 3);
      if (e.key === "ArrowLeft") select((index + 2) % 3);
      if (e.key.toLowerCase() === "r")
        document.getElementById("reset")?.click();
    }
    move();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => picker.setAttribute("data-ready", "")),
    );
    window.addEventListener("resize", move);
    document.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("resize", move);
      document.removeEventListener("keydown", keys);
    };
  }, [index]);
  return (
    <nav className="proto-picker" ref={nav} aria-label="Prototype variants">
      <span className="proto-picker-highlight" aria-hidden="true" />
      {names.map((name, i) => (
        <button
          key={name}
          className="proto-picker-item"
          data-active={index === i ? "" : undefined}
          aria-current={index === i ? "true" : undefined}
          onClick={() => select(i)}
        >
          {name}
        </button>
      ))}
    </nav>
  );
}

// ---- Model -----------------------------------------------------------------

type Convo = "kevat" | "laina" | "muutto";
const convoName: Record<Convo, string> = {
  kevat: "Kevätjulkaisu",
  laina: "Asuntolainan vertailu",
  muutto: "Muutto Tampereelle",
};
const convoWs: Record<Convo, string> = {
  kevat: "julkaisut",
  laina: "talous",
  muutto: "koti",
};

// "sent": the person answered with a quoted message and the agent has not
// closed the question yet. The host never closes it on the person's behalf.
type State = "open" | "sent" | "answered" | "aside" | "obsolete";
type Source = "reply" | "worker" | "live";
type Q = {
  id: string;
  convo: Convo;
  source: Source;
  weight: "nopea" | "päätös" | "ulos";
  text: string;
  detail?: string;
  options?: string[];
  yesno?: boolean;
  sample?: string;
  state: State;
  outcome?: string;
  asked: string;
  time: string;
  fresh?: boolean; // arrived while the person was looking at something else
};

const initialQuestions = (): Q[] => [
  {
    id: "teenko",
    convo: "kevat",
    source: "reply",
    weight: "nopea",
    text: "Teenkö saman muutoksen englanninkieliseen ohjeeseen?",
    yesno: true,
    state: "open",
    asked: "k2",
    time: "10.09",
  },
  {
    id: "paiva",
    convo: "kevat",
    source: "reply",
    weight: "päätös",
    text: "Kumpi julkaisupäivä?",
    detail: "Torstaina tuki on paikalla koko päivän, tiistaina vain aamupäivän.",
    options: ["Ti 12.1.", "To 14.1."],
    sample: "Torstai käy.",
    state: "open",
    asked: "k2",
    time: "10.09",
  },
  {
    id: "tilaajat",
    convo: "kevat",
    source: "reply",
    weight: "ulos",
    text: "Saako ilmoituksen lähettää Tilaajat-listalle?",
    detail: "412 vastaanottajaa. Lähetystä ei voi perua.",
    sample: "Näytä teksti ensin, lähetetään sitten julkaisupäivänä.",
    state: "open",
    asked: "k2",
    time: "10.09",
  },
  {
    id: "budjetti",
    convo: "kevat",
    source: "reply",
    weight: "päätös",
    text: "Paljonko käännöksiin saa käyttää?",
    sample: "Enintään 300 €.",
    state: "open",
    asked: "k2",
    time: "10.09",
  },
  {
    id: "odota",
    convo: "kevat",
    source: "reply",
    weight: "nopea",
    text: "Odotetaanko käännöstarkistusta ennen ohjeen julkaisua?",
    yesno: true,
    state: "open",
    asked: "k3",
    time: "10.31",
  },
  {
    id: "korko",
    convo: "laina",
    source: "reply",
    weight: "päätös",
    text: "Vertaanko vain kiinteää korkoa vai myös viitekorkoa?",
    options: ["vain kiinteä", "myös 12 kk euribor"],
    sample: "Vertaa myös 12 kk euriboria.",
    state: "open",
    asked: "l2",
    time: "eilen",
  },
  {
    id: "muutto",
    convo: "muutto",
    source: "reply",
    weight: "ulos",
    text: "Lähetänkö muuttoilmoituksen Postille jo nyt?",
    yesno: true,
    state: "open",
    asked: "t2",
    time: "9.40",
  },
];

const workerQuestion = (time: string): Q => ({
  id: "termi",
  convo: "kevat",
  source: "worker",
  weight: "nopea",
  text: "Kirjoitetaanko ohjeeseen ”sivutyö” vai ”spinoff”?",
  detail: "Worker kaannos-tarkistus kysyy pääagentin kautta.",
  options: ["sivutyö", "spinoff"],
  sample: "spinoff, sana on jo käyttöliittymässä.",
  state: "open",
  asked: "k5",
  time,
});

const liveQuestion = (time: string): Q => ({
  id: "live",
  convo: "kevat",
  source: "live",
  weight: "ulos",
  text: "Saanko poistaa vanhan julkaisuhaaran release/2026-10?",
  detail: "Pi on pysähtynyt odottamaan vastausta.",
  yesno: true,
  state: "open",
  asked: "k6",
  time,
});

const closing: Record<string, (left: number) => string> = {
  paiva: (left) => `Julkaisu on torstaina 14.1. ${left} auki.`,
  tilaajat: () =>
    "Näytän ilmoituksen tekstin ennen lähetystä ja lähetän sen julkaisupäivänä.",
  budjetti: () => "Käännöksiin enintään 300 €. Pyydän tarjouksen sen mukaan.",
  termi: () =>
    "Ohjeeseen tulee ”spinoff”. Välitin vastauksen workerille kaannos-tarkistus.",
  korko: () =>
    "Lasken molemmat: kiinteän koron ja 12 kk euriborin. Taulukko päivittyy, kun pankkien marginaalit on haettu.",
};
const closedOutcome: Record<string, string> = {
  paiva: "To 14.1.",
  tilaajat: "teksti ensin, lähetys julkaisupäivänä",
  budjetti: "enintään 300 €",
  termi: "spinoff",
  korko: "myös 12 kk euribor",
};

type Msg = {
  id: string;
  who: "you" | "pi" | "note" | "closed";
  time: string;
  text: ReactNode;
  quote?: Q;
  view?: boolean;
};

const initialMessages = (): Record<Convo, Msg[]> => ({
  kevat: [
    {
      id: "k1",
      who: "you",
      time: "10.02",
      text: "Valmistele kevätjulkaisu: muutosloki, ohje ja ilmoitus tilaajille. Aja käännöstarkistus workerilla.",
    },
    {
      id: "k2",
      who: "pi",
      time: "10.09",
      text: (
        <>
          Muutosloki ja ohjeen luonnos ovat valmiina. Käännöstarkistus on
          käynnissä workerissa <code>kaannos-tarkistus</code>. Jatkaakseni
          tarvitsen sinulta neljä asiaa.
        </>
      ),
    },
    {
      id: "k3",
      who: "pi",
      time: "10.31",
      text: "Käännöstarkistus on noin puolivälissä. Kokosin muutoslokin näkymäksi, niin näet sen kokonaan. Yksi uusi asia:",
      view: true,
    },
  ],
  laina: [
    {
      id: "l1",
      who: "you",
      time: "eilen",
      text: "Vertaile kolmen pankin tarjoukset 180 000 euron lainalle, 25 vuotta.",
    },
    {
      id: "l2",
      who: "pi",
      time: "eilen",
      text: "Kokosin tarjoukset taulukkoon. Ennen kokonaiskustannuksia tarvitsen yhden tiedon.",
    },
  ],
  muutto: [
    {
      id: "t1",
      who: "you",
      time: "9.31",
      text: "Tee muuttoon liittyvät ilmoitukset valmiiksi, muutto on 1.2.",
    },
    {
      id: "t2",
      who: "pi",
      time: "9.40",
      text: "Täytin ilmoitukset Postille, sähköyhtiölle ja kotivakuutukseen. Ne ovat lähetystä vaille valmiit.",
    },
  ],
});

const weightLabel = { nopea: "Nopea", päätös: "Päätös", ulos: "Lähtee ulos" };
const isOpen = (q: Q) => q.state === "open";
const listed = (q: Q) =>
  q.state === "open" || q.state === "sent" || q.state === "aside";
const liveFirst = (a: Q, b: Q) =>
  Number(b.source === "live") - Number(a.source === "live");
const plural = (n: number) => (n === 1 ? "kysymys" : "kysymystä");

/** Per conversation, as the panel's memory is per conversation today: what
 * is open in the panel, what is in front, and whether the person closed the
 * questions here. `hidden` is the phone's "Keskustelu": the sheet steps
 * aside without forgetting what it showed. */
type Side = {
  view: boolean;
  front: "q" | "view";
  asked: boolean; // the person asked for the questions (chip, row, jump back)
  closedQ: boolean; // Oletus: the person closed the self-opened questions
  hidden: boolean;
  strip: boolean; // Kaistale: list unfolded over the view
};
const blankSide = (): Side => ({
  view: false,
  front: "q",
  asked: false,
  closedQ: false,
  hidden: false,
  strip: false,
});
const initialSides = (): Record<Convo, Side> => ({
  kevat: blankSide(),
  laina: blankSide(),
  muutto: blankSide(),
});

// ---- Pieces ----------------------------------------------------------------

function Mark({ q }: { q: Q }) {
  const [cls, sign] =
    q.state === "answered"
      ? ["done", "✓"]
      : q.state === "sent"
        ? ["sent", "…"]
        : q.state === "obsolete"
          ? ["stale", "–"]
          : q.state === "aside"
            ? ["aside", "·"]
            : [`open ${q.source}`, q.source === "live" ? "!" : "?"];
  return (
    <span className={`qmark ${cls}`} aria-hidden="true">
      {sign}
    </span>
  );
}

function stateWord(q: Q) {
  if (q.state === "answered") return "Pi sulki";
  if (q.state === "sent") return "Vastasit · Pi kirjaa";
  if (q.state === "obsolete") return "Ei enää ajankohtainen";
  if (q.state === "aside") return "Ei nyt";
  if (q.source === "live") return "Pysäyttää työn";
  return weightLabel[q.weight];
}

function sourceWord(q: Q) {
  return q.source === "worker"
    ? "kaannos-tarkistus pääagentin kautta"
    : q.source === "live"
      ? `Pi kysyy nyt · ${q.time}`
      : `Pi kysyi ${q.time}`;
}

type Acts = {
  yes: (q: Q, a: "Kyllä" | "Ei") => void;
  quote: (q: Q) => void;
  notNow: (q: Q) => void;
  jump: (q: Q) => void;
  quoting: string | null;
  here: Convo;
};

/** Kyllä/Ei only for a plain yes/no question; the reply-to-message quote for
 * everything; Näytä viestissä jumps to where it was asked; Ei nyt for all but
 * the live question. A question of another conversation offers Siirry
 * instead of the jump, since it leaves this conversation. */
function Actions({ q, acts }: { q: Q; acts: Acts }) {
  if (q.state === "sent")
    return (
      <p className="pending">
        <span className="spinner" aria-hidden="true" /> Vastasit viestissä. Pi
        sulkee kysymyksen, kun on kirjannut vastauksen.
      </p>
    );
  if (!isOpen(q)) return null;
  const prefix = q.source === "live" ? "live" : `q-${q.id}`;
  const away = q.convo !== acts.here;
  return (
    <div className="answer">
      {q.yesno && (
        <>
          <button
            id={`${prefix}-yes`}
            className="primary"
            onClick={() => acts.yes(q, "Kyllä")}
          >
            Kyllä
          </button>
          <button id={`${prefix}-no`} onClick={() => acts.yes(q, "Ei")}>
            Ei
          </button>
        </>
      )}
      {!away && (
        <button
          id={`${prefix}-quote`}
          className={`quote ${q.yesno ? "icon" : ""}`}
          aria-pressed={acts.quoting === q.id}
          aria-label={`Vastaa viestillä: ${q.text}`}
          title="Vastaa viestillä"
          onClick={() => acts.quote(q)}
        >
          <Icon name="reply" aria-hidden="true" />
          {!q.yesno && <span>Vastaa</span>}
        </button>
      )}
      <button
        id={away ? `${prefix}-go` : `${prefix}-jump`}
        className="quiet jump"
        onClick={() => acts.jump(q)}
      >
        {away ? "Siirry" : "Näytä viestissä"}
      </button>
      {q.source !== "live" && (
        <button
          id={`${prefix}-notnow`}
          className="quiet"
          onClick={() => acts.notNow(q)}
        >
          Ei nyt
        </button>
      )}
    </div>
  );
}

function Options({ q }: { q: Q }) {
  if (!q.options || !isOpen(q)) return null;
  return (
    <p className="options">
      Vaihtoehdot:{" "}
      {q.options.map((o, i) => (
        <span key={o}>
          {i > 0 && " · "}
          <b>{o}</b>
        </span>
      ))}
    </p>
  );
}

function Card({ q, acts }: { q: Q; acts: Acts }) {
  return (
    <div
      className="qcard"
      data-state={q.state}
      data-live={q.source === "live" || undefined}
      data-fresh={q.fresh || undefined}
    >
      <div className="qhead">
        <Mark q={q} />
        <span className={`tag ${q.weight}`}>{stateWord(q)}</span>
        <span className="source">{sourceWord(q)}</span>
      </div>
      <p className="qtext">{q.text}</p>
      {q.detail && isOpen(q) && <p className="detail">{q.detail}</p>}
      <Options q={q} />
      <Actions q={q} acts={acts} />
    </div>
  );
}

function AsideLine({ aside, restore }: { aside: Q[]; restore: () => void }) {
  if (!aside.length) return null;
  return (
    <p className="asideline">
      <span className="qmark aside" aria-hidden="true">
        ·
      </span>
      {aside.length} sivussa
      <button id="restore" className="link" onClick={restore}>
        Palauta
      </button>
    </p>
  );
}

function Settled({ qs }: { qs: Q[] }) {
  const settled = qs.filter(
    (q) => q.state === "answered" || q.state === "obsolete",
  );
  if (!settled.length) return null;
  return (
    <details className="pgroup">
      <summary>Käsitellyt ({settled.length})</summary>
      {settled.map((q) => (
        <p key={q.id} className="settled">
          <Mark q={q} /> <span>{q.text}</span>
          <span className="outcome">
            {q.state === "obsolete"
              ? "Ei enää ajankohtainen"
              : `→ ${q.outcome}`}
          </span>
        </p>
      ))}
    </details>
  );
}

/** This conversation's questions: open (live first), sent, set aside, and
 * the settled ones folded. Shared by all three directions. */
function QuestionList({
  mine,
  acts,
  restore,
}: {
  mine: Q[];
  acts: Acts;
  restore: () => void;
}) {
  const open = mine.filter(isOpen).sort(liveFirst);
  const sent = mine.filter((q) => q.state === "sent");
  const aside = mine.filter((q) => q.state === "aside");
  return (
    <div className="qlist-body">
      {[...open, ...sent].map((q) => (
        <Card key={q.id} q={q} acts={acts} />
      ))}
      {!open.length && !sent.length && (
        <p className="muted empty-q">Mikään ei odota sinua tässä keskustelussa.</p>
      )}
      <AsideLine aside={aside} restore={restore} />
      <Settled qs={mine} />
    </div>
  );
}

/** Other conversations that wait for the person: a line each, which moves
 * there. */
function Elsewhere({
  qs,
  here,
  go,
}: {
  qs: Q[];
  here: Convo;
  go: (c: Convo) => void;
}) {
  const others = (Object.keys(convoName) as Convo[]).filter(
    (c) => c !== here && qs.some((q) => q.convo === c && isOpen(q)),
  );
  if (!others.length) return null;
  return (
    <section className="elsewhere" aria-label="Muualla odottaa sinua">
      <h3>Muualla odottaa sinua</h3>
      {others.map((c) => {
        const open = qs.filter((q) => q.convo === c && isOpen(q));
        return (
          <button key={c} id={`elsewhere-${c}`} onClick={() => go(c)}>
            <span className="rdot yours" aria-hidden="true" />
            <span className="ename">
              <b>{convoName[c]}</b>
              <span>{open[0].text}</span>
            </span>
            <span className="ecount">{open.length}</span>
          </button>
        );
      })}
    </section>
  );
}

/** The questions chip, as in round 2: a quiet pill whose glyph carries the
 * state and whose value is the count. */
function QChip({
  open,
  aside,
  live,
  pressed,
  onPress,
}: {
  open: number;
  aside: number;
  live: boolean;
  pressed: boolean;
  onPress: () => void;
}) {
  const state = live ? "live" : open ? "open" : aside ? "aside" : "none";
  const label = live
    ? `Pi odottaa vastausta. Avoimia kysymyksiä ${open}`
    : open
      ? `Avoimia kysymyksiä ${open}${aside ? `, ${aside} sivussa` : ""}`
      : aside
        ? `Ei avoimia kysymyksiä, ${aside} sivussa`
        : "Ei avoimia kysymyksiä";
  return (
    <button
      id="qchip"
      className="qchip"
      data-state={state}
      aria-pressed={pressed}
      aria-label={`${label}. Näytä kysymykset`}
      title={label}
      onClick={onPress}
    >
      <span className="qglyph" aria-hidden="true">
        {state === "live" ? "!" : "?"}
      </span>
      <span className="qval">
        {open > 0 ? open : aside > 0 ? `${aside} sivussa` : "0"}
      </span>
    </button>
  );
}

function ModelChip() {
  return (
    <span className="setchip" title="Opus 5.5 · ajattelutaso Medium">
      <span className="mglyph" aria-hidden="true" />
      Opus 5.5
    </span>
  );
}
function Ring() {
  return (
    <span className="setchip ring" title="Konteksti 38 %">
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" className="track" />
        <circle
          cx="10"
          cy="10"
          r="7.5"
          className="arc"
          strokeDasharray={`${0.38 * 47.1} 47.1`}
          transform="rotate(-90 10 10)"
        />
      </svg>
      38 %
    </span>
  );
}

/** The panel's header as the view and the guide have it (ViewHeader): the
 * item's mark, title and facts, then its controls. On the phone the panel
 * covers the conversation, so its first control is Keskustelu. */
function PaneHead({
  mark,
  title,
  facts,
  close,
  closeId,
  closeLabel,
  back,
  children,
}: {
  mark: ReactNode;
  title: string;
  facts?: ReactNode;
  close?: () => void;
  closeId?: string;
  closeLabel?: string;
  back: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="phead">
      <button id="side-back" className="quiet phoneonly" onClick={back}>
        <Icon name="back" aria-hidden="true" /> Keskustelu
      </button>
      <span className="pmark" aria-hidden="true">
        {mark}
      </span>
      <span className="ptitle">
        <h2>{title}</h2>
        {facts && <span className="pfacts">{facts}</span>}
      </span>
      <span className="pcontrols">
        {children}
        {close && (
          <button
            id={closeId}
            className="iconbtn"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={close}
          >
            <Icon name="cross" aria-hidden="true" />
          </button>
        )}
      </span>
    </header>
  );
}

/** A view the agent offered: the changelog, standing in for any view, file,
 * editor or browser the panel can hold. */
function ViewBody() {
  return (
    <div className="viewframe" aria-label="Agentin näkymä: Muutosloki">
      <div className="vdoc">
        <h3>Muutosloki · kevät 2027</h3>
        <p className="vmeta">Luonnos · 14 muutosta · päivitetty 10.31</p>
        <h4>Uutta</h4>
        <ul>
          <li>Keskustelun voi jakaa lukuoikeudella.</li>
          <li>Taustatyön palkki näyttää workerien tilan.</li>
          <li>Tiedostotarjouksessa on esikatselu.</li>
        </ul>
        <h4>Korjattua</h4>
        <ul>
          <li>Pitkä komento ei enää katkea rivin keskeltä.</li>
          <li>Teeman vaihto ei kadota luonnosta.</li>
          <li>Puhelimessa näppäimistö ei peitä Lähetä-painiketta.</li>
        </ul>
        <h4>Poistuu</h4>
        <ul>
          <li>Vanha tuontityökalu (korvattu kansion kiinnityksellä).</li>
        </ul>
      </div>
      <p className="vnote">Sisältö on erillään Habitatista eikä pääse verkkoon.</p>
    </div>
  );
}

// ---- App -------------------------------------------------------------------

function App() {
  const [variant, setVariant] = useState(names[param] ? param : 0);
  const [convo, setConvo] = useState<Convo>("kevat");
  const [qs, setQs] = useState<Q[]>(initialQuestions);
  const [msgs, setMsgs] = useState(initialMessages);
  const [workers, setWorkers] = useState(1);
  const [draft, setDraft] = useState("");
  const [quoting, setQuoting] = useState<string | null>(null);
  const [typing, setTyping] = useState<Convo | null>(null);
  const [news, setNews] = useState("");
  const [sides, setSides] = useState(initialSides);
  const [scope, setScope] = useState<"this" | "all">("this");
  const [flash, setFlash] = useState<string | null>(null);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const [isPhone, setIsPhone] = useState(phone());
  const clock = useRef(48);
  const timers = useRef<number[]>([]);
  const field = useRef<HTMLTextAreaElement>(null);
  const qsNow = useRef(qs);
  qsNow.current = qs;

  useEffect(() => {
    const mq = matchMedia("(max-width: 760px)");
    const on = () => setIsPhone(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const side = sides[convo];
  function setSide(c: Convo, p: Partial<Side>) {
    setSides((all) => ({ ...all, [c]: { ...all[c], ...p } }));
  }
  function now() {
    clock.current += 1;
    return `10.${clock.current}`;
  }
  function select(n: number) {
    setVariant(n);
    const url = new URL(location.href);
    url.searchParams.set("v", String(n + 1));
    try {
      history.replaceState(null, "", url);
    } catch {
      /* opaque Habitat view */
    }
  }
  function patch(id: string, p: Partial<Q>) {
    setQs((all) => all.map((q) => (q.id === id ? { ...q, ...p } : q)));
  }
  function say(
    c: Convo,
    m: Omit<Msg, "id" | "time"> & { id?: string; time?: string },
  ) {
    setMsgs((all) => ({
      ...all,
      [c]: [
        ...all[c],
        {
          ...m,
          id: m.id ?? `${c}-${all[c].length + 1}-${m.who}`,
          time: m.time ?? now(),
        },
      ],
    }));
  }
  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }
  function focusList() {
    requestAnimationFrame(() => {
      const list = document.getElementById("qlist");
      list?.focus({ preventScroll: true });
    });
  }
  // The chip: show this conversation's questions in the panel, whatever the
  // direction does on its own.
  function showQuestions(c: Convo = convo) {
    setSide(c, {
      asked: true,
      closedQ: false,
      hidden: false,
      front: "q",
      strip: true,
    });
    setQs((all) =>
      all.map((q) => (q.convo === c && q.fresh ? { ...q, fresh: false } : q)),
    );
    focusList();
  }
  // On the phone the panel covers the conversation, so anything that sends
  // the person to the transcript or the field steps the sheet aside.
  function toConversation() {
    setSide(convo, { hidden: true, strip: false });
  }
  function goTo(c: Convo, opts?: { flashMsg?: string }) {
    if (c !== convo) setSide(convo, { strip: false });
    setConvo(c);
    setQuoting(null);
    setDraft("");
    setScope("this");
    if (opts?.flashMsg) {
      setFlash(opts.flashMsg);
      requestAnimationFrame(() =>
        document
          .getElementById(`msg-${opts.flashMsg}`)
          ?.scrollIntoView({ block: "center" }),
      );
    }
    setNews(`Keskustelu: ${convoName[c]}`);
  }
  function yes(q: Q, a: "Kyllä" | "Ei") {
    patch(q.id, { state: "answered", outcome: a, fresh: false });
    if (q.source === "live") {
      say(q.convo, { who: "note", text: <>Vastasit Pin kysymykseen: {a}.</> });
      say(q.convo, {
        who: "pi",
        text:
          a === "Kyllä"
            ? "Poistin haaran release/2026-10. Jatkan julkaisun valmistelua."
            : "Jätin haaran paikalleen ja jatkan.",
      });
    } else {
      say(q.convo, {
        who: "note",
        text: (
          <>
            Vastasit listalta: <q>{q.text}</q> → {a}
          </>
        ),
      });
    }
    afterChange(q.convo, q.id);
    setNews(`Vastattu: ${q.text}`);
  }
  function quote(q: Q) {
    setQuoting(q.id);
    const samples = qs.map((x) => x.sample).filter(Boolean);
    if (!draft.trim() || samples.includes(draft)) setDraft(q.sample ?? "");
    if (isPhone) toConversation();
    else if (variant === 2) setSide(convo, { strip: false });
    requestAnimationFrame(() => {
      field.current?.scrollIntoView({ block: "nearest" });
      field.current?.focus({ preventScroll: true });
    });
    setNews(`Kysymys lainattu kenttään: ${q.text}`);
  }
  function jump(q: Q) {
    if (q.convo !== convo) {
      goTo(q.convo, { flashMsg: q.asked });
      showQuestions(q.convo);
      return;
    }
    setFlash(q.asked);
    if (isPhone) toConversation();
    else if (variant === 2) setSide(convo, { strip: false });
    requestAnimationFrame(() =>
      document
        .getElementById(`msg-${q.asked}`)
        ?.scrollIntoView({ block: "center" }),
    );
    setNews(`Näytetään viesti, jossa kysyttiin: ${q.text}`);
  }
  // When the last open question of a conversation is gone, Oletus steps the
  // questions aside so a view behind them comes back.
  function afterChange(c: Convo, gone: string) {
    const left = qsNow.current.filter(
      (q) => q.convo === c && isOpen(q) && q.id !== gone,
    ).length;
    if (!left && variant === 1) setSide(c, { asked: false, front: "view" });
  }
  function notNow(q: Q) {
    patch(q.id, { state: "aside", fresh: false });
    if (quoting === q.id) setQuoting(null);
    afterChange(q.convo, q.id);
    setNews(`Ei nyt: ${q.text}`);
  }
  function restore() {
    setQs((all) =>
      all.map((q) =>
        q.convo === convo && q.state === "aside" ? { ...q, state: "open" } : q,
      ),
    );
    setNews("Sivuun pannut kysymykset palasivat.");
  }
  function send() {
    const text = draft.trim();
    if (!text) return;
    const c = convo;
    const q = qs.find((x) => x.id === quoting && isOpen(x));
    say(c, { who: "you", text, quote: q });
    setDraft("");
    setQuoting(null);
    setTyping(c);
    if (q) patch(q.id, { state: "sent" });
    // The agent, not the host, closes the question on its next reply.
    later(() => {
      setTyping(null);
      const all = qsNow.current;
      if (!q) {
        say(c, {
          who: "pi",
          text: "Kirjasin viestisi. Avoimet kysymykset eivät muuttuneet.",
        });
        return;
      }
      const left = all.filter(
        (x) => x.convo === c && isOpen(x) && x.id !== q.id,
      ).length;
      patch(q.id, { state: "answered", outcome: closedOutcome[q.id] });
      say(c, { who: "pi", text: closing[q.id]?.(left) ?? "Kirjasin." });
      say(c, {
        who: "closed",
        text: (
          <>
            Pi sulki kysymyksen <q>{q.text}</q> → {closedOutcome[q.id]}
          </>
        ),
      });
      if (!left && variant === 1) setSide(c, { asked: false, front: "view" });
      setNews(`Pi sulki kysymyksen: ${q.text}`);
    }, 450);
  }
  function openView() {
    setSide(convo, { view: true, front: "view", hidden: false, strip: false });
    setNews("Näkymä Muutosloki avattiin paneeliin.");
  }
  function closeView() {
    setSide(convo, { view: false, front: "q" });
    setNews("Näkymä suljettiin.");
  }
  function obsolete() {
    patch("odota", {
      state: "obsolete",
      outcome: "tarkistus valmistui ennen julkaisua",
    });
    setWorkers(0);
    say("kevat", {
      who: "pi",
      text: "Käännöstarkistus valmistui: ei virheitä. Kysymys odottamisesta jäi tarpeettomaksi, joten suljin sen.",
    });
    setNews("Yksi kysymys vanheni.");
  }
  function worker() {
    if (qs.some((q) => q.id === "termi")) return;
    setWorkers(1);
    const time = now();
    const s = sides.kevat;
    const seen = convo === "kevat" && s.front === "q" && !s.hidden;
    setQs((all) => [...all, { ...workerQuestion(time), fresh: !seen }]);
    // Oletus: a new question re-opens questions the person closed, but does
    // not push a view aside.
    if (variant === 1) setSide("kevat", { closedQ: false });
    say("kevat", {
      id: "k5",
      time,
      who: "pi",
      text: (
        <>
          Worker <code>kaannos-tarkistus</code> kysyy termistä, enkä voi päättää
          sitä puolestasi.
        </>
      ),
    });
    setNews("Uusi kysymys workerilta.");
  }
  function live() {
    if (qs.some((q) => q.id === "live")) return;
    const time = now();
    setQs((all) => [...all, liveQuestion(time)]);
    // Oletus: Pi has stopped, so the panel turns to the question even over a
    // view and even on the phone.
    if (variant === 1)
      setSide("kevat", { front: "q", hidden: false, closedQ: false });
    say("kevat", {
      id: "k6",
      time,
      who: "pi",
      text: "Vanha julkaisuhaara on tiellä. Tarvitsen luvan ennen kuin jatkan.",
    });
    setNews("Pi odottaa vastausta.");
  }
  function zero() {
    setQs((all) =>
      all.map((q) =>
        q.convo !== convo || !listed(q)
          ? q
          : {
              ...q,
              state: "answered",
              outcome: closedOutcome[q.id] ?? "vastattu",
              fresh: false,
            },
      ),
    );
    if (variant === 1) setSide(convo, { asked: false, front: "view" });
    setQuoting(null);
    setNews("Ei avoimia kysymyksiä.");
  }
  function reset() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setQs(initialQuestions());
    setMsgs(initialMessages());
    setSides(initialSides());
    setWorkers(1);
    setDraft("");
    setQuoting(null);
    setTyping(null);
    setConvo("kevat");
    setScope("this");
    setFlash(null);
    clock.current = 48;
    setNews("Alkutilanne palautettu.");
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // New messages land at the bottom of the transcript, as in production.
  const count = msgs[convo].length + (typing === convo ? 1 : 0);
  useEffect(() => {
    if (flash) return;
    const body = document.querySelector(".body");
    body?.scrollTo({ top: body.scrollHeight });
  }, [count, convo]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(t);
  }, [flash]);

  // ---- Derived ----
  const sectionOf = (c: Convo): "yours" | "running" | "quiet" => {
    if (qs.some((q) => q.convo === c && isOpen(q))) return "yours";
    if (c === "kevat" && workers) return "running";
    return "quiet";
  };
  const mine = qs.filter((q) => q.convo === convo);
  const open = mine.filter(isOpen);
  const aside = mine.filter((q) => q.state === "aside");
  const listedMine = mine.filter(listed);
  const liveOpen = open.some((q) => q.source === "live");
  const fresh = mine.some((q) => q.fresh && isOpen(q));
  const acts: Acts = { yes, quote, notNow, jump, quoting, here: convo };
  const quoted = qs.find((q) => q.id === quoting);

  // What the panel holds in this direction, before the phone's sheet rule.
  let resident: "q" | "view" | null = null;
  let stripBar = false; // Kaistale on the phone with the sheet aside
  if (variant === 0) {
    if (side.asked || side.view)
      resident = side.front === "view" && side.view ? "view" : side.asked ? "q" : "view";
  } else if (variant === 1) {
    // The questions want the panel when the conversation is in Sinun vuorosi
    // and the person has not closed them here. On the phone a sheet over
    // the conversation is too much to open by itself: a bar above the field
    // offers it, and only Pi's blocking question opens it.
    const want =
      (open.length > 0 && !side.closedQ && (!isPhone || liveOpen)) ||
      side.asked;
    resident =
      side.front === "q" && want
        ? "q"
        : side.view
          ? "view"
          : want
            ? "q"
            : null;
  } else {
    if (side.asked || side.view) resident = side.view ? "view" : "q";
    stripBar = isPhone && listedMine.length > 0 && (!resident || side.hidden);
  }
  const sheet = !!resident && !(isPhone && side.hidden);
  const panelOpen = sheet || (!isPhone && !!resident);
  const qShown = panelOpen && (resident === "q" || (variant === 2 && listedMine.length > 0));

  const chip = (
    <QChip
      open={open.length}
      aside={aside.length}
      live={liveOpen}
      pressed={qShown}
      onPress={() => showQuestions()}
    />
  );
  const restoreProps = { mine, acts, restore };

  let panel: ReactNode = null;
  if (panelOpen && resident) {
    if (variant === 0)
      panel = (
        <TabsPanel
          {...restoreProps}
          qs={qs}
          side={side}
          scope={scope}
          setScope={setScope}
          front={resident}
          setFront={(f) => {
            setSide(convo, { front: f, asked: f === "q" ? true : side.asked });
            if (f === "q")
              setQs((all) =>
                all.map((q) =>
                  q.convo === convo && q.fresh ? { ...q, fresh: false } : q,
                ),
              );
          }}
          closeQ={() => setSide(convo, { asked: false, front: "view" })}
          closeView={closeView}
          back={toConversation}
          open={open.length}
          live={liveOpen}
          fresh={fresh}
        />
      );
    else if (variant === 1)
      panel = (
        <DefaultPanel
          {...restoreProps}
          qs={qs}
          resident={resident}
          hasView={side.view}
          showQ={() => showQuestions()}
          showView={() => setSide(convo, { front: "view", asked: false })}
          closeQ={() =>
            setSide(convo, { closedQ: true, asked: false, front: "view" })
          }
          closeView={closeView}
          back={toConversation}
          go={(c) => {
            goTo(c);
            showQuestions(c);
          }}
          open={open.length}
          aside={aside.length}
          live={liveOpen}
          fresh={fresh}
        />
      );
    else
      panel = (
        <StripPanel
          {...restoreProps}
          qs={qs}
          hasView={side.view}
          unfolded={side.strip || !side.view}
          toggle={() => setSide(convo, { strip: !side.strip })}
          close={() =>
            side.view
              ? setSide(convo, { strip: false })
              : setSide(convo, { asked: false })
          }
          closeView={closeView}
          closePanel={() => setSide(convo, { asked: false, view: false })}
          back={toConversation}
          go={(c) => {
            goTo(c);
            showQuestions(c);
          }}
        />
      );
  }

  const peek =
    variant === 1 &&
    isPhone &&
    !sheet &&
    open.length > 0 &&
    (resident !== "q" || side.hidden);

  return (
    <>
      <header className="review">
        <div className="guide">
          <strong>Avoimet kysymykset 3 · oikea paneeli</strong>
          {names.map((name, i) => (
            <span key={name} data-chosen={i === variant}>
              <b>{name}</b> {descriptions[i]}
            </span>
          ))}
        </div>
        <div className="controls">
          <b>Simulaatio</b>
          <button
            id="s-worker"
            disabled={qs.some((q) => q.id === "termi")}
            onClick={worker}
          >
            Worker kysyy
          </button>
          <button
            id="s-obsolete"
            disabled={!qs.some((q) => q.id === "odota" && isOpen(q))}
            onClick={obsolete}
          >
            Tarkistus valmistuu
          </button>
          <button
            id="s-live"
            disabled={qs.some((q) => q.id === "live")}
            onClick={live}
          >
            Pi kysyy nyt
          </button>
          <button id="s-zero" onClick={zero}>
            0 auki
          </button>
          <button id="reset" onClick={reset}>
            Alkuun
          </button>
          <label>
            <select
              aria-label="Teema"
              value={theme}
              onChange={(e) => {
                setTheme(e.target.value);
                document.documentElement.dataset.theme = e.target.value;
              }}
            >
              <option value="light">Päivä</option>
              <option value="dark">Yö</option>
              <option value="contrast">Korkea kontrasti</option>
            </select>
          </label>
        </div>
      </header>
      <div className="sr" role="status">
        {news}
      </div>
      <main
        className="app"
        data-layout={variant}
        data-panel={panelOpen ? "open" : "closed"}
        data-sheet={sheet ? "open" : "closed"}
        data-wide={variant === 2 && !side.view ? "narrow" : undefined}
      >
        <Rail
          current={convo}
          sectionOf={sectionOf}
          qs={qs}
          go={(c) => goTo(c)}
        />
        <div className="top">
          <HabitatMark size={22} />
          <b>{convoName[convo]}</b>
          <span className="ws">{convoWs[convo]}</span>
          {convo === "kevat" && workers > 0 && (
            <span className="chip run">
              <span className="dot" aria-hidden="true" /> 1 worker
            </span>
          )}
          <span className="facts">
            {chip}
            <ModelChip />
            <Ring />
          </span>
        </div>
        {stripBar && (
          <div className="stripbar">
            <Strip
              mine={mine}
              acts={acts}
              restore={restore}
              unfolded={false}
              toggle={() => showQuestions()}
            />
          </div>
        )}
        <div className="body">
          <div className="feed">
            {msgs[convo].map((m) => (
              <div
                key={m.id}
                id={`msg-${m.id}`}
                className="msgwrap"
                data-flash={flash === m.id || undefined}
              >
                <Message m={m} openView={openView} viewOpen={side.view} />
                <AskedNote
                  qs={mine.filter((q) => q.asked === m.id)}
                  show={() => showQuestions()}
                />
              </div>
            ))}
            {typing === convo && (
              <p className="typing">
                <HabitatMark size={16} /> Pi kirjoittaa…
              </p>
            )}
          </div>
          {peek && (
            <button id="peek" className="peek" onClick={() => showQuestions()}>
              <span
                className={`qmark open ${liveOpen ? "live" : "reply"}`}
                aria-hidden="true"
              >
                {liveOpen ? "!" : "?"}
              </span>
              <span>
                <b>
                  {open.length} {plural(open.length)} odottaa
                </b>{" "}
                {open[0]?.text}
              </span>
              <span className="peek-go">Näytä</span>
            </button>
          )}
          <div className="composer">
            {quoted && (
              <div
                className="ah-reply-quote qquote"
                role="group"
                aria-label="Vastaat kysymykseen"
              >
                <div className="ah-reply-quote-head">
                  <Icon name="reply" aria-hidden="true" />
                  <span>Vastaat kysymykseen</span>
                  <time>{quoted.time}</time>
                  <span className="ah-reply-quote-tools">
                    <button
                      id="quote-remove"
                      className="iconbtn"
                      aria-label="Poista lainaus"
                      onClick={() => setQuoting(null)}
                    >
                      <Icon name="cross" aria-hidden="true" />
                    </button>
                  </span>
                </div>
                <button
                  className="ah-reply-jump"
                  aria-label="Näytä kysymys paneelissa"
                  onClick={() => showQuestions()}
                >
                  <span className="ah-reply-body">{quoted.text}</span>
                </button>
              </div>
            )}
            <textarea
              ref={field}
              aria-label="Viesti agentille"
              rows={2}
              placeholder="Kirjoita agentille"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="tools">
              <ModelChip />
              <button
                id="send"
                className="primary"
                disabled={!draft.trim()}
                onClick={send}
              >
                Lähetä
              </button>
            </div>
          </div>
        </div>
        {panel && (
          <aside
            className="side"
            aria-label="Paneeli"
            data-resident={resident ?? undefined}
          >
            {panel}
          </aside>
        )}
      </main>
      <Picker index={variant} select={select} />
    </>
  );
}

function Rail({
  current,
  sectionOf,
  qs,
  go,
}: {
  current: Convo;
  sectionOf: (c: Convo) => "yours" | "running" | "quiet";
  qs: Q[];
  go: (c: Convo) => void;
}) {
  const all = Object.keys(convoName) as Convo[];
  const row = (c: Convo) => {
    const s = sectionOf(c);
    const open = qs.filter((q) => q.convo === c && isOpen(q));
    const aside = qs.filter((q) => q.convo === c && q.state === "aside");
    const live = open.some((q) => q.source === "live");
    return (
      <li key={c}>
        <button
          id={`row-${c}`}
          className="row"
          aria-current={c === current ? "page" : undefined}
          onClick={() => go(c)}
        >
          <span className={`rdot ${s}`} aria-hidden="true" />
          <span className="rname">{convoName[c]}</span>
          <span className="rmeta">
            {live
              ? "Pi kysyy"
              : open.length
                ? `${open.length} ${plural(open.length)}`
                : aside.length
                  ? `${aside.length} sivussa`
                  : s === "running"
                    ? "1 worker"
                    : c === "laina"
                      ? "eilen"
                      : "valmis"}
          </span>
        </button>
      </li>
    );
  };
  const yours = all.filter((c) => sectionOf(c) === "yours");
  const running = all.filter((c) => sectionOf(c) === "running");
  const quiet = all.filter((c) => sectionOf(c) === "quiet");
  return (
    <nav className="rail" aria-label="Keskustelut">
      <div className="rhead">
        <HabitatMark size={20} />
        <b>Habitat</b>
      </div>
      <h3 id="rail-yours">
        Sinun vuorosi <span className="count">{yours.length}</span>
      </h3>
      <ul>
        {yours.map(row)}
        {!yours.length && <li className="empty">Ei mitään odottamassa</li>}
      </ul>
      <h3>
        Käynnissä <span className="count">{running.length + 1}</span>
      </h3>
      <ul>
        {running.map(row)}
        <li>
          <span className="row static">
            <span className="rdot running" aria-hidden="true" />
            <span className="rname">Varmuuskopiot</span>
            <span className="rmeta">ajossa</span>
          </span>
        </li>
      </ul>
      <h3>Hiljaiset</h3>
      <ul>
        {quiet.map(row)}
        <li>
          <span className="row static">
            <span className="rdot quiet" aria-hidden="true" />
            <span className="rname">Viikkokatsaus</span>
            <span className="rmeta">ma</span>
          </span>
        </li>
      </ul>
    </nav>
  );
}

function Message({
  m,
  openView,
  viewOpen,
}: {
  m: Msg;
  openView: () => void;
  viewOpen: boolean;
}) {
  if (m.who === "note")
    return (
      <p className="msg note">
        <span>{m.text}</span> <time>{m.time}</time>
      </p>
    );
  if (m.who === "closed")
    return (
      <p className="msg closed">
        <span className="qmark done" aria-hidden="true">
          ✓
        </span>
        <span>{m.text}</span>
      </p>
    );
  return (
    <div className={`msg ${m.who}`}>
      <div className="by">
        {m.who === "pi" ? <HabitatMark size={16} /> : null}
        <b>{m.who === "pi" ? "Pi" : "Sinä"}</b> <time>{m.time}</time>
      </div>
      {m.quote && (
        <button
          className="ah-reply-sent"
          aria-label="Siirry viestiin, jossa kysyttiin"
          onClick={() =>
            document
              .getElementById(`msg-${m.quote!.asked}`)
              ?.scrollIntoView({ block: "center" })
          }
        >
          <span className="ah-reply-quote-head">
            <Icon name="reply" aria-hidden="true" />
            <span>Agentin kysymys</span>
          </span>
          <span className="ah-reply-body">{m.quote.text}</span>
        </button>
      )}
      <p>{m.text}</p>
      {m.view && (
        <div className="viewcard">
          <span className="vmark" aria-hidden="true">
            <Icon name="grid" />
          </span>
          <span className="vtitle">
            <b>Muutosloki</b>
            <span>Näkymä · vain sinä</span>
          </span>
          <button id="open-view" onClick={openView} aria-pressed={viewOpen}>
            {viewOpen ? "Avattu paneeliin" : "Avaa"}
          </button>
        </div>
      )}
    </div>
  );
}

// The reply says that it asked, not what; the line opens the questions.
function AskedNote({ qs, show }: { qs: Q[]; show: () => void }) {
  if (!qs.length) return null;
  const open = qs.filter(isOpen).length;
  const aside = qs.filter((q) => q.state === "aside").length;
  const rest = [open ? `${open} auki` : "", aside ? `${aside} sivussa` : ""].filter(
    Boolean,
  );
  return (
    <button className="asked" onClick={show}>
      <span
        className={`qmark ${open ? "open reply" : aside ? "aside" : "done"}`}
        aria-hidden="true"
      >
        {open ? "?" : aside ? "·" : "✓"}
      </span>
      {qs.length === 1 ? "Kysyi 1 asian" : `Kysyi ${qs.length} asiaa`} ·{" "}
      {rest.length ? rest.join(" · ") : "kaikki käsitelty"}
    </button>
  );
}

type PanelBase = {
  mine: Q[];
  qs: Q[];
  acts: Acts;
  restore: () => void;
  back: () => void;
};

// ---- Direction 1: Välilehti -------------------------------------------------
// The questions are one item of the panel. The person opens them; when a
// view is also open, a tab row switches between the two. A question that
// arrives behind the view only marks its tab.

function TabsPanel({
  mine,
  qs,
  acts,
  restore,
  back,
  side,
  scope,
  setScope,
  front,
  setFront,
  closeQ,
  closeView,
  open,
  live,
  fresh,
}: PanelBase & {
  side: Side;
  scope: "this" | "all";
  setScope: (s: "this" | "all") => void;
  front: "q" | "view";
  setFront: (f: "q" | "view") => void;
  closeQ: () => void;
  closeView: () => void;
  open: number;
  live: boolean;
  fresh: boolean;
}) {
  const allOpen = qs.filter(isOpen);
  const convos = (Object.keys(convoName) as Convo[]).filter((c) =>
    qs.some((q) => q.convo === c && (isOpen(q) || q.state === "sent")),
  );
  const tabs = side.view && side.asked;
  return (
    <>
      {tabs && (
        <div className="ptabs" role="tablist" aria-label="Paneelin kohteet">
          <button
            id="tab-q"
            role="tab"
            aria-selected={front === "q"}
            data-live={live || undefined}
            data-fresh={(fresh && front !== "q") || undefined}
            onClick={() => setFront("q")}
          >
            <span className="qglyph small" aria-hidden="true">
              {live ? "!" : "?"}
            </span>
            Kysymykset
            {open > 0 && <span className="tcount">{open}</span>}
          </button>
          <button
            id="tab-view"
            role="tab"
            aria-selected={front === "view"}
            onClick={() => setFront("view")}
          >
            <Icon name="grid" aria-hidden="true" /> Muutosloki
          </button>
        </div>
      )}
      {!tabs && side.view && front === "view" && (
        <div className="ptabs single">
          <button
            id="tab-q"
            role="tab"
            aria-selected={false}
            data-live={live || undefined}
            data-fresh={fresh || undefined}
            onClick={() => setFront("q")}
          >
            <span className="qglyph small" aria-hidden="true">
              {live ? "!" : "?"}
            </span>
            Kysymykset
            {open > 0 && <span className="tcount">{open}</span>}
          </button>
          <button role="tab" aria-selected={true} id="tab-view">
            <Icon name="grid" aria-hidden="true" /> Muutosloki
          </button>
        </div>
      )}
      {front === "q" ? (
        <section
          id="qlist"
          tabIndex={-1}
          className="pane qpane"
          aria-label="Avoimet kysymykset"
        >
          <PaneHead
            mark={<span className="qglyph">{live ? "!" : "?"}</span>}
            title="Kysymykset"
            facts={
              scope === "this"
                ? `${open} auki tässä keskustelussa`
                : `${allOpen.length} auki ${convos.length} keskustelussa`
            }
            close={closeQ}
            closeId="close-q"
            closeLabel="Sulje kysymykset"
            back={back}
          />
          <div className="scope" role="radiogroup" aria-label="Näytä">
            <button
              id="scope-this"
              role="radio"
              aria-checked={scope === "this"}
              onClick={() => setScope("this")}
            >
              Tämä keskustelu <span>{open}</span>
            </button>
            <button
              id="scope-all"
              role="radio"
              aria-checked={scope === "all"}
              onClick={() => setScope("all")}
            >
              Kaikki <span>{allOpen.length}</span>
            </button>
          </div>
          <div className="pscroll">
            {scope === "this" ? (
              <QuestionList mine={mine} acts={acts} restore={restore} />
            ) : (
              convos.map((c) => (
                <section key={c} className="cgroup">
                  <h3>
                    <span className="rdot yours" aria-hidden="true" />
                    {convoName[c]}
                    {c === acts.here && <span className="here">tämä</span>}
                  </h3>
                  {qs
                    .filter(
                      (q) =>
                        q.convo === c && (isOpen(q) || q.state === "sent"),
                    )
                    .sort(liveFirst)
                    .map((q) => (
                      <Card key={q.id} q={q} acts={acts} />
                    ))}
                </section>
              ))
            )}
          </div>
        </section>
      ) : (
        <section className="pane" aria-label="Näkymä: Muutosloki">
          <PaneHead
            mark={<Icon name="grid" />}
            title="Muutosloki"
            facts="Näkymä · vain sinä"
            close={closeView}
            closeId="view-close"
            closeLabel="Sulje näkymä"
            back={back}
          />
          <ViewBody />
        </section>
      )}
    </>
  );
}

// ---- Direction 2: Oletus ----------------------------------------------------
// The questions are what the panel shows when nothing else is chosen and the
// conversation is in Sinun vuorosi. A view the person opens takes the panel
// and the questions wait in the slot's back row, as "Takaisin: …" does
// today; closing the view or the last question settles it back.

function DefaultPanel({
  mine,
  qs,
  acts,
  restore,
  back,
  resident,
  hasView,
  showQ,
  showView,
  closeQ,
  closeView,
  go,
  open,
  aside,
  live,
  fresh,
}: PanelBase & {
  resident: "q" | "view";
  hasView: boolean;
  showQ: () => void;
  showView: () => void;
  closeQ: () => void;
  closeView: () => void;
  go: (c: Convo) => void;
  open: number;
  aside: number;
  live: boolean;
  fresh: boolean;
}) {
  const waiting = mine.some(listed);
  return (
    <>
      {resident === "view" && waiting && (
        <div className="slotnav" data-fresh={fresh || undefined}>
          <button id="slot-questions" className="quiet" onClick={showQ}>
            <Icon name="back" aria-hidden="true" />
            <span className={`qglyph small ${open ? "on" : ""}`} aria-hidden="true">
              {live ? "!" : "?"}
            </span>
            <span>
              Kysymykset ·{" "}
              {open ? `${open} auki` : `${aside} sivussa`}
            </span>
            {fresh && <span className="newtag">Uusi kysymys</span>}
          </button>
        </div>
      )}
      {resident === "q" && hasView && (
        <div className="slotnav">
          <button id="slot-view" className="quiet" onClick={showView}>
            <Icon name="back" aria-hidden="true" /> <span>Takaisin: Muutosloki</span>
          </button>
        </div>
      )}
      {resident === "q" ? (
        <section
          id="qlist"
          tabIndex={-1}
          className="pane qpane"
          aria-label="Avoimet kysymykset"
        >
          <PaneHead
            mark={<span className="qglyph">{live ? "!" : "?"}</span>}
            title={open ? "Odottaa sinua" : "Kysymykset"}
            facts={
              open
                ? `${open} ${plural(open)} · pitää keskustelun Sinun vuorosi -listassa`
                : "Ei avoimia kysymyksiä"
            }
            close={closeQ}
            closeId="close-q"
            closeLabel="Sulje kysymykset tästä keskustelusta"
            back={back}
          />
          <div className="pscroll">
            <QuestionList mine={mine} acts={acts} restore={restore} />
            <Elsewhere qs={qs} here={acts.here} go={go} />
          </div>
        </section>
      ) : (
        <section className="pane" aria-label="Näkymä: Muutosloki">
          <PaneHead
            mark={<Icon name="grid" />}
            title="Muutosloki"
            facts="Näkymä · vain sinä"
            close={closeView}
            closeId="view-close"
            closeLabel="Sulje näkymä"
            back={back}
          />
          <ViewBody />
        </section>
      )}
    </>
  );
}

// ---- Direction 3: Kaistale --------------------------------------------------
// One line at the top of the panel names what waits, above whatever the
// panel shows. With no view the line unfolds into the list and the panel is
// narrow; with a view it folds and unfolds over the view's top.

function Strip({
  mine,
  acts,
  restore,
  unfolded,
  toggle,
}: {
  mine: Q[];
  acts: Acts;
  restore: () => void;
  unfolded: boolean;
  toggle: () => void;
}) {
  const open = mine.filter(isOpen).sort(liveFirst);
  const sent = mine.filter((q) => q.state === "sent");
  const aside = mine.filter((q) => q.state === "aside");
  const first = open[0];
  const live = first?.source === "live";
  const freshQ = open.find((q) => q.fresh);
  const shown = freshQ && !live ? freshQ : first;
  const state = live ? "live" : open.length ? "open" : aside.length ? "aside" : "none";
  return (
    <div className="kaistale" data-state={state} data-unfolded={unfolded || undefined}>
      <button
        id="strip-toggle"
        className="kline"
        aria-expanded={unfolded}
        aria-controls="qlist"
        onClick={toggle}
      >
        <span className="qglyph" aria-hidden="true">
          {live ? "!" : "?"}
        </span>
        <span className="kcount">
          {open.length
            ? `${open.length} odottaa`
            : sent.length
              ? "Pi kirjaa"
              : aside.length
                ? `${aside.length} sivussa`
                : "Ei avoimia"}
        </span>
        {!unfolded && shown && (
          <span className="ktext">
            {shown === freshQ && !live && <span className="newtag">Uusi</span>}
            {shown.text}
          </span>
        )}
        {!unfolded && !shown && aside.length > 0 && (
          <span className="ktext muted">Kaikki kysymykset sivussa</span>
        )}
        <Icon name={unfolded ? "up" : "down"} aria-hidden="true" />
      </button>
      {!unfolded && live && shown && (
        <div className="kacts">
          <button id="live-yes" className="primary" onClick={() => acts.yes(shown, "Kyllä")}>
            Kyllä
          </button>
          <button id="live-no" onClick={() => acts.yes(shown, "Ei")}>
            Ei
          </button>
        </div>
      )}
      {!unfolded && !open.length && aside.length > 0 && (
        <div className="kacts">
          <button id="restore" className="link" onClick={restore}>
            Palauta
          </button>
        </div>
      )}
    </div>
  );
}

function StripPanel({
  mine,
  qs,
  acts,
  restore,
  back,
  hasView,
  unfolded,
  toggle,
  close,
  closeView,
  closePanel,
  go,
}: PanelBase & {
  hasView: boolean;
  unfolded: boolean;
  toggle: () => void;
  close: () => void;
  closeView: () => void;
  closePanel: () => void;
  go: (c: Convo) => void;
}) {
  const waiting = mine.some(listed) || mine.length > 0;
  return (
    <div className="kpanel" data-view={hasView || undefined}>
      <div className="kmobilehead phoneonly">
        <button id="side-back" className="quiet" onClick={back}>
          <Icon name="back" aria-hidden="true" /> Keskustelu
        </button>
      </div>
      {waiting && (
        <div className="kwrap">
          <Strip
            mine={mine}
            acts={acts}
            restore={restore}
            unfolded={unfolded}
            toggle={hasView ? toggle : close}
          />
          {unfolded && (
            <section
              id="qlist"
              tabIndex={-1}
              className="kdrop"
              data-over={hasView || undefined}
              aria-label="Avoimet kysymykset"
            >
              <QuestionList mine={mine} acts={acts} restore={restore} />
              <Elsewhere qs={qs} here={acts.here} go={go} />
            </section>
          )}
        </div>
      )}
      {hasView ? (
        <section className="pane" aria-label="Näkymä: Muutosloki">
          <header className="phead">
            <span className="pmark" aria-hidden="true">
              <Icon name="grid" />
            </span>
            <span className="ptitle">
              <h2>Muutosloki</h2>
              <span className="pfacts">Näkymä · vain sinä</span>
            </span>
            <span className="pcontrols">
              <button
                id="view-close"
                className="iconbtn"
                aria-label="Sulje näkymä"
                title="Sulje näkymä"
                onClick={closeView}
              >
                <Icon name="cross" aria-hidden="true" />
              </button>
            </span>
          </header>
          <ViewBody />
        </section>
      ) : (
        <div className="kfoot">
          <button id="close-panel" className="quiet" onClick={closePanel}>
            Sulje paneeli
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
