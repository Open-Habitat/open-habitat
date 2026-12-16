import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { AgentLetter } from "../../../../web/src/components/AgentMessage";
import {
  AgentTurn,
  ThinkingRow,
  type TurnStep,
} from "../../../../web/src/components/AgentTurn";
import {
  ConversationTimeline,
  ToolRow,
  UserMessage,
} from "../../../../web/src/components/Conversation";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "./round.css";

export const title = "Lähetetty agenttiviesti · teko eikä saapunut viesti";
export const check = {
  ready: "[data-pane=a] .ah-feed",
  clicks: [
    ["[data-sent=m1] .sm-line-head", "[data-sent=m3] .sm-line-head", "#arrive", "#theme-contrast"],
    ["#arrive", "[data-sent=m4]", "#theme-dark"],
    ["[data-sent=m3] .sm-more", "#arrive", "[data-sent=m3] .sm-more", "#theme-contrast"],
  ],
};
const names = ["Rivi", "Kuitti", "Liite"];
const axes = [
  "Lähetys on yksi työrivi kuten työkalu; viestin teksti aukeaa painalluksesta.",
  "Lähetys on oma kortti agentin sarakkeessa: ääriviiva ilman täyttöä, suunta ja toimituksen tila.",
  "Lähetys on lainaus agentin omassa vastauksessa: ”Lähetin keskusteluun …”.",
];

/* ---------- Fictional content: two conversations of one person. ---------- */

const A = { id: "c-hinnasto", title: "Hinnaston päivitys", ws: "kauppa" };
const B = { id: "c-uutiskirje", title: "Kevään uutiskirje", ws: "kauppa" };
const C = { id: "c-asiakaspalvelu", title: "Asiakaspalvelun ohjeet", ws: "kauppa" };
type Peer = typeof A;
const at = (hm: string) => {
  const [h, m] = hm.split(".").map(Number);
  return new Date(2026, 11, 16, h, m).getTime();
};

const M1 =
  "Uudet hinnat tulevat voimaan 1.3. Vuosialennus nousee 12 prosentista 15 prosenttiin. Muut hinnat pysyvät ennallaan.";
const M2 =
  "Kiitos. Koskeeko 15 prosentin alennus myös nykyisiä vuositilaajia vai vain uusia? Kirjoitan hintakappaleen sen mukaan.";
const M3 = `Koskee molempia. Tarkemmin:

- Nykyiset vuositilaajat saavat 15 prosentin alennuksen seuraavasta uusinnasta alkaen, aikaisintaan 1.3.
- Kuukausitilaajat voivat vaihtaa vuositilaukseen milloin tahansa, ja alennus koskee heitä vaihdosta alkaen.
- Opiskelijahinta pysyy 4 eurossa kuukaudessa, eikä siihen lasketa vuosialennusta.
- Yritystilausten hinnat neuvotellaan erikseen, joten niitä ei kannata mainita uutiskirjeessä.

Koko taulukko on tiedostossa \`hinnasto-2027.md\`. Kampanjakoodi KEVAT15 on voimassa 31.3. asti.`;
const M4 =
  "Hinnat muuttuvat 1.3. ja vuosialennus nousee 15 prosenttiin. Päivitä vastauspohjat, joissa mainitaan 12 prosenttia.";

const excerpt = (t: string, n = 64) => (t.length > n ? `${t.slice(0, n).trimEnd()} …` : t);

type State = "sent" | "queued" | "delivered" | "refused";
type Sent = {
  id: string;
  to: Peer;
  time: string;
  text: string;
  state: State;
  /** When the target took the message in. */
  arrived?: string;
  quote?: { id: string; excerpt: string; who: string; time: string };
  reason?: string;
  /** It waited in the target's queue before it arrived. */
  queued?: boolean;
};

const STATE: Record<State, { label: string; icon: "check" | "queue" | "warning" | "arrowUp" }> = {
  sent: { label: "Lähetetty", icon: "arrowUp" },
  queued: { label: "Jonossa", icon: "queue" },
  delivered: { label: "Perillä", icon: "check" },
  refused: { label: "Ei lähetetty", icon: "warning" },
};
const stateLine = (s: Sent) =>
  s.state === "delivered" && s.arrived
    ? `Perillä ${s.arrived}`
    : s.state === "queued"
      ? `Jonossa, ${s.to.title} työskentelee`
      : STATE[s.state].label;

/* ---------- Pieces drawn by production components. ---------- */

const user = (id: string, time: string, text: string) => ({
  id,
  kind: "user",
  content: (
    <UserMessage at={{ ms: at(time) }} sourceText={text} onCopy={() => {}}>
      <Markdown text={text} />
    </UserMessage>
  ),
});
const incoming = (id: string, from: Peer, time: string, text: string, quote?: Sent["quote"]) => ({
  id,
  kind: "user",
  content: (
    <AgentLetter
      direction="in"
      messageId={id}
      peerId={from.id}
      peerTitle={from.title}
      peerWorkspace={from.ws}
      at={at(time)}
      text={text}
      quote={quote ? { message_id: quote.id, excerpt: quote.excerpt } : undefined}
      quoted={quote ? { title: quote.who, at: at(quote.time) } : undefined}
    />
  ),
});
let toolKey = 0;
function Tool({ name, target }: { name: string; target: string }) {
  const [open, setOpen] = useState(false);
  return (
    <ToolRow
      name={name}
      targetText={target}
      statusLabel="valmis"
      state="success"
      durationText="1 s"
      expanded={open}
      onToggle={() => setOpen(!open)}
    />
  );
}
const work = (thoughts: string[], tools: [string, string][]): TurnStep[] => [
  ...thoughts.map((t) => ({ kind: "thinking" as const, key: `t${toolKey++}`, node: <ThinkingRow text={t} /> })),
  ...tools.map(([n, target]) => ({ kind: "tool" as const, key: `k${toolKey++}`, node: <Tool name={n} target={target} /> })),
];
const reply = (key: string, text: string, time: string): TurnStep => ({
  kind: "text",
  key,
  text,
  at: at(time),
  node: <Markdown text={text} />,
});

/* ---------- The three sent forms. ---------- */

function StateMark({ s }: { s: Sent }) {
  return (
    <span className="sm-state" data-state={s.state}>
      <Icon name={STATE[s.state].icon} />
      {stateLine(s)}
    </span>
  );
}
function QuoteLine({ q }: { q: NonNullable<Sent["quote"]> }) {
  return (
    <span className="sm-quote" aria-label={`Lainaus: ${q.who} klo ${q.time}`}>
      <Icon name="reply" />
      <span>{q.excerpt}</span>
    </span>
  );
}

/** 1 Rivi: a work row, open on demand. */
function LineForm({ s }: { s: Sent }) {
  const [open, setOpen] = useState(false);
  const refused = s.state === "refused";
  return (
    <section className="sm-line" data-sent={s.id} data-state={s.state} aria-label={`Agentti lähetti viestin keskusteluun ${s.to.title}`}>
      <button type="button" className="sm-line-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="forward" className={open ? "ah-icon-expanded" : undefined} />
        <span className="sm-line-what">
          {refused ? "Viesti ei lähtenyt" : "Lähetti viestin"} <Icon name="arrowUp" className="sm-dir" />{" "}
          <a href={`#${s.to.id}`} onClick={(e) => e.stopPropagation()}>{s.to.title}</a>
        </span>
        <span className="sm-line-meta">
          <time>{s.time}</time>
          <StateMark s={s} />
        </span>
        {!open ? <span className="sm-line-preview">{s.text.replace(/\n+- /g, " · ").replace(/\s+/g, " ")}</span> : null}
      </button>
      {open ? (
        <div className="sm-line-body">
          {s.quote ? <QuoteLine q={s.quote} /> : null}
          <div className="ah-prose"><Markdown text={s.text} /></div>
          {refused ? <p className="sm-reason">{s.reason}</p> : null}
        </div>
      ) : refused ? (
        <p className="sm-reason">{s.reason}</p>
      ) : null}
    </section>
  );
}

/** 2 Kuitti: an outlined card with direction and delivery. */
function ReceiptForm({ s }: { s: Sent }) {
  const steps: State[] = ["sent", "queued", "delivered"];
  const reached = s.state === "delivered" ? 2 : s.state === "queued" ? 1 : 0;
  // Only a message that actually waited shows the queue step.
  const skippedQueue = !s.queued && s.state !== "queued";
  return (
    <article className="sm-receipt" data-sent={s.id} data-state={s.state} aria-label={`Lähetetty viesti keskusteluun ${s.to.title}`} tabIndex={-1}>
      <header>
        <span className="sm-receipt-kind"><Icon name="arrowUp" />Lähetetty</span>
        <span className="sm-receipt-to">
          keskusteluun <a href={`#${s.to.id}`}>{s.to.title}</a>
        </span>
        <time>{s.time}</time>
      </header>
      {s.quote ? <QuoteLine q={s.quote} /> : null}
      <div className="ah-prose"><Markdown text={s.text} /></div>
      <footer>
        {s.state === "refused" ? (
          <span className="sm-state" data-state="refused" role="status">
            <Icon name="warning" />
            Ei lähetetty. {s.reason}
          </span>
        ) : (
          <ol className="sm-track" aria-label="Toimitus">
            {steps
              .filter((st) => !(skippedQueue && st === "queued"))
              .map((st) => {
                const i = steps.indexOf(st);
                return (
                  <li key={st} data-done={i <= reached || undefined} data-current={i === reached || undefined}>
                    <span aria-hidden="true" className="sm-dot" />
                    {st === "delivered" && s.arrived && i <= reached
                      ? `Perillä ${s.arrived}`
                      : st === "queued" && i === reached
                        ? `Jonossa, ${s.to.title} työskentelee`
                        : STATE[st].label}
                  </li>
                );
              })}
          </ol>
        )}
      </footer>
    </article>
  );
}

/** 3 Liite: the agent quotes what it sent, inside its own reply. */
function AttachedForm({ s, alone }: { s: Sent; alone?: boolean }) {
  const long = s.text.length > 220;
  const [open, setOpen] = useState(false);
  const refused = s.state === "refused";
  return (
    <figure className={`sm-attached${alone ? " sm-alone" : ""}`} data-sent={s.id} data-state={s.state}>
      <figcaption>
        <Icon name="arrowUp" className="sm-dir" />
        <span>
          {refused ? "Yritin lähettää keskusteluun " : "Lähetin keskusteluun "}
          <a href={`#${s.to.id}`}>{s.to.title}</a>
        </span>
        <time>{s.time}</time>
        <StateMark s={s} />
      </figcaption>
      <blockquote data-clamped={long && !open ? "" : undefined}>
        {s.quote ? <QuoteLine q={s.quote} /> : null}
        <div className="ah-prose"><Markdown text={s.text} /></div>
      </blockquote>
      {long ? (
        <button type="button" className="sm-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Näytä vähemmän" : "Näytä koko viesti"}
        </button>
      ) : null}
      {refused ? <p className="sm-reason">{s.reason}</p> : null}
    </figure>
  );
}

/** A turn's steps with the sent message in the direction's form. */
function turn(v: number, before: TurnStep[], s: Sent, after?: TurnStep): TurnStep[] {
  if (v === 2) {
    if (after && after.kind === "text")
      return [
        ...before,
        {
          ...after,
          node: (
            <>
              <AttachedForm s={s} />
              <Markdown text={after.text} />
            </>
          ),
        },
      ];
    return [...before, { kind: "message", key: `msg-${s.id}`, node: <AttachedForm s={s} alone /> }];
  }
  const node = v === 0 ? <LineForm s={s} /> : <ReceiptForm s={s} />;
  return [...before, { kind: "message", key: `msg-${s.id}`, node }, ...(after ? [after] : [])];
}

function Pane({ peer, role, children, foot }: { peer: Peer; role: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <section className="sm-pane" data-pane={peer === A ? "a" : "b"} id={peer.id} aria-label={peer.title}>
      <header className="sm-pane-head">
        <strong>{peer.title}</strong>
        <span>{role}</span>
      </header>
      <div className="ah-reading-view sm-pane-body">{children}</div>
      {foot}
    </section>
  );
}

function App({ v }: { v: number }) {
  const [arrived, setArrived] = useState(false);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const pickTheme = (t: string) => {
    document.documentElement.dataset.theme = t;
    setTheme(t);
  };

  const m1: Sent = { id: "m1", to: B, time: "12.43", text: M1, state: "delivered", arrived: "12.43" };
  const m2: Sent = {
    id: "m2", to: A, time: "12.47", text: M2, state: "delivered", arrived: "12.47",
    quote: { id: "m1", excerpt: excerpt(M1), who: A.title, time: "12.43" },
  };
  const m3: Sent = {
    id: "m3", to: B, time: "12.49", text: M3,
    state: arrived ? "delivered" : "queued", queued: true, arrived: arrived ? "12.52" : undefined,
    quote: { id: "m2", excerpt: excerpt(M2), who: B.title, time: "12.47" },
  };
  const m4: Sent = {
    id: "m4", to: C, time: "12.56", text: M4, state: "refused",
    reason: "Asiakaspalvelun ohjeet oli juuri käynnistymässä toisen viestin vuoksi. Agentti voi yrittää uudelleen.",
  };

  // Hinnaston päivitys: sends m1, receives m2, answers with the long m3 to a
  // busy conversation, and fails to reach a third one.
  const aItems = [
    user("a-u1", "12.40", "Kerro uutiskirjekeskustelulle, että uudet hinnat tulevat voimaan 1.3. ja vuosialennus nousee 15 prosenttiin."),
    {
      id: "a-t1", kind: "assistant",
      content: (
        <AgentTurn
          startedAt={at("12.40")}
          duration="47 s"
          steps={turn(
            v,
            work(["Tarkistan hinnastosta voimaantulopäivän.", "Etsin uutiskirjekeskustelun."], [["bash", "rg -n voimaan hinnasto-2027.md"], ["bash", "open-habitat agent conversation list"], ["bash", "open-habitat agent message create --conversation c-uutiskirje"]]),
            m1,
            reply("a-r1", "Uutiskirje tietää nyt voimaantulon ja uuden alennuksen.", "12.43"),
          )}
        />
      ),
    },
    incoming("a-in2", B, "12.47", M2, m2.quote),
    {
      id: "a-t2", kind: "assistant",
      content: (
        <AgentTurn
          startedAt={at("12.47")}
          duration="1 min 52 s"
          steps={turn(v, work(["Luen tilausehdot ja hinnaston."], [["read", "hinnasto-2027.md"], ["read", "tilausehdot.md"], ["bash", "open-habitat agent message create --conversation c-uutiskirje --quote m2"]]), m3)}
        />
      ),
    },
    user("a-u3", "12.55", "Ilmoita vielä asiakaspalvelulle uusista hinnoista."),
    {
      id: "a-t3", kind: "assistant",
      content: (
        <AgentTurn
          startedAt={at("12.55")}
          duration="12 s"
          steps={turn(
            v,
            work([], [["bash", "open-habitat agent message create --conversation c-asiakaspalvelu"]]),
            m4,
            reply("a-r3", "Asiakaspalvelun keskustelu ei ottanut viestiä vastaan, koska se oli juuri käynnistymässä. Yritän uudelleen, kun se on valmis, ellet halua muuta.", "12.56"),
          )}
        />
      ),
    },
  ];

  // Kevään uutiskirje: receives m1, answers it with m2 and keeps working, so
  // m3 waits in its queue until the turn ends.
  const bItems = [
    user("b-u1", "12.30", "Kirjoita kevään uutiskirjeen luonnos. Hinnoista tulee tieto hinnastokeskustelusta."),
    {
      id: "b-t1", kind: "assistant",
      content: (
        <AgentTurn
          startedAt={at("12.30")}
          duration="3 min 10 s"
          steps={[...work(["Luonnos kolmeen osaan."], [["write", "uutiskirje-kevat.md"]]), reply("b-r1", "Luonnos on tiedostossa `uutiskirje-kevat.md`. Hintakappale odottaa vielä tietoa.", "12.33")]}
        />
      ),
    },
    incoming("b-in1", A, "12.43", M1),
    {
      id: "b-t2", kind: "assistant",
      content: (
        <AgentTurn
          startedAt={at("12.43")}
          working={!arrived}
          activity={arrived ? undefined : "Kirjoittaa hintakappaletta"}
          duration={arrived ? "9 min 4 s" : "6 min"}
          steps={[
            reply("b-r2a", "Lisään hinnat luonnokseen. Yksi asia on epäselvä, joten kysyn hinnastolta.", "12.44"),
            ...turn(
              v,
              work(["Alennus nykyisille tilaajille?"], [["bash", "open-habitat agent message create --conversation c-hinnasto --quote m1"]]),
              m2,
              arrived ? reply("b-r2", "Hintakappale on valmis, paitsi nykyisten tilaajien alennus. Odotan siihen vastausta.", "12.52") : undefined,
            ),
            ...(arrived ? [] : work(["Kirjoitan hintakappaleen runkoa."], [["edit", "uutiskirje-kevat.md"]])),
          ]}
        />
      ),
    },
    ...(arrived ? [incoming("b-in3", A, "12.52", M3, m3.quote)] : []),
  ];

  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <p className="lab-axis"><b>{names[v]}</b> · {axes[v]}</p>
        <div className="lab-row">
          <button id="arrive" type="button" aria-pressed={arrived} onClick={() => setArrived(!arrived)}>
            {arrived ? "Palauta jonoon" : "Uutiskirje vapautuu"}
          </button>
          <span className="lab-sep" />
          {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
            <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => pickTheme(t)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="sm-panes">
        <Pane peer={A} role="lähettää kolme, saa yhden">
          <ConversationTimeline state="ready" items={aItems as never} onJumpToLatest={() => {}} />
        </Pane>
        <Pane
          peer={B}
          role="saa kaksi, lähettää yhden"
          foot={
            arrived ? null : (
              <p className="sm-queue" role="status">
                <Icon name="queue" /><span>Jonossa: <b>{A.title}</b>: {excerpt(M3, 48)}</span>
              </p>
            )
          }
        >
          <ConversationTimeline state="ready" items={bItems as never} onJumpToLatest={() => {}} />
        </Pane>
      </div>
    </>
  );
}

setPersonalLanguage("fi");
document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = names.map((_, v) => () => (
  <MemoryRouter key={++revision}><App v={v} /></MemoryRouter>
));
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try { history.replaceState(...args); } catch { /* Opaque preview frame. */ }
  },
});
