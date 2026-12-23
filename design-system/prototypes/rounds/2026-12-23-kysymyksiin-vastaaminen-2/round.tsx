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
import { ControlButton } from "../../../../web/src/components/ControlElements";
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
import { Surface as SurfaceBox } from "../../../../web/src/components/Surface";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import { type Q, QUESTIONS } from "./questions";
import "./round.css";

// proto-open-question-answers, round 2, on round 1's Paneeli. The axis is
// where a question's explanation opens:
// 1 Kortti: inside the card, in place.
// 2 Sivu: the panel turns to the question's own page, with a way back.
// 3 Vieressä: a wide reading pane over the conversation, beside the list.
// 4 Keskustelu: at the end of the conversation; the ordinary message field
//   asks the clarification.
// Everywhere: an option carries its effect line, Kysy selvennystä sends the
// person's question to the agent, the reply appears where the explanation is,
// and the open question stays open until it is answered.

export const title = "Avoimen kysymyksen selitys · missä Lisätietoa aukeaa";
export const check = {
  ready: ".kv-app",
  clicks: [
    ["[data-testid=clarify-sharing]", "[data-testid=ask-sharing]", "[data-testid=clarify-sharing]", "[data-testid=more-sharing]", "#s-short", "[data-testid=own-prototypes]", "[data-testid=opt-prototypes-0]", "#s-clarify", "[data-testid=clarify-microsoft]", "[data-testid=opt-microsoft-1]", "#s-free", "#s-list"],
    ["[data-testid=clarify-sharing]", "[data-testid=ask-sharing]", "[data-testid=clarify-sharing]", "[data-testid=close-reading]", "[data-testid=clarify-release]", "[data-testid=ask-release]", "[data-testid=close-reading]", "[data-testid=arrived-release]", "[data-testid=opt-release-0]", "#s-short", "#s-clarify", "[data-testid=clarify-microsoft]", "#s-free", "#s-list"],
    ["[data-testid=clarify-sharing]", "[data-testid=ask-sharing]", "[data-testid=clarify-sharing]", "[data-testid=opt-sharing-0]", "[data-testid=more-release]", "[data-testid=close-reading]", "#s-short", "#s-clarify", "[data-testid=clarify-microsoft]", "#s-free", "#s-list"],
    ["[data-testid=clarify-sharing]", "[data-testid=send]", "[data-testid=clarify-sharing]", "[data-testid=opt-sharing-0]", "[data-testid=more-release]", "[data-testid=close-reading]", "#s-short", "#s-clarify", "[data-testid=clarify-microsoft]", "#s-free", "#s-list"],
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
const names = ["1 Kortti", "2 Sivu", "3 Vieressä", "4 Keskustelu"];
const lines = [
  "Selitys aukeaa kortin sisään, ja muut kysymykset siirtyvät alemmas.",
  "Paneeli kääntyy kysymyksen omaksi sivuksi. Vastausnapit ovat selityksen lopussa, ja nuoli vie takaisin listaan. (Suositus)",
  "Leveä lukunäkymä aukeaa keskustelun päälle. Lista ja napit pysyvät vieressä.",
  "Selitys aukeaa keskustelun loppuun, ja selvennystä kysytään tavallisesta viestikentästä.",
];

type Scenario = "long" | "short" | "clarify" | "free" | "list";
const SCENARIOS: { id: Scenario; label: string; read?: string }[] = [
  { id: "long", label: "Pitkä selitys", read: "sharing" },
  { id: "short", label: "Lyhyt selitys", read: "prototypes" },
  { id: "clarify", label: "Selvennys saapuu", read: "microsoft" },
  { id: "free", label: "Vain oma vastaus", read: "keys" },
  { id: "list", label: "Pelkkä lista" },
];
const REPLY_MS = 2600;
const byId = (id?: string) => QUESTIONS.find((q) => q.id === id);

/** `clar` marks a clarification: the question it belongs to. */
type Entry = { id: string; who: "you" | "pi"; time: string; text: string; quote?: string; clar?: string };
const OPENING: Entry[] = [
  { id: "u1", who: "you", time: "9.12", text: "Käy avoimet työt läpi ja vie eteenpäin kaikki, mihin et tarvitse minua." },
  { id: "a1", who: "pi", time: "9.58", text: "Kävin työt läpi. Kolme korjausta on valmiina ja testattu, ja kaksi on vielä työn alla.\n\nOsa töistä odottaa päätöstäsi. Kirjasin ne avoimiksi kysymyksiksi, ja jatkan sillä aikaa muita töitä." },
];

/** Scrolls only the piece's own scroller; scrollIntoView would also move the
 * review page around the app. */
function reveal(el: Element | null | undefined, where: "start" | "end") {
  let box = el?.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) {
    if (box.classList.contains("kv-app")) return;
    box = box.parentElement;
  }
  if (!el || !box) return;
  const a = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  if (where === "start") box.scrollTop += a.top - b.top - 12;
  else if (a.bottom > b.bottom - 12) box.scrollTop += Math.min(a.bottom - b.bottom + 12, a.top - b.top - 12);
}

/* ---------- Pieces every direction shares ---------- */

type Kit = {
  answer: (q: Q, text: string, reply?: string) => void;
  clarify: (q: Q, text: string) => void;
  drafts: Record<string, string>;
  setDraft: (key: string, text: string) => void;
  thread: (id: string) => Entry[];
  pending: string[];
  arrived: string[];
  /** Whose clarification field is open. */
  asking?: string;
  setAsking: (id?: string) => void;
};

function Field({ label, id, draft, onDraft, onSend, onCancel, focus, placeholder, send }: { label: string; id: string; draft: string; onDraft: (s: string) => void; onSend: () => void; onCancel?: () => void; focus?: boolean; placeholder: string; send: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focus) return;
    ref.current?.querySelector("textarea")?.focus({ preventScroll: true });
    reveal(ref.current, "end");
  }, [focus]);
  return (
    <div className="kv-field" ref={ref}>
      <TextArea label={label} rows={2} value={draft} onChange={onDraft} onCommit={onSend} placeholder={placeholder} />
      <div className="kv-field-foot">
        {onCancel ? <ControlButton size="row" variant="quiet" onPress={onCancel}>Peru</ControlButton> : null}
        <ControlButton size="row" variant="primary" isDisabled={!draft.trim()} data-testid={id} onPress={onSend}>{send}</ControlButton>
      </div>
    </div>
  );
}

/** One press answers; the line beneath says what the answer does. */
function Answers({ q, kit }: { q: Q; kit: Kit }) {
  const free = !q.options.length;
  const [own, setOwn] = useState(false);
  const draft = kit.drafts[q.id] ?? "";
  return (
    <div className="kv-answers" role="group" aria-label="Vastaa">
      {q.options.map((o, i) => (
        <button key={o.label} type="button" className="kv-choice" data-recommended={q.recommended === i || undefined} data-testid={`opt-${q.id}-${i}`} onClick={() => kit.answer(q, o.label, o.reply)}>
          <span className="kv-choice-label">{o.label}{q.recommended === i ? <span className="kv-rec">Suositus</span> : null}</span>
          <span className="kv-choice-effect">{o.effect}</span>
        </button>
      ))}
      {free || own ? (
        <Field label="Oma vastaus" id={`send-${q.id}`} send="Lähetä vastaus" placeholder="Kirjoita omin sanoin" focus={own} draft={draft} onDraft={(s) => kit.setDraft(q.id, s)} onSend={() => draft.trim() && kit.answer(q, draft)} onCancel={free ? undefined : () => setOwn(false)} />
      ) : (
        <ControlButton size="row" variant="quiet" className="kv-own" data-testid={`own-${q.id}`} onPress={() => setOwn(true)}><Icon name="pencil" /> Oma vastaus</ControlButton>
      )}
    </div>
  );
}

function ClarifyButton({ q, kit, onPress }: { q: Q; kit: Kit; onPress: () => void }) {
  const waiting = kit.pending.includes(q.id);
  return (
    <ControlButton size="row" variant="secondary" data-testid={`clarify-${q.id}`} isDisabled={waiting} onPress={onPress}>
      <Icon name="question" /> Kysy selvennystä
    </ControlButton>
  );
}

/** The explanation, what has been asked about it, and the way to ask. */
function Explanation({ q, kit }: { q: Q; kit: Kit }) {
  const thread = kit.thread(q.id);
  const waiting = kit.pending.includes(q.id);
  const key = `ask-${q.id}`;
  const draft = kit.drafts[key] ?? "";
  const latest = useRef<HTMLDivElement>(null);
  const asked = thread.filter((e) => e.who === "you").length;
  const seen = useRef(asked);
  useEffect(() => {
    if (asked > seen.current) reveal(latest.current, "end");
    seen.current = asked;
  }, [asked]);
  return (
    <div className="kv-explanation">
      <div className="kv-prose"><Markdown text={q.details} /></div>
      {thread.length ? (
        <div className="kv-thread" ref={latest} role="log" aria-label="Selvennykset">
          {thread.map((e) => (
            <div key={e.id} className="kv-turn" data-who={e.who}>
              <span className="kv-who">{e.who === "you" ? "Kysyit" : "Agentti vastasi"}</span>
              {e.who === "you" ? <p>{e.text}</p> : <div className="kv-prose"><Markdown text={e.text} /></div>}
            </div>
          ))}
          {waiting ? <p className="kv-wait">Lähetetty agentille. Vastaus tulee tähän.</p> : null}
          <p className="kv-still">Kysymys on yhä auki. Se sulkeutuu vasta, kun vastaat siihen.</p>
        </div>
      ) : null}
      {kit.asking === q.id ? (
        <Field label="Mitä haluat tietää?" id={key} send="Kysy agentilta" placeholder="Esimerkiksi: mitä tämä tarkoittaa minulle?" focus draft={draft} onDraft={(s) => kit.setDraft(key, s)} onSend={() => draft.trim() && kit.clarify(q, draft)} onCancel={() => kit.setAsking(undefined)} />
      ) : (
        <div><ClarifyButton q={q} kit={kit} onPress={() => kit.setAsking(q.id)} /></div>
      )}
    </div>
  );
}

function Receipt({ last }: { last?: { question: string; answer: string } }) {
  return (
    <p className="kv-receipt" role="status" hidden={!last}>
      {last ? <><Icon name="check" /><span>Vastasit: <b>{last.answer}</b> <span className="kv-receipt-q">{last.question}</span></span></> : null}
    </p>
  );
}

/** A question in the panel's list. `inside` puts the explanation in the card
 * (1); elsewhere Lisätietoa opens it in the direction's own place. */
function Card({ q, kit, inside, current, onMore, onClarify }: { q: Q; kit: Kit; inside: boolean; current: boolean; onMore: () => void; onClarify: () => void }) {
  const waiting = kit.pending.includes(q.id);
  const arrived = kit.arrived.includes(q.id);
  return (
    <li className="ah-question-item kv-card" data-q={q.id} data-current={(current && !inside) || undefined}>
      <h3>{q.text}</h3>
      <div className="kv-links">
        <ControlButton size="row" variant="secondary" data-testid={`more-${q.id}`} aria-expanded={current} onPress={onMore}>
          <Icon name="info" /> {current ? "Piilota lisätieto" : "Lisätietoa"}
        </ControlButton>
        {current ? null : <ClarifyButton q={q} kit={kit} onPress={onClarify} />}
      </div>
      {current ? null : waiting ? <p className="kv-wait">Selvennys kysytty. Agentti ei ole vielä vastannut.</p> : arrived ? (
        <button type="button" className="kv-arrived" data-testid={`arrived-${q.id}`} onClick={onMore}><Icon name="reply" /> Agentti vastasi selvennykseesi. Lue vastaus</button>
      ) : null}
      {inside && current ? <Explanation q={q} kit={kit} /> : null}
      <Answers q={q} kit={kit} />
    </li>
  );
}

/** Heading, explanation and, when nothing beside it answers, the buttons. */
function Reading({ q, kit, answers }: { q: Q; kit: Kit; answers: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The phones open by themselves; a frame nobody has touched may not focus.
    if (!kit.asking && navigator.userActivation?.hasBeenActive !== false) heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="kv-reading" data-testid="reading">
      <article>
        <h2 ref={heading} tabIndex={-1}>{q.text}</h2>
        <Explanation q={q} kit={kit} />
        {answers ? <div className="kv-end"><h3>Vastauksesi</h3><Answers q={q} kit={kit} /></div> : null}
      </article>
    </div>
  );
}

/* ---------- The conversation ---------- */

type World = {
  s: Scenario;
  open: boolean;
  read?: string;
  asking?: string;
  done: string[];
  extra: Entry[];
  draft: string;
  drafts: Record<string, string>;
  pending: string[];
  arrived: string[];
  last?: { question: string; answer: string };
};
const prefilled = () => Object.fromEntries(QUESTIONS.map((q) => [`ask-${q.id}`, q.ask]));
const asks = (q: Q, text: string, n: number): Entry => ({ id: `c${n}`, who: "you", time: "10.02", text, quote: q.text, clar: q.id });
function fresh(s: Scenario): World {
  const read = SCENARIOS.find((x) => x.id === s)!.read;
  const w: World = { s, open: true, read, done: [], extra: [], draft: "", drafts: prefilled(), pending: [], arrived: [] };
  if (s !== "clarify" || !read) return w;
  const q = byId(read)!;
  return { ...w, extra: [asks(q, q.ask, 0)], pending: [read], drafts: { ...w.drafts, [`ask-${read}`]: "" } };
}

function Scene({ v, scenario, run }: { v: number; scenario: Scenario; run: number }) {
  const [w, setW] = useState<World>(() => fresh(scenario));
  const [width, setWidth] = useState(480);
  const [expanded, setExpanded] = useState(false);
  const [room, setRoom] = useState(() => window.innerWidth);
  const narrow = room < 680;
  const streamRef = useRef<HTMLElement>(null);
  const app = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  const questions = QUESTIONS.filter((q) => !w.done.includes(q.id));
  const reading = questions.find((q) => q.id === w.read);

  const inCard = v === 0;
  const onPage = !!reading && (v === 1 || (v === 2 && narrow));
  const beside = !!reading && v === 2 && !narrow && w.open;
  const inTalk = !!reading && v === 3 && w.open;
  const panelOpen = w.open && !(inTalk && narrow);

  const started = useRef(run);
  useEffect(() => {
    if (started.current === run) return;
    started.current = run;
    setExpanded(false);
    listScroll.current = 0;
    setW(fresh(scenario));
  }, [run, scenario]);

  // The agent's reply to a clarification.
  const timers = useRef<number[]>([]);
  const replyLater = (q: Q, scripted: boolean) => {
    timers.current.push(window.setTimeout(() => setW((x) => ({
      ...x,
      pending: x.pending.filter((id) => id !== q.id),
      arrived: x.read === q.id && x.open ? x.arrived : [...x.arrived, q.id],
      extra: [...x.extra, { id: `r${x.extra.length}`, who: "pi", time: "10.03", clar: q.id, text: scripted ? q.clarified : "Tämä on prototyypin paikkateksti. Oikea agentti vastaisi tähän kysymykseesi." }],
    })), REPLY_MS));
  };
  useEffect(() => {
    if (scenario === "clarify") replyLater(byId("microsoft")!, true);
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [run]);

  const list = () => app.current?.querySelector<HTMLElement>(".kv-list");
  // Opening: the opened card, or its explanation, starts at the top.
  useLayoutEffect(() => {
    const box = list();
    if (box) {
      const card = w.read && !onPage ? box.querySelector(`[data-q="${w.read}"]`) : null;
      if (card) reveal(card, "start");
      else box.scrollTop = listScroll.current;
    }
  }, [w.s, w.read, onPage, panelOpen, run]);
  useLayoutEffect(() => {
    const el = streamRef.current;
    if (!el) return;
    const place = () => {
      const top = inTalk && !w.extra.some((e) => e.clar === w.read) ? el.querySelector(".kv-talk") : null;
      if (top) reveal(top, "start");
      else el.scrollTop = el.scrollHeight;
    };
    place();
    const o = new ResizeObserver(place);
    o.observe(el);
    const stop = () => o.disconnect();
    const events = ["wheel", "touchstart", "pointerdown"];
    for (const e of events) el.addEventListener(e, stop, { once: true });
    return () => { stop(); for (const e of events) el.removeEventListener(e, stop); };
  }, [w.s, w.extra.length, w.read, panelOpen]);

  const focusLater = (selector: string) => requestAnimationFrame(() => app.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));
  // The next question can take the answered one's place, so the second press
  // of a double-click, on the same spot, must neither answer it nor open it.
  const settling = useRef<number | undefined>(undefined);
  const pressed = useRef({ x: 0, y: 0, again: false });
  const notePress = (e: PointerEvent) => {
    const { x, y } = pressed.current;
    pressed.current = { x: e.clientX, y: e.clientY, again: Math.hypot(e.clientX - x, e.clientY - y) < 6 };
  };
  const openReading = (q: Q, asking: boolean) => {
    if (settling.current && pressed.current.again) return;
    if (!onPage) listScroll.current = list()?.scrollTop ?? 0;
    setExpanded(false);
    setW((x) => ({
      ...x, open: true, read: q.id, last: undefined,
      asking: asking ? q.id : undefined,
      arrived: x.arrived.filter((id) => id !== q.id),
      draft: v === 3 && asking && !x.draft ? x.drafts[`ask-${q.id}`] ?? "" : x.draft,
    }));
    if (v === 3 && asking) focusLater(".ah-composer textarea");
  };
  const leaveReading = () => {
    const id = w.read;
    setW((x) => ({ ...x, read: undefined, asking: undefined }));
    focusLater(`[data-testid=more-${id}]`);
  };
  const closeAll = () => {
    setW((x) => ({ ...x, open: false, asking: undefined }));
    focusLater("[data-testid=open-questions-notice]");
  };

  const answer = (q: Q, text: string, reply?: string) => {
    if (settling.current) return;
    settling.current = window.setTimeout(() => { settling.current = undefined; }, 400);
    setW((x) => {
      if (x.done.includes(q.id)) return x;
      const n = x.extra.length;
      const body = text.trim();
      return {
        ...x,
        done: [...x.done, q.id],
        open: x.open && questions.length > 1,
        read: x.read === q.id ? undefined : x.read,
        asking: undefined,
        last: { question: q.text, answer: body },
        extra: [
          ...x.extra,
          { id: `y${n}`, who: "you", time: "10.04", text: body, quote: q.text },
          { id: `p${n}`, who: "pi", time: "10.04", text: reply ?? "Selvä, kirjasin vastauksesi ja jatkan työtä sen mukaan." },
        ],
      };
    });
  };
  const clarify = (q: Q, text: string) => {
    if (w.pending.includes(q.id)) return;
    const body = text.trim();
    setW((x) => ({ ...x, asking: undefined, draft: v === 3 ? "" : x.draft, drafts: { ...x.drafts, [`ask-${q.id}`]: "" }, pending: [...x.pending, q.id], extra: [...x.extra, asks(q, body, x.extra.length)] }));
    replyLater(q, body === q.ask);
  };
  const kit: Kit = {
    answer, clarify,
    drafts: w.drafts,
    setDraft: (key, text) => setW((x) => ({ ...x, drafts: { ...x.drafts, [key]: text } })),
    thread: (id) => w.extra.filter((e) => e.clar === id),
    pending: w.pending, arrived: w.arrived, asking: w.asking,
    setAsking: (id) => {
      const q = byId(id);
      if (q && v === 3) openReading(q, true);
      else setW((x) => ({ ...x, asking: id }));
    },
  };
  const askingInField = v === 3 ? questions.find((q) => q.id === w.asking) : undefined;
  const send = (text?: string) => {
    const body = (text ?? w.draft).trim();
    if (!body) return;
    if (askingInField) return clarify(askingInField, body);
    setW((x) => ({ ...x, draft: "", extra: [...x.extra, { id: `y${x.extra.length}`, who: "you", time: "10.04", text: body }, { id: `p${x.extra.length}`, who: "pi", time: "10.04", text: "Selvä." }] }));
  };

  const message = (e: Entry) => ({
    id: `${run}-${e.id}`,
    kind: e.who === "you" ? "user" : "assistant",
    content: e.who === "you" ? (
      <UserMessage
        sourceText={e.text}
        time={e.time}
        onCopy={noop}
        quote={e.quote ? (
          <div className="ah-reply-sent">
            <span className="ah-reply-quote-head"><Icon name="reply" /><span>{e.clar ? "Pyysit selvennystä" : "Agentin kysymys"}</span></span>
            <span className="ah-reply-body">{e.quote}</span>
          </div>
        ) : undefined}
      />
    ) : (
      <AssistantMessage time={e.time} streamState="complete" onCopy={noop}><Markdown text={e.text} /></AssistantMessage>
    ),
  });
  const own = inTalk ? w.extra.filter((e) => e.clar === reading.id) : [];
  const items = [
    ...[...OPENING, ...w.extra.filter((e) => !own.includes(e))].map(message),
    ...(inTalk ? [
      { id: `${run}-talk-${reading.id}`, kind: "assistant", content: (
        <SurfaceBox level="card" className="kv-talk" data-testid="reading" role="region" aria-label="Lisätietoa">
          <header>
            <h3>{reading.text}</h3>
            <ControlButton size="row" variant="quiet" presentation="icon" aria-label="Piilota lisätieto" data-testid="close-reading" onPress={leaveReading}><Icon name="cross" /></ControlButton>
          </header>
          <div className="kv-prose"><Markdown text={reading.details} /></div>
        </SurfaceBox>
      ) },
      ...own.map(message),
      { id: `${run}-foot-${reading.id}`, kind: "assistant", content: (
        <div className="kv-talk-foot">
          {w.pending.includes(reading.id) ? <p className="kv-wait">Lähetetty agentille. Vastaus tulee tähän.</p> : null}
          {own.length ? <p className="kv-still">Kysymys on yhä auki. Se sulkeutuu vasta, kun vastaat siihen.</p> : null}
          <div><ClarifyButton q={reading} kit={kit} onPress={() => openReading(reading, true)} /></div>
          {narrow ? <Answers key={reading.id} q={reading} kit={kit} /> : null}
        </div>
      ) },
    ] : []),
  ];

  const fieldQuote = askingInField ? (
    <SurfaceBox level="sunken" pad="row" className="ah-reply-quote" data-testid="composer-quote" role="group" aria-label="Kysyt selvennystä">
      <div className="ah-reply-quote-head">
        <Icon name="question" />
        <span>Kysyt selvennystä</span>
        <span className="ah-reply-quote-tools">
          <ControlButton aria-label="Poista lainaus" variant="quiet" size="row" presentation="messageIcon" onPress={() => setW((x) => ({ ...x, asking: undefined }))}><Icon name="cross" /></ControlButton>
        </span>
      </div>
      <span className="ah-reply-body">{askingInField.text}</span>
    </SurfaceBox>
  ) : undefined;

  const panel = panelOpen ? (
    <section className="ah-view-pane" aria-label="Avoimet kysymykset" data-testid="questions-panel" onKeyDown={(e) => {
      if (e.key !== "Escape") return;
      if (w.asking) setW((x) => ({ ...x, asking: undefined }));
      else if (reading) leaveReading();
      else closeAll();
    }}>
      <ViewHeader
        kind="view"
        mark={onPage ? <ControlButton size="row" variant="secondary" data-testid="close-reading" aria-label="Takaisin kysymyslistaan" onPress={leaveReading}><Icon name="back" /> Lista</ControlButton> : undefined}
        title={onPage ? "Avoin kysymys" : "Avoimet kysymykset"}
        facts={`Ylläpito · ${questions.length} auki`}
        expanded={expanded}
        onToggleExpanded={() => setExpanded(!expanded)}
        onClose={closeAll}
      />
      {onPage ? <Reading key={reading.id} q={reading} kit={kit} answers /> : (
        <>
          <Receipt last={w.last} />
          <div className="ah-question-panel-body kv-list">
            <ul className="ah-question-list">
              {questions.map((q) => (
                <Card key={q.id} q={q} kit={kit} inside={inCard} current={w.read === q.id} onMore={() => (w.read === q.id ? leaveReading() : openReading(q, false))} onClarify={() => openReading(q, true)} />
              ))}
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
  const working = w.pending.length > 0;

  return (
    <div className="kv-app" data-v={v + 1} ref={app} onPointerDownCapture={notePress}>
      <AppShell
        mobileTitle="Ylläpito"
        rail={<Rail count={questions.length} />}
        main={
          <ViewSplit open={panelOpen} expanded={expanded} width={width} min={360} max={760} panel={panel} residentBar={panelOpen && !onPage ? resident : undefined} onMeasure={setRoom} measureWhenClosed onResize={(n) => setWidth(Math.min(760, Math.max(360, n)))} onReset={() => setWidth(480)} onShowConversation={() => setExpanded(false)}>
            <div className="kv-talk-side" inert={beside}>
              <ConversationFrame>
                <AgentHeader
                  title="Ylläpito"
                  activityLabel={working ? "Työskentelee" : questions.length ? "Odottaa vastaustasi" : "Valmis"}
                  activityKind={working ? "working" : "neutral"}
                  activityAnimated={working}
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
                      selectedWorkingMode="steer"
                      onModeChange={noop}
                      onSendNow={send}
                      onSteer={send}
                      onFollowUp={send}
                      fieldQuote={fieldQuote}
                      beforeField={
                        <OpenQuestionsNotice
                          questions={questions.map((q) => ({ id: q.id, text: q.text, source: "agent" }))}
                          pressed={panelOpen}
                          onToggle={() => (panelOpen ? closeAll() : setW((x) => ({ ...x, open: true, read: undefined, asking: undefined, last: undefined })))}
                        />
                      }
                    />
                  </div>
                </div>
              </ConversationFrame>
            </div>
            {beside ? (
              <div className="kv-over" onClick={(e) => { if (e.target === e.currentTarget) leaveReading(); }} onKeyDown={(e) => {
                if (e.key !== "Escape") return;
                if (w.asking) setW((x) => ({ ...x, asking: undefined }));
                else leaveReading();
              }}>
                <section className="kv-sheet" aria-label="Lisätietoa">
                  <header>
                    <span>Lisätietoa</span>
                    <ControlButton size="row" variant="quiet" presentation="icon" aria-label="Sulje lisätieto" data-testid="close-reading" onPress={leaveReading}><Icon name="cross" /></ControlButton>
                  </header>
                  <Reading key={reading.id} q={reading} kit={kit} answers={false} />
                </section>
              </div>
            ) : null}
          </ViewSplit>
        }
      />
    </div>
  );
}

function Rail({ count }: { count: number }) {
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
      connectionLabel={status.connected}
      connectionTone="success"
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

/* ---------- The page ---------- */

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
  const [scene, setScene] = useState<{ s: Scenario; run: number }>({ s: "long", run: 0 });
  const lab = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = lab.current;
    if (!el) return;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`));
    o.observe(el);
    return () => o.disconnect();
  }, []);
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
          <span className="lab-sep" />
          {THEMES.map(([t, l]) => (
            <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>
          ))}
        </div>
      </div>
      <Product><Scene v={v} scenario={scene.s} run={scene.run} /></Product>
      <section className="kv-phones" aria-label="Sama suunta puhelimessa">
        <h2>{names[v]} puhelimessa</h2>
        <div>
          <Phone v={v} s="short" theme={theme} label="Lyhyt selitys" />
          <Phone v={v} s="long" theme={theme} label="Pitkä selitys" />
          <Phone v={v} s="clarify" theme={theme} label="Agentin vastaus selvennykseen saapuu" />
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
  root.render(<Product><Scene v={FRAME.v} scenario={FRAME.s} run={0} /></Product>);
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
