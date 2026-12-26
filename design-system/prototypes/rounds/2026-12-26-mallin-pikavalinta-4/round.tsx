import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import type { Pair } from "../2026-12-26-mallin-pikavalinta-3/models";
import { Workshop } from "../2026-12-26-mallin-pikavalinta-3/pages";
import { Choose } from "../2026-12-26-mallin-pikavalinta-3/picker";
import { SONNET, type Start, useWorld } from "../2026-12-26-mallin-pikavalinta-3/world";
import "../2026-12-26-mallin-pikavalinta-3/round.css";
import { useList } from "./list";
import { Page } from "./page";
import { Picker } from "./picker";
import { type Lang, TEXTS } from "./texts";
import "./round.css";

// The page of round 3's Työpöytä and its picker. Axis: how much they say by
// themselves. 1 the same page in fewer words; 2 lists of names, everything
// else of the chosen one; 3 silent unless something differs; 4 round 3 as it
// was, run from its own files. Shell, composer, chip, buttons and segments
// are production.

export const title = "Mallin valinta 4 · kuinka paljon sivu sanoo itse";
export const check = {
  ready: "[data-testid=done]",
  clicks: [
    ["[data-open-row='claude-bridge/claude-opus-5-5']", "[data-level] [data-testid=segment-max]", "[data-handle='claude-bridge/claude-opus-5-5']", "[data-testid='up:claude-bridge/claude-opus-5-5']", "[data-testid='drop:openai-codex/gpt-6.1-luna']", "[data-testid=undo]", "[data-moment=add]", "[data-testid='add:claude-bridge/claude-fable-5-2']", "[data-testid='older:claude-bridge']", "[data-moment=month]", "[data-testid=news-swap]", "[data-testid=undo]", "[data-testid=news-keep]", "[data-moment=barred]", "[data-moment=long]", "[data-moment=daily]", "[data-pick='claude-bridge/claude-opus-5-5']", "[data-testid=chip]", "[data-level] [data-testid=segment-max]", "[data-testid=chip]", "[data-testid=all]", "[data-testid=back]", "[data-testid=edit]", "[data-testid=done]", "[data-moment=day1]", "[data-moment=w900]", "[data-moment=phone]"],
    ["[data-open-row='claude-bridge/claude-opus-5-5']", "[data-level] [data-testid=segment-max]", "[data-handle='claude-bridge/claude-opus-5-5']", "[data-testid='down:claude-bridge/claude-opus-5-5']", "[data-testid='drop:claude-bridge/claude-opus-5-5']", "[data-testid=undo]", "[data-moment=add]", "[data-testid='add:claude-bridge/claude-fable-5-2']", "[data-testid='older:claude-bridge']", "[data-moment=month]", "[data-testid=news-swap]", "[data-testid=undo]", "[data-moment=barred]", "[data-moment=long]", "[data-moment=daily]", "[data-pick='claude-bridge/claude-opus-5-5']", "[data-testid=chip]", "[data-level] [data-testid=segment-max]", "[data-testid=chip]", "[data-testid=all]", "[data-testid=back]", "[data-testid=edit]", "[data-testid=done]", "[data-moment=day1]", "[data-moment=w900]", "[data-moment=phone]"],
    ["[data-open-row='claude-bridge/claude-opus-5-5']", "[data-level] [data-testid=segment-max]", "[data-handle='claude-bridge/claude-opus-5-5']", "[data-testid='up:claude-bridge/claude-opus-5-5']", "[data-testid='up:claude-bridge/claude-opus-5-5'] ~ button, [data-handle='claude-bridge/claude-opus-5-5']", "[data-moment=add]", "[data-testid='add:claude-bridge/claude-fable-5-2']", "[data-testid='older:claude-bridge']", "[data-moment=month]", "[data-testid=news-swap]", "[data-testid=undo]", "[data-moment=barred]", "[data-moment=long]", "[data-moment=daily]", "[data-pick='claude-bridge/claude-opus-5-5']", "[data-testid=chip]", "[data-level] [data-testid=segment-max]", "[data-testid=chip]", "[data-testid=all]", "[data-testid=back]", "[data-testid=edit]", "[data-testid=done]", "[data-moment=day1]", "[data-moment=w900]", "[data-moment=phone]"],
    ["[data-open-row='claude-bridge/claude-opus-5-5']", "[data-level] [data-testid=segment-max]", "[data-moment=add]", "[data-moment=month]", "[data-testid=news-swap]", "[data-testid=undo]", "[data-moment=barred]", "[data-moment=long]", "[data-moment=daily]", "[data-pick='claude-bridge/claude-opus-5-5']", "[data-moment=day1]", "[data-moment=w900]", "[data-moment=phone]"],
  ],
};

const params = new URLSearchParams(location.search);
const lang = (["en", "ja"].includes(params.get("lang")!) ? params.get("lang") : "fi") as Lang;
// The product fetches its Japanese shell from the server, which a view has not.
setPersonalLanguage(lang === "ja" ? "en" : lang);
document.documentElement.lang = lang;
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const noop = () => {};

const names = ["Karsittu", "Valitusta", "Poikkeava", "Lähtökohta"];
const lines = [
  "Sama sivu vähemmin sanoin: yksi rivi mallia kohden, ja nopeus ja kulutus vain palkkeina.",
  "Listoilla on vain nimiä ja merkkejä. Paina mallia, niin siitä kerrotaan yhdessä paikassa.",
  "Sivu on hiljaa, kun kaikki on tavallista. Teksti kertoo vain siitä, mikä poikkeaa.",
  "Kierroksen 3 Työpöytä sellaisenaan.",
];
const FABLE = "claude-bridge/claude-fable-5-2", OPUS = "claude-bridge/claude-opus-5-5";

type MomentId = "edit" | "level" | "add" | "month" | "barred" | "long" | "daily" | "day1" | "w900" | "phone";
/** `prep` presses the way to the moment, where the way is not the point. */
type Moment = { label: string; task: string; start?: Start; picker?: true; prep?: (v: number, narrow: boolean) => string[] };
const tab = (narrow: boolean) => (narrow ? ["[data-testid=segment-all]"] : []);
const moments: Record<MomentId, Moment> = {
  edit: { label: "Sivu", task: "Tämä on sivu, kun sille tulee." },
  level: { label: "Malli ja taso", task: "Opus 5.5 on valittu. Anna sille taso Max.", prep: () => [`[data-open-row="${OPUS}"]`] },
  add: { label: "Lisää tuntematon", task: "Et tunne Fable 5.2:ta. Selvitä, mihin se sopii, ja lisää se.", prep: (v, n) => [...tab(n), ...(v === 1 ? [`[data-see="${FABLE}"]`] : [])] },
  month: { label: "Uusi versio", task: "Opus 5.6 on ilmestynyt, ja listalla on Opus 5.5. Vaihda se.", start: "month", prep: (v, n) => (n && v === 1 ? [`[data-open-row="${OPUS}"]`] : []) },
  barred: { label: "Estetyt", task: "Ylläpitäjä on keskeyttänyt omat API-avaimet, ja Terra ei toimi tilillä.", start: "barred" },
  long: { label: "Pitkä lista", task: "Listalla on kaksitoista mallia, ja kaksi niistä maksetaan käytöstä.", start: "long" },
  daily: { label: "Valitsin", task: "Vaihda Sonnet 5.5 → Opus 5.5. Kokeile sitten toista tasoa.", picker: true },
  day1: { label: "Ensimmäinen päivä", task: "ChatGPT, Claude ja Kimi Code on juuri kytketty. Lista alkaa perusmalleista.", start: "day1" },
  w900: { label: "900 px", task: "Sama sivu 900 pikselin levyisessä ikkunassa." },
  phone: { label: "Puhelin", task: "Vasemmalla lista tehdään, oikealla se on käytössä." },
};
const keep = { moment: (params.get("at") ?? "edit") as MomentId };
if (!moments[keep.moment]) keep.moment = "edit";

type Kit = { page: (onDone: () => void) => ReactNode; pick: (o: { phone: boolean; start: boolean; stay?: boolean; onEdit: () => void }) => ReactNode };
type StageProps = { v: number; id: MomentId; narrow: boolean };
const first: Pair = { model: SONNET, level: "medium" };

function Quiet(p: StageProps) {
  const l = useList(p.v, moments[p.id].start ?? "usual", TEXTS[lang]);
  const [value, setValue] = useState(first);
  return <Layout {...p} kit={{ page: (onDone) => <Page l={l} onDone={onDone} />, pick: (o) => <Picker l={l} value={value} onPick={setValue} {...o} /> }} />;
}
/** Round 3, from round 3's own files. */
function Baseline(p: StageProps) {
  const edit = useRef(noop);
  const w = useWorld(1, moments[p.id].start ?? "usual", () => edit.current());
  const [value, setValue] = useState(first);
  return (
    <Layout {...p} kit={{
      page: (onDone) => <Workshop w={w} onDone={onDone} />,
      pick: (o) => {
        edit.current = o.onEdit;
        return <Choose w={w} where="message" value={value} phone={o.phone} up start={o.start ? "short" : undefined} stay={o.stay} testId="chip" label="Uuden keskustelun malli" triggerClass="mo-chip" trigger={<ModelChip model={value.model} thinking={value.level} models={w.db.catalog} className="md-pill" />} onPick={setValue} />;
      },
    }} />
  );
}

function Message({ picker }: { picker: ReactNode }) {
  const [draft, setDraft] = useState("Käy läpi yhteystietosivu ja ehdota, mitä siitä voi jättää pois.");
  return <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={() => setDraft("")} onSteer={noop} onFollowUp={noop} modelPicker={picker} />;
}
function Rail() {
  const row = { agentId: "a1", href: "/c/a1", title: "Uusi keskustelu", workspaceId: "kotisivu", workspaceName: "kotisivu", changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: true };
  return (
    <WorkspaceRail collapsed={false} serverLabel="Example Studio" connectionLabel="Yhdistetty" connectionTone="success" filterValue="" resultSummary="1" listState="ready"
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }, { id: "schedules", testId: "rail-schedules", label: "Ajastukset", href: "/schedules" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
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

function Layout({ id, narrow, kit }: StageProps & { kit: Kit }) {
  const [editing, setEditing] = useState(!moments[id].picker);
  // Leaving the page opens the picker, where the change is seen at once.
  const page = () => kit.page(() => setEditing(false));
  const pick = (phone: boolean, stay?: boolean) => kit.pick({ phone, start: true, stay, onEdit: () => setEditing(true) });
  if (id === "phone")
    return (
      <div className="mo-phones">
        <Phone label="Lista tehdään">{editing ? page() : <><Empty /><div className="mo-frame-end"><Message picker={pick(true, !narrow)} /></div></>}</Phone>
        {narrow ? null : <Phone label="Lista on käytössä"><Empty /><div className="mo-frame-end"><Message picker={pick(true, true)} /></div></Phone>}
      </div>
    );
  return (
    <AppShell mobileTitle={editing ? "Asetukset" : "Uusi keskustelu"} rail={<Rail />}
      main={editing ? page() : (
        <ConversationFrame>
          <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" activityAnimated={false} controlLabel="" workspaceLabel="kotisivu" workspaceHref="/workspaces/kotisivu" detailsExpanded={false} onToggleDetails={noop} emptyConversation />
          <ConversationStream label="Uusi keskustelu"><Empty /></ConversationStream>
          <Message picker={pick(narrow)} />
        </ConversationFrame>
      )} />
  );
}

/** Words the page or the picker shows, scrolled into sight or not. */
function words() {
  let n = 0;
  for (const box of document.querySelectorAll(".mo-page, .ml-page, .mo-panel, .ml-panel")) {
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement!;
      if (el.closest(".ah-visually-hidden") || !el.getClientRects().length) continue;
      n += walk.currentNode.textContent!.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    }
  }
  return n;
}

let show: (at: MomentId) => void = noop;
function App({ v }: { v: number }) {
  const [id, setId] = useState<MomentId>(keep.moment);
  const [run, setRun] = useState(0);
  const [presses, setPresses] = useState(0);
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 760px)").matches);
  const bar = useRef<HTMLDivElement>(null), app = useRef<HTMLDivElement>(null), count = useRef<HTMLSpanElement>(null);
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
  useEffect(() => {
    // Two frames: the page first learns whether it has room for two columns.
    let f = requestAnimationFrame(() => { f = requestAnimationFrame(() => {
      const isNarrow = !!app.current!.querySelector(".ml-tabs, .mo-tabs");
      for (const s of moments[id].prep?.(v, isNarrow) ?? []) flushSync(() => app.current!.querySelector<HTMLElement>(s)?.click());
      app.current!.setAttribute("data-prepared", "");
    }); });
    const tell = () => { if (count.current) count.current.textContent = `Sanoja ${words()}`; };
    tell();
    const o = new MutationObserver(tell);
    o.observe(app.current!, { subtree: true, childList: true, characterData: true });
    return () => { cancelAnimationFrame(f); o.disconnect(); };
  }, [id, run]);
  const go = (m: MomentId) => { keep.moment = m; setId(m); setPresses(0); setRun((r) => r + 1); };
  show = go;
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}>
        <div className="mo-bar" ref={bar} role="group" aria-label="Kokeilu">
          <p><strong>{v + 1} {names[v]}.</strong> {lines[v]}</p>
          <div className="mo-moments" role="group" aria-label="Hetki">
            {(Object.keys(moments) as MomentId[]).map((m) => <button key={m} type="button" className="mo-moment" data-moment={m} aria-pressed={m === id} onClick={() => go(m)}>{moments[m].label}</button>)}
          </div>
          <p className="mo-task">{moments[id].task} <span className="mo-count"><span ref={count} data-words="" /> · painalluksia {presses}</span></p>
        </div>
        <div className="mo-app" ref={app} data-stage="" key={`${id}${run}`} data-at={id}
          onClickCapture={(e) => { const el = e.target as HTMLElement; if (e.detail > 0 && el.closest("button")) setPresses((n) => n + 1); }}>
          {v === 3 ? <Baseline v={v} id={id} narrow={narrow} /> : <Quiet v={v} id={id} narrow={narrow} />}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

const root = createRoot(document.getElementById("root")!);
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
const variants = names.map((_, v) => () => <App key={v} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  // An opaque Habitat frame cannot rewrite the enclosing view's URL.
  replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* opaque frame */ } },
});
/** For a video or a check: round.show(2, "month"). Versions are 1–4. */
Object.assign(window, { round: {
  versions: names, moments: Object.keys(moments),
  show(v: number, at: MomentId) { keep.moment = at; if (picker.children[v]?.getAttribute("aria-current") === "true") show(at); else (picker.children[v] as HTMLElement).click(); },
} });
