import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Schedules.css";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { schedulesText } from "../../../../web/src/text/schedules";
import type { Pair } from "./models";
import { ByWork, Workshop } from "./pages";
import { Choose } from "./picker";
import { OPUS, SOL, SONNET, type Start, useWorld, type World } from "./world";
import "./round.css";

// One's own list, and the place where it is made. Axis: what kind of place
// that is. 1 the picker itself opens for editing; 2 a workshop beside
// everything available; 3 models by what the work is. The picker is the same
// in all three. Shell, composer, chip, buttons, segments, cards, radios and
// schedule rows are production; the picker and the editors are the round's.

export const title = "Mallin valinta 3 · missä oma lista tehdään";
export const check = {
  ready: "[data-testid=done]",
  clicks: [
    ["[data-open-row='claude-bridge/claude-sonnet-5-5']", "[data-testid=done]", "[data-moment=daily]", "[data-pick='claude-bridge/claude-opus-5-5']", "[data-moment=once]", "[data-level] [data-testid=segment-high]", "[data-testid=chip]", "[data-testid=all]", "[data-testid=back]", "[data-testid=edit]", "[data-testid=done]", "[data-moment=day1]", "[data-moment=add]", "[data-add='claude-bridge/claude-fable-5-2']", "[data-moment=drop]", "[data-testid='drop:openai-codex/gpt-6.1-luna']", "[data-testid=undo]", "[data-moment=month]", "[data-testid=news-swap]", "[data-moment=barred]", "[data-moment=long]", "[data-moment=schedule]", "[data-moment=phone]"],
    ["[data-open-row='claude-bridge/claude-sonnet-5-5']", "[data-testid=done]", "[data-moment=daily]", "[data-pick='claude-bridge/claude-opus-5-5']", "[data-moment=once]", "[data-level] [data-testid=segment-high]", "[data-testid=chip]", "[data-testid=all]", "[data-testid=back]", "[data-testid=edit]", "[data-testid=done]", "[data-moment=day1]", "[data-moment=drop]", "[data-testid='drop:openai-codex/gpt-6.1-luna']", "[data-testid=undo]", "[data-moment=month]", "[data-testid=news-both]", "[data-moment=barred]", "[data-moment=long]", "[data-moment=schedule]", "[data-moment=phone]"],
    ["[data-testid='change:claude-bridge/claude-sonnet-5-5']", "[data-testid=cands-rest]", "[data-testid=done]", "[data-moment=daily]", "[data-pick='claude-bridge/claude-opus-5-5']", "[data-moment=once]", "[data-level] [data-testid=segment-high]", "[data-testid=chip]", "[data-testid=all]", "[data-testid=back]", "[data-testid=edit]", "[data-testid=done]", "[data-moment=day1]", "[data-moment=add]", "[data-testid='more:hard']", "[data-take='claude-bridge/claude-fable-5-2']", "[data-moment=drop]", "[data-testid='drop:openai-codex/gpt-6.1-luna']", "[data-testid=undo]", "[data-moment=month]", "[data-testid=news-keep]", "[data-moment=barred]", "[data-moment=long]", "[data-moment=schedule]", "[data-moment=phone]"],
  ],
};

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const noop = () => {};
const t = schedulesText.fi;

const names = ["Paikallaan", "Työpöytä", "Työlajit"];
const lines = [
  "Valitsin aukeaa muokattavaksi siinä, missä se on. Viesti ei katoa näkyvistä.",
  "Oma sivu: oma lista ja kaikki mallit rinnakkain, ja jokaisesta näkee, mihin se sopii ja mitä se kuluttaa.",
  "Et kokoa listaa vaan kerrot, mitä mallia käytät mihinkin työhön.",
];

type MomentId = "edit" | "daily" | "once" | "day1" | "level" | "add" | "order" | "drop" | "month" | "barred" | "long" | "schedule" | "phone";
type Moment = { label: string; task: string; start?: Start; picker?: true };
const moments: Record<MomentId, Moment> = {
  edit: { label: "Muokkaus", task: "Tässä lista tehdään. Valmis näyttää valitsimen, jossa se on käytössä." },
  daily: { label: "Arki", task: "Vaihda Sonnet 5.5 → Opus 5.5.", picker: true },
  once: { label: "Toinen taso kerran", task: "Käytä Sonnet 5.5:tä tässä keskustelussa tasolla High. Oletus ei muutu.", picker: true },
  day1: { label: "Ensimmäinen päivä", task: "ChatGPT, Claude ja Kimi Code on juuri kytketty. Mitään ei ole vielä valittu.", start: "day1" },
  level: { label: "Oletustaso", task: "Sonnet 5.5 alkaa tästä lähtien tasolla High." },
  add: { label: "Lisää", task: "Lisää Fable 5.2 ja anna sille taso High." },
  order: { label: "Järjestys", task: "Siirrä Opus 5.5 ensimmäiseksi: vedä pisteistä tai käytä niiden kohdalla nuolinäppäimiä." },
  drop: { label: "Pois", task: "Ota GPT-6.1 Luna pois. Yksi ajastus käyttää sitä." },
  month: { label: "Uusi versio", task: "Opus 5.6 on ilmestynyt. Listalla on Opus 5.5.", start: "month" },
  barred: { label: "Estetyt", task: "Ylläpitäjä on keskeyttänyt omat API-avaimet, Kimi käy vain keskusteluihin ja Terra on torjuttu.", start: "barred" },
  long: { label: "Pitkä lista", task: "Listalla on kaksitoista mallia.", start: "long" },
  schedule: { label: "Ajastus", task: "Sama lista ajastuksessa. Kimi K3 käy vain keskusteluihin.", start: "barred", picker: true },
  phone: { label: "Puhelin", task: "Vasemmalla lista tehdään, oikealla se on käytössä. Muutos näkyy molemmissa." },
};
const keep = { moment: (new URLSearchParams(location.search).get("at") ?? "edit") as MomentId };
if (!moments[keep.moment]) keep.moment = "edit";

type Held = { message: Pair; setMessage: (p: Pair) => void };
type Face = "short" | "edit";

function Message({ w, held, phone, start, stay }: { w: World; held: Held; phone: boolean; start?: Face; stay?: boolean }) {
  const [draft, setDraft] = useState("Käy läpi yhteystietosivu ja ehdota, mitä siitä voi jättää pois.");
  const value = held.message;
  return (
    <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={() => setDraft("")} onSteer={noop} onFollowUp={noop}
      modelPicker={
        <Choose w={w} where="message" value={value} phone={phone} up start={start} stay={stay} testId="chip" label={`Uuden keskustelun malli: ${w.db.pairName(value)}, ${w.db.routeName(value.model)}`} triggerClass="mo-chip"
          trigger={<ModelChip model={value.model} thinking={value.level} models={w.db.catalog} className="md-pill" />} onPick={held.setMessage} />
      } />
  );
}

function Schedule({ w, phone, start }: { w: World; phone: boolean; start?: Face }) {
  const { db } = w;
  const [model, setModel] = useState<Pair | undefined>({ model: SONNET, level: "medium" });
  const [fallback, setFallback] = useState<Pair>();
  const standard: Pair = { model: SOL, level: "medium" };
  const own = model ?? standard;
  return (
    <article className="sc-detail" aria-label="Aamukatsaus">
      <header className="sc-detail-head"><div className="sc-detail-title"><h2>Aamukatsaus</h2></div></header>
      <p className="sc-note">Joka päivä klo 5.30 · seuraava ajo huomenna</p>
      <div className="sc-models">
        <div className="sc-model-row">
          <span className="sc-model-label">{t.facts.model}</span>
          <span className="sc-model-value"><strong>{model ? db.pairName(model) : `Oletus: ${db.pairName(standard)}`}</strong><span>{model ? db.payer(model.model) : t.workspaceModel}</span></span>
          <Choose w={w} phone={phone} start={start} where="schedule" value={model} testId="edit-model" triggerClass="mo-change" trigger={t.changeValue} label={t.chooseModel}
            auto={{ label: `Oletus: ${db.pairName(standard)}`, detail: t.workspaceModel, chosen: !model, onPick: () => setModel(undefined) }}
            blocked={(k) => (k === fallback?.model ? t.fallbackConflict : undefined)} onPick={setModel} />
        </div>
        <div className="sc-model-row">
          <span className="sc-model-label">{t.facts.fallback}</span>
          <span className="sc-model-value"><strong>{fallback ? db.pairName(fallback) : t.noFallback}</strong>{fallback ? <span>{db.payer(fallback.model)}</span> : <small>{t.noFallbackDetail}</small>}</span>
          <Choose w={w} phone={phone} where="fallback" value={fallback} testId="edit-fallback" triggerClass="mo-change" trigger={fallback ? t.changeValue : t.chooseValue} label={t.chooseFallback}
            intro="Eri tilauksen malli auttaa myös, kun kiintiö loppuu."
            auto={{ label: t.noFallback, chosen: !fallback, onPick: () => setFallback(undefined) }}
            blocked={(k) => (k === own.model ? t.ownModelConflict : undefined)} onPick={setFallback} />
        </div>
      </div>
    </article>
  );
}

function Rail({ at }: { at: "message" | "schedule" }) {
  const row = { agentId: "a1", href: "/c/a1", title: "Uusi keskustelu", workspaceId: "kotisivu", workspaceName: "kotisivu", changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: at === "message" };
  return (
    <WorkspaceRail collapsed={false} serverLabel="Example Studio" connectionLabel="Yhdistetty" connectionTone="success" filterValue="" resultSummary="1" listState="ready"
      adaptive={{ places: [
        { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" },
        { id: "schedules", testId: "rail-schedules", label: "Ajastukset", href: "/schedules", current: at === "schedule" },
      ], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      now={<section className="ah-now" aria-label="Sinun vuorosi"><h2 className="ah-rail-section-head">Sinun vuorosi</h2><ul><AgentNavItem {...(row as never as Parameters<typeof AgentNavItem>[0])} now={Date.now()} /></ul></section>}>
      <WorkspaceNavRow name="kotisivu" href="/workspaces/kotisivu" />
    </WorkspaceRail>
  );
}
const Empty = () => <p className="mo-empty">Uusi keskustelu työtilassa <code>kotisivu</code></p>;
const Phone = ({ label, children }: { label: string; children: ReactNode }) => (
  <figure className="mo-phone-fig"><figcaption>{label}</figcaption><div className="mo-frame" data-stage="">{children}</div></figure>
);

function Stage({ direction, id, narrow }: { direction: number; id: MomentId; narrow: boolean }) {
  const moment = moments[id];
  const page = direction > 0;
  const [editing, setEditing] = useState(page && !moment.picker);
  const [back, setBack] = useState(false);
  const w = useWorld(direction, moment.start ?? "usual", () => setEditing(true));
  const [message, setMessage] = useState<Pair>({ model: SONNET, level: "medium" });
  const held: Held = { message, setMessage };
  // Leaving the page opens the picker, where the change is seen at once.
  const leave = () => { setEditing(false); setBack(true); };
  const start: Face = back || page || moment.picker ? "short" : "edit";
  const Editor = direction === 1 ? <Workshop w={w} narrow={narrow || id === "phone"} onDone={leave} /> : <ByWork w={w} onDone={leave} />;
  if (id === "phone")
    return (
      <div className="mo-phones">
        <Phone label="Lista tehdään">{editing ? Editor : <><Empty /><div className="mo-frame-end"><Message w={w} held={held} phone start={start} stay={!narrow} /></div></>}</Phone>
        {narrow ? null : <Phone label="Lista on käytössä"><Empty /><div className="mo-frame-end"><Message w={w} held={held} phone start="short" stay /></div></Phone>}
      </div>
    );
  const atSchedule = id === "schedule";
  return (
    <AppShell mobileTitle={editing ? "Asetukset" : atSchedule ? "Ajastukset" : "Uusi keskustelu"} rail={<Rail at={atSchedule ? "schedule" : "message"} />}
      main={editing ? Editor : atSchedule ? (
        <div className="sc-page">
          <h1>Ajastukset</h1>
          <div className="sc-layout">
            <ul className="sc-list">
              <li className="sc-row" aria-current="true"><span className="sc-row-name">Aamukatsaus</span></li>
              <li className="sc-row"><span className="sc-row-name">Kuukausikooste</span></li>
            </ul>
            <div className="sc-detail-pane"><Schedule w={w} phone={narrow} start={start} /></div>
          </div>
        </div>
      ) : (
        <ConversationFrame>
          <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" activityAnimated={false} controlLabel="" workspaceLabel="kotisivu" workspaceHref="/workspaces/kotisivu" detailsExpanded={false} onToggleDetails={noop} emptyConversation />
          <ConversationStream label="Uusi keskustelu"><Empty /></ConversationStream>
          <Message w={w} held={held} phone={narrow} start={start} />
        </ConversationFrame>
      )} />
  );
}

function App({ direction }: { direction: number }) {
  const [id, setId] = useState<MomentId>(keep.moment);
  const [run, setRun] = useState(0);
  // Opening the picker is the first press, opening the editor the second.
  const opened = (m: MomentId) => (moments[m].picker ? 1 : 2);
  const [count, setCount] = useState(opened(keep.moment));
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 760px)").matches);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const m = matchMedia("(max-width: 760px)");
    const f = () => setNarrow(m.matches);
    m.addEventListener("change", f);
    const size = () => document.documentElement.style.setProperty("--mo-bar", `${bar.current!.getBoundingClientRect().height}px`);
    size();
    const o = new ResizeObserver(size);
    o.observe(bar.current!);
    return () => { m.removeEventListener("change", f); o.disconnect(); };
  }, []);
  const go = (m: MomentId) => { keep.moment = m; setId(m); setCount(opened(m)); setRun(run + 1); };
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}>
        <div className="mo-bar" ref={bar} role="group" aria-label="Kokeilu">
          <p><strong>{direction + 1} {names[direction]}.</strong> {lines[direction]}</p>
          <div className="mo-moments" role="group" aria-label="Hetki">
            {(Object.keys(moments) as MomentId[]).map((m) => <button key={m} type="button" className="mo-moment" data-moment={m} aria-pressed={m === id} onClick={() => go(m)}>{moments[m].label}</button>)}
          </div>
          <p className="mo-task">{moments[id].task} <span className="mo-count">Painalluksia {count}.</span></p>
        </div>
        <div className="mo-app" data-stage="" key={`${id}${run}`} data-at={id}
          onClickCapture={(e) => { const el = e.target as HTMLElement; if (e.detail > 0 && el.tagName !== "INPUT" && el.closest("button, label")) setCount((n) => n + 1); }}>
          <Stage direction={direction} id={id} narrow={narrow} />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

const root = createRoot(document.getElementById("root")!);
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
const variants = names.map((_, d) => () => <App key={d} direction={d} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  // An opaque Habitat frame cannot rewrite the enclosing view's URL.
  replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* opaque frame */ } },
});
