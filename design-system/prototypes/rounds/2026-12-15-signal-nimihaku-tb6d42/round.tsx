import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../../styles.css";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "./round.css";

export const title = "Signal · Mistä tunnistat keskustelun?";
export const check = {
  ready: "#search",
  clicks: [
    ["#pick1", "#pick2", "#sync", "#all", "summary", "#save", "#edit"],
    ["#compare", "#pick4", "#pick2", "#sync", "#save", "#edit"],
    ["#pick4", "#pick2", "#sync", "#review", "#save", "#edit"],
  ],
};

const directions = [
  ["Rivillä", "Koko numero näkyy kummankin Ainon alla."],
  ["Vertailu", "Yksi Aino-rivi avaa molemmat numerot."],
  ["Tarkistus", "Loppuosa nyt, koko numero lopuksi."],
];
const names = [
  "Eeli Koivu",
  "Aino Esimerkki",
  "",
  "Lukupiiri",
  "Aino Esimerkki",
  "Vilma Laakso",
  "Kalle Kivi",
  "Iiris Vuori",
  "Otso Ranta",
  "Tuuli Lehto",
  "Anni Niemi",
  "Risto Laine",
  "Östen Tammi",
  "Meri Puro",
  "Saara Salmi",
  "Hilla Kuusi",
];
const times = [
  "2 min sitten",
  "12 min sitten",
  "35 min sitten",
  "Tänään 9.10",
  "Eilen 18.20",
  "Eilen 14.15",
  "Eilen 9.40",
  "12.12.",
  "11.12.",
  "9.12.",
];
const chats = names.map((name, id) => ({
  id,
  name,
  time: times[id],
  group: id === 3,
  number:
    id === 3
      ? ""
      : "+358 40 000 " +
        (["1000", "1234", "3456", "", "5678"][id] ?? String(2000 + id)),
}));
const digits = (s: string) => s.replace(/\D/g, "");
const duplicate = (id: number) => id === 1 || id === 4;
const label = (id: number, synced: boolean) =>
  (id === 2 && synced ? "Sini Lehto" : names[id]) || chats[id].number;
const chip = (id: number, synced: boolean) =>
  label(id, synced) +
  (duplicate(id) || (id === 2 && synced)
    ? " · " + chats[id].number.slice(-4)
    : "");

function ChatPicker({ mode }: { mode: number }) {
  const [sync, setSync] = useState<"idle" | "waiting" | "done">("idle");
  const [draft, setDraft] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [page, setPage] = useState<"choose" | "review" | "done">("choose");
  const [all, setAll] = useState(false);
  // Keep the row under the pointer until the list is opened again.
  const [sortSynced, setSortSynced] = useState(false);
  const [query, setQuery] = useState("");
  const [compare, setCompare] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const synced = sync === "done";
  useEffect(() => {
    if (sync !== "waiting") return;
    const timer = setTimeout(() => setSync("done"), 3000);
    return () => clearTimeout(timer);
  }, [sync]);
  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [all, query]);
  function go(next: typeof page) {
    setPage(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function toggle(id: number) {
    setDraft((old) =>
      old.includes(id) ? old.filter((x) => x !== id) : [...old, id],
    );
  }
  const q = query.trim().toLocaleLowerCase("fi");
  const results = q
    ? chats.filter(
        (c) =>
          label(c.id, synced).toLocaleLowerCase("fi").includes(q) ||
          (/^[+\d ()-]+$/.test(q) &&
            digits(q) &&
            digits(c.number).includes(digits(q))),
      )
    : all
      ? [...chats].sort((a, b) =>
          label(a.id, sortSynced).localeCompare(label(b.id, sortSynced), "fi"),
        )
      : chats.slice(0, 10);
  const twins = results.filter((c) => duplicate(c.id));
  const needsReview =
    mode === 2 &&
    page === "choose" &&
    draft.some((id) => duplicate(id) || id === 2);
  const selected = (ids: number[]) =>
    ids.map((id) => chip(id, synced)).join(", ");
  function row(id: number, full = false) {
    const c = chats[id];
    const extra = duplicate(id) || (synced && id === 2);
    return (
      <label key={id} className="row">
        <input
          type="checkbox"
          id={"pick" + id}
          checked={draft.includes(id)}
          disabled={c.group}
          onChange={() => toggle(id)}
        />
        <span>
          {label(id, synced)}
          {extra && (
            <small>
              {!full && mode === 2 ? "••• " + c.number.slice(-4) : c.number}
            </small>
          )}
          {c.group && <small>Ryhmää ei voi valita</small>}
          {id === 2 && !synced && <small>Nimi ei tiedossa</small>}
        </span>
        <time>{c.time}</time>
      </label>
    );
  }
  return (
    <>
      <div className="tools">
        <span role="status">
          {synced
            ? "3456 → Sini Lehto"
            : sync === "waiting"
              ? "Haetaan nimiä…"
              : "Kokeilu · esimerkkitiedot"}
        </span>
        <button
          id="sync"
          disabled={sync !== "idle"}
          onClick={() => setSync("waiting")}
        >
          {synced ? "Nimi päivitetty" : "Simuloi synkronointi"}
        </button>
      </div>
      <section aria-labelledby="heading">
        <div className="intro">
          <strong>Signal</strong>
          <h1 id="heading" ref={heading} tabIndex={-1}>
            {page === "done"
              ? "Keskustelujen käyttöoikeudet"
              : page === "review"
                ? "Tarkista valitut keskustelut"
                : "Mitkä keskustelut agentti lukee?"}
          </h1>
          <p>
            {saved.length
              ? "Tallennettu kokeilussa: " + selected(saved)
              : "Agentti ei lue vielä mitään."}
          </p>
          {page !== "done" && (
            <details>
              <summary>
                Agentti voi myös lähettää valittuihin keskusteluihin viestejä
                nimissäsi. <b>Lisää</b>
              </summary>
              <p>
                Sama oikeus on muilla käyttäjätilisi ohjelmilla. Viestit voivat
                päätyä mallin tarjoajalle ja jaetun keskustelun historiaan.
                Valinnan poisto ei poista jo luettua.
              </p>
              <p>
                Vanhoja viestejä ei tuoda. Yhteys käyttää epävirallista
                Signal-asiakasta.
              </p>
            </details>
          )}
        </div>
        {page === "choose" && (
          <>
            <input
              id="search"
              type="search"
              placeholder="Hae nimellä tai numerolla"
              aria-label="Hae nimellä tai numerolla"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {!!draft.length && (
              <div className="chips">
                {draft.map((id) => (
                  <button
                    key={id}
                    aria-label={"Poista " + chip(id, synced)}
                    onClick={() => toggle(id)}
                  >
                    {chip(id, synced)} ×
                  </button>
                ))}
              </div>
            )}
            <div className="bar">
              <b>
                {q
                  ? "Osumat · " + results.length
                  : all
                    ? "Kaikki A–Ö"
                    : "Viimeisimmät · 10"}
              </b>
              {q ? (
                <button onClick={() => setQuery("")}>Tyhjennä haku</button>
              ) : (
                <button
                  id="all"
                  onClick={() => {
                    setSortSynced(synced);
                    setAll(!all);
                  }}
                >
                  {all
                    ? "Näytä viimeisimmät"
                    : `Näytä kaikki ${chats.length} A–Ö`}
                </button>
              )}
            </div>
            <div className="list" ref={list}>
              {!results.length && <p>Ei osumia. Kokeile numeron loppuosaa.</p>}
              {results.map((c) => {
                if (mode !== 1 || twins.length !== 2 || !duplicate(c.id))
                  return row(c.id);
                if (c !== twins[0]) return null;
                return (
                  <div key="pair" className="pair">
                    <button
                      id="compare"
                      aria-expanded={compare}
                      onClick={() => setCompare(!compare)}
                    >
                      <span>
                        Aino Esimerkki <small>2 keskustelua</small>
                      </span>
                      {compare ? "Sulje vertailu −" : "Vertaa +"}
                    </button>
                    {compare && twins.map((t) => row(t.id))}
                  </div>
                );
              })}
            </div>
          </>
        )}
        {page === "review" && (
          <div className="list">{draft.map((id) => row(id, true))}</div>
        )}
        <footer>
          {page === "done" ? (
            <button
              id="edit"
              onClick={() => {
                setQuery("");
                go("choose");
              }}
            >
              Muuta
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  if (page === "review") go("choose");
                  else {
                    setDraft(saved);
                    go("done");
                  }
                }}
              >
                {page === "review" ? "Takaisin" : "Peruuta"}
              </button>
              <button
                className="primary"
                disabled={!draft.length && !saved.length}
                id={needsReview ? "review" : "save"}
                onClick={() => {
                  if (needsReview) return go("review");
                  setSaved(draft);
                  go("done");
                }}
              >
                {needsReview ? "Tarkista" : "Tallenna"} ({draft.length})
              </button>
            </>
          )}
        </footer>
      </section>
    </>
  );
}

function Round() {
  const [theme, setTheme] = useState(initialTheme());
  const [mode, setMode] = useState(() =>
    Math.max(
      0,
      ["1", "2", "3"].indexOf(
        new URLSearchParams(location.search).get("v") ?? "",
      ),
    ),
  );
  const [run, setRun] = useState(0);
  const picker = useRef<HTMLElement>(null);
  function select(i: number) {
    setMode(i);
    setRun((r) => r + 1);
    const url = new URL(location.href);
    url.searchParams.set("v", String(i + 1));
    try {
      history.replaceState(null, "", url);
    } catch {
      /* opaque Habitat view */
    }
  }
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useLayoutEffect(() => {
    const nav = picker.current!;
    const item = nav.querySelector<HTMLElement>("[data-active]")!;
    const highlight = nav.querySelector<HTMLElement>(
      ".proto-picker-highlight",
    )!;
    function move() {
      highlight.style.width = item.offsetWidth + "px";
      highlight.style.transform = `translateX(${item.offsetLeft}px)`;
    }
    move();
    window.addEventListener("resize", move);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => nav.setAttribute("data-ready", "")),
    );
    function key(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
        target.isContentEditable ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.shiftKey
      )
        return;
      if (/^[123]$/.test(e.key)) select(Number(e.key) - 1);
      if (e.key === "ArrowRight") select((mode + 1) % 3);
      if (e.key === "ArrowLeft") select((mode + 2) % 3);
      if (e.key.toLowerCase() === "r") select(mode);
    }
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", move);
      document.removeEventListener("keydown", key);
    };
  }, [mode]);
  return (
    <>
      <main>
        <header>
          <div className="bar">
            <b>Milloin koko numero näkyy?</b>
            <select
              aria-label="Teema"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              <option value="light">Päivä</option>
              <option value="dark">Yö</option>
              <option value="contrast">Kontrasti</option>
            </select>
          </div>
          {directions.map(([name, text], i) => (
            <div key={name} className={i === mode ? "active" : ""}>
              <b>
                {i + 1} {name}
              </b>{" "}
              {text}
            </div>
          ))}
        </header>
        <ChatPicker key={run} mode={mode} />
      </main>
      <nav
        ref={picker}
        className="proto-picker"
        aria-label="Prototype variants"
      >
        <span className="proto-picker-highlight" aria-hidden="true" />
        {directions.map(([name], i) => (
          <button
            key={name}
            className="proto-picker-item"
            data-active={mode === i ? "" : undefined}
            aria-current={mode === i ? "true" : undefined}
            onClick={() => select(i)}
          >
            {name}
          </button>
        ))}
        <span className="proto-picker-divider" aria-hidden="true" />
        <button
          className="proto-picker-item proto-picker-replay"
          aria-label="Aloita alusta (R)"
          onClick={() => select(mode)}
        >
          ↻
        </button>
      </nav>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Round />);
