import { type PointerEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ReplyQuote.css";
import "../../../../web/src/components/NextWaitingRow.css";
import "../../../../web/src/app/composerStack.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import { Callout } from "../../../../web/src/components/Callout";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import { AgentHeader, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OpenQuestionsNotice } from "../../../../web/src/components/OpenQuestions";
import { TextArea } from "../../../../web/src/components/Primitives";
import { ProcessProvider } from "../../../../web/src/components/ProcessTray";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import { type Ask, type Q, QUESTIONS } from "./questions";
import "./round.css";

// proto-open-question-answers, round 3, on round 2's Sivu (the panel turns to
// the question's own page and the answer buttons end the explanation). The
// axis is how the person asks the agent about the question on that page:
// 1 Ketju: a field of its own opens on request; replies queue up under the
//   explanation, after questions the agent answered in advance.
// 2 Yksi kenttä: one field stays at the page's foot and a switch says whether
//   it asks or answers.
// 3 Kohta: the person points at a paragraph or marks a passage; question and
//   reply stay at that place.
// 4 Uusi selitys: the agent rewrites the explanation and the page marks what
//   changed.
// Everywhere: asking never closes the question, one text field is open at a
// time, Enter sends a question but never an answer, an answer that ends in a
// question mark is checked first, and an arriving reply does not move the
// answer buttons under the pointer.

export const title = "Avoin kysymys · miten agentilta kysytään selvennystä";
export const check = {
  ready: ".kv-app",
  clicks: [
    ["[data-testid=ready-0] summary", "[data-testid=clarify-publish]", "[data-testid=ask-send]", "[data-testid=own-publish]", "#s-busy", "[data-testid=clarify-publish]", "[data-testid=ask-send]", "#nudge", "#s-away", "[data-testid=arrived-publish]", "[data-testid=opt-publish-0]", "#s-three", "[data-testid=past-0] summary", "#s-changed", "[data-testid=opt-publish-1]", "#s-withdrawn", "#s-silent", "#s-offline", "[data-testid=clarify-publish]", "#nudge", "#s-free", "[data-testid=clarify-keys]"],
    ["[data-testid=ask-send]", "[data-testid=segment-answer]", "[data-testid=segment-ask]", "[data-testid=own-publish]", "#s-busy", "[data-testid=ask-send]", "#nudge", "#s-away", "[data-testid=arrived-publish]", "[data-testid=opt-publish-0]", "#s-three", "#s-changed", "[data-testid=opt-publish-1]", "#s-withdrawn", "#s-silent", "#s-offline", "#nudge", "#s-free", "[data-testid=own-keys]"],
    ["[data-testid=point-break]", "[data-testid=ask-send]", "[data-testid=clarify-publish]", "[data-testid=own-publish]", "#s-busy", "[data-testid=point-when]", "[data-testid=ask-send]", "#nudge", "#s-away", "[data-testid=arrived-publish]", "[data-testid=opt-publish-0]", "#s-three", "#s-changed", "[data-testid=opt-publish-1]", "#s-withdrawn", "#s-silent", "#s-offline", "[data-testid=point-what]", "#nudge", "#s-free", "[data-testid=point-numbers]"],
    ["[data-testid=clarify-publish]", "[data-testid=ask-send]", "[data-testid=segment-first]", "[data-testid=segment-now]", "[data-testid=own-publish]", "#s-busy", "[data-testid=clarify-publish]", "[data-testid=ask-send]", "#nudge", "#s-away", "[data-testid=arrived-publish]", "[data-testid=opt-publish-0]", "#s-three", "#s-changed", "[data-testid=opt-publish-1]", "#s-withdrawn", "#s-silent", "#s-offline", "#nudge", "#s-free", "[data-testid=clarify-keys]"],
  ],
};

// The phones below the app are this same document in frames of their own, so
// the media queries see a phone. The frame's name says what it shows.
const PAGE = `<!doctype html>${document.documentElement.outerHTML}`;
type Frame = { v: number; s: Scenario; theme: string };
const FRAME: Frame | undefined = (() => {
  try {
    return JSON.parse(window.name).kvFrame;
  } catch {
    return undefined;
  }
})();

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Ketju", "2 Yksi kenttä", "3 Kohta", "4 Uusi selitys"];
const lines = [
  "Kysymiselle on oma painike ja kenttä. Vastaukset kertyvät selityksen alle, ja agentti on vastannut arvattaviin kysymyksiin valmiiksi. (Suositus)",
  "Sivun alareunassa on yksi kenttä, ja valitsin kertoo, kysyykö vai vastaako se.",
  "Osoitat kappaletta tai maalaat kohdan ja kysyt siitä. Vastaus jää siihen kohtaan.",
  "Agentti kirjoittaa selityksen uudelleen kysymyksesi perusteella, ja sivu merkitsee muuttuneet kohdat.",
];

type Scenario = "first" | "busy" | "away" | "three" | "changed" | "withdrawn" | "silent" | "offline" | "free";
const SCENARIOS: { id: Scenario; label: string; nudge?: string }[] = [
  { id: "first", label: "Ensimmäinen kysymys" },
  { id: "busy", label: "Agentti tekee muuta", nudge: "Agentti vastaa nyt" },
  { id: "away", label: "Vastaus tulee muualla ollessa" },
  { id: "three", label: "Kolme kysymystä" },
  { id: "changed", label: "Suositus vaihtuu" },
  { id: "withdrawn", label: "Agentti peruu kysymyksen" },
  { id: "silent", label: "Vastaus jää tulematta" },
  { id: "offline", label: "Yhteys poikki", nudge: "Yhteys palaa" },
  { id: "free", label: "Vain oma vastaus" },
];
const REPLY_MS = 2600;
const byId = (id?: string) => QUESTIONS.find((q) => q.id === id);

type Entry = { id: string; who: "you" | "pi"; time: string; text: string; quote?: string; passage?: string; asks?: boolean };
const OPENING: Entry[] = [
  { id: "u1", who: "you", time: "9.12", text: "Tee uusi versio julkaisukuntoon ja vie muutkin työt eteenpäin." },
  { id: "a1", who: "pi", time: "9.58", text: "Uusi versio on valmis ja testattu.\n\nOsa asioista odottaa päätöstäsi. Kirjasin ne avoimiksi kysymyksiksi ja jatkan sillä aikaa muita töitä." },
];

/** One clarification: what was asked, where, and what came of it. */
type Asked = { n: number; qid: string; text: string; time: string; block?: string; passage?: string; state: "waiting" | "answered" | "silent"; script?: Ask };
type World = {
  s: Scenario;
  open: boolean;
  read?: string;
  field?: "ask" | "answer";
  /** Direction 3: the paragraph (and passage) the open field asks about. */
  at?: { block?: string; passage?: string };
  asked: Asked[];
  done: string[];
  withdrawn: Record<string, string>;
  rec: Record<string, number>;
  extra: Entry[];
  draft: string;
  drafts: Record<string, string>;
  arrived: string[];
  /** The reply that came while the page was open and may be out of view. */
  latest?: number;
  busy: boolean;
  offline: boolean;
  last?: { question: string; answer?: string; reason?: string; owed?: boolean };
};

const PLACEHOLDER = "Tämä on prototyypin paikkateksti. Oikea agentti vastaisi tähän kysymykseesi.";
const replyOf = (a: Asked) => a.script?.a ?? PLACEHOLDER;

function put(w: World, q: Q, text: string, at?: World["at"]): World {
  const script = q.asks.find((a) => a.q === text);
  const n = w.asked.length;
  return {
    ...w,
    asked: [...w.asked, { n, qid: q.id, text, time: "10.02", block: at?.block, passage: at?.passage, state: "waiting", script }],
    extra: [...w.extra, { id: `c${w.extra.length}`, who: "you", time: "10.02", text, quote: q.text, passage: at?.passage, asks: true }],
  };
}
/** The agent's reply to one clarification, with what it changes. */
function settle(w: World, n: number, state: "answered" | "silent"): World {
  const a = w.asked[n];
  if (!a || a.state !== "waiting") return w;
  const asked = w.asked.map((x) => (x.n === n ? { ...x, state } : x));
  const closed = w.done.includes(a.qid);
  const here = w.open && w.read === a.qid;
  if (state === "silent") return { ...w, asked, extra: [...w.extra, { id: `s${w.extra.length}`, who: "pi", time: "10.09", text: "Testit menivät läpi, ja lopetan tältä erää." }] };
  const next: World = {
    ...w, asked,
    extra: [...w.extra, { id: `r${w.extra.length}`, who: "pi", time: "10.06", text: replyOf(a) }],
    latest: here ? n : w.latest,
    arrived: here || closed || w.arrived.includes(a.qid) ? w.arrived : [...w.arrived, a.qid],
  };
  if (closed) return next;
  if (a.script?.recommend !== undefined) next.rec = { ...w.rec, [a.qid]: a.script.recommend };
  if (a.script?.withdraw) {
    next.withdrawn = { ...w.withdrawn, [a.qid]: a.script.withdraw };
    if (!here) {
      next.arrived = next.arrived.filter((id) => id !== a.qid);
      next.last = { question: byId(a.qid)!.text, reason: a.script.withdraw };
    }
  }
  return next;
}

function fresh(s: Scenario, v: number): World {
  const q = QUESTIONS[0];
  let w: World = { s, open: true, read: s === "free" ? "keys" : s === "away" ? undefined : q.id, asked: [], done: [], withdrawn: {}, rec: {}, extra: [], draft: "", drafts: {}, arrived: [], busy: s === "busy", offline: false };
  if (s === "free" && v !== 1) w.field = "answer";
  const ask = (id: string, answered: boolean) => {
    const a = q.asks.find((x) => x.id === id)!;
    w = put(w, q, a.q, v === 2 ? { block: a.block } : undefined);
    if (answered) w = { ...settle(w, w.asked.length - 1, "answered"), latest: undefined, arrived: [] };
  };
  if (s === "busy" || s === "away" || s === "silent") ask("signedin", false);
  if (s === "three") for (const id of ["signedin", "rollback", "notice"]) ask(id, true);
  if (s === "changed") { ask("signedin", true); ask("howmany", false); }
  if (s === "withdrawn") ask("scheduled", false);
  if (s === "offline") { ask("signedin", true); ask("rollback", false); w.offline = true; }
  return w;
}

function scroller(el: Element | null | undefined) {
  let box = el?.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) {
    if (box.classList.contains("kv-app")) return null;
    box = box.parentElement;
  }
  return box;
}
/** Scrolls only the piece's own scroller; scrollIntoView would also move the
 * review page around the app. */
function reveal(el: Element | null | undefined, where: "start" | "end") {
  const box = scroller(el);
  if (!el || !box) return;
  const a = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  if (where === "start") box.scrollTop += a.top - b.top - 12;
  else if (a.bottom > b.bottom - 12) box.scrollTop += Math.min(a.bottom - b.bottom + 12, a.top - b.top - 12);
}

/* ---------- Pieces every direction shares ---------- */

type Kit = {
  v: number;
  w: World;
  answer: (q: Q, text: string, reply?: string) => void;
  ask: (q: Q, text: string, at?: World["at"]) => void;
  setDraft: (key: string, text?: string) => void;
  setField: (field?: "ask" | "answer", at?: World["at"]) => void;
  back: () => void;
  talk: () => void;
};
const askedOf = (kit: Kit, q: Q) => kit.w.asked.filter((a) => a.qid === q.id);
/** The example the empty field starts with, so that a scripted reply fits it. */
const sample = (kit: Kit, q: Q, block?: string) => {
  const used = askedOf(kit, q).map((a) => a.text);
  return q.asks.find((a) => !used.includes(a.q) && (!block || a.block === block))?.q ?? "";
};

/** Says in words what the text being written will do, above the text. */
function Purpose({ mode }: { mode: "ask" | "answer" }) {
  return (
    <p className="kv-purpose" data-mode={mode}>
      <Icon name={mode === "ask" ? "question" : "reply"} />
      <span>{mode === "ask" ? <><b>Kysyt agentilta.</b> Avoin kysymys jää auki.</> : <><b>Vastaat.</b> Avoin kysymys sulkeutuu.</>}</span>
    </p>
  );
}

function useFieldFocus(focus?: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focus) return;
    ref.current?.querySelector("textarea")?.focus({ preventScroll: true });
    reveal(ref.current, "end");
  }, [focus]);
  return ref;
}

function AskField({ q, kit, at, onCancel }: { q: Q; kit: Kit; at?: World["at"]; onCancel: () => void }) {
  const ref = useFieldFocus(true);
  const key = `ask-${q.id}-${at?.block ?? ""}`;
  const draft = kit.w.drafts[key] ?? (kit.v === 2 && !at?.block ? "" : sample(kit, q, at?.block));
  const send = () => { if (draft.trim() && !kit.w.offline) kit.ask(q, draft, at); };
  return (
    <div className="kv-field" data-mode="ask" ref={ref}>
      <Purpose mode="ask" />
      {at?.passage ? <blockquote>{at.passage}</blockquote> : null}
      <TextArea label={at?.block ? "Mitä haluat tietää tästä kohdasta?" : "Mitä haluat tietää?"} rows={2} value={draft} onChange={(s) => kit.setDraft(key, s)} onCommit={send} />
      <div className="kv-field-foot">
        <ControlButton size="row" variant="quiet" onPress={onCancel}>Peru</ControlButton>
        <ControlButton size="row" variant="primary" isDisabled={!draft.trim() || kit.w.offline} data-testid="ask-send" onPress={send}><Icon name="question" /> Kysy</ControlButton>
      </div>
    </div>
  );
}

/** An answer that reads like a question is stopped once, before it closes the
 * matter: a mistaken answer cannot be taken back from the agent. */
function useAnswer(q: Q, kit: Kit, draft: string, clear: () => void) {
  const [doubt, setDoubt] = useState(false);
  const warning = useRef<HTMLDivElement>(null);
  useEffect(() => setDoubt(false), [draft]);
  useEffect(() => { if (doubt) reveal(warning.current, "end"); }, [doubt]);
  const send = (sure = false) => {
    if (!draft.trim() || kit.w.offline) return;
    if (!sure && /\?\s*$/.test(draft)) return setDoubt(true);
    kit.answer(q, draft);
  };
  const strip = doubt ? (
    <div className="kv-doubt" ref={warning} role="alert" data-testid="doubt">
      <p><b>Tämä näyttää kysymykseltä.</b> Vastauksena se sulkisi avoimen kysymyksen.</p>
      <div className="kv-field-foot">
        <ControlButton size="row" variant="secondary" data-testid="doubt-answer" onPress={() => send(true)}>Lähetä vastauksena</ControlButton>
        <ControlButton size="row" variant="primary" data-testid="doubt-ask" onPress={() => { clear(); kit.ask(q, draft); }}><Icon name="question" /> Kysy agentilta</ControlButton>
      </div>
    </div>
  ) : null;
  return { send, strip };
}

function AnswerField({ q, kit, focus, onCancel }: { q: Q; kit: Kit; focus?: boolean; onCancel?: () => void }) {
  const ref = useFieldFocus(focus);
  const key = `own-${q.id}`;
  const draft = kit.w.drafts[key] ?? "";
  const { send, strip } = useAnswer(q, kit, draft, () => kit.setDraft(key));
  return (
    <div className="kv-field" data-mode="answer" ref={ref}>
      <Purpose mode="answer" />
      <TextArea label="Oma vastaus" rows={2} value={draft} onChange={(s) => kit.setDraft(key, s)} placeholder="Kirjoita omin sanoin" />
      {strip ?? (
        <div className="kv-field-foot">
          {onCancel ? <ControlButton size="row" variant="quiet" onPress={onCancel}>Peru</ControlButton> : null}
          <ControlButton size="row" variant="primary" isDisabled={!draft.trim() || kit.w.offline} data-testid={`send-${q.id}`} onPress={() => send()}><Icon name="reply" /> Lähetä vastaus</ControlButton>
        </div>
      )}
    </div>
  );
}

/** One press answers; the line beneath says what the answer does. On the page
 * the open field is the page's; a card keeps its own. */
function Answers({ q, kit, page }: { q: Q; kit: Kit; page: boolean }) {
  const free = !q.options.length;
  const [onCard, setOnCard] = useState(free);
  const own = page ? kit.w.field === "answer" : onCard;
  const set = (on: boolean) => (page ? kit.setField(on ? "answer" : undefined) : setOnCard(on));
  const rec = kit.w.rec[q.id] ?? q.recommended;
  const dock = page && kit.v === 1;
  const touched = useRef(false);
  return (
    <div className="kv-answers" role="group" aria-label="Vastaa">
      {q.options.map((o, i) => (
        <button key={o.label} type="button" className="kv-choice" disabled={kit.w.offline} data-recommended={rec === i || undefined} data-testid={`opt-${q.id}-${i}`} onClick={() => kit.answer(q, o.label, o.reply)}>
          <span className="kv-choice-label">{o.label}{rec === i ? <span className="kv-rec">Suositus</span> : null}</span>
          <span className="kv-choice-effect">{o.effect}</span>
        </button>
      ))}
      {own && !dock ? (
        <AnswerField q={q} kit={kit} focus={touched.current || !free} onCancel={free ? undefined : () => set(false)} />
      ) : (
        <ControlButton size="row" variant={free ? "secondary" : "quiet"} className="kv-own" data-testid={`own-${q.id}`} onPress={() => { touched.current = true; set(true); }}><Icon name="pencil" /> {free ? "Kirjoita vastaus" : "Oma vastaus"}</ControlButton>
      )}
    </div>
  );
}

/** Waiting, honestly: what Habitat knows, never a guess at how long. */
function Waiting({ a, kit }: { a: Asked; kit: Kit }) {
  if (a.state === "silent") return (
    <div className="kv-silent">
      <p className="kv-wait"><Icon name="info" /> <span>Agentti lopetti työnsä kello 10.09 eikä vastannut tähän.</span></p>
      <div className="kv-links">
        <ControlButton size="row" variant="secondary" data-testid="ask-again" isDisabled={kit.w.offline} onPress={() => kit.ask(byId(a.qid)!, a.text, { block: a.block, passage: a.passage })}>Kysy uudelleen</ControlButton>
        <ControlButton size="row" variant="quiet" onPress={kit.talk}>Katso keskustelusta</ControlButton>
      </div>
    </div>
  );
  return (
    <p className="kv-wait" data-testid="waiting"><Icon name="clock" /> <span>{
      kit.w.offline ? "Lähti agentille kello 10.02. Mahdollinen vastaus näkyy, kun yhteys palaa."
        : kit.w.busy ? "Jonossa. Agentti tekee nyt muuta ja lukee kysymyksesi seuraavassa välissä. Voit lukea, kysyä lisää, vastata tai poistua sivulta."
          : kit.v === 3 ? "Lähetetty agentille. Selitys päivittyy, kun agentti vastaa."
            : "Lähetetty agentille. Vastaus tulee tähän."
    }</span></p>
  );
}

/** One exchange. `fold` leaves only the question line of an older one. */
function Turn({ a, kit, fold, index }: { a: Asked; kit: Kit; fold?: boolean; index?: number }) {
  const reply = a.state === "answered" ? <div className="kv-prose"><Markdown text={replyOf(a)} /></div> : <Waiting a={a} kit={kit} />;
  const latest = kit.w.latest === a.n;
  if (fold) return (
    <details className="kv-past" data-ask={a.n} data-anchor={`ask-${a.n}`} data-testid={`past-${index}`}>
      <summary><span>{a.text}</span></summary>
      {reply}
    </details>
  );
  return (
    <div className="kv-exchange" data-ask={a.n} data-anchor={`ask-${a.n}`}>
      <div className="kv-turn" data-who="you">
        <span className="kv-who">Kysyit {a.time}</span>
        {a.passage ? <blockquote>{a.passage}</blockquote> : null}
        <p>{a.text}</p>
      </div>
      <div className="kv-turn" data-who="pi">
        {a.state === "answered" ? <span className="kv-who">Agentti vastasi 10.06{latest ? <span className="kv-new">Uusi</span> : null}</span> : null}
        {reply}
      </div>
    </div>
  );
}

function ClarifyButton({ q, kit, label = "Kysy selvennystä" }: { q: Q; kit: Kit; label?: string }) {
  return <div><ControlButton size="row" variant="secondary" data-testid={`clarify-${q.id}`} onPress={() => kit.setField("ask")}><Icon name="question" /> {label}</ControlButton></div>;
}

/* ---------- The explanation, per direction ---------- */

const Prose = ({ text }: { text: string }) => <div className="kv-prose"><Markdown text={text} /></div>;

function Thread({ q, kit }: { q: Q; kit: Kit }) {
  const asked = askedOf(kit, q);
  const gone = q.id in kit.w.withdrawn;
  const lastAnswered = asked.filter((a) => a.state === "answered").at(-1);
  return (
    <>
      {q.blocks.map((b) => <div key={b.id} data-anchor={b.id}><Prose text={b.text} /></div>)}
      {q.ready.length ? (
        <section className="kv-ready" data-anchor="ready">
          <h3>Agentti vastasi näihin valmiiksi</h3>
          {q.ready.map((r, i) => (
            <details key={r.q} className="kv-past" data-testid={`ready-${i}`}>
              <summary><span>{r.q}</span></summary>
              <Prose text={r.a} />
            </details>
          ))}
        </section>
      ) : null}
      {asked.length ? (
        <section className="kv-thread" role="log" aria-label="Kysymyksesi agentille">
          {asked.map((a, i) => <Turn key={a.n} a={a} kit={kit} index={i} fold={a.state === "answered" && a !== lastAnswered} />)}
        </section>
      ) : null}
      {gone ? null : kit.w.field === "ask" ? <AskField q={q} kit={kit} onCancel={() => kit.setField()} /> : <ClarifyButton q={q} kit={kit} label={asked.length ? "Kysy lisää" : undefined} />}
    </>
  );
}

function Talk({ q, kit }: { q: Q; kit: Kit }) {
  const asked = askedOf(kit, q);
  return (
    <>
      {q.blocks.map((b) => <div key={b.id} data-anchor={b.id}><Prose text={b.text} /></div>)}
      {asked.length ? (
        <section className="kv-thread" role="log" aria-label="Kysymyksesi agentille">
          {asked.map((a) => <Turn key={a.n} a={a} kit={kit} />)}
        </section>
      ) : null}
    </>
  );
}

/** Direction 3. A passage is marked with the mouse; the button beside every
 * paragraph does the same for the whole paragraph by touch and keyboard. */
function Places({ q, kit }: { q: Q; kit: Kit }) {
  const root = useRef<HTMLDivElement>(null);
  const [mark, setMark] = useState<{ block: string; passage: string; x: number; y: number }>();
  const gone = q.id in kit.w.withdrawn;
  useEffect(() => {
    let timer = 0;
    const read = () => {
      const sel = document.getSelection();
      const el = root.current;
      const passage = sel?.toString().trim().replace(/\s+/g, " ") ?? "";
      const node = (n?: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>("[data-place]");
      const place = node(sel?.anchorNode);
      if (!el || !sel || gone || passage.length < 3 || !place || place !== node(sel.focusNode) || !el.contains(place)) return setMark(undefined);
      const r = sel.getRangeAt(0).getBoundingClientRect();
      const b = el.getBoundingClientRect();
      setMark({ block: place.dataset.place!, passage, x: Math.max(0, Math.min(r.left - b.left, b.width - 130)), y: r.bottom - b.top + 6 });
    };
    const later = () => { clearTimeout(timer); timer = window.setTimeout(read, 180); };
    document.addEventListener("selectionchange", later);
    return () => { clearTimeout(timer); document.removeEventListener("selectionchange", later); };
  }, [gone]);
  const asked = askedOf(kit, q);
  const at = kit.w.field === "ask" ? kit.w.at ?? {} : undefined;
  const open = (block: string, passage?: string) => { kit.setField("ask", { block, passage }); document.getSelection()?.removeAllRanges(); setMark(undefined); };
  const loose = asked.filter((a) => !q.blocks.some((b) => b.id === a.block));
  return (
    <div className="kv-places" ref={root}>
      {gone ? null : <p className="kv-tip">Kysy kappaleesta sen vieressä olevalla painikkeella tai maalaa tarkempi kohta.</p>}
      {q.blocks.map((b, i) => (
        <section key={b.id} data-anchor={b.id} className="kv-place" data-open={at?.block === b.id || undefined}>
          <div className="kv-place-text">
            <div data-place={b.id}><Prose text={b.text} /></div>
            {gone ? null : <ControlButton size="row" variant="quiet" presentation="icon" aria-label={`Kysy kappaleesta ${i + 1}`} data-testid={`point-${b.id}`} onPress={() => open(b.id)}><Icon name="question" /></ControlButton>}
          </div>
          {asked.filter((a) => a.block === b.id).map((a) => <div className="kv-note" key={a.n} role="log"><Turn a={a} kit={kit} /></div>)}
          {at?.block === b.id ? <AskField key={at.passage ?? ""} q={q} kit={kit} at={at} onCancel={() => kit.setField()} /> : null}
        </section>
      ))}
      {loose.map((a) => <div className="kv-note" key={a.n} role="log"><Turn a={a} kit={kit} /></div>)}
      {gone ? null : at && !at.block ? <AskField q={q} kit={kit} onCancel={() => kit.setField()} /> : <ClarifyButton q={q} kit={kit} label="Kysy muusta" />}
      {mark ? (
        <div className="kv-mark" style={{ left: mark.x, top: mark.y }} onPointerDown={(e) => e.preventDefault()}>
          <ControlButton size="row" variant="primary" data-testid="ask-passage" onPress={() => open(mark.block, mark.passage)}><Icon name="question" /> Kysy tästä</ControlButton>
        </div>
      ) : null}
    </div>
  );
}

/** Direction 4: the explanation after the agent has worked its replies in. */
function rewritten(q: Q, asked: Asked[]) {
  let blocks: { id: string; text: string; by?: Asked }[] = q.blocks;
  for (const a of asked) {
    if (a.state !== "answered") continue;
    for (const p of a.script?.patch ?? [{ op: "after" as const, id: blocks.at(-1)!.id, text: PLACEHOLDER }]) {
      const i = blocks.findIndex((b) => b.id === p.id);
      blocks = p.op === "replace"
        ? blocks.map((b, j) => (j === i ? { ...b, text: p.text, by: a } : b))
        : [...blocks.slice(0, i + 1), { id: `new-${a.n}`, text: p.text, by: a }, ...blocks.slice(i + 1)];
    }
  }
  return blocks;
}
function Rewrite({ q, kit }: { q: Q; kit: Kit }) {
  const [first, setFirst] = useState(false);
  const asked = askedOf(kit, q);
  const answered = asked.filter((a) => a.state === "answered");
  const gone = q.id in kit.w.withdrawn;
  const newest = answered.at(-1);
  const seen = new Set<number>();
  return (
    <>
      {newest ? (
        <div className="kv-version" role="status">
          <p>{answered.length === 1 ? "Agentti päivitti selityksen kysymyksesi jälkeen." : `Agentti on päivittänyt selitystä ${answered.length} kertaa.`}</p>
          <Segmented label="Selityksen versio" size="row" value={first ? "first" : "now"} onChange={(id) => setFirst(id === "first")} options={[{ id: "now", label: "Nykyinen" }, { id: "first", label: "Alkuperäinen" }]} />
        </div>
      ) : null}
      {(first ? q.blocks : rewritten(q, asked)).map((b: { id: string; text: string; by?: Asked }) => {
        const lead = b.by && !seen.has(b.by.n);
        if (b.by) seen.add(b.by.n);
        return b.by ? (
          <section key={b.id} className="kv-changed" data-new={b.by === newest || undefined} data-anchor={b.id} data-ask={lead ? b.by.n : undefined}>
            <span className="kv-who">{b.id.startsWith("new-") ? "Lisätty" : "Muuttunut"} 10.06{b.by === newest ? <span className="kv-new">Uusin</span> : null}</span>
            <Prose text={b.text} />
            <p className="kv-because">Kysyit: {b.by.text}</p>
          </section>
        ) : <div key={b.id} data-anchor={b.id}><Prose text={b.text} /></div>;
      })}
      {asked.filter((a) => a.state !== "answered").map((a) => (
        <div key={a.n} className="kv-exchange kv-loose" data-ask={a.n}>
          <div className="kv-turn" data-who="you"><span className="kv-who">Kysyit {a.time}</span><p>{a.text}</p></div>
          <Waiting a={a} kit={kit} />
        </div>
      ))}
      {gone ? null : kit.w.field === "ask" ? <AskField q={q} kit={kit} onCancel={() => kit.setField()} /> : <ClarifyButton q={q} kit={kit} label={asked.length ? "Kysy lisää" : undefined} />}
    </>
  );
}

/* ---------- The page ---------- */

/** Direction 2's only field. It asks until the person says otherwise, and goes
 * back to asking after every send. */
function Dock({ q, kit }: { q: Q; kit: Kit }) {
  const ref = useRef<HTMLDivElement>(null);
  const answering = kit.w.field === "answer";
  const key = `dock-${q.id}`;
  const example = sample(kit, q);
  const typed = kit.w.drafts[key];
  // The person's own text follows the switch; the untouched example does not.
  const draft = typed ?? (answering ? "" : example);
  const { send, strip } = useAnswer(q, kit, draft, () => kit.setDraft(key));
  const go = () => { if (answering) send(); else if (draft.trim() && !kit.w.offline) kit.ask(q, draft); };
  const was = useRef(kit.w.field);
  useEffect(() => {
    if (kit.w.field && was.current !== kit.w.field) ref.current?.querySelector("textarea")?.focus({ preventScroll: true });
    was.current = kit.w.field;
  }, [kit.w.field]);
  return (
    <div className="kv-dock kv-field" data-mode={answering ? "answer" : "ask"} ref={ref}>
      <Segmented label="Mitä kenttä tekee" size="row" value={answering ? "answer" : "ask"} onChange={(id) => kit.setField(id)} options={[{ id: "ask", label: "Kysy selvennystä", icon: <Icon name="question" /> }, { id: "answer", label: "Vastaa", icon: <Icon name="reply" /> }]} />
      <Purpose mode={answering ? "answer" : "ask"} />
      <TextArea label={answering ? "Oma vastaus" : "Mitä haluat tietää?"} rows={2} value={draft} onChange={(s) => kit.setDraft(key, s)} onCommit={answering ? undefined : go} />
      {strip ?? (
        <div className="kv-field-foot">
          <ControlButton size="row" variant="primary" isDisabled={!draft.trim() || kit.w.offline} data-testid={answering ? `send-${q.id}` : "ask-send"} onPress={go}>{answering ? <><Icon name="reply" /> Lähetä vastaus</> : <><Icon name="question" /> Kysy</>}</ControlButton>
        </div>
      )}
    </div>
  );
}

function Decide({ q, kit }: { q: Q; kit: Kit }) {
  const reason = kit.w.withdrawn[q.id];
  const was = q.recommended;
  const now = kit.w.rec[q.id];
  if (reason) return (
    <div className="kv-end" data-anchor="decide">
      <Callout tone="info" title="Agentti perui kysymyksen" data-testid="withdrawn" action={<ControlButton size="row" variant="secondary" data-testid="withdrawn-back" onPress={kit.back}>Takaisin listaan</ControlButton>}>{reason} Sinun ei tarvitse vastata.</Callout>
    </div>
  );
  return (
    <div className="kv-end">
      <h3>Vastauksesi</h3>
      {now !== undefined && now !== was && was !== undefined ? (
        <p className="kv-moved" role="status" data-testid="moved"><Icon name="info" /> <span><b>Agentti vaihtoi suositustaan kello 10.06.</b> Aiempi suositus oli {q.options[was].label}.</span></p>
      ) : null}
      <div data-anchor="decide"><Answers q={q} kit={kit} page /></div>
    </div>
  );
}

/** Where the page opens: at its top, at a reply that came meanwhile, or (a
 * review situation that starts mid-way) at the latest exchange. */
type Start = "top" | "reply" | "last";
function Page({ q, kit, start }: { q: Q; kit: Kit; start: Start }) {
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [unseen, setUnseen] = useState<"up" | "down">();
  const asked = askedOf(kit, q);
  const newest = asked.filter((a) => a.state === "answered").at(-1)?.n;
  const target = () => (newest === undefined ? null : box.current?.querySelector(`[data-ask="${newest}"]`));
  useLayoutEffect(() => {
    if (start === "reply") reveal(target(), "start");
    if (start === "last" && asked.length) reveal(box.current?.querySelector(`[data-ask="${asked.at(-1)!.n}"]`), "end");
    // The phones open by themselves; a frame nobody has touched may not focus.
    if (!kit.w.field && navigator.userActivation?.hasBeenActive !== false) heading.current?.focus({ preventScroll: true });
  }, []);

  // A reply must not move what the person is about to press or is reading:
  // the answer buttons hold their place when they are in view, otherwise the
  // first visible paragraph does.
  const tops = useRef(new Map<string, { top: number; seen: boolean }>());
  const note = () => {
    const b = box.current;
    if (!b) return;
    const r = b.getBoundingClientRect();
    tops.current = new Map([...b.querySelectorAll<HTMLElement>("[data-anchor]")].map((el) => {
      const a = el.getBoundingClientRect();
      return [el.dataset.anchor!, { top: a.top - r.top, seen: a.bottom > r.top + 8 && a.top < r.bottom - 24 }];
    }));
    const t = target()?.getBoundingClientRect();
    setUnseen(kit.w.latest === newest && t ? (t.bottom < r.top + 24 ? "up" : t.top > r.bottom - 48 ? "down" : undefined) : undefined);
  };
  const signature = `${asked.map((a) => a.state).join()}|${Object.keys(kit.w.withdrawn).join()}`;
  const before = useRef(signature);
  useLayoutEffect(() => {
    const b = box.current;
    if (b && before.current !== signature) {
      before.current = signature;
      const hold = tops.current.get("decide")?.seen ? "decide" : [...tops.current].find(([id, t]) => t.seen && b.querySelector(`[data-anchor="${id}"]`))?.[0];
      const el = hold ? b.querySelector(`[data-anchor="${hold}"]`) : null;
      if (el && hold) b.scrollTop += el.getBoundingClientRect().top - b.getBoundingClientRect().top - tops.current.get(hold)!.top;
      // Asking: the sent question may have landed below the fold.
      const waiting = asked.at(-1);
      if (waiting?.state === "waiting") reveal(b.querySelector(`[data-ask="${waiting.n}"]`), "end");
    }
    note();
  });
  const Body = [Thread, Talk, Places, Rewrite][kit.v];
  return (
    <div className="kv-page">
      {kit.w.offline ? <div className="kv-offline"><Callout tone="warning" title="Yhteys poikki" data-testid="offline">Voit lukea ja kirjoittaa. Kysymystä tai vastausta ei voi lähettää ennen kuin yhteys palaa, eikä mikään lähde itsestään.</Callout></div> : null}
      <div className="kv-page-view">
        {unseen ? (
          <div className="kv-unseen"><ControlButton size="row" variant="primary" data-testid="show-reply" onPress={() => reveal(target(), "start")}><Icon name={unseen === "up" ? "arrowUp" : "arrowDown"} /> {kit.v === 3 ? "Selitys muuttui" : "Agentti vastasi"}. Näytä</ControlButton></div>
        ) : null}
        <div className="kv-reading" data-testid="reading" ref={box} onScroll={note}>
          <article>
            <h2 ref={heading} tabIndex={-1}>{q.text}</h2>
            <Body q={q} kit={kit} />
            <Decide q={q} kit={kit} />
          </article>
        </div>
      </div>
      {kit.v === 1 && !(q.id in kit.w.withdrawn) ? <Dock q={q} kit={kit} /> : null}
    </div>
  );
}

function Receipt({ last }: { last: World["last"] }) {
  return (
    <p className="kv-receipt" role="status" hidden={!last}>
      {last ? (
        <><Icon name={last.reason ? "info" : "check"} /><span>
          {last.reason ? <b>Agentti perui kysymyksen. {last.reason}</b> : <>Vastasit: <b>{last.answer}</b></>}
          <span className="kv-receipt-q">{last.question}</span>
          {last.owed ? <span className="kv-receipt-q">Agentti ei ehtinyt vastata selvennyspyyntöösi. Vastaus tulee keskusteluun.</span> : null}
        </span></>
      ) : null}
    </p>
  );
}

function Card({ q, kit, onMore, onClarify }: { q: Q; kit: Kit; onMore: () => void; onClarify: () => void }) {
  const last = askedOf(kit, q).at(-1);
  return (
    <li className="ah-question-item kv-card" data-q={q.id}>
      <h3>{q.text}</h3>
      <div className="kv-links">
        <ControlButton size="row" variant="secondary" data-testid={`more-${q.id}`} onPress={onMore}><Icon name="info" /> Lisätietoa</ControlButton>
        <ControlButton size="row" variant="secondary" data-testid={`clarify-${q.id}`} onPress={onClarify}><Icon name="question" /> Kysy selvennystä</ControlButton>
      </div>
      {kit.w.arrived.includes(q.id) ? (
        <button type="button" className="kv-arrived" data-testid={`arrived-${q.id}`} onClick={onMore}><Icon name="reply" /> {kit.v === 3 ? "Agentti päivitti selityksen kysymyksesi jälkeen. Lue" : "Agentti vastasi selvennyspyyntöösi. Lue vastaus"}</button>
      ) : last?.state === "waiting" ? <p className="kv-wait"><Icon name="clock" /> <span>Kysyit selvennystä kello {last.time}. Agentti ei ole vielä vastannut.</span></p> : null}
      <Answers q={q} kit={kit} page={false} />
    </li>
  );
}

/* ---------- The application around it ---------- */

function Scene({ v, scenario, run, nudge }: { v: number; scenario: Scenario; run: number; nudge: number }) {
  const [w, setW] = useState<World>(() => fresh(scenario, v));
  const [width, setWidth] = useState(480);
  const [expanded, setExpanded] = useState(false);
  const streamRef = useRef<HTMLElement>(null);
  const app = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  const opened = useRef<Start>("last");
  const open = QUESTIONS.filter((q) => !w.done.includes(q.id) && !(q.id in w.withdrawn));
  const reading = w.done.includes(w.read ?? "") ? undefined : byId(w.read);

  const started = useRef(run);
  useEffect(() => {
    if (started.current === run) return;
    started.current = run;
    opened.current = "last";
    setExpanded(false);
    listScroll.current = 0;
    setW(fresh(scenario, v));
  }, [run, scenario]);

  // Every waiting question is answered in turn, unless the agent is busy with
  // something else or the connection is down.
  const oldest = w.asked.find((a) => a.state === "waiting");
  useEffect(() => {
    if (!oldest || w.busy || w.offline) return;
    const state = scenario === "silent" && oldest.n === 0 ? "silent" : "answered";
    const t = window.setTimeout(() => { arrive(); setW((x) => settle(x, oldest.n, state)); }, REPLY_MS);
    return () => clearTimeout(t);
  }, [run, oldest?.n, w.busy, w.offline]);
  const nudged = useRef(nudge);
  useEffect(() => {
    if (nudged.current === nudge) return;
    nudged.current = nudge;
    if (w.offline) setW((x) => ({ ...x, offline: false }));
    else if (oldest) { arrive(); setW((x) => ({ ...settle(x, oldest.n, "answered"), busy: x.asked.filter((a) => a.state === "waiting").length > 1 })); }
  }, [nudge]);

  const list = () => app.current?.querySelector<HTMLElement>(".kv-list");
  useLayoutEffect(() => {
    const box = list();
    if (box) box.scrollTop = listScroll.current;
  }, [reading?.id, w.open, run]);
  useLayoutEffect(() => {
    const el = streamRef.current;
    if (!el) return;
    const place = () => { el.scrollTop = el.scrollHeight; };
    place();
    const o = new ResizeObserver(place);
    o.observe(el);
    const stop = () => o.disconnect();
    const events = ["wheel", "touchstart", "pointerdown"];
    for (const e of events) el.addEventListener(e, stop, { once: true });
    return () => { stop(); for (const e of events) el.removeEventListener(e, stop); };
  }, [w.s, w.extra.length, w.open]);

  const focusLater = (selector: string) => requestAnimationFrame(() => app.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));
  // The next question can take the answered one's place, so the second press
  // of a double-click, on the same spot, must neither answer it nor open it.
  const settling = useRef<number | undefined>(undefined);
  const hold = (ms: number) => {
    clearTimeout(settling.current);
    settling.current = window.setTimeout(() => { settling.current = undefined; }, ms);
  };
  // A press already on its way when the reply lands was meant for the page as
  // it was; the recommendation may just have changed under it.
  const arrive = () => hold(500);
  const pressed = useRef({ x: 0, y: 0, again: false });
  const notePress = (e: PointerEvent) => {
    const { x, y } = pressed.current;
    pressed.current = { x: e.clientX, y: e.clientY, again: Math.hypot(e.clientX - x, e.clientY - y) < 6 };
  };
  const openPage = (q: Q, asking: boolean) => {
    if (settling.current && pressed.current.again) return;
    if (!reading) listScroll.current = list()?.scrollTop ?? 0;
    setExpanded(false);
    opened.current = w.arrived.includes(q.id) ? "reply" : "top";
    setW((x) => ({
      ...x, open: true, read: q.id, last: undefined, at: undefined,
      field: asking ? "ask" : v !== 1 && !q.options.length ? "answer" : undefined,
      latest: x.arrived.includes(q.id) ? x.asked.filter((a) => a.qid === q.id && a.state === "answered").at(-1)?.n : undefined,
      arrived: x.arrived.filter((id) => id !== q.id),
    }));
  };
  const leavePage = () => {
    const id = w.read;
    setW((x) => ({ ...x, read: undefined, field: undefined, at: undefined, latest: undefined, last: id && id in x.withdrawn ? { question: byId(id)!.text, reason: x.withdrawn[id] } : x.last }));
    focusLater(`[data-testid=more-${id}]`);
  };
  const closeAll = () => {
    setW((x) => ({ ...x, open: false, field: undefined, at: undefined }));
    focusLater("[data-testid=open-questions-notice]");
  };

  const answer = (q: Q, text: string, reply?: string) => {
    if (settling.current || w.offline) return;
    hold(400);
    setW((x) => {
      if (x.done.includes(q.id)) return x;
      const n = x.extra.length;
      const body = text.trim();
      return {
        ...x,
        done: [...x.done, q.id],
        open: x.open && open.length > 1,
        read: x.read === q.id ? undefined : x.read,
        field: undefined, at: undefined, latest: undefined,
        arrived: x.arrived.filter((id) => id !== q.id),
        last: { question: q.text, answer: body, owed: x.asked.some((a) => a.qid === q.id && a.state === "waiting") },
        extra: [
          ...x.extra,
          { id: `y${n}`, who: "you", time: "10.08", text: body, quote: q.text },
          { id: `p${n}`, who: "pi", time: "10.08", text: reply ?? "Selvä, kirjasin vastauksesi ja jatkan työtä sen mukaan." },
        ],
      };
    });
  };
  const kit: Kit = {
    v, w, answer,
    ask: (q, text, at) => {
      const body = text.trim();
      if (!body || w.offline) return;
      setW((x) => {
        const drafts = { ...x.drafts };
        for (const k of [`ask-${q.id}-${at?.block ?? ""}`, `dock-${q.id}`, `own-${q.id}`]) if ((drafts[k] ?? body).trim() === body) delete drafts[k];
        return { ...put({ ...x, drafts }, q, body, at), read: q.id, open: true, latest: undefined, field: v !== 1 && !q.options.length ? "answer" : undefined, at: undefined };
      });
    },
    setDraft: (key, text) => setW((x) => {
      const drafts = { ...x.drafts };
      if (text === undefined) delete drafts[key];
      else drafts[key] = text;
      return { ...x, drafts };
    }),
    // Closing the ask field of a question that only takes one's own words
    // brings its answer field back.
    setField: (field, at) => setW((x) => ({ ...x, at, field: field ?? (v !== 1 && byId(x.read)?.options.length === 0 ? "answer" : undefined) })),
    back: leavePage,
    talk: closeAll,
  };
  const send = (text?: string) => {
    const body = (text ?? w.draft).trim();
    if (!body || w.offline) return;
    setW((x) => ({ ...x, draft: "", extra: [...x.extra, { id: `y${x.extra.length}`, who: "you", time: "10.08", text: body }, { id: `p${x.extra.length}`, who: "pi", time: "10.08", text: "Selvä." }] }));
  };

  const items = [...OPENING, ...w.extra].map((e) => ({
    id: `${run}-${e.id}`,
    kind: e.who === "you" ? "user" : "assistant",
    content: e.who === "you" ? (
      <UserMessage
        sourceText={e.text}
        time={e.time}
        onCopy={noop}
        quote={e.quote ? (
          <div className="ah-reply-sent">
            <span className="ah-reply-quote-head"><Icon name={e.asks ? "question" : "reply"} /><span>{e.asks ? "Kysyit selvennystä" : "Vastasit kysymykseen"}</span></span>
            <span className="ah-reply-body">{e.quote}{e.passage ? ` · ”${e.passage}”` : ""}</span>
          </div>
        ) : undefined}
      />
    ) : (
      <AssistantMessage time={e.time} streamState="complete" onCopy={noop}><Markdown text={e.text} /></AssistantMessage>
    ),
  }));

  const panel = w.open ? (
    <section className="ah-view-pane" aria-label="Avoimet kysymykset" data-testid="questions-panel" onKeyDown={(e) => {
      if (e.key !== "Escape") return;
      const idle = v !== 1 && reading && !reading.options.length ? "answer" : undefined;
      if (w.field && w.field !== idle) kit.setField();
      else if (reading) leavePage();
      else closeAll();
    }}>
      <ViewHeader
        kind="view"
        mark={reading ? <ControlButton size="row" variant="secondary" data-testid="close-reading" aria-label="Takaisin kysymyslistaan" onPress={leavePage}><Icon name="back" /> Lista</ControlButton> : undefined}
        title={reading ? "Avoin kysymys" : "Avoimet kysymykset"}
        facts={`Ylläpito · ${open.length} auki`}
        expanded={expanded}
        onToggleExpanded={() => setExpanded(!expanded)}
        onClose={closeAll}
      />
      {reading ? <Page key={`${run}-${reading.id}`} q={reading} kit={kit} start={opened.current} /> : (
        <>
          <Receipt last={w.last} />
          <div className="ah-question-panel-body kv-list">
            <ul className="ah-question-list">
              {open.map((q) => <Card key={q.id} q={q} kit={kit} onMore={() => openPage(q, false)} onClarify={() => openPage(q, true)} />)}
            </ul>
          </div>
        </>
      )}
    </section>
  ) : null;
  const resident = (
    <div className="ah-slot-navigation">
      <ControlButton size="row" variant="quiet" className="ah-slot-conversation" onPress={closeAll}><Icon name="back" /> Keskustelu</ControlButton>
    </div>
  );
  const working = w.busy || !!oldest;
  const news = w.open ? undefined : byId(w.arrived[0]);

  return (
    <div className="kv-app" data-v={v + 1} ref={app} onPointerDownCapture={notePress}>
      <AppShell
        mobileTitle="Ylläpito"
        rail={<Rail count={open.length} offline={w.offline} />}
        main={
          <ViewSplit open={w.open} expanded={expanded} width={width} min={360} max={760} panel={panel} residentBar={w.open && !reading ? resident : undefined} onResize={(n) => setWidth(Math.min(760, Math.max(360, n)))} onReset={() => setWidth(480)} onShowConversation={() => setExpanded(false)}>
            <ConversationFrame>
              <AgentHeader
                title="Ylläpito"
                activityLabel={w.offline ? "Tila ei tiedossa" : working ? "Työskentelee" : open.length ? "Odottaa vastaustasi" : "Valmis"}
                activityKind={working && !w.offline ? "working" : "neutral"}
                activityAnimated={working && !w.offline}
                controlLabel=""
                workspaceLabel="Example Studio"
                workspaceHref="/workspaces/example-studio"
                detailsExpanded={false}
                onToggleDetails={noop}
              />
              <ConversationStream label="Ylläpito" streamRef={streamRef as RefObject<HTMLElement>}>
                <ConversationTimeline key={`${run}-${v}`} state="ready" onJumpToLatest={noop} items={items as never} />
              </ConversationStream>
              <div className="ah-composer-stack">
                <div className="ah-composer-hold">
                  <Composer
                    value={w.draft}
                    onChange={(draft) => setW((x) => ({ ...x, draft }))}
                    activity="idle"
                    availability={w.offline ? { state: "disabled", reason: "Palvelinyhteys katkesi. Luonnos säilyy." } : undefined}
                    selectedWorkingMode="steer"
                    onModeChange={noop}
                    onSendNow={send}
                    onSteer={send}
                    onFollowUp={send}
                    beforeField={
                      <>
                        {news ? <button type="button" className="kv-arrived kv-news" data-testid="news" onClick={() => openPage(news, false)}><Icon name="reply" /> <span>{v === 3 ? "Agentti päivitti selityksen" : "Agentti vastasi selvennyspyyntöösi"} · {news.text}</span></button> : null}
                        <OpenQuestionsNotice
                          questions={open.map((q) => ({ id: q.id, text: q.text, source: "agent" }))}
                          pressed={w.open}
                          onToggle={() => (w.open ? closeAll() : setW((x) => ({ ...x, open: true, read: undefined, field: undefined, last: undefined })))}
                        />
                      </>
                    }
                  />
                </div>
              </div>
            </ConversationFrame>
          </ViewSplit>
        }
      />
    </div>
  );
}

function Rail({ count, offline }: { count: number; offline: boolean }) {
  const status = useText(statusText);
  const label = count === 1 ? "1 kysymys" : `${count} kysymystä`;
  const row = {
    agentId: "yllapito", href: "/c/yllapito", title: "Ylläpito", workspaceId: "example-studio", workspaceName: "Example Studio",
    activity: count ? "waiting" : "idle", activityLabel: count ? label : "", controlLabel: "",
    detail: count ? `Example Studio · ${label}` : "Example Studio", question: count > 0, changedAt: Date.now() - 4 * 60_000, selected: true,
  } as unknown as AgentNavModel;
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={offline ? "Yhteys poikki" : status.connected}
      connectionTone={offline ? "danger" : "success"}
      filterValue=""
      resultSummary="1"
      listState="ready"
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={<NowSections yours={count ? [row] : []} running={[]} quiet={<p className="kv-quiet">Hiljaiset: Uutiskirje, Asiakaskysely</p>} />}
    >
      {["Example Studio", "Asiakkaat"].map((n) => <WorkspaceNavRow key={n} name={n} href={`/workspaces/${n}`} />)}
    </WorkspaceRail>
  );
}

/* ---------- The review page ---------- */

const THEMES = [["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]] as const;

function Product({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter initialEntries={["/c/yllapito"]}>
      <StatusBellProvider items={[]}>
        <ProcessProvider id="yllapito" csrf="prototype" onLogin={noop} onStatusEvent={() => noop}>{children}</ProcessProvider>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

/** Loaded when scrolled to, so the reply arrives while someone is looking. */
function Phone({ v, s, theme, label }: Frame & { label: string }) {
  const ref = useRef<HTMLElement>(null);
  const [first, setFirst] = useState<string>();
  useEffect(() => {
    const o = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      setFirst((x) => x ?? theme);
      o.disconnect();
    }, { threshold: 0.25 });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => frame.current?.contentWindow?.postMessage({ kvTheme: theme }, "*"), [theme]);
  return (
    <figure ref={ref}>
      <figcaption>{label}</figcaption>
      {first ? <iframe ref={frame} title={`Puhelin: ${label}`} name={JSON.stringify({ kvFrame: { v, s, theme: first } })} srcDoc={PAGE} /> : <div className="kv-phone-wait" />}
    </figure>
  );
}

function App({ v }: { v: number }) {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [scene, setScene] = useState<{ s: Scenario; run: number }>({ s: "first", run: 0 });
  const [nudge, setNudge] = useState(0);
  const lab = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = lab.current;
    if (!el) return;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const push = SCENARIOS.find((s) => s.id === scene.s)?.nudge;
  return (
    <>
      <div className="lab" ref={lab} role="group" aria-label="Kokeilu">
        <ol className="lab-lines">
          {lines.map((line, i) => (
            <li key={line} aria-current={i === v || undefined}><b>{names[i]}</b> {line}</li>
          ))}
        </ol>
        <div className="lab-row">
          <span className="lab-l">Tilanne</span>
          {SCENARIOS.map((s) => (
            <button key={s.id} id={`s-${s.id}`} type="button" aria-pressed={scene.s === s.id} onClick={() => setScene((x) => ({ s: s.id, run: x.run + 1 }))}>{s.label}</button>
          ))}
        </div>
        <div className="lab-row">
          <span className="lab-l">Ohjaus</span>
          <button id="nudge" type="button" disabled={!push} onClick={() => setNudge((n) => n + 1)}>{push ?? "Agentti vastaa nyt"}</button>
          <span className="lab-sep" />
          {THEMES.map(([t, l]) => (
            <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>
          ))}
        </div>
      </div>
      <Product><Scene v={v} scenario={scene.s} run={scene.run} nudge={nudge} /></Product>
      <section className="kv-phones" aria-label="Sama suunta puhelimessa">
        <h2>{names[v]} puhelimessa</h2>
        <div>
          <Phone v={v} s="first" theme={theme} label="Ensimmäinen kysymys" />
          <Phone v={v} s="three" theme={theme} label="Kolme kysymystä" />
          <Phone v={v} s="changed" theme={theme} label="Vastaus saapuu ja suositus vaihtuu" />
        </div>
      </section>
    </>
  );
}

// Host stand-in: only what the production provider asks for.
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  if (path.endsWith("/processes"))
    return new Response(JSON.stringify({ schema_version: 1, owner_generation: "og-proto", availability: "available", unavailable_reason: null, processes: [], interrupted: [] }), { headers: { "content-type": "application/json" } });
  return new Response("", { status: 404 });
};

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
if (FRAME) {
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.classList.add("kv-frame");
  window.addEventListener("message", (e) => {
    const next = e.data?.kvTheme;
    if (e.source === window.parent && THEMES.some(([t]) => t === next)) document.documentElement.dataset.theme = next;
  });
  root.render(<Product><Scene v={FRAME.v} scenario={FRAME.s} run={0} nudge={0} /></Product>);
} else {
  document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
  const stage = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === "" ? null : view));
    },
  };
  let revision = 0;
  const variants = names.map((_, v) => () => <App key={++revision} v={v} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML =
    '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
    names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
  document.body.append(picker);
  new Function("stage", "variants", "history", pickerSource)(stage, variants, {
    replaceState(...args: Parameters<History["replaceState"]>) {
      try {
        history.replaceState(...args);
      } catch {
        /* Opaque preview frame. */
      }
    },
  });
}
