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

export const title = "Ajastukset · Epäonnistuneen ajon kuittaus";
export const check = {
  ready: ".sc-list",
  clicks: [
    ["#ack", "#row0", "#runs", "#next", "#reset"],
    ["#row0", "#ack", "#runs", "#next", "#ack", "#reset"],
    ["#row0", "#show-run", "#ack", "#next", "#ack", "#reset"],
  ],
};

setPersonalLanguage("fi");
document.documentElement.dataset.theme = initialTheme();
const directions = ["Listassa", "Tiedoissa", "Ajoissa"];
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
  const [seen, setSeen] = useState<string[]>([]);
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
  const pending = !seen.includes(last);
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
    if (i !== 0) return <Badge tone="success" label={t.health.ok} />;
    return pending ? (
      <Badge tone="danger" label={t.health.failed} />
    ) : (
      <Badge tone="neutral" label="Epäonnistui · nähty" />
    );
  }
  const ack = (
    <Button
      id="ack"
      variant="secondary"
      size="row"
      onPress={() => {
        setSeen([...seen, last]);
        say("");
        focus("receipt");
      }}
    >
      Merkitse nähdyksi
    </Button>
  );
  const receipt = (
    <span id="receipt" tabIndex={-1} role="status">
      Ajo {last} klo 6.15 merkitty nähdyksi.
    </span>
  );
  const list = (
    <ul className="sc-list" aria-label={t.list}>
      {tasks.map((s, i) => (
        <li key={s.name} className={direction === 0 && !i ? "with-action" : ""}>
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
          {direction === 0 && !i && (
            <div className="row-action">
              {pending ? (
                <>
                  <span>Ajo {last} klo 6.15</span>
                  {ack}
                </>
              ) : (
                receipt
              )}
            </div>
          )}
        </li>
      ))}{" "}
    </ul>
  );
  function detail(i: number) {
    const s = tasks[i];
    const dates = i === 0 && second ? [...s.dates, last] : s.dates;
    const needsAttention = i === 0 && pending;
    const summary = `${t.runsCount(dates.length)} · viimeisin ${dates.at(-1)} ${i ? "valmis" : pending ? "epäonnistui" : "epäonnistui · nähty"}`;
    function disclosure(id: keyof typeof t.panes, hint: string, children: ReactNode) {
      return (
        <details
          className="sc-item"
          open={pane === id}
          data-tone={id === "runs" && needsAttention ? "failed" : undefined}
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
              <h2 id="name">{s.name}</h2>
              {badge(i)}
              {direction === 2 && needsAttention && pane !== "runs" && (
                <Button
                  id="show-run"
                  variant="quiet"
                  size="inline"
                  onPress={() => {
                    open("runs");
                    requestAnimationFrame(() => {
                      const runs = document.getElementById("runs");
                      runs?.focus();
                      runs?.scrollIntoView({ block: "center" });
                    });
                  }}
                >
                  Näytä ajo
                </Button>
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
          {direction === 1 &&
            !i &&
            (pending ? (
              <Callout tone="neutral" title={`Ajo ${last} klo 6.15 epäonnistui`} action={ack}>
                {reason}. Ajastus jatkuu normaalisti.
              </Callout>
            ) : (
              receipt
            ))}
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
                  {t.nextRun} <strong>{next(i)}</strong> · {t.inWorkspace} <code>{s.workspace}</code> ·{" "}
                  <code>Europe/Helsinki</code>
                </p>
              </div>
            </div>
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
                        <li key={date} data-state={failed ? "failed" : "done"}>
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
                              {failed &&
                                seen.includes(date) &&
                                (direction === 2 && date === last ? (
                                  <strong id="receipt" tabIndex={-1} role="status">
                                    {" "}
                                    · Nähty
                                  </strong>
                                ) : (
                                  <strong> · Nähty</strong>
                                ))}
                            </span>
                          </div>
                          {direction === 2 && needsAttention && date === last && (
                            <div className="run-action">{ack}</div>
                          )}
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
            say("");
            close(false);
            if (mobile && current !== undefined && (current !== 0 || direction === 0)) choose();
            if (page.current) page.current.scrollTop = 0;
          }}
        >
          Uusi epäonnistuminen
        </button>
        <button
          id="reset"
          onClick={() => {
            setSecond(false);
            setSeen([]);
            choose();
            close(false);
          }}
        >
          Alusta
        </button>
      </aside>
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
              <p aria-live="polite">{t.lead(3, Number(pending))}</p>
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
