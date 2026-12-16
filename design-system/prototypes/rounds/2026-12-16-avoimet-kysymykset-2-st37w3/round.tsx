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

export const title = "Avoimet kysymykset 2 · Nauha vai vasen";
// Same story in every direction: open the list from its chip, a direct yes,
// a quoted answer that the agent closes (partial: the budget stays open),
// Ei nyt, a stale question, a worker's question answered by quote, a live
// blocking question, everything set aside, Palauta, then the chip's 1 and 0.
export const check = {
  ready: "#rail-yours",
  clicks: [
    [
      "#qchip",
      "#q-teenko-yes",
      "#q-paiva-quote",
      "#send",
      "#q-tilaajat-notnow",
      "#s-obsolete",
      "#s-worker",
      "#q-termi-quote",
      "#send",
      "#s-live",
      "#live-yes",
      "#q-budjetti-notnow",
      "#restore",
      "#s-one",
      "#s-zero",
      "#reset",
    ],
    [
      "#qchip",
      "#q-teenko-yes",
      "#q-paiva-quote",
      "#send",
      "#q-tilaajat-notnow",
      "#s-obsolete",
      "#s-worker",
      "#q-termi-quote",
      "#send",
      "#s-live",
      "#live-yes",
      "#q-budjetti-notnow",
      "#restore",
      "#s-one",
      "#s-zero",
      "#reset",
    ],
    [
      "#qchip",
      "#q-teenko-yes",
      "#q-paiva-quote",
      "#send",
      "#q-tilaajat-notnow",
      "#s-obsolete",
      "#s-worker",
      "#q-termi-quote",
      "#send",
      "#s-live",
      "#live-yes",
      "#q-budjetti-notnow",
      "#restore",
      "#s-one",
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
const names = ["Nauha", "Sivupalkki", "Paneeli"];
const descriptions = [
  "Nauha kirjoituskentän yllä, siru kentän työkalurivillä.",
  "Kysymykset keskustelun rivin alla sivupalkissa, siru yläpalkissa.",
  "Oma paneeli keskustelun vasemmassa reunassa, siru yläpalkin alussa.",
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

// "sent": the person answered with a quoted message and the agent has not
// closed the question yet. The host never closes it on the person's behalf.
type State = "open" | "sent" | "answered" | "aside" | "obsolete";
type Source = "reply" | "worker" | "live";
type Q = {
  id: string;
  convo: "kevat" | "laina";
  source: Source;
  weight: "nopea" | "päätös" | "ulos";
  text: string;
  detail?: string;
  options?: string[];
  yesno?: boolean; // the only kind answered in the element
  sample?: string; // the simulation's draft when quoting
  state: State;
  outcome?: string;
  asked: string;
  time: string;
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
    asked: "m2",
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
    sample: "Torstai käy. Budjetista päätän huomenna, kun näen tarjouksen.",
    state: "open",
    asked: "m2",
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
    asked: "m2",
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
    asked: "m2",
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
    asked: "m3",
    time: "10.31",
  },
  {
    id: "korko",
    convo: "laina",
    source: "reply",
    weight: "päätös",
    text: "Vertaanko vain kiinteää korkoa vai myös viitekorkoa?",
    state: "open",
    asked: "x",
    time: "eilen",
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
  asked: "m5",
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
  asked: "m6",
  time,
});

// What Pi says when it closes a quoted question: the answer taken, never
// the list again.
const closing: Record<string, (text: string, left: number) => string> = {
  paiva: (text, left) =>
    /budjet/i.test(text)
      ? `Julkaisu on torstaina 14.1. Budjetin päätät huomenna, joten se jää listalle. ${left} auki.`
      : `Julkaisu on torstaina 14.1. ${left} auki.`,
  tilaajat: () =>
    "Näytän ilmoituksen tekstin ennen lähetystä ja lähetän sen julkaisupäivänä.",
  budjetti: () => "Käännöksiin enintään 300 €. Pyydän tarjouksen sen mukaan.",
  termi: () =>
    "Ohjeeseen tulee ”spinoff”. Välitin vastauksen workerille kaannos-tarkistus.",
};
const closedOutcome: Record<string, string> = {
  paiva: "To 14.1.",
  tilaajat: "teksti ensin, lähetys julkaisupäivänä",
  budjetti: "enintään 300 €",
  termi: "spinoff",
};

type Msg = {
  id: string;
  who: "you" | "pi" | "note" | "closed";
  time: string;
  text: ReactNode;
  quote?: Q;
};

const initialMessages = (): Msg[] => [
  {
    id: "m1",
    who: "you",
    time: "10.02",
    text: "Valmistele kevätjulkaisu: muutosloki, ohje ja ilmoitus tilaajille. Aja käännöstarkistus workerilla.",
  },
  {
    id: "m2",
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
    id: "m3",
    who: "pi",
    time: "10.31",
    text: "Käännöstarkistus on noin puolivälissä. Korjasin kaksi kirjoitusvirhettä ohjeen luvusta 3. Yksi uusi asia:",
  },
];

const weightLabel = { nopea: "Nopea", päätös: "Päätös", ulos: "Lähtee ulos" };
const isOpen = (q: Q) => q.state === "open";
const listed = (q: Q) =>
  q.state === "open" || q.state === "sent" || q.state === "aside";
const liveFirst = (a: Q, b: Q) =>
  Number(b.source === "live") - Number(a.source === "live");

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
            : [`open ${q.source}`, "?"];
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

function SourceWord({ q }: { q: Q }) {
  return (
    <span className="source">
      {q.source === "worker"
        ? "kaannos-tarkistus pääagentin kautta"
        : q.source === "live"
          ? `Pi kysyy nyt · ${q.time}`
          : `Pi kysyi ${q.time}`}
    </span>
  );
}

type Acts = {
  yes: (q: Q, a: "Kyllä" | "Ei") => void;
  quote: (q: Q) => void;
  notNow: (q: Q) => void;
  quoting: string | null;
};

/** What the element offers: Kyllä/Ei only for a plain yes/no question, the
 * reply-to-message quote control for everything, Ei nyt for all but the
 * live question (which blocks the turn and keeps its own semantics). */
function Actions({
  q,
  acts,
  compact,
}: {
  q: Q;
  acts: Acts;
  compact?: boolean;
}) {
  if (q.state === "sent")
    return (
      <p className="pending">
        <span className="spinner" aria-hidden="true" /> Vastasit viestissä. Pi
        sulkee kysymyksen, kun on kirjannut vastauksen.
      </p>
    );
  if (!isOpen(q)) return null;
  const prefix = q.source === "live" ? "live" : `q-${q.id}`;
  const quoting = acts.quoting === q.id;
  return (
    <div className="answer" data-compact={compact || undefined}>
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
      <button
        id={`${prefix}-quote`}
        className={`quote ${q.yesno ? "icon" : ""}`}
        aria-pressed={quoting}
        aria-label={`Vastaa viestillä: ${q.text}`}
        title="Vastaa viestillä"
        onClick={() => acts.quote(q)}
      >
        <Icon name="reply" aria-hidden="true" />
        {!q.yesno && <span>{quoting ? "Lainattu kenttään" : "Vastaa"}</span>}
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
      Vaihtoehdot: {q.options.map((o, i) => (
        <span key={o}>
          {i > 0 && " · "}
          <b>{o}</b>
        </span>
      ))}
    </p>
  );
}

/** The questions chip: a quiet pill like the context ring and the model
 * chip. The glyph carries the state, the value the count. */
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
  const state = live
    ? "live"
    : open
      ? "open"
      : aside
        ? "aside"
        : "none";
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

/** The model chip and context ring, as the header shows them today; here
 * only to show that the questions chip sits among them. */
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

// ---- App -------------------------------------------------------------------

function App() {
  const [variant, setVariant] = useState(names[param] ? param : 0);
  const [qs, setQs] = useState<Q[]>(initialQuestions);
  const [msgs, setMsgs] = useState<Msg[]>(initialMessages);
  const [workers, setWorkers] = useState(1);
  const [draft, setDraft] = useState("");
  const [quoting, setQuoting] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [news, setNews] = useState("");
  const [listOpen, setListOpen] = useState(!phone());
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const clock = useRef(48);
  const timers = useRef<number[]>([]);
  const field = useRef<HTMLTextAreaElement>(null);
  const qsNow = useRef(qs);
  qsNow.current = qs;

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
  function say(m: Omit<Msg, "id" | "time"> & { id?: string; time?: string }) {
    setMsgs((all) => [
      ...all,
      { ...m, id: m.id ?? `m${all.length + 1}-${m.who}`, time: m.time ?? now() },
    ]);
  }
  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }
  // The chip opens the list or, when it is already open, brings it to view.
  function showList() {
    setListOpen(true);
    requestAnimationFrame(() => {
      const list = document.getElementById("qlist");
      list?.scrollIntoView({ block: "nearest" });
      list?.focus({ preventScroll: true });
    });
  }
  function yes(q: Q, a: "Kyllä" | "Ei") {
    patch(q.id, { state: "answered", outcome: a });
    if (q.source === "live") {
      say({ who: "note", text: <>Vastasit Pin kysymykseen: {a}.</> });
      say({
        who: "pi",
        text:
          a === "Kyllä"
            ? "Poistin haaran release/2026-10. Jatkan julkaisun valmistelua."
            : "Jätin haaran paikalleen ja jatkan.",
      });
    } else {
      say({
        who: "note",
        text: (
          <>
            Vastasit listalta: <q>{q.text}</q> → {a}
          </>
        ),
      });
    }
    setNews(`Vastattu: ${q.text}`);
  }
  function quote(q: Q) {
    setQuoting(q.id);
    const samples = qs.map((x) => x.sample).filter(Boolean);
    if (!draft.trim() || samples.includes(draft)) setDraft(q.sample ?? "");
    requestAnimationFrame(() => {
      field.current?.scrollIntoView({ block: "nearest" });
      field.current?.focus({ preventScroll: true });
    });
    setNews(`Kysymys lainattu kenttään: ${q.text}`);
  }
  function notNow(q: Q) {
    patch(q.id, { state: "aside" });
    if (quoting === q.id) setQuoting(null);
    setNews(`Ei nyt: ${q.text}`);
  }
  function restore() {
    setQs((all) =>
      all.map((q) => (q.state === "aside" ? { ...q, state: "open" } : q)),
    );
    setNews("Sivuun pannut kysymykset palasivat.");
  }
  function send() {
    const text = draft.trim();
    if (!text) return;
    const q = qs.find((x) => x.id === quoting && isOpen(x));
    say({ who: "you", text, quote: q });
    setDraft("");
    setQuoting(null);
    setTyping(true);
    if (q) patch(q.id, { state: "sent" });
    // The agent, not the host, closes the question on its next reply.
    later(() => {
      setTyping(false);
      const all = qsNow.current;
      const torstai = /torstai/i.test(text);
      const target = q ?? (torstai ? all.find((x) => x.id === "paiva") : undefined);
      if (!target || !(isOpen(target) || target.state === "sent")) {
        say({
          who: "pi",
          text: "Kirjasin viestisi. Avoimet kysymykset eivät muuttuneet.",
        });
        return;
      }
      const left = all.filter(
        (x) => x.convo === "kevat" && isOpen(x) && x.id !== target.id,
      ).length;
      patch(target.id, { state: "answered", outcome: closedOutcome[target.id] });
      say({ who: "pi", text: closing[target.id]?.(text, left) ?? "Kirjasin." });
      say({
        who: "closed",
        text: (
          <>
            Pi sulki kysymyksen <q>{target.text}</q> → {closedOutcome[target.id]}
          </>
        ),
      });
      setNews(`Pi sulki kysymyksen: ${target.text}`);
    }, 450);
  }
  function obsolete() {
    patch("odota", {
      state: "obsolete",
      outcome: "tarkistus valmistui ennen julkaisua",
    });
    setWorkers(0);
    say({
      who: "pi",
      text: "Käännöstarkistus valmistui: ei virheitä. Kysymys odottamisesta jäi tarpeettomaksi, joten suljin sen.",
    });
    setNews("Yksi kysymys vanheni.");
  }
  function worker() {
    if (qs.some((q) => q.id === "termi")) return;
    setWorkers(1);
    const time = now();
    setQs((all) => [...all, workerQuestion(time)]);
    say({
      id: "m5",
      time,
      who: "pi",
      text: (
        <>
          Worker <code>kaannos-tarkistus</code> kysyy termistä, enkä voi päättää
          sitä puolestasi. Lisäsin sen listalle.
        </>
      ),
    });
    setNews("Uusi kysymys workerilta.");
  }
  function live() {
    if (qs.some((q) => q.id === "live")) return;
    const time = now();
    setQs((all) => [...all, liveQuestion(time)]);
    say({
      id: "m6",
      time,
      who: "pi",
      text: "Vanha julkaisuhaara on tiellä. Tarvitsen luvan ennen kuin jatkan.",
    });
    setNews("Pi odottaa vastausta.");
  }
  // Chip presets: one open question, then none.
  function only(keep: string[]) {
    setQs((all) =>
      all.map((q) =>
        q.convo !== "kevat"
          ? q
          : keep.includes(q.id)
            ? { ...q, state: "open" }
            : listed(q)
              ? { ...q, state: "answered", outcome: closedOutcome[q.id] ?? "vastattu" }
              : q,
      ),
    );
    setQuoting(null);
    setNews(keep.length ? "Yksi kysymys auki." : "Ei avoimia kysymyksiä.");
  }
  function reset() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setQs(initialQuestions());
    setMsgs(initialMessages());
    setWorkers(1);
    setDraft("");
    setQuoting(null);
    setTyping(false);
    setListOpen(!phone());
    clock.current = 48;
    setNews("Alkutilanne palautettu.");
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const mine = qs.filter((q) => q.convo === "kevat");
  const open = mine.filter(isOpen).sort(liveFirst);
  const aside = mine.filter((q) => q.state === "aside");
  const liveOpen = open.some((q) => q.source === "live");
  const section: "yours" | "running" | "quiet" =
    open.length ? "yours" : workers ? "running" : "quiet";
  const loanOpen = qs.some((q) => q.convo === "laina" && isOpen(q));
  const acts: Acts = { yes, quote, notNow, quoting };
  const quoted = qs.find((q) => q.id === quoting);
  const chip = (
    <QChip
      open={open.length}
      aside={aside.length}
      live={liveOpen}
      pressed={listOpen}
      onPress={showList}
    />
  );
  const listProps = {
    mine,
    acts,
    restore,
    close: () => setListOpen(false),
  };

  return (
    <>
      <header className="review">
        <div className="guide">
          <strong>Avoimet kysymykset 2</strong>
          {names.map((name, i) => (
            <span key={name} data-chosen={i === variant}>
              <b>{name}</b> {descriptions[i]}
            </span>
          ))}
        </div>
        <div className="controls">
          <b>Simulaatio</b>
          <button
            id="s-obsolete"
            disabled={!qs.some((q) => q.id === "odota" && isOpen(q))}
            onClick={obsolete}
          >
            Tarkistus valmistuu
          </button>
          <button
            id="s-worker"
            disabled={qs.some((q) => q.id === "termi")}
            onClick={worker}
          >
            Worker kysyy
          </button>
          <button
            id="s-live"
            disabled={qs.some((q) => q.id === "live")}
            onClick={live}
          >
            Pi kysyy nyt
          </button>
          <span className="sep" aria-hidden="true" />
          <b>Siru</b>
          <button id="s-one" onClick={() => only(["budjetti"])}>
            1 auki
          </button>
          <button id="s-zero" onClick={() => only([])}>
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
        data-list={listOpen ? "open" : "closed"}
      >
        <Rail
          section={section}
          open={open.length}
          aside={aside.length}
          live={liveOpen}
          loanOpen={loanOpen}
          sub={
            variant === 1 && listOpen ? <RailQuestions {...listProps} /> : null
          }
        />
        {variant === 2 && listOpen && <Panel {...listProps} />}
        <section className="convo" aria-label="Kevätjulkaisu">
          <div className="top">
            {variant === 2 && chip}
            <HabitatMark size={22} />
            <b>Kevätjulkaisu</b>
            <span className="ws">julkaisut</span>
            {workers > 0 && (
              <span className="chip run">
                <span className="dot" aria-hidden="true" /> 1 worker
              </span>
            )}
            <span className="facts">
              {variant === 1 && chip}
              <ModelChip />
              <Ring />
            </span>
          </div>
          <div className="body">
            <div className="feed">
              {msgs.map((m) => (
                <div key={m.id} id={`msg-${m.id}`}>
                  <Message m={m} />
                  <AskedNote
                    qs={mine.filter((q) => q.asked === m.id)}
                    show={showList}
                  />
                </div>
              ))}
              {typing && (
                <p className="typing">
                  <HabitatMark size={16} /> Pi kirjoittaa…
                </p>
              )}
            </div>
            {variant === 0 && listOpen && <Strip {...listProps} />}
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
                    aria-label="Näytä kysymys listalla"
                    onClick={showList}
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
                {variant === 0 && chip}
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
        </section>
      </main>
      <Picker index={variant} select={select} />
    </>
  );
}

function Rail({
  section,
  open,
  aside,
  live,
  loanOpen,
  sub,
}: {
  section: "yours" | "running" | "quiet";
  open: number;
  aside: number;
  live: boolean;
  loanOpen: boolean;
  sub: ReactNode;
}) {
  const kevat = (
    <li className="row-wrap">
      <div className="row current">
        <span className={`rdot ${section}`} aria-hidden="true" />
        <span className="rname">Kevätjulkaisu</span>
        <span className="rmeta">
          {live
            ? "Pi kysyy"
            : open
              ? `${open} ${open === 1 ? "kysymys" : "kysymystä"}`
              : aside
                ? `${aside} sivussa`
                : section === "running"
                  ? "1 worker"
                  : "valmis"}
        </span>
      </div>
      {sub}
    </li>
  );
  const loan = (
    <li className="row">
      <span
        className={`rdot ${loanOpen ? "yours" : "quiet"}`}
        aria-hidden="true"
      />
      <span className="rname">Asuntolainan vertailu</span>
      <span className="rmeta">{loanOpen ? "1 kysymys" : "sivussa"}</span>
    </li>
  );
  const yours = (section === "yours" ? 1 : 0) + (loanOpen ? 1 : 0);
  return (
    <nav className="rail" aria-label="Keskustelut">
      <div className="rhead">
        <HabitatMark size={20} />
        <b>Habitat</b>
      </div>
      <h3 id="rail-yours">
        Sinun vuorosi <span className="count">{yours}</span>
      </h3>
      <ul>
        {section === "yours" && kevat}
        {loanOpen && loan}
        {yours === 0 && <li className="empty">Ei mitään odottamassa</li>}
      </ul>
      <h3>
        Käynnissä{" "}
        <span className="count">{section === "running" ? 2 : 1}</span>
      </h3>
      <ul>
        {section === "running" && kevat}
        <li className="row">
          <span className="rdot running" aria-hidden="true" />
          <span className="rname">Varmuuskopiot</span>
          <span className="rmeta">ajossa</span>
        </li>
      </ul>
      <h3>Hiljaiset</h3>
      <ul>
        {section === "quiet" && kevat}
        {!loanOpen && loan}
        <li className="row">
          <span className="rdot quiet" aria-hidden="true" />
          <span className="rname">Viikkokatsaus</span>
          <span className="rmeta">ma</span>
        </li>
      </ul>
    </nav>
  );
}

function Message({ m }: { m: Msg }) {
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
    </div>
  );
}

// The reply says that it asked, not what; the line opens the list.
function AskedNote({ qs, show }: { qs: Q[]; show: () => void }) {
  if (!qs.length) return null;
  const open = qs.filter(isOpen).length;
  const aside = qs.filter((q) => q.state === "aside").length;
  const rest = [
    open ? `${open} auki` : "",
    aside ? `${aside} sivussa` : "",
  ].filter(Boolean);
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

type ListProps = {
  mine: Q[];
  acts: Acts;
  restore: () => void;
  close: () => void;
};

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

// ---- Direction 1: strip above the composer ---------------------------------

function Strip({ mine, acts, restore, close }: ListProps) {
  const open = mine.filter(isOpen).sort(liveFirst);
  const sent = mine.filter((q) => q.state === "sent");
  const aside = mine.filter((q) => q.state === "aside");
  const [chosen, setChosen] = useState<string | null>(null);
  // A question that arrives while the strip is open becomes the shown one.
  const seen = useRef(open.map((q) => q.id));
  const ids = open.map((q) => q.id).join(" ");
  useEffect(() => {
    const fresh = open.find((q) => !seen.current.includes(q.id));
    seen.current = open.map((q) => q.id);
    if (fresh) setChosen(fresh.id);
  }, [ids]);
  const tabs = [...open, ...sent];
  if (!tabs.length && !aside.length) return null;
  const current = open.find((q) => q.id === chosen) ?? open[0] ?? sent[0];
  return (
    <section
      id="qlist"
      tabIndex={-1}
      className="strip"
      aria-label="Avoimet kysymykset"
    >
      <div className="strip-head">
        <b>Odottaa sinua</b>
        <span className="muted">
          {open.length
            ? `${open.length} ${open.length === 1 ? "kysymys" : "kysymystä"}`
            : "Ei avoimia kysymyksiä"}
        </span>
        <AsideLine aside={aside} restore={restore} />
        <button className="quiet hide" onClick={close}>
          Pienennä
        </button>
      </div>
      {current && (
        <div className="strip-body">
          <ul className="tabs" role="list">
            {tabs.map((q) => (
              <li key={q.id}>
                <button
                  className="tab"
                  data-live={q.source === "live" || undefined}
                  aria-pressed={q === current}
                  onClick={() => setChosen(q.id)}
                >
                  <Mark q={q} /> {q.text}
                </button>
              </li>
            ))}
          </ul>
          <div
            className="strip-card"
            data-live={current.source === "live" || undefined}
            key={current.id}
          >
            <div className="qhead">
              <span className={`tag ${current.weight}`}>
                {stateWord(current)}
              </span>
              <SourceWord q={current} />
            </div>
            <p className="qtext">{current.text}</p>
            {current.detail && isOpen(current) && (
              <p className="detail">{current.detail}</p>
            )}
            <Options q={current} />
            <Actions q={current} acts={acts} />
          </div>
        </div>
      )}
    </section>
  );
}

// ---- Direction 2: under the conversation's row in the rail ------------------

function RailQuestions({ mine, acts, restore, close }: ListProps) {
  const items = [
    ...mine.filter(isOpen).sort(liveFirst),
    ...mine.filter((q) => q.state === "sent"),
  ];
  const aside = mine.filter((q) => q.state === "aside");
  if (!items.length && !aside.length) return null;
  return (
    <div
      id="qlist"
      tabIndex={-1}
      className="subq"
      role="group"
      aria-label="Kevätjulkaisun avoimet kysymykset"
    >
      <ol>
        {items.map((q) => (
          <li
            key={q.id}
            className="subitem"
            data-state={q.state}
            data-live={q.source === "live" || undefined}
          >
            <div className="subhead">
              <Mark q={q} />
              <span className="subtext">{q.text}</span>
            </div>
            {isOpen(q) && (q.source !== "reply" || q.weight === "ulos") && (
              <p className="submeta">
                {q.source === "reply" ? stateWord(q) : <SourceWord q={q} />}
              </p>
            )}
            <Actions q={q} acts={acts} compact />
          </li>
        ))}
      </ol>
      <div className="subfoot">
        <AsideLine aside={aside} restore={restore} />
        <button className="quiet hide" onClick={close}>
          Piilota
        </button>
      </div>
    </div>
  );
}

// ---- Direction 3: the conversation's own left panel -------------------------

function Panel({ mine, acts, restore, close }: ListProps) {
  const open = mine.filter(isOpen).sort(liveFirst);
  const sent = mine.filter((q) => q.state === "sent");
  const aside = mine.filter((q) => q.state === "aside");
  const settled = mine.filter(
    (q) => q.state === "answered" || q.state === "obsolete",
  );
  return (
    <aside
      id="qlist"
      tabIndex={-1}
      className="panel"
      aria-label="Avoimet kysymykset"
    >
      <div className="phead">
        <h2>Kysymykset</h2>
        <span className="muted">
          {open.length ? `${open.length} auki` : "ei avoimia"}
        </span>
        <button
          className="iconbtn hide"
          aria-label="Sulje kysymykset"
          onClick={close}
        >
          <Icon name="cross" aria-hidden="true" />
        </button>
      </div>
      {[...open, ...sent].map((q) => (
        <div
          key={q.id}
          className="pitem"
          data-state={q.state}
          data-live={q.source === "live" || undefined}
        >
          <div className="qhead">
            <span className={`tag ${q.weight}`}>{stateWord(q)}</span>
            <SourceWord q={q} />
          </div>
          <p className="qtext">{q.text}</p>
          {q.detail && isOpen(q) && <p className="detail">{q.detail}</p>}
          <Options q={q} />
          <Actions q={q} acts={acts} compact />
        </div>
      ))}
      {!open.length && !sent.length && !aside.length && (
        <p className="muted">Mikään ei odota sinua tässä keskustelussa.</p>
      )}
      <AsideLine aside={aside} restore={restore} />
      {settled.length > 0 && (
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
      )}
    </aside>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
