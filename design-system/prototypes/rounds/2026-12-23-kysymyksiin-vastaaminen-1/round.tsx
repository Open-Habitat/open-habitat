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
import { BARE, type Q, QUESTIONS } from "./questions";
import "./round.css";

// proto-open-question-answers, round 1. The axis is where the answering
// happens, and with it how much of the explanation shows before the person
// asks for more:
// 1 Paneeli: every question in the side panel; the question alone.
// 2 Kentän yllä: the count line unfolds one question above the composer; the
//   question and the first paragraph. The free answer uses the composer.
// 3 Arkki: one question at a time on a sheet over the conversation; the first
//   paragraph and what every answer changes.
// Everywhere: options answer in one press, the free answer is separate,
// Lisätietoa opens the rest, and any answer is the person's ordinary message
// quoting the question.

export const title = "Avoimiin kysymyksiin vastaaminen · napit, oma vastaus ja Lisätietoa";
export const check = {
  ready: "[data-testid=send]",
  clicks: [
    ["[data-testid=open-questions-notice]", "[data-testid=more-sharing]", "[data-testid=more-sharing]", "[data-testid=own-release]", "[data-testid=opt-prototypes-0]", "#s-yesno", "#s-three", "[data-testid=more-microsoft]", "[data-testid=opt-microsoft-1]", "#s-free", "#s-long", "[data-testid=more-sharing]", "#s-bare", "[data-testid=opt-bare-0]"],
    ["[data-testid=open-questions-notice]", "[data-testid=more-release]", "[data-testid=opt-release-0]", "[data-testid=next-question]", "#s-yesno", "#s-three", "[data-testid=own-microsoft]", "#s-free", "#s-long", "[data-testid=more-sharing]", "[data-testid=opt-sharing-0]", "#s-bare"],
    ["[data-testid=open-questions-notice]", "[data-testid=more-release]", "[data-testid=opt-release-0]", "[data-testid=next-question]", "#s-yesno", "#s-three", "[data-testid=opt-microsoft-1]", "#s-free", "#s-long", "[data-testid=more-sharing]", "[data-testid=close-sheet]", "#s-bare"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Paneeli", "2 Kentän yllä", "3 Arkki"];
const axes = [
  "Kaikki kysymykset ovat sivupaneelissa allekkain. Ensin näkyy pelkkä kysymys, ja Lisätietoa avaa koko selityksen sen alle.",
  "Rivi aukeaa kentän yllä yhdeksi kysymykseksi kerrallaan. Näkyvissä on kysymys ja selityksen ensimmäinen kappale. Oma vastaus kirjoitetaan tavalliseen viestikenttään.",
  "Yksi kysymys kerrallaan omalla arkillaan. Näkyvissä on kysymys, ensimmäinen kappale ja se, mitä kukin vastaus muuttaa.",
];

type Scenario = "all" | "yesno" | "three" | "free" | "long" | "bare";
const only = (id: string) => QUESTIONS.filter((q) => q.id === id);
const SCENARIOS: { id: Scenario; label: string; questions: Q[] }[] = [
  { id: "all", label: "Viisi kysymystä", questions: QUESTIONS },
  { id: "yesno", label: "Kyllä/ei", questions: only("prototypes") },
  { id: "three", label: "Kolme vaihtoehtoa", questions: only("microsoft") },
  { id: "free", label: "Vain oma vastaus", questions: only("keys") },
  { id: "long", label: "Pitkä lisätieto", questions: only("sharing") },
  { id: "bare", label: "Ilman lisätietoa", questions: [BARE] },
];

type Entry = { id: string; who: "you" | "pi"; time: string; text: string; quote?: string };
const OPENING: Entry[] = [
  { id: "u1", who: "you", time: "9.12", text: "Käy avoimet työt läpi ja vie eteenpäin kaikki, mihin et tarvitse minua." },
  { id: "a1", who: "pi", time: "9.58", text: "Kävin työt läpi. Kolme korjausta on valmiina ja testattu, ja kaksi on vielä työn alla.\n\nOsa töistä odottaa päätöstäsi. Kirjasin ne avoimiksi kysymyksiksi, ja jatkan sillä aikaa muita töitä." },
];

/* ---------- Pieces every direction shares ---------- */

const splitLead = (details = "") => {
  const at = details.indexOf("\n\n");
  return at < 0 ? [details, ""] : [details.slice(0, at), details.slice(at + 2)];
};

function MoreButton({ q, open, onToggle }: { q: Q; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="kv-more" data-testid={`more-${q.id}`} aria-expanded={open} onClick={onToggle}>
      <Icon name="info" />
      Lisätietoa
      <Icon name="down" className="kv-more-chevron" />
    </button>
  );
}

function Details({ q, text, effects }: { q: Q; text: string; effects: boolean }) {
  return (
    <section className="kv-details" aria-label="Lisätietoa" tabIndex={0}>
      {text ? <Markdown text={text} /> : null}
      {effects && q.options.some((o) => o.effect) ? (
        <>
          <h4>Mitä vastaus muuttaa</h4>
          <dl>
            {q.options.map((o, i) => (
              <div key={o.label}>
                <dt>{o.label}{q.recommended === i ? <span className="kv-rec">Suositus</span> : null}</dt>
                <dd>{o.effect}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
    </section>
  );
}

function OptionButtons({ q, onAnswer }: { q: Q; onAnswer: (text: string, reply: string) => void }) {
  return q.options.map((o, i) => (
    <ControlButton key={o.label} size="row" variant="secondary" className={q.recommended === i ? "kv-recommended" : undefined} data-testid={`opt-${q.id}-${i}`} onPress={() => onAnswer(o.label, o.reply)}>
      {o.label}
      {q.recommended === i ? <span className="kv-rec">Suositus</span> : null}
    </ControlButton>
  ));
}

function OwnAnswer({ q, draft, onDraft, onSend, onCancel, focus, label = "Oma vastaus" }: { q: Q; draft: string; onDraft: (s: string) => void; onSend: () => void; onCancel?: () => void; focus?: boolean; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) ref.current?.querySelector("textarea")?.focus();
  }, [focus]);
  return (
    <div className="kv-own" ref={ref}>
      <TextArea label={label} rows={2} value={draft} onChange={onDraft} onCommit={onSend} data-testid={`field-${q.id}`} placeholder="Kirjoita omin sanoin" />
      <div className="kv-own-foot">
        {onCancel ? <ControlButton size="row" variant="quiet" onPress={onCancel}>Peru</ControlButton> : null}
        <ControlButton size="row" variant="primary" isDisabled={!draft.trim()} data-testid={`send-${q.id}`} onPress={onSend}>Lähetä</ControlButton>
      </div>
    </div>
  );
}

function Stepper({ at, total, onStep }: { at: number; total: number; onStep: (d: number) => void }) {
  if (total < 2) return null;
  return (
    <span className="kv-stepper">
      <ControlButton size="row" variant="quiet" presentation="icon" aria-label="Edellinen kysymys" isDisabled={at === 0} onPress={() => onStep(-1)}><Icon name="back" /></ControlButton>
      <span className="kv-count">{at + 1} / {total}</span>
      <ControlButton size="row" variant="quiet" presentation="icon" aria-label="Seuraava kysymys" data-testid="next-question" isDisabled={at === total - 1} onPress={() => onStep(1)}><Icon name="forward" /></ControlButton>
    </span>
  );
}

function Receipt({ last }: { last?: { question: string; answer: string } }) {
  return (
    <p className="kv-receipt" role="status" hidden={!last}>
      {last ? <><Icon name="check" /><span>Vastasit: <b>{last.answer}</b> <span className="kv-receipt-q">{last.question}</span></span></> : null}
    </p>
  );
}

type Surface = {
  answer: (q: Q, text: string, reply?: string) => void;
  drafts: Record<string, string>;
  setDraft: (id: string, text: string) => void;
};

/* ---------- 1 Paneeli ---------- */

function PanelCard({ q, answer, drafts, setDraft }: { q: Q } & Surface) {
  const [more, setMore] = useState(false);
  const [own, setOwn] = useState(false);
  const free = !q.options.length;
  const draft = drafts[q.id] ?? "";
  return (
    <li className="ah-question-item kv-card">
      <h3>{q.text}</h3>
      {q.details ? <MoreButton q={q} open={more} onToggle={() => setMore(!more)} /> : null}
      {more ? <Details q={q} text={q.details!} effects /> : null}
      {free ? null : (
        <div className="kv-answers" role="group" aria-label="Vastaa">
          <OptionButtons q={q} onAnswer={(text, reply) => answer(q, text, reply)} />
          {own ? null : <ControlButton size="row" variant="quiet" data-testid={`own-${q.id}`} onPress={() => setOwn(true)}><Icon name="pencil" /> Oma vastaus</ControlButton>}
        </div>
      )}
      {free || own ? <OwnAnswer q={q} focus={own} draft={draft} onDraft={(s) => setDraft(q.id, s)} onSend={() => draft.trim() && answer(q, draft)} onCancel={free ? undefined : () => setOwn(false)} /> : null}
    </li>
  );
}

/* ---------- 2 Kentän yllä ---------- */

function InlineCard({ q, at, total, onStep, onOwn, answer }: { q: Q; at: number; total: number; onStep: (d: number) => void; onOwn: () => void } & Surface) {
  const [more, setMore] = useState(false);
  const [lead, rest] = splitLead(q.details);
  return (
    <section className="kv-inline" aria-label={`Kysymys ${at + 1} / ${total}`} data-testid="inline-question">
      <div className="kv-inline-head">
        <h3>{q.text}</h3>
        <Stepper at={at} total={total} onStep={onStep} />
      </div>
      <div className="kv-inline-scroll" data-more={more || undefined}>
        {lead ? <div className="kv-lead"><Markdown text={lead} /></div> : null}
        {more ? <Details q={q} text={rest} effects /> : null}
      </div>
      {q.details ? <MoreButton q={q} open={more} onToggle={() => setMore(!more)} /> : null}
      <div className="kv-answers" role="group" aria-label="Vastaa">
        <OptionButtons q={q} onAnswer={(text, reply) => answer(q, text, reply)} />
        <ControlButton size="row" variant={q.options.length ? "quiet" : "secondary"} data-testid={`own-${q.id}`} onPress={onOwn}><Icon name="reply" /> Vastaa omin sanoin</ControlButton>
      </div>
    </section>
  );
}

/* ---------- 3 Arkki ---------- */

function Sheet({ q, at, total, last, onStep, onClose, answer, drafts, setDraft }: { q: Q; at: number; total: number; last?: { question: string; answer: string }; onStep: (d: number) => void; onClose: () => void } & Surface) {
  const [more, setMore] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const [lead, rest] = splitLead(q.details);
  const draft = drafts[q.id] ?? "";
  return (
    <section
      className="kv-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kv-sheet-title"
      data-testid="question-sheet"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <header className="kv-sheet-head">
        <span>Agentin kysymys</span>
        <Stepper at={at} total={total} onStep={onStep} />
        <ControlButton size="row" variant="quiet" presentation="icon" aria-label="Sulje" data-testid="close-sheet" onPress={onClose}><Icon name="cross" /></ControlButton>
      </header>
      <div className="kv-sheet-body">
        <Receipt last={last} />
        <h2 id="kv-sheet-title" ref={heading} tabIndex={-1}>{q.text}</h2>
        {lead ? <div className="kv-lead"><Markdown text={lead} /></div> : null}
        {rest ? <MoreButton q={q} open={more} onToggle={() => setMore(!more)} /> : null}
        {more ? <Details q={q} text={rest} effects={false} /> : null}
        {q.options.length ? (
          <div className="kv-choices" role="group" aria-label="Vastaa">
            {q.options.map((o, i) => (
              <button key={o.label} type="button" className="kv-choice" data-recommended={q.recommended === i || undefined} data-testid={`opt-${q.id}-${i}`} onClick={() => answer(q, o.label, o.reply)}>
                <span className="kv-choice-label">{o.label}{q.recommended === i ? <span className="kv-rec">Suositus</span> : null}</span>
                {o.effect ? <span className="kv-choice-effect">{o.effect}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
        <OwnAnswer q={q} label={q.options.length ? "Tai oma vastaus" : "Oma vastaus"} draft={draft} onDraft={(s) => setDraft(q.id, s)} onSend={() => draft.trim() && answer(q, draft)} />
      </div>
    </section>
  );
}

/* ---------- The conversation ---------- */

type World = {
  s: Scenario;
  open: boolean;
  done: string[];
  at: number;
  extra: Entry[];
  draft: string;
  quoting?: string;
  drafts: Record<string, string>;
  last?: { question: string; answer: string };
};
const fresh = (s: Scenario, open: boolean): World => ({ s, open, done: [], at: 0, extra: [], draft: "", drafts: {} });

function Scene({ v }: { v: number }) {
  const [w, setW] = useState<World>(() => fresh("all", false));
  const [width, setWidth] = useState(480);
  const streamRef = useRef<HTMLElement>(null);
  const app = useRef<HTMLDivElement>(null);
  const questions = SCENARIOS.find((s) => s.id === w.s)!.questions.filter((q) => !w.done.includes(q.id));
  const at = Math.min(w.at, Math.max(0, questions.length - 1));
  const current = questions[at];
  const quoted = questions.find((q) => q.id === w.quoting);

  useLayoutEffect(() => {
    const el = streamRef.current;
    if (!el) return;
    const place = () => { el.scrollTop = el.scrollHeight; };
    place();
    const o = new ResizeObserver(place);
    o.observe(el);
    const stop = () => o.disconnect();
    for (const e of ["wheel", "touchstart", "pointerdown"]) el.addEventListener(e, stop, { once: true });
    return () => { stop(); for (const e of ["wheel", "touchstart", "pointerdown"]) el.removeEventListener(e, stop); };
  }, [w.s, w.extra.length]);

  // The next question takes the answered one's place, so the second press of
  // a double-click must not answer it (as in production's PermissionQuestion).
  const settling = useRef<number | undefined>(undefined);
  const answer = (q: Q, text: string, reply?: string) => {
    if (settling.current) return;
    settling.current = window.setTimeout(() => { settling.current = undefined; }, 400);
    setW((x) => {
      if (x.done.includes(q.id)) return x;
      const n = x.extra.length;
      const body = text.trim();
      const left = questions.length - 1;
      return {
        ...x,
        done: [...x.done, q.id],
        open: x.open && left > 0,
        draft: x.quoting ? "" : x.draft,
        quoting: undefined,
        last: { question: q.text, answer: body },
        extra: [
          ...x.extra,
          { id: `y${n}`, who: "you", time: "10.04", text: body, quote: q.text },
          { id: `p${n}`, who: "pi", time: "10.04", text: reply ?? "Selvä, kirjasin vastauksesi ja jatkan työtä sen mukaan." },
        ],
      };
    });
  };
  const send = (text?: string) => {
    const body = (text ?? w.draft).trim();
    if (!body) return;
    if (quoted) return answer(quoted, body);
    setW((x) => ({ ...x, draft: "", extra: [...x.extra, { id: `y${x.extra.length}`, who: "you", time: "10.04", text: body }, { id: `p${x.extra.length}`, who: "pi", time: "10.04", text: "Selvä." }] }));
  };
  const close = () => {
    setW((x) => ({ ...x, open: false }));
    requestAnimationFrame(() => app.current?.querySelector<HTMLElement>("[data-testid=open-questions-notice]")?.focus());
  };
  const step = (d: number) => setW((x) => ({ ...x, at: at + d, last: undefined, quoting: undefined }));
  const surface: Surface = { answer, drafts: w.drafts, setDraft: (id, text) => setW((x) => ({ ...x, drafts: { ...x.drafts, [id]: text } })) };

  const items = [...OPENING, ...w.extra].map((e) => ({
    id: `${w.s}-${e.id}`,
    kind: e.who === "you" ? "user" : "assistant",
    content: e.who === "you" ? (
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
    ) : (
      <AssistantMessage time={e.time} streamState="complete" onCopy={noop}><Markdown text={e.text} /></AssistantMessage>
    ),
  }));

  const fieldQuote = quoted ? (
    <SurfaceBox level="sunken" pad="row" className="ah-reply-quote" data-testid="composer-quote" role="group" aria-label="Vastaat kysymykseen">
      <div className="ah-reply-quote-head">
        <Icon name="reply" />
        <span>Vastaat kysymykseen</span>
        <span className="ah-reply-quote-tools">
          <ControlButton aria-label="Poista lainaus" variant="quiet" size="row" presentation="messageIcon" onPress={() => setW((x) => ({ ...x, quoting: undefined }))}><Icon name="cross" /></ControlButton>
        </span>
      </div>
      <span className="ah-reply-body">{quoted.text}</span>
    </SurfaceBox>
  ) : undefined;

  const panelOpen = v === 0 && w.open;
  const sheetOpen = v === 2 && w.open && !!current;
  const panel = panelOpen ? (
    <section className="ah-view-pane kv-pane" aria-label="Avoimet kysymykset" data-testid="questions-panel" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      <ViewHeader kind="view" title="Avoimet kysymykset" facts={`Ylläpito · ${questions.length} auki`} expanded={false} onToggleExpanded={noop} onClose={close} />
      <Receipt last={w.last} />
      <div className="ah-question-panel-body">
        <ul className="ah-question-list">{questions.map((q) => <PanelCard key={q.id} q={q} {...surface} />)}</ul>
      </div>
    </section>
  ) : null;
  const resident = (
    <div className="ah-slot-navigation">
      <ControlButton size="row" variant="quiet" className="ah-slot-conversation" onPress={close}><Icon name="back" /> Keskustelu</ControlButton>
    </div>
  );

  return (
    <>
      <div className="lab" role="group" aria-label="Kokeilu">
        <p className="lab-axis"><b>{names[v]}</b> · {axes[v]}</p>
        <div className="lab-row">
          <span className="lab-l">Tilanne</span>
          {SCENARIOS.map((s) => (
            <button key={s.id} id={`s-${s.id}`} type="button" aria-pressed={w.s === s.id} onClick={() => {
              clearTimeout(settling.current);
              settling.current = undefined;
              setW(fresh(s.id, s.id !== "all"));
            }}>{s.label}</button>
          ))}
          <span className="lab-sep" />
          <ThemeButtons />
        </div>
      </div>
      <div className="kv-app" data-v={v + 1} ref={app}>
        <div className="kv-under" inert={sheetOpen}>
          <AppShell
            mobileTitle="Ylläpito"
            rail={<Rail count={questions.length} />}
            main={
              <ViewSplit open={panelOpen} expanded={false} width={width} min={360} max={760} panel={panel} residentBar={panelOpen ? resident : undefined} onResize={(n) => setWidth(n)} onReset={() => setWidth(480)} onShowConversation={noop}>
                <ConversationFrame>
                  <AgentHeader
                    title="Ylläpito"
                    activityLabel={questions.length ? "Odottaa vastaustasi" : "Valmis"}
                    activityKind="neutral"
                    activityAnimated={false}
                    controlLabel=""
                    workspaceLabel="Example Studio"
                    workspaceHref="/workspaces/example-studio"
                    detailsExpanded={false}
                    onToggleDetails={noop}
                  />
                  <ConversationStream label="Ylläpito" streamRef={streamRef}>
                    <ConversationTimeline key={`${w.s}-${v}`} state="ready" onJumpToLatest={noop} items={items as never} />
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
                          <div className="kv-fold" data-open={(v === 1 && w.open) || undefined} data-quoting={!!quoted || undefined}>
                            <OpenQuestionsNotice questions={questions.map((q) => ({ id: q.id, text: q.text, source: "agent" }))} pressed={w.open} onToggle={() => setW((x) => ({ ...x, open: !x.open, last: undefined, quoting: undefined }))} />
                            {v === 1 && w.open && current ? (
                              <InlineCard
                                key={current.id}
                                q={current}
                                at={at}
                                total={questions.length}
                                onStep={step}
                                onOwn={() => {
                                  setW((x) => ({ ...x, quoting: current.id }));
                                  app.current?.querySelector<HTMLElement>(".ah-composer textarea")?.focus();
                                }}
                                {...surface}
                              />
                            ) : null}
                          </div>
                        }
                      />
                    </div>
                  </div>
                </ConversationFrame>
              </ViewSplit>
            }
          />
        </div>
        {sheetOpen ? (
          <div className="kv-scrim" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
            <Sheet key={current.id} q={current} at={at} total={questions.length} last={w.last} onStep={step} onClose={close} {...surface} />
          </div>
        ) : null}
      </div>
    </>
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

function ThemeButtons() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  return [["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
    <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>
  ));
}

function App({ v }: { v: number }) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current?.querySelector(".lab");
    if (!el) return;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <MemoryRouter initialEntries={["/c/yllapito"]}>
      <StatusBellProvider items={[]}>
        <div ref={bar}>
          <ProcessProvider id="yllapito" csrf="prototype" onLogin={noop} onStatusEvent={() => noop}>
            <Scene v={v} />
          </ProcessProvider>
        </div>
      </StatusBellProvider>
    </MemoryRouter>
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
