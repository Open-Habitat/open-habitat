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
import "../../../../web/src/components/Switcher.css";
import "../../../../web/src/app/composerStack.css";
import type { RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { ContextRing } from "../../../../web/src/components/ContextRing";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OpenQuestionsList, OpenQuestionsNotice } from "../../../../web/src/components/OpenQuestions";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { TextArea } from "../../../../web/src/components/Primitives";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { Badge } from "../../../../web/src/components/Status";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Switcher, type SwitcherItem } from "../../../../web/src/components/Switcher";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { ATS, type Conv, type Dir, find, has, hint, type Item, LINES, MOMENTS, momentOf, NAMES, type Note, PLAIN, PROMPT, QS, RENT_ASK, RENT_DRAFT, RENT_NOTE, RENT_REPLY, rentConv, squeezeNow, STEPS, type World, world, WS } from "./data";
import "./round.css";

// schedule-continues-conversation, round 2: what happens to the conversation
// when it fills. 1 it changes by itself, 2 it proposes first, 3 it is folded
// in place. Everything but the parts named .sj- is a production component.
// Moments are addressed with ?v=1..3&at=<ATS> and window.roundShow (NOTES.md).

export const title = "Kun jatkuva aamukatsaus täyttyy";
export const check = {
  ready: ".sj-app .ah-app-shell",
  clicks: [
    ["#m-ennen", "#m-korjaus", '[data-testid="take-akku"]', "#s-korjaus-valmis", "#m-puhe", "#s-puhe-aamu", "#m-iso", '[data-testid="steps"] summary', "#m-loma", "#s-loma-kaksi", "#m-haku", '[role="option"][aria-selected="true"]', "#s-haku-kysy", "#s-haku-ajastus"],
    ["#s-aamu-itse", "#m-ennen", '[data-testid="offer-yes"]', "#m-korjaus", '[data-testid="take-akku"]', '[data-testid="note-done"]', "#m-puhe", "#s-puhe-aamu", "#m-iso", '[data-testid="offer-yes"]', "#m-loma", "#m-haku", '[role="option"][aria-selected="true"]', "#s-haku-ajastus"],
    ["#m-ennen", "#m-korjaus", '[data-testid="take-akku"]', "#s-korjaus-valmis", "#m-puhe", "#s-puhe-aamu", "#m-iso", "#m-loma", '[data-testid="fold"] > summary', "#s-loma-kaksi", "#m-haku", '[role="option"][aria-selected="true"]', "#s-haku-kysy", "#s-haku-ajastus"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const T0 = Date.now();
const MODEL = "anthropic/claude-sonnet-5-5";
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: WS } as never;
const SPEECH = { onOpenSettings: noop, deps: { mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream"); }, now: () => Date.now(), setInterval: (f: () => void, ms: number) => window.setInterval(f, ms), clearInterval: (id: number) => window.clearInterval(id) } } as never;
const QUIET = [{ id: "aukiolo", title: "Talven aukioloajat", min: 60 * 26 }, { id: "sivut", title: "Verkkosivun kuvat", min: 60 * 74 }];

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
  setW: (change: (w: World) => World) => void;
  panel?: string;
  setPanel: (p?: string) => void;
  search?: string;
  setSearch: (q?: string) => void;
  edit: (id: string, change: (c: Conv) => Conv) => void;
  editNote: (key: string, change: (n: Note) => Note) => void;
  /** An entry to show once its conversation is open; n tells repeats apart. */
  spot: { id?: string; n: number };
  jump: (id?: string) => void;
};
const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);
const asks = (n: number) => count(n, "kysymys", "kysymystä");

/** The conversation that holds an entry, also inside a fold. */
const holder = (w: World, id: string) => w.convs.find((c) => c.items.some((i) => i.id === id || i.children?.some((x) => x.id === id)));

/* ---------- The rail ---------- */

function Rail({ api, path }: { api: Api; path: string }) {
  const { phone, w } = api;
  const nav = useNavigate();
  const [narrow, setNarrow] = useState(false);
  const [folded, setFolded] = useState(false);
  const collapsed = narrow && !phone;
  const model = (id: string, title: string, min: number, open: number): AgentNavModel =>
    ({
      agentId: id, href: `/c/${id}`, title, workspaceId: WS, workspaceName: WS, changedAt: T0 - min * 60_000, selected: path === `/c/${id}`, controlLabel: "",
      detail: open ? `${WS} · ${asks(open)}` : WS, question: open > 0, activity: "waiting", activityLabel: open ? asks(open) : "Valmis",
    }) as unknown as AgentNavModel;
  const own = w.convs.filter((c) => !c.archived).map((c, i) => model(c.id, c.title, 60 + i * 900, c.qs.length));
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
      adaptive={{ places: [base("home", "home-link", "Etusivu", "/workspaces"), base("shares", "rail-shares", "Tuotokset", "/shares"), base("schedules", "rail-schedules", "Ajastukset", "/schedules")], search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => api.setSearch("") }, filter: false }}
      pages={phone || collapsed ? <>{row("rail-shares", "outputs", "Tuotokset", "/shares")}{row("rail-schedules", "clock", "Ajastukset", "/schedules")}</> : undefined}
      onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop}
      sessionActions={<button type="button" className="sj-account" aria-label="Aino Testaaja, Tilivalikko"><span>A</span>{collapsed ? null : <b>Aino Testaaja</b>}</button>}
      now={<NowSections yours={own} running={[]} collapsed={collapsed} quiet={collapsed ? undefined : <QuietSection rows={QUIET.map((q) => model(q.id, q.title, q.min, 0))} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />}
    >
      <WorkspaceNavRow name={WS} href={`/workspaces/${WS}`} selected={false} />
    </WorkspaceRail>
  );
}

/* ---------- The conversation's entries ---------- */

const Line = ({ icon = "clock", children, ...rest }: { icon?: IconName; children: ReactNode; "data-testid"?: string }) => (
  <aside className="ah-wake-line ah-schedule-line" role="note" {...rest}>
    <Icon name={icon} className="ah-wake-icon" aria-hidden="true" />
    <span className="ah-wake-line-who">Habitat</span>
    <span>{children}</span>
  </aside>
);
const Do = ({ on, children, id }: { on: () => void; children: ReactNode; id?: string }) => <ControlButton size="inline" variant="quiet" data-testid={id} onPress={on}>{children}</ControlButton>;

function Entry({ item, api }: { item: Item; api: Api }) {
  const nav = useNavigate();
  const see = (key = "nyt") => <Do id="note-open" on={() => api.setPanel(key)}>Näytä ja korjaa</Do>;
  const note = item.note ? api.w.notes[item.note] : undefined;
  const sum = note ? <>Agentti muistaa {item.kind === "moved" ? "edellisestä" : "siitä"} <b>{count(note.lines.length, "asian", "asiaa")}</b>{note.left.length ? `, ${note.left.length} jäi pois` : ""}.</> : null;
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
      return (
        <>
          <AssistantMessage time={item.time} streamState="complete" onCopy={noop}><Markdown text={item.text ?? ""} /></AssistantMessage>
          {item.to ? <p className="sj-from">Lähde: <Do id="from-old" on={() => { const c = holder(api.w, item.to!.conv); if (c) { api.jump(item.to!.conv); nav(`/c/${c.id}`); } }}>{PLAIN} {item.to.label}</Do></p> : null}
        </>
      );
    case "run":
      if (item.head)
        return (
          <details className="sj-run" data-testid={item.id}>
            <summary><span className="sj-run-day">{item.day}</span><span className="sj-run-head">{item.head}</span></summary>
            <Markdown text={item.text ?? ""} />
          </details>
        );
      return <Line data-testid={item.id}>aloitti ajon {PLAIN} ({item.n}. ajo) {item.day} klo 6.30. <Do on={() => nav("/schedules")}>Avaa ajastus</Do></Line>;
    case "moved": {
      const [prev, ...older] = item.earlier ?? [];
      return (
        <div className="sj-card" data-testid="moved">
          <p>{item.why ? `${item.why} ` : null}{sum}</p>
          <p className="sj-card-do">
            {note ? <ControlButton size="row" variant="secondary" data-testid="note-open" onPress={() => api.setPanel(item.note)}>Näytä ja korjaa</ControlButton> : null}
            {prev ? <Do id="previous" on={() => nav(`/c/${prev.conv}`)}>Avaa {prev.label}{prev.unread ? `, ${count(prev.unread, "aamu", "aamua")} lukematta` : ""}</Do> : null}
            {older.map((o) => <Do key={o.conv} on={() => nav(`/c/${o.conv}`)}>{o.label}{o.unread ? `, ${o.unread} lukematta` : ""}</Do>)}
          </p>
        </div>
      );
    }
    case "fold":
      return <Fold item={item} api={api} />;
    case "notice":
      return item.text === "puhe" ? (
        <Line icon="recap" data-testid="notice">kokosi vanhemmat aamut muistiinpanoon, jotta tilaa riittää. Vuokrapyöristä agentti muistaa kaiken sanasta sanaan. {see()}</Line>
      ) : (
        <Line icon="recap" data-testid="notice">kokosi ennen ajoa aamut {item.text} muistiinpanoon. {sum}{item.why ? " Uudemmat päivät se muistaa kokonaan." : ""} {see()}</Line>
      );
    case "next":
      return <Line icon="archive" data-testid="next-line">arkistoi tämän keskustelun, kun se täyttyi. <Do id="next-open" on={() => nav(`/c/${item.to?.conv}`)}>Avaa {item.to?.label}</Do></Line>;
    case "said":
      return <Line icon="forward">{item.text} {item.to ? <Do on={() => nav(`/c/${item.to?.conv}`)}>{item.to.label}</Do> : null}</Line>;
    case "work":
      return <p className="sj-work" role="status"><span className="sj-pulse" />{item.text}</p>;
    case "steps":
      return (
        <details className="sj-run" data-testid="steps">
          <summary><span className="sj-run-day">Ajon vaiheet</span><span className="sj-run-head">{item.text}</span></summary>
          <ol className="sj-steps">{STEPS.map(([t, s], i) => <li key={t} data-full={i === 2 || undefined}><span>{t}</span>{s}</li>)}</ol>
        </details>
      );
  }
}

/** Direction 3: the older part where it always was, whole on request. */
function Fold({ item, api }: { item: Item; api: Api }) {
  const inside = !!api.spot.id && !!item.children?.some((c) => c.id === api.spot.id);
  const [open, setOpen] = useState(inside);
  const [all, setAll] = useState(inside);
  useLayoutEffect(() => { if (inside) { setOpen(true); setAll(true); } }, [api.spot.n]);
  const kids = item.children ?? [];
  const shown = all ? kids : kids.slice(-12);
  const days = new Set(kids.filter((k) => k.kind === "run").map((k) => k.day)).size;
  return (
    <details className="sj-fold" data-testid="fold" open={open} onToggle={(e) => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open); }}>
      <summary><Icon name="recap" /><span><b>{item.text}</b> · {days} aamua{item.unread ? `, ${item.unread} lukematta` : ""}<small>Agentti muistaa tästä muistiinpanon</small></span></summary>
      {open ? (
        <div className="sj-fold-in">
          {shown.length < kids.length ? <ControlButton size="row" variant="quiet" data-testid="fold-all" onPress={() => setAll(true)}>Näytä alusta asti</ControlButton> : null}
          {shown.map((c) => <div key={c.id} data-entry={c.id} data-who={c.kind}><Entry item={c} api={api} /></div>)}
        </div>
      ) : null}
    </details>
  );
}

/* ---------- What the agent remembers ---------- */

function NotePanel({ api, conv, id, onDone }: { api: Api; conv: Conv; id: string; onDone: () => void }) {
  const nav = useNavigate();
  const note = api.w.notes[id];
  const [editing, setEditing] = useState<string>();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const before = api.dir === 2 && !!conv.offer;
  const edit = (change: (n: Note) => Note) => api.editNote(id, change);
  const source = (src: string, day: string) => {
    const c = holder(api.w, src);
    return c ? <Do on={() => { if (api.phone) api.setPanel(); api.jump(src); nav(`/c/${c.id}`); }}>{day}</Do> : <span>{day}</span>;
  };
  const add = (key: string, words: string, day: string, src: string) => edit((n) => ({ ...n, lines: [...n.lines, { id: key, text: words, day, src, mine: true }], left: n.left.filter((l) => l.id !== key), changes: [...n.changes, words] }));
  const save = (line: string) => {
    const t = text.trim();
    setEditing(undefined);
    if (t && t !== note.lines.find((l) => l.id === line)?.text) edit((n) => ({ ...n, lines: n.lines.map((l) => (l.id === line ? { ...l, text: t, mine: true } : l)), changes: [...n.changes, t] }));
  };
  const hits = q.trim().length > 2 ? find(api.w, q, !before).filter((h) => h.item.kind !== "run" && !note.lines.some((l) => l.src === h.item.id)).slice(-4).reverse() : [];
  return (
    <section className="ah-view-pane" aria-label="Mitä agentti muistaa" data-testid="note-panel">
      <ViewHeader kind="view" mark={<Icon name="recap" />} title="Mitä agentti muistaa" facts={note.of} expanded={false} onToggleExpanded={noop} onClose={() => api.setPanel()} />
      <div className="sj-note">
        <p className="sj-note-lead">{before ? "Tämä tulisi mukaan uuteen keskusteluun. Korjaa, mikä on väärin tai puuttuu." : "Vanhemmasta osasta agentti muistaa vain tämän. Keskustelu itse on tallessa ja luettavissa."}</p>
        <ul className="sj-lines">
          {note.lines.map((l) => (
            <li key={l.id} data-mine={l.mine || undefined}>
              {editing === l.id ? (
                <form onSubmit={(e) => { e.preventDefault(); save(l.id); }}>
                  <TextArea label="Muistiinpanon rivi" rows={3} value={text} onChange={setText} />
                  <span className="sj-do"><ControlButton size="row" variant="primary" data-testid={`save-${l.id}`} onPress={() => save(l.id)}>Tallenna</ControlButton><ControlButton size="row" variant="secondary" onPress={() => setEditing(undefined)}>Peru</ControlButton></span>
                </form>
              ) : (
                <>
                  <p>{l.text}</p>
                  <span className="sj-do">{source(l.src, l.day)}{l.mine ? <small>Sinun sanasi</small> : null}
                    <span className="sj-end"><Do id={`edit-${l.id}`} on={() => { setEditing(l.id); setText(l.text); }}>Korjaa</Do><Do id={`drop-${l.id}`} on={() => edit((n) => ({ ...n, lines: n.lines.filter((x) => x.id !== l.id), changes: [...n.changes, `Unohda: ${l.text}`] }))}>Poista</Do></span>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
        {note.left.length ? (
          <>
            <h3>Jäi pois</h3>
            <ul className="sj-left">
              {note.left.map((l) => <li key={l.id}><span>{l.name}<small>{l.why} · {source(l.src, l.day)}</small></span><ControlButton size="row" variant="secondary" data-testid={`take-${l.id}`} onPress={() => add(l.id, l.add, l.day, l.src)}>Ota mukaan</ControlButton></li>)}
            </ul>
          </>
        ) : null}
        <h3><label htmlFor="sj-miss">Puuttuuko jotain muuta?</label></h3>
        <input id="sj-miss" className="sj-input" data-testid="note-find" value={q} placeholder="Hae keskustelusta, esim. avain" autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        {q.trim().length > 2 ? (
          <ul className="sj-left" data-testid="note-hits">
            {hits.map((h) => <li key={h.item.id}><span>{h.item.text?.replace(/[*#|]|Huomenta\. /g, "").slice(0, 150)}<small>{h.item.kind === "you" ? "Sinä" : "Agentti"} · {source(h.item.id, h.item.day ?? "")}</small></span><ControlButton size="row" variant="secondary" data-testid={`found-${h.item.id}`} onPress={() => { add(h.item.id, h.item.text ?? "", h.item.day ?? "", h.item.id); setQ(""); }}>Ota mukaan</ControlButton></li>)}
            {hits.length ? null : <li><span>Ei osumia. Voit myös kertoa asian agentille viestillä.</span></li>}
          </ul>
        ) : null}
        <h3>{before ? "Siirtyy sellaisenaan" : api.dir === 3 ? "Pysyi sellaisenaan" : "Siirtyi sellaisenaan"}</h3>
        <ul className="sj-kept">{note.kept.map((k) => <li key={k}>{api.dir === 3 ? k.replace("ei siirry", "ei ole enää voimassa") : k}</li>)}{conv.draft && api.at.endsWith("kesken") ? <li>Lähettämätön viestisi</li> : null}{conv.worker ? <li>Käynnissä oleva työ: {conv.worker}</li> : null}</ul>
      </div>
      {before || note.changes.length ? (
        <footer className="sj-note-foot">
          <span role="status">{note.changes.length ? count(note.changes.length, "korjaus", "korjausta") : ""}</span>
          <ControlButton size="row" variant="primary" data-testid="note-done" onPress={onDone}>{before ? "Vaihda nyt" : "Kerro agentille"}</ControlButton>
        </footer>
      ) : null}
    </section>
  );
}

/** For those who want figures: how much fits, and where the limit is. */
function RoomPanel({ api, conv }: { api: Api; conv: Conv }) {
  const n = (k: number) => `${k} 000`;
  const memory = conv.items.some((i) => i.kind === "moved" || i.kind === "fold") ? 2 : 0;
  return (
    <section className="ah-view-pane" aria-label="Kontekstin käyttö" data-testid="room-panel">
      <ViewHeader kind="view" mark={<Icon name="gauge" />} title="Kontekstin käyttö" facts={`${n(conv.used)} tokenia`} expanded={false} onToggleExpanded={noop} onClose={() => api.setPanel()} />
      <div className="sj-note">
        <dl className="sj-room"><dt>Ohjeet ja työkalut</dt><dd>{n(35)}</dd>{memory ? <><dt>Muistiinpano</dt><dd>{n(memory)}</dd></> : null}<dt>Keskustelu</dt><dd>{n(conv.used - 35 - memory)}</dd><dt>Aamun raja</dt><dd>{n(100)}</dd><dt>Mallille mahtuu</dt><dd>1 000 000</dd></dl>
        <p className="sj-note-lead">{api.dir === 3 ? "Kun aamun ajo alkaa rajan yläpuolelta, vanhempi osa kootaan muistiinpanoon." : "Kun aamun ajo alkaisi rajan yläpuolelta, se jatkaa uudessa keskustelussa."} Raja on alempi kuin mallin tila, koska pitkä keskustelu tekee jokaisesta ajosta kalliimman.</p>
      </div>
    </section>
  );
}

/* ---------- The conversation ---------- */

const answerTo = (words: string) => {
  const t = words.toLowerCase();
  const out = [
    /42/.test(t) ? "Vaihdoin kevätkirjeeseen hinnaksi 42 €." : "", /akku|kanerva/.test(t) ? "Kysyn valmistajalta tänään Kanervan akusta." : "",
    /avain/.test(t) ? "Kuljettaja saa tiedon vara-avaimesta." : "",
  ].filter(Boolean);
  return out.length ? out.join(" ") : "Otin sen huomioon.";
};
const OFFERS = {
  swap: ["Jatketaanko uudessa keskustelussa?", "Kysyn uudelleen huomenna. Jos et vastaa, vaihdan itse ti 5.1.", "Vaihda nyt", "Ei vielä"],
  "swap-last": ["Jatketaanko uudessa keskustelussa?", "Jos et vastaa, vaihdan itse huomisaamuna.", "Vaihda nyt", "Ei vielä"],
  topic: ["Vuokrapyöristä on puhuttu pitkään.", "Jatketaanko niistä omassa keskustelussa? Aamukatsaus pysyy tässä.", "Jatka omassa", "Jatka tässä"],
  weekly: ["Vuoden kuitit eivät mahtuneet yhteen ajoon.", "Haluatko, että käyn kuitit jatkossa läpi joka viikko?", "Joka viikko", "Pidä näin"],
} as const;

function Talk({ api, conv }: { api: Api; conv: Conv }) {
  const { dir, edit, w } = api;
  const nav = useNavigate();
  const stream = useRef<HTMLElement>(null);
  const [details, setDetails] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const first = conv.unread ? conv.items.findIndex((i) => i.id === conv.unread) : -1;
  const fresh = first < 0 ? [] : conv.items.slice(first).filter((i) => i.head || i.kind === "pi" || i.kind === "fold");
  const settle = (id?: string) => {
    const el = stream.current;
    if (!el) return;
    const at = id ? el.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id)}"]`) : undefined;
    if (!at) { el.scrollTop = el.scrollHeight; return; }
    if (id === api.spot.id) { at.dataset.hit = ""; at.querySelector<HTMLDetailsElement>("details.sj-run")?.setAttribute("open", ""); }
    const line = at.closest("li")?.previousElementSibling;
    const top = line?.matches('[data-kind="since-away"]') ? line : at;
    el.scrollTop += top.getBoundingClientRect().top - el.getBoundingClientRect().top - (id === api.spot.id ? 60 : 12);
  };
  useLayoutEffect(() => {
    const id = api.spot.id && holder(w, api.spot.id)?.id === conv.id ? api.spot.id : conv.look;
    settle(id);
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => settle(id)));
    return () => cancelAnimationFrame(frame);
  }, [conv.id, api.spot.n]);
  const added = useRef(conv.items.length);
  useEffect(() => {
    if (conv.items.length === added.current) return;
    added.current = conv.items.length;
    settle();
    // The panel closes in the same step and keeps the old reading place.
    const late = window.setTimeout(() => settle(), 60);
    return () => clearTimeout(late);
  }, [conv.items.length]);

  const add = (items: Omit<Item, "id">[], rest: Partial<Conv> = {}) => edit(conv.id, (c) => ({ ...c, ...rest, items: [...c.items, ...items.map((x, i) => ({ ...x, id: `n${c.items.length + i}` }))] }));
  const reply = (id: string, option: string) => {
    const q = QS[id];
    add([{ kind: "you", text: option, time: "9.12", quote: q.text }, { kind: "pi", text: q.replies[q.options.indexOf(option)] ?? "Kirjasin vastauksesi.", time: "9.13" }], { qs: conv.qs.filter((x) => x !== id) });
    if (conv.qs.length === 1) api.setPanel();
  };
  /** Direction 2, on the person's word: the same handoff as Jatkumo. */
  const swap = () => {
    const today = w.day.split(" ")[1];
    const span = `14.12.–${today}`;
    const fixed = w.notes.nyt.lines.some((l) => l.text.includes("42"));
    api.setW((x) => ({
      ...x,
      notes: { ...x.notes, nyt: { ...x.notes.nyt, changes: [] } },
      convs: [
        { id: "uusi", title: PLAIN, qs: conv.qs, draft: conv.draft, worker: conv.worker, used: 39, items: [{ id: "moved-u", kind: "moved", note: "nyt", why: "Vaihdoit uuteen keskusteluun.", earlier: [{ label: span, conv: conv.id }] }, { id: "u-pi", kind: "pi", text: fixed ? "Jatketaan tästä. Kevätkirje ja koulun kyydit odottavat vastaustasi." : "Jatketaan tästä. Kevätkirje ja koulun kyydit odottavat vastaustasi. Muistiinpanossa huolto maksaa 37 €.", time: "8.12" }] },
        ...x.convs.map((c) => (c.id === conv.id ? { ...c, title: `${PLAIN} · ${span}`, archived: true, offer: undefined, qs: [], draft: "", worker: undefined, items: [...c.items, { id: "next-u", kind: "next" as const, to: { label: PLAIN, conv: "uusi" } }] } : c)),
      ],
    }));
    api.setPanel();
    nav("/c/uusi");
  };
  const tell = () => {
    const note = w.notes[api.panel ?? "nyt"];
    if (dir === 2 && conv.offer) return swap();
    const words = note.changes.join("\n- ");
    api.editNote(api.panel ?? "nyt", (n) => ({ ...n, changes: [] }));
    add([{ kind: "you", text: `Korjasin muistiinpanoa:\n- ${words}`, time: "8.10" }, { kind: "pi", text: `Kiitos. ${answerTo(words)}`, time: "8.11" }], { qs: conv.qs.map((q) => (q === "kirje" && /42/.test(words) ? "kirje-ok" : q)) });
    api.setPanel();
  };
  const accept = () => {
    if (conv.offer === "topic") {
      api.setW((x) => ({ ...x, notes: { ...x.notes, vuokra: RENT_NOTE }, convs: [rentConv(), ...x.convs.map((c) => (c.id === conv.id ? { ...c, offer: undefined, items: [...c.items, { id: "split", kind: "said" as const, text: "Jatkoit vuokrapyöristä omassa keskustelussa.", to: { label: "Avaa Kesän vuokrapyörät", conv: "vuokra" } }] } : c))] }));
      nav("/c/vuokra");
    } else if (conv.offer === "weekly") add([{ kind: "you", text: "Joka viikko.", time: "8.20" }, { kind: "pi", text: "Selvä. Käyn kuitit läpi maanantaisin, joten kuukauden ensimmäinen ajo ei enää kasva näin suureksi.", time: "8.20" }], { offer: undefined });
    else swap();
  };
  const setNoteOf = (of: string) => api.editNote("nyt", (n) => ({ ...n, of }));
  const send = () => {
    const text = (conv.draft ?? "").trim();
    if (!text) return;
    if (api.at === "puhe" && text === RENT_DRAFT && conv.id === "aamu" && !conv.items.some((i) => i.id === RENT_ASK.id)) {
      if (dir === 3) {
        edit(conv.id, (c) => ({ ...c, draft: "", items: [...c.items, RENT_ASK, { id: "work", kind: "work", text: "Agentti kokoaa vanhempia aamuja muistiinpanoon. Se vastaa sen jälkeen." }] }));
        timer.current = window.setTimeout(() => {
          edit(conv.id, (c) => squeezeNow({ ...c, items: c.items.filter((i) => i.id !== "work" && i.id !== RENT_ASK.id) }, [RENT_ASK, RENT_REPLY]));
          setNoteOf("14.12.–12.1.");
        }, 2200);
      } else edit(conv.id, (c) => ({ ...c, draft: "", used: 101, offer: dir === 2 ? "topic" : undefined, items: [...c.items, RENT_ASK, RENT_REPLY] }));
      return;
    }
    // Something the note lost comes back by asking, too.
    const hit = find(w, text.replace(/[?.!]/g, "").split(" ").sort((a, b) => b.length - a.length)[0] ?? "", true)[0]?.item;
    add([{ kind: "you", text, time: "9.14" }, hit ? { kind: "pi", text: `Luin tämän keskustelun vanhemmasta osasta: ${hit.text?.replace("Huomenta. ", "")}`, time: "9.15", to: { label: hit.day ?? "", conv: hit.id } } : { kind: "pi", text: "Selvä. Kerron tuloksesta viimeistään seuraavassa katsauksessa.", time: "9.15" }], { draft: "", archived: false });
  };
  const questions = conv.qs.map((id) => ({
    id, text: QS[id].text, source: "agent" as const, options: QS[id].options,
    page: { draft: "", changeDraft: noop, details: `Kysytty ${QS[id].since}\n\n${QS[id].details}`, effects: QS[id].effects, recommended: QS[id].recommended, send: (a: string) => reply(id, a) },
  }));
  const items = conv.items.map((item) => ({
    id: item.id, awayEntry: item.id,
    kind: item.kind === "you" ? "user" : item.kind === "pi" ? "assistant" : "note",
    content: <div data-entry={item.id}><Entry item={item} api={api} /></div>,
  }));
  const offer = conv.offer ? OFFERS[conv.offer] : undefined;
  const swapping = conv.offer === "swap" || conv.offer === "swap-last";
  const n = w.notes.nyt;
  const foot = (
    <>
      {conv.worker ? <p className="sj-strip" data-testid="worker"><span className="sj-pulse" />{conv.worker}</p> : null}
      {offer ? (
        <div className="sj-foot" data-testid="offer">
          <Icon name="forward" />
          <span><b>{offer[0]}</b> {swapping ? `Mukaan tulee ${count(n.lines.length, "asia", "asiaa")}, ${n.left.length} jää pois. ` : ""}{offer[1]}</span>
          <span className="sj-foot-do">
            <ControlButton size="row" variant="primary" data-testid="offer-yes" onPress={accept}>{offer[2]}</ControlButton>
            {swapping ? <ControlButton size="row" variant="secondary" data-testid="offer-see" onPress={() => api.setPanel("nyt")}>Näytä ja korjaa</ControlButton> : null}
            <ControlButton size="row" variant="secondary" data-testid="offer-no" onPress={() => { edit(conv.id, (c) => ({ ...c, offer: undefined })); api.setPanel(); }}>{offer[3]}</ControlButton>
          </span>
        </div>
      ) : null}
    </>
  );
  const pane =
    api.panel === "questions" && questions.length ? (
      <section className="ah-view-pane" aria-label="Avoimet kysymykset" data-testid="questions-panel">
        <ViewHeader kind="view" title="Avoimet kysymykset" facts={`${conv.title} · ${questions.length} auki`} expanded={false} onToggleExpanded={noop} onClose={() => api.setPanel()} />
        <div className="ah-question-panel-body"><OpenQuestionsList questions={questions} /></div>
      </section>
    ) : api.panel === "room" ? <RoomPanel api={api} conv={conv} />
    : api.panel && w.notes[api.panel] ? <NotePanel api={api} conv={conv} id={api.panel} onDone={tell} /> : null;
  return (
    <ViewSplit open={!!pane} expanded={false} width={400} min={320} max={560} panel={pane} onResize={noop} onReset={noop} onShowConversation={() => api.setPanel()}>
      <ConversationFrame>
        <AgentHeader
          title={conv.title} workspaceLabel={WS} workspaceHref={`/workspaces/${WS}`} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
          activityLabel={conv.archived ? "Arkistoitu" : conv.qs.length ? "Odottaa vastaustasi" : "Valmis"} activityKind="neutral"
          settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
          contextIndicator={<ContextRing usage={{ phase: "known", tokens: conv.used * 1000, window: 1_000_000, autoCompaction: true, reserve: 16_384, model: "Claude Sonnet 5.5" }} open={api.panel === "room"} onToggle={() => api.setPanel(api.panel === "room" ? undefined : "room")} />}
          archive={{ state: conv.archived ? "archived" : "active", eligible: true, busy: false, onArchive: () => edit(conv.id, (c) => ({ ...c, archived: true })), onRestore: () => edit(conv.id, (c) => ({ ...c, archived: false })) } as never}
        />
        <ConversationStream label={conv.title} streamRef={stream}>
          <ConversationTimeline
            state="ready" onJumpToLatest={() => settle()} emptyLabel={null} items={items as never}
            sinceAway={first < 0 ? undefined : { first: conv.unread, total: fresh.length, remaining: fresh.length, unreadRows: new Set(), dividerSeen: true, belowCount: 0, jump: noop }}
          />
        </ConversationStream>
        <div className="ah-composer-stack">
          <div className="ah-composer-hold">
            <Composer
              value={conv.draft ?? ""} onChange={(draft) => edit(conv.id, (c) => ({ ...c, draft }))} activity="idle" selectedWorkingMode="follow_up" onModeChange={noop}
              onSendNow={send} onSteer={send} onFollowUp={send}
              sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
              beforeField={<>{foot}<OpenQuestionsNotice questions={questions} pressed={api.panel === "questions"} onToggle={() => api.setPanel(api.panel === "questions" ? undefined : "questions")} /></>}
            />
          </div>
        </div>
      </ConversationFrame>
    </ViewSplit>
  );
}

/* ---------- The schedule's page ---------- */

const HOW = [
  "",
  "Jatkaa avoimessa keskustelussa. Kun se täyttyy, ajo alkaa uudessa ja vanha arkistoituu.",
  "Jatkaa avoimessa keskustelussa. Kun se täyttyy, agentti ehdottaa uutta.",
  "Jatkaa avoimessa keskustelussa. Kun se täyttyy, vanhempi osa kootaan muistiinpanoon.",
];

function Schedules({ api }: { api: Api }) {
  const nav = useNavigate();
  const { w } = api;
  const [said, setSaid] = useState("");
  const [paused, setPaused] = useState(false);
  const live = w.convs.find((c) => !c.archived) ?? w.convs[0];
  const runs = (items: Item[]) => items.filter((i) => i.kind === "run").reverse();
  const groups = w.convs.flatMap((c) => {
    const fold = c.items.find((i) => i.kind === "fold");
    const own = { title: c.title, state: c.archived ? "arkistoitu" : "auki", conv: c.id, rows: runs(c.items) };
    return fold ? [own, { title: `${PLAIN}, muistiinpanossa ${fold.text}`, state: "", conv: c.id, rows: runs(fold.children ?? []) }] : [own];
  }).filter((g) => g.rows.length);
  const what = (i: Item) => i.head ?? "Raportti";
  return (
    <section className="sc-page" data-testid="schedules-page">
      <PlaceHeader title="Ajastukset" onClose={() => nav(`/c/${live.id}`)}><p>1 ajastus käytössä.</p></PlaceHeader>
      <div className="sc-layout sj-one">
        <div className="sc-detail-pane">
          <article className="sc-detail">
            <header className="sc-detail-head">
              <div className="sc-detail-title"><h2>{PLAIN}</h2><Badge label={paused ? "Keskeytetty" : "Käytössä"} tone={paused ? "neutral" : "success"} /></div>
              <div className="sc-actions">
                <ControlButton size="row" variant="secondary" data-testid="run-now" onPress={() => setSaid("Ajo alkoi avoimessa keskustelussa.")}><Icon name="run" />Aja nyt</ControlButton>
                <ControlButton size="row" variant="secondary" data-testid="pause" onPress={() => setPaused(!paused)}><Icon name={paused ? "restore" : "stop"} />{paused ? "Jatka" : "Keskeytä"}</ControlButton>
              </div>
            </header>
            {said ? <p className="sc-said" role="status">{said}</p> : null}
            <div className="sc-models">
              <div className="sc-model-row"><span className="sc-model-label">Malli</span><span className="sc-model-value"><strong>Claude Sonnet 5.5</strong></span></div>
              <div className="sc-model-row"><span className="sc-model-label">Varamalli</span><span className="sc-model-value"><strong>Claude Haiku 5.5</strong><small>Sille mahtuu vähemmän, joten keskustelu täyttyy aiemmin.</small></span></div>
              <div className="sc-model-row"><span className="sc-model-label">Keskustelu</span><span className="sc-model-value"><strong>Jatkuu samassa</strong><small>{HOW[api.dir]}</small></span></div>
              <div className="sc-model-row"><span className="sc-model-label">Muisti</span><span className="sc-model-value"><strong>{count(w.notes.nyt.lines.length, "asia", "asiaa")} vanhemmasta osasta</strong></span><ControlButton size="row" variant="secondary" data-testid="schedule-note" onPress={() => { nav(`/c/${live.id}`); api.setPanel("nyt"); }}>Näytä ja korjaa</ControlButton></div>
            </div>
            <section className="sc-hero" aria-label="Aikataulu">
              <div className="sc-when"><Icon name="clock" className="sc-when-icon" /><div><p className="sc-when-main">Joka päivä klo 6.30</p><p className="sc-when-sub">{paused ? "Ei ajoja: keskeytit tänään" : "Seuraava ajo huomenna klo 6.30"} · työtilassa <code>{WS}</code></p></div></div>
              <section className="sc-prompt"><h3 className="sc-label">Jokainen ajo alkaa Ajastimen viestillä</h3><ol className="ah-feed sc-feed"><li data-kind="user"><UserMessage speaker="Ajastin" sourceText={PROMPT} onCopy={noop} /></li></ol></section>
            </section>
            <section className="sj-runs" aria-labelledby="sj-runs"><h3 id="sj-runs" className="sc-label">Ajot</h3>
              {groups.map((g, gi) => (
                <details key={g.title} className="sj-group" open={gi === 0} data-testid={`runs-${gi}`}>
                  <summary><b>{g.title}</b>{g.state ? ` · ${g.state}` : ""} · {count(g.rows.length, "ajo", "ajoa")}</summary>
                  <ol className="sc-runs">{g.rows.map((r) => (
                    <li key={r.id} data-state="done"><button type="button" className="sc-run" data-testid={`schedule-${r.id}`} onClick={() => { api.jump(r.id); nav(`/c/${g.conv}`); }}>
                      <span className="sc-run-icon"><Icon name="check" /></span><span className="sc-run-when">{r.day}</span><span className="sc-run-state">Valmis</span><span className="sc-run-what">{what(r)}</span>
                    </button></li>
                  ))}</ol>
                </details>
              ))}
            </section>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ---------- Search, and the rest ---------- */

function Search({ api }: { api: Api }) {
  const nav = useNavigate();
  const q = api.search ?? "";
  const [selected, select] = useState(0);
  const [closed, close] = useState<string[]>([]);
  const terms = q.split(/\s+/).filter((t) => t.length > 2);
  const hits = find(api.w, q);
  const targets: { conv: string; id?: string }[] = [];
  const items: SwitcherItem[] = [];
  const line = (i: Item) => (i.text ?? "").replace(/[*#|\n]+/g, " ").replace("Huomenta. ", "");
  const who = (i: Item) => (i.kind === "you" ? "Sinä" : "Agentti");
  for (const c of api.w.convs) {
    const mine = hits.filter((h) => h.conv.id === c.id).reverse();
    if (terms.length ? !mine.length : c.archived) continue;
    const rest = mine.slice(1);
    const open = !closed.includes(c.id);
    items.push({ kind: "conversation", key: c.id, title: c.title, titleTerms: [], workspace: WS, mark: "waiting" as never, archived: c.archived, ago: mine[0]?.item.day, line: mine[0] ? { who: who(mine[0].item), text: line(mine[0].item), terms } : undefined, more: rest.length ? { count: rest.length, open } : undefined });
    targets.push({ conv: c.id, id: mine[0]?.item.id });
    if (open) for (const h of rest) { items.push({ kind: "hit", key: h.item.id, who: who(h.item), text: line(h.item), terms, ago: h.item.day ?? "" }); targets.push({ conv: c.id, id: h.item.id }); }
  }
  return (
    <Switcher
      open={api.search !== undefined} query={q} items={items} selected={selected} heading={terms.length ? undefined : "Viimeksi avatut"} empty="Ei osumia." foot="Valitse nuolilla, avaa Enterillä"
      words={{ dialog: "Hae keskusteluista", placeholder: "Hae keskusteluista", previous: "Edellinen", archived: "Arkistoitu", more: (n) => `${n} muuta`, moreLabel: (n, o) => (o ? "Piilota muut osumat" : `Näytä ${n} muuta osumaa`) }}
      onQuery={(x) => { api.setSearch(x); select(0); }} onSelect={select} onClose={() => api.setSearch()}
      onExpand={(i, open) => { const id = targets[i]?.conv; close(open ? closed.filter((x) => x !== id) : [...closed, id]); }}
      onChoose={(i) => { const t = targets[i]; if (!t) return; api.setSearch(); api.jump(t.id); nav(`/c/${t.conv}`); }}
    />
  );
}

function Main({ api, path }: { api: Api; path: string }) {
  const nav = useNavigate();
  if (path === "/schedules") return <Schedules api={api} />;
  const conv = api.w.convs.find((c) => path === `/c/${c.id}`);
  if (conv) return <Talk key={conv.id} api={api} conv={conv} />;
  return <div className="sj-else"><p>Tämä sivu ei ole mukana prototyypissä.</p><ControlButton size="row" data-testid="else-back" onPress={() => nav(api.w.path)}>Takaisin</ControlButton></div>;
}

function App({ api }: { api: Api }) {
  const { pathname } = useLocation();
  const waiting = api.w.convs.filter((c) => !c.archived && c.qs.length).length;
  return (
    <div className="sj-app" data-dir={api.dir} data-phone={api.phone || undefined}>
      <AppShell mobileTitle={api.w.convs.find((c) => pathname === `/c/${c.id}`)?.title ?? "Ajastukset"} navigationBadge={waiting} rail={<Rail api={api} path={pathname} />} main={<Main api={api} path={pathname} />} />
      <Search api={api} />
    </div>
  );
}

/* ---------- The review page ---------- */

// The moment stays when the direction changes, so the same one is compared.
const params = new URLSearchParams(location.search);
const kept = { at: ATS.includes(params.get("at") ?? "") ? params.get("at")! : "aamu" };
type Show = { v?: number; at?: string; theme?: "light" | "dark" };

function Review({ v }: { v: number }) {
  const dir = (v + 1) as Dir;
  const [theme, setTheme] = useState(() => (document.documentElement.dataset.theme ?? "light") as "light" | "dark");
  const [at, setAt] = useState(() => (has(dir, kept.at) ? kept.at : "aamu"));
  const [runs, setRuns] = useState(0);
  const [w, setW] = useState(() => world(dir, at));
  const [panel, setPanel] = useState<string | undefined>(w.panel);
  const [search, setSearch] = useState<string | undefined>(w.search);
  const [spot, setSpot] = useState<{ id?: string; n: number }>({ n: 0 });
  const small = innerWidth <= 800;
  const wantPhone = at.startsWith("puhelin") && !small;
  simulate(wantPhone);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => simulate(false), []);
  const go = (to: string) => {
    const next = has(dir, to) ? to : "aamu";
    const fresh = world(dir, next);
    kept.at = next;
    setAt(next); setW(fresh); setPanel(fresh.panel); setSearch(fresh.search); setSpot({ n: 0 }); setRuns((r) => r + 1);
  };
  (window as unknown as { roundShow: (s: Show) => void }).roundShow = (s) => {
    if (s.theme) { document.documentElement.dataset.theme = s.theme; setTheme(s.theme); }
    const next = s.at && ATS.includes(s.at) ? s.at : kept.at;
    if (s.v && s.v !== v + 1) { kept.at = next; document.querySelectorAll<HTMLElement>(".proto-picker-item")[s.v - 1]?.click(); }
    else flushSync(() => go(next));
  };
  const api: Api = {
    dir, at, phone: small || wantPhone, w, setW, panel, setPanel, search, setSearch, spot,
    jump: (id) => setSpot((s) => ({ id, n: s.n + 1 })),
    edit: (id, change) => setW((x) => ({ ...x, convs: x.convs.map((c) => (c.id === id ? change(c) : c)) })),
    editNote: (key, change) => setW((x) => ({ ...x, notes: { ...x.notes, [key]: change(x.notes[key]) } })),
  };
  const moment = momentOf(at);
  useEffect(() => { document.querySelector(`#m-${moment.id}`)?.scrollIntoView({ block: "nearest", inline: "center" }); }, [moment.id]);
  const subs = moment.subs.filter(([id]) => has(dir, id));
  return (
    <div className="sj-review" data-small={small || undefined}>
      <header className="sj-bar">
        <p className="sj-what" data-testid="round-line"><b>{NAMES[v]}.</b> {LINES[dir]}</p>
        <div className="sj-ctl">
          <span role="group" aria-label="Hetki">{MOMENTS.map((m) => <button key={m.id} id={`m-${m.id}`} type="button" aria-pressed={moment.id === m.id} onClick={() => go(m.id)}>{m.label}</button>)}</span>
          <button id="theme" type="button" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>Tumma</button>
        </div>
        <div className="sj-ctl sj-subs">
          <span className="sj-date">{w.day}</span>
          {subs.length ? <span role="group" aria-label={moment.label}>{subs.map(([id, l]) => <button key={id} id={`s-${id}`} type="button" aria-pressed={at === id} onClick={() => go(id)}>{l}</button>)}</span> : null}
          <span className="sj-hint">{hint(dir, at.startsWith("puhelin") ? (at === "puhelin" ? "aamu" : "korjaus") : at)}</span>
        </div>
      </header>
      <div className="sj-stage" data-phone={wantPhone || undefined}>
        <MemoryRouter key={`${at}-${runs}`} initialEntries={[w.path]}>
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
