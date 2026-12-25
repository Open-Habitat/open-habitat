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
import { Segmented } from "../../../../web/src/components/ControlElements";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { schedulesText } from "../../../../web/src/text/schedules";
import { catalog, Choose, metered, type Own, type Pair, pairName, routeLine, routeName, type Tally } from "./choose";
import "./round.css";

// Choosing a model and its thinking level quickly. Axis: what is in reach
// first. 1 one's own few pairs; 2 the whole list as a table of levels;
// 3 a field to write in. The chip, composer, shell and schedule rows are
// production; the panel (choose.tsx) is the round's own. NOTES.md has why.

export const title = "Mallin ja tason valinta 1 · mikä on heti käden ulottuvilla";
export const check = {
  ready: ".qm-bar",
  clicks: [
    ["[data-testid=chip]", "[data-pin='claude-bridge/claude-sonnet-5-5:medium']", "[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-testid=chip]", "[data-pick='level:claude-bridge/claude-opus-5-5:max']", "[data-testid=segment-m2]", "[data-testid=chip]", "[data-all]", "[data-model='openai-codex/gpt-6.1-astra']", "[data-pick='level:openai-codex/gpt-6.1-astra:xhigh']", "[data-testid=segment-m3]", "[data-testid=edit-model]", "[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-testid=edit-fallback]", "[data-pick='own:anthropic/claude-haiku-5-5:low']", "[data-testid=segment-m4]", ".qm-frame [data-testid=chip]", "[data-pick='own:claude-bridge/claude-opus-5-5:high']"],
    ["[data-testid=chip]", "[data-pick='cell:claude-bridge/claude-opus-5-5:high']", "[data-testid=chip]", "[data-pick='name:openai-codex/gpt-6.1-luna']", "[data-testid=segment-m2]", "[data-testid=chip]", "[data-pick='cell:openai-codex/gpt-6.1-astra:xhigh']", "[data-testid=segment-m3]", "[data-testid=edit-model]", "[data-pick='cell:claude-bridge/claude-opus-5-5:high']", "[data-testid=edit-fallback]", "[data-pick='cell:anthropic/claude-haiku-5-5:low']", "[data-testid=segment-m4]", ".qm-frame [data-testid=chip]", "[data-older]", "[data-pick='cell:claude-bridge/claude-opus-5-5:high']"],
    ["[data-testid=chip]", "[data-pick='hit:claude-bridge/claude-opus-5-5']", "[data-testid=chip]", "[data-pick='hit:claude-bridge/claude-opus-5-5:high']", "[data-testid=segment-m2]", "[data-testid=chip]", "[data-pick='hit:openai-codex/gpt-6.1-astra']", "[data-testid=segment-m3]", "[data-testid=edit-model]", "[data-pick='hit:claude-bridge/claude-opus-5-5']", "[data-testid=edit-fallback]", "[data-pick='hit:anthropic/claude-haiku-5-5']", "[data-testid=segment-m4]", ".qm-frame [data-testid=chip]", "[data-pick='hit:claude-bridge/claude-opus-5-5']"],
  ],
};

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const noop = () => {};
const t = schedulesText.fi;

const SONNET: Pair = { model: "claude-bridge/claude-sonnet-5-5", level: "medium" };
const OWN: Own[] = [
  { model: "claude-bridge/claude-opus-5-5", level: "high", pinned: true },
  { model: "openai-codex/gpt-6.1-luna", level: "low", pinned: true },
  { ...SONNET },
  { model: "anthropic/claude-haiku-5-5", level: "low" },
  { model: "kimi-coding/k3", level: "high" },
];

const names = ["Omat", "Taulukko", "Kirjoita"];
const lines = [
  "Ensin ovat omat parisi: malli ja taso yhtenä rivinä. Muut mallit ovat yhden painalluksen takana.",
  "Ensin on kaikki kerralla. Taso on mallin omalla rivillä, joten yksi painallus antaa molemmat.",
  "Ensin on kenttä. Kirjoita ”op high” tai ”luna” ja paina Enter. Lista on alla sille, joka katselee.",
];
type Moment = "m1" | "m2" | "m3" | "m4";
const tasks: Record<Moment, string> = {
  m1: "Vaihda viestikentässä Sonnet 5.5 · Medium → Opus 5.5 · High.",
  m2: "Et ole vielä käyttänyt GPT-6.1 Astraa. Etsi se ja valitse sille taso.",
  m3: "Vaihda ajastuksen malliksi Opus 5.5 · High. Taso on ajastuksessa uutta: nyt siinä valitaan vain malli.",
  m4: "Sama vaihto puhelimella: Sonnet 5.5 · Medium → Opus 5.5 · High.",
};
const now: Record<Moment, string> = {
  m1: "4 painallusta ja vieritys",
  m2: "4 painallusta ja vieritys",
  m3: "3 painallusta ja vieritys",
  m4: "4 painallusta ja vieritys",
};
const keep = { moment: "m1" as Moment };

type World = { own: Own[]; setOwn: (f: (o: Own[]) => Own[]) => void; onTally: (x: Tally) => void; direction: number };
const pinned = (list: Own[]) => [...list.filter((o) => o.pinned), ...list.filter((o) => !o.pinned)];
/** A pair used now leads the unpinned ones; pinned ones never move. */
const used = (p: Pair) => (list: Own[]) => {
  if (list.some((o) => o.pinned && o.model === p.model && o.level === p.level)) return list;
  const rest = list.filter((o) => o.model !== p.model || o.level !== p.level);
  return [...rest.filter((o) => o.pinned), { model: p.model, level: p.level }, ...rest.filter((o) => !o.pinned)].slice(0, 7);
};
const pin = (p: Pair) => (list: Own[]) => pinned(list.map((o) => (o.model === p.model && o.level === p.level ? { ...o, pinned: !o.pinned } : o)));

function Message({ w, phone }: { w: World; phone: boolean }) {
  const [value, setValue] = useState(SONNET);
  const [draft, setDraft] = useState("");
  return (
    <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={() => setDraft("")} onSteer={noop} onFollowUp={noop}
      modelPicker={
        <Choose direction={w.direction} where="message" value={value} own={w.own} phone={phone} up testId="chip" label={`Uuden keskustelun malli: ${pairName(value)}, ${routeName(value.model)}`} triggerClass="qm-chip"
          trigger={<ModelChip model={value.model} thinking={value.level} models={catalog} className="md-pill" />}
          onPick={(p) => { setValue(p); w.setOwn(used(p)); }} onPin={(p) => w.setOwn(pin(p))} onTally={w.onTally} />
      } />
  );
}

function Schedule({ w, phone }: { w: World; phone: boolean }) {
  const [model, setModel] = useState<Pair | undefined>(SONNET);
  const [fallback, setFallback] = useState<Pair>();
  const [said, setSaid] = useState("");
  const standard: Pair = { model: "openai-codex/gpt-6.1-sol", level: "medium" };
  const own = model ?? standard;
  const same = fallback && !metered(fallback.model) && routeName(fallback.model) === routeName(own.model);
  const pick = (set: (p?: Pair) => void, words: string) => (p: Pair) => { set(p); w.setOwn(used(p)); setSaid(words); };
  const common = { direction: w.direction, own: w.own, phone, onPin: (p: Pair) => w.setOwn(pin(p)), onTally: w.onTally };
  const button = "qm-change";
  return (
    <article className="sc-detail" aria-label="Aamukatsaus">
      <header className="sc-detail-head"><div className="sc-detail-title"><h2>Aamukatsaus</h2></div></header>
      <p className="sc-note">Joka päivä klo 5.30 · seuraava ajo huomenna</p>
      <div className="sc-models">
        <div className="sc-model-row">
          <span className="sc-model-label">{t.facts.model}</span>
          <span className="sc-model-value" data-testid="model-value"><strong>{model ? pairName(model) : `Oletus: ${pairName(standard)}`}</strong><span>{model ? routeLine(model.model) : t.workspaceModel}</span></span>
          <Choose {...common} where="schedule" value={model} testId="edit-model" triggerClass={button} trigger={t.changeValue} label={t.chooseModel}
            auto={{ label: `Oletus: ${pairName(standard)}`, detail: t.workspaceModel, chosen: !model, onPick: () => { setModel(undefined); setSaid(t.modelSaved); } }}
            blocked={(k) => (k === fallback?.model ? t.fallbackConflict : undefined)} onPick={pick(setModel, t.modelSaved)} />
        </div>
        <div className="sc-model-row">
          <span className="sc-model-label">{t.facts.fallback}</span>
          <span className="sc-model-value" data-testid="fallback-value"><strong>{fallback ? pairName(fallback) : t.noFallback}</strong>{fallback ? <span>{routeLine(fallback.model)}</span> : null}
            {fallback ? (same ? <small>{t.sameSubscription(routeName(fallback.model))}</small> : null) : <small>{t.noFallbackDetail}</small>}</span>
          <Choose {...common} where="fallback" value={fallback} testId="edit-fallback" triggerClass={button} trigger={fallback ? t.changeValue : t.chooseValue} label={t.chooseFallback}
            intro={`${t.fallbackIntro(pairName(own))} Eri tilauksen malli auttaa myös, kun kiintiö loppuu.`}
            auto={{ label: t.noFallback, chosen: !fallback, onPick: () => { setFallback(undefined); setSaid(t.fallbackRemoved); } }}
            blocked={(k) => (k === own.model ? t.ownModelConflict : undefined)} onPick={pick(setFallback, t.fallbackSaved)} />
        </div>
      </div>
      <p className="qm-saved" role="status">{said}</p>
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

const Empty = () => <p className="qm-empty">Uusi keskustelu työtilassa <code>kotisivu</code></p>;

function Phone({ w, children, frame, keys }: { w: World; children: (phone: boolean) => ReactNode; frame: string; keys?: boolean }) {
  return (
    <figure className="qm-phone-fig">
      <figcaption>{frame}</figcaption>
      <div className="qm-frame" data-stage="" data-keys={(keys && w.direction === 2) || undefined}>
        {children(true)}
        <div className="qm-keyboard" aria-hidden="true">puhelimen näppäimistö</div>
      </div>
    </figure>
  );
}

function App({ direction }: { direction: number }) {
  const [moment, setMoment] = useState<Moment>(keep.moment);
  const [own, setOwn] = useState(OWN);
  const [last, setLast] = useState<Tally>();
  const [run, setRun] = useState(0);
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 760px)").matches);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const m = matchMedia("(max-width: 760px)");
    const f = () => setNarrow(m.matches);
    m.addEventListener("change", f);
    const size = () => document.documentElement.style.setProperty("--qm-bar", `${bar.current!.getBoundingClientRect().height}px`);
    size();
    const o = new ResizeObserver(size);
    o.observe(bar.current!);
    return () => { m.removeEventListener("change", f); o.disconnect(); };
  }, []);
  const go = (m: Moment) => { keep.moment = m; setMoment(m); setOwn(OWN); setLast(undefined); setRun(run + 1); };
  const w: World = { own, setOwn, direction, onTally: setLast };
  const effort = last && [last.presses ? `${last.presses} ${last.presses === 1 ? "painallus" : "painallusta"}` : "", last.keys ? `${last.keys} näppäintä` : "", last.scrolled ? "vieritys" : ""].filter(Boolean).join(", ");
  const message = moment === "m1" || moment === "m2";
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}>
        <div className="qm-bar" ref={bar} role="group" aria-label="Kokeilu">
          <p><strong>{direction + 1} {names[direction]}.</strong> {lines[direction]}</p>
          <div className="qm-moments">
            <Segmented label="Hetki" value={moment} onChange={(m) => go(m as Moment)} options={[{ id: "m1", label: "Viestikenttä" }, { id: "m2", label: "Uusi malli" }, { id: "m3", label: "Ajastus" }, { id: "m4", label: "Puhelin" }]} />
            <p className="qm-task">{tasks[moment]} <span className="qm-count" role="status">{effort ? <><b>Äskeinen: {effort}.</b> </> : null}Nykyisin {now[moment]}.</span></p>
          </div>
        </div>
        <div className="qm-app" data-stage="" key={`${moment}${run}`} data-moment={moment}>
          {moment === "m4" ? (
            <div className="qm-phones">
              <Phone w={w} frame="Viestikenttä" keys>{(phone) => <><Empty /><div className="qm-frame-end"><Message w={w} phone={phone} /></div></>}</Phone>
              {narrow ? null : <Phone w={w} frame="Ajastus" keys>{(phone) => <div className="qm-frame-page"><Schedule w={w} phone={phone} /></div>}</Phone>}
            </div>
          ) : (
            <AppShell mobileTitle={message ? "Uusi keskustelu" : "Ajastukset"} rail={<Rail at={message ? "message" : "schedule"} />}
              main={message ? (
                <ConversationFrame>
                  <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" activityAnimated={false} controlLabel="" workspaceLabel="kotisivu" workspaceHref="/workspaces/kotisivu" detailsExpanded={false} onToggleDetails={noop} emptyConversation />
                  <ConversationStream label="Uusi keskustelu"><Empty /></ConversationStream>
                  <Message w={w} phone={narrow} />
                </ConversationFrame>
              ) : (
                <div className="sc-page" data-testid="schedules-page">
                  <h1>Ajastukset</h1>
                  <div className="sc-layout">
                    <ul className="sc-list">
                      <li className="sc-row" aria-current="true"><span className="sc-row-name">Aamukatsaus</span></li>
                      <li className="sc-row"><span className="sc-row-name">Kuukausikooste</span></li>
                    </ul>
                    <div className="sc-detail-pane"><Schedule w={w} phone={narrow} /></div>
                  </div>
                </div>
              )} />
          )}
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
