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
import "../../../../web/src/components/Shares.css";
import "../../../../web/src/app/ReceivedShare.css";
import type { ItemSharing } from "../../../../web/src/app/internalShares";
import { AccountShelf } from "../../../../web/src/components/Account";
import { BashToolCard } from "../../../../web/src/components/BashToolCard";
import { Callout } from "../../../../web/src/components/Callout";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, ToolRow, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OfferActions, OfferCard, OfferMark } from "../../../../web/src/components/OfferCard";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { type ViewSummary, type ViewVisibility, viewDownload, viewFacts } from "../../../../web/src/components/ViewOffer";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { internalSharesText } from "../../../../web/src/text/internalShares";
import { arrive, CHANGE, earlier, end, MADE, now, PEOPLE, previous, put, share, TITLE, type V, type World, WORLDS } from "./world";
import "./round.css";

// A share that follows its output. Axis: how much the owner controls each
// update. 1 every new version goes out at once; 2 it goes out and the owner
// can take it back; 3 the agent proposes and the owner publishes. The card,
// its share menu and the panel are production; the status line under the
// card, the strip over the output and the recipient's update parts are the
// round's own. NOTES.md has the reasoning.

export const title = "Elävä jako 1 · kuka päättää päivityksestä";
export const check = {
  ready: ".lj-app main",
  clicks: [
    ["#w-ennen", "[data-v='1'] .ah-offer-hit", ".ah-view-pane [data-testid=view-sharing-level]", "[data-testid=view-sharing-menu] .ah-share-levels > button:nth-child(2)", ".ah-share-people li:nth-child(7) input", "[data-testid=view-sharing-save]", "#w-uusi", "[data-testid=told-2] button", "#p-matti", "[data-row=list]", "#play", "[data-testid=show-new]", "#h-on", "#w-virhe", "[data-row=list]", "#w-linkki", "#p-aino", "[data-testid=link-move]", "#w-poistettu", "#p-matti", "#w-lopetettu", "[data-testid=dismiss]", "[data-row=folder]"],
    ["#w-uusi", "#w-virhe", "[data-v='3'] .ah-offer-hit", ".ah-view-pane [data-testid=back-2]", "#play", ".ah-view-pane [data-testid=back-4]", "#w-virhe", "#p-matti", "[data-row=list]", "#p-aino", "[data-v='3'] [data-testid=go-back]", "#p-matti", "[data-row=list]", "#h-on", "#w-linkki", "#p-aino", "#w-lopetettu", "#w-poistettu", "#p-matti"],
    ["#w-uusi", "[data-v='2'] [data-testid=compare]", "[data-testid=segment-live]", "[data-testid=segment-new]", ".ah-view-pane [data-testid=publish]", "#w-virhe", "#p-matti", "[data-row=list]", "#play", "#p-aino", "[data-v='4'] [data-testid=publish]", "#p-matti", "[data-row=list]", "#h-on", "#w-linkki", "#p-aino", "#w-poistettu", "#theme-contrast"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Seuraa aina", "2 Voit palata", "3 Agentti ehdottaa"];
const axes = [
  "Jokainen uusi versio näkyy saajille heti. Omistaja voi vain lopettaa jaon.",
  "Uusi versio menee jakoon itsestään. Omistajan kortti kertoo, mitä meni, ja aiempaan voi palata.",
  "Agentti valmistelee uuden version. Saajat näkevät sen, kun omistaja painaa Julkaise.",
];
type Persona = "aino" | "matti";
type Ctx = { w: World; set: (f: (w: World) => World) => void; history: boolean };
const versionsOf = (w: World) => Array.from({ length: w.n }, (_, i) => (i + 1) as V);
const viewOf = (v: V): ViewSummary => ({ view_id: `v${v}`, title: TITLE, entry: "index.html", files: 1, bytes: 48_000 + v * 700, created_at: "2026-12-17T08:42:00Z" });

/** The menu's own promise has to change with the share. */
const PROMISE = [
  "Jaat tuotoksen, et yhtä versiota. Kun agentti tekee uuden version, he näkevät sen heti. Julkinen linkki ei päivity itsestään.",
  "Jaat tuotoksen, et yhtä versiota. Uudet versiot menevät jakoon itsestään, ja voit palata aiempaan. Julkinen linkki ei päivity itsestään.",
  "Jaat tuotoksen, et yhtä versiota. He näkevät uuden version, kun julkaiset sen. Julkinen linkki ei päivity itsestään.",
];

/* ---------- The output itself ---------- */

function PriceList({ v }: { v: V }) {
  const rows = [
    ["PT-104", "Pellavatakki", "149 €"], ["LK-210", "Laukku, kierrätyskangas", v === 1 ? "79 €" : "89 €"], ["NP-087", "Neulepaita", "95 €"],
    ["HV-032", "Huivi", "39 €"], ["ST-118", "Sadetakki", "129 €"],
  ].filter((r) => v !== 3 || r[0] !== "ST-118");
  const codes = v > 2;
  return (
    <div className="lj-doc" data-shows={v}>
      <p>Example Studio · kevät 2027</p>
      <h3>{TITLE}</h3>
      <table>
        <thead><tr>{codes ? <th>Koodi</th> : null}<th>Tuote</th><th>Suositushinta</th></tr></thead>
        <tbody>{rows.map(([code, name, price]) => <tr key={code}>{codes ? <td>{code}</td> : null}<td>{name}</td><td>{price}</td></tr>)}</tbody>
      </table>
      <p>Hinnat sisältävät arvonlisäveron. Myynti alkaa 1.3.</p>
    </div>
  );
}

/* ---------- Aino: the card, its panel and the conversation ---------- */

function publishOf(c: Ctx, v: V): ViewVisibility | undefined {
  const { w, set } = c;
  if (w.ended?.why === "deleted" || (v !== w.n && v !== w.live && w.pub !== v)) return undefined;
  const sharing: ItemSharing | undefined = v !== w.n && v !== w.live ? undefined : {
    named: true, available: true, directory: async () => PEOPLE,
    recipients: w.live ? w.people.map((s) => ({ ...PEOPLE.find((p) => p.subject === s)!, removed: false })) : [],
    save: async (people, privateOnly) => set((x) => { const next = share(x, people); return privateOnly && x.pub === v ? { ...next, pub: null } : next; }),
  };
  const on = w.pub === v;
  return {
    public: on, maxDays: 30, sharing, onDuration: noop,
    until: on ? "2027-01-16T10:00:00Z" : undefined, url: on ? "https://share.example.org/hinnasto" : undefined,
    onPublic: (yes) => set((x) => ({ ...x, pub: yes ? v : null })),
  };
}

type Line = { icon: IconName; tone?: "ok" | "wait"; text: string; act?: ReactNode };
/** What the owner is told about one version, and the one thing to do. */
function lineOf(c: Ctx, v: V, compare?: () => void): Line | undefined {
  const { w, set } = c;
  if (w.ended) return v === w.n && w.ended.why === "withdrawn" ? { icon: "lock", text: `Lopetit jaon klo ${w.ended.at}. Kukaan muu ei enää näe tätä.` } : undefined;
  if (!w.live) return undefined;
  const live = v === w.live;
  if (live) {
    if (w.d === 0) return { icon: "eye", tone: "ok", text: w.n === 1 ? "Muut näkevät aina uusimman version" : `Muut ovat nähneet tämän klo ${w.at} alkaen` };
    if (w.d === 1) {
      const back = previous(w);
      if (w.held) return { icon: "restore", tone: "ok", text: `Palautit tämän jakoon klo ${w.at}. Uudet versiot odottavat.` };
      if (!back) return { icon: "eye", tone: "ok", text: "Muut näkevät tämän. Uudet versiot menevät jakoon itsestään." };
      return { icon: "check", tone: "ok", text: `Meni jakoon klo ${w.at}`, act: <ControlButton size="row" variant="secondary" data-testid="go-back" onPress={() => set((x) => put(x, back))}><Icon name="restore" /> Palauta klo {MADE[back]}</ControlButton> };
    }
    return { icon: "check", tone: "ok", text: v === 1 ? "Muut näkevät tämän version" : `Julkaisit tämän klo ${w.at}` };
  }
  if (v === w.n) {
    const others = `Muut näkevät version klo ${MADE[w.live]}`;
    if (w.d === 1) return { icon: "clock", tone: "wait", text: `Ei jaossa. ${others}.`, act: <ControlButton size="row" variant="secondary" data-testid="resume" onPress={() => set((x) => put(x, x.n))}>Jaa tämä ja jatka</ControlButton> };
    return {
      icon: "clock", tone: "wait", text: `Odottaa julkaisua. ${others}.`,
      act: <><ControlButton size="row" variant="primary" data-testid="publish" onPress={() => set((x) => put(x, x.n))}>Julkaise</ControlButton>{compare ? <ControlButton size="row" variant="quiet" data-testid="compare" onPress={compare}>Vertaa</ControlButton> : null}</>,
    };
  }
  if (w.pulled.includes(v)) return { icon: "restore", text: "Vedit takaisin jaosta" };
  if (!w.out[v]) return { icon: "eyeOff", text: "Ei ollut jaossa" };
  return { icon: "clock", text: "Aiempi versio, ei enää jaossa" };
}

function StatusLine({ line }: { line: Line }) {
  return (
    <span className="lj-line" data-tone={line.tone}>
      <span><Icon name={line.icon} />{line.text}</span>
      {line.act ? <span className="lj-line-acts">{line.act}</span> : null}
    </span>
  );
}

type Setter = (v: V | null) => void;
function Card({ c, v, panel, setPanel }: { c: Ctx; v: V; panel: V | null; setPanel: Setter }) {
  const { w, set } = c;
  const gone = w.ended?.why === "deleted";
  const line = lineOf(c, v, () => setPanel(v));
  const publish = publishOf(c, v);
  const names = v === w.live ? w.people.map((s) => ({ ...PEOPLE.find((p) => p.subject === s)!, removed: false })) : [];
  const stale = v === w.n && w.pub && w.pub !== v;
  return (
    <div className="ah-offer-row lj-card" data-v={v}>
      <OfferCard data-testid="view-offer" aria-label={`Näkymä: ${TITLE}`} kind="view" title={TITLE} inert={gone}
        facts={gone ? [`Poistettu klo ${w.ended!.at}`] : [...viewFacts(viewOf(v)), `klo ${MADE[v]}`]}
        sharing={names.length ? { named: true, available: true, recipients: names, directory: async () => PEOPLE, save: async () => {} } : undefined}
        until={w.pub === v ? "2027-01-16T10:00:00Z" : undefined}
        open={panel === v} onToggle={() => setPanel(panel === v ? null : v)}
        actions={<OfferActions label={TITLE} publish={publish} onTab={noop} download={viewDownload(viewOf(v))} />}
        status={gone || (!line && !stale && w.pub !== v) ? null : (
          <>
            {line ? <StatusLine line={line} /> : null}
            {w.pub === v && v !== w.n ? <StatusLine line={{ icon: "globe", text: "Julkinen linkki näyttää tämän version" }} /> : null}
            {stale ? <StatusLine line={{ icon: "globe", text: `Julkinen linkki näyttää yhä version klo ${MADE[w.pub!]}`, act: <ControlButton size="row" variant="secondary" data-testid="link-move" onPress={() => set((x) => ({ ...x, pub: x.n }))}>Vie linkkiin</ControlButton> }} /> : null}
          </>
        )}
      />
    </div>
  );
}

/** Over the opened output: direction 2 lists what went out, direction 3
 * compares the proposal with what the others see. */
function Strip({ c, v, setPanel }: { c: Ctx; v: V; setPanel: Setter }) {
  const { w, set } = c;
  if (!w.live || w.d === 0) return null;
  if (w.d === 2) {
    if (w.live === w.n) return null;
    const line = lineOf(c, w.n)!;
    return (
      <div className="lj-strip">
        <Segmented size="row" label="Kumpi versio näkyy tässä" value={v === w.live ? "live" : "new"} onChange={(x) => setPanel(x === "live" ? w.live : w.n)}
          options={[{ id: "new", label: `Uusi, klo ${MADE[w.n]}` }, { id: "live", label: `Muut näkevät, klo ${MADE[w.live]}` }]} />
        <p><strong>Muuttui:</strong> {CHANGE[w.n]}</p>
        <span className="lj-line-acts">{line.act}</span>
      </div>
    );
  }
  if (w.n === 1) return null;
  return (
    <div className="lj-strip">
      <strong>{w.held ? "Päivitykset ovat pysähdyksissä" : "Uudet versiot menevät jakoon itsestään"}</strong>
      <ul className="lj-versions" aria-label="Versiot">
        {versionsOf(w).reverse().map((x) => (
          <li key={x} data-live={x === w.live || undefined}>
            <button type="button" aria-current={x === v || undefined} onClick={() => setPanel(x)}><strong>klo {MADE[x]}</strong><span>{CHANGE[x] ?? "Ensimmäinen versio"}</span></button>
            {x === w.live ? <span className="lj-now"><Icon name="eye" /> Näkyy muille</span>
              : <ControlButton size="row" variant="quiet" data-testid={`back-${x}`} onPress={() => { set((o) => put(o, x)); setPanel(x); }}>{x === w.n ? "Jaa tämä ja jatka" : "Palauta tämä"}</ControlButton>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The command's own answer is how the agent knows what happened to the
 * share. It names a number, never the people. */
function Told({ c, v }: { c: Ctx; v: V }) {
  const [open, setOpen] = useState(false);
  const told = c.w.told[v];
  if (!told) return null;
  const share = told.kind === "updated" ? { state: "updated", people: told.people } : { state: told.kind === "held" ? "held_by_owner" : "awaiting_owner", people: told.people, showing: `v${told.live}` };
  return (
    <div data-testid={`told-${v}`}>
      <ToolRow name="bash" targetText="open-habitat agent view offer --current --source hinnasto.html" statusLabel="Valmis" state="succeeded" expanded={open} onToggle={() => setOpen((o) => !o)}>
        <BashToolCard command={`open-habitat agent view offer --current --source hinnasto.html --title "${TITLE}" --change "${CHANGE[v]}" --json`} output={JSON.stringify({ view_id: `v${v}`, share }, null, 2)} />
      </ToolRow>
    </div>
  );
}

const did: Partial<Record<V, string>> = { 2: "Vaihdoin laukun hinnaksi 89 €. Muut hinnat ovat ennallaan.", 3: "Lisäsin hinnastoon tuotekoodit.", 4: "Sadetakki oli pudonnut pois, kun lisäsin koodit. Se on taas listalla." };
const asked: Partial<Record<V, string>> = { 2: "Laukun hinta on vanha. Vaihda se 89 euroon.", 3: "Lisää vielä tuotekoodit.", 4: "Sadetakki puuttuu. Palauta se." };
function agentSays(w: World, v: V) {
  const t = w.told[v];
  if (!t) return did[v]!;
  const who = t.people === 1 ? "yhdelle ihmiselle, jolle" : `niille ${t.people} ihmiselle, joille`;
  const tail = t.kind === "held" ? `Jako näyttää yhä version klo ${MADE[t.live]}, koska palautit sen. Voit jakaa uuden version kortista.`
    : t.kind === "proposed" ? `Jako näyttää yhä version klo ${MADE[t.live]}. Tarkista uusi versio ja julkaise se kortista.`
    : w.d === 0 ? `Uusi versio näkyy nyt myös ${who} olet jakanut hinnaston.`
    : `Uusi versio meni samalla jakoon ja näkyy ${who} olet jakanut hinnaston. Voit palauttaa aiemman kortista.`;
  return `${did[v]} ${tail}`;
}

function Rail({ who, count }: { who: Persona; count?: number }) {
  const row = {
    agentId: "a1", href: "/c/a1", title: who === "aino" ? "Kevätmalliston hinnat" : "Tilausten seuranta", workspaceId: "myynti", workspaceName: "Myynti",
    changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: who === "aino",
  } as never;
  return (
    <WorkspaceRail collapsed={false} serverLabel="Example Studio" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="1" listState="ready"
      adaptive={{
        places: [
          { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" },
          { id: "shares", testId: "rail-shares", label: "Tuotokset", href: "/shares", current: who === "matti", count: count ? String(count) : undefined },
        ],
        search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false,
      }}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: who === "aino" ? "Aino Lehto" : "Matti Korhonen", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={<section className="ah-now" aria-label="Myynti"><h2 className="ah-rail-section-head">Myynti</h2><ul><AgentNavItem {...(row as object as never)} now={Date.now()} /></ul></section>}
    >
      <WorkspaceNavRow name="Myynti" href="/workspaces/myynti" />
    </WorkspaceRail>
  );
}

function AinoScene({ c }: { c: Ctx }) {
  const { w } = c;
  const [panel, setPanel] = useState<V | null>(null);
  const [width, setWidth] = useState(540);
  const [draft, setDraft] = useState("");
  const gone = w.ended?.why === "deleted";
  useEffect(() => {
    // The newest card with the agent's words above it is where the
    // directions differ.
    const show = () => document.querySelector(gone ? "[data-testid=gone-said]" : `.lj-card[data-v="${w.n}"]`)?.scrollIntoView({ block: "center" });
    const timers = [80, 250].map((ms) => window.setTimeout(show, ms));
    return () => timers.forEach(window.clearTimeout);
  }, [w.n, gone]);
  const say = (id: string, kind: "user" | "assistant", text: string) => ({ id, kind, content: kind === "user" ? <UserMessage sourceText={text} onCopy={noop} /> : <AssistantMessage streamState="complete" onCopy={noop}><Markdown text={text} /></AssistantMessage> });
  const items = [
    say("u1", "user", "Tee kevätmalliston hinnoista hinnasto, jonka voin näyttää Matille ja Sannalle."),
    say("a1", "assistant", "Hinnasto on valmis. Siinä on viisi tuotetta ja suositushinnat arvonlisäveroineen."),
    { id: "c1", kind: "notice", content: <Card c={c} v={1} panel={panel} setPanel={setPanel} /> },
    ...versionsOf(w).slice(1).flatMap((v) => [
      say(`u${v}`, "user", asked[v]!),
      ...(w.told[v] ? [{ id: `t${v}`, kind: "notice", content: <Told c={c} v={v} /> }] : []),
      say(`a${v}`, "assistant", agentSays(w, v)),
      { id: `c${v}`, kind: "notice", content: <Card c={c} v={v} panel={panel} setPanel={setPanel} /> },
    ]),
    ...(gone ? [
      say("ux", "user", "Poista hinnasto, teen sen myöhemmin uudestaan."),
      { id: "ax", kind: "assistant", content: <div data-testid="gone-said"><AssistantMessage streamState="complete" onCopy={noop}><Markdown text={`Poistin hinnaston ja sen kaikki versiot. Samalla päättyi jako ${w.people.length} ihmiselle: he eivät enää saa sitä auki.`} /></AssistantMessage></div> },
    ] : []),
  ];
  const open = gone ? null : panel;
  return (
    <AppShell mobileTitle="Kevätmalliston hinnat" rail={<Rail who="aino" />}
      main={
        <ViewSplit open={!!open} expanded={false} width={width} min={360} max={900} onResize={(n) => setWidth(n)} onReset={() => setWidth(540)} onShowConversation={() => setPanel(null)}
          panel={open ? (
            <section className="ah-view-pane" aria-label={TITLE}>
              <ViewHeader title={TITLE} facts={`${viewFacts(viewOf(open)).join(" · ")} · versio klo ${MADE[open]}`} expanded={false} onToggleExpanded={noop} onClose={() => setPanel(null)}
                actions={<OfferActions label={TITLE} publish={publishOf(c, open)} onTab={noop} download={viewDownload(viewOf(open))} />} />
              <Strip c={c} v={open} setPanel={setPanel} />
              <div className="ah-view-frame lj-frame"><PriceList v={open} /></div>
            </section>
          ) : null}>
          <ConversationFrame>
            <AgentHeader title="Kevätmalliston hinnat" activityLabel="" activityKind="neutral" activityAnimated={false} controlLabel="" workspaceLabel="Myynti" workspaceHref="/workspaces/myynti" detailsExpanded={false} onToggleDetails={noop} />
            <ConversationStream label="Kevätmalliston hinnat"><ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} /></ConversationStream>
            <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={() => setDraft("")} onSteer={noop} onFollowUp={noop} />
          </ConversationFrame>
        </ViewSplit>
      }
    />
  );
}

/* ---------- Matti: Tuotokset › Jaettu sinulle ---------- */

/** He has read a version that Aino has since taken back. */
const takenBack = (w: World) => !!w.seen && !!w.live && w.pulled.includes(w.seen);
const changedAt = (w: World) => (takenBack(w) ? `Aino palautti aiemman version klo ${w.at}` : w.live === 1 && !w.back ? `Jaettu klo ${w.at}` : `Päivitetty klo ${w.at}`);

function Row({ id, kind, title: name, meta, state, fresh, onOpen, onDismiss }: { id: string; kind: "view" | "folder"; title: string; meta: string; state: string; fresh?: boolean; onOpen?: () => void; onDismiss?: () => void }) {
  const text = (
    <>
      <OfferMark kind={kind} size="s" />
      <span className="sh-row-text">
        <strong>{name}</strong>
        <span className="sh-meta">{meta}</span>
        <span className="lj-row-state" data-new={fresh || undefined}>{state}</span>
      </span>
    </>
  );
  return (
    <li className="lj-row" data-ended={onDismiss ? "" : undefined}>
      {onOpen ? <button type="button" className="sh-row" data-row={id} onClick={onOpen}>{text}<Icon name="forward" /></button> : <div className="sh-row">{text}</div>}
      {onDismiss ? <ControlButton size="row" variant="quiet" data-testid="dismiss" aria-label={`Poista listalta: ${name}`} title="Poista listalta" onPress={onDismiss}><Icon name="cross" /></ControlButton> : null}
    </li>
  );
}

function Detail({ title: name, meta, note, onClose, children }: { title: string; meta: string; note: string; onClose: () => void; children: ReactNode }) {
  return (
    <section className="sh-received-detail lj-detail">
      <header>
        <ControlButton size="row" variant="quiet" onPress={onClose}><Icon name="back" /> Jaettu sinulle</ControlButton>
        <div><h2>{name}</h2><p className="lj-when">{meta}</p><p>{note}</p></div>
      </header>
      {children}
    </section>
  );
}

const endedLine = (w: World) => (w.ended?.why === "deleted" ? `Tuotos poistettiin klo ${w.ended.at}` : `Aino lopetti jaon klo ${w.ended?.at ?? now(w)}`);

function MattiOpen({ c, onClose }: { c: Ctx; onClose: () => void }) {
  const { w, set, history } = c;
  // What is on screen never changes under the reader; a bar offers the new
  // one. An older version is opened on purpose and says so.
  const [shown, setShown] = useState<V | null>(w.live);
  const here = !!w.live && w.people.includes("matti");
  const old = here && shown && shown !== w.live && history && earlier(w).includes(shown);
  const [picked, setPicked] = useState(false);
  // Read once, before opening marks the current version as seen.
  const [stepped] = useState(() => takenBack(w));
  useEffect(() => { if (here && shown === w.live) set((x) => ({ ...x, seen: x.live })); }, [here, shown, w.live]);
  if (!here) return <Detail title={TITLE} meta="Jakanut Aino Lehto" note={endedLine(w)} onClose={onClose}><Callout tone="neutral" title="Tämä ei enää aukea">Pyydä Ainolta uusi, jos tarvitset tätä.</Callout></Detail>;
  const show = (v: V, own: boolean) => { setShown(v); setPicked(own); };
  const note = w.held ? "Voit katsoa, et muuttaa." : w.d === 2 ? "Päivittyy, kun Aino julkaisee uuden version. Voit katsoa, et muuttaa." : "Päivittyy itsestään, kun Ainon agentti tekee uuden version. Voit katsoa, et muuttaa.";
  const change = !w.back && w.live !== 1 ? CHANGE[w.live!] : undefined;
  return (
    <Detail title={TITLE} meta={`Jakanut Aino Lehto · ${changedAt(w)}`} note={note} onClose={onClose}>
      {shown !== w.live ? (
        <div className="lj-bar" role="status" data-testid="update-bar">
          <span>{old && picked ? <><strong>Aiempi versio klo {w.out[shown!]}</strong> Tämä ei ole enää ajan tasalla.</>
            : w.back ? <><strong>Aino palautti aiemman version klo {w.at}</strong> Näkemäsi versio ei ole enää jaossa.</>
            : <><strong>Päivitetty klo {w.at}</strong> {change ? `${change}. ` : ""}Luet aiempaa versiota.</>}</span>
          <ControlButton size="row" variant="primary" data-testid="show-new" onPress={() => show(w.live!, false)}>Näytä nykyinen</ControlButton>
        </div>
      ) : stepped && w.back ? <p className="lj-change"><Icon name="restore" /> <span>Aiemmin lukemasi uudempi versio ei ole enää jaossa.</span></p>
        : change ? <p className="lj-change"><Icon name="refresh" /> <span><strong>Muuttui:</strong> {change}</span></p> : null}
      <div className="lj-paper"><PriceList v={shown ?? w.live!} /></div>
      {history && earlier(w).length ? (
        <section className="lj-earlier" aria-label="Aiemmat versiot">
          <h3>Aiemmat versiot</h3>
          <ul className="lj-versions">{earlier(w).map((v) => <li key={v}><button type="button" aria-current={shown === v || undefined} onClick={() => show(v, true)}><strong>klo {w.out[v]}</strong><span>{CHANGE[v] ?? "Ensimmäinen versio"}</span></button></li>)}</ul>
        </section>
      ) : null}
    </Detail>
  );
}

const PHOTOS = [["osasto-pohja.pdf", "1,2 Mt", ""], ["osasto-valot.jpg", "3,4 Mt", ""], ["osasto-poyta.jpg", "2,9 Mt", "Uusi"], ["osasto-seina.jpg", "3,1 Mt", "Uusi"]];

function MattiScene({ c }: { c: Ctx }) {
  const { w } = c;
  const [open, setOpen] = useState<"list" | "folder" | null>(null);
  const [hidden, setHidden] = useState(false);
  const here = !!w.live && w.people.includes("matti");
  const fresh = here && w.seen !== w.live;
  return (
    <AppShell mobileTitle="Tuotokset" rail={<Rail who="matti" count={fresh ? 1 : 0} />}
      main={<div className="ah-state"><section className="sh-page">
        <PlaceHeader title="Tuotokset" onClose={noop}><p>{fresh ? (w.seen ? "1 jako on päivittynyt" : "1 uusi jako") : "Ei uutta"}</p></PlaceHeader>
        {open === "list" ? <MattiOpen c={c} onClose={() => setOpen(null)} />
          : open === "folder" ? (
            <Detail title="Messuosaston kuvat" meta="Jakanut Jussi Niemi · Päivitetty eilen klo 16.10" note="Voit ladata tiedostoja, et muuttaa niitä." onClose={() => setOpen(null)}>
              <ul className="lj-files">{PHOTOS.map(([f, size, mark]) => <li key={f}><Icon name="file" /><span>{f}</span><span className="sh-meta">{size}</span>{mark ? <b>{mark}</b> : null}</li>)}</ul>
            </Detail>
          ) : (
            <div className="sh-layout">
              <div className="sh-list">
                <section className="sh-received" aria-label="Jaettu sinulle">
                  <h2>Jaettu sinulle</h2>
                  <ul className="sh-rows">
                    {here ? <Row id="list" kind="view" title={TITLE} meta="Jakanut Aino Lehto" state={fresh && !w.seen ? `Uusi · ${changedAt(w)}` : changedAt(w)} fresh={fresh} onOpen={() => setOpen("list")} /> : null}
                    <Row id="folder" kind="folder" title="Messuosaston kuvat" meta="Jakanut Jussi Niemi · 4 tiedostoa" state="Päivitetty eilen klo 16.10" onOpen={() => setOpen("folder")} />
                  </ul>
                  {w.had && !here && !hidden ? (
                    <>
                      <h3 className="lj-ended">Ei enää aukea</h3>
                      <ul className="sh-rows"><Row id="gone" kind="view" title={TITLE} meta="Jakanut Aino Lehto" state={endedLine(w)} onDismiss={() => setHidden(true)} /></ul>
                    </>
                  ) : null}
                </section>
              </div>
              <div className="sh-detail lj-own"><p className="sh-meta">Matin omat tuotokset näkyvät tässä kuten nyt.</p></div>
            </div>
          )}
      </section></div>} />
  );
}

/* ---------- The page ---------- */

const keep = { world: "uusi", persona: "aino" as Persona, plays: 0, history: false };
const build = (d: number) => {
  let w = WORLDS.find((x) => x.id === keep.world)!.make(d);
  for (let i = 0; i < keep.plays; i++) w = arrive(w);
  return w;
};
function App({ d }: { d: number }) {
  const [w, setW] = useState<World>(() => build(d));
  const [persona, setPersona] = useState(keep.persona);
  const [history, setHistory] = useState(keep.history);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [run, setRun] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  internalSharesText.fi.frozen = PROMISE[d];
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const f = () => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const go = (id: string) => { keep.world = id; keep.plays = 0; setW(build(d)); setRun((n) => n + 1); };
  const be = (p: Persona) => { keep.persona = p; setPersona(p); };
  const c: Ctx = { w, set: (f) => setW(f), history };
  const last = w.n === 4 || w.ended?.why === "deleted";
  const Scene = persona === "aino" ? AinoScene : MattiScene;
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}>
        <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
          <p className="lab-axis"><b>{names[d]}.</b> {axes[d]}</p>
          <div className="lab-row">
            <span className="lab-l">Kuka katsoo</span>
            {([["aino", "Aino", "jakaa"], ["matti", "Matti", "saa"]] as const).map(([id, n, r]) => <button key={id} id={`p-${id}`} type="button" aria-pressed={persona === id} onClick={() => be(id)}>{n} <small>{r}</small></button>)}
            <span className="lab-sep" />
            <button id="h-on" type="button" aria-pressed={history} onClick={() => { keep.history = !history; setHistory(!history); }}>Matti näkee aiemmat versiot</button>
            <span className="lab-sep" />
            {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([t, l]) => <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>)}
          </div>
          <div className="lab-row">
            <span className="lab-l">Tilanne</span>
            {WORLDS.map((x) => <button key={x.id} id={`w-${x.id}`} type="button" aria-pressed={keep.world === x.id} onClick={() => go(x.id)}>{x.label}</button>)}
          </div>
          <div className="lab-row">
            <span className="lab-l">Nyt</span>
            <button id="play" type="button" disabled={last} onClick={() => { keep.plays++; setW(arrive); }}>▶ Agentti tekee uuden version</button>
            <span className="lab-facts" role="status">Uusin {w.ended?.why === "deleted" ? "poistettu" : `klo ${MADE[w.n]}`} · Matti näkee {w.live && w.people.includes("matti") ? `klo ${MADE[w.live]}` : "ei mitään"}{w.pub ? ` · julkinen linkki klo ${MADE[w.pub]}` : ""}</span>
          </div>
        </div>
        <div className="lj-app" data-d={d + 1}><Scene key={`${persona}${run}`} c={c} /></div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
let revision = 0;
const variants = names.map((_, d) => () => <App key={++revision} d={d} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* Opaque preview frame. */ } },
});
