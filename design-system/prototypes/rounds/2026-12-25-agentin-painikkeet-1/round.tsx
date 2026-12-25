import React, { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { ControlButton, IconButton, Segmented } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, LiveToolRow, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { ParticipantMessage, SharedViewer } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OutputBox } from "../../../../web/src/components/OutputBox";
import { TextField } from "../../../../web/src/components/Primitives";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { simulate } from "./phone";
import { GUEST, type Id, LIST_SCRIPT, type Item, LIMITS, LIMITS_HINT, type Limits, LINES, MAIN, MOMENTS, type Moment, NAMES, OWNER, ROWS, SAY_LINKS, SAY_PUBLISH, type Say, SCRIPTS, type Script, story, TIMES, TOOLS, WS } from "./text";
import "./round.css";

// agent-offered-buttons, round 1: what a press on a button the agent offers
// does. 1 sends its own text as a message; 2 runs a script the agent wrote,
// within limits the host shows and enforces; 3 is a small tool with fields
// that runs such scripts. Everything but the parts named .ab- is a production
// component. All content is invented and nothing is really run.

export const title = "Painikkeet, joita agentti tarjoaa";
export const check = {
  ready: ".ab-app .ah-app-shell",
  clicks: [
    ['[data-testid="ab-say"]', "#m-publish", '[data-testid="ab-say"]', "#m-week", "#m-shared"],
    ['[data-testid="ab-code-links"]', "#m-run", "#m-fail", "#m-publish", '[data-testid="ab-run-publish"]', "#m-week", "#m-shared"],
    ["#m-run", "#m-fail", "#m-publish", '[data-testid="ab-tool-list"]', "#m-week", "#m-shared"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const T0 = Date.now();
const MODEL = "anthropic/claude-opus-5-5";
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: WS[0] } as never;
const SPEECH = { onOpenSettings: noop, deps: { mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream"); }, now: () => Date.now(), setInterval: (f: () => void, ms: number) => window.setInterval(f, ms), clearInterval: (id: number) => window.clearInterval(id) } } as never;
const WORK_MS = 2400;

/* ---------- State ---------- */

type Phase = "idle" | "run" | "on" | "done" | "failed" | "stopped" | "missing";
type Run = { phase: Phase; at: string; out?: string; tell?: string };
type RunKey = Id | "list";
type St = {
  items: Item[];
  runs: Record<RunKey, Run>;
  removed: string[];
  undo?: string;
  confirm?: RunKey;
  draft: string;
  working: boolean;
  shelf?: string | boolean;
  /** How many times the agent checked the links (direction 1); the person mends the page between. */
  checks: number;
  /** The agent corrected the last broken link. */
  mended: boolean;
  broken: boolean;
};
type Api = {
  st: St; dir: number; moment: Moment; phone: boolean; guest: boolean; now: string;
  set: (p: Partial<St>) => void;
  press: (id: RunKey, input?: Input) => void;
  start: (id: RunKey, input?: Input) => void;
  stop: (id: RunKey) => void;
  send: (text: string, from?: "guest") => void;
  remove: (id: string) => void;
};
type Input = { what?: string; page?: string; size?: string; day?: string };

const IDLE: Run = { phase: "idle", at: "" };
const CRASH = 'Error: ENOENT: no such file or directory, open "kesajuhla.html"\n    at readFileSync (node:fs:441:20)\n    at tyokalut/linkit.mjs:2:14';

function initial(dir: number, moment: Moment): St {
  const runs: Record<RunKey, Run> = { links: IDLE, preview: IDLE, publish: IDLE, seats: IDLE, list: IDLE };
  if (moment === "run") { runs.links = { phase: "run", at: "14.20" }; if (dir === 2) runs.preview = { phase: "on", at: "14.18" }; }
  if (moment === "fail") runs.links = { phase: "failed", at: "14.20", out: CRASH };
  if (moment === "tomorrow") {
    runs.links = { phase: "done", at: "eilen 14.52", out: "14 linkkiä, rikki 1\n/kartta", tell: "x" };
    runs.preview = { phase: "stopped", at: "yöllä" };
  }
  if (moment === "shared") runs.links = { phase: "done", at: "14.20", out: "14 linkkiä, rikki 1\n/kartta", tell: "x" };
  if (moment === "week") {
    runs.links = { phase: "done", at: "ti 18.30", out: "14 linkkiä, rikki 0" };
    runs.preview = { phase: "on", at: "ti 18.20" };
    runs.publish = { phase: "done", at: "su 12.04", out: "Sivu on osoitteessa yhdistys.example/kesajuhla" };
    runs.seats = dir === 1 ? { phase: "missing", at: "" } : IDLE;
  }
  return { items: story(dir, moment), runs, removed: [], draft: "", working: moment === "run" && dir === 0, shelf: moment === "week" && dir > 0 ? (dir === 2 ? "seats" : true) : undefined, checks: 0, mended: false, broken: moment === "fail" };
}

/* ---------- Directions 2 and 3: a run, its limits and its result ---------- */

/** What the host allows: said by the product, not by the agent. */
function Allowed({ limits, script, api }: { limits: Limits; script?: Script; api: Api }) {
  const [open, setOpen] = useState(false);
  const changed = script?.id === "links" && api.moment === "tomorrow";
  return (
    <>
      <div className="ab-allowed">
        <span title={LIMITS_HINT[limits]}><Icon name={limits === "read" ? "eye" : "globe"} />{LIMITS[limits]}{changed ? ". Skripti muuttui eilen 16.20" : ""}</span>
        {script && !api.guest ? (
          <ControlButton size="inline" variant="quiet" data-testid={`ab-code-${script.id}`} aria-expanded={open} onPress={() => setOpen(!open)}><Icon name="code" />{open ? "Piilota skripti" : "Näytä skripti"}</ControlButton>
        ) : null}
      </div>
      {open && script ? <Code script={script} note={LIMITS_HINT[limits]} /> : null}
    </>
  );
}
const Code = ({ script, note, whole }: { script: Script; note?: string; whole?: boolean }) => (
  <div className="ab-code">
    <p><code>{script.file}</code>{note ? <span>{note}</span> : null}</p>
    {/* What is about to run is read whole, also on a phone: no line is cut. */}
    {whole ? <Surface as="figure" level="sunken" pad="row" className="ab-whole"><pre>{script.code}</pre></Surface> : <OutputBox text={script.code} language={script.file.includes(".sh") ? "bash" : "javascript"} />}
  </div>
);

function word(run: Run, stays?: boolean): [string, string] {
  switch (run.phase) {
    case "run": return ["spin", "Käynnissä"];
    case "on": return ["on", `Päällä, käynnistetty ${run.at}`];
    case "done": return ["check", `Ajettu ${run.at}`];
    case "failed": return ["warning", `Kaatui ${run.at}`];
    case "stopped": return ["stop", stays ? `Sammunut ${run.at}` : `Pysäytetty ${run.at}`];
    case "missing": return ["warning", "Skriptiä ei löydy"];
    default: return ["", stays ? "Pois päältä" : ""];
  }
}
function Status({ run, stays }: { run: Run; stays?: boolean }) {
  const [mark, text] = word(run, stays);
  if (!text) return null;
  return (
    <span className="ab-status" role="status" data-phase={run.phase}>
      {mark === "spin" ? <i className="ab-spin" /> : mark === "on" ? <i className="ab-on" /> : mark ? <Icon name={mark as "check"} /> : null}{text}
    </span>
  );
}

function Result({ id, api }: { id: RunKey; api: Api }) {
  const run = api.st.runs[id];
  const ask = (text: string) => () => api.send(text);
  if (run.phase === "on") return <p className="ab-text">Sivu näkyy palvelimen selaimessa osoitteessa <code>localhost:4173</code>.</p>;
  if (run.phase === "missing")
    return <div className="ab-foot"><p className="ab-text">Tiedosto <code>{SCRIPTS[id as Id].file}</code> on poistettu.</p><ControlButton size="inline" data-testid={`ab-fix-${id}`} onPress={ask(`Painikkeen ${SCRIPTS[id as Id].label} skriptiä ei löydy. Korjaa painike.`)}><Icon name="message" />Pyydä agenttia korjaamaan</ControlButton></div>;
  if (!run.out || run.phase === "run" || run.phase === "stopped") return null;
  const failed = run.phase === "failed";
  return (
    <div className="ab-result" data-failed={failed || undefined}>
      <OutputBox text={run.out} />
      {failed && !api.guest ? <div className="ab-foot"><p className="ab-text">Skripti kaatui, joten tulosta ei ole.</p><ControlButton size="inline" data-testid={`ab-fix-${id}`} onPress={ask(`Tarkista linkit kaatui:\n\n\`\`\`\n${run.out.split("\n")[0]}\n\`\`\`\n\nKorjaa skripti.`)}><Icon name="message" />Pyydä agenttia korjaamaan</ControlButton></div> : null}
      {run.tell && !api.guest ? <div className="ab-foot"><p className="ab-text">Agentti ei ole nähnyt tätä.</p><ControlButton size="inline" data-testid={`ab-tell-${id}`} onPress={ask(`Tarkistin linkit:\n\n\`\`\`\n${run.out}\n\`\`\`\n\nKorjaa rikkinäiset.`)}><Icon name="message" />Pyydä agenttia korjaamaan</ControlButton></div> : null}
    </div>
  );
}

/** Asked at every press of a script that may do more than read. Cancel is
 * where the button was, so a double press never confirms. */
function Confirm({ id, api, doing, go, input }: { id: Id; api: Api; doing: ReactNode; go: string; input?: Input }) {
  return (
    <div className="ab-confirm" role="group" aria-label={go}>
      <p className="ab-text">{doing}</p>
      <Code whole script={input?.page ? { ...SCRIPTS[id], file: `${SCRIPTS[id].file} ${input.page}`, code: SCRIPTS[id].code.replaceAll("yhdistys.example", "$1") } : SCRIPTS[id]} />
      <div className="ab-foot">
        <ControlButton size="row" variant="quiet" data-testid={`ab-what-${id}`} onPress={() => { api.set({ confirm: undefined }); api.send("Mitä Vie sivu julki tekee, jos ajan sen nyt?"); }}><Icon name="message" />Kysy agentilta</ControlButton>
        <ControlButton size="row" variant="primary" data-testid={`ab-go-${id}`} onPress={() => api.start(id, input)}>{go}</ControlButton>
      </div>
    </div>
  );
}

/** Direction 2: one button, its limits and its result. */
function ScriptButton({ id, api, row }: { id: Id; api: Api; row?: boolean }) {
  const s = SCRIPTS[id];
  const run = api.st.runs[id];
  const asking = api.st.confirm === id;
  const busy = run.phase === "run" || run.phase === "on";
  if (api.st.removed.includes(id)) return row ? null : <p className="ab-gone">Painike {s.label} on poistettu.</p>;
  const quiet = row && run.phase !== "missing" && run.at !== api.now;
  const body = (
    <>
      <div className="ab-head">
        {asking
          ? <ControlButton size="row" data-testid={`ab-cancel-${id}`} onPress={() => api.set({ confirm: undefined })}>Peruuta</ControlButton>
          : <ControlButton size="row" className="ab-press" data-testid={`ab-run-${id}`} isDisabled={busy || run.phase === "missing" || api.guest} onPress={() => api.press(id)}><Icon name="run" />{s.label}</ControlButton>}
        {busy && !api.guest ? <ControlButton size="row" data-testid={`ab-stop-${id}`} onPress={() => api.stop(id)}><Icon name="stop" />{s.stays ? "Sammuta" : "Pysäytä"}</ControlButton> : null}
        {asking ? null : <Status run={run} stays={s.stays} />}
        {row ? <IconButton size="row" variant="danger-subtle" className="ab-trash" data-testid={`ab-remove-${id}`} aria-label={`Poista painike ${s.label}`} onPress={() => api.remove(id)}><Icon name="trash" /></IconButton> : null}
      </div>
      {asking
        ? <Confirm id={id} api={api} go="Aja skripti" doing={<><b>{s.label}</b> ajaa nämä komennot. Ne saavat muuttaa tiedostoja ja käyttää verkkoa.</>} />
        : <><Allowed limits={s.limits} script={run.phase === "missing" ? undefined : s} api={api} />{quiet ? null : <Result id={id} api={api} />}</>}
      {api.guest ? <p className="ab-text">Vain {OWNER} voi painaa tätä.</p> : null}
    </>
  );
  return row ? <div className="ab-card ab-row">{body}</div> : <Surface pad="row" className="ab-card" state={asking ? "pending" : undefined}>{body}</Surface>;
}

/** Direction 3: a small tool for one job. */
function ToolCard({ id, api, docked }: { id: string; api: Api; docked?: boolean }) {
  const { st, guest } = api;
  const [what, setWhat] = useState("links");
  const [page, setPage] = useState("kesajuhla.html");
  const [where, setWhere] = useState("test");
  const [size, setSize] = useState("12");
  const [day, setDay] = useState("la");
  const tool = TOOLS.find((t) => t.id === id)!;
  if (st.removed.includes(id)) return docked ? null : <p className="ab-gone">Työkalu {tool.title} on poistettu.</p>;
  const { links, preview, list, publish, seats } = st.runs;
  const runBtn = (key: RunKey, label: string, input: Input, testid: string) => (
    <>
      <ControlButton size="row" className="ab-press" data-testid={testid} isDisabled={st.runs[key].phase === "run" || guest} onPress={() => api.press(key, input)}><Icon name="run" />{label}</ControlButton>
      {st.runs[key].phase === "run" && !guest ? <ControlButton size="row" data-testid={`ab-stop-${key}`} onPress={() => api.stop(key)}><Icon name="stop" />Pysäytä</ControlButton> : null}
    </>
  );
  const target = where === "test" ? "testi.yhdistys.example" : "yhdistys.example";
  return (
    <Surface pad="none" divided className="ab-tool" data-testid={`ab-tool-${id}`}>
      <div className="ab-tool-head">
        <Icon name="gauge" /><strong>{tool.title}</strong>
        {guest ? null : <>
          <IconButton size="row" variant="quiet" data-testid={`ab-change-${id}`} aria-label="Pyydä agenttia muuttamaan työkalua" onPress={() => api.set({ draft: `Muuta työkalua ${tool.title}: ` })}><Icon name="pencil" /></IconButton>
          <IconButton size="row" variant="danger-subtle" className="ab-trash" data-testid={`ab-remove-${id}`} aria-label={`Poista työkalu ${tool.title}`} onPress={() => api.remove(id)}><Icon name="trash" /></IconButton>
        </>}
      </div>
      {id === "page" ? <>
        <div className="ab-part">
          <div className="ab-fields">
            <TextField data-testid="ab-page" label="Sivu" mono value={page} onChange={setPage} availability={guest ? { state: "read_only", reason: "" } as never : undefined} />
            <Segmented size="row" label="Mitä tarkistetaan" value={what} onChange={setWhat} isDisabled={guest} options={[{ id: "links", label: "Linkit" }, { id: "images", label: "Kuvat" }, { id: "all", label: "Kaikki" }]} />
            <div className="ab-head">{runBtn("links", "Tarkista", { what, page }, "ab-run-links")}<Status run={links} /></div>
          </div>
          <Allowed limits="read" script={SCRIPTS.links} api={api} />
          <Result id="links" api={api} />
        </div>
        <div className="ab-part">
          <div className="ab-head">
            <b>Esikatselu</b><Status run={preview} stays />
            {guest ? null : <Segmented size="row" className="ab-switch" label="Esikatselu" value={preview.phase === "on" ? "on" : "off"} onChange={(v) => (v === "on" ? api.press("preview") : preview.phase === "on" && api.stop("preview"))} options={[{ id: "off", label: "Pois" }, { id: "on", label: "Päällä" }]} />}
          </div>
          <Result id="preview" api={api} />
        </div>
      </> : id === "publish" ? (
        <div className="ab-part">
          <div className="ab-head">
            <Segmented size="row" label="Mihin sivu viedään" value={where} onChange={(v) => { setWhere(v); api.set({ confirm: undefined, runs: { ...st.runs, list: IDLE, publish: IDLE } }); }} options={[{ id: "test", label: "Testisivu" }, { id: "live", label: "Julkinen sivu" }]} />
            {st.confirm === "publish" ? <ControlButton size="row" data-testid="ab-cancel-publish" onPress={() => api.set({ confirm: undefined })}>Peruuta</ControlButton> : runBtn("list", "Näytä muutokset", { page: target }, "ab-tool-list")}
            {st.confirm === "publish" ? null : <Status run={publish.phase === "idle" ? list : publish} />}
          </div>
          {st.confirm === "publish"
            ? <Confirm id="publish" api={api} input={{ page: target }} go={`Vie osoitteeseen ${target}`} doing={<>Kolme tiedostoa menee osoitteeseen <b>{target}</b>. Komennot saavat muuttaa tiedostoja ja käyttää verkkoa.</>} />
            : <>
              <Allowed limits="read" script={LIST_SCRIPT} api={api} />
              <Result id={publish.phase === "idle" ? "list" : "publish"} api={api} />
              {list.phase === "done" && publish.phase === "idle" ? <div className="ab-foot"><ControlButton size="row" data-testid="ab-run-publish" onPress={() => api.press("publish")}>Vie 3 tiedostoa…</ControlButton></div> : null}
              {publish.phase === "run" ? <div className="ab-foot"><ControlButton size="row" data-testid="ab-stop-publish" onPress={() => api.stop("publish")}><Icon name="stop" />Pysäytä</ControlButton></div> : null}
            </>}
        </div>
      ) : (
        <div className="ab-part">
          <div className="ab-fields">
            <TextField data-testid="ab-size" label="Ryhmän koko" value={size} onChange={setSize} />
            <Segmented size="row" label="Päivä" value={day} onChange={setDay} options={[{ id: "la", label: "Lauantai" }, { id: "su", label: "Sunnuntai" }]} />
            <div className="ab-head">{runBtn("seats", "Laske", { size, day }, "ab-run-seats")}<Status run={seats} /></div>
          </div>
          <Allowed limits="read" script={SCRIPTS.seats} api={api} />
          <Result id="seats" api={api} />
        </div>
      )}
      {guest ? <p className="ab-part ab-text">Vain {OWNER} voi käyttää tätä. Muut näkevät tulokset.</p> : null}
    </Surface>
  );
}

/* ---------- Direction 1: the button is the message ---------- */

function SayButtons({ say, api }: { say: Say[]; api: Api }) {
  return (
    <div className="ab-says">
      {say.map((s) => (
        <button key={s.text} type="button" className="ab-say" data-testid="ab-say" onClick={() => (s.field ? api.set({ draft: s.text }) : api.send(s.text, api.guest ? "guest" : undefined))}>
          <Icon name={s.field ? "pencil" : "message"} /><span>{s.text}{s.field ? <small>Painallus vie viestin kenttään. Sinä lähetät sen.</small> : null}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Where the buttons gather ---------- */

function Shelf({ api }: { api: Api }) {
  const { st, dir, moment } = api;
  const all: string[] = dir === 1
    ? moment === "week" ? ["links", "preview", "publish", "seats"] : [moment === "publish" ? "publish" : "links"]
    : moment === "week" ? ["page", "publish", "seats"] : [moment === "publish" ? "publish" : "page"];
  const left = all.filter((id) => !st.removed.includes(id));
  const name = (id: string) => (dir === 1 ? SCRIPTS[id as Id].label : TOOLS.find((t) => t.id === id)!.title);
  const undo = st.undo ? (
    <div className="ab-undo" role="status"><span>{name(st.undo)} on poistettu. Skripti jäi työtilaan.</span><ControlButton size="inline" data-testid="ab-undo" onPress={() => api.set({ removed: st.removed.filter((i) => i !== st.undo), undo: undefined })}>Palauta</ControlButton></div>
  ) : null;
  if (!left.length) return undo ? <div className="ab-shelf">{undo}</div> : null;
  const live = left.filter((id) => ["run", "on"].includes(st.runs[(id === "page" ? "links" : id) as Id].phase) || (id === "page" && st.runs.preview.phase === "on")).length;
  if (dir === 1)
    return (
      <div className="ab-shelf">
        {st.shelf ? <div className="ab-open" data-testid="ab-shelf-panel"><Surface pad="none" divided>{left.map((id) => <ScriptButton key={id} id={id as Id} api={api} row />)}</Surface></div> : null}
        {undo}
        <div className="ab-chips"><ControlButton size="inline" data-testid="ab-shelf" aria-expanded={!!st.shelf} onPress={() => api.set({ shelf: !st.shelf, confirm: undefined })}><Icon name="run" />Työtilan painikkeet {left.length}{live ? <i className="ab-on" title="Yksi on päällä" /> : null}<Icon name={st.shelf ? "down" : "up"} /></ControlButton></div>
      </div>
    );
  const open = left.find((id) => id === st.shelf);
  return (
    <div className="ab-shelf">
      {open ? <div className="ab-open" data-testid="ab-shelf-panel"><ToolCard key={open} id={open} api={api} docked /></div> : null}
      {undo}
      <div className="ab-chips">{left.map((id) => <ControlButton key={id} size="inline" data-testid={`ab-chip-${id}`} aria-expanded={open === id} onPress={() => api.set({ shelf: open === id ? undefined : id, confirm: undefined })}><Icon name="gauge" />{name(id)}{(id === "page" && st.runs.preview.phase === "on") ? <i className="ab-on" title="Esikatselu on päällä" /> : null}<Icon name={open === id ? "down" : "up"} /></ControlButton>)}</div>
    </div>
  );
}

/* ---------- The conversation ---------- */

function Talk({ api }: { api: Api }) {
  const { st, dir, guest } = api;
  const [details, setDetails] = useState(false);
  const last = st.items.length - 1;
  // A tool open above the field is drawn there only, so one control exists once.
  const tool = (id: string) => (st.shelf === id ? <p key={id} className="ab-gone">Työkalu on auki kentän yllä.</p> : <ToolCard key={id} id={id} api={api} />);
  const script = (id: Id) => (st.shelf ? <p key={id} className="ab-gone">Painike on auki kentän yllä.</p> : <ScriptButton key={id} id={id} api={api} />);
  const items = st.items.map((i, n) => ({
    id: i.id,
    kind: (i.who === "me" ? "user" : "assistant") as "user",
    content: i.who === "me" ? <UserMessage sourceText={i.text} onCopy={noop} time={i.time}><Markdown text={i.text} /></UserMessage>
      : i.who === "guest" ? <ParticipantMessage at={i.time} fact={{ message_id: i.id, subject: "veera", display_name: GUEST, role: "participant", text: i.text }} />
      : i.who === "live" ? <LiveToolRow name="bash" state="running" />
      : i.who === "line" ? <p className="ab-gone">{i.text}</p>
      : <><AssistantMessage streamState="complete" time={i.time} onCopy={noop}><Markdown text={i.text} /></AssistantMessage>
          {i.say && n === last ? <SayButtons say={i.say} api={api} /> : null}
          {i.scripts ? <div className="ab-cards">{i.scripts.map(script)}</div> : null}
          {i.tools ? <div className="ab-cards">{i.tools.map(tool)}</div> : null}
        </>,
  }));
  const send = () => { if (st.draft.trim()) api.send(st.draft.trim(), guest ? "guest" : undefined); };
  const interrupt = () => api.set({ working: false, items: [...st.items.filter((i) => i.who !== "live"), { id: `s${st.items.length}`, who: "line", text: "Agentti pysäytettiin.", time: "" }] });
  return (
    <ConversationFrame>
      <AgentHeader
        title={ROWS[0].title} workspaceLabel={WS[0]} workspaceHref={`/workspaces/${WS[0]}`}
        activityLabel={st.working ? "Työskentelee" : "Ei käynnissä"} activityKind={st.working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !st.working, busy: false, onArchive: noop, onRestore: noop }}
      />
      <ConversationStream><ConversationTimeline state="ready" historyMode="pagedAccessible" onJumpToLatest={noop} emptyLabel={null} items={items} /></ConversationStream>
      {dir && !guest ? <Shelf api={api} /> : null}
      <Composer value={st.draft} onChange={(draft) => api.set({ draft })} activity={st.working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={interrupt} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
    </ConversationFrame>
  );
}

function Rail({ api }: { api: Api }) {
  const [narrow, setNarrow] = useState(false);
  const [folded, setFolded] = useState(api.phone);
  const collapsed = narrow && !api.phone;
  const { working } = api.st;
  const [main, ...rest] = ROWS.map((r) => ({
    agentId: r.id, href: `/c/${r.id}`, title: r.title, workspaceId: WS[r.ws], workspaceName: WS[r.ws], changedAt: T0 - r.min * 60_000,
    selected: r.id === MAIN, detail: WS[r.ws], controlLabel: "", activityLabel: r.id === MAIN && working ? "Työskentelee" : "Odottaa", activity: r.id === MAIN && working ? "working" : "waiting",
  }) as AgentNavModel);
  const place = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: false, onNavigate: noop });
  return (
    <WorkspaceRail
      phoneLayout={api.phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={false} filterValue="" resultSummary="3" listState="ready"
      adaptive={{ places: [place("home", "home-link", "Etusivu", "/workspaces"), place("shares", "rail-shares", "Tuotokset", "/shares"), place("schedules", "rail-schedules", "Ajastukset", "/schedules"), place("resources", "rail-resources", "Agentin käytössä", "/resources")], search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: noop }, filter: false }}
      pages={null} onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop} onCreateWorkspace={noop}
      now={<NowSections yours={working ? [] : [main]} running={working ? [main] : []} collapsed={collapsed} quiet={collapsed ? undefined : <QuietSection rows={rest} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />}
    >
      {WS.map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} selected={false} />)}
    </WorkspaceRail>
  );
}

/* ---------- What happens ---------- */

function outcome(id: RunKey, st: St, input?: Input): Partial<Run> {
  if (id === "links") {
    if (st.broken) return { phase: "failed", out: CRASH };
    if (input?.page && input.page !== "kesajuhla.html") return { phase: "failed", out: `Error: ENOENT: no such file or directory, open "${input.page}"` };
    if (input?.what === "images") return { phase: "done", out: "6 kuvaa, rikki 0" };
    const images = input?.what === "all" ? "\n6 kuvaa, rikki 0" : "";
    return !st.mended ? { phase: "done", out: `14 linkkiä, rikki 1${images}\n/kartta`, tell: "x" } : { phase: "done", out: `14 linkkiä, rikki 0${images}` };
  }
  if (id === "list") return { phase: "done", out: "muuttuu   kesajuhla.html\nuusi      kartta.html\npoistuu   vanha-ohjelma.html" };
  if (id === "publish") return { phase: "done", out: `Sivu on osoitteessa ${input?.page ?? "yhdistys.example"}/kesajuhla` };
  if (id === "seats") {
    const free = input?.day === "su" ? 7 : 19;
    const size = Number(input?.size);
    return { phase: "done", out: size > 0 ? `Vapaana ${free} paikkaa\n${size <= free ? `Ryhmä (${size}) mahtuu` : `Ryhmä (${size}) ei mahdu`}` : `Vapaana ${free} paikkaa` };
  }
  return { phase: "on" };
}

function reply(text: string, dir: number, moment: Moment, st: St): Partial<Item> & { fixed?: boolean } {
  if (text.startsWith("Tarkista linkit kaatui")) return { text: "Sivu oli siirretty kansioon `sivu`. Korjasin polun skriptiin. Voit painaa uudelleen.", fixed: true };
  if (text.startsWith("Tarkistin linkit")) return { text: "Korjasin linkin `/kartta`. Voit tarkistaa sivun uudelleen." };
  if (text.startsWith("Painikkeen")) return { text: "Kirjoitin puuttuvan skriptin uudelleen. Painike toimii taas.", fixed: true };
  if (text.startsWith("Mitä Vie sivu")) return { text: "Se vie kolme muuttunutta tiedostoa osoitteeseen yhdistys.example ja poistaa sieltä vanhan ohjelman. Sivu näkyy heti kaikille." };
  if (text === SAY_PUBLISH.text) return { text: "Kolme tiedostoa muuttuu:\n\n- `kesajuhla.html` päivittyy\n- `kartta.html` on uusi\n- `vanha-ohjelma.html` poistuu\n\nVienkö ne nyt julki?", say: [{ text: "Vie nämä kolme tiedostoa julki.", field: true }] };
  if (text.startsWith("Vie nämä")) return { text: "Sivu on nyt osoitteessa yhdistys.example/kesajuhla." };
  if (text.startsWith("Montako")) return { text: "Vapaana on 19 paikkaa.", say: dir ? undefined : [SAY_LINKS] };
  if (text === SAY_LINKS.text) return st.checks % 2 === 0
    ? { text: `${moment === "tomorrow" ? "Tarkistin sivun sellaisena kuin se on nyt. " : ""}Yksi linkki ei toimi: \`/kartta\`. Muut 13 toimivat.`, say: dir ? undefined : [SAY_LINKS] }
    : { text: "Kaikki 14 linkkiä toimivat.", say: dir ? undefined : [SAY_LINKS] };
  if (text.startsWith("Muuta työkalua")) return { text: "Muutin työkalua. Uusi versio on samassa paikassa." };
  return { text: "Selvä." };
}

let kept: { moment: Moment; phone: boolean; theme?: "light" | "dark" } = { moment: "offer", phone: false };

function Review({ v }: { v: number }) {
  const [theme, setTheme] = useState(() => kept.theme ?? (initialTheme(["light", "dark"]) as "light" | "dark"));
  const [moment, setMoment] = useState<Moment>(kept.moment);
  const small = innerWidth <= 800;
  const [wantPhone, setPhone] = useState(kept.phone);
  const phone = small || wantPhone;
  const [run, setRun] = useState(0);
  const [st, setSt] = useState<St>(() => initial(v, moment));
  const timers = useRef(new Map<string, number>());
  const stage = useRef<HTMLDivElement>(null);
  simulate(wantPhone && !small);
  kept = { moment, phone: wantPhone, theme: kept.theme };
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const clear = () => { for (const t of timers.current.values()) clearTimeout(t); timers.current.clear(); };
  useEffect(() => () => { clear(); simulate(false); }, []);
  // Newest at the bottom, as the product keeps it.
  useEffect(() => { const s = stage.current?.querySelector<HTMLElement>(".ah-conversation-stream, .ah-stream, [data-testid=conversation-stream]"); if (s) s.scrollTop = s.scrollHeight; }, [st.items.length, st.runs, st.confirm, run]);
  const set = (p: Partial<St>) => setSt((s) => ({ ...s, ...p }));
  const later = (key: string, f: () => void) => { clearTimeout(timers.current.get(key)); timers.current.set(key, window.setTimeout(f, WORK_MS)); };
  const go = (m: Moment) => { clear(); setMoment(m); setSt(initial(v, m)); setRun(run + 1); };
  const now = TIMES[moment];
  const put = (id: RunKey, r: Partial<Run>, more: Partial<St> = {}) => setSt((s) => ({ ...s, ...more, runs: { ...s.runs, [id]: { ...s.runs[id], ...r } } }));
  const api: Api = {
    st, dir: v, moment, phone, guest: moment === "shared", now, set,
    press: (id, input) => (id === "publish" ? set({ confirm: "publish" }) : api.start(id, input)),
    start: (id, input) => {
      if (st.runs[id].phase === "run") return;
      if (id === "preview") return put(id, { phase: "on", at: now });
      put(id, { phase: "run", at: now, out: undefined, tell: undefined }, { confirm: undefined, ...(id === "list" ? { runs: { ...st.runs, publish: IDLE } } : {}) });
      later(id, () => setSt((s) => ({ ...s, runs: { ...s.runs, [id]: { at: now, phase: "done", ...outcome(id, s, input) } } })));
    },
    stop: (id) => { clearTimeout(timers.current.get(id)); put(id, { phase: "stopped", at: now }); },
    remove: (id) => { clearTimeout(timers.current.get(id)); setSt((s) => ({ ...s, removed: [...s.removed, id], undo: id, confirm: undefined, runs: id in s.runs ? { ...s.runs, [id]: { ...s.runs[id as Id], phase: s.runs[id as Id].phase === "on" ? "stopped" : s.runs[id as Id].phase, at: s.runs[id as Id].phase === "on" ? now : s.runs[id as Id].at } } : s.runs })); },
    send: (text, from) => {
      const mine: Item = { id: `n${Date.now()}-${st.items.length}`, who: from ?? "me", text, time: now };
      setSt((s) => ({ ...s, draft: "", working: true, shelf: undefined, items: [...s.items.filter((i) => i.who !== "live"), mine, ...(from ? [] : [{ id: `l${s.items.length}`, who: "live", text: "", time: "" } as Item])] }));
      later("agent", () => setSt((s) => {
        const { fixed, ...r } = from ? { text: `Tarkistus vaatii, että ${OWNER} antaa luvan. Teen sen sitten.`, fixed: false } : reply(text, v, moment, s);
        return { ...s, working: false, checks: s.checks + (text === SAY_LINKS.text ? 1 : 0), broken: fixed ? false : s.broken, mended: s.mended || text.startsWith("Tarkistin linkit"), runs: fixed ? { ...s.runs, ...(s.runs.seats.phase === "missing" ? { seats: IDLE } : {}) } : s.runs,
          items: [...s.items.filter((i) => i.who !== "live"), { id: `r${s.items.length}`, who: "agent", time: now, text: "", ...r } as Item] };
      }));
    },
  };
  const app = (
    <div className="ab-app" data-phone={phone || undefined} data-dir={v + 1}>
      <AppShell mobileTitle={ROWS[0].title} navigationBadge={0} rail={<Rail api={api} />} main={<Talk api={api} />} />
    </div>
  );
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
        {moment === "shared" ? <p className="ab-side">Tätä näkee {GUEST}, jonka {OWNER} on kutsunut keskusteluun.</p> : null}
      </header>
      <div className="ab-stage" ref={stage} data-phone={(wantPhone && !small) || undefined}>
        <MemoryRouter key={`${phone}-${run}`} initialEntries={[`/c/${MAIN}`]}>
          <StatusBellProvider items={[]}>
            <SharedViewer.Provider value={moment === "shared" ? { subject: "veera", owner: OWNER, share: "s", agentId: MAIN, revision: "1" } : undefined}>{app}</SharedViewer.Provider>
          </StatusBellProvider>
        </MemoryRouter>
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
