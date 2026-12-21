import React, { type ReactNode, useLayoutEffect, useRef, useState } from "react";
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
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import { AccountShelf } from "../../../../web/src/components/Account";
import { BackgroundStrip, type WorkerAsk } from "../../../../web/src/components/BackgroundStrip";
import { AssistantMessage, ConversationTimeline, ToolGroup, ToolRow, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OpenQuestionsList, OpenQuestionsNotice, type PanelQuestion } from "../../../../web/src/components/OpenQuestions";
import { ProcessProvider } from "../../../../web/src/components/ProcessTray";
import { SpinoffContext } from "../../../../web/src/components/Spinoffs";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { Composer } from "../../../../web/src/components/composer/Composer";
import type { Spinoff } from "../../../../web/src/app/spinoffs";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import "./round.css";

// worker-asks-parent, round 1: what the person sees, in the parent
// conversation, of the questions its workers ask the main agent
// (taskfleet node ask / run answer / run escalate). Binding: the worker
// never talks to the person, nothing about the question is answered from
// the Workers panel, and the person answers only the main agent, through
// the open-questions list that already exists above the composer.
//
// The axis is how much of the worker/agent exchange the transcript shows:
// 1 Hiljainen: nothing of its own; the agent's words, its folded work and
//   the open-questions notice are all there is.
// 2 Rivi: one compact row per question, at the time it was asked, whose end
//   says how it was settled.
// 3 Polku: one card per worker that collects all its questions, placed where
//   the worker last asked.
//
// Production: AppShell, WorkspaceRail, NowSections, AgentHeader,
// ConversationTimeline (with its since-away divider), UserMessage,
// AssistantMessage, ToolGroup/ToolRow, Composer, BackgroundStrip,
// OpenQuestionsNotice/OpenQuestionsList, ViewSplit, ViewHeader.
// Round-own: the question row, the worker card and the composer quote head.

export const title = "Workerin kysymykset · mitä pääkeskustelussa näkyy";
export const check = {
  ready: "[data-testid=send]",
  clicks: [
    ["#s-a", "#s-b", "[data-testid=open-questions-notice]", "[data-testid=open-question-reply]", "[data-testid=send]", "#s-c", "#s-d", "#s-e", "[data-testid=open-questions-notice]", "#s-a"],
    ["#s-a", "#wq-k1", "#s-b", "#wq-p1", "[data-testid=open-questions-notice]", "[data-testid=open-question-reply]", "[data-testid=send]", "#s-c", "#wq-l1", "#s-d", "#s-e", "#s-a"],
    ["#s-a", "#wt-kaannos-tarkistus", "#s-b", "[data-testid=open-questions-notice]", "[data-testid=open-question-reply]", "[data-testid=send]", "#s-c", "#s-d", "#wt-kaannos-tarkistus", "#s-e", "#wt-linkkitarkistus", "#s-a"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Hiljainen", "2 Rivi", "3 Polku"];
const axes = [
  "Workerien kysymyksistä ei näy mitään omaa. Näkyvissä on vain Pi:n oma teksti, sen kokoon taitettu työ ja kentän yllä oleva avoin kysymys silloin, kun Pi kysyy sinulta.",
  "Jokaisesta kysymyksestä tulee keskusteluun yksi tiivis rivi kysymyksen hetkellä. Rivin lopussa lukee, miten se ratkesi: Pi vastasi, Pi kysyi sinulta, sinä päätit tai worker jatkoi oletuksella. Rivin saa auki.",
  "Jokaisella workerilla on yksi kortti, joka kokoaa kaikki sen kysymykset ja vastaukset. Kortti on siinä kohdassa, jossa worker viimeksi kysyi. Kiinni ollessaan kortti näyttää yhteenvedon.",
];

/* ---------- Fictional content: Example Studio ---------- */

type Worker = "kaannos-tarkistus" | "kuvat-pakkaus" | "linkkitarkistus";
const WORKERS: Worker[] = ["kaannos-tarkistus", "kuvat-pakkaus", "linkkitarkistus"];

type Outcome = "agent" | "escalated" | "person" | "timeout";
type Ask = {
  id: string;
  worker: Worker;
  time: string;
  question: string;
  fallback: string;
  deadline: string;
  outcome: Outcome;
  answer?: string;
  settled?: string;
  /** What the person writes when they answer the agent's relay. */
  reply?: string;
  /** The agent's open question that carries an escalated ask. */
  relay?: string;
  options?: string[];
};

type Entry =
  | { kind: "you"; id: string; time: string; text: string; quote?: string }
  | { kind: "pi"; id: string; time: string; text: string }
  | { kind: "work"; id: string; cmds: string[] }
  | { kind: "ask"; id: string; ask: Ask };

const ASKS: Record<string, Ask> = {
  k1: {
    id: "k1", worker: "kaannos-tarkistus", time: "10.21",
    question: "Kirjoitetaanko ohjeeseen ”sivutyö” vai ”spinoff”?",
    fallback: "”spinoff”, koska sana on jo käyttöliittymässä", deadline: "10.51",
    outcome: "agent", answer: "spinoff – sana on jo käyttöliittymän teksteissä", settled: "10.21",
  },
  k3: {
    id: "k3", worker: "kaannos-tarkistus", time: "10.41",
    question: "Käännetäänkö tuotenimi ”Example Studio Cloud”?",
    fallback: "jätä tuotenimet englanniksi", deadline: "11.11",
    outcome: "agent", answer: "ei, tuotenimet pysyvät englanniksi", settled: "10.42",
  },
  p1: {
    id: "p1", worker: "kuvat-pakkaus", time: "10.26",
    question: "Saako alkuperäiset kuvat poistaa pakkauksen jälkeen? Ne vievät 12 Gt.",
    fallback: "säilytä alkuperäiset", deadline: "14.27",
    outcome: "escalated", settled: "10.27",
    relay: "Poistetaanko kevätkuvien alkuperäiset (12 Gt) pakkauksen jälkeen?",
    options: ["Poista", "Säilytä"],
    reply: "Poista. Varmuuskopio on jo arkistolevyllä.",
    answer: "poista, varmuuskopio on arkistolevyllä",
  },
  p2: {
    id: "p2", worker: "kuvat-pakkaus", time: "10.41",
    question: "WebP vai AVIF julkaisun kuville?",
    fallback: "WebP, laatu 82", deadline: "11.11",
    outcome: "agent", answer: "WebP, laatu 82 – sivuston CDN ei vielä tarjoa AVIFia", settled: "10.41",
  },
  l1: {
    id: "l1", worker: "linkkitarkistus", time: "10.33",
    question: "Kolme ulkoista linkkiä palauttaa 403. Poistetaanko ne julkaisusta?",
    fallback: "jätä linkit ja merkitse ne raporttiin", deadline: "11.03",
    outcome: "timeout", settled: "11.03",
  },
  l2: {
    id: "l2", worker: "linkkitarkistus", time: "10.42",
    question: "Hinnasto-sivu ohjaa vanhaan osoitteeseen. Korjaanko ohjauksen vai jätänkö sen kehittäjille?",
    fallback: "jätä ohjaus ja kirjaa se raporttiin", deadline: "14.42",
    outcome: "escalated", settled: "10.43",
    relay: "Korjaanko Hinnasto-sivun vanhan ohjauksen nyt, vai jätetäänkö se kehittäjille?",
    options: ["Korjaa nyt", "Jätä kehittäjille"],
    reply: "Korjaa nyt, se on yksi rivi.",
    answer: "korjaa nyt",
  },
};

const OPENING: Entry[] = [
  { kind: "you", id: "u1", time: "10.02", text: "Valmistele Example Studion kevätjulkaisu: käännösten tarkistus, kuvien pakkaus ja linkkien tarkistus. Aja ne workereina." },
  { kind: "pi", id: "a1", time: "10.04", text: "Käynnistin kolme workeria: `kaannos-tarkistus`, `kuvat-pakkaus` ja `linkkitarkistus`. Odotan niitä ja kerron, kun ne ovat valmiita." },
  { kind: "work", id: "w0", cmds: ["taskfleet run create --kind spinoff kaannos-tarkistus", "taskfleet run create --kind spinoff kuvat-pakkaus", "taskfleet run create --kind spinoff linkkitarkistus", "taskfleet run wait"] },
];

type Scenario = "a" | "b" | "c" | "d" | "e";
const SCENARIOS: { id: Scenario; label: string; hint: string }[] = [
  { id: "a", label: "Pi vastasi itse", hint: "Worker kysyy, Pi vastaa briefin perusteella eikä kysy sinulta" },
  { id: "b", label: "Pi kysyi sinulta", hint: "Vain sinä voit päättää: Pi siirtää kysymyksen sinulle (avoin kysymys kentän yllä)" },
  { id: "c", label: "Määräaika meni", hint: "Pi ei ollut käynnissä, joten worker jatkoi oletuksellaan" },
  { id: "d", label: "Monta kysyy", hint: "Kolme workeria kysyy saman minuutin aikana" },
  { id: "e", label: "Luet myöhemmin", hint: "Olit poissa 10.05–12.40, ja luet kaiken kerralla" },
];

function story(s: Scenario): Entry[] {
  const ask = (id: string): Entry => ({ kind: "ask", id: `ask-${id}`, ask: ASKS[id] });
  switch (s) {
    case "a":
      return [...OPENING, ask("k1"), { kind: "work", id: "w1", cmds: ["taskfleet run answer … --ask 7 --text \"spinoff\"", "taskfleet run wait"] }];
    case "b":
      return [
        ...OPENING, ask("p1"),
        { kind: "work", id: "w1", cmds: ["taskfleet run escalate … --ask 4 --extend 4h", "habitat question create …"] },
        { kind: "pi", id: "a2", time: "10.27", text: "`kuvat-pakkaus` kysyy, saako kevätkuvien alkuperäiset poistaa pakkauksen jälkeen. Ne vievät 12 Gt, eikä poistoa voi perua, joten en päätä sitä puolestasi.\n\nPoistetaanko alkuperäiset? Worker odottaa klo 14.27 asti ja säilyttää ne, jos vastausta ei tule." },
      ];
    case "c":
      return [
        ...OPENING, ask("l1"),
        { kind: "pi", id: "a2", time: "11.20", text: "`linkkitarkistus` on valmis. Se kysyi klo 10.33, poistetaanko kolme linkkiä, jotka palauttavat 403. En ollut silloin käynnissä, joten se jatkoi oletuksellaan: linkit jäivät julkaisuun ja ne on merkitty raporttiin.\n\nVoin poistaa ne nyt, jos haluat." },
        { kind: "work", id: "w1", cmds: ["taskfleet run show … --json", "taskfleet run wait"] },
      ];
    case "d":
      return [
        ...OPENING, ask("k1"), { kind: "work", id: "w1", cmds: ["taskfleet run answer … --ask 7 --text \"spinoff\"", "taskfleet run wait"] },
        ask("k3"), ask("p2"), ask("l2"),
        { kind: "work", id: "w2", cmds: ["taskfleet run answer … --ask 12 --text \"ei\"", "taskfleet run answer … --ask 9 --text \"WebP, laatu 82\"", "taskfleet run escalate … --ask 5 --extend 4h", "habitat question create …"] },
        { kind: "pi", id: "a2", time: "10.43", text: "Kolme workeria kysyi lähes yhtä aikaa. Kahteen vastasin itse: tuotenimet jäävät englanniksi ja kuvat tehdään WebP:nä.\n\nYksi tarvitsee sinut: `linkkitarkistus` huomasi, että Hinnasto-sivu ohjaa vanhaan osoitteeseen. Korjaanko ohjauksen nyt, vai jätetäänkö se kehittäjille?" },
      ];
    case "e":
      return [
        ...OPENING,
        ask("k1"), { kind: "work", id: "w1", cmds: ["taskfleet run answer … --ask 7 --text \"spinoff\"", "taskfleet run wait"] },
        ask("p1"), { kind: "work", id: "w2", cmds: ["taskfleet run escalate … --ask 4 --extend 4h", "habitat question create …"] },
        { kind: "pi", id: "a2", time: "10.27", text: "`kuvat-pakkaus` kysyy, saako kevätkuvien alkuperäiset poistaa pakkauksen jälkeen. Ne vievät 12 Gt, eikä poistoa voi perua, joten en päätä sitä puolestasi.\n\nPoistetaanko alkuperäiset? Worker odottaa klo 14.27 asti ja säilyttää ne, jos vastausta ei tule." },
        ask("l1"), ask("k3"), { kind: "work", id: "w3", cmds: ["taskfleet run answer … --ask 12 --text \"ei\"", "taskfleet run wait"] },
        { kind: "pi", id: "a3", time: "11.20", text: "`kaannos-tarkistus` ja `linkkitarkistus` ovat valmiita.\n\n- `linkkitarkistus` kysyi klo 10.33, poistetaanko kolme linkkiä, jotka palauttavat 403. En ollut silloin käynnissä, joten se jatkoi oletuksellaan: linkit jäivät julkaisuun ja ne on merkitty raporttiin.\n- `kuvat-pakkaus` odottaa yhä vastaustasi alkuperäisten poistamisesta, klo 14.27 asti." },
      ];
  }
}

/* ---------- The ask, three ways ---------- */

const outcomeOf = (a: Ask, answered: Set<string>): Outcome => (a.outcome === "escalated" && answered.has(a.id) ? "person" : a.outcome);

function OutcomeText({ a, o }: { a: Ask; o: Outcome }) {
  switch (o) {
    case "agent":
      return <><span className="wq-who">Pi vastasi</span> {a.answer}</>;
    case "escalated":
      return <><span className="wq-who">Pi kysyi sinulta</span> · odottaa {a.deadline} asti</>;
    case "person":
      return <><span className="wq-who">Sinä päätit</span> {a.answer}</>;
    case "timeout":
      return <><span className="wq-who">Ei vastausta {a.deadline} mennessä</span> · jatkoi oletuksella: {a.fallback}</>;
  }
}

function AskFacts({ a, o }: { a: Ask; o: Outcome }) {
  return (
    <dl className="wq-facts">
      <dt>Kysymys</dt>
      <dd>{a.question}</dd>
      <dt>Oletus</dt>
      <dd>{a.fallback}{o === "timeout" ? " · otettiin käyttöön" : ""}</dd>
      <dt>Määräaika</dt>
      <dd>{a.deadline}{o === "escalated" || o === "person" ? " (jatkettu, kun Pi kysyi sinulta)" : ""}</dd>
      {o === "agent" || o === "person" ? (
        <>
          <dt>Vastaus</dt>
          <dd>{a.answer} · {o === "person" ? "sinun päätöksesi, Pi välitti" : `Pi ${a.settled}`}</dd>
        </>
      ) : null}
    </dl>
  );
}

/** Rivi: one compact row per question. */
function AskRow({ a, o }: { a: Ask; o: Outcome }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="wq-row" data-outcome={o}>
      <button id={`wq-${a.id}`} type="button" className="wq-row-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="forward" className={open ? "ah-icon-expanded" : undefined} />
        <span className="wq-row-line">
          <span className="wq-row-q"><b>{a.worker}</b> kysyi: {a.question}</span>
          <span className="wq-row-o"><OutcomeText a={a} o={o} /></span>
        </span>
        <time className="wq-time">{a.time}</time>
      </button>
      {open ? <div className="wq-row-body"><AskFacts a={a} o={o} /></div> : null}
    </section>
  );
}

const countWord = (n: number) => (n === 1 ? "1 kysymys" : `${n} kysymystä`);

/** Polku: one card per worker, all its questions. */
function WorkerTrail({ worker, asks, answered, unread }: { worker: Worker; asks: Ask[]; answered: Set<string>; unread: Set<string> }) {
  const [open, setOpen] = useState(false);
  const outs = asks.map((a) => outcomeOf(a, answered));
  const tally = (["agent", "person", "escalated", "timeout"] as Outcome[])
    .map((o) => [o, outs.filter((x) => x === o).length] as const)
    .filter(([, n]) => n)
    .map(([o, n]) => ({ agent: `Pi vastasi ${n}`, person: `sinä päätit ${n}`, escalated: `odottaa sinua ${n}`, timeout: `oletuksella ${n}` })[o]);
  const attention = outs.includes("escalated") ? "escalated" : outs.includes("timeout") ? "timeout" : "quiet";
  const fresh = asks.filter((a) => unread.has(a.id)).length;
  const last = asks[asks.length - 1];
  return (
    <section className="wt-card" data-attention={attention}>
      <button id={`wt-${worker}`} type="button" className="wt-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="forward" className={open ? "ah-icon-expanded" : undefined} />
        <span className="wt-title">
          <b>{worker}</b>
          <span className="wt-sum">{countWord(asks.length)} · {tally.join(" · ")}{fresh ? <span className="wt-new"> · {fresh} uutta</span> : null}</span>
        </span>
        <time className="wq-time">{asks.length > 1 ? `${asks[0].time}–${last.time}` : last.time}</time>
      </button>
      {open ? (
        <ol className="wt-list">
          {asks.map((a, i) => (
            <li key={a.id} data-outcome={outs[i]} data-unread={unread.has(a.id) || undefined}>
              <p className="wt-q"><time>{a.time}</time> {a.question}</p>
              <p className="wt-o"><OutcomeText a={a} o={outs[i]} /></p>
              {outs[i] === "escalated" ? <p className="wt-meta">Oletus: {a.fallback}</p> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="wt-peek"><span className="wt-peek-q">{last.question}</span> <span className="wt-peek-o"><OutcomeText a={last} o={outs[outs.length - 1]} /></span></p>
      )}
    </section>
  );
}

function Work({ cmds }: { cmds: string[] }) {
  const [open, setOpen] = useState(false);
  const [row, setRow] = useState<number | null>(null);
  return (
    <ToolGroup title="Työ" summary={`${cmds.length} komentoa`} expanded={open} onToggle={() => setOpen(!open)}>
      {cmds.map((c, i) => (
        <ToolRow key={i} name="bash" targetText={c} statusLabel="Valmis" state="succeeded" expanded={row === i} onToggle={() => setRow(row === i ? null : i)}>
          <pre className="wq-out">{c.includes("answer") ? "{\"ok\":true,\"outcome\":\"answered\"}" : c.includes("escalate") ? "{\"ok\":true,\"escalated\":true}" : "{\"ok\":true}"}</pre>
        </ToolRow>
      ))}
    </ToolGroup>
  );
}

/* ---------- World ---------- */

type World = { s: Scenario; answered: Set<string>; extra: Entry[]; draft: string; quoting?: string; panel: boolean };
const FRESH = (s: Scenario = "a"): World => ({ s, answered: new Set(), extra: [], draft: "", panel: false });
const narrow = () => matchMedia("(max-width: 760px)").matches;

function Scene({ v }: { v: number }) {
  const [w, setW] = useState<World>(FRESH);
  const [width, setWidth] = useState(460);
  const streamRef = useRef<HTMLElement>(null);
  // The batch reader starts at the since-away divider, as production opens
  // an unread conversation; every other state shows the conversation's end.
  useLayoutEffect(() => {
    const el = streamRef.current;
    if (!el) return;
    const place = () => {
      const divider = el.querySelector<HTMLElement>("[data-testid=new-since-away-divider]");
      if (divider && !w.extra.length) el.scrollTop = divider.offsetTop - el.offsetTop - 120;
      else el.scrollTop = el.scrollHeight;
    };
    place();
    // The strip and notice settle after the first paint and shrink the
    // stream; keep the same place until the reader scrolls themselves.
    const o = new ResizeObserver(place);
    o.observe(el);
    const stop = () => o.disconnect();
    el.addEventListener("wheel", stop, { once: true });
    el.addEventListener("touchstart", stop, { once: true });
    el.addEventListener("pointerdown", stop, { once: true });
    return () => { o.disconnect(); el.removeEventListener("wheel", stop); el.removeEventListener("touchstart", stop); el.removeEventListener("pointerdown", stop); };
  }, [w.s, w.extra.length]);
  const entries = [...story(w.s), ...w.extra];

  // Escalated asks the person has not answered yet: the agent's own open
  // question carries each one.
  const pending = entries.flatMap((e) => (e.kind === "ask" && e.ask.outcome === "escalated" && !w.answered.has(e.ask.id) ? [e.ask] : []));
  const panelQuestions: PanelQuestion[] = pending.map((a) => ({
    id: `agent:${a.id}`,
    text: a.relay!,
    options: a.options,
    source: "agent",
    act: () =>
      setW((x) => ({ ...x, quoting: a.id, draft: a.reply ?? "", panel: narrow() ? false : x.panel })),
  }));

  const send = (text?: string) => {
    const body = (text ?? w.draft).trim();
    if (!body) return;
    setW((x) => {
      const a = x.quoting ? ASKS[x.quoting] : undefined;
      const n = x.extra.length;
      const you: Entry = { kind: "you", id: `y${n}`, time: "12.41", text: body, quote: a?.relay };
      const more: Entry[] = a
        ? [
            you,
            { kind: "work", id: `wa${n}`, cmds: [`taskfleet run answer … --ask ${a.id === "p1" ? 4 : 5} --decided-by person --text "${a.answer}"`, "taskfleet run wait"] },
            { kind: "pi", id: `pa${n}`, time: "12.41", text: `Välitin vastauksesi workerille \`${a.worker}\`: ${a.answer}. Se jatkaa nyt.` },
          ]
        : [you, { kind: "pi", id: `pa${n}`, time: "12.41", text: "Selvä." }];
      const answered = new Set(x.answered);
      if (a) answered.add(a.id);
      return { ...x, extra: [...x.extra, ...more], answered, draft: "", quoting: undefined };
    });
  };

  const unread = w.s === "e" ? new Set(entries.filter((e) => e.kind === "ask").map((e) => (e as { ask: Ask }).ask.id)) : new Set<string>();

  // Polku: each worker's card sits where it last asked.
  const lastAskIndex = new Map<Worker, number>();
  entries.forEach((e, i) => e.kind === "ask" && lastAskIndex.set(e.ask.worker, i));

  const rendered = entries.flatMap((e, i) => {
    let content: ReactNode = null;
    let kind = "event";
    if (e.kind === "you") {
      kind = "user";
      content = (
        <UserMessage
          sourceText={e.text}
          time={e.time}
          onCopy={noop}
          quote={e.quote ? (
            <div className="ah-reply-sent">
              <span className="ah-reply-quote-head"><Icon name="reply" /><span>Agentin kysymys</span></span>
              <span className="ah-reply-body">{e.quote}</span>
            </div>
          ) : undefined}
        />
      );
    } else if (e.kind === "pi") {
      kind = "assistant";
      content = (
        <AssistantMessage time={e.time} streamState="complete" onCopy={noop}>
          <Markdown text={e.text} />
        </AssistantMessage>
      );
    } else if (e.kind === "work") {
      content = <Work cmds={e.cmds} />;
    } else if (v === 1) {
      content = <AskRow a={e.ask} o={outcomeOf(e.ask, w.answered)} />;
    } else if (v === 2 && lastAskIndex.get(e.ask.worker) === i) {
      const asks = entries.flatMap((x) => (x.kind === "ask" && x.ask.worker === e.ask.worker ? [x.ask] : []));
      content = <WorkerTrail worker={e.ask.worker} asks={asks} answered={w.answered} unread={unread} />;
    }
    if (!content) return [];
    return [{ id: `${w.s}-${e.id}`, kind, awayEntry: e.id, content }];
  });
  const awayIds = rendered.map((r) => r.awayEntry);
  const firstAway = w.s === "e" ? awayIds[awayIds.indexOf("w0") + 1] : undefined;
  const sinceAway = firstAway
    ? {
        first: firstAway,
        total: awayIds.length - awayIds.indexOf(firstAway),
        remaining: 0,
        unreadRows: new Set(awayIds.slice(awayIds.indexOf(firstAway))),
        dividerSeen: true,
        belowCount: 0,
        jump: noop,
      }
    : undefined;

  const quoted = w.quoting ? ASKS[w.quoting] : undefined;
  const fieldQuote = quoted ? (
    <div className="ah-surface ah-reply-quote" data-testid="composer-quote" role="group" aria-label="Vastaat kysymykseen">
      <div className="ah-reply-quote-head">
        <Icon name="reply" />
        <span>Vastaat kysymykseen</span>
        <span className="ah-reply-quote-tools">
          <ControlButton data-testid="quote-remove" aria-label="Poista lainaus" variant="quiet" size="row" presentation="messageIcon" onPress={() => setW((x) => ({ ...x, quoting: undefined, draft: "" }))}>
            <Icon name="cross" />
          </ControlButton>
        </span>
      </div>
      <span className="ah-reply-body">{quoted.relay}</span>
    </div>
  ) : undefined;

  const waiting = pending.length > 0;
  const panel = w.panel ? (
    <section className="ah-view-pane wq-pane" aria-label="Avoimet kysymykset" data-testid="questions-panel">
      <ViewHeader kind="view" title="Avoimet kysymykset" facts={`Kevätjulkaisu · ${pending.length} auki`} expanded={false} onToggleExpanded={noop} onClose={() => setW((x) => ({ ...x, panel: false }))} />
      <div className="ah-question-panel-body"><OpenQuestionsList questions={panelQuestions} /></div>
    </section>
  ) : null;
  const resident = (
    <div className="ah-slot-navigation">
      <ControlButton size="row" variant="quiet" data-testid="slot-conversation" className="ah-slot-conversation" onPress={() => setW((x) => ({ ...x, panel: false }))}>
        <Icon name="back" /> Keskustelu
      </ControlButton>
    </div>
  );

  const spin = spinoffsFor(w.s, w.answered);
  const pick = (s: Scenario) => setW(FRESH(s));

  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <p className="lab-axis"><b>{names[v]}</b> · {axes[v]}</p>
        <div className="lab-row">
          <span className="lab-l">Tilanne</span>
          {SCENARIOS.map((s) => (
            <button key={s.id} id={`s-${s.id}`} type="button" title={s.hint} aria-pressed={w.s === s.id} onClick={() => pick(s.id)}>{s.label}</button>
          ))}
          <span className="lab-sep" />
          <ThemeButtons />
        </div>
        <p className="lab-hint">{SCENARIOS.find((s) => s.id === w.s)!.hint}.</p>
      </div>
      <div className="wq-app" data-v={v + 1}>
        <AppShell
          mobileTitle="Kevätjulkaisu"
          rail={<Rail waiting={waiting} />}
          main={
            <ViewSplit open={w.panel} expanded={false} width={width} min={360} max={760} panel={panel} residentBar={w.panel ? resident : undefined} onResize={(n) => setWidth(n)} onReset={() => setWidth(460)} onShowConversation={noop}>
              <ConversationFrame>
                <AgentHeader
                  title="Kevätjulkaisu"
                  activityLabel={waiting ? "Odottaa vastaustasi" : "Odottaa workereita"}
                  activityKind="neutral"
                  activityAnimated={false}
                  controlLabel=""
                  workspaceLabel="Example Studio"
                  workspaceHref="/workspaces/example-studio"
                  detailsExpanded={false}
                  onToggleDetails={noop}
                />
                <ConversationStream label="Kevätjulkaisu" streamRef={streamRef}>
                  <ConversationTimeline key={`${w.s}-${v}`} state="ready" onJumpToLatest={noop} items={rendered as never} sinceAway={sinceAway} />
                </ConversationStream>
                <div className="ah-composer-stack">
                  <div className="ah-composer-hold">
                    <Composer
                      value={w.draft}
                      onChange={(d) => setW((x) => ({ ...x, draft: d }))}
                      activity="idle"
                      selectedWorkingMode="steer"
                      onModeChange={noop}
                      onSendNow={send}
                      onSteer={send}
                      onFollowUp={send}
                      fieldQuote={fieldQuote}
                      beforeField={
                        <>
                          <SpinoffContext.Provider value={spin}>
                            <BackgroundStrip agentIdle ask={ASK_STRIP} />
                          </SpinoffContext.Provider>
                          <OpenQuestionsNotice questions={panelQuestions} pressed={w.panel} onToggle={() => setW((x) => ({ ...x, panel: !x.panel }))} />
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
    </>
  );
}

/* ---------- Rail ---------- */

function Rail({ waiting }: { waiting: boolean }) {
  const status = useText(statusText);
  const kevat = {
    agentId: "kevat", href: "/c/kevat", title: "Kevätjulkaisu", workspaceId: "example-studio", workspaceName: "Example Studio",
    activity: waiting ? "waiting" : "waiting_background", activityLabel: waiting ? "1 kysymys" : "", controlLabel: "",
    detail: waiting ? "Example Studio · 1 kysymys" : "Example Studio", question: waiting, changedAt: Date.now() - 4 * 60_000,
    selected: true, spinoffCounts: { working: 3, idle: 0 },
  } as unknown as AgentNavModel;
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="3"
      listState="ready"
      adaptive={{
        places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }],
        search: { label: "Hae", keyHint: "/", onOpen: noop },
        filter: false,
      }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={<NowSections yours={waiting ? [kevat] : []} running={waiting ? [] : [kevat]} quiet={<p className="wq-quiet">Hiljaiset: Uutiskirje, Asiakaskysely</p>} />}
    >
      {["Example Studio", "Asiakkaat"].map((n) => <WorkspaceNavRow key={n} name={n} href={`/workspaces/${n}`} />)}
    </WorkspaceRail>
  );
}

/* ---------- Worker strip (production BackgroundStrip) ---------- */

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const run = (title: Worker, state: Spinoff["state"], parentAsk?: { question: string; escalated: boolean }) =>
  ({
    run_id: `01m9ab${title.replace(/-/g, "")}`.slice(0, 26).padEnd(26, "0"),
    title,
    created_at: ago(38),
    state,
    preserved: false,
    branch: `wt/${title}`,
    worktree: `/home/aino/src/example-studio__worktrees/wt-${title}`,
    source_branch: "main",
    summary: "",
    harness: "pi",
    ...(parentAsk ? { parent_ask: parentAsk } : {}),
  }) as Spinoff;

function spinoffsFor(s: Scenario, answered: Set<string>) {
  // Production shows an escalated ask's state on the strip; the round keeps
  // that as it is so the directions differ only in the transcript.
  const waitingP1 = (s === "b" || s === "e") && !answered.has("p1");
  const waitingL2 = s === "d" && !answered.has("l2");
  const runs = WORKERS.map((t) =>
    t === "kuvat-pakkaus" && waitingP1
      ? run(t, "waiting_parent", { question: ASKS.p1.question, escalated: true })
      : t === "linkkitarkistus" && waitingL2
        ? run(t, "waiting_parent", { question: ASKS.l2.question, escalated: true })
        : (s === "c" || s === "e") && t !== "kuvat-pakkaus"
          ? run(t, "merged")
          : run(t, "working"),
  );
  return {
    data: { schema_version: 1 as const, parent_id: "kevat", availability: "available" as const, runs, transcripts: [] },
    open: noop,
  };
}
const ASK_STRIP: WorkerAsk = { phases: {}, target: "here", send: noop };

/* ---------- The page ---------- */

function ThemeButtons() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  return (
    <>
      {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
        <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>
      ))}
    </>
  );
}

function App({ v }: { v: number }) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current?.querySelector(".lab");
    if (!el) return;
    const f = () => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <MemoryRouter initialEntries={["/c/kevat"]}>
      <StatusBellProvider items={[]}>
        <div ref={bar}>
          <ProcessProvider id="kevat" csrf="prototype" onLogin={noop} onStatusEvent={() => noop}>
            <Scene v={v} />
          </ProcessProvider>
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// Host stand-in: only what the production strip asks for.
const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  if (path.endsWith("/processes"))
    return json({ schema_version: 1, owner_generation: "og-proto", availability: "available", unavailable_reason: null, processes: [], interrupted: [] });
  return new Response("", { status: 404 });
};

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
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
void React;
