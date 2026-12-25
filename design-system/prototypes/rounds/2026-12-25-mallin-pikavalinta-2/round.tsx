import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { refused } from "../../../../web/src/components/ModelPicker";
import { modelDescription } from "../../../../web/src/components/modelPresentation";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Checkbox } from "../../../../web/src/components/Primitives";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { modelsText } from "../../../../web/src/text/models";
import { schedulesText } from "../../../../web/src/text/schedules";
import { Choose, RouteHead, type Said, type Where, type World } from "./choose";
import { type Entry, makeDb, nearest, type Pair, samePair } from "./models";
import "./round.css";

// Only the models one uses. Axis: how a model gets into the short list, and
// out of it. 1 the product fills it and one corrects; 2 one fills it in
// Settings; 3 use fills it. The chip, composer, shell, schedule rows and
// checkboxes are production; the panel (choose.tsx) is the round's own.

export const title = "Mallin valinta 2 · miten malli tulee lyhyelle listalle";
const OPUS = "claude-bridge/claude-opus-5-5";
const NEW_OPUS = "claude-bridge/claude-opus-5-6";
const SONNET = "claude-bridge/claude-sonnet-5-5";
const FABLE = "claude-bridge/claude-fable-5-2";
const SOL = "openai-codex/gpt-6.1-sol";
const LUNA = "openai-codex/gpt-6.1-luna";
const K3 = "kimi-coding/k3";
const HAIKU_KEY = "anthropic/claude-haiku-5-5";
export const check = {
  ready: "[data-testid=qm-panel]",
  clicks: [
    ["[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-moment=keep]", "[data-all]", "[data-toggle='claude-bridge/claude-fable-5-2']", "[data-model='claude-bridge/claude-fable-5-2']", "[data-moment=drop]", "[data-all]", "[data-toggle='openai-codex/gpt-6.1-luna']", "[data-back]", "[data-undo]", "[data-moment=day1]", "[data-levels='claude-bridge/claude-opus-5-5']", "[data-moment=month]", "[data-news=both]", "[data-moment=schedule]", "[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-moment=phone]", "[data-all]"],
    ["[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-moment=keep]", "[data-edit]", "[data-testid='set:claude-bridge/claude-fable-5-2']", "[data-leave]", "[data-moment=once]", "[data-all]", "[data-model='claude-bridge/claude-fable-5-2']", "[data-moment=month]", "[data-news=swap]", "[data-moment=schedule]", "[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-moment=phone]", "[data-edit]"],
    ["[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-moment=once]", "[data-all]", "[data-model='claude-bridge/claude-fable-5-2']", "[data-testid=chip]", "[data-pin='claude-bridge/claude-fable-5-2:medium']", "[data-moment=drop]", "[data-drop='openai-codex/gpt-6.1-luna:low']", "[data-undo]", "[data-moment=day1]", "[data-moment=month]", "[data-moment=schedule]", "[data-pick='own:claude-bridge/claude-opus-5-5:high']", "[data-moment=phone]", "[data-all]"],
  ],
};

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const noop = () => {};
const t = schedulesText.fi;

const names = ["Valmis", "Oma", "Oppiva"];
const lines = [
  "Kunkin palvelun perusmallit ovat valmiina ja vaihtuvat uusiin itsestään. Lisäät ja poistat Kaikki mallit -kohdassa.",
  "Listalla on se, minkä olet asetuksissa valinnut. Mikään ei vaihdu ilman sinua.",
  "Listalla on se, mitä olet käyttänyt: malli ja taso yhdessä. Kuukauden käyttämättä ollut lähtee itsestään, kiinnitetty pysyy.",
];

type MomentId = "daily" | "once" | "keep" | "drop" | "day1" | "day3" | "month" | "schedule" | "phone" | "admin";
type Moment = { label: string; task: ReactNode; now?: string };
const moments: Record<MomentId, Moment> = {
  daily: { label: "Arki", task: "Vaihda Sonnet 5.5 · Medium → Opus 5.5 · High.", now: "4 painallusta ja vieritys" },
  once: { label: "Kerran", task: "Käytä kerran Fable 5.2:ta. Se ei ole listalla.", now: "4 painallusta ja vieritys" },
  keep: { label: "Pidä", task: "Käytä Fable 5.2:ta ja pidä se listalla." },
  drop: { label: "Poista", task: "Ota GPT-6.1 Luna pois listalta. Yksi ajastus käyttää sitä." },
  day1: { label: "1. päivä: yksi tilaus", task: "Claude-tilaus on juuri kytketty. Mitään ei ole valittu eikä käytetty." },
  day3: { label: "1. päivä: kolme ja avain", task: "ChatGPT, Claude, Kimi Code ja Anthropicin API-avain, yhteensä 25 mallia. Mitään ei ole vielä valittu." },
  month: { label: "Kuukausi myöhemmin", task: "Opus 5.6 on ilmestynyt. Haikua ja Kimiä et ole käyttänyt kuukauteen." },
  schedule: { label: "Ajastus", task: "Vaihda ajastuksen malliksi Opus 5.5 · High. Painallus tallentaa heti.", now: "3 painallusta ja vieritys, ilman tasoa" },
  phone: { label: "Puhelin", task: "Sama vaihto puhelimella: Sonnet 5.5 · Medium → Opus 5.5 · High.", now: "4 painallusta ja vieritys" },
  admin: { label: "Ylläpitäjä", task: "Ylläpitäjä on keskeyttänyt Kimi Coden ja omat API-avaimet koko sivustolta." },
};
const keep = { moment: (new URLSearchParams(location.search).get("at") ?? "daily") as MomentId };
if (!moments[keep.moment]) keep.moment = "daily";

/* ---------- what each direction's list is at the start of a moment ---------- */
const WANT: Record<string, string> = { [OPUS]: "high", [NEW_OPUS]: "high", [LUNA]: "low", [HAIKU_KEY]: "low", "claude-bridge/claude-haiku-5-5": "low", [K3]: "high" };
const dbOf = (id: MomentId) => makeDb({
  providers: id === "day1" ? ["claude-bridge"] : ["openai-codex", "claude-bridge", "kimi-coding", "anthropic"],
  later: id === "month",
  paused: id === "admin" ? ["kimi-coding", "anthropic"] : [],
});
function startList(direction: number, id: MomentId, basic: string[]): Entry[] {
  const first = id === "day1" || id === "day3";
  const e = (model: string, group: Entry["group"], level = "", when?: string): Entry => ({ model, level, group, when });
  if (direction === 0) return basic.map((k) => e(k, "basic"));
  if (direction === 1) return (first ? basic : [SOL, LUNA, OPUS, SONNET, K3, ...(id === "admin" ? [HAIKU_KEY] : [])]).map((k) => e(k, "own"));
  if (first) return basic.map((k) => e(k, "seed", "medium"));
  const pins = [e(OPUS, "pin", "high"), e(SONNET, "pin", "medium")];
  return id === "month"
    ? [...pins, e(LUNA, "recent", "low", "eilen"), e(NEW_OPUS, "recent", "high", "uusi versio")]
    : [...pins, e(LUNA, "recent", "low", "eilen"), e(HAIKU_KEY, "recent", "low", "5 päivää sitten"), e(K3, "recent", "high", "3 viikkoa sitten")];
}

function useWorld(direction: number, id: MomentId, settings: () => void): World {
  const db = useMemo(() => dbOf(id), [id]);
  const [raw, setRaw] = useState(() => startList(direction, id, db.basic));
  const [levels, setLevels] = useState<Record<string, string>>(id.startsWith("day") ? {} : WANT);
  const [said, setSaid] = useState<Said>();
  const [told, setTold] = useState(false);
  const levelOf = (key: string) => nearest(db.row(key), levels[key] ?? "medium");
  const list = direction === 2 ? raw.map((e) => ({ ...e, level: nearest(db.row(e.model), e.level) })) : raw.map((e) => ({ ...e, level: levelOf(e.model) })).sort((a, b) => db.order(a.model) - db.order(b.model));
  const usedBy = (key: string) => ({ [LUNA]: "ajastus Kuukausikooste", [SOL]: "työtilan oletus" })[key];
  const entry = (model: string): Entry => ({ model, level: "", group: direction === 0 && db.basic.includes(model) ? "basic" : "own" });
  const add = (key: string) => { setSaid(undefined); setRaw((l) => (l.some((e) => e.model === key) ? l : [...l, entry(key)])); };
  return {
    direction, db, list, levelOf, usedBy, said, settings, add,
    drop: (p) => {
      const before = raw;
      const user = usedBy(p.model);
      setRaw(raw.filter((e) => (direction === 2 ? !samePair(db.row(e.model) && { ...e, level: nearest(db.row(e.model), e.level) }, p) : e.model !== p.model)));
      setSaid({ text: `${db.row(p.model).label} poistui listalta.${user ? ` Sitä käyttää yhä ${user}.` : ""}`, undo: () => { setRaw(before); setSaid(undefined); } });
    },
    pin: (p) => setRaw((l) => {
      const e = l.find((x) => samePair(x, p))!;
      const rest = l.filter((x) => x !== e);
      return e.group === "pin" ? [...rest.filter((x) => x.group === "pin"), { ...e, group: "recent", when: "juuri nyt" }, ...rest.filter((x) => x.group !== "pin")] : [...rest.filter((x) => x.group === "pin"), { ...e, group: "pin" }, ...rest.filter((x) => x.group !== "pin")];
    }),
    picked: (p, where: Where) => {
      setSaid(undefined);
      // A schedule's level must not change what the message field offers next.
      if (where === "message") setLevels((l) => ({ ...l, [p.model]: p.level }));
      if (direction === 2) setRaw((l) => (l.some((e) => e.group === "pin" && samePair(e, p)) ? l : [{ ...p, group: "recent", when: "juuri nyt" }, ...l.filter((e) => !samePair(e, p) && !(e.group === "seed" && e.model === p.model))]));
    },
    news: id === "month" && !told ? {
      fresh: NEW_OPUS, old: OPUS,
      swap: () => { setTold(true); setRaw((l) => l.map((e) => (e.model === OPUS ? { ...e, model: NEW_OPUS } : e))); },
      both: () => { setTold(true); add(direction === 0 ? OPUS : NEW_OPUS); },
    } : undefined,
  };
}

/* ---------- places ---------- */
type Held = { message: Pair; setMessage: (p: Pair) => void; schedule?: Pair; setSchedule: (p?: Pair) => void; fallback?: Pair; setFallback: (p?: Pair) => void };

function Message({ w, held, phone, startOpen }: { w: World; held: Held; phone: boolean; startOpen?: boolean }) {
  const [draft, setDraft] = useState("");
  const value = held.message;
  return (
    <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={() => setDraft("")} onSteer={noop} onFollowUp={noop}
      modelPicker={
        <Choose w={w} where="message" value={value} phone={phone} up startOpen={startOpen} testId="chip" label={`Uuden keskustelun malli: ${w.db.pairName(value)}, ${w.db.routeName(value.model)}`} triggerClass="qm-chip"
          trigger={<ModelChip model={value.model} thinking={value.level} models={w.db.catalog} className="md-pill" />} onPick={held.setMessage} />
      } />
  );
}

function Schedule({ w, held, phone, startOpen }: { w: World; held: Held; phone: boolean; startOpen?: boolean }) {
  const { db } = w;
  const { schedule: model, fallback } = held;
  const [said, setSaid] = useState<{ text: string; undo: () => void }>();
  const standard: Pair = { model: SOL, level: "medium" };
  const own = model ?? standard;
  const same = fallback && !db.metered(fallback.model) && db.routeName(fallback.model) === db.routeName(own.model);
  const save = (set: (p?: Pair) => void, before: Pair | undefined, text: string) => (p?: Pair) => { set(p); setSaid({ text, undo: () => { set(before); setSaid(undefined); } }); };
  const saveModel = save(held.setSchedule, model, t.modelSaved);
  const saveFallback = save(held.setFallback, fallback, t.fallbackSaved);
  return (
    <article className="sc-detail" aria-label="Aamukatsaus">
      <header className="sc-detail-head"><div className="sc-detail-title"><h2>Aamukatsaus</h2></div></header>
      <p className="sc-note">Joka päivä klo 5.30 · seuraava ajo huomenna</p>
      <div className="sc-models">
        <div className="sc-model-row">
          <span className="sc-model-label">{t.facts.model}</span>
          <span className="sc-model-value" data-testid="model-value"><strong>{model ? db.pairName(model) : `Oletus: ${db.pairName(standard)}`}</strong><span>{model ? db.routeLine(model.model) : t.workspaceModel}</span></span>
          <Choose w={w} phone={phone} startOpen={startOpen} where="schedule" value={model} testId="edit-model" triggerClass="qm-change" trigger={t.changeValue} label={t.chooseModel}
            auto={{ label: `Oletus: ${db.pairName(standard)}`, detail: t.workspaceModel, chosen: !model, onPick: () => saveModel(undefined) }}
            blocked={(k) => (k === fallback?.model ? t.fallbackConflict : undefined)} onPick={saveModel} />
        </div>
        <div className="sc-model-row">
          <span className="sc-model-label">{t.facts.fallback}</span>
          <span className="sc-model-value" data-testid="fallback-value"><strong>{fallback ? db.pairName(fallback) : t.noFallback}</strong>{fallback ? <span>{db.routeLine(fallback.model)}</span> : null}
            {fallback ? (same ? <small>{t.sameSubscription(db.routeName(fallback.model))}</small> : null) : <small>{t.noFallbackDetail}</small>}</span>
          <Choose w={w} phone={phone} where="fallback" value={fallback} testId="edit-fallback" triggerClass="qm-change" trigger={fallback ? t.changeValue : t.chooseValue} label={t.chooseFallback}
            intro="Eri tilauksen malli auttaa myös, kun kiintiö loppuu."
            auto={{ label: t.noFallback, chosen: !fallback, onPick: () => saveFallback(undefined) }}
            blocked={(k) => (k === own.model ? t.ownModelConflict : undefined)} onPick={saveFallback} />
        </div>
      </div>
      <p className="qm-saved" role="status">{said ? <>{said.text} <button type="button" className="qm-plain" data-unsave="" onClick={said.undo}>Kumoa</button></> : null}</p>
    </article>
  );
}

/** Direction 2's own place: Settings › AI › Models. */
function Settings({ w, onLeave }: { w: World; onLeave: () => void }) {
  const { db } = w;
  const [older, setOlder] = useState<string[]>([]);
  return (
    <div className="qm-settings" data-testid="settings">
      <button type="button" className="qm-plain" data-leave="" onClick={onLeave}>‹ Takaisin</button>
      <p className="qm-crumb">Asetukset › Tekoäly</p>
      <h1>Mallit</h1>
      <p>Valitut mallit näkyvät kaikkialla, missä malli valitaan. Muut löytyvät sieltä kohdasta Kaikki mallit.</p>
      {db.sections.map((s) => {
        const old = s.models.filter((m) => m.older);
        const paused = db.paused(`${s.provider}/`);
        const all = older.includes(s.provider);
        const seen = s.models.filter((m) => (!refused(m) && (!m.older || all)) || w.list.some((e) => e.model === m.key));
        return (
          <section key={s.provider}>
            <RouteHead db={db} provider={s.provider} />
            <div className="qm-set">
              {seen.map((m) => {
                const on = w.list.some((e) => e.model === m.key);
                const used = w.usedBy(m.key);
                return <Checkbox key={m.key} data-testid={`set:${m.key}`} label={m.label} checked={on} onChange={(v) => (v ? w.add(m.key) : w.drop({ model: m.key, level: "" }))}
                  hint={[modelDescription(m.id), used && `Käytössä: ${used}.`].filter(Boolean).join(" ") || undefined}
                  availability={paused ? { state: "disabled" as const, reason: on ? "Palaa listalle, kun ylläpitäjä sallii." : "Ylläpitäjä on keskeyttänyt." } : undefined} />;
              })}
            </div>
            {old.length && !all && !paused ? <button type="button" className="qm-plain" data-set-older={s.provider} onClick={() => setOlder([...older, s.provider])}>{modelsText.fi.older(old.length)}</button> : null}
          </section>
        );
      })}
    </div>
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
const Phone = ({ frame, children }: { frame: string; children: ReactNode }) => (
  <figure className="qm-phone-fig"><figcaption>{frame}</figcaption><div className="qm-frame" data-stage="">{children}</div></figure>
);

function Stage({ direction, id, narrow }: { direction: number; id: MomentId; narrow: boolean }) {
  const [settings, setSettings] = useState(false);
  const [back, setBack] = useState(false);
  const w = useWorld(direction, id, () => setSettings(true));
  const [message, setMessage] = useState<Pair>({ model: SONNET, level: "medium" });
  const [schedule, setSchedule] = useState<Pair | undefined>(id === "schedule" ? { model: "claude-bridge/claude-opus-5-1", level: "medium" } : { model: SONNET, level: "medium" });
  const [fallback, setFallback] = useState<Pair>();
  const held: Held = { message, setMessage, schedule, setSchedule, fallback, setFallback };
  // Coming back from Settings opens the picker where it was left.
  const leave = () => { setSettings(false); setBack(true); };
  const auto = !settings || back;
  if (id === "phone")
    return (
      <div className="qm-phones">
        <Phone frame="Viestikenttä">{settings ? <Settings w={w} onLeave={leave} /> : <><Empty /><div className="qm-frame-end"><Message w={w} held={held} phone startOpen={auto} /></div></>}</Phone>
        {narrow ? null : <Phone frame="Ajastus"><div className="qm-frame-page"><Schedule w={w} held={held} phone /></div></Phone>}
      </div>
    );
  const atSchedule = id === "schedule";
  return (
    <AppShell mobileTitle={settings ? "Asetukset" : atSchedule ? "Ajastukset" : "Uusi keskustelu"} rail={<Rail at={atSchedule ? "schedule" : "message"} />}
      main={settings ? <Settings w={w} onLeave={leave} /> : atSchedule ? (
        <div className="sc-page" data-testid="schedules-page">
          <h1>Ajastukset</h1>
          <div className="sc-layout">
            <ul className="sc-list">
              <li className="sc-row" aria-current="true"><span className="sc-row-name">Aamukatsaus</span></li>
              <li className="sc-row"><span className="sc-row-name">Kuukausikooste</span></li>
            </ul>
            <div className="sc-detail-pane"><Schedule w={w} held={held} phone={narrow} startOpen={auto} /></div>
          </div>
        </div>
      ) : (
        <ConversationFrame>
          <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" activityAnimated={false} controlLabel="" workspaceLabel="kotisivu" workspaceHref="/workspaces/kotisivu" detailsExpanded={false} onToggleDetails={noop} emptyConversation />
          <ConversationStream label="Uusi keskustelu"><Empty /></ConversationStream>
          <Message w={w} held={held} phone={narrow} startOpen={auto} />
        </ConversationFrame>
      )} />
  );
}

function App({ direction }: { direction: number }) {
  const [id, setId] = useState<MomentId>(keep.moment);
  const [run, setRun] = useState(0);
  const [count, setCount] = useState(1);
  const [scrolled, setScrolled] = useState(false);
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
  const go = (m: MomentId) => { keep.moment = m; setId(m); setCount(1); setScrolled(false); setRun(run + 1); };
  const scrolls = (e: { target: EventTarget }) => { const l = (e.target as HTMLElement).closest(".qm-scroll, .qm-settings"); if (l && l.scrollHeight > l.clientHeight + 1) setScrolled(true); };
  const { task, now } = moments[id];
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}>
        <div className="qm-bar" ref={bar} role="group" aria-label="Kokeilu">
          <p className="qm-line"><strong>{direction + 1} {names[direction]} lista.</strong> {lines[direction]}</p>
          <div className="qm-moments" role="group" aria-label="Hetki">
            {(Object.keys(moments) as MomentId[]).map((m) => <button key={m} type="button" className="qm-moment" data-moment={m} aria-pressed={m === id} onClick={() => go(m)}>{moments[m].label}</button>)}
          </div>
          <p className="qm-task">{task} <span className="qm-count"><b>Painalluksia {count}{scrolled ? " ja vieritys" : ""}.</b>{now ? ` Nykyisin ${now}.` : ""}</span></p>
        </div>
        <div className="qm-app" data-stage="" key={`${id}${run}`} data-at={id} onWheel={scrolls} onTouchMove={scrolls}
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
