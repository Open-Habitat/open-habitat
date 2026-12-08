import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { PiModelsProvider } from "../../../../web/src/app/PiModels";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { Toast } from "./parts";
import { type ColKey, SCREENS, Situation } from "./screens";
import { DAY, LINES, RECOMMEND, T } from "./text";
import "./round.css";

export const title = "Moninpeli kokonaisuutena: kutsusta poistoon";
export const check = {
  ready: '[data-testid="screen-kutsu"]',
  clicks: [
    [
      '[data-col="1"] [data-testid="people-invite"]',
      '[data-col="1"] [data-testid="invite-add-ville"]',
      '[data-col="1"] [data-testid="invite-dialog-close"]',
      '[data-col="1"] [data-testid="shared-join-1"]',
      '[data-testid="nav-liittyminen"]',
      '[data-testid="nav-monen-kesken"]',
      '[data-testid="nav-hyvaksynta"]',
      '[data-col="1"] [data-testid="remember-open"]',
      '[data-col="1"] [data-testid="op-test"]',
      '[data-col="1"] [data-testid="remember-confirm"]',
      '[data-col="1"] [data-testid="simulate-second"]',
      '[data-testid="nav-taydet-oikeudet"]',
      '[data-col="now1"] [data-testid="people-band-open"]',
      '[data-col="now1"] [data-testid="people-full-rights-ville"]',
      '[data-col="now1"] [data-testid="full-rights-confirm-give"]',
      '[data-col="now1"] [data-testid="people-band-open"]',
      '[data-col="now1"] [data-testid="people-take-back"]',
      '[data-col="now1"] [data-testid="take-back-stop-all"]',
      '[data-testid="nav-sivupalkki"]',
      '[data-testid="sit-1"]',
      '[data-testid="nav-aloitus"]',
      '[data-col="1"] [data-testid="start-model-gpt-5.1-mini"]',
      '[data-col="1"] [data-testid="start-confirm"]',
      '[data-testid="nav-kuvakaappaus"]',
      '[data-col="12"] [data-testid="shot-remove"]',
      '[data-col="12"] [data-testid="shot-add"]',
      '[data-col="12"] [data-testid="send-shot"]',
      '[data-col="12"] [data-testid="toggle-no-images"]',
      '[data-testid="nav-poisto"]',
      '[data-col="12"] [data-testid="owner-remove"]',
      '[data-col="12"] [data-testid="unavail-dismiss"]',
      '[data-testid="sit-2"]',
      '[data-col="12"] [data-testid="col-enlarge"]',
    ],
    [
      '[data-col="2"] [data-testid="side-invite-ville"]',
      '[data-col="2"] [data-testid="shared-join-2"]',
      '[data-testid="nav-liittyminen"]',
      '[data-col="2"] [data-testid="what-can-toggle"]',
      '[data-testid="nav-monen-kesken"]',
      '[data-testid="nav-hyvaksynta"]',
      '[data-col="2"] [data-testid="allow-always"]',
      '[data-col="2"] [data-testid="ladder-0"]',
      '[data-testid="nav-taydet-oikeudet"]',
      '[data-col="2"] [data-testid="ladder-2"]',
      '[data-col="2"] [data-testid="full-rights-confirm-give"]',
      '[data-col="2"] [data-testid="ladder-0"]',
      '[data-col="2"] [data-testid="take-back-leave"]',
      '[data-testid="nav-sivupalkki"]',
      '[data-testid="sit-1"]',
      '[data-testid="sit-2"]',
      '[data-testid="nav-aloitus"]',
      '[data-col="2"] [data-testid="start-confirm"]',
      '[data-testid="nav-kuvakaappaus"]',
      '[data-col="now"] [data-testid="paste-now"]',
      '[data-testid="nav-poisto"]',
      '[data-testid="sit-1"]',
      '[data-col="12"] [data-testid="col-enlarge"]',
    ],
  ],
};

// proto-multiplayer-views, round 1. The multiplayer work as one journey in
// nine screens. Each screen shows production today first and the planned
// directions beside it. The picker's two directions are two whole-journey
// directions, and on every screen the picked one is outlined:
//   1 · Paikat           each plan's gap closed where today's piece is.
//   2 · Ihmiset yhdessä  people, invite, rights and remembered approvals in
//                        one people panel; request and answer as a pair.
// A screen with one plan shows it once ("1 ja 2"). Nothing is fetched.

setPersonalLanguage("fi");
const NAMES = ["1 · Paikat", "2 · Ihmiset yhdessä"];
const param = new URLSearchParams(location.search);
let reviewTheme = initialTheme(["light", "dark"]) as "light" | "dark";
const startAt = Math.max(
  0,
  Math.min(NAMES.length - 1, Number(param.get("v") ?? 1) - 1),
);
// The open screen survives a direction switch, which remounts App.
let lastScreen =
  SCREENS.find((s) => s.id === param.get("s"))?.id ?? SCREENS[0].id;

const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  return new Response("", { status: 404 });
};

const badge = (k: ColKey) =>
  k === "now"
    ? T.nowBadge
    : k === "now1"
      ? `${T.nowBadge} = 1`
      : k === "12"
        ? T.both
        : k;

function App({ direction }: { direction: number }) {
  const [theme, setTheme] = useState(reviewTheme);
  const [screen, setScreen] = useState(lastScreen);
  const [sit, setSit] = useState(0);
  const [wide, setWide] = useState<ColKey | null>(null);
  const [note, setNote] = useState("");
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const update = () =>
      document.documentElement.style.setProperty(
        "--review-h",
        `${el.getBoundingClientRect().height}px`,
      );
    update();
    const o = new ResizeObserver(update);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(id);
  }, [note]);
  const s = SCREENS.find((x) => x.id === screen) ?? SCREENS[0];
  const go = (id: string) => {
    lastScreen = id;
    setScreen(id);
    setSit(0);
    setWide(null);
    window.scrollTo(0, 0);
  };
  const picked = (k: ColKey) =>
    k === "12" ||
    k === String(direction + 1) ||
    (k === "now1" && direction === 0);
  const cols = s.cols;
  const row = (kind: "desk" | "phone"): ReactNode => (
    <div
      className={`mv-cols mv-cols-${kind}`}
      style={
        {
          "--n": wide && kind === "desk" ? 1 : cols.length,
        } as React.CSSProperties
      }
    >
      {cols
        .filter((c) => (kind === "phone" ? c.phone : !wide || wide === c.key))
        .map((c) => (
          <section
            key={c.key}
            className="mv-col"
            data-col={kind === "phone" ? `phone-${c.key}` : c.key}
            data-picked={picked(c.key) || undefined}
            aria-label={`${badge(c.key)} ${c.name}`}
          >
            <header className="mv-col-head">
              <span className="mv-badge" data-k={c.key}>
                {badge(c.key)}
              </span>
              <strong>{c.name}</strong>
              {picked(c.key) && c.key !== "12" && c.key !== "now1" ? (
                <span className="mv-picked">valittu</span>
              ) : null}
              {kind === "desk" ? (
                <button
                  type="button"
                  className="mv-enlarge"
                  data-testid="col-enlarge"
                  onClick={() => setWide(wide ? null : c.key)}
                >
                  {wide ? T.shrink : T.enlarge}
                </button>
              ) : null}
            </header>
            {kind === "desk" ? <p className="mv-diff">{c.diff}</p> : null}
            <div className="mv-col-body">
              {kind === "desk" ? c.desk() : c.phone?.()}
            </div>
          </section>
        ))}
    </div>
  );
  return (
    <Toast.Provider value={setNote}>
      <div
        className={`mv-review variant-${direction}`}
        data-direction={direction}
      >
        <header className="rq-bar" ref={bar}>
          <strong>{title}</strong>
          <label>
            Teema{" "}
            <select
              id="theme"
              value={theme}
              onChange={(e) => {
                reviewTheme = e.target.value as typeof reviewTheme;
                setTheme(reviewTheme);
              }}
            >
              <option value="light">Päivä</option>
              <option value="dark">Yö</option>
            </select>
          </label>
          <span className="rq-state">
            Simuloitu: ei verkkoa, ihmiset ja tiedostot keksittyjä. {DAY} klo
            14.30.
          </span>
          <ol className="rq-lines" data-testid="direction-lines">
            {LINES.map((l, i) => (
              <li
                key={l}
                aria-current={i === direction + 1 ? "true" : undefined}
              >
                {l}
              </li>
            ))}
          </ol>
          <p className="rq-recommend" data-testid="recommendation">
            {RECOMMEND}
          </p>
        </header>
        <div className="mv-body">
          <nav className="mv-nav" aria-label="Ruudut">
            <ol>
              {SCREENS.map((x, i) => (
                <li key={x.id}>
                  <button
                    type="button"
                    data-testid={`nav-${x.id}`}
                    aria-current={x.id === screen ? "page" : undefined}
                    onClick={() => go(x.id)}
                  >
                    <span className="mv-nav-n">{i + 1}</span>
                    <span className="mv-nav-t">
                      {x.title}
                      <small>
                        {x.cols.length - 1 === 0
                          ? ""
                          : `${x.cols.filter((c) => c.key !== "now").length} ${x.cols.filter((c) => c.key !== "now").length === 1 ? "suunta" : "suuntaa"}`}
                        {x.phone ? " · puhelin" : ""}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <main className="mv-main" data-testid={`screen-${s.id}`}>
            <div className="mv-screen-head">
              <h1>
                {SCREENS.indexOf(s) + 1}. {s.title}
              </h1>
              <p className="mv-who">{s.who}</p>
              <p className="mv-intro">{s.intro}</p>
              {s.situations ? (
                <div className="mv-sit" role="group" aria-label="Tilanne">
                  {s.situations.map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      data-testid={`sit-${i}`}
                      aria-pressed={sit === i}
                      onClick={() => setSit(i)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <PiModelsProvider enabled={false}>
              <StatusBellProvider items={[]}>
                <MemoryRouter initialEntries={["/workspaces"]}>
                  <Situation.Provider value={sit}>
                    <h2 className="mv-row-title">{T.desktop}</h2>
                    <div key={`${s.id}-desk`}>{row("desk")}</div>
                    {s.phone && !wide ? (
                      <>
                        <h2 className="mv-row-title">{T.phone}</h2>
                        <div key={`${s.id}-phone`}>{row("phone")}</div>
                      </>
                    ) : null}
                  </Situation.Provider>
                </MemoryRouter>
              </StatusBellProvider>
            </PiModelsProvider>
          </main>
        </div>
        {note ? (
          <p className="rq-toast" role="status" data-testid="rq-toast">
            {note}
          </p>
        ) : null}
      </div>
    </Toast.Provider>
  );
}

const reactRoot = createRoot(document.getElementById("root")!);
// Keep the shared reference wiring intact: its stage writes become React commits.
const stageSink = {
  set innerHTML(view: ReactNode) {
    flushSync(() => reactRoot.render(view === "" ? null : view));
  },
};
const variants = NAMES.map((_, direction) => () => (
  <App key={direction} direction={direction} />
));
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n, i) => {
  const button = document.createElement("button");
  button.className = "proto-picker-item";
  button.textContent = n.replaceAll(" ", "\u00a0");
  if (i === startAt) {
    button.setAttribute("data-active", "");
    button.setAttribute("aria-current", "true");
  }
  picker.append(button);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();
