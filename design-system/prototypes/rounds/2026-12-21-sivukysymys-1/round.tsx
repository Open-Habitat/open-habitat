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
import "../../../../web/src/components/Rewind.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import { Callout } from "../../../../web/src/components/Callout";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, NativeQuestion, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { HeaderActivity } from "../../../../web/src/components/HeaderLayout";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { type AgentNavModel, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Menu } from "../../../../web/src/components/Overlays";
import { RewindSheet } from "../../../../web/src/components/Rewind";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  A, DECIDES, DETOURS, type Detour, DIRECTIONS, EDITED, make, ORIG, type Place, replyOf, SAME, SEES, SHARED, type Side, SITUATIONS, type Situation, type Same, STEPS, U, WORKSPACE, type World,
} from "./story";
import "./round.css";

// proto-conversation-branch, round 2. Axis: when a detour from a running
// conversation becomes a conversation of its own: never, when the person keeps
// it, or at once. The edited earlier message, the copy, the rewind and the
// shared-file words are round 1's and the same in every direction. NOTES.md
// has the reasoning.

export const title = "Sivukysymys 1 · milloin sivupolku on oma keskustelu";
export const check = {
  ready: ".sk-app main",
  clicks: [
    ["#s-kysyt", "[data-testid=send]", "#s-vastaus", "[data-testid=to-draft]", "[data-testid=side-close]", "[data-testid=reopen]", "#t-dia", "#s-valmis", "#s-kysyy", "#s-virhe", "[data-testid=retry]", "#s-huomenna", "#s-palaa"],
    ["#s-kysyt", "[data-testid=send]", "#s-vastaus", "[data-testid=keep]", "[data-testid=relation]", "#s-vastaus", "[data-testid=close-view]", "[data-testid=reopen]", "#t-dia", "#s-kysyy", "#s-virhe", "#s-huomenna", "#s-kopio"],
    ["#s-kysyt", "[data-testid=send]", "#s-vastaus", "[data-testid=relation]", "[data-testid=open-own]", "#t-dia", "#s-valmis", "#s-kysyy", "#s-virhe", "[data-testid=retry]", "#s-huomenna", "#s-muokkaa", "[data-testid=send]"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
type Theme = "light" | "dark";
type Framed = { d: number; s: Situation | Same; t: Detour; theme: Theme };
/** The phone preview is this same page in a 390 px frame of its own. */
const FRAMED: Framed | null = window.name.startsWith("sk:") ? JSON.parse(window.name.slice(3)) : null;
const SELF = document.currentScript?.textContent ?? "";

function usePhone() {
  const q = "(max-width: 800px)";
  const [phone, setPhone] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

type Ctx = { d: number; w: World; set: (f: (w: World) => World) => void; draft: string; setDraft: (t: string) => void };
const STATE = { working: "Työskentelee", asks: "Kysyy sinulta", done: "Valmis", rewound: "Odottaa sinua", later: "Odottaa sinua" } as const;
const busy = (s?: Side) => !!s?.turns.some((t) => !t.a && !t.failed);
const last = (s: Side) => s.turns[s.turns.length - 1];
const ask = (s: Side | undefined, name: string, q: string): Side => ({ title: s?.title ?? name, turns: [...(s?.turns ?? []), { q }] });
const retry = (s: Side): Side => ({ ...s, turns: s.turns.map((t) => (t.failed ? { q: t.q } : t)) });

/* ---------- Parts every direction shares ---------- */

const say = (id: string, text: string, time?: string, actions?: ReactNode) => ({ id, kind: "user", content: <UserMessage sourceText={text} onCopy={noop} time={time} actions={actions}><Markdown text={text} /></UserMessage> });
const reply = (id: string, text: string, time?: string) => ({ id, kind: "assistant", content: <AssistantMessage streamState="complete" time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage> });
const row = (id: string, content: ReactNode) => ({ id, kind: "notice", content });

function Working({ text }: { text: string }) {
  return <p className="sk-working" role="status"><HabitatMark state="working" size={16} />{text}</p>;
}
function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <Callout tone="danger" title="Vastausta ei saatu" action={<ControlButton size="row" variant="secondary" data-testid="retry" onPress={onRetry}>Yritä uudelleen</ControlButton>}>
      Mallin palvelin ei vastannut. Kysymyksesi on tallessa, eikä alkuperäinen työ keskeytynyt.
    </Callout>
  );
}

/** Round 1's Viestistä, the same in all three: rewind and continue apart. */
function MessageMenu({ c, i }: { c: Ctx; i: number }) {
  return (
    <Menu label="Viestin toiminnot" trigger={<Icon name="more" />} triggerPresentation="icon" triggerClassName="ah-rewind-more" triggerTestId={`message-menu-${i}`} placement="bottom end"
      items={[
        { id: "rewind", label: "Palaa tähän…", description: "Keskustelu, tiedostot tai molemmat" },
        { id: "branch", label: "Jatka erikseen…", description: "Uusi keskustelu tästä kohdasta; tämä jää ennalleen" },
      ]}
      onAction={(id) => {
        if (id === "rewind") c.set((w) => ({ ...w, rewind: true, from: i }));
        else { c.set((w) => ({ ...w, place: "draft", from: i })); c.setDraft(i === 2 ? EDITED : U[i].text); }
      }} />
  );
}

const titleOf = (w: World, p: Place) => (p === "own" ? w.own!.title : p === "branch" ? w.branch!.title : p === "copy" ? `${ORIG} (kopio)` : p === "draft" ? "Uusi keskustelu" : ORIG);

function Head({ c, phone }: { c: Ctx; phone: boolean }) {
  const { w } = c;
  const here = w.place;
  const name = titleOf(w, here);
  const working = here === "orig" ? w.orig === "working" : here === "own" ? busy(w.own) : here === "branch" ? busy(w.branch) : false;
  const label = here === "draft" ? "Luonnos" : working ? "Työskentelee" : here === "orig" ? (w.orig === "done" || w.orig === "later" ? "Odottaa sinua" : STATE[w.orig]) : "Odottaa sinua";
  // Where the detour came from and what goes on there: the person left a
  // running conversation, so its state follows them.
  const rel = here === "orig" ? null : (
    <button type="button" className="sk-rel" data-testid="relation" onClick={() => { c.set((x) => ({ ...x, place: "orig" })); c.setDraft(""); }}>
      <span aria-hidden="true">{here === "copy" ? "⧉" : "↳"}</span>
      <span className="sk-rel-name">{here === "copy" ? "Kopio" : "Jatkoa"}: {ORIG}</span>
      <span className="sk-state" data-ask={w.orig === "asks" || undefined}>{w.orig === "working" ? <HabitatMark state="working" size={14} /> : w.orig === "asks" ? <Icon name="question" /> : null}{STATE[w.orig]}</span>
    </button>
  );
  const items = [
    { id: "copy", label: "Kopioi keskustelu", description: "Uusi keskustelu samalla historialla" },
  ];
  return (
    <header className="ah-agent-header sk-head">
      <div className="ah-agent-topline">
        <div className="ah-title-row"><h1 title={name}>{name}</h1></div>
        {label === "Luonnos" ? <span className="sk-quiet">{label}</span> : <HeaderActivity label={label} mark={working ? "working" : here === "orig" && w.orig === "asks" ? "awaited" : "waiting"} kind={working ? "working" : "neutral"} />}
        <Menu label="Keskustelun toiminnot" trigger={<Icon name="more" />} triggerPresentation="icon" triggerClassName="ah-header-more" triggerTestId="conversation-menu" placement="bottom end" items={items}
          onAction={(id) => { if (id === "copy" && here === "orig") { c.set((x) => ({ ...x, copied: true, place: "copy" })); c.setDraft(""); } }} />
        <div className="ah-head-read">
          <a className="ah-header-workspace" href="#workspace" onClick={(e) => e.preventDefault()}>{WORKSPACE}</a>
          {phone ? null : rel}
        </div>
      </div>
      {phone && rel ? <div className="sk-rel-line">{rel}</div> : null}
    </header>
  );
}

function Rail({ c }: { c: Ctx }) {
  const { w } = c;
  const day = w.orig === "later" ? 1440 : 0;
  const rows: { id: Place | "k8"; name: string; act: string; age: number }[] = [
    ...(w.copied ? [{ id: "copy" as const, name: titleOf(w, "copy"), act: "waiting", age: 0 }] : []),
    ...(w.branch ? [{ id: "branch" as const, name: w.branch.title, act: busy(w.branch) ? "working" : "waiting", age: 1 }] : []),
    ...(w.own ? [{ id: "own" as const, name: w.own.title, act: busy(w.own) ? "working" : "waiting", age: day + 2 }] : []),
    { id: "orig", name: ORIG, act: w.orig === "working" ? "working" : "waiting", age: w.orig === "later" ? 12 : 4 },
    { id: "k8", name: "Avoimet palautteet luokiteltuina", act: "waiting", age: 1500 },
  ];
  const models = rows.map((r) => ({
    agentId: r.id, href: `/c/${r.id}`, title: r.name, workspaceId: WORKSPACE, workspaceName: WORKSPACE, changedAt: Date.now() - r.age * 60_000,
    selected: r.id === w.place, detail: WORKSPACE, controlLabel: "", activityLabel: r.act === "working" ? "Työskentelee" : r.id === "orig" && w.orig === "asks" ? "Kysyy sinulta" : "Odottaa sinua", activity: r.act, depth: 0,
  })) as AgentNavModel[];
  return (
    // The rows are real links in production; here they switch the story.
    // biome-ignore lint/a11y/noStaticElementInteractions: the presses land on the links inside.
    // biome-ignore lint/a11y/useKeyWithClickEvents: Enter on a link is a click.
    <div className="sk-rail" onClickCapture={(e) => {
      const id = rows.find((r) => (e.target as Element).closest(`a[href="/c/${r.id}"]`))?.id;
      if (!id) return;
      e.preventDefault();
      if (id !== "k8") { c.set((x) => ({ ...x, place: id, asking: false })); c.setDraft(""); }
    }}>
      <WorkspaceRail collapsed={false} serverLabel="Example Studio" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary={String(rows.length)} listState="ready"
        adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
        onToggle={noop} onFilter={noop} onRefresh={noop}
        sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
        now={<NowSections yours={models.filter((m) => m.agentId === "orig" && w.orig === "asks")} running={models.filter((m) => m.agentId !== "orig" || w.orig !== "asks")} />} />
    </div>
  );
}

/* ---------- The temporary answer: a card (1) and a panel (2) ---------- */

const toDraft = (c: Ctx, s: Side) => c.setDraft(`Ota huomioon: ”${(last(s).a ?? "").split("\n")[0].replace(/\*\*/g, "")}”`);
const close = (c: Ctx) => c.set((w) => ({ ...w, side: undefined, closed: w.side }));
const again = (c: Ctx) => c.set((w) => ({ ...w, side: w.side && retry(w.side), own: w.own && retry(w.own) }));

function AnswerCard({ c, side }: { c: Ctx; side: Side }) {
  const t = last(side);
  return (
    <Surface as="section" level="floating" pad="none" className="sk-card" aria-label="Sivuvastaus" data-testid="side-card">
      <header>
        <strong>Sivuvastaus</strong>
        <span className="sk-quiet">Agentti ei näe tätä</span>
        <ControlButton size="row" variant="quiet" data-testid="side-close" aria-label="Sulje sivuvastaus" onPress={() => close(c)}><Icon name="cross" /></ControlButton>
      </header>
      <div className="sk-card-body" tabIndex={0} role="region" aria-label="Kysymys ja vastaus">
        <p className="sk-q">{t.q}</p>
        {t.failed ? <Failed onRetry={() => again(c)} /> : t.a ? <Markdown text={t.a} /> : <Working text="Etsii vastausta" />}
        <p className="sk-quiet sk-sees">{SEES} Lukee tiedostoja, ei muuta niitä.</p>
      </div>
      {t.a ? (
        <footer>
          <span className="sk-quiet">Häviää, kun suljet sen</span>
          <ControlButton size="row" variant="secondary" data-testid="to-draft" onPress={() => toDraft(c, side)}>Vie viestikenttään</ControlButton>
        </footer>
      ) : null}
    </Surface>
  );
}

function turns(s: Side, c: Ctx, time?: string) {
  return s.turns.flatMap((t, i) => [
    say(`q${i}`, t.q, i ? undefined : time),
    t.failed ? row(`f${i}`, <Failed onRetry={() => again(c)} />) : t.a ? reply(`a${i}`, t.a) : row(`w${i}`, <Working text="Etsii vastausta" />),
  ]);
}

function SidePanel({ c, side, wide, setWide }: { c: Ctx; side: Side; wide: boolean; setWide: (on: boolean) => void }) {
  const [text, setText] = useState("");
  const phone = usePhone();
  const keep = () => { c.set((w) => ({ ...w, own: side, side: undefined, place: "own" })); c.setDraft(""); };
  return (
    <section className="ah-view-pane sk-panel" aria-label="Sivukeskustelu" data-testid="side-panel">
      <ViewHeader title="Sivukeskustelu" mark={<Icon name="message" />} facts="Väliaikainen · lukee tiedostoja, ei muuta niitä" expanded={wide} onToggleExpanded={() => setWide(!wide)} closeLabel="Sulje sivukeskustelu" onClose={() => close(c)} />
      {phone ? (
        <button type="button" className="sk-back" data-testid="back-to-orig" onClick={() => close(c)}>
          <span className="sk-rel-name">{ORIG}</span><span className="sk-state" data-ask={c.w.orig === "asks" || undefined}>{c.w.orig === "working" ? <HabitatMark state="working" size={14} /> : null}{STATE[c.w.orig]}</span>
        </button>
      ) : null}
      <div className="sk-panel-main">
        <ConversationStream label="Sivukeskustelu">
          <ConversationTimeline state="ready" onJumpToLatest={noop} items={[row("sees", <p className="sk-note">{SEES}</p>), ...turns(side, c)] as never} />
        </ConversationStream>
        <div className="sk-keep">
          <span>Suljettuna tämä häviää.</span>
          <ControlButton size="row" variant="quiet" data-testid="to-draft" isDisabled={!last(side).a} onPress={() => toDraft(c, side)}>Vie viestikenttään</ControlButton>
          <ControlButton size="row" variant="secondary" data-testid="keep" isDisabled={busy(side)} onPress={keep}>Säilytä keskusteluna</ControlButton>
        </div>
        <Composer value={text} onChange={setText} field={{ label: "Jatka sivukeskustelua", testId: "side-input" }} idlePlaceholder="Jatka sivukeskustelua" activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSteer={noop} onFollowUp={noop}
          onSendNow={() => { if (busy(side)) return; c.set((w) => ({ ...w, side: ask(w.side, "", text) })); setText(""); }} />
      </div>
    </section>
  );
}

/* ---------- The conversation ---------- */

function itemsOf(c: Ctx) {
  const { w } = c;
  const upTo = (n: number, menu = false) => U.slice(0, n).flatMap((u, i) => [say(`u${i}`, u.text, u.t, menu ? <MessageMenu c={c} i={i} /> : undefined), ...(i < 2 ? [reply(`r${i}`, A[i].text, A[i].t)] : [])]);
  const link = (p: Place, name: string) => <button type="button" className="sk-link" data-testid={`open-${p}`} onClick={() => { c.set((x) => ({ ...x, place: p })); c.setDraft(""); }}>{name}</button>;
  const back = link("orig", ORIG);
  if (w.place === "own")
    return [...upTo(2), row("n", <p className="sk-note" data-testid="own-note">↳ Jatkuu erikseen keskustelusta {back}, klo 10.19 vastauksen jälkeen. {SEES} {SHARED}</p>), ...turns(w.own!, c, "10.37")];
  if (w.place === "copy")
    return [...upTo(2), row("n", <p className="sk-note">⧉ Kopio keskustelusta {back} klo 10.19 vastaukseen asti. Käynnissä oleva työ jatkuu vain alkuperäisessä. {SHARED}</p>)];
  if (w.place === "draft")
    return [...upTo(w.from), row("n", <p className="sk-note">Uusi keskustelu jatkuu tästä. Viestisi klo {U[w.from].t} on kentässä muokattavana, ja {back} jää ennalleen. Mitään ei luoda ennen kuin lähetät. {SHARED}</p>)];
  if (w.place === "branch")
    return [...upTo(w.from), row("n", <p className="sk-note">↳ Jatkuu erikseen keskustelusta {back}, ennen viestiäsi klo {U[w.from].t}. {SHARED}</p>), ...turns(w.branch!, c, "10.38")];
  if (w.orig === "rewound") return upTo(w.from, true);
  const linked = [w.own ? { p: "own" as const, n: w.own.title } : null, w.copied ? { p: "copy" as const, n: titleOf(w, "copy") } : null].filter((x) => !!x);
  const list = upTo(3, true);
  if (linked.length) list.splice(4, 0, row("apart", <p className="sk-under">↳ Jatkettu erikseen: {linked.map((x, i) => <span key={x.p}>{i ? ", " : ""}{link(x.p, x.n)}</span>)}</p>));
  if (w.branch) list.push(row("branched", <p className="sk-under">↳ Jatkettu erikseen: {link("branch", w.branch.title)}</p>));
  if (w.orig === "working" || w.orig === "asks") list.push(row("steps", (
    <ul className="sk-steps" aria-label="Agentin työ">
      {STEPS.slice(0, w.step + 1).map((s, i) => <li key={s}>{i < w.step || w.orig === "asks" ? <Icon name="check" /> : <HabitatMark state="working" size={16} />}{s}</li>)}
    </ul>
  )));
  if (w.orig === "asks") list.push(row("ask", <NativeQuestion kind="confirm" prompt="Kahdessa lainauksessa on vastaajan nimi. Poistanko nimet?" choices={[]} value="" state="open" onChange={noop} onRespond={() => c.set((x) => ({ ...x, orig: "working" }))} />));
  if (w.orig === "done" || w.orig === "later") list.push(reply("r2", A[2].text, A[2].t));
  if (w.orig === "later") list.push(say("u3", "Lisää raportin loppuun yhteenvetotaulukko teemoista.", "tänään 9.05"), reply("r3", "Taulukko on raportin lopussa. Siinä ovat teemat, tyytyväisten osuudet ja mainintojen määrät.", "tänään 9.06"));
  return list;
}

const HINT = [
  "Sivukysymys. Vastaus tulee tähän kentän ylle eikä keskeytä työtä.",
  "Sivukysymys. Vastaus aukeaa viereen eikä keskeytä työtä.",
  "Uusi keskustelu tästä. Tämä jatkaa työtään, ja siirryt uuteen.",
];

function Scene({ c }: { c: Ctx }) {
  const { w, d } = c;
  const phone = usePhone();
  const [width, setWidth] = useState(480);
  const [wide, setWide] = useState(false);
  const stream = useRef<HTMLDivElement>(null);
  const orig = w.place === "orig";
  const working = orig ? w.orig === "working" || w.orig === "asks" : w.place === "own" ? busy(w.own) : w.place === "branch" ? busy(w.branch) : false;
  // The answers arrive and the original goes on by themselves.
  const waiting = busy(w.side) || busy(w.own) || busy(w.branch);
  const { set } = c;
  useEffect(() => {
    if (!waiting) return;
    const t = window.setTimeout(() => set((x) => {
      const fill = (s: Side | undefined, first: string): Side | undefined => s && { ...s, turns: s.turns.map((q, i) => (q.a || q.failed ? q : { ...q, a: i ? DETOURS[x.detour].more : first })) };
      return { ...x, side: fill(x.side, replyOf(d, x.detour)), own: fill(x.own, replyOf(2, x.detour)), branch: fill(x.branch, DETOURS.dia.own) };
    }), 4000);
    return () => window.clearTimeout(t);
  }, [waiting, set, d]);
  useEffect(() => {
    if (w.orig !== "working" || w.step >= STEPS.length - 1) return;
    const t = window.setTimeout(() => set((x) => ({ ...x, step: x.step + 1 })), 6000);
    return () => window.clearTimeout(t);
  }, [w.orig, w.step, set]);
  // The newest is in view, also when a card or a question takes room.
  const mark = JSON.stringify([w.place, w.orig, w.step, w.side, w.own, w.branch, w.closed]);
  useLayoutEffect(() => {
    const down = () => stream.current?.querySelectorAll<HTMLElement>(".ah-conversation-stream").forEach((el) => { el.scrollTop = el.scrollHeight; });
    down();
    const ts = [60, 200].map((ms) => window.setTimeout(down, ms));
    return () => ts.forEach(window.clearTimeout);
  }, [mark]);

  const send = () => {
    const q = c.draft.trim();
    if (!q) return;
    c.setDraft("");
    const name = q === DETOURS[w.detour].q ? DETOURS[w.detour].title : q.length > 42 ? `${q.slice(0, 40)}…` : q;
    if (orig && w.asking) {
      set((x) => d === 2 ? { ...x, asking: false, own: ask(undefined, name, q), place: "own" } : { ...x, asking: false, closed: undefined, side: ask(d === 1 ? x.side : undefined, name, q) });
    } else if (w.place === "draft") set((x) => ({ ...x, branch: ask(undefined, q === EDITED ? "Raportti yhdelle dialle" : name, q), place: "branch" }));
    else if (w.place === "own") set((x) => ({ ...x, own: ask(x.own, "", q) }));
    else if (w.place === "branch") set((x) => ({ ...x, branch: ask(x.branch, "", q) }));
    else set((x) => ({ ...x, closed: undefined }));
  };
  const before = !orig ? undefined : (
    <>
      {d === 0 && w.side ? <AnswerCard c={c} side={w.side} /> : null}
      {w.closed && !w.side ? <p className="sk-closed" role="status">{d === 0 ? "Sivuvastaus" : "Sivukeskustelu"} suljettu.<button type="button" className="sk-link" data-testid="reopen" onClick={() => set((x) => ({ ...x, side: x.closed, closed: undefined }))}>Avaa uudelleen</button></p> : null}
      {(w.orig === "working" || w.orig === "asks") && !w.asking && !(d === 1 && w.side) ? (
        <div className="sk-ask"><ControlButton size="row" variant="quiet" data-testid="ask-aside" onPress={() => { set((x) => ({ ...x, asking: true })); document.querySelector<HTMLElement>("[data-testid=message-input]")?.focus(); }}><Icon name="message" /> {d === 2 ? "Kysy uudessa keskustelussa" : w.side ? "Kysy muuta sivussa" : "Kysy sivussa"}</ControlButton></div>
      ) : null}
    </>
  );
  const quote = orig && w.asking ? (
    <div className="sk-hint" data-testid="aside-hint"><Icon name="message" /><span>{HINT[d]}</span><ControlButton size="inline" variant="quiet" onPress={() => set((x) => ({ ...x, asking: false }))}>Peru</ControlButton></div>
  ) : undefined;
  return (
    <div className="sk-scene" ref={stream} data-asking={(orig && w.asking) || undefined}>
      <AppShell mobileTitle={titleOf(w, w.place)} rail={<Rail c={c} />}
        main={
          <ViewSplit open={d === 1 && orig && !!w.side} expanded={wide} width={width} min={360} max={760} onResize={(n) => setWidth(Math.max(360, Math.min(760, n)))} onReset={() => setWidth(480)} onShowConversation={() => setWide(false)}
            panel={d === 1 && orig && w.side ? <SidePanel c={c} side={w.side} wide={wide} setWide={setWide} /> : null}>
            <ConversationFrame>
              <Head c={c} phone={phone} />
              <ConversationStream label={titleOf(w, w.place)}><ConversationTimeline key={w.place} state="ready" onJumpToLatest={noop} items={itemsOf(c) as never} /></ConversationStream>
              <Composer value={c.draft} onChange={c.setDraft} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send}
                onInterrupt={orig ? () => set((x) => ({ ...x, orig: "done" })) : noop} beforeField={before} fieldQuote={quote} />
              {orig && w.rewind ? (
                <RewindSheet time={U[w.from].t} previewState="ready" busy={w.orig === "working" || w.orig === "asks"} onCancel={() => set((x) => ({ ...x, rewind: false }))}
                  onGo={() => { set((x) => ({ ...x, rewind: false, asking: false, orig: "rewound" })); c.setDraft(U[w.from].text); }}
                  preview={{ schema_version: 1, agent_id: "orig", entry_key: `u${w.from}`, own: 3 - w.from, replies: 3 - w.from, checkpoint: true, files: [{ path: "raportti.md", change: "modified", additions: 46, deletions: 9 }] as never, files_more: 0, file_errors: 0, commands: [], commands_more: 0 }} />
              ) : null}
            </ConversationFrame>
          </ViewSplit>
        } />
    </div>
  );
}

/* ---------- The review page ---------- */

const draftFor = (s: Situation | Same, t: Detour) => (s === "kysyt" ? DETOURS[t].q : s === "muokkaa" ? EDITED : "");

function Story({ d, s, t }: { d: number; s: Situation | Same; t: Detour }) {
  const [w, setW] = useState(() => make(d, s, t));
  const [draft, setDraft] = useState(() => draftFor(s, t));
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}><Scene c={{ d, w, set: setW, draft, setDraft }} /></StatusBellProvider>
    </MemoryRouter>
  );
}

function PhoneFrame(cfg: Framed) {
  const css = [...document.head.querySelectorAll("style")].map((x) => x.textContent).join("\n");
  const html = `<!doctype html><html lang="fi" data-theme="${cfg.theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  return <div className="sk-phone"><iframe name={`sk:${JSON.stringify(cfg)}`} srcDoc={html} title="Puhelin 390" /></div>;
}

/** Kept over a change of direction, so the same moment is compared. */
const kept: { s: Situation | Same; t: Detour; phone: boolean } = { s: "vastaus", t: "luku", phone: false };

function Review({ d }: { d: number }) {
  const [s, setS] = useState(kept.s);
  const [t, setT] = useState(kept.t);
  const [phone, setPhone] = useState(kept.phone);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme as Theme);
  const [run, setRun] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => document.documentElement.style.setProperty("--lab-h", `${bar.current?.offsetHeight ?? 0}px`);
    fit();
    const o = new ResizeObserver(fit);
    if (bar.current) o.observe(bar.current);
    return () => o.disconnect();
  }, []);
  const go = (next: Situation | Same) => { kept.s = next; setS(next); setRun((n) => n + 1); };
  const pick = (id: string, on: boolean, label: string, press: () => void) => <button key={id} id={id} type="button" aria-pressed={on} onClick={press}>{label}</button>;
  return (
    <>
      <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
        <p className="lab-axis"><b>{DIRECTIONS[d]}.</b> {DECIDES[d]}</p>
        <div className="lab-row">
          <span className="lab-l">Tilanne</span>
          {SITUATIONS.map((x) => pick(`s-${x.id}`, s === x.id, x.label, () => go(x.id)))}
        </div>
        <div className="lab-row">
          <span className="lab-l">Sivupolku</span>
          {pick("t-luku", t === "luku", "Nopea luku", () => { kept.t = "luku"; setT("luku"); setRun((n) => n + 1); })}
          {pick("t-dia", t === "dia", "Toinen versio", () => { kept.t = "dia"; setT("dia"); setRun((n) => n + 1); })}
          <span className="lab-sep" /><span>Samat kaikissa</span>
          {SAME.map((x) => pick(`s-${x.id}`, s === x.id, x.label, () => go(x.id)))}
          <span className="lab-sep" />
          <span className="lab-wide">{pick("w-phone", phone, "Puhelin", () => { kept.phone = !phone; setPhone(!phone); })}</span>
          {([["light", "Päivä"], ["dark", "Yö"]] as [Theme, string][]).map(([id, l]) => pick(`theme-${id}`, theme === id, l, () => { document.documentElement.dataset.theme = id; setTheme(id); }))}
        </div>
      </div>
      <div className="sk-app" data-phone={phone || undefined}>
        {phone ? <PhoneFrame key={`${run}${theme}`} d={d} s={s} t={t} theme={theme} /> : <Story key={run} d={d} s={s} t={t} />}
      </div>
    </>
  );
}

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
if (FRAMED) {
  document.documentElement.dataset.theme = FRAMED.theme;
  root.render(<div className="sk-app sk-whole"><Story d={FRAMED.d} s={FRAMED.s} t={FRAMED.t} /></div>);
} else {
  document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
  const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
  let revision = 0;
  const variants = DIRECTIONS.map((_, d) => () => <Review key={++revision} d={d} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + DIRECTIONS.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
  document.body.append(picker);
  new Function("stage", "variants", "history", pickerSource)(stage, variants, {
    replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* Opaque preview frame. */ } },
  });
}
