import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Schedules.css";
import { ControlButton as Button } from "../../../../web/src/components/ControlElements";
import { Callout } from "../../../../web/src/components/Callout";
import { UserMessage } from "../../../../web/src/components/Conversation";
import { Icon } from "../../../../web/src/components/Icon";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { Badge } from "../../../../web/src/components/Status";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { schedulesText } from "../../../../web/src/text/schedules";
import "./round.css";

export const title = "Ajastukset · Kuittaus tiedoissa · 2";
export const check = {
  ready: ".sc-list",
  clicks: [
    ["#row0", "#ack", "#runs", "#next", "#ack", "#reset"],
    ["#row0", "#ack", "#runs", "#next", "#ack", "#reset"],
    ["#row0", "#ack", "#runs", "#next", "#ack", "#reset"],
  ],
};

setPersonalLanguage("fi");
document.documentElement.dataset.theme = initialTheme();
const directions = ["Otsikko", "Huomautus", "Aikapari"];
const days = ["pe 11.12.", "la 12.12.", "su 13.12.", "ma 14.12.", "ti 15.12.", "ke 16.12."];
const tasks = [
  {
    name: "Varastosaldojen tarkistus",
    cadence: "Joka päivä",
    time: "6.15",
    workspace: "myymala",
    model: "demo/tarkistaja",
    prompt: "Listaa tuotteet, joiden saldo alittaa tilausrajan.",
    dates: days.slice(0, 4),
    next: days[4],
  },
  {
    name: "Kuukauden tilaukset",
    cadence: "Kuukauden 1. päivä",
    time: "9.00",
    workspace: "myymala",
    model: "demo/koostaja",
    prompt: "Laske viime kuun tilaukset tuoteryhmittäin.",
    dates: ["ti 1.12."],
    next: "pe 1.1.2027",
  },
  {
    name: "Viikon näyttelyt",
    cadence: "Joka keskiviikko",
    time: "8.30",
    workspace: "galleria",
    model: "demo/toimittaja",
    prompt: "Kokoa viikon näyttelyt tapahtumakalenterista.",
    dates: ["ke 2.12.", "ke 9.12."],
    next: days[5],
  },
];
const reason = "Mallipalvelu palautti virheen";
const phone = matchMedia("(max-width: 800px)");

function Trial({ direction }: { direction: number }) {
  const t = useText(schedulesText);
  const [mobile, setMobile] = useState(phone.matches);
  const [selected, select] = useState<number>();
  const [closed, close] = useState(false);
  const [second, setSecond] = useState(false);
  const [acknowledged, acknowledge] = useState<string>();
  const [announcement, announce] = useState("");
  const [notice, say] = useState("");
  const [pane, open] = useState("");
  const page = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const resize = () => setMobile(phone.matches);
    phone.addEventListener("change", resize);
    return () => phone.removeEventListener("change", resize);
  }, []);
  const current = selected ?? (mobile ? undefined : 0);
  const last = days[second ? 4 : 3];
  const pending = acknowledged !== last;
  const stamp = `${last} klo ${tasks[0].time}`;
  const next = (i: number) => `${i === 0 && second ? days[5] : tasks[i].next} klo ${tasks[i].time}`;
  const when = (i: number) => `${tasks[i].cadence} klo ${tasks[i].time}`;
  function focus(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
  function choose(i?: number) {
    const previous = current;
    select(i);
    open("");
    say("");
    if (page.current) page.current.scrollTop = 0;
    if (mobile) focus(i === undefined ? `row${previous}` : "back");
  }
  function badge(i: number) {
    return i === 0 && pending ? (
      <Badge tone="danger" label={t.state.failed} />
    ) : (
      <Badge tone="success" label={t.health.ok} />
    );
  }
  const ack = (
    <Button
      id="ack"
      variant="secondary"
      size="row"
      aria-describedby="failure"
      onPress={() => {
        acknowledge(last);
        say("");
        announce(`Ajo ${stamp} kuitattu. Epäonnistuminen säilyy ajohistoriassa.`);
        focus("name");
      }}
    >
      Kuittaa
    </Button>
  );
  const list = (
    <ul className="sc-list" aria-label={t.list}>
      {tasks.map((s, i) => (
        <li key={s.name}>
          <button
            id={`row${i}`}
            className="sc-row"
            aria-current={current === i || undefined}
            onClick={() => choose(i)}
          >
            <span className="sc-row-name">{s.name}</span>
            <span className="sc-row-state">{badge(i)}</span>
            <span className="sc-row-meta">
              <Icon name="clock" />
              {when(i)} · <code>{s.workspace}</code>
            </span>
            <span className="sc-row-meta">
              <code>{s.model}</code>
            </span>
            <span className="sc-row-meta">
              {t.nextRun} {next(i)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  function detail(i: number) {
    const s = tasks[i];
    const dates = i === 0 && second ? [...s.dates, last] : s.dates;
    const needsAttention = i === 0 && pending;
    const summary = `${t.runsCount(dates.length)} · viimeisin ${dates.at(-1)}`;
    const paired = needsAttention && direction === 2;
    function disclosure(id: keyof typeof t.panes, hint: string, children: ReactNode) {
      return (
        <details
          className="sc-item"
          open={pane === id}
        >
          <summary
            id={id}
            onClick={(e) => {
              e.preventDefault();
              open(pane === id ? "" : id);
            }}
          >
            {t.panes[id]}
            <small>{hint}</small>
          </summary>
          <div className="sc-panel">{children}</div>
        </details>
      );
    }
    function preview(action: string) {
      say(`${action} ei kuulu kuittauskokeiluun. Ajastus ei muuttunut.`);
    }
    return (
      <div className="sc-detail-pane">
        <article className="sc-detail" aria-labelledby="name">
          {mobile && (
            <Button
              id="back"
              className="sc-back"
              variant="quiet"
              size="row"
              presentation="back"
              onPress={() => choose()}
            >
              {t.back}
            </Button>
          )}
          <header className="sc-detail-head">
            <div className="sc-detail-title">
              <h2 id="name" tabIndex={-1}>{s.name}</h2>
              {!needsAttention && badge(i)}
              {direction === 0 && needsAttention && (
                <div className="headline-error">
                  <span id="failure">
                    <Icon name="warning" /> {stamp} · {reason.toLowerCase()}.
                  </span>
                  {ack}
                </div>
              )}
            </div>
            <div className="sc-actions">
              <Button size="row" variant="secondary" onPress={() => preview("Käsin käynnistäminen")}>
                <Icon name="run" />
                {t.runNow}
              </Button>
              <Button size="row" variant="secondary" onPress={() => preview("Keskeyttäminen")}>
                <Icon name="stop" />
                {t.pause}
              </Button>
              <Button
                size="row"
                variant="quiet"
                aria-label={t.actions(s.name)}
                title={t.actions(s.name)}
                onPress={() => preview("Ajastuksen hallinta")}
              >
                <Icon name="more" />
              </Button>
            </div>
          </header>
          {direction === 1 && needsAttention && (
            <Callout tone="neutral" title={`Ajo ${stamp} epäonnistui`} action={ack}>
              <span id="failure">{reason}. Ajastus jatkuu normaalisti.</span>
            </Callout>
          )}
          <div className="sc-model-setting">
            <Button size="inline" variant="quiet" onPress={() => preview("Mallin vaihto")}>
              {t.chooseModel}
            </Button>
          </div>
          <section className="sc-hero">
            <div className="sc-when">
              <Icon name="clock" className="sc-when-icon" />
              <div>
                <p className="sc-when-main">{when(i)}</p>
                <p className="sc-when-sub">
                  {!paired && <>{t.nextRun} <strong>{next(i)}</strong> · </>}
                  {t.inWorkspace} <code>{s.workspace}</code> ·{" "}
                  <code>Europe/Helsinki</code>
                </p>
              </div>
            </div>
            {paired && (
              <div className="run-pair">
                <div id="failure">
                  <h3><Icon name="warning" /> Edellinen ajo epäonnistui</h3>
                  <strong>{stamp}</strong>
                  <p>{reason}.</p>
                </div>
                <div>
                  <h3>Seuraava ajo</h3>
                  <strong>{next(i)}</strong>
                  <p>Ajastus jatkuu automaattisesti.</p>
                </div>
                <div className="pair-action">
                  {ack}
                  <p>Kuittaus poistaa vain ilmoituksen.</p>
                </div>
              </div>
            )}
            <section className="sc-prompt">
              <h3 className="sc-label">{t.promptLabel}</h3>
              <ol className="ah-feed sc-feed">
                <li data-kind="user">
                  <UserMessage
                    speaker={t.scheduler}
                    sourceText={s.prompt}
                    onCopy={() => preview("Kopiointi")}
                  >
                    <p>{s.prompt}</p>
                  </UserMessage>
                </li>
              </ol>
              <Button
                size="inline"
                variant="quiet"
                className="sc-change"
                onPress={() => preview("Ohjeen tai ajan muokkaus")}
              >
                <Icon name="message" />
                {t.changePrompt}
              </Button>
            </section>
          </section>
          <div className="sc-stack">
            {disclosure(
              "runs",
              summary,
              <div className="sc-pane">
                <ol className="sc-runs">
                  {dates
                    .slice()
                    .reverse()
                    .map((date) => {
                      const failed = !i && (date === days[3] || date === days[4]);
                      return (
                        <li key={date}>
                          <div className="sc-run">
                            <span className="sc-run-icon">
                              <Icon name={failed ? "warning" : "check"} />
                            </span>
                            <span className="sc-run-when">
                              {date} klo {s.time}
                            </span>
                            <span className="sc-run-state">
                              {failed ? t.state.failed : t.state.done}
                            </span>
                            <span className="sc-run-what">
                              {failed ? reason : s.name}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                </ol>
                <p className="sc-note">{t.runsNote}</p>
              </div>,
            )}
            {disclosure(
              "origin",
              "Agentti loi ma 30.11.",
              <p className="sc-fact">
                Agentti loi ajastuksen ma 30.11. klo 15.20 työtilassa {s.workspace}.
              </p>,
            )}
            {disclosure(
              "settings",
              `${s.model} · Sinun vuorosi`,
              <dl className="sc-facts">
                <dt>Malli</dt>
                <dd>
                  <code>{s.model}</code>
                </dd>
                <dt>Aikavyöhyke</dt>
                <dd>
                  <code>Europe/Helsinki</code>
                </dd>
              </dl>,
            )}
          </div>
        </article>
      </div>
    );
  }
  return (
    <div className="trial">
      <aside aria-label="Kokeilu">
        <select
          aria-label="Teema"
          defaultValue={document.documentElement.dataset.theme}
          onChange={(e) => (document.documentElement.dataset.theme = e.target.value)}
        >
          <option value="light">Päivä</option>
          <option value="dark">Yö</option>
          <option value="contrast">Kontrasti</option>
        </select>
        <button
          id="next"
          disabled={second}
          onClick={() => {
            setSecond(true);
            close(false);
            choose(0);
            announce(`${tasks[0].name}: uusi ajo epäonnistui. ${reason}.`);
            focus("name");
          }}
        >
          Uusi epäonnistuminen
        </button>
        <button
          id="reset"
          onClick={() => {
            setSecond(false);
            acknowledge(undefined);
            choose();
            close(false);
            announce("Kokeilu palautettu alkutilaan. Yksi ajastus vaatii huomiota.");
          }}
        >
          Alusta
        </button>
      </aside>
      <span className="announcement" role="status">{announcement}</span>
      <main ref={page} className="sc-page">
        {closed ? (
          <div>
            <Button size="row" onPress={() => close(false)}>
              Avaa ajastukset
            </Button>
          </div>
        ) : (
          <>
            <PlaceHeader
              title={t.title}
              onClose={() => {
                close(true);
                say("");
              }}
            >
              <p>{t.lead(tasks.length, Number(pending))}</p>
            </PlaceHeader>
            <div className="sc-layout">
              {(!mobile || current === undefined) && list}
              {current !== undefined && detail(current)}
            </div>
          </>
        )}
      </main>
      {notice && (
        <div className="preview" role="status">
          {notice}
          <Button size="inline" variant="quiet" onPress={() => say("")}>
            Sulje
          </Button>
        </div>
      )}
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
const variants = directions.map((_, direction) => () => <Trial key={direction} direction={direction} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  directions.map((name) => `<button class="proto-picker-item">${name}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stage, variants);
