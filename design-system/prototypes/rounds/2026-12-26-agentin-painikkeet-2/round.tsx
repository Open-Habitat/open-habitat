import React, { type ReactNode, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import type { RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { CommandRun } from "../../../../web/src/components/composer/CommandRun";
import { ControlButton, IconButton } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, LiveToolRow, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { ParticipantMessage, SharedViewer } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { simulate } from "./phone";
import { asRead, type Item, type Res, Sim } from "./sim";
import { FACTS, GUEST, LINES, MAIN, MOMENTS, type Moment, NAMES, OUTCOMES, type Outcome, OWNER, ROWS, RULES, ruleOf, SAMPLE, SCENE, SCRIPTS, type Sid, WS } from "./text";
import "./round.css";

// agent-offered-buttons, round 2: what the result of a script button does to
// the agent's own loop. 1 waits in the conversation like a typed `!command`;
// 2 tells the agent at once when it asked to hear; 3 is a step a running turn
// waits for. The command's card, the field and its `!` mode are production
// components; the parts named .ab- are the round's. Nothing is really run.

export const title = "Skriptipainike ja agentin silmukka";
export const check = {
  ready: ".ab-app .ah-app-shell",
  clicks: [
    ['[data-testid="ab-run-check"]', "#m-publish", '[data-testid="ab-run-publish"]', "#m-work", "#m-stopped", "#m-morning", "#m-shared"],
    ['[data-testid="ab-run-check"]', "#m-publish", '[data-testid="ab-run-publish"]', "#m-work", "#m-stopped", "#m-morning", "#m-shared"],
    ['[data-testid="ab-run-check"]', "#m-publish", '[data-testid="ab-run-publish"]', "#m-work", "#m-stopped", "#m-morning", "#m-shared"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const T0 = Date.now();
const MODEL = "anthropic/claude-opus-5-5";
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: WS[0] } as never;
const SPEECH = { onOpenSettings: noop, deps: { mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream"); }, now: () => Date.now(), setInterval: (f: () => void, ms: number) => window.setInterval(f, ms), clearInterval: (id: number) => window.clearInterval(id) } } as never;

/* ---------- The product: the button and the command's card ---------- */

function Card({ res }: { res: Res }) {
  return (
    <div className="ab-ran">
      <CommandRun key={res.state === "running" || res.state === "held" ? "live" : "done"} command={res.cmd} excludeFromContext={false} state={res.state} exitCode={res.exit} startedAt={res.at || undefined} output={res.out} />
      {res.note ? <p className="ab-note" role="status">{res.note}</p> : null}
    </div>
  );
}

function short(res: Res): [string, string] {
  return res.state === "held" ? ["", "Agentti käynnistyy"] : res.state === "running" ? ["", "Ajossa"]
    : res.state === "cancelled" ? ["stop", `Pysäytetty ${res.time}`]
    : res.exit ? ["warning", `Paluuarvo ${res.exit} · ${res.time}`] : ["check", `Valmis ${res.time}`];
}

/** Directions 1 and 2: the offer above the field, where a typed `!` would go. */
function Offer({ sid, sim }: { sid: Sid; sim: Sim }) {
  const [open, setOpen] = useState(false);
  const s = SCRIPTS[sid];
  const mine = sim.running?.sid === sid ? sim.running : undefined;
  const res = mine ?? sim.last[sid];
  const quiet = sim.dir === 1 && sid === "check";
  const [mark, text] = res ? short(res) : ["", ""];
  return (
    <div className="ab-offer" data-testid={`ab-offer-${sid}`}>
      <div className="ab-head">
        <ControlButton size="row" data-testid={`ab-run-${sid}`} isDisabled={!!sim.running} onPress={() => sim.press(sid)}><Icon name={sid === "publish" ? "pencil" : "run"} />{s.label}</ControlButton>
        {mine ? <ControlButton size="row" data-testid={`ab-stop-${sid}`} onPress={() => sim.stopScript()}><Icon name="stop" />Pysäytä</ControlButton> : null}
        {res ? <span className="ab-status" role="status" data-bad={!!res.exit || undefined}>{mine ? <i className="ab-spin" /> : <Icon name={mark as "check"} />}{text}</span> : null}
        {quiet && res && !res.exit && !mine ? <ControlButton size="inline" variant="quiet" data-testid="ab-output" aria-expanded={open} onPress={() => setOpen(!open)}>{open ? "Piilota tuloste" : "Näytä tuloste"}</ControlButton> : null}
        <IconButton size="row" variant="quiet" className="ab-x" data-testid={`ab-remove-${sid}`} aria-label={`Poista painike ${s.label}`} onPress={() => sim.remove(sid)}><Icon name="cross" /></IconButton>
      </div>
      <code className="ab-cmd">!{s.cmd}</code>
      <p className="ab-rule">{sid === "publish" ? "Painallus vie komennon kenttään, ja sinä ajat sen. " : ""}{RULES[ruleOf(sim.dir, sid)]}</p>
      {quiet && open && res && !res.exit && !mine ? <div className="ab-out"><Card res={{ ...res, note: undefined }} /></div> : null}
    </div>
  );
}
function Dock({ sim }: { sim: Sim }) {
  if (sim.guest) return sim.dir < 2 ? <div className="ab-dock"><Surface pad="row"><p className="ab-rule">Vain {OWNER} voi ajaa tarkistuksen. {sim.dir ? "Näet tuloksen, jos se menee agentille." : "Näet tuloksen, kun se on valmis."}</p></Surface></div> : null;
  if (!sim.offers.length && !sim.removed) return null;
  return (
    <div className="ab-dock">
      {sim.offers.length ? <Surface pad="none" divided>{sim.offers.map((s) => <Offer key={s} sid={s} sim={sim} />)}</Surface> : null}
      {sim.removed ? <div className="ab-undo" role="status"><span>Painike {SCRIPTS[sim.removed].label} on poistettu.</span><ControlButton size="inline" data-testid="ab-undo" onPress={() => sim.restore()}>Palauta</ControlButton></div>
        : <p className="ab-rights">Ajetaan sinun oikeuksillasi, kuten itse kirjoittamasi komento.</p>}
    </div>
  );
}

/** Direction 3: the agent's question whose answer is a script's result. */
function Wait({ sid, dead, sim }: { sid: Sid; dead?: boolean; sim: Sim }) {
  const s = SCRIPTS[sid];
  const busy = !!sim.running;
  if (dead)
    return (
      <Surface pad="row" className="ab-wait" data-testid="ab-wait">
        <b>Agentti ei enää odota tätä</b>
        <p className="ab-rule">Työ pysäytettiin, joten painike poistui.</p>
        <div className="ab-head"><ControlButton size="row" data-testid="ab-again" onPress={() => sim.send("Jatka siitä, mihin jäit.")}><Icon name="message" />Pyydä agenttia jatkamaan</ControlButton></div>
      </Surface>
    );
  return (
    <Surface pad="row" state="attention" className="ab-wait" data-testid="ab-wait">
      <b>{sim.guest ? `Agentti odottaa, että ${OWNER} painaa` : "Agentti odottaa sinua kesken työn"}</b>
      <code className="ab-cmd">!{s.cmd}</code>
      {sim.guest ? null : <>
        <div className="ab-head">
          <ControlButton size="row" variant="primary" data-testid={`ab-run-${sid}`} isDisabled={busy} onPress={() => sim.press(sid)}><Icon name="run" />{s.label}</ControlButton>
          {busy ? <ControlButton size="row" data-testid={`ab-stop-${sid}`} onPress={() => sim.stopScript()}><Icon name="stop" />Pysäytä</ControlButton>
            : <ControlButton size="row" variant="quiet" data-testid="ab-skip" onPress={() => sim.skip()}>Jatka ilman tulosta</ControlButton>}
        </div>
        <p className="ab-rule">{RULES.wait} Voit myös kirjoittaa sille.</p>
        <p className="ab-rule">Ajetaan sinun oikeuksillasi, kuten itse kirjoittamasi komento.</p>
      </>}
    </Surface>
  );
}

/* ---------- The conversation ---------- */

function content(i: Item, sim: Sim): ReactNode {
  switch (i.who) {
    case "me": return <UserMessage sourceText={i.text} onCopy={noop} time={i.time}><Markdown text={i.text} /></UserMessage>;
    case "guest": return <ParticipantMessage at={i.time} fact={{ message_id: i.id, subject: "veera", display_name: GUEST, role: "participant", text: i.text }} />;
    case "agent": return <AssistantMessage streamState="complete" time={i.time} onCopy={noop}><Markdown text={i.text} /></AssistantMessage>;
    case "live": return <LiveToolRow name="edit" state="running" />;
    case "cmd": return <Card res={i.res} />;
    case "wait": return <Wait sid={i.sid} dead={i.dead} sim={sim} />;
  }
}
function Talk({ sim }: { sim: Sim }) {
  const [details, setDetails] = useState(false);
  const working = sim.agent === "work" || sim.agent === "wait";
  const send = () => { if (sim.draft.trim()) sim.send(sim.draft.trim()); };
  const run = sim.running;
  return (
    <ConversationFrame>
      <AgentHeader
        title={ROWS[0].title} workspaceLabel={WS[0]} workspaceHref={`/workspaces/${WS[0]}`}
        activityLabel={sim.agent === "wait" ? "Odottaa sinua" : working ? "Työskentelee" : sim.agent === "off" ? "Ei käynnissä" : "Odottaa"} activityKind={working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !working, busy: false, onArchive: noop, onRestore: noop }}
      />
      <ConversationStream><ConversationTimeline state="ready" historyMode="pagedAccessible" onJumpToLatest={noop} emptyLabel={null} items={sim.items.map((i) => ({ id: i.id, kind: (i.who === "me" ? "user" : i.who === "cmd" ? "bash" : "assistant") as "user", content: content(i, sim) }))} /></ConversationStream>
      <Dock sim={sim} />
      <Composer value={sim.draft} onChange={(draft) => sim.set({ draft })} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={() => sim.interrupt()} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        shell={sim.guest ? undefined : { workspaceLabel: `~/src/${WS[0]}`, running: run ? { command: run.cmd, excludeFromContext: false, state: run.state === "held" ? "held" : "running", startedAt: run.at } : undefined, onRun: (cmd) => sim.run(cmd), onStop: () => sim.stopScript(), runAvailability: { state: "enabled" } }} />
    </ConversationFrame>
  );
}

function Rail({ sim, phone }: { sim: Sim; phone: boolean }) {
  const [narrow, setNarrow] = useState(false);
  const [folded, setFolded] = useState(phone);
  const collapsed = narrow && !phone;
  const working = sim.agent === "work" || sim.agent === "wait";
  const [main, ...rest] = ROWS.map((r) => ({
    agentId: r.id, href: `/c/${r.id}`, title: r.title, workspaceId: WS[r.ws], workspaceName: WS[r.ws], changedAt: T0 - r.min * 60_000,
    selected: r.id === MAIN, detail: WS[r.ws], controlLabel: "", activityLabel: r.id === MAIN && working ? (sim.agent === "wait" ? "Odottaa sinua" : "Työskentelee") : "Odottaa", activity: r.id === MAIN && working ? "working" : "waiting",
  }) as AgentNavModel);
  const place = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: false, onNavigate: noop });
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={false} filterValue="" resultSummary="3" listState="ready"
      adaptive={{ places: [place("home", "home-link", "Etusivu", "/workspaces"), place("shares", "rail-shares", "Tuotokset", "/shares"), place("schedules", "rail-schedules", "Ajastukset", "/schedules"), place("resources", "rail-resources", "Agentin käytössä", "/resources")], search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: noop }, filter: false }}
      pages={null} onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop} onCreateWorkspace={noop}
      now={<NowSections yours={working ? [] : [main]} running={working ? [main] : []} collapsed={collapsed} quiet={collapsed ? undefined : <QuietSection rows={rest} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />}
    >
      {WS.map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} selected={false} />)}
    </WorkspaceRail>
  );
}

/* ---------- Beside the product: the agent's loop ---------- */

const STATE = { off: "Ei käynnissä", rest: "Lepää", work: "Tekee työtä", wait: "Odottaa painallusta kesken työn" };
const COST = { off: "Ei kuluta mitään.", rest: "Ei kuluta mitään.", work: "Kuluttaa kiintiötä.", wait: "Odotus ei kuluta kiintiötä." };
function Loop({ sim, small }: { sim: Sim; small: boolean }) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight; }, [sim.log.length, open]);
  const lately = sim.log.at(-1)!;
  const waiting = sim.queued ? [sim.queued] : sim.unread;
  const boxes = waiting.length ? waiting.map((r) => asRead(r)) : sim.read.map((r) => r.text);
  const label = waiting.length ? (sim.queued ? "Odottaa agenttia" : `Agentti ei ole vielä lukenut (${waiting.length})`) : sim.read.length ? sim.read[0].how : "";
  const clip = (t: string) => { const l = t.split("\n"); return l.length > 14 ? [...l.slice(0, 4), `… ${l.length - 9} riviä …`, ...l.slice(-5)].join("\n") : t; };
  const body = (
    <>
      <ol className="ab-log" ref={list}>{sim.log.map((l) => <li key={l.id} data-who={l.who}><span><b>{l.who}</b> {l.time}</span>{l.text}{l.costs ? <em>kulutti kiintiötä</em> : null}</li>)}</ol>
      {label ? <section className="ab-read"><h3>{label}</h3><div>{boxes.map((t, i) => <pre key={i}>{clip(t)}</pre>)}</div></section> : null}
      <dl className="ab-facts">{FACTS[sim.dir].map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
    </>
  );
  return (
    <aside className="ab-loop" data-small={small || undefined} data-state={sim.agent} aria-label="Agentin silmukka">
      <div className="ab-now">
        <p><small>Agentti nyt</small><strong><i />{STATE[sim.agent]}</strong><span>{COST[sim.agent]}</span></p>
        <p className="ab-count"><span>Painettu <b data-testid="ab-presses">{sim.presses}</b></span><span>Kulutti kiintiötä <b data-testid="ab-calls">{sim.calls}</b></span></p>
        {small ? <button id="loop" type="button" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>{lately.who}</b> {lately.text}</span><u>{open ? "Sulje" : "Kaikki"}</u></button> : null}
      </div>
      {small ? (open ? <div className="ab-sheet">{body}</div> : null) : body}
    </aside>
  );
}

/* ---------- Review page ---------- */

let kept: { moment: Moment; phone: boolean; theme?: "light" | "dark" } = { moment: (new URLSearchParams(location.search).get("at") as Moment) ?? "evening", phone: false };
if (!MOMENTS.some(([m]) => m === kept.moment)) kept.moment = "evening";

function Review({ v }: { v: number }) {
  const [theme, setTheme] = useState(() => kept.theme ?? (initialTheme(["light", "dark"]) as "light" | "dark"));
  const [moment, setMoment] = useState<Moment>(kept.moment);
  const small = innerWidth <= 800;
  const [wantPhone, setPhone] = useState(kept.phone);
  const phone = small || wantPhone;
  const [run, setRun] = useState(0);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  // biome-ignore lint: a new run is a new story
  const sim = useMemo(() => new Sim(v, moment, redraw), [v, moment, run]);
  useEffect(() => () => sim.dispose(), [sim]);
  const stage = useRef<HTMLDivElement>(null);
  simulate(wantPhone && !small);
  kept = { moment, phone: wantPhone, theme: kept.theme };
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => simulate(false), []);
  // Newest at the bottom, as the product keeps it.
  useEffect(() => { const s = stage.current?.querySelector<HTMLElement>(".ah-conversation-stream, .ah-stream, [data-testid=conversation-stream]"); if (s) s.scrollTop = s.scrollHeight; });
  const go = (m: Moment) => { setMoment(m); setRun(run + 1); };
  return (
    <div className="ab-review" data-small={small || undefined}>
      <header className="ab-bar">
        <p className="ab-what">{LINES[v]}</p>
        <div className="ab-ctl">
          <span role="group" aria-label="Hetki">{MOMENTS.map(([m, l]) => <button key={m} id={`m-${m}`} type="button" aria-pressed={moment === m} onClick={() => go(m)}>{l}</button>)}</span>
          {small ? null : <span>
            <button id="phone" type="button" aria-pressed={wantPhone} onClick={() => { setPhone(!wantPhone); go(moment); }}>Puhelin</button>
            <button id="theme" type="button" aria-pressed={theme === "dark"} onClick={() => { kept.theme = theme === "dark" ? "light" : "dark"; setTheme(kept.theme); }}>Tumma</button>
          </span>}
        </div>
        <p className="ab-side">{SCENE[moment]}</p>
        {sim.guest ? null : <div className="ab-ctl ab-try">
          <label>Seuraava tulos <select id="outcome" value={sim.force ?? ""} onChange={(e) => sim.set({ force: (e.target.value || undefined) as Outcome | undefined })}><option value="">Tarinan mukaan</option>{OUTCOMES.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select></label>
          <button id="write" type="button" onClick={() => sim.set({ draft: SAMPLE })}>Täytä viesti agentille</button>
        </div>}
      </header>
      {small ? <Loop key={`l${run}`} sim={sim} small /> : null}
      <div className="ab-stage" ref={stage} data-phone={(wantPhone && !small) || undefined}>
        <MemoryRouter key={`${phone}-${run}`} initialEntries={[`/c/${MAIN}`]}>
          <StatusBellProvider items={[]}>
            <SharedViewer.Provider value={sim.guest ? { subject: "veera", owner: OWNER, share: "s", agentId: MAIN, revision: "1" } : undefined}>
              <div className="ab-app" data-phone={phone || undefined} data-dir={v + 1}>
                <AppShell mobileTitle={ROWS[0].title} navigationBadge={0} rail={<Rail sim={sim} phone={phone} />} main={<Talk sim={sim} />} />
              </div>
            </SharedViewer.Provider>
          </StatusBellProvider>
        </MemoryRouter>
        {small ? null : <Loop key={`l${run}`} sim={sim} small={false} />}
      </div>
    </div>
  );
}

// Host stand-in: only what the production shell asks for.
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://prototype.test/").pathname;
  return path.startsWith("/api/") ? new Response("", { status: 404 }) : realFetch(input, init);
};
// Links of the shell lead nowhere here; a view may not navigate.
document.addEventListener("click", (e) => { if ((e.target as Element).closest?.("a[href]")) e.preventDefault(); }, true);

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
const stageSink = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
const variants = NAMES.map((_, v) => () => <Review key={v} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(new URLSearchParams(location.search).get("v") ?? 1) - 1 || 0));
NAMES.forEach((n, i) => {
  const b = document.createElement("button");
  b.className = "proto-picker-item";
  b.textContent = n;
  if (i === startAt) { b.setAttribute("data-active", ""); b.setAttribute("aria-current", "true"); }
  picker.append(b);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
