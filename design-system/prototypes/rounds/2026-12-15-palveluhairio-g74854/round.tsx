import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Callout } from "../../../../web/src/components/Callout";
import { ConnectionBanner } from "../../../../web/src/components/Status";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { resetLanguageForTests } from "../../../../web/src/i18n";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../lib/picker.css";
import "./round.css";

export const title = "Palveluhäiriö · Ilmoituksen paikka ja tiheys";
export const check = {
  ready: "#gap",
  clicks: [
    [
      "#gap",
      "#gap",
      "#recover",
      "#verify",
      "#expired",
      "#login",
      "#confirm",
      "#reset",
    ],
    [
      "#gap",
      "#gap",
      "#recover",
      "#verify",
      "#expired",
      "#login",
      "#confirm",
      "#reset",
    ],
    [
      "#gap",
      "#gap",
      "#recover",
      "#verify",
      "#expired",
      "#login",
      "#confirm",
      "#reset",
    ],
  ],
};
resetLanguageForTests("fi");
document.documentElement.dataset.theme = initialTheme();
const names = ["Rivi", "Laatikko", "Vierus"];
const descriptions = [
  "Tieto jatkuu työn omalla rivillä.",
  "Työn alla on erillinen ilmoitus.",
  "Tieto on vieressä tai sisennettynä.",
];
const param = Number(new URLSearchParams(location.search).get("v")) - 1;

// Keep the scenario (including the draft) intact when comparing treatments.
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
        el.isContentEditable ||
        document.querySelector("dialog[open]")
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

type Notice = {
  heading: string;
  text: string;
  action?: ReactNode;
  waiting?: boolean;
  stale?: boolean;
};
function Operation({
  variant,
  label,
  notice,
  children,
}: {
  variant: number;
  label: string;
  notice?: Notice;
  children?: ReactNode;
}) {
  const mark = notice?.stale ? (
    <Icon name="info" width={16} height={16} />
  ) : notice?.waiting ? (
    <span className="ah-warning-spin" />
  ) : (
    <Icon name="warning" width={16} height={16} />
  );
  return (
    <section aria-label={label} className="operation">
      <div className="job">
        <strong>{label}</strong>
        {children}
      </div>
      {notice &&
        (variant === 1 ? (
          <Callout
            role="note"
            tone={notice.waiting ? "neutral" : "warning"}
            mark={mark}
            title={notice.heading}
            action={notice.action}
          >
            {notice.text}
          </Callout>
        ) : (
          <div className="note">
            <span aria-hidden="true">{mark}</span>
            <div>
              <strong>{notice.heading}</strong> {notice.text} {notice.action}
            </div>
          </div>
        ))}
    </section>
  );
}

type Reply = "retry" | "expired" | "answered" | "signed";
function App() {
  const [variant, setVariant] = useState(names[param] ? param : 0);
  const [gap, setGap] = useState(false);
  const [reply, setReply] = useState<Reply>("retry");
  const [verified, setVerified] = useState(false);
  const [draft, setDraft] = useState("Entä kokoushuone?");
  const [news, setNews] = useState("");
  const login = useRef<HTMLDialogElement>(null);
  const calendar = useRef<HTMLParagraphElement>(null);
  const signed = useRef<HTMLParagraphElement>(null);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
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
  function reset() {
    setGap(false);
    setReply("retry");
    setVerified(false);
    setNews("Alkutilanne palautettu.");
  }
  const write: Notice = {
    heading: "Microsoft ei vahvistanut ajanmuutosta.",
    text: "Aika on voinut muuttua. Habitat ei toistanut muutosta.",
    action: (
      <button
        id="verify"
        disabled={gap}
        onClick={() => {
          setVerified(true);
          requestAnimationFrame(() => calendar.current?.focus());
        }}
      >
        Tarkista tulos
      </button>
    ),
  };
  const model: Notice | undefined =
    reply === "retry"
      ? {
          heading: gap
            ? "OpenAI rajoitti pyyntöjä."
            : "OpenAI rajoittaa pyyntöjä.",
          stale: gap,
          text: gap
            ? "Viimeisin tieto: vastaus jäi kesken ja uusi yritys oli käynnissä."
            : "Vastaus jäi kesken. Pi yrittää automaattisesti uudelleen.",
          waiting: true,
        }
      : reply === "expired"
        ? {
            heading: "ChatGPT-kirjautumisesi on vanhentunut.",
            text: "Vastaus jäi kesken. Jatkaminen vaatii kirjautumisen.",
            action: (
              <button
                id="login"
                disabled={gap}
                onClick={() => login.current?.showModal()}
              >
                Kirjaudu uudelleen
              </button>
            ),
          }
        : undefined;
  return (
    <>
      <header className="review">
        <div className="guide">
          <strong>Ilmoituksen paikka ja tiheys</strong>
          {names.map((name, i) => (
            <span key={name} data-chosen={i === variant}>
              <b>{name}</b> {descriptions[i]}
            </span>
          ))}
        </div>
        <div className="controls">
          <b>Simulaatio</b>
          <button
            id="gap"
            onClick={() => {
              setGap(!gap);
              setNews(gap ? "Yhteys Habitatiin palautui." : "");
            }}
          >
            {gap ? "Palauta yhteys" : "Katkaise yhteys"}
          </button>
          <button
            id="recover"
            disabled={gap || reply !== "retry"}
            onClick={() => {
              setReply("answered");
              setNews("Pi sai vastauksen.");
            }}
          >
            Uusi yritys onnistuu
          </button>
          <button
            id="expired"
            disabled={gap || reply === "expired"}
            onClick={() => {
              setReply("expired");
              setNews("ChatGPT-kirjautumisesi on vanhentunut.");
            }}
          >
            Kirjautuminen vanhenee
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
              <option value="contrast">Kontrasti</option>
            </select>
          </label>
        </div>
      </header>
      <main data-layout={variant}>
        <div className="top">
          <HabitatMark size={26} />
          <b>Suunnittelupalaveri</b>
          <span>Tiimityö</span>
        </div>
        <ConnectionBanner
          state={gap ? "reconnecting" : "online"}
          lastConfirmedAt="10.14"
        />
        <div className="sr" role="status">
          {news}
        </div>
        <article>
          <div className="request">
            <div className="by">
              Sinä <time>10.13</time>
            </div>
            Siirrä torstain suunnittelupalaveri klo 14:ään ja tee lyhyt
            asialista muistiinpanoista.
          </div>
          <div className="by">
            <HabitatMark size={18} />
            <b>Pi</b> <code>OpenAI</code>
            <time>10.14</time>
          </div>
          <div className="thread">
            <Operation
              label="Kalenterimerkinnän siirto"
              variant={variant}
              notice={verified ? undefined : write}
            >
              <span>Pyyntö: torstai klo 13 → 14</span>
              {verified && (
                <p tabIndex={-1} ref={calendar}>
                  Microsoft ei vahvistanut siirtoa heti. Tarkistin kalenterin:
                  suunnittelupalaveri alkaa torstaina klo 14.
                </p>
              )}
            </Operation>
            <Operation
              label="Asialistan laatiminen"
              variant={variant}
              notice={model}
            >
              {reply === "answered" && (
                <p>
                  Asialista: kevään aikataulu, työnjako ja seuraavan tapaamisen
                  ajankohta.
                </p>
              )}
              {reply === "signed" && (
                <p tabIndex={-1} ref={signed}>
                  Vastaus jäi kesken. Kirjautuminen on nyt vahvistettu. Voit
                  pyytää asialistan erikseen.
                </p>
              )}
            </Operation>
          </div>
          <footer>
            <textarea
              aria-label="Viestiluonnos"
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <small>
              Luonnos ·{" "}
              {gap
                ? "Lähettäminen odottaa yhteyttä."
                : "Simulaatiossa viestejä ei lähetetä."}
            </small>
          </footer>
        </article>
      </main>
      <dialog ref={login} aria-labelledby="signin">
        <strong id="signin">ChatGPT · Kirjautumisen simulaatio</strong>
        <p>Tässä kokeilussa ei käytetä oikeaa tiliä.</p>
        <button onClick={() => login.current?.close()}>Peruuta</button>{" "}
        <button
          id="confirm"
          onClick={() => {
            login.current?.close();
            setReply("signed");
            requestAnimationFrame(() => signed.current?.focus());
          }}
        >
          Vahvista kirjautuminen
        </button>
      </dialog>
      <Picker index={variant} select={select} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
