import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import type { RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { ExplainMode, useExplainMode } from "../../../../web/src/components/ExplainMode";
import { stop as stopExplain } from "../../../../web/src/components/explainModeState";
import { type HomeConversation, HomeConversationGrid, homeSections, HomeWorkspaces, useCardArchiveAction } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { BrowserBar, BrowserFrame, BrowserPanel, BrowserRailRow } from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { workspaceIcons } from "../../../../web/src/app/workspaceIcons";
import { first, morning, space, type Talk, TALKS, type World } from "./data";
import { phonePreview } from "./phone";
import "./round.css";

// The first look, round 1. Axis: what the screen says first.
// 1 Plus: "start a conversation": one plus, always in the same place.
// 2 Kenttä: "write": the front page is a message field.
// 3 Järjestys: "here are your workspaces, start in one": today's structure
//   with its order and weight put right.
// 4 Nyt: production as it is, for comparison only.

export const title = "Ensisilmäys 1 · mitä ruutu sanoo ensimmäisenä";
export const check = {
  ready: ".fl-app main",
  clicks: [
    ["#aloita", "#m-2", "#uusi", "#vaihda", "#valitse-kotisivu", "#m-3", "#paikka", "#m-4"],
    ["#esim", "#m-2", "#vaihda", "#valitse-kotisivu", "#ovi-selain", "#m-3", "#paikka", "#m-4", "#ovi-selita"],
    ["#ws-2", "#aloita-muistiinpanot", "#m-2", "#aloita-kotisivu", "#m-3", "#paikka", "#m-4"],
    ["#ws-2", "#m-2", "#m-3", "#paikka", "#m-4"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const PLUS = 0, FIELD = 1, ORDER = 2, NOW = 3;
const names = ["1 Plus", "2 Kenttä", "3 Järjestys", "4 Nyt"];
const lines = [
  "Ruutu sanoo ensin: aloita keskustelu. Iso plus on aina samassa paikassa, ja Oma selain on sen vieressä.",
  "Ruutu sanoo ensin: kirjoita. Etusivulla on viestikenttä, ja lähetetty viesti on jo keskustelu.",
  "Ruutu sanoo ensin: tässä ovat työtilasi, aloita jossakin niistä. Rakenne on nykyinen, järjestys ja painotus uudet.",
  "Tuote tänään, vertailua varten.",
];
const moments = [
  { short: "Ensikerta", task: "Avaat Habitatin ensimmäistä kertaa. Mistä aloitat keskustelun?" },
  { short: "Aamu", task: "Kymmenen keskustelua ja neljä työtilaa. Mikä odottaa sinua, ja mistä aloitat uuden?" },
  { short: "Kirjautuminen", task: "Agentti tarvitsee kirjautumisesi energia.example-palveluun. Mistä avaat palvelimen selaimen?" },
  { short: "Mikä tämä?", task: "Et tiedä, mitä Hiljaiset tarkoittaa. Mistä saat sen selville?" },
];
const starts = ["/workspaces", "/workspaces", "/workspaces/ws_kotitalous?conversation=sahko", "/workspaces"];
const NEW = "uusi";
const hrefOf = (t: Pick<Talk, "id" | "ws">) => `/workspaces/${t.ws}?conversation=${t.id}`;
const narrow = () => window.matchMedia("(max-width: 800px)").matches;

function usePhone() {
  const [phone, setPhone] = useState(narrow);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 800px)");
    const change = () => setPhone(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return phone;
}

/* ---------- The world as production's models ---------- */

const activityOf = (t: Talk) => (t.state === "working" ? "working" : t.state === "quiet" ? "idle" : "waiting");
const labelOf = (t: Talk) => ({ reply: "Uusi vastaus", question: "Kysyy sinulta", working: "Työskentelee", quiet: "Valmis" })[t.state];

const homeModel = (t: Talk): HomeConversation => ({
  id: t.id, workspaceId: t.ws, workspace: t.ws.slice(3), href: hrefOf(t), title: t.title, browserSession: true, history: "readable",
  process: t.state === "quiet" ? "confirmed_exited" : "observed", attention: t.state === "reply" ? "new" : "seen", pendingQuestion: t.state === "question",
  status: { activity: activityOf(t), label: labelOf(t), yourTurn: t.state === "reply" || t.state === "question", newReply: t.state === "reply", runActive: t.state === "working" } as HomeConversation["status"],
});

/* ---------- Shared pieces of the directions ---------- */

type Actions = {
  start: (ws?: string) => void;
  browser: () => void;
  say: (text: string) => void;
};

function Explain({ id, className, label = "Selitä", size = "row" }: { id?: string; className?: string; label?: string; size?: "row" }) {
  const mode = useExplainMode();
  return (
    <ControlButton id={id} data-explain-own="" data-spot="4" size={size} variant="quiet" className={`fl-explain ${className ?? ""}`} aria-pressed={mode.on} onPress={mode.toggle}>
      <Icon name="explain" /><span>{mode.on ? "Lopeta selitys" : label}</span>
    </ControlButton>
  );
}

/** Which workspace the first message starts in: chosen for the person,
 * said beside the field, and changed there. One workspace asks nothing. */
function Where({ world, ws, onChange }: { world: World; ws: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", key); };
  }, [open]);
  if (world.workspaces.length < 2) return null;
  const current = world.workspaces.find((w) => w.workspace_id === ws);
  return (
    <div className="fl-where" ref={root}>
      <button id="vaihda" type="button" className="fl-where-chip" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="folder" /><span>Työtila</span><b>{current?.name}</b><Icon name="down" />
      </button>
      {open ? (
        <div className="fl-where-list" role="listbox" aria-label="Missä työtilassa keskustelu alkaa">
          {world.workspaces.map((w) => (
            <button key={w.workspace_id} id={`valitse-${w.name}`} type="button" role="option" aria-selected={w.workspace_id === ws}
              onClick={() => { onChange(w.workspace_id); setOpen(false); }}>
              <Icon name={w.workspace_id === ws ? "check" : "folder"} /><b>{w.name}</b>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** A folder with a plus, never a bare plus: in the directions a bare plus
 * always starts a conversation. */
const AddWorkspace = ({ className = "" }: { className?: string }) => (
  <LinkRow href="/workspaces/new" data-testid="workspace-create" className={`fl-add ${className}`}>
    <Icon name="folderPlus" aria-hidden="true" /><span>Lisää työtila</span>
  </LinkRow>
);

/* ---------- The rail ---------- */

function Rail({ v, world, phone, act, archive }: { v: number; world: World; phone: boolean; act: Actions; archive: (id: string) => void }) {
  const { pathname, search } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [folded, setFolded] = useState(false);
  const [filter, setFilter] = useState("");
  const folding = collapsed && !phone;
  const open = new URLSearchParams(search).get("conversation");
  const here = /^\/workspaces\/(ws_[^/?]+)/.exec(pathname)?.[1];
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const row = (t: Talk) => ({
    agentId: t.id, href: hrefOf(t), title: t.title, activity: activityOf(t), activityLabel: labelOf(t), controlLabel: "",
    changedAt: Date.now() - t.minutes * 60_000, selected: open === t.id, question: t.state === "question", readyKey: t.state === "reply" ? `reply:${t.id}` : undefined,
    detail: `${t.ws.slice(3)} · ${labelOf(t)}`, workspaceId: t.ws, workspaceName: t.ws.slice(3), workspaceIcon: icons.get(t.ws),
  }) as AgentNavModel;
  const rows = (...states: Talk["state"][]) => world.talks.filter((t) => states.includes(t.state)).map(row);
  const only = world.workspaces.length === 1 ? world.workspaces[0] : undefined;
  const listed = world.workspaces.map((w) => ({ id: w.workspace_id, name: w.name, icon: icons.get(w.workspace_id) }));
  const card = { onNew: act.start, newReason: () => "" };
  const own: RailPlace = { id: "browser", testId: "browser-rail-row", label: "Oma selain", onOpen: act.browser, state: "stopped", stateText: v === NOW || v === FIELD ? "ei auki" : "kirjaudu sivustoille", said: "Oma selain, ei auki" };
  const page = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: pathname === href });
  const shares = page("shares", "rail-shares", "Tuotokset", "/shares");
  const schedules = page("schedules", "rail-schedules", "Ajastukset", "/schedules");
  const resources = page("resources", "rail-resources", "Agentin käytössä", "/resources");
  const home = page("home", "home-link", "Etusivu", "/workspaces");
  // The directions that give the browser a place of its own take it out of
  // the row whose shape follows the window's height.
  const places = v === NOW || v === FIELD ? [home, shares, schedules, own, resources] : [home, shares, schedules, resources];
  const phoneRow = (p: RailPlace) => (
    <div className="ah-rail-home-row" key={p.id}>
      <LinkRow href={p.href ?? ""} data-testid={p.testId} kind="home" current={p.current} className="ah-rail-home ar-rail-link" aria-label={folding ? p.label : undefined}>
        <Icon name={p.id === "shares" ? "outputs" : p.id === "schedules" ? "clock" : "access"} /><span className="ah-rail-home-label">{p.label}</span>
      </LinkRow>
    </div>
  );
  const browserRow = v === ORDER
    ? (
      <div className="ah-rail-home-row fl-browser-row" key="browser">
        <button type="button" className="ah-rail-home fl-browser-own" data-testid="browser-rail-row" data-spot="3" aria-label={folding ? "Oma selain" : undefined} onClick={act.browser}>
          <Icon name="browser" /><span className="ah-rail-home-label">Oma selain</span><span className="fl-browser-hint">kirjaudu sivustoille</span>
        </button>
      </div>
    )
    : <BrowserRailRow key="browser" summary={{ kind: "stopped" } as never} windows={0} onOpen={act.browser} />;
  const adaptive = !phone && !folding;
  const pair = v === PLUS ? (
    <div className="fl-pair">
      <ControlButton id={phone ? undefined : "uusi"} data-spot={phone ? undefined : "1 2"} size="row" variant="primary" className="fl-pair-new" aria-label="Uusi keskustelu" onPress={() => act.start()}>
        <Icon name="plus" /><span>Uusi keskustelu</span>
      </ControlButton>
      <ControlButton data-testid="browser-rail-row" data-spot="3" size="row" variant="secondary" className="fl-pair-browser" aria-label="Oma selain" onPress={act.browser}>
        <Icon name="browser" /><span>Oma selain</span>
      </ControlButton>
    </div>
  ) : null;
  const pages = (
    <>
      {pair}
      {adaptive ? (v === ORDER ? browserRow : null) : v === ORDER ? <>{browserRow}{[shares, schedules, resources].map(phoneRow)}</>
        : <>{[shares, schedules].map(phoneRow)}{v === PLUS ? null : browserRow}{phoneRow(resources)}</>}
    </>
  );
  const shelf = <AccountShelf profile={{ name: "Aino Lehto", email: "aino@example.org", avatar_url: "" }} onSettings={() => act.say("Tuotteessa tästä aukeavat asetukset.")} onLogout={() => act.say("Tuotteessa tästä kirjaudutaan ulos.")} />;
  const rowArchive = { reason: () => "", run: (id: string, leave?: () => void) => { leave?.(); archive(id); } };
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => act.say("Haku toimii kuten nyt.") };
  const empty = !world.talks.length && v !== NOW;
  return (
    <WorkspaceRail
      phoneLayout={phone}
      collapsed={folding}
      serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success"
      homeCurrent={pathname === "/workspaces"}
      filterValue={filter} resultSummary={String(world.workspaces.length)} listState="ready"
      adaptive={{ places, search: door, filter: false }}
      pages={pages}
      search={adaptive || folding ? null : <SearchDoor {...door} />}
      onToggle={() => setCollapsed(!collapsed)} onFilter={setFilter} onRefresh={() => act.say("Lista on ajan tasalla.")}
      onCreateWorkspace={v === NOW ? () => act.say("Tuotteessa tästä aukeaa uuden työtilan sivu.") : undefined}
      only={only && { name: only.name, href: `/workspaces/${only.workspace_id}`, current: here === only.workspace_id && !open, adding: pathname === "/workspaces/new" }}
      archived={v === NOW ? undefined : (
        <>
          {only && v === ORDER ? (
            <button type="button" className="fl-only-start" onClick={() => act.start(only.workspace_id)}><Icon name="plus" /><span>Uusi keskustelu</span></button>
          ) : null}
          <AddWorkspace className="fl-add-rail" />
        </>
      )}
      sessionActions={v === PLUS && !folding ? <div className="fl-foot">{shelf}<Explain id="selita-alhaalla" /></div> : shelf}
      now={empty
        ? <section className="fl-quiet-start"><p>Keskustelusi tulevat tähän.</p></section>
        : <NowSections yours={rows("reply", "question")} running={rows("working")} collapsed={folding} workspaces={listed} card={card}
            archive={rowArchive}
            quiet={<QuietSection rows={rows("quiet")} workspaces={listed} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} card={card} archive={rowArchive} />} />}
    >
      {world.workspaces.filter((w) => w.name.includes(filter.toLowerCase())).map((w) => (
        <WorkspaceNavRow key={w.workspace_id} name={w.name} href={`/workspaces/${w.workspace_id}`} icon={icons.get(w.workspace_id)} selected={here === w.workspace_id && !open}
          workspaceMenu={v === ORDER ? <WorkspaceActions rail workspace={w} onNew={act.start} /> : undefined} />
      ))}
    </WorkspaceRail>
  );
}

/* ---------- The front page ---------- */

function Sections({ v, world, act, archive }: { v: number; world: World; act: Actions; archive: (id: string) => void }) {
  const action = useCardArchiveAction(async (id) => { archive(id); return true; });
  const sections = homeSections(world.workspaces, world.talks.map(homeModel));
  const resting = sections.filter((s) => !s.open.length);
  const fresh = !world.talks.length;
  const start = (name: string, id: string) => v === ORDER ? (
    <ControlButton id={`aloita-${name}`} data-spot="1 2" size="row" variant={fresh ? "primary" : "secondary"} className="fl-start-here" aria-label={`Uusi keskustelu: ${name}`} onPress={() => act.start(id)}>
      <Icon name="plus" /><span>Uusi keskustelu</span>
    </ControlButton>
  ) : <WorkspaceActions workspace={world.workspaces.find((w) => w.workspace_id === id) as never} onNew={act.start} />;
  return (
    <>
      {sections.filter((s) => s.open.length).map(({ workspace, open, done }) => (
        <section className="ah-home-section" key={workspace.workspace_id} aria-label={workspace.name}>
          <header className="ah-home-workspace-head">
            <LinkRow href={`/workspaces/${workspace.workspace_id}`} className="ah-home-name" data-testid={`workspace-${workspace.name}`}>{workspace.name}</LinkRow>
            <span className="ah-home-grow" />
            {done ? <span className="fl-done">{done} valmista</span> : null}
            {start(workspace.name, workspace.workspace_id)}
          </header>
          <HomeConversationGrid conversations={open} archiveAction={action} />
        </section>
      ))}
      {fresh && v !== ORDER ? null : (
        <section aria-label={fresh ? "Työtilat" : "Ei avointa työtä"} data-testid="empty-workspaces">
          {fresh || !resting.length ? null : <h2>Ei avointa työtä</h2>}
          {resting.length ? (
            <div className={`ah-home-quiet${fresh ? " fl-first-list" : ""}`}>
              {resting.map(({ workspace, done }) => (
                <div className="ah-home-row" key={workspace.workspace_id}>
                  <LinkRow className="ah-home-name" href={`/workspaces/${workspace.workspace_id}`} data-testid={`workspace-${workspace.name}`}>{workspace.name}</LinkRow>
                  <span className="ah-home-grow" />
                  {done ? <span className="fl-done">{done} valmista</span> : null}
                  {start(workspace.name, workspace.workspace_id)}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      )}
      <AddWorkspace />
    </>
  );
}

function Home({ v, world, act, archive, draft, setDraft, send, phone }: {
  v: number; world: World; act: Actions; archive: (id: string) => void; draft: string; setDraft: (t: string) => void; send: (ws: string, text: string) => void; phone: boolean;
}) {
  const [ws, setWs] = useState(world.last);
  const fresh = !world.talks.length;
  const waiting = world.talks.filter((t) => t.state === "reply" || t.state === "question").length;
  const working = world.talks.filter((t) => t.state === "working").length;
  const facts = `${waiting} odottaa sinua · ${working} käynnissä`;
  if (v === NOW)
    return <HomeWorkspaces workspaces={world.workspaces} conversations={world.talks.map(homeModel)} turns={{ yours: waiting, working, background: 0 }} onNew={act.start} onCreate={() => act.say("Tuotteessa tästä aukeaa uuden työtilan sivu.")} onArchive={async (id) => { archive(id); return true; }} />;
  if (v === PLUS)
    return fresh ? (
      <div className="ah-home fl-hero">
        <h1>Aloita keskustelu agentin kanssa</h1>
        <p>Kerro omin sanoin, mitä haluat tehdä. Agentti tekee työn ja kysyy, jos jokin on epäselvää.</p>
        <button id="aloita" data-spot="1" type="button" className="fl-bigplus" onClick={() => act.start()}><Icon name="plus" /><span>Uusi keskustelu</span></button>
        <AddWorkspace />
      </div>
    ) : (
      <div className="ah-home">
        <header className="ah-home-head"><div><h1>Etusivu</h1><p>{facts}</p></div></header>
        <Sections v={v} world={world} act={act} archive={archive} />
      </div>
    );
  if (v === FIELD)
    return (
      <div className={`ah-home fl-write${fresh ? " fl-write-first" : ""}`}>
        <section className="fl-write-box" aria-labelledby="fl-write-title" data-spot="1 2">
          <h1 id="fl-write-title">Mitä haluat tehdä?</h1>
          {fresh ? <p>Kirjoita se omin sanoin. Agentti tekee työn ja kysyy, jos jokin on epäselvää.</p> : null}
          <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} idlePlaceholder={phone ? "Kirjoita agentille…" : "Esimerkiksi: tee kuukauden laskuista yhteenveto"}
            onSendNow={(text) => send(ws, text ?? draft)} onSteer={noop} onFollowUp={noop} />
          <div className="fl-doors">
            <Where world={world} ws={ws} onChange={setWs} />
            {fresh ? <button id="esim" type="button" className="fl-door" onClick={() => setDraft("Kerro, mitä kaikkea voit tehdä tässä työtilassa.")}><Icon name="message" /><span>Kysy, mitä agentti osaa</span></button> : null}
            <button id="ovi-selain" data-spot="3" type="button" className="fl-door" onClick={act.browser}><Icon name="browser" /><span>Kirjaudu verkkosivulle</span></button>
            <Explain id="ovi-selita" className="fl-door" label="Selitä tämä näyttö" />
          </div>
        </section>
        {fresh ? null : <p className="fl-facts">{facts}</p>}
        <Sections v={v} world={world} act={act} archive={archive} />
      </div>
    );
  return (
    <div className="ah-home fl-order">
      <header className="ah-home-head">
        <div><h1>Työtilat</h1><p>{fresh ? "Työtila on kansio, jossa agentti työskentelee. Aloita keskustelu siinä, mihin asiasi kuuluu." : facts}</p></div>
        {phone ? null : <Explain id="selita-ylhaalla" />}
      </header>
      <Sections v={v} world={world} act={act} archive={archive} />
      <section className="fl-browser-card" data-spot="3">
        <Icon name="browser" />
        <div><h2>Oma selain</h2><p>Kirjaudu täällä verkkosivuille, joita agentti käyttää puolestasi.</p></div>
        <ControlButton id="avaa-selain" size="row" variant="secondary" onPress={act.browser}>Avaa selain</ControlButton>
      </section>
    </div>
  );
}

/* ---------- Other pages ---------- */

function WorkspaceView({ v, world, id, act, archive }: { v: number; world: World; id: string; act: Actions; archive: (id: string) => void }) {
  const action = useCardArchiveAction(async (x) => { archive(x); return true; });
  const w = world.workspaces.find((x) => x.workspace_id === id);
  const own = world.talks.filter((t) => t.ws === id);
  return (
    <div className="ah-home">
      <header className="ah-home-head fl-ws-head">
        <div><h1 className="ah-home-name">{w?.name}</h1><p>{own.length ? `${own.length} keskustelua` : "Ei vielä keskusteluja"}</p></div>
        <div className="fl-ws-actions">
          {v === ORDER ? <Explain /> : null}
          {v === PLUS ? null : <ControlButton data-testid="conversation-start" size="row" variant="primary" onPress={() => act.start(id)}><Icon name="plus" /><span>Uusi keskustelu</span></ControlButton>}
        </div>
      </header>
      {own.length ? <HomeConversationGrid conversations={own.map(homeModel)} archiveAction={action} /> : null}
    </div>
  );
}

const PAGES: Record<string, [string, string]> = {
  "/shares": ["Tuotokset", "Täällä ovat sivut ja tiedostot, jotka agentti on tehnyt sinulle."],
  "/schedules": ["Ajastukset", "Täällä ovat työt, jotka agentti tekee itse sovittuun aikaan."],
  "/resources": ["Agentin käytössä", "Täällä ovat palvelut ja kansiot, joita agentti voi käyttää."],
};

function NewWorkspace({ onCreate }: { onCreate: (name: string) => void }) {
  const [name, setName] = useState("");
  // The view's sandbox submits no forms, so Enter and the button do it.
  const create = () => { if (name.trim()) onCreate(name.trim().toLowerCase().replace(/[^a-zåäö0-9-]+/g, "-")); };
  return (
    <div className="ah-home fl-new-ws">
      <header className="ah-home-head"><div><h1>Uusi työtila</h1><p>Työtila on kansio, jossa agentti työskentelee.</p></div></header>
      <label>Nimi<input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") create(); }} placeholder="esim. puutarha" /></label>
      <ControlButton id="luo-tyotila" size="row" variant="primary" isDisabled={!name.trim()} onPress={create}>Luo työtila</ControlButton>
    </div>
  );
}

/** A drawn page in place of the live picture. */
function BrowserView({ address, onClose }: { address: string; onClose: () => void }) {
  const [at, setAt] = useState(address);
  const [typed, setTyped] = useState(address);
  const [signed, setSigned] = useState(false);
  return (
    <BrowserPanel control="person" bar={
      <BrowserBar control="person" agent="idle" waiting={false} running keysOn={false} popup={false} mac={false} onTake={noop} onGiveKeep={onClose} onClip={noop} onClosePopup={noop} onStop={onClose} onDone={onClose} onClose={onClose} onCancelWait={noop} onKeys={noop} />
    }>
      <BrowserFrame control="person" agent="idle" waiting={false} onTakeNow={noop} onTakeAfter={noop} onMidCancel={noop} onKeep={noop}>
        <div className="fl-web">
          <div className="fl-web-bar">
            <Icon name="lock" /><input aria-label="Osoite" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { setAt(typed.trim()); setSigned(false); } }} placeholder="Kirjoita osoite" />
          </div>
          {at ? (
            <div className="fl-web-page">
              <h3>{at}</h3>
              {signed ? <p role="status">Olet kirjautunut. Kun suljet selaimen, agentti voi jatkaa tällä sivulla.</p> : (
                <>
                  <label>Käyttäjätunnus<input defaultValue="aino" autoComplete="off" /></label>
                  <label>Salasana<input type="password" defaultValue="esimerkki" autoComplete="off" /></label>
                  <button type="button" onClick={() => setSigned(true)}>Kirjaudu</button>
                </>
              )}
            </div>
          ) : <div className="fl-web-page"><h3>Uusi välilehti</h3><p>Kirjoita sivun osoite yläreunan kenttään ja paina Enter.</p></div>}
        </div>
      </BrowserFrame>
    </BrowserPanel>
  );
}

function Conversation({ v, world, ws, talk, draft, setDraft, send, reply, moveTo, say }: {
  say: (text: string) => void; v: number; world: World; ws: string; talk?: Talk; draft: string; setDraft: (t: string) => void;
  send: (ws: string, text: string) => void; reply: (id: string, text: string) => void; moveTo: (ws: string) => void;
}) {
  const w = world.workspaces.find((x) => x.workspace_id === ws);
  const [details, setDetails] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const count = talk?.messages.length ?? 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows new messages.
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight }); }, [count]);
  const go = (text?: string) => { const t = (text ?? draft).trim(); if (t) talk ? reply(talk.id, t) : send(ws, t); };
  const items = (talk?.messages ?? []).map((m, i) => ({
    id: `m${i}`, kind: m.who === "me" ? "user" : "assistant",
    content: m.who === "me" ? <UserMessage sourceText={m.text} onCopy={() => say("Viesti kopioitiin.")}><Markdown text={m.text} /></UserMessage> : <AssistantMessage sourceText={m.text} onCopy={() => say("Viesti kopioitiin.")}><Markdown text={m.text} /></AssistantMessage>,
  }));
  return (
      <ConversationFrame>
        <AgentHeader title={talk?.title ?? "Uusi keskustelu"} activityLabel={talk ? labelOf(talk) : ""} activityKind={talk?.state === "working" ? "working" : "neutral"} activityAnimated={talk?.state === "working"}
          controlLabel="" workspaceLabel={w?.name ?? ""} workspaceHref={`/workspaces/${ws}`} detailsExpanded={details} onToggleDetails={() => setDetails(!details)} emptyConversation={!talk}
          detailsFacts={[{ label: "Työtila", value: w?.name ?? "" }]} />
        <ConversationStream label={talk?.title ?? "Uusi keskustelu"} streamRef={feed}>
          {talk ? <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} /> : (
            <section className="fl-empty" data-testid="start-here"><h2>Mitä haluat tehdä?</h2><p>Kirjoita se alla olevaan kenttään omin sanoin.</p></section>
          )}
        </ConversationStream>
        <div className="ah-composer-stack"><div className="ah-composer-hold">
          <Composer value={draft} onChange={setDraft} activity={talk?.state === "working" ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={go} onSteer={go} onFollowUp={go}
            beforeField={!talk && v === PLUS ? <Where world={world} ws={ws} onChange={moveTo} /> : undefined} />
        </div></div>
      </ConversationFrame>
  );
}

/* ---------- The scene ---------- */

function Scene({ v, m, spaces }: { v: number; m: number; spaces: 1 | 2 }) {
  const [world, setWorld] = useState<World>(() => (m === 0 ? first(spaces) : morning()));
  const [browser, setBrowser] = useState(false);
  const [width, setWidth] = useState(520);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const phone = usePhone();
  const main = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); stopExplain(); }, []);
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(""), 2600);
    return () => clearTimeout(timer);
  }, [note]);
  const here = /^\/workspaces\/(ws_[^/?]+)/.exec(pathname)?.[1];
  const open = new URLSearchParams(search).get("conversation") ?? undefined;
  const talk = world.talks.find((t) => t.id === open);
  const phoneBrowser = phone && browser;

  const focusField = () => timers.current.push(window.setTimeout(() => { if (!phone) main.current?.querySelector<HTMLElement>(".ah-composer textarea, .ah-composer [contenteditable=true]")?.focus(); }, 60));
  const act: Actions = {
    // Where the person already is wins; otherwise where they last worked.
    start: (ws) => { setBrowser(false); setDraft(""); navigate(`/workspaces/${ws ?? here ?? world.last}?conversation=${NEW}`); focusField(); },
    browser: () => setBrowser(true),
    say: setNote,
  };
  const answer = (id: string) => timers.current.push(window.setTimeout(() => setWorld((x) => ({
    ...x, talks: x.talks.map((t) => t.id === id ? { ...t, state: "reply", minutes: 0, messages: [...t.messages, { who: "agent", text: "Selvä. Katson ensin, mitä työtilassa on, ja kerron sitten, miten etenen." }] } : t),
  })), 1600));
  const send = (ws: string, text: string) => {
    if (!text.trim()) return;
    const id = `t${Date.now()}`;
    setWorld((x) => ({ ...x, last: ws, talks: [{ id, ws, title: text.trim().slice(0, 48), state: "working", minutes: 0, messages: [{ who: "me", text: text.trim() }] }, ...x.talks] }));
    setDraft("");
    navigate(`/workspaces/${ws}?conversation=${id}`);
    answer(id);
  };
  const reply = (id: string, text: string) => {
    setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === id ? { ...t, state: "working", minutes: 0, messages: [...t.messages, { who: "me", text }] } : t)) }));
    setDraft("");
    answer(id);
  };
  const archive = (id: string) => setWorld((x) => ({ ...x, talks: x.talks.filter((t) => t.id !== id) }));

  const view = pathname === "/workspaces/new"
    ? <NewWorkspace onCreate={(name) => { setWorld((x) => ({ ...x, last: `ws_${name}`, workspaces: [...x.workspaces.filter((w) => w.name !== name), space(name)] })); navigate(`/workspaces/ws_${name}`); }} />
    : PAGES[pathname]
      ? <div className="ah-home"><header className="ah-home-head"><div><h1>{PAGES[pathname][0]}</h1><p>{PAGES[pathname][1]}</p></div>{v === ORDER && !phone ? <Explain /> : null}</header></div>
      : here && open
        ? <Conversation key={open === NEW ? NEW : open} v={v} world={world} ws={here} talk={talk} draft={draft} setDraft={setDraft} send={send} reply={reply} say={setNote} moveTo={(ws) => navigate(`/workspaces/${ws}?conversation=${NEW}`, { replace: true })} />
        : here
          ? <WorkspaceView v={v} world={world} id={here} act={act} archive={archive} />
          : <Home v={v} world={world} act={act} archive={archive} draft={draft} setDraft={setDraft} send={send} phone={phone} />;
  const heading = here && open ? talk?.title ?? "Uusi keskustelu" : here ? here.slice(3) : pathname === "/workspaces/new" ? "Uusi työtila" : PAGES[pathname]?.[0] ?? "Etusivu";
  const waiting = world.talks.filter((t) => t.state === "reply" || t.state === "question").length;
  const plus = (
    <ControlButton id="uusi" data-spot="1 2" size="row" variant="primary" presentation="icon" className="fl-phone-plus" aria-label="Uusi keskustelu" onPress={() => act.start()}><Icon name="plus" /></ControlButton>
  );
  return (
    <div className="fl-scene" ref={main} data-v={v + 1} data-phone={phone || undefined} data-talking={!!open || undefined}>
      <AppShell
        modeBar={<ExplainMode />}
        mobileTitle={heading}
        navigationBadge={waiting}
        bell={phone && !open ? (v === PLUS ? plus : v === ORDER ? <Explain id="selita-ylhaalla" /> : undefined) : undefined}
        rail={<Rail v={v} world={world} phone={phone} act={act} archive={archive} />}
        main={
          <div className="ah-state"><ViewSplit open={browser} expanded={phoneBrowser} width={width} min={360} max={820} onResize={setWidth} onReset={() => setWidth(520)} onShowConversation={() => setBrowser(false)}
            panel={browser ? <BrowserView address={m === 2 ? "energia.example" : ""} onClose={() => setBrowser(false)} /> : null}>
            {open ? view : <div className="fl-page">{view}</div>}
          </ViewSplit></div>
        }
      />
      {phone && open && v === PLUS && !browser ? plus : null}
      {note ? <p className="fl-note" role="status">{note}</p> : null}
    </div>
  );
}

/* ---------- The page ---------- */

const small = window.innerWidth <= 800;
const setup = { m: 0, spaces: 1 as 1 | 2, phone: false, spot: false };

function App({ v }: { v: number }) {
  const [s, setS] = useState({ ...setup, run: 0 });
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const lab = useRef<HTMLDivElement>(null);
  const change = (next: Partial<typeof setup>) => {
    Object.assign(setup, next);
    if (next.phone !== undefined) phonePreview(next.phone);
    setS((x) => ({ ...x, ...next, run: next.spot === undefined ? x.run + 1 : x.run }));
  };
  useLayoutEffect(() => {
    if (!lab.current) return;
    const el = lab.current;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <>
      <div className="lab" ref={lab} role="group" aria-label="Kokeilu">
        <p className="lab-line"><b>{names[v]}</b> · {lines[v]}</p>
        <div className="lab-row">
          {moments.map((x, i) => <button key={x.short} id={`m-${i + 1}`} type="button" aria-pressed={s.m === i} onClick={() => change({ m: i })}>{x.short}</button>)}
        </div>
        <div className="lab-row">
          {s.m === 0 ? ([1, 2] as const).map((n) => <button key={n} id={`ws-${n}`} type="button" aria-pressed={s.spaces === n} onClick={() => change({ spaces: n })}>{n === 1 ? "1 työtila" : "2 työtilaa"}</button>) : null}
          <button id="paikka" type="button" aria-pressed={s.spot} onClick={() => change({ spot: !s.spot })}>Näytä paikka</button>
          {small ? null : <button id="puhelin" type="button" aria-pressed={s.phone} onClick={() => change({ phone: !s.phone })}>Puhelin</button>}
          <button id="teema" type="button" aria-pressed={theme === "dark"} onClick={() => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; setTheme(t); }}>Yö</button>
        </div>
        <p className="lab-task">{moments[s.m].task}</p>
      </div>
      <div className="fl-stage">
        <div className="fl-app" data-frame={s.phone ? "phone" : undefined} data-show={s.spot ? s.m + 1 : undefined}>
          <MemoryRouter key={`${s.m}-${s.spaces}-${s.phone}-${s.run}`} initialEntries={[starts[s.m]]}>
            <StatusBellProvider items={[]}><Scene v={v} m={s.m} spaces={s.spaces} /></StatusBellProvider>
          </MemoryRouter>
        </div>
      </div>
    </>
  );
}

// Host stand-in: the cards read their recap as production does.
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  const id = /\/agents\/([^/]+)\/recap$/.exec(path)?.[1];
  const talk = TALKS.find((t) => t.id === id);
  if (!id) return new Response("", { status: 404 });
  const at = Date.now() - (talk?.minutes ?? 0) * 60_000;
  return new Response(JSON.stringify({
    schema_version: 1, latest_message: "m", latest_message_at: new Date(at).toISOString(),
    recap: talk?.recap ? { recap: talk.recap, next: talk.next, through: "m", generated_at: at } : null,
  }), { headers: { "content-type": "application/json" } });
};

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
const root = createRoot(document.getElementById("root")!);
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
let revision = 0;
const variants = names.map((_, v) => () => <App key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try { history.replaceState(...args); } catch { /* Opaque preview frame. */ }
  },
});
