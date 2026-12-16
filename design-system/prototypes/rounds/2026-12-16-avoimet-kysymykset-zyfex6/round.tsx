import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../lib/picker.css";
import "./round.css";

export const title = "Avoimet kysymykset · Missä lista asuu";
// Same story in every direction: quick yes/no, a partial answer written in the
// conversation, Ei nyt, a question going stale, a worker's question, a live
// blocking question, everything set aside (the rail drops), then Nosta.
export const check = {
  ready: "#rail-yours",
  clicks: [
    [
      "#q-teenko-yes",
      "#send",
      "#q-tilaajat-notnow",
      "#s-obsolete",
      "#s-worker",
      "#q-termi-0",
      "#s-live",
      "#live-yes",
      "#q-budjetti-notnow",
      "#restore",
      "#reset",
    ],
    [
      "#q-teenko-yes",
      "#send",
      "#q-tilaajat-notnow",
      "#s-obsolete",
      "#s-worker",
      "#q-termi-0",
      "#s-live",
      "#live-yes",
      "#q-budjetti-notnow",
      "#restore",
      "#reset",
    ],
    [
      "#q-teenko-yes",
      "#send",
      "#q-tilaajat-notnow",
      "#s-obsolete",
      "#s-worker",
      "#q-termi-0",
      "#s-live",
      "#live-yes",
      "#q-budjetti-notnow",
      "#restore",
      "#reset",
    ],
  ],
};

document.documentElement.dataset.theme = initialTheme([
  "light",
  "dark",
  "contrast",
]);
const names = ["Nauha", "Kohdallaan", "Lista"];
const descriptions = [
  "Kiinnitetty Odottaa sinua -nauha kirjoituskentän yllä.",
  "Kortti siinä kohdassa, jossa kysyttiin, ja laskuri yläpalkissa.",
  "Sivupaneeli kaikkien keskustelujen avoimista kysymyksistä.",
];
const param = Number(new URLSearchParams(location.search).get("v")) - 1;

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

type State = "open" | "answered" | "aside" | "obsolete";
type Source = "reply" | "worker" | "live";
type Q = {
  id: string;
  convo: "kevat" | "laina";
  source: Source;
  weight: "nopea" | "päätös" | "ulos";
  text: string;
  detail?: string;
  options?: string[];
  free?: string; // placeholder for a free-text answer
  state: State;
  outcome?: string; // answer or reason, as the person sees it
  by?: "element" | "message";
  asked: string; // which message asked it
  time: string;
};

const initialQuestions = (): Q[] => [
  {
    id: "teenko",
    convo: "kevat",
    source: "reply",
    weight: "nopea",
    text: "Teenkö saman muutoksen englanninkieliseen ohjeeseen?",
    options: ["Kyllä", "Ei"],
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
    options: ["Lähetä julkaisupäivänä", "Näytä teksti ensin"],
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
    free: "esim. 300 €",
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
    options: ["Odotetaan", "Julkaise heti"],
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
    options: ["Vain kiinteä", "Molemmat"],
    state: "open",
    asked: "x",
    time: "eilen",
  },
];

const workerQuestion = (): Q => ({
  id: "termi",
  convo: "kevat",
  source: "worker",
  weight: "nopea",
  text: "Kirjoitetaanko ohjeeseen ”sivutyö” vai ”spinoff”?",
  detail: "Worker kaannos-tarkistus kysyy pääagentin kautta.",
  options: ["sivutyö", "spinoff"],
  state: "open",
  asked: "m5",
  time: "10.44",
});

const liveQuestion = (): Q => ({
  id: "live",
  convo: "kevat",
  source: "live",
  weight: "ulos",
  text: "Saanko poistaa vanhan julkaisuhaaran release/2026-10?",
  detail: "Pi on pysähtynyt odottamaan vastausta.",
  options: ["Kyllä", "Ei"],
  state: "open",
  asked: "m6",
  time: "10.47",
});

type Msg = {
  id: string;
  who: "you" | "pi" | "note";
  time: string;
  text: ReactNode;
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

// ---- Pieces ----------------------------------------------------------------

function Mark({ q }: { q: Q }) {
  if (q.state === "answered")
    return (
      <span className="qmark done" aria-hidden="true">
        ✓
      </span>
    );
  if (q.state === "obsolete")
    return (
      <span className="qmark stale" aria-hidden="true">
        –
      </span>
    );
  if (q.state === "aside")
    return (
      <span className="qmark aside" aria-hidden="true">
        ·
      </span>
    );
  return (
    <span className={`qmark open ${q.source}`} aria-hidden="true">
      ?
    </span>
  );
}

function stateWord(q: Q) {
  if (q.state === "answered")
    return q.by === "message" ? "Vastattu viestissäsi" : "Vastattu";
  if (q.state === "obsolete") return "Ei enää ajankohtainen";
  if (q.state === "aside") return "Ei nyt";
  if (q.source === "live") return "Pysäyttää työn";
  return weightLabel[q.weight];
}

function Answer({
  q,
  answer,
  notNow,
  compact,
}: {
  q: Q;
  answer: (q: Q, a: string) => void;
  notNow?: (q: Q) => void;
  compact?: boolean;
}) {
  const [text, setText] = useState("");
  if (!isOpen(q)) return null;
  const prefix = q.source === "live" ? "live" : `q-${q.id}`;
  return (
    <div className="answer" data-compact={compact || undefined}>
      {q.options?.map((o, i) => (
        <button
          key={o}
          id={
            q.options!.length === 2 && q.options![0] === "Kyllä"
              ? `${prefix}-${i === 0 ? "yes" : "no"}`
              : `${prefix}-${i}`
          }
          className={i === 0 ? "primary" : undefined}
          onClick={() => answer(q, o)}
        >
          {o}
        </button>
      ))}
      {q.free && (
        <form
          className="free"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) answer(q, text.trim());
          }}
        >
          <input
            aria-label={q.text}
            placeholder={q.free}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button id={`${prefix}-send`} className="primary">
            Vastaa
          </button>
        </form>
      )}
      {q.source === "live" ? (
        <button className="quiet" onClick={() => answer(q, "Peruit kysymyksen")}>
          Peruuta kysymys
        </button>
      ) : (
        notNow && (
          <button
            id={`${prefix}-notnow`}
            className="quiet"
            onClick={() => notNow(q)}
          >
            Ei nyt
          </button>
        )
      )}
    </div>
  );
}

function Outcome({ q }: { q: Q }) {
  if (isOpen(q)) return null;
  return (
    <span className="outcome">
      {stateWord(q)}
      {q.outcome ? `: ${q.outcome}` : ""}
    </span>
  );
}

// ---- App -------------------------------------------------------------------

function App() {
  const [variant, setVariant] = useState(names[param] ? param : 0);
  const [qs, setQs] = useState<Q[]>(initialQuestions);
  const [msgs, setMsgs] = useState<Msg[]>(initialMessages);
  const [workers, setWorkers] = useState(1);
  const [draft, setDraft] = useState(
    "Torstai käy. Budjetista päätän huomenna, kun näen tarjouksen.",
  );
  const [news, setNews] = useState("");
  const [focus, setFocus] = useState<string | null>(null);
  const [panel, setPanel] = useState(true);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const clock = useRef(48);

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
  function say(who: Msg["who"], text: ReactNode, id?: string, time = now()) {
    setMsgs((m) => [
      ...m,
      { id: id ?? `m${m.length + 1}-${who}`, who, time, text },
    ]);
  }
  function answer(q: Q, a: string) {
    patch(q.id, { state: "answered", outcome: a, by: "element" });
    if (q.source === "live") {
      say("note", <>Vastasit Pin kysymykseen: {a}.</>);
      say(
        "pi",
        a === "Kyllä"
          ? "Poistin haaran release/2026-10. Jatkan julkaisun valmistelua."
          : "Jätin haaran paikalleen ja jatkan.",
      );
    } else if (q.convo === "kevat") {
      say(
        "note",
        <>
          Vastasit listalta: <q>{q.text}</q> → {a}
        </>,
      );
    }
    setNews(`Vastattu: ${q.text}`);
  }
  function notNow(q: Q) {
    patch(q.id, { state: "aside" });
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
    say("you", text);
    setDraft("");
    const date = qs.find((q) => q.id === "paiva");
    if (/torstai/i.test(text) && date && isOpen(date)) {
      patch("paiva", {
        state: "answered",
        outcome: "To 14.1.",
        by: "message",
      });
      const left = qs.filter(
        (q) => q.convo === "kevat" && isOpen(q) && q.id !== "paiva",
      ).length;
      say(
        "pi",
        <>
          Julkaisupäivä on torstai 14.1. Budjetti jää auki huomiseen.{" "}
          {left > 0 && <>Listalla on vielä {left} avointa.</>}
        </>,
      );
      setNews("Pi kirjasi julkaisupäivän viestistäsi. Muut jäivät auki.");
    } else {
      say("pi", "Kirjasin viestisi. Avoimet kysymykset eivät muuttuneet.");
    }
  }
  function obsolete() {
    patch("odota", {
      state: "obsolete",
      outcome: "tarkistus valmistui ennen julkaisua",
    });
    setWorkers(0);
    say(
      "pi",
      "Käännöstarkistus valmistui: ei virheitä. Kysymys odottamisesta jäi tarpeettomaksi, joten suljin sen.",
    );
    setNews("Yksi kysymys vanheni.");
  }
  function worker() {
    if (qs.some((q) => q.id === "termi")) return;
    setWorkers(1);
    const time = now();
    setQs((all) => [...all, { ...workerQuestion(), time }]);
    say(
      "pi",
      <>
        Worker <code>kaannos-tarkistus</code> kysyy termistä, enkä voi päättää
        sitä puolestasi. Lisäsin sen listalle.
      </>,
      "m5",
      time,
    );
    setNews("Uusi kysymys workerilta.");
  }
  function live() {
    if (qs.some((q) => q.id === "live")) return;
    const time = now();
    setQs((all) => [...all, { ...liveQuestion(), time }]);
    say(
      "pi",
      "Vanha julkaisuhaara on tiellä. Tarvitsen luvan ennen kuin jatkan.",
      "m6",
      time,
    );
    setNews("Pi odottaa vastausta.");
  }
  function reset() {
    setQs(initialQuestions());
    setMsgs(initialMessages());
    setWorkers(1);
    setDraft("Torstai käy. Budjetista päätän huomenna, kun näen tarjouksen.");
    setFocus(null);
    setPanel(true);
    clock.current = 48;
    setNews("Alkutilanne palautettu.");
  }

  const mine = qs.filter((q) => q.convo === "kevat");
  const open = mine.filter(isOpen);
  const aside = mine.filter((q) => q.state === "aside");
  const liveOpen = mine.some((q) => q.source === "live" && isOpen(q));
  const section: "yours" | "running" | "quiet" =
    liveOpen || open.length ? "yours" : workers ? "running" : "quiet";
  const loanOpen = qs.some((q) => q.convo === "laina" && isOpen(q));

  const shared = { answer, notNow };

  return (
    <>
      <header className="review">
        <div className="guide">
          <strong>Avoimet kysymykset</strong>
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
      <main className="app" data-layout={variant}>
        <Rail
          section={section}
          open={open.length}
          aside={aside.length}
          live={liveOpen}
          loanOpen={loanOpen}
        />
        <section className="convo" aria-label="Kevätjulkaisu">
          <div className="top">
            <HabitatMark size={22} />
            <b>Kevätjulkaisu</b>
            <span className="ws">julkaisut</span>
            {workers > 0 && (
              <span className="chip run">
                <span className="dot" aria-hidden="true" /> 1 worker
              </span>
            )}
            {variant === 1 && (
              <Counter
                open={open}
                aside={aside.length}
                restore={restore}
                go={(id) => {
                  setFocus(id);
                  document
                    .getElementById(`card-${id}`)
                    ?.scrollIntoView({ block: "center", behavior: "smooth" });
                }}
              />
            )}
            {variant === 2 && (
              <button
                className="chip toggle"
                aria-expanded={panel}
                onClick={() => setPanel(!panel)}
              >
                Kysymykset {open.length + (loanOpen ? 1 : 0)}
              </button>
            )}
          </div>
          <div className="body">
            <div className="feed">
              {msgs.map((m) => (
                <div key={m.id}>
                  <Message m={m} />
                  {variant === 1 ? (
                    <InlineCards
                      qs={mine.filter((q) => q.asked === m.id)}
                      focus={focus}
                      {...shared}
                    />
                  ) : (
                    <AskedNote
                      qs={mine.filter((q) => q.asked === m.id)}
                      where={variant === 0 ? "alla" : "listalla"}
                    />
                  )}
                </div>
              ))}
            </div>
            {variant === 0 && (
              <Strip open={open} aside={aside} restore={restore} {...shared} />
            )}
            <footer className="composer">
              <textarea
                aria-label="Viesti agentille"
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button
                id="send"
                className="primary"
                disabled={!draft.trim()}
                onClick={send}
              >
                Lähetä
              </button>
            </footer>
          </div>
        </section>
        {variant === 2 && (
          <Panel
            hidden={!panel}
            qs={qs}
            restore={restore}
            {...shared}
          />
        )}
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
}: {
  section: "yours" | "running" | "quiet";
  open: number;
  aside: number;
  live: boolean;
  loanOpen: boolean;
}) {
  const kevat = (
    <li className="row current">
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
    </li>
  );
  const loan = (
    <li className="row">
      <span className={`rdot ${loanOpen ? "yours" : "quiet"}`} aria-hidden="true" />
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
        Käynnissä <span className="count">{section === "running" ? 2 : 1}</span>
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
  return (
    <div className={`msg ${m.who}`}>
      <div className="by">
        {m.who === "pi" ? <HabitatMark size={16} /> : null}
        <b>{m.who === "pi" ? "Pi" : "Sinä"}</b> <time>{m.time}</time>
      </div>
      <p>{m.text}</p>
    </div>
  );
}

// Directions 1 and 3: the reply says that it asked, not what.
function AskedNote({ qs, where }: { qs: Q[]; where: string }) {
  if (!qs.length) return null;
  const open = qs.filter(isOpen).length;
  return (
    <p className="asked">
      <span className="qmark open reply" aria-hidden="true">
        ?
      </span>
      {qs.length === 1 ? "Kysyi 1 asian" : `Kysyi ${qs.length} asiaa`} ·{" "}
      {open ? `${open} auki, ${where}` : "kaikki käsitelty"}
    </p>
  );
}

// ---- Direction 1: pinned strip above the composer ----------------------------

function Strip({
  open,
  aside,
  restore,
  answer,
  notNow,
}: {
  open: Q[];
  aside: Q[];
  restore: () => void;
  answer: (q: Q, a: string) => void;
  notNow: (q: Q) => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  // A question that arrives while the strip is open becomes the shown one.
  const seen = useRef(open.map((q) => q.id));
  const ids = open.map((q) => q.id).join(" ");
  useEffect(() => {
    const fresh = open.find((q) => !seen.current.includes(q.id));
    seen.current = open.map((q) => q.id);
    if (fresh) setChosen(fresh.id);
  }, [ids]);
  // Live question first: it is the one that stops work.
  const ordered = [...open].sort(
    (a, b) => Number(b.source === "live") - Number(a.source === "live"),
  );
  const current = ordered.find((q) => q.id === chosen) ?? ordered[0];
  return (
    <section className="strip" aria-label="Odottaa sinua">
      <div className="strip-head">
        <b>Odottaa sinua</b>
        <span className="muted">
          {open.length
            ? `${open.length} ${open.length === 1 ? "kysymys" : "kysymystä"}`
            : "Ei avoimia kysymyksiä"}
        </span>
        {aside.length > 0 && (
          <button id="restore" className="link" onClick={restore}>
            {aside.length} sivussa · Palauta
          </button>
        )}
      </div>
      {current && (
        <div className="strip-body">
          <ul className="tabs" role="list">
            {ordered.map((q) => (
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
          >
            <div className="qhead">
              <span className={`tag ${current.weight}`}>
                {stateWord(current)}
              </span>
              <SourceWord q={current} />
            </div>
            <p className="qtext">{current.text}</p>
            {current.detail && <p className="detail">{current.detail}</p>}
            <Answer q={current} answer={answer} notNow={notNow} />
          </div>
        </div>
      )}
    </section>
  );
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

// ---- Direction 2: cards where they were asked + header counter ---------------

function InlineCards({
  qs,
  focus,
  answer,
  notNow,
}: {
  qs: Q[];
  focus: string | null;
  answer: (q: Q, a: string) => void;
  notNow: (q: Q) => void;
}) {
  if (!qs.length) return null;
  return (
    <ol className="cards">
      {qs.map((q) => (
        <li
          key={q.id}
          id={`card-${q.id}`}
          className="card"
          data-state={q.state}
          data-live={q.source === "live" || undefined}
          data-focus={focus === q.id || undefined}
        >
          <div className="qhead">
            <Mark q={q} />
            <span className="qtext">{q.text}</span>
            {isOpen(q) && (
              <span className={`tag ${q.weight}`}>{stateWord(q)}</span>
            )}
          </div>
          {isOpen(q) && q.detail && <p className="detail">{q.detail}</p>}
          <Outcome q={q} />
          <Answer q={q} answer={answer} notNow={notNow} compact />
        </li>
      ))}
    </ol>
  );
}

function Counter({
  open,
  aside,
  restore,
  go,
}: {
  open: Q[];
  aside: number;
  restore: () => void;
  go: (id: string) => void;
}) {
  const [i, setI] = useState(0);
  return (
    <span className="counter">
      {open.length > 0 ? (
        <button
          className="chip yours"
          onClick={() => {
            const q = open[i % open.length];
            go(q.id);
            setI(i + 1);
          }}
        >
          <span className="qmark open reply" aria-hidden="true">
            ?
          </span>
          {open.length} odottaa · Seuraava
        </button>
      ) : (
        <span className="chip">Ei avoimia kysymyksiä</span>
      )}
      {aside > 0 && (
        <button id="restore" className="chip" onClick={restore}>
          {aside} sivussa · Palauta
        </button>
      )}
    </span>
  );
}

// ---- Direction 3: side list across conversations ----------------------------

function Panel({
  hidden,
  qs,
  restore,
  answer,
  notNow,
}: {
  hidden: boolean;
  qs: Q[];
  restore: () => void;
  answer: (q: Q, a: string) => void;
  notNow: (q: Q) => void;
}) {
  const groups: [string, Q[]][] = [
    ["Kevätjulkaisu", qs.filter((q) => q.convo === "kevat")],
    ["Asuntolainan vertailu", qs.filter((q) => q.convo === "laina")],
  ];
  const settled = qs.filter(
    (q) => q.state === "answered" || q.state === "obsolete",
  );
  const aside = qs.filter((q) => q.state === "aside");
  return (
    <aside className="panel" hidden={hidden} aria-label="Avoimet kysymykset">
      <h2>Avoimet kysymykset</h2>
      {groups.map(([name, list]) => {
        const open = list
          .filter(isOpen)
          .sort(
            (a, b) =>
              Number(b.source === "live") - Number(a.source === "live"),
          );
        if (!open.length) return null;
        return (
          <section key={name} className="pgroup">
            <h3>{name}</h3>
            {open.map((q) => (
              <div
                key={q.id}
                className="pitem"
                data-live={q.source === "live" || undefined}
              >
                <div className="qhead">
                  <span className={`tag ${q.weight}`}>{stateWord(q)}</span>
                  <SourceWord q={q} />
                </div>
                <p className="qtext">{q.text}</p>
                {q.detail && <p className="detail">{q.detail}</p>}
                <Answer q={q} answer={answer} notNow={notNow} compact />
              </div>
            ))}
          </section>
        );
      })}
      {!qs.some(isOpen) && <p className="muted">Mikään ei odota sinua.</p>}
      {aside.length > 0 && (
        <section className="pgroup">
          <h3>
            Sivussa{" "}
            <button id="restore" className="link" onClick={restore}>
              Palauta kaikki
            </button>
          </h3>
          {aside.map((q) => (
            <p key={q.id} className="settled">
              <Mark q={q} /> {q.text}
            </p>
          ))}
        </section>
      )}
      {settled.length > 0 && (
        <details className="pgroup">
          <summary>Käsitellyt ({settled.length})</summary>
          {settled.map((q) => (
            <p key={q.id} className="settled">
              <Mark q={q} /> {q.text} <Outcome q={q} />
            </p>
          ))}
        </details>
      )}
    </aside>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
