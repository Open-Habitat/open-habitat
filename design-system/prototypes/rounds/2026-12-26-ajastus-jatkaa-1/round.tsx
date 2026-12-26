import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ReplyQuote.css";
import "../../../../web/src/components/NextWaitingRow.css";
import "../../../../web/src/components/Schedules.css";
import "../../../../web/src/components/ScheduledWake.css";
import "../../../../web/src/app/composerStack.css";
import type { RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AgentNavItem, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OpenQuestionsList, OpenQuestionsNotice } from "../../../../web/src/components/OpenQuestions";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { Badge } from "../../../../web/src/components/Status";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { ASK, ASKED, ATS, CHANGED, type Conv, type Dir, type Item, LINES, MOMENTS, momentOf, NAMES, PROMPT, QS, runGroups, SETTING, type World, world, WS } from "./data";
import "./round.css";

// schedule-continues-conversation, round 1: what stays the same from one
// morning to the next. 1 the open conversation, 2 the open matters, 3 the
// place. "Nyt" is today's product. Everything but the parts named .sj- is a
// production component. Moments are addressed with ?v=1..3&at=<ATS> and with
// window.roundShow (NOTES.md).

export const title = "Ajastettu ajo jatkaa siitä, mihin jäätiin";
export const check = {
  ready: ".sj-app .ah-app-shell",
  clicks: [
    ["#now", "#now", "#m-aamu", "#m-vaihto", "#s-vaihto-vanha", "#m-asetus", "#s-asetus-pyynto", "#s-asetus-ehdotus", '[data-testid="offer-yes"]', "#m-kirjoitus", "#s-kirjoitus-ajo", "#s-kirjoitus-valmis"],
    ["#now", "#now", "#m-aamu", "#m-vaihto", "#s-vaihto-vanha", "#m-asetus", "#s-asetus-pyynto", "#s-asetus-ehdotus", '[data-testid="offer-yes"]', "#m-kirjoitus", "#s-kirjoitus-ajo", '[data-testid="moved-go"]', "#s-kirjoitus-valmis"],
    ["#now", "#now", "#m-aamu", "#m-vaihto", "#s-vaihto-vanha", "#m-asetus", "#s-asetus-pyynto", "#s-asetus-ehdotus", '[data-testid="offer-yes"]', "#m-kirjoitus", "#s-kirjoitus-ajo", "#s-kirjoitus-valmis"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const T0 = Date.now();
const MODEL = "anthropic/claude-sonnet-5-5";
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: WS } as never;
const SPEECH = { onOpenSettings: noop, deps: { mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream"); }, now: () => Date.now(), setInterval: (f: () => void, ms: number) => window.setInterval(f, ms), clearInterval: (id: number) => window.clearInterval(id) } } as never;
const QUIET = [{ id: "aukiolo", title: "Joulun aukioloajat", min: 60 * 26 }, { id: "sivut", title: "Verkkosivun kuvat", min: 60 * 74 }];

/* ---------- A phone on a wide screen, without a frame ----------
   The production CSS and components ask the window for its width. For the
   phone picture the width queries are answered as 390 × 844 would. */

const PHONE = { width: 390, height: 844 };
let simulated = false;
const answer = (q: string) =>
  q.replace(/\(\s*(max|min)-(width|height)\s*:\s*([\d.]+)(px|rem)\s*\)/g, (_, side, dim: "width" | "height", n, unit) => {
    const limit = Number(n) * (unit === "rem" ? 16 : 1);
    return (side === "max" ? PHONE[dim] <= limit : PHONE[dim] >= limit) ? "(min-width: 0px)" : "(min-width: 99999px)";
  }).replace(/\(\s*width\s*<=\s*([\d.]+)px\s*\)/g, (_, n) => (PHONE.width <= Number(n) ? "(min-width: 0px)" : "(min-width: 99999px)"));
const realMatch = window.matchMedia.bind(window);
window.matchMedia = (q: string) => realMatch(simulated ? answer(q) : q);
const original = new Map<CSSMediaRule, string>();
function simulate(on: boolean) {
  if (on === simulated) return;
  simulated = on;
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSMediaRule) {
        if (!original.has(r)) original.set(r, r.media.mediaText);
        const was = original.get(r)!;
        const next = on ? answer(was) : was;
        if (r.media.mediaText !== next) r.media.mediaText = next;
      }
      if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const s of Array.from(document.styleSheets)) walk(s.cssRules);
}

/* ---------- State ---------- */

type Api = {
  dir: Dir;
  at: string;
  phone: boolean;
  w: World;
  panel: boolean;
  chosen: 0 | 1;
  setPanel: (on: boolean) => void;
  choose: (n: 0 | 1) => void;
  edit: (id: string, change: (c: Conv) => Conv) => void;
  /** Scroll to a run after its conversation has opened. */
  target: RefObject<string | undefined>;
};
const count = (n: number) => (n === 1 ? "1 kysymys" : `${n} kysymystä`);

/* ---------- The rail ---------- */

function Rail({ api, path }: { api: Api; path: string }) {
  const { phone, w, dir } = api;
  const nav = useNavigate();
  const [narrow, setNarrow] = useState(false);
  const [folded, setFolded] = useState(false);
  const collapsed = narrow && !phone;
  const model = (id: string, title: string, min: number, asks: number, working = false): AgentNavModel =>
    ({
      agentId: id, href: `/c/${id}`, title, workspaceId: WS, workspaceName: WS, changedAt: T0 - min * 60_000, selected: path === `/c/${id}`, controlLabel: "",
      detail: working ? `${WS} · Työskentelee` : asks ? `${WS} · ${count(asks)}` : WS, question: asks > 0 && !working,
      activity: working ? "working" : "waiting", activityLabel: working ? "Työskentelee" : asks ? count(asks) : "Valmis",
    }) as unknown as AgentNavModel;
  const own = w.convs.filter((c) => !c.archived).map((c, i) => ({ c, row: model(c.id, c.title, 160 + i * 1440, c.qs.length, c.working) }));
  const pinned = dir === 3 && api.at !== "asetus-ehdotus" ? own : [];
  const loose = pinned.length ? [] : own;
  const base = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: path === href, onNavigate: (h) => nav(h) });
  const row = (id: string, icon: IconName, label: string, href: string) => (
    <div className="ah-rail-home-row" key={id}>
      <LinkRow href={href} onNavigate={(h: string) => nav(h)} data-testid={id} kind="home" current={path === href} className="ah-rail-home" aria-label={collapsed ? label : undefined} tooltip={collapsed ? label : undefined}>
        <Icon name={icon} /><span className="ah-rail-home-label">{label}</span>
      </LinkRow>
    </div>
  );
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={path === "/workspaces"}
      filterValue="" resultSummary="1" listState="ready"
      adaptive={{ places: [base("home", "home-link", "Etusivu", "/workspaces"), base("shares", "rail-shares", "Tuotokset", "/shares"), base("schedules", "rail-schedules", "Ajastukset", "/schedules")], search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: noop }, filter: false }}
      pages={phone || collapsed ? <>{row("rail-shares", "outputs", "Tuotokset", "/shares")}{row("rail-schedules", "clock", "Ajastukset", "/schedules")}</> : undefined}
      onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop}
      sessionActions={<button type="button" className="sj-account" aria-label="Aino Testaaja, Tilivalikko"><span>A</span>{collapsed ? null : <b>Aino Testaaja</b>}</button>}
      now={
        <>
          {pinned.length ? (
            // The place that never moves: outside the sections that sort by turn.
            <section className="sj-place" data-testid="pinned-place" aria-label="Avustajat">
              {collapsed ? null : <h2 className="ah-rail-section-title">Avustajat</h2>}
              <ul>{pinned.map((p) => <AgentNavItem key={p.c.id} {...p.row} now={T0} />)}</ul>
            </section>
          ) : null}
          <NowSections yours={loose.filter((x) => !x.c.working).map((x) => x.row)} running={loose.filter((x) => x.c.working).map((x) => x.row)} collapsed={collapsed} quiet={collapsed ? undefined : <QuietSection rows={QUIET.map((q) => model(q.id, q.title, q.min, 0))} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />
        </>
      }
    >
      <WorkspaceNavRow name={WS} href={`/workspaces/${WS}`} selected={false} />
    </WorkspaceRail>
  );
}

/* ---------- Habitat's lines ---------- */

const Line = ({ icon = "clock", children, ...rest }: { icon?: IconName; children: ReactNode; "data-testid"?: string }) => (
  <aside className="ah-wake-line ah-schedule-line" role="note" {...rest}>
    <Icon name={icon} className="ah-wake-icon" aria-hidden="true" />
    <span className="ah-wake-line-who">Habitat</span>
    <span>{children}</span>
  </aside>
);
const Go = ({ to, children, id }: { to: string; children: ReactNode; id?: string }) => {
  const nav = useNavigate();
  return <ControlButton size="inline" variant="quiet" data-testid={id} onPress={() => nav(to)}>{children}</ControlButton>;
};

function Entry({ item, api, unread }: { item: Item; api: Api; unread: boolean }) {
  switch (item.kind) {
    case "you":
      return (
        <UserMessage sourceText={item.text ?? ""} time={item.time} onCopy={noop} quote={item.quote ? (
          <div className="ah-reply-sent">
            <span className="ah-reply-quote-head"><Icon name="reply" /><span>Vastasit kysymykseen</span></span>
            <span className="ah-reply-body">{item.quote}</span>
          </div>
        ) : undefined} />
      );
    case "pi":
      return <AssistantMessage time={item.time} streamState="complete" onCopy={noop}><Markdown text={item.text ?? ""} /></AssistantMessage>;
    case "clock":
      return <UserMessage speaker="Ajastin" sourceText={item.text ?? ""} time={item.time} onCopy={noop} />;
    case "run":
      if (item.head)
        // An earlier morning the newest one already covers: one line, whole on request.
        return (
          <details className="sj-run" data-testid={item.id} data-unread={unread || undefined}>
            <summary><span className="sj-run-day">{item.day?.split(" klo")[0]}</span><span className="sj-run-head">{item.head}</span></summary>
            <Markdown text={item.text ?? ""} />
          </details>
        );
      return (
        <Line data-testid={item.id}>
          aloitti ajon Aamukatsaus ({item.n}. ajo) {item.day}.{" "}
          {item.prev ? <>Edellinen ajo: <Go to={`/c/${item.prev.to}`}>{item.prev.label}</Go> </> : null}
          <Go to="/schedules">Avaa ajastus</Go>
        </Line>
      );
    case "carry":
      return (
        <div className="sj-carry" data-testid="carry">
          <p>
            {item.head ? <>{item.head} </> : null}
            <b>Mukana edellisestä keskustelusta:</b> avoimet kysymykset ja muistiinpano.
          </p>
          <Go id="carry-previous" to={`/c/${item.prev?.to}`}>Avaa edellinen, {item.prev?.label}</Go>
          <details><summary>Näytä muistiinpano</summary><Markdown text={item.text ?? ""} /></details>
        </div>
      );
    case "squeeze":
      return (
        <div className="sj-squeeze" data-testid={item.id}>
          <p><b>Vanhempi osa tiivistettiin {item.day}.</b> Voit yhä lukea sen, mutta agentti muistaa siitä vain tämän:</p>
          <Markdown text={item.text ?? ""} />
        </div>
      );
    case "next":
      return <Line icon="archive" data-testid="next-line">arkistoi tämän keskustelun, kun ajo siirtyi uuteen. Avoimet kysymykset siirtyivät mukana. <Go id="next-open" to={`/c/${item.prev?.to}`}>Avaa {item.prev?.label}</Go></Line>;
    case "said":
      return <Line>{item.text}{item.waits ? <> <Go to="/schedules">Avaa ajastus</Go></> : null}</Line>;
    case "work":
      return <p className="sj-work" role="status"><span className="sj-pulse" />{item.text}</p>;
  }
}

/* ---------- The conversation ---------- */

function Talk({ api, conv }: { api: Api; conv: Conv }) {
  const { dir, edit } = api;
  const nav = useNavigate();
  const stream = useRef<HTMLElement>(null);
  const [details, setDetails] = useState(false);
  const [offer, setOffer] = useState<"open" | "yes" | "no">("open");
  const first = conv.unread ? conv.items.findIndex((i) => i.id === conv.unread) : -1;
  const fresh = first < 0 ? [] : conv.items.slice(first).filter((i) => i.head || i.kind === "pi");
  useLayoutEffect(() => {
    const el = stream.current;
    if (!el) return;
    const id = api.target.current ?? conv.look;
    api.target.current = undefined;
    const settle = () => {
      const at = id ? el.querySelector<HTMLElement>(`[data-entry="${id}"]`) : undefined;
      if (at instanceof HTMLElement) {
        const line = at.closest("li")?.previousElementSibling;
        const top = line?.matches('[data-kind="since-away"]') ? line : at;
        el.scrollTop += top.getBoundingClientRect().top - el.getBoundingClientRect().top - 12;
      } else el.scrollTop = el.scrollHeight;
    };
    settle();
    const frame = requestAnimationFrame(() => requestAnimationFrame(settle));
    return () => cancelAnimationFrame(frame);
  }, [conv.id]);
  const added = useRef(conv.items.length);
  useEffect(() => {
    if (conv.items.length > added.current && stream.current) stream.current.scrollTop = stream.current.scrollHeight;
    added.current = conv.items.length;
  }, [conv.items.length]);

  const add = (items: Omit<Item, "id">[], rest: Partial<Conv> = {}) => edit(conv.id, (c) => ({ ...c, ...rest, items: [...c.items, ...items.map((x, i) => ({ ...x, id: `n${c.items.length + i}` }))] }));
  const reply = (id: string, option: string) => {
    const q = QS[id];
    const n = q.options.indexOf(option);
    const said = q.replies[n] ?? "Kirjasin vastauksesi.";
    add([{ kind: "you", text: option, time: "9.12", quote: q.text }, { kind: "pi", text: said, time: "9.13" }], { qs: conv.qs.filter((x) => x !== id) });
    if (conv.qs.length === 1) api.setPanel(false);
  };
  const send = () => {
    const text = (conv.draft ?? "").trim();
    if (!text) return;
    // During a run the message waits for the report; it never steers the run.
    if (conv.working) add([{ kind: "you", text, time: "Lähtee katsauksen jälkeen" }], { draft: "" });
    else add([{ kind: "you", text, time: "9.14" }, { kind: "pi", text: "Selvä. Hoidan tämän ja kerron tuloksesta viimeistään seuraavassa katsauksessa.", time: "9.15" }], { draft: "", archived: false, foot: undefined });
  };
  const questions = conv.qs.map((id) => ({
    id, text: QS[id].text, source: "agent" as const, options: QS[id].options,
    page: { draft: "", changeDraft: noop, details: `Kysytty ${QS[id].since}\n\n${QS[id].details}`, effects: QS[id].effects, recommended: QS[id].recommended, send: (a: string) => reply(id, a) },
  }));
  const items = conv.items.map((item, i) => ({
    id: item.id, awayEntry: item.id,
    kind: item.kind === "you" || item.kind === "clock" ? "user" : item.kind === "pi" ? "assistant" : "note",
    content: <div data-entry={item.id}><Entry item={item} api={api} unread={first >= 0 && i >= first} /></div>,
  }));
  const go = api.w.convs.find((c) => !c.archived)?.id;
  const foot =
    conv.foot === "busy" && conv.working ? (
      <p className="sj-foot" data-testid="busy-foot"><Icon name="clock" /><span><b>Aamukatsaus alkoi klo 6.30.</b> Luonnoksesi on tallessa. Jos lähetät sen nyt, se menee perille katsauksen jälkeen.</span></p>
    ) : conv.foot === "moved" ? (
      <div className="sj-foot" data-testid="moved-foot">
        <Icon name="clock" /><span><b>Aamukatsaus alkoi uudessa keskustelussa klo 6.30.</b> Luonnoksesi on tallessa.</span>
        <span className="sj-foot-do">
          <ControlButton size="row" variant="primary" data-testid="moved-go" onPress={() => { if (!go) return; const draft = conv.draft; edit(conv.id, (c) => ({ ...c, draft: "" })); edit(go, (c) => ({ ...c, draft })); nav(`/c/${go}`); }}>Siirry sinne luonnoksen kanssa</ControlButton>
          <ControlButton size="row" variant="secondary" data-testid="moved-stay" onPress={() => edit(conv.id, (c) => ({ ...c, archived: false, foot: undefined }))}>Jatka tässä</ControlButton>
        </span>
      </div>
    ) : conv.foot === "offer" && offer !== "no" ? (
      <div className="sj-foot" data-testid="offer">
        <Icon name="clock" />
        {offer === "open" ? (
          <>
            <span><b>Aamukatsauksella on neljä avointa keskustelua.</b> {["", "Haluatko, että seuraava ajo jatkaa tässä?", "Haluatko, että uusi ajo ottaa avoimet asiat mukaan ja korvaa edellisen?", "Haluatko, että kaikki ajot ovat tästä lähtien tässä?"][dir]}</span>
            <span className="sj-foot-do">
              <ControlButton size="row" variant="primary" data-testid="offer-yes" onPress={() => { setOffer("yes"); api.choose(1); }}>Kyllä</ControlButton>
              <ControlButton size="row" variant="secondary" data-testid="offer-no" onPress={() => setOffer("no")}>Pidä erillisinä</ControlButton>
            </span>
          </>
        ) : (
          <><span role="status"><b>Muutettu.</b> Seuraava ajo la 19.12. klo 6.30 kokoaa samat asiat yhteen. Kolme vanhempaa keskustelua pysyvät auki, kunnes arkistoit ne.</span><span className="sj-foot-do"><Go to="/schedules">Avaa ajastus</Go><ControlButton size="inline" variant="quiet" data-testid="offer-undo" onPress={() => { setOffer("open"); api.choose(0); }}>Kumoa</ControlButton></span></>
        )}
      </div>
    ) : null;
  const panel = api.panel && questions.length ? (
    <section className="ah-view-pane" aria-label="Avoimet kysymykset" data-testid="questions-panel">
      <ViewHeader kind="view" title="Avoimet kysymykset" facts={`${conv.title} · ${questions.length} auki`} expanded={false} onToggleExpanded={noop} onClose={() => api.setPanel(false)} />
      <div className="ah-question-panel-body">
        <OpenQuestionsList questions={questions} />
      </div>
    </section>
  ) : null;
  return (
    <ViewSplit open={!!panel} expanded={false} width={420} min={340} max={560} panel={panel} onResize={noop} onReset={noop} onShowConversation={() => api.setPanel(false)}>
      <ConversationFrame>
        <AgentHeader
          title={conv.title} workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
          activityLabel={conv.archived ? "Arkistoitu" : conv.working ? "Työskentelee" : conv.qs.length ? "Odottaa vastaustasi" : "Valmis"} activityKind={conv.working ? "working" : "neutral"} activityAnimated={conv.working}
          settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
          archive={{ state: conv.archived ? "archived" : "active", eligible: !conv.working, busy: false, onArchive: () => edit(conv.id, (c) => ({ ...c, archived: true })), onRestore: () => edit(conv.id, (c) => ({ ...c, archived: false })) } as never}
        />
        {conv.memory ? (
          <details className="sj-memory" data-testid="memory">
            <summary><span>Agentti muistaa kaiken {conv.memory} alkaen. Vanhemmasta osasta se muistaa muistiinpanon.</span></summary>
            <p>Keskustelu on yhä luettavissa alusta asti. Jos vanha asia on tärkeä, pyydä agenttia lukemaan se uudelleen.</p>
          </details>
        ) : null}
        <ConversationStream label={conv.title} streamRef={stream}>
          <ConversationTimeline
            state="ready" onJumpToLatest={noop} emptyLabel={null} items={items as never}
            sinceAway={first < 0 ? undefined : { first: conv.unread, total: fresh.length, remaining: fresh.length, unreadRows: new Set(), dividerSeen: true, belowCount: 0, jump: noop }}
          />
        </ConversationStream>
        <div className="ah-composer-stack">
          <div className="ah-composer-hold">
            <Composer
              value={conv.draft ?? ""} onChange={(draft) => edit(conv.id, (c) => ({ ...c, draft }))} activity={conv.working ? "working" : "idle"} selectedWorkingMode="follow_up" onModeChange={noop}
              onSendNow={send} onSteer={send} onFollowUp={send}
              onInterrupt={() => edit(conv.id, (c) => ({ ...c, working: false, foot: undefined, items: c.items.map((i) => (i.kind === "work" ? { ...i, kind: "said", text: "Pysäytit ajon. Seuraava ajo on su 20.12. klo 6.30." } : i)) }))}
              sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
              beforeField={<>{foot}<OpenQuestionsNotice questions={questions} pressed={!!panel} onToggle={() => api.setPanel(!panel)} /></>}
            />
          </div>
        </div>
      </ConversationFrame>
    </ViewSplit>
  );
}

/* ---------- The schedule's page ---------- */

const RUN = { done: ["check", "Valmis"], asks: ["question", "Kysyi sinulta"], failed: ["warning", "Epäonnistui"] } as const;

function Schedules({ api }: { api: Api }) {
  const nav = useNavigate();
  const { dir, chosen } = api;
  const [weekly, setWeekly] = useState(false);
  const [listed, setListed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [said, setSaid] = useState("");
  const own = !weekly;
  const now = own && dir && chosen ? SETTING[dir] : SETTING[0];
  const groups = own ? runGroups(chosen ? dir : 0) : [];
  const has = (id?: string) => id && api.w.convs.some((c) => c.id === id);
  const openRun = (n: number, to?: string) => {
    api.target.current = `run-${n}`;
    nav(has(to) ? `/c/${to}` : "/c/muu");
  };
  const item = (name: string, when: string, next: string, week: boolean) => (
    <li>
      <button type="button" className="sc-row" aria-current={weekly === week ? "true" : undefined} data-testid={week ? "open-weekly" : "open-morning"} onClick={() => { setWeekly(week); setListed(false); setEditing(false); }}>
        <span className="sc-row-name">{name}</span>
        <span className="sc-row-state"><Badge label={!week && paused ? "Keskeytetty" : "Käytössä"} tone={!week && paused ? "neutral" : "success"} /></span>
        <span className="sc-row-meta"><Icon name="clock" /><span>{when}</span><span aria-hidden="true">·</span><code>{WS}</code></span>
        <span className="sc-row-meta">Seuraava ajo {next}</span>
      </button>
    </li>
  );
  const phone = api.phone;
  return (
    <section className="sc-page" data-testid="schedules-page">
      <PlaceHeader title="Ajastukset" onClose={() => nav(`/c/${api.w.convs[0].id}`)}><p>2 ajastusta käytössä.</p></PlaceHeader>
      <div className="sc-layout">
        {!phone || listed ? <ul className="sc-list" aria-label="Ajastukset">{item("Aamukatsaus", "Joka päivä klo 6.30", "la 19.12. klo 6.30", false)}{item("Viikkokooste", "Joka perjantai klo 15.00", "pe 18.12. klo 15.00", true)}</ul> : null}
        {phone && listed ? null : (
          <div className="sc-detail-pane">
            <article className="sc-detail">
              {phone ? <ControlButton className="sc-back" variant="quiet" size="row" presentation="back" data-testid="schedule-back" onPress={() => setListed(true)}>Ajastukset</ControlButton> : null}
              <header className="sc-detail-head">
                <div className="sc-detail-title"><h2>{own ? "Aamukatsaus" : "Viikkokooste"}</h2><Badge label={own && paused ? "Keskeytetty" : "Käytössä"} tone={own && paused ? "neutral" : "success"} /></div>
                <div className="sc-actions">
                  <ControlButton size="row" variant="secondary" data-testid="run-now" onPress={() => setSaid(!own || !dir || !chosen || dir === 2 ? "Ajo alkoi uudessa keskustelussa." : "Ajo alkoi avoimessa keskustelussa. Jos agentti olisi ollut kesken, ajo olisi odottanut.")}><Icon name="run" />Aja nyt</ControlButton>
                  {own ? <ControlButton size="row" variant="secondary" data-testid="pause" onPress={() => setPaused(!paused)}><Icon name={paused ? "restore" : "stop"} />{paused ? "Jatka" : "Keskeytä"}</ControlButton> : null}
                </div>
              </header>
              {said ? <p className="sc-said" role="status">{said}</p> : null}
              <div className="sc-models">
                <div className="sc-model-row"><span className="sc-model-label">Malli</span><span className="sc-model-value"><strong>Claude Sonnet 5.5</strong></span></div>
                <div className="sc-model-row" data-testid="continuity-row">
                  <span className="sc-model-label">Keskustelu</span>
                  <span className="sc-model-value"><strong>{now.value}</strong><small>{now.note}</small></span>
                  <ControlButton size="row" variant="secondary" data-testid="continuity-edit" aria-expanded={editing} onPress={() => setEditing(!editing)}>Vaihda</ControlButton>
                </div>
                {editing ? (
                  <fieldset className="sj-choice"><legend>Missä seuraava ajo alkaa?</legend>
                    {([0, 1] as const).map((n) => {
                      const s = SETTING[n ? dir || 1 : 0];
                      return (
                        <label key={n}><input type="radio" name="continuity" data-testid={`continuity-${n}`} checked={own ? chosen === n : n === 0} onChange={() => { if (own) { api.choose(n); setSaid("Muutettu. Koskee seuraavaa ajoa."); } else setSaid("Viikkokooste pysyy tässä prototyypissä ennallaan."); setEditing(false); }} /><span><b>{s.value}</b><small>{s.note}</small></span></label>
                      );
                    })}
                  </fieldset>
                ) : null}
              </div>
              <section className="sc-hero" aria-label="Aikataulu">
                <div className="sc-when"><Icon name="clock" className="sc-when-icon" /><div><p className="sc-when-main">{own ? "Joka päivä klo 6.30" : "Joka perjantai klo 15.00"}</p><p className="sc-when-sub">{own && paused ? "Ei ajoja: keskeytit tänään" : <>Seuraava ajo <strong>{own ? "la 19.12. klo 6.30" : "pe 18.12. klo 15.00"}</strong></>} · työtilassa <code>{WS}</code></p></div></div>
                <section className="sc-prompt"><h3 className="sc-label">Jokainen ajo alkaa Ajastimen viestillä</h3><ol className="ah-feed sc-feed"><li data-kind="user"><UserMessage speaker="Ajastin" sourceText={own ? PROMPT : "Kokoa viikon huollot ja myynti yhdeksi sivuksi."} onCopy={noop} /></li></ol></section>
              </section>
              {own ? (
                <section className="sj-runs" aria-labelledby="sj-runs"><h3 id="sj-runs" className="sc-label">Ajot</h3>
                  {groups.map((g) => (
                    <div key={g.rows[0].n} className="sj-group">
                      {g.title ? <p><b>{g.title}</b>{g.state ? ` · ${g.state}` : ""}</p> : null}
                      <ol className="sc-runs">{g.rows.map((r) => (
                        <li key={r.n} data-state={r.state}><button type="button" className="sc-run" data-testid={`schedule-run-${r.n}`} onClick={() => openRun(r.n, r.to)}>
                          <span className="sc-run-icon"><Icon name={RUN[r.state][0]} /></span><span className="sc-run-when">{r.when}</span><span className="sc-run-state">{RUN[r.state][1]}</span><span className="sc-run-what">{r.what}{!g.title && dir === 2 && chosen ? ` · ${g.state}` : ""}</span>
                        </button></li>
                      ))}</ol>
                    </div>
                  ))}
                  <p className="sc-note">{groups[0]?.title ? "Rivi avaa keskustelun kyseisen aamun kohdalta." : "Jokainen ajo on oma keskustelunsa."}</p>
                </section>
              ) : null}
            </article>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- One conversation about the setting, and the rest ---------- */

function Asking({ api }: { api: Api }) {
  const dir = api.dir || 1;
  const [undone, setUndone] = useState(false);
  const [draft, setDraft] = useState("");
  const [extra, setExtra] = useState<string[]>([]);
  const send = () => { if (draft.trim()) { setExtra([...extra, draft.trim()]); setDraft(""); } };
  const item = (id: string, kind: string, content: ReactNode) => ({ id, kind, content });
  return (
    <ConversationFrame>
      <AgentHeader title="Aamukatsauksen asetukset" workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} controlLabel="" detailsExpanded={false} onToggleDetails={noop} activityLabel="Valmis" settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
      <ConversationStream>
        <ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null} items={[
          item("u", "user", <UserMessage sourceText={ASK[dir]} time="9.20" onCopy={noop} />),
          item("a", "assistant", <AssistantMessage time="9.20" streamState="complete" onCopy={noop}><Markdown text={ASKED[dir]} /></AssistantMessage>),
          item("l", "note", <Line data-testid="setting-line">{undone ? "Muutos kumottiin. Jokainen ajo aloittaa uuden keskustelun." : CHANGED[dir]} Seuraava ajo la 19.12. klo 6.30. <Go id="setting-open" to="/schedules">Avaa ajastus</Go> <ControlButton size="inline" variant="quiet" data-testid="setting-undo" onPress={() => { api.choose(undone ? 1 : 0); setUndone(!undone); }}>{undone ? "Palauta" : "Kumoa"}</ControlButton></Line>),
          ...extra.flatMap((t, i) => [item(`x${i}`, "user", <UserMessage sourceText={t} time="9.22" onCopy={noop} />), item(`y${i}`, "assistant", <AssistantMessage time="9.22" streamState="complete" onCopy={noop}><Markdown text="Selvä." /></AssistantMessage>)]),
        ] as never} />
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold"><Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} /></div></div>
    </ConversationFrame>
  );
}

function Main({ api, path }: { api: Api; path: string }) {
  const nav = useNavigate();
  if (path === "/schedules") return <Schedules api={api} />;
  if (path === "/c/pyynto") return <Asking api={api} />;
  const conv = api.w.convs.find((c) => path === `/c/${c.id}`);
  if (conv) return <Talk key={conv.id} api={api} conv={conv} />;
  return <div className="sj-else"><p>Tämä sivu ei ole mukana prototyypissä.</p><ControlButton size="row" data-testid="else-back" onPress={() => nav(api.w.path)}>Takaisin</ControlButton></div>;
}

function App({ api }: { api: Api }) {
  const { pathname } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const asks = api.w.convs.filter((c) => !c.archived && c.qs.length).length;
  useEffect(() => {
    if (api.phone && api.at === "puhelin-lista") root.current?.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click();
  }, []);
  return (
    <div className="sj-app" ref={root} data-dir={api.dir} data-phone={api.phone || undefined}>
      <AppShell mobileTitle={api.w.convs.find((c) => pathname === `/c/${c.id}`)?.title ?? "Ajastukset"} navigationBadge={asks} rail={<Rail api={api} path={pathname} />} main={<Main api={api} path={pathname} />} />
    </div>
  );
}

/* ---------- The review page ---------- */

// The moment stays when the direction changes, so the same one is compared.
const params = new URLSearchParams(location.search);
const kept = { at: ATS.includes(params.get("at") ?? "") ? params.get("at")! : "paluu", today: params.get("now") === "1" };
type Show = { v?: number; at?: string; theme?: "light" | "dark"; now?: boolean };

function Review({ v }: { v: number }) {
  const [theme, setTheme] = useState(() => (document.documentElement.dataset.theme ?? "light") as "light" | "dark");
  const [at, setAt] = useState(kept.at);
  const [today, setToday] = useState(kept.today);
  const [run, setRun] = useState(0);
  const dir = (today ? 0 : v + 1) as Dir;
  const [w, setW] = useState(() => world(dir, at));
  const [panel, setPanel] = useState(false);
  const [chosen, choose] = useState<0 | 1>(dir && at !== "asetus-ehdotus" ? 1 : 0);
  const target = useRef<string | undefined>(undefined);
  const small = innerWidth <= 800;
  const wantPhone = at.startsWith("puhelin") && !small;
  simulate(wantPhone);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => simulate(false), []);
  const go = (next: string, now = false) => {
    const d = (now ? 0 : v + 1) as Dir;
    kept.at = next; kept.today = now;
    setAt(next); setToday(now); setW(world(d, next)); setPanel(false); choose(d && next !== "asetus-ehdotus" ? 1 : 0); setRun((r) => r + 1);
  };
  (window as unknown as { roundShow: (s: Show) => void }).roundShow = (s) => {
    if (s.theme) { document.documentElement.dataset.theme = s.theme; setTheme(s.theme); }
    const next = s.at && ATS.includes(s.at) ? s.at : kept.at;
    if (s.v && s.v !== v + 1) { kept.at = next; kept.today = !!s.now; document.querySelectorAll<HTMLElement>(".proto-picker-item")[s.v - 1]?.click(); }
    else flushSync(() => go(next, !!s.now));
  };
  const api: Api = { dir, at, phone: small || wantPhone, w, panel, chosen, setPanel, choose, target, edit: (id, change) => setW((x) => ({ ...x, convs: x.convs.map((c) => (c.id === id ? change(c) : c)) })) };
  const moment = momentOf(at);
  useEffect(() => { document.querySelector(`#m-${moment.id}`)?.scrollIntoView({ block: "nearest", inline: "center" }); }, [moment.id]);
  return (
    <div className="sj-review" data-small={small || undefined}>
      <header className="sj-bar">
        <p className="sj-what" data-testid="round-line">{today ? LINES[0] : <><b>{NAMES[v]}.</b> {LINES[v + 1]}</>}</p>
        <div className="sj-ctl">
          <span role="group" aria-label="Hetki">{MOMENTS.map((m) => <button key={m.id} id={`m-${m.id}`} type="button" aria-pressed={!today && moment.id === m.id} onClick={() => go(m.id)}>{m.label}</button>)}</span>
          <button id="now" type="button" aria-pressed={today} onClick={() => go("paluu", !today)}>Nyt</button>
          <button id="theme" type="button" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>Tumma</button>
        </div>
        <div className="sj-ctl sj-subs">
          <span className="sj-date">{w.date}</span>
          {today ? <span>4 keskustelua ja 9 kysymystä, vaikka avoimia asioita on 3.</span> : <span role="group" aria-label={moment.label}>{moment.subs.map(([id, l]) => <button key={id} id={`s-${id}`} type="button" aria-pressed={at === id} onClick={() => go(id)}>{dir === 3 && id === "vaihto" ? "Tiivistyksen jälkeen" : dir === 3 && id === "vaihto-vanha" ? "Vanhempi osa" : l}</button>)}</span>}
        </div>
      </header>
      <div className="sj-stage" data-phone={wantPhone || undefined}>
        <MemoryRouter key={`${dir}-${at}-${run}`} initialEntries={[w.path]}>
          <StatusBellProvider items={[]}><App api={api} /></StatusBellProvider>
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

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
const root = createRoot(document.getElementById("root")!);
const stageSink = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
const variants = NAMES.map((_, v) => () => <Review key={v} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${NAMES.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stageSink, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* Opaque preview frame. */ } },
});
