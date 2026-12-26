import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { workspaceIcons } from "../../../../web/src/app/workspaceIcons";
import type { RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { altKey } from "../../../../web/src/components/altKey";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { type HomeConversation, HomeConversationGrid, HomeWorkspaces, useCardArchiveAction } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuickTooltip, TooltipSide } from "../../../../web/src/components/QuickTooltip";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StartGoals } from "../../../../web/src/components/StartHere";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { ABOUT, FIVE, fold, idOf, lastUsed, nameOf, seen, SHARED, slug, space, type Talk, TALKS, useOf, usual, type World, worldOf } from "./data";
import { type Draft, PlacedField, type PlaceProps, type Why } from "./places";
import { arrows, Find, FIND_FROM, listKeys, type PlaceId, PLACES, Picture, Spot } from "./strip";
import { COMPARE, type Dir, type How, LINES, type Moment, MOMENTS, NAMES, type Step, walkOf } from "./text";
import { pretend } from "./window";
import "./round.css";

// first-conversation-hard-to-find: Habitat without a separate front page. The
// plus, the usual workspaces, the strip and the page of workspaces are as
// chosen; the axis is what one comes to. 1 a new conversation, 2 the page of
// workspaces, 3 where one was. 0 is today's front page, for comparison.
// Production components except what is named .pl-, .hb- or .tp-.

export const title = "Habitat ilman etusivua";
export const check = {
  ready: ".pl-app .ah-app-shell",
  clicks: [
    ["#next", "#m-uusi", "#next", "#next", "#next", "#m-tilanne", "#next", "#m-arkisto", "#m-eka", "#next", "#m-odottavat", "#next", "#compare"],
    ["#next", "#m-uusi", "#next", "#next", "#next", "#m-tilanne", "#next", "#m-arkisto", "#m-eka", "#next", "#m-odottavat", "#next", "#compare"],
    ["#next", "#m-uusi", "#next", "#next", "#next", "#m-tilanne", "#next", "#m-arkisto", "#m-eka", "#next", "#m-odottavat", "#next", "#compare"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const KEY = altKey("N");
const NEW = "/new", HOME = "/workspaces", SPACES = "/spaces", SIGN = "/signin", ADD = "/add";
const talkPath = (id: string) => `/c/${id}`;
const wsPath = (id: string) => `/w/${id}`;
const waits = (t: Talk) => t.state === "reply" || t.state === "question";
const byName = (a: string, b: string) => nameOf(a).localeCompare(nameOf(b), "fi");
const labelOf = (t: Talk) => ({ reply: "Uusi vastaus", question: "Kysyy sinulta", working: "Työskentelee", quiet: "Valmis" })[t.state];
const activityOf = (t: Talk) => (t.state === "working" ? "working" : t.state === "quiet" ? "idle" : "waiting");
const cardOf = (t: Talk): HomeConversation => ({
  id: t.id, workspaceId: t.ws, workspace: nameOf(t.ws), href: talkPath(t.id), title: t.title, browserSession: true, history: "readable",
  process: t.state === "quiet" ? "confirmed_exited" : "observed", attention: t.state === "reply" ? "new" : "seen", pendingQuestion: t.state === "question",
  status: { activity: activityOf(t), label: labelOf(t), yourTurn: waits(t), newReply: t.state === "reply", runActive: t.state === "working" } as HomeConversation["status"],
});
/** What a workspace's own start page offers (Aloita tästä). */
const GOALS: Record<string, { title: string; prompt: string }[]> = {
  kotisivu: [{ title: "Lisää uusi sivu", prompt: "Tee kotisivulle uusi sivu, jonka aihe on" }, { title: "Tarkista linkit", prompt: "Tarkista, että kaikki kotisivun linkit toimivat." }],
  talous: [{ title: "Lisää lasku taulukkoon", prompt: "Lisää liitteenä oleva lasku taulukkoon." }],
};

type Act = {
  plus: () => void; startIn: (ws: string) => void; go: (path: string) => void; say: (text: string) => void; archive: (id: string, leaving?: boolean) => void; menu: () => void;
};
type Shared = { dir: Dir; world: World; phone: boolean; act: Act; none: boolean; ai: boolean };

/* ---------- The rail: the strip, the plus and the conversations ---------- */

function Plus({ id, look, unsent, here, onPress }: { id: string; look: "wide" | "square"; unsent: boolean; here: boolean; onPress: () => void }) {
  const said = `Uusi keskustelu${unsent ? ", viestisi on kesken" : ""}`;
  return (
    <ControlButton id={id} size="row" variant="primary" presentation={look === "square" ? "icon" : undefined} className="hb-plus" data-look={look} data-unsent={unsent || undefined} data-here={here || undefined} aria-current={here ? "page" : undefined} aria-label={said} title={`${said} · ${KEY}`} aria-keyshortcuts="Alt+N" onPress={onPress}>
      <Icon name="plus" />
      {look === "wide" ? <><span>Uusi keskustelu</span>{unsent ? <small>kesken</small> : <kbd aria-hidden="true">{KEY}</kbd>}</> : null}
    </ControlButton>
  );
}

function Rail({ dir, world, phone, act, none, ai, unsent, collapsed, setCollapsed }: Shared & { unsent: boolean; collapsed: boolean; setCollapsed: (on: boolean) => void }) {
  const { pathname } = useLocation();
  const [folded, setFolded] = useState(phone);
  const [filter, setFilter] = useState("");
  const now = dir === 0;
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const shown = none ? [] : world.workspaces.filter((w) => w.visibility !== "hidden");
  const row = (t: Talk) => ({
    agentId: t.id, href: talkPath(t.id), title: t.title, activity: activityOf(t), activityLabel: labelOf(t), controlLabel: "",
    changedAt: Date.now() - t.minutes * 60_000, selected: pathname === talkPath(t.id), question: t.state === "question", readyKey: t.state === "reply" ? `reply:${t.id}` : undefined,
    detail: `${t.id === SHARED.id ? "Venla" : nameOf(t.ws)} · ${labelOf(t)}`, workspaceId: t.ws, workspaceName: t.id === SHARED.id ? "Venla" : nameOf(t.ws), workspaceIcon: icons.get(t.ws),
  }) as AgentNavModel;
  const list = (...states: Talk["state"][]) => world.talks.filter((t) => states.includes(t.state)).map(row);
  const listed = shown.map((w) => ({ id: w.workspace_id, name: w.name, icon: icons.get(w.workspace_id) }));
  const inSpaces = pathname === SPACES || pathname === ADD || pathname.startsWith("/w/");
  const press = (id: PlaceId) => () => {
    const p = PLACES.find((x) => x.id === id);
    if (p?.href) act.go(p.href);
    else act.say(id === "browser" ? "Palvelimen selain aukeaa tähän viereen kuten nyt." : "Haku aukeaa ruudun keskelle kuten nyt.");
  };
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: press("search") };
  const current = (id: PlaceId, href?: string) => (id === "spaces" ? inSpaces : !!href && pathname === href);
  const fold = <Spot id="fold" quiet said={collapsed ? "Näytä luettelot" : "Piilota luettelot"} picture={<Icon name={collapsed ? "forward" : "back"} />} onPress={() => setCollapsed(!collapsed)} />;
  const strip = phone
    ? PLACES.filter((p) => p.id !== "search").map((p) => (
        <div className="ah-rail-home-row" key={p.id}>
          <LinkRow href={p.href ?? "/selain"} onNavigate={press(p.id)} data-testid={`place-${p.id}`} kind="home" current={current(p.id, p.href)} className="ah-rail-home"><Picture id={p.id} /><span className="ah-rail-home-label">{p.label}</span>{p.id === "spaces" ? <span className="pl-end">{shown.length || ""}</span> : null}</LinkRow>
        </div>
      ))
    : <TooltipSide.Provider value="end"><div className="pl-edge" onKeyDown={arrows}><div className="pl-places" role="group" aria-label="Paikat">
        {PLACES.map((p) => <Spot key={p.id} id={p.id} name={p.short} said={p.id === "search" ? "Haku · Ctrl+K" : p.label} href={p.href} current={current(p.id, p.href)} picture={<Picture id={p.id} />} onPress={press(p.id)} />)}
      </div>{collapsed ? null : fold}</div></TooltipSide.Provider>;
  const account = <button type="button" className="pl-account" aria-label="Aino Testaaja, Tilivalikko" onClick={() => act.say("Tilivalikko aukeaa kuten nyt.")}><span>A</span>{collapsed ? null : <b>Aino Testaaja</b>}</button>;
  // Today's places, as the production rail draws them.
  const old = ([["home", "home-link", "Etusivu", HOME], ["shares", "rail-shares", "Tuotokset", "/shares"], ["schedules", "rail-schedules", "Ajastukset", "/schedules"], ["browser", "browser-rail-row", "Oma selain", undefined], ["resources", "rail-resources", "Agentin käytössä", "/resources"]] as const)
    .map(([id, testId, label, href]): RailPlace => ({ id, testId, label, href, current: pathname === href, onNavigate: act.go, onOpen: press("browser") }));
  const found = shown.filter((w) => w.name.includes(filter.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, "fi"));
  // Sinun vuorosi says its workspace, as round 4 of the strip settled.
  const tags = now ? "" : list("reply", "question").map((r) => `[data-testid="rail-yours"] [data-testid="agent-item-${r.agentId}"] .ah-nav-time::before{content:"${r.workspaceName}"}`).join("");
  const card = { onNew: act.startIn, newReason: () => "" };
  const rowArchive = { reason: (id: string) => (id === SHARED.id ? "Tämä on toisen keskustelu." : ""), run: (id: string, leave?: () => void) => { leave?.(); act.archive(id); } };
  return <>
    <style>{tags}</style>
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={now && pathname === HOME}
      filterValue={filter} resultSummary={String(found.length)} listState={shown.length ? (found.length ? "ready" : "filtered-empty") : "empty"}
      adaptive={{ places: old, search: door, filter: now && shown.length > FIND_FROM }}
      search={phone ? <SearchDoor {...door} /> : null}
      pages={now ? (phone ? old.slice(1).map((p) => <div className="ah-rail-home-row" key={p.id}><LinkRow href={p.href ?? "/selain"} onNavigate={() => (p.href ? act.go(p.href) : press("browser")())} data-testid={p.testId} kind="home" current={p.current} className="ah-rail-home"><Picture id={p.id as PlaceId} /><span className="ah-rail-home-label">{p.label}</span></LinkRow></div>) : null)
        : <><div className="hb-plusrow"><Plus id={phone ? "uusi-valikossa" : "uusi"} look={collapsed ? "square" : "wide"} unsent={unsent} here={pathname === NEW} onPress={act.plus} /></div>{strip}</>}
      onToggle={() => setCollapsed(!collapsed)} onFilter={setFilter} onRefresh={() => act.say("Luettelo on ajan tasalla.")} onCreateWorkspace={() => act.go(ai ? ADD : SIGN)}
      sessionActions={collapsed && !now ? <>{account}{fold}</> : account}
      now={<NowSections yours={list("reply", "question")} running={list("working")} collapsed={collapsed} workspaces={listed} card={card} archive={rowArchive}
        quiet={collapsed ? undefined : <QuietSection rows={list("quiet")} workspaces={listed} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} card={card} archive={rowArchive} />} />}
    >
      {now ? found.map((w) => <WorkspaceNavRow key={w.workspace_id} name={w.name} href={wsPath(w.workspace_id)} icon={icons.get(w.workspace_id)} selected={pathname === wsPath(w.workspace_id)} workspaceMenu={<WorkspaceActions workspace={w} onNew={act.startIn} rail />} />) : null}
    </WorkspaceRail>
  </>;
}

/* ---------- Työtilat, as its round 4 left it ---------- */

function SpacesPage({ world, phone, act, none }: Shared) {
  const all = none ? [] : seen(world);
  const [term, setTerm] = useState("");
  const [opened, setOpened] = useState(false);
  const q = fold(term.trim());
  const of = (id: string) => world.talks.filter((t) => t.ws === id);
  const live = (id: string) => of(id).some((t) => t.state !== "quiet");
  const now = q ? [] : all.filter(live).sort((a, b) => Number(of(b).some(waits)) - Number(of(a).some(waits)) || byName(a, b));
  const rest = q ? all.filter((id) => nameOf(id).includes(q)).sort((a, b) => Number(nameOf(b).startsWith(q)) - Number(nameOf(a).startsWith(q)) || byName(a, b)) : all.filter((id) => !live(id)).sort(byName);
  const order = { reply: 0, question: 0, working: 1, quiet: 2 };
  const hidden = none ? [] : world.workspaces.filter((w) => w.visibility === "hidden");
  const name = (id: string) => <button type="button" className="pl-row" data-space="" data-testid={`space-${nameOf(id)}`} onClick={() => act.go(wsPath(id))}><Icon name="folder" className="pl-folder" /><span>{nameOf(id)}</span><small>{q && live(id) ? "kesken" : lastUsed(useOf(world, id))}</small></button>;
  const start = (id: string) => <QuickTooltip label={`Uusi keskustelu: ${nameOf(id)}`}><ControlButton size="row" variant="quiet" className="pl-start" data-start="" data-testid={`start-${nameOf(id)}`} aria-label={`Uusi keskustelu työtilassa ${nameOf(id)}`} onPress={() => act.startIn(id)}><Icon name="plus" /></ControlButton></QuickTooltip>;
  const n = (test: (t: Talk) => boolean) => world.talks.filter(test).length;
  return (
    <div className="pl-page" data-testid="spaces-page" onKeyDown={listKeys}>
      <header><div><h1>Työtilat</h1>{all.length ? <p>{all.length === 1 ? "1 työtila" : `${all.length} työtilaa`} · {n(waits)} odottaa sinua · {n((t) => t.state === "working")} käynnissä</p> : null}</div>
        {all.length ? <ControlButton size="row" variant="secondary" data-testid="space-new" onPress={() => act.go(ADD)}><Icon name="folderPlus" />Uusi työtila</ControlButton> : null}</header>
      {all.length ? null : <div className="pl-none"><b>Ei vielä mitään kesken</b><p>Kun lähetät ensimmäisen viestin, sille syntyy työtila: kansio, jossa asian tiedostot ja keskustelut pysyvät yhdessä.</p>
        <div className="pl-buttons"><ControlButton id="eka-viesti" size="row" variant="primary" onPress={act.plus}><Icon name="plus" />Kirjoita ensimmäinen viesti</ControlButton><ControlButton size="row" variant="secondary" data-testid="space-new" onPress={() => act.go(ADD)}>Lisää työtila</ControlButton></div></div>}
      {all.length > FIND_FROM ? <Find term={term} setTerm={setTerm} phone={phone} /> : null}
      {now.length ? <section aria-labelledby="pl-now"><h2 id="pl-now">Kesken</h2><ul className="pl-now">{now.map((id) => {
        const own = of(id).sort((a, b) => order[a.state] - order[b.state] || a.minutes - b.minutes);
        return <li key={id}><div>{name(id)}{start(id)}</div>
          <ul>{own.slice(0, 3).map((t) => <li key={t.id}><button type="button" data-testid={`talk-${t.id}`} onClick={() => act.go(talkPath(t.id))}><i className="pl-dot" data-state={waits(t) ? "yours" : t.state === "working" ? "running" : "quiet"} aria-hidden="true" /><span>{t.title}</span><small>{waits(t) ? "Sinun vuorosi" : labelOf(t)}</small></button></li>)}
            {own.length > 3 ? <li><button type="button" onClick={() => act.go(wsPath(id))}><i aria-hidden="true" /><small>{own.length - 3} muuta</small></button></li> : null}</ul></li>;
      })}</ul></section> : null}
      {rest.length ? <section aria-label={q ? "Osumat" : "Muut"}>{now.length ? <h2>Muut</h2> : null}<ul className="pl-rest">{rest.map((id, i) => <li key={id} data-first={(!!q && i === 0) || undefined}>{name(id)}{start(id)}</li>)}</ul></section> : q ? <p className="pl-empty">Ei työtilaa nimellä ”{term.trim()}”.</p> : null}
      {hidden.length ? <div className="pl-hidden"><button type="button" data-testid="space-hidden" aria-expanded={opened} onClick={() => setOpened(!opened)}><Icon name={opened ? "down" : "forward"} />Piilotetut <span className="ah-rail-count">{hidden.length}</span></button>
        {opened ? <ul>{hidden.map((w) => <li key={w.workspace_id}><span>{w.name}</span><ControlButton size="inline" variant="secondary" onPress={() => act.say("Palautus toimii kuten nyt.")}>Palauta</ControlButton></li>)}</ul> : null}</div> : null}
    </div>
  );
}

/* ---------- Pages ---------- */

const Head = ({ name, about }: { name: string; about?: string }) => <header><div><h1>{name}</h1>{about ? <p>{about}</p> : null}</div></header>;

function SpacePage({ world, id, act }: Shared & { id: string }) {
  const action = useCardArchiveAction(async (x) => { act.archive(x); return true; });
  const own = world.talks.filter((t) => t.ws === id);
  const w = world.workspaces.find((x) => x.workspace_id === id);
  return (
    <div className="pl-page" data-testid="space-page">
      <header><Icon name="folder" className="pl-folder" /><div><h1 className="pl-mono">{nameOf(id)}</h1><p>{ABOUT[nameOf(id)] ?? `~/${nameOf(id)}`}</p></div></header>
      {w ? <WorkspaceActions page workspace={w} onNew={act.startIn} /> : null}
      <section><h2>Avoimet keskustelut</h2>{own.length ? <HomeConversationGrid conversations={own.map(cardOf)} archiveAction={action} /> : <p className="pl-empty">Ei avoimia keskusteluja.</p>}</section>
    </div>
  );
}
function AddPage({ act, make }: { act: Act; make: (name: string) => void }) {
  const [name, setName] = useState("muistiinpanot");
  return (
    <div className="pl-page" data-testid="add-page">
      <Head name="Uusi työtila" about="Sivu on kuten nyt, tässä lyhyenä." />
      <label>Nimi<input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && slug(name)) make(slug(name)); }} /></label>
      <div className="pl-buttons"><ControlButton id="luo-tila" size="row" variant="primary" isDisabled={!slug(name)} onPress={() => make(slug(name))}>Luo työtila</ControlButton><ControlButton size="row" variant="secondary" onPress={() => act.say("Kopiointi toimii kuten nyt.")}><Icon name="github" />Kopioi GitHubista</ControlButton></div>
    </div>
  );
}
const PAGES: Record<string, [string, string]> = {
  "/shares": ["Tuotokset", "Sivut ja tiedostot, jotka agentti on tehnyt sinulle."],
  "/schedules": ["Ajastukset", "Työt, jotka agentti tekee itse sovittuun aikaan."],
  "/resources": ["Agentin käytössä", "Palvelut ja kansiot, joita agentti voi käyttää."],
};

/** Today's step before everything else, shortened. */
function SignIn({ guest, now, onDone, onShared }: { guest: boolean; now: boolean; onDone: () => void; onShared: () => void }) {
  return (
    <div className="hb-sign" data-testid="sign-page"><div>
      {guest && now ? <aside><b>Venla jakoi sinulle: {SHARED.title}</b><p>Jaettu aukeaa ilman käyttöönottoa.</p><ControlButton id="avaa-jaettu" size="row" variant="primary" onPress={onShared}>Avaa jaettu</ControlButton></aside> : null}
      <h1>Kirjaudu tekoälyyn</h1>
      <p>Agentti käyttää omaa tilaustasi. Tämä vaihe on kuten nyt, tässä lyhyenä.</p>
      <ControlButton id="kirjaudu" size="row" variant={guest && now ? "secondary" : "primary"} onPress={onDone}>Kirjaudu ja jatka</ControlButton>
      {guest && !now ? <ControlButton size="row" variant="quiet" onPress={onShared}>Takaisin Venlan keskusteluun</ControlButton> : null}
    </div></div>
  );
}

/** What waits, where the column that says it is not in sight. */
function Waiting({ world, act }: { world: World; act: Act }) {
  const all = world.talks.filter(waits);
  if (!all.length) return null;
  return (
    <section className="hb-waits" data-testid="waits"><h2>{all.length} odottaa sinua</h2>
      <ul>{all.slice(0, 3).map((t) => <li key={t.id}><button type="button" data-testid={`wait-${t.id}`} onClick={() => act.go(talkPath(t.id))}><i className="pl-dot" data-state="yours" aria-hidden="true" /><span>{t.title}</span><small>{nameOf(t.ws)}</small></button></li>)}
        {all.length > 3 ? <li><button type="button" onClick={act.menu}><i /><span>{all.length - 3} muuta</span></button></li> : null}</ul>
    </section>
  );
}
/** Sent from here without leaving; the answer comes to the same place. */
const Sent = ({ sent, act }: { sent: Talk[]; act: Act }) => (sent.length ? (
  <section className="hb-waits" data-testid="sent" aria-live="polite"><h2>Lähetit tästä</h2>
    <ul>{sent.slice(0, 3).map((t) => <li key={t.id}><button type="button" data-testid={`sent-${t.id}`} onClick={() => act.go(talkPath(t.id))}><i className="pl-dot" data-state={waits(t) ? "yours" : "running"} aria-hidden="true" /><span>{t.title}</span><small>{waits(t) ? "Avaa" : labelOf(t)}</small>{waits(t) ? <p>{t.messages.at(-1)?.text}</p> : null}</button></li>)}</ul>
  </section>
) : null);

function NewTalk({ dir, world, act, none, place, send, back, onBack, blind, sent }: Shared & { place: PlaceProps; send: (text: string, stay?: boolean) => void; back?: string; onBack: () => void; blind: boolean; sent: Talk[] }) {
  const ws = nameOf(place.draft.ws);
  const waiting = blind && !sent.length && world.talks.some(waits);
  const goals = none || waiting || sent.length ? undefined : GOALS[ws];
  // Today a conversation begins in the workspace it was started from.
  const only = dir === 0 ? { ...world, workspaces: world.workspaces.filter((w) => w.workspace_id === place.draft.ws) } : world;
  return (
    <ConversationFrame>
      <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" controlLabel="" workspaceLabel={none ? "" : ws} workspaceHref={none ? undefined : wsPath(place.draft.ws)} detailsExpanded={false} onToggleDetails={noop} emptyConversation detailsFacts={[]} />
      <ConversationStream label="Uusi keskustelu">
        <section className="ws-here" data-testid="new-talk" data-waits={waiting || undefined} data-bare={!back || undefined}>
          {back && dir ? <button id="palaa" type="button" className="pl-back" title="Esc" onClick={onBack}><Icon name="back" /><span>Palaa: {back}</span></button> : null}
          {waiting ? <Waiting world={world} act={act} /> : null}
          <Sent sent={sent} act={act} />
          {none ? <div><h2>Mitä haluat tehdä?</h2><p>Kirjoita se omin sanoin. Ensimmäiselle asiallesi syntyy työtila <span className="ws-name">muistiinpanot</span>.</p></div> : null}
          {goals ? <StartGoals goals={goals} onGoal={(g) => place.setText(g.prompt)} /> : null}
        </section>
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold"><PlacedField {...place} world={only} lead="Uusi keskustelu työtilassa" onSend={send} />
        {dir && !none ? <div className="hb-stay">{place.draft.text.trim() ? <button id="laheta-jaa" type="button" onClick={() => send(place.draft.text, true)}>Lähetä ja jää tähän</button> : null}</div> : null}
      </div></div>
    </ConversationFrame>
  );
}

function Conversation({ talk, reply, act, resume, onResumed, waiting, world, phone }: { world: World; talk: Talk; reply: (id: string, text: string) => void; act: Act; resume?: string; onResumed: () => void; waiting: number; phone: boolean }) {
  const [text, setText] = useState("");
  const [details, setDetails] = useState(false);
  const [listing, setListing] = useState(false);
  const shared = talk.id === SHARED.id;
  const go = (raw?: string) => { const t = (raw ?? text).trim(); if (t) { reply(talk.id, t); setText(""); } };
  const copied = () => act.say("Viesti kopioitiin.");
  const items = talk.messages.map((m, i) => ({ id: `m${i}`, kind: m.who === "me" ? "user" : "assistant", content: m.who === "me" ? <UserMessage sourceText={m.text} onCopy={copied}><Markdown text={m.text} /></UserMessage> : <AssistantMessage sourceText={m.text} onCopy={copied}><Markdown text={m.text} /></AssistantMessage> }));
  return (
    <ConversationFrame>
      <AgentHeader title={talk.title} activityLabel={labelOf(talk)} activityKind={talk.state === "working" ? "working" : "neutral"} activityAnimated={talk.state === "working"} controlLabel="" workspaceLabel={shared ? "Venla" : nameOf(talk.ws)} workspaceHref={shared ? undefined : wsPath(talk.ws)} detailsExpanded={details} onToggleDetails={() => setDetails(!details)} detailsFacts={[{ label: "Työtila", value: nameOf(talk.ws) }]}
        archive={shared ? undefined : { state: "active", eligible: talk.state !== "working", busy: false, onArchive: () => act.archive(talk.id, true), onRestore: noop }} />
      {resume ? <div className="hb-resume" data-testid="resume"><p>{resume}{phone && waiting ? "" : waiting ? ` ${waiting} odottaa sinua.` : ""}</p>{phone && waiting ? <button id="nayta-odottavat" type="button" aria-expanded={listing} onClick={() => setListing(!listing)}>{waiting} odottaa sinua</button> : <button id="selva" type="button" onClick={onResumed}>Selvä</button>}{listing ? <Waiting world={world} act={act} /> : null}</div> : null}
      {shared ? <div className="hb-resume"><p>Venla jakoi tämän sinulle. Voit lukea ja vastata ilman omaa tekoälyä.</p></div> : null}
      <ConversationStream label={talk.title}><ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} /></ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold"><Composer value={text} onChange={setText} activity={talk.state === "working" ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={go} onSteer={go} onFollowUp={go} /></div></div>
    </ConversationFrame>
  );
}

/** A drawing of a phone's keyboard, so the preview shows what is left. */
const Keyboard = ({ onDone }: { onDone: () => void }) => (
  <div className="sf-kb" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
    <button type="button" onClick={onDone}>Valmis</button>
    <div aria-hidden="true">{["qwertyuiopå", "asdfghjklöä", "zxcvbnm"].map((r) => <p key={r}>{[...r].map((k) => <i key={k}>{k}</i>)}</p>)}<p><i className="sf-kb-space">välilyönti</i></p></div>
  </div>
);
const typing = (el: EventTarget | null) => el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement;

/* ---------- The product ---------- */

type Where = { dir: Dir; moment: Moment; how: How };
/** What was last open in this browser, and when one was there. */
const lastIn = ({ moment, how }: Where) => (moment === "eka" || how === "kone" ? undefined : how === "valilehti" ? "yhteys" : "fontit");
function startOf(at: Where): string {
  if (at.moment === "eka") return at.how === "vieras" && at.dir ? talkPath(SHARED.id) : SIGN;
  if (at.moment === "arkisto") return talkPath("sahko");
  if (at.how === "tunti") return talkPath("yhteys");
  if (at.how === "linkki") return talkPath("lautat");
  const last = lastIn(at);
  return at.dir === 0 ? HOME : at.dir === 2 ? SPACES : at.dir === 3 && last ? talkPath(last) : NEW;
}

function App({ dir, moment, how, phone, w, preview }: Where & { phone: boolean; w: number; preview: boolean }) {
  const guest = how === "vieras";
  const [world, setWorld] = useState<World>(() => { const x = worldOf(moment === "eka"); return guest ? { ...x, talks: [SHARED] } : x; });
  /** No workspace yet: the only one is made by the first message. */
  const [none, setNone] = useState(moment === "eka");
  const [ai, setAi] = useState(moment !== "eka");
  const [pins, setPins] = useState(FIVE);
  const [last, setLast] = useState(lastIn({ dir, moment, how }));
  const [collapsed, setCollapsed] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  const [from, setFrom] = useState<{ href: string; name: string }>();
  const [sentIds, setSent] = useState<string[]>([]);
  const [note, setNote] = useState<{ text: string; undo?: () => void }>();
  const [keyboard, setKeyboard] = useState(false);
  const { pathname } = useLocation();
  const [resume, setResume] = useState(() => (dir === 3 && last && startOf({ dir, moment, how }) === talkPath(last) ? (how === "valilehti" ? "Tämä on auki myös toisessa välilehdessä." : "Jatkat siitä, missä olit eilen klo 16.40.") : ""));
  // The note is about the place one came to, so it goes when one goes elsewhere.
  const came = useRef(pathname);
  useEffect(() => { if (pathname !== came.current) setResume(""); }, [pathname]);
  const nav = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const chooser = useRef<() => void>(noop);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote(undefined), note.undo ? 9000 : 3600); return () => clearTimeout(t); }, [note]);

  const talk = world.talks.find((t) => pathname === talkPath(t.id));
  const space1 = pathname.startsWith("/w/") ? pathname.slice(3) : undefined;
  const starting = pathname === NEW;
  const yours = world.talks.filter(waits);
  const heading = starting ? "Uusi keskustelu" : talk?.title ?? (space1 ? nameOf(space1) : pathname === SPACES ? "Työtilat" : pathname === ADD ? "Uusi työtila" : PAGES[pathname]?.[0] ?? "Etusivu");
  const suggest = (here?: string): [string, Why] => (none ? [idOf("muistiinpanot"), "only"] : here ? [here, "here"] : [usual(world), "usual"]);
  const [ws, why] = suggest();
  const now: Draft = draft ?? { ws, why, text: "" };
  const unsent = !!draft?.text.trim() && !starting;

  const drawer = (open: boolean) => { const el = root.current; if (open) el?.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click(); else el?.querySelector<HTMLElement>(".ah-mobile-open .ah-mobile-scrim")?.click(); };
  const focusing = useRef(0);
  const focusField = useCallback(() => {
    cancelAnimationFrame(focusing.current);
    let tries = 0;
    const take = () => {
      const el = root.current?.querySelector<HTMLTextAreaElement>("[data-testid=message-input]");
      if (el && document.activeElement !== el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); }
      if (tries++ < 4 || (!el && tries < 20)) focusing.current = requestAnimationFrame(take);
    };
    focusing.current = requestAnimationFrame(take);
  }, []);
  const go = (path: string) => { setResume(""); if (path !== NEW) setSent([]); if (path.startsWith("/c/") && path !== talkPath(SHARED.id)) setLast(path.slice(3)); if (starting && !draft?.text.trim()) setDraft(undefined); nav(path); if (phone) drawer(false); };
  /** The arrival, which the server's name and leaving a page come back to. */
  const arrive = (here?: string, talks = world.talks) => {
    if (guest && !ai) return go(talkPath(SHARED.id));
    if (dir === 2) return go(SPACES);
    const next = dir === 3 ? talks.find(waits) : undefined;
    if (next && here) return go(talkPath(next.id));
    setFrom(undefined);
    if (!draft?.text.trim()) { const [ws, why] = suggest(here); setDraft({ ws, why, text: "" }); }
    go(NEW);
    // On a phone the keyboard would cover what waits, so only the plus calls it.
    if (!phone) focusField();
  };
  const enter = (d: Draft) => { if (!starting) setFrom({ href: pathname, name: heading }); setResume(""); setDraft(d); nav(NEW, { replace: starting }); if (phone) drawer(false); focusField(); };
  const plus = () => {
    if (!ai) return go(SIGN);
    if (starting) { if (phone) drawer(false); return focusField(); }
    if (draft?.text.trim()) return enter({ ...draft, resumed: true });
    const [ws, why] = suggest(space1 ?? talk?.ws);
    enter({ ws, why, text: "" });
  };
  const act: Act = {
    plus, go, menu: () => drawer(true), say: (text) => setNote({ text }),
    startIn: (ws) => enter({ ws, why: "press", text: draft?.text ?? "" }),
    archive: (id, leaving) => {
      const gone = world.talks.find((t) => t.id === id);
      if (!gone) return;
      const talks = world.talks.filter((t) => t.id !== id);
      setWorld((x) => ({ ...x, talks }));
      const wasOpen = leaving || pathname === talkPath(id);
      if (wasOpen) { if (dir === 0) go(wsPath(gone.ws)); else arrive(gone.ws, talks); }
      setNote({ text: `Arkistoitu: ${gone.title}`, undo: () => { setWorld((x) => ({ ...x, talks: [gone, ...x.talks] })); if (wasOpen) go(talkPath(id)); setNote(undefined); } });
    },
  };
  // The name's own link leads to today's address of the front page.
  const arriving = useRef(noop);
  arriving.current = () => arrive();
  useEffect(() => { if (dir && pathname === HOME) arriving.current(); }, [pathname]);

  const press = useRef(noop);
  press.current = () => { if (starting && document.activeElement?.closest(".tp-field, .tp-list")) chooser.current(); else plus(); };
  const leave = useRef(noop);
  leave.current = () => { if (starting && from) go(from.href); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "KeyN" && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && dir) { e.preventDefault(); press.current(); }
      else if (e.key === "Escape" && !e.defaultPrevented) leave.current();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => { if (starting && !phone) focusField(); }, []);

  const change = (id: string, next: (t: Talk) => Talk) => setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === id ? next(t) : t)) }));
  const answer = (id: string, text: string) => { timers.current.push(window.setTimeout(() => change(id, (t) => ({ ...t, state: "reply", minutes: 0, messages: [...t.messages, { who: "agent", text }] })), 2600)); };
  const send = (raw: string, stay?: boolean) => {
    const text = raw.trim();
    if (!text) return;
    const id = `t${Date.now()}`;
    setWorld((x) => ({ ...x, use: { ...x.use, [now.ws]: { days: (x.use[now.ws]?.days ?? 0) + 1, last: 0 } }, talks: [{ id, ws: now.ws, title: text.slice(0, 48), state: "working", minutes: 0, messages: [{ who: "me", text }] }, ...x.talks] }));
    answer(id, /tomaatit/.test(text) ? "Maaliskuun puolivälissä sisälle. Ulos vasta, kun yöt ovat lämpimiä." : /ostoslista/.test(text) ? "Lista on valmis. Lisäsin siihen myös kahvin." : `Selvä. Katson ensin, mitä työtilassa \`${nameOf(now.ws)}\` on, ja kerron sitten, miten etenen.`);
    setNone(false);
    if (stay) { setSent((x) => [id, ...x]); setDraft({ ws: now.ws, why: now.why, text: "" }); return focusField(); }
    setDraft(undefined);
    setLast(id);
    setSent([]);
    nav(talkPath(id), { replace: true });
    if (!phone) focusField();
  };
  const reply = (id: string, said: string) => { change(id, (t) => ({ ...t, state: "working", messages: [...t.messages, { who: "me", text: said }] })); answer(id, id === "lautat" ? "Varasin lähdön klo 9.15. Vahvistus tulee sähköpostiisi." : id === "yhteys" ? "Sivu on julkaistu." : "Selvä, teen sen."); };
  const setPlace = (ws: string, text?: string) => setDraft((d) => { const x = d ?? now; return ws === x.ws ? { ...x, text: text ?? x.text } : ws === x.was ? { ...x, ws, text: text ?? x.text, was: undefined, why: "press" } : { ...x, ws, text: text ?? x.text, why: "press", was: x.was ?? x.ws }; });
  const make = (name: string) => { setWorld((x) => (x.workspaces.some((w) => w.name === name) ? x : { ...x, workspaces: [...(none ? [] : x.workspaces), space(name)] })); setNone(false); };
  const place: PlaceProps = {
    v: 0, world, pins, phone, draft: now, chooser, setPlace,
    setPins: (next, said) => { setPins(next); if (said) act.say(said); },
    setText: (text) => setDraft((d) => ({ ...(d ?? now), text })),
    undo: () => setDraft((d) => (d?.was ? { ...d, ws: d.was, was: undefined, why: "press" } : d)),
    create: (name, text) => { make(name); setPlace(idOf(name), text); act.say(`Työtila ${name} syntyy, kun lähetät viestin.`); },
    clear: () => setDraft((d) => d && { ...d, text: "", resumed: false }),
  };
  const shared: Shared = { dir, world, phone, act, none, ai };
  const sent = sentIds.map((id) => world.talks.find((t) => t.id === id)).filter((t): t is Talk => !!t);
  const visible = none ? [] : world.workspaces.filter((x) => x.visibility !== "hidden");
  const view = starting ? <NewTalk {...shared} place={place} send={send} back={from?.name} onBack={() => leave.current()} blind={!!dir && (phone || collapsed)} sent={sent} />
    : talk ? <Conversation key={talk.id} talk={talk} reply={reply} act={act} resume={resume} onResumed={() => setResume("")} world={world} waiting={yours.length} phone={phone} />
    : <div className="pl-scroll" key={pathname}>{
        space1 ? <SpacePage {...shared} id={space1} />
        : pathname === SPACES ? <SpacesPage {...shared} />
        : pathname === ADD ? <AddPage act={act} make={(name) => { make(name); go(wsPath(idOf(name))); }} />
        : PAGES[pathname] ? <div className="pl-page"><Head name={PAGES[pathname][0]} about={PAGES[pathname][1]} /></div>
        : dir ? null
        : <div data-testid="home-page"><HomeWorkspaces workspaces={visible} conversations={world.talks.map(cardOf)} onNew={act.startIn} onCreate={() => go(ADD)} onArchive={async (id) => { act.archive(id); return true; }} /></div>
      }</div>;
  const size = { "--pl-strip": "68px", "--pl-rail": `${68 + Math.max(284, Math.min(356, w - 814 - 68))}px` } as CSSProperties;
  return (
    <div className="pl-app fl-scene" ref={root} style={size} data-dir={dir} data-edge={(!phone && dir) || undefined} data-phone={phone || undefined} data-kb={(keyboard && preview) || undefined} data-path={pathname}
      onFocus={(e) => { if (preview && typing(e.target)) setKeyboard(true); }} onBlur={() => { if (preview) window.setTimeout(() => { if (!typing(document.activeElement)) setKeyboard(false); }, 200); }}>
      {pathname === SIGN ? <SignIn guest={guest} now={!dir} onDone={() => { setAi(true); if (dir === 0) go(HOME); else if (dir === 2) go(SPACES); else { setDraft(undefined); go(NEW); if (!phone) focusField(); } }} onShared={() => go(talkPath(SHARED.id))} />
        : <AppShell mobileTitle={heading} navigationBadge={yours.length} rail={<Rail {...shared} unsent={unsent} collapsed={collapsed && !phone} setCollapsed={setCollapsed} />} main={starting || talk ? <div className="ah-state">{view}</div> : view} />}
      {phone && dir && pathname !== SIGN ? <div className="hb-corner"><Plus id="uusi" look="square" unsent={unsent} here={starting} onPress={plus} /></div> : null}
      {keyboard && preview ? <Keyboard onDone={() => (document.activeElement as HTMLElement | null)?.blur()} /> : null}
      {note ? <p className="fl-note" role="status" data-over={starting || !!talk || undefined}><span>{note.text}</span>{note.undo ? <button id="palauta" type="button" onClick={note.undo}>Palauta</button> : null}</p> : null}
    </div>
  );
}

/* ---------- The walks ---------- */

const frame = () => new Promise<void>((r) => { let done = false; const end = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => requestAnimationFrame(end)); setTimeout(end, 120); });
/** On the screen: the phone's closed menu keeps its rows, off to the side. */
const visibleOne = (sel: string) => {
  const app = document.querySelector(".pl-app")?.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>(sel)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && !!app && r.right > app.left && !e.closest("[inert]"); });
};
async function take(step: Step): Promise<boolean> {
  for (let i = 0; i < 40; i++) {
    let el: HTMLElement | undefined;
    if (typeof step !== "string") el = visibleOne('.pl-app [data-testid="message-input"]');
    else if (step.startsWith("#")) el = visibleOne(`.pl-app ${step}`);
    else if (step === "home-create") el = visibleOne('.pl-app [data-testid="home-page"] [data-testid="workspace-create"]');
    else if (step === "archive") {
      // A narrow header keeps the archive in its menu.
      el = visibleOne('.pl-app [data-testid="header-archive"]') ?? [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((e) => e.textContent?.includes("Arkistoi"));
      if (!el && i % 8 === 0) visibleOne('.pl-app [data-testid="conversation-menu"]')?.click();
    } else {
      el = visibleOne(step.startsWith("agent-item-") ? `.pl-app [data-testid="${step}"] a` : `.pl-app [data-testid="${step}"]:not([disabled])`);
      if (!el && i % 8 === 1) visibleOne('.pl-app[data-phone] [data-testid="navigation-open"]')?.click();
    }
    if (el) {
      el.scrollIntoView({ block: "nearest" });
      if (typeof step === "string") el.click();
      else { el.focus({ preventScroll: true }); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(el, step.type); el.dispatchEvent(new Event("input", { bubbles: true })); }
      await frame();
      return true;
    }
    await frame();
  }
  return false;
}

/* ---------- The review page ---------- */

// Kept over a switch of version, so the same moment is compared.
const asked = new URLSearchParams(location.search);
const kept = { moment: "aamu" as Moment, how: "aamu" as How, step: 0, compare: asked.has("nyt"), phone: asked.get("puhelin") === "1", theme: initialTheme(["light", "dark"]) as "light" | "dark" };
const momentOf = (m: Moment) => MOMENTS.find((x) => x.id === m)!;
const settle = (m: Moment, how?: string | null) => { const all = momentOf(m).hows; return { moment: m, how: (all ? all.find((h) => h.id === how)?.id ?? all[0].id : "aamu") as How }; };
if (MOMENTS.some((m) => m.id === asked.get("at"))) Object.assign(kept, settle(asked.get("at") as Moment, asked.get("how")));
kept.step = Number(asked.get("step") ?? 0) || 0;
let redo: () => void = noop;

function Review({ dir: chosen }: { dir: 1 | 2 | 3 }) {
  const small = innerWidth < 600;
  const [, redraw] = useState(0);
  const [run, setRun] = useState(0);
  const [step, setStep] = useState(0);
  const [room, setRoom] = useState(innerWidth);
  const { moment, how, compare, theme } = kept;
  const dir: Dir = compare ? 0 : chosen;
  const framed = !small && (kept.phone || moment === "puhelin");
  const phone = small || framed;
  const change = (p: Partial<typeof kept>, again = false) => { Object.assign(kept, p); if (again) { if (!("step" in p)) kept.step = 0; setRun((r) => r + 1); } else redraw((r) => r + 1); };
  redo = () => change({ step: kept.step }, true);
  // As wide as the panel gives, within what the product draws as a desktop; a
  // narrower panel shows it a little smaller.
  const w = phone ? 390 : Math.max(900, Math.min(1280, room));
  const h = phone ? 844 : 760;
  const zoom = phone ? 1 : Math.min(1, room / w);
  pretend(small ? null : { width: w, height: h, touch: framed });
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => pretend(null), []);
  useEffect(() => { const f = () => setRoom(innerWidth); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const walk = walkOf(moment, how, dir);
  const key = `${phone}-${run}-${dir}-${moment}-${how}`;
  useEffect(() => {
    let live = true;
    setStep(0);
    void (async () => {
      await frame(); await frame();
      for (let i = 0; i < Math.min(walk.length, kept.step) && live; i++) { await take(walk[i]); if (live) setStep(i + 1); }
      if (live) document.documentElement.dataset.ready = key;
    })();
    return () => { live = false; };
  }, [key]);
  const busy = useRef(false);
  const next = async () => { if (busy.current || step >= walk.length) return; busy.current = true; await take(walk[step]); setStep(step + 1); busy.current = false; };
  const now = momentOf(moment);
  const hint = now.hint || now.hows?.find((x) => x.id === how)?.hint;
  return (
    <div className="pl-review" data-small={small || undefined}>
      <header className="pl-bar">
        <p className="pl-what">{compare ? COMPARE : LINES[chosen - 1]}</p>
        <div className="pl-ctl"><span role="group" aria-label="Hetki">{MOMENTS.filter((m) => !small || m.id !== "puhelin").map((m) => <button key={m.id} id={`m-${m.id}`} type="button" aria-pressed={moment === m.id} onClick={() => change(settle(m.id), true)}>{m.name}</button>)}</span></div>
        {now.hows ? <div className="pl-ctl hb-hows"><span role="group" aria-label="Tilanne">{now.hows.map((x) => <button key={x.id} id={`h-${x.id}`} type="button" aria-pressed={how === x.id} onClick={() => change({ how: x.id }, true)}>{x.name}</button>)}</span></div> : null}
        <p className="pl-say">{hint}</p>
        <div className="pl-ctl"><span><button id="next" type="button" className="pl-go" disabled={step >= walk.length} onClick={next}>Seuraava painallus</button><button id="again" type="button" onClick={() => change({}, true)}>Alusta</button></span>
          <span><button id="compare" type="button" aria-pressed={compare} onClick={() => change({ compare: !compare }, true)}>Vertaa: nyt</button>{small || moment === "puhelin" ? null : <button id="puhelimena" type="button" aria-pressed={kept.phone} onClick={() => change({ phone: !kept.phone }, true)}>Puhelimena</button>}<button id="theme" type="button" aria-pressed={theme === "dark"} onClick={() => change({ theme: theme === "dark" ? "light" : "dark" })}>Tumma</button></span></div>
      </header>
      <div className="pl-stage" data-phone={framed || undefined} data-fixed={!phone || undefined}>
        <div className="pl-fit" style={small ? undefined : ({ "--pl-h": `${h}px`, "--pl-w": `${w}px`, zoom } as CSSProperties)}>
          <MemoryRouter key={key} initialEntries={[startOf({ dir, moment, how })]}>
            <StatusBellProvider items={[]}><App dir={dir} moment={moment} how={how} phone={phone} w={w} preview={framed} /></StatusBellProvider>
          </MemoryRouter>
        </div>
      </div>
    </div>
  );
}

// Host stand-in: the cards read their recap as production does.
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  const id = /\/agents\/([^/]+)\/recap$/.exec(path)?.[1];
  if (!id) return new Response("", { status: 404 });
  const talk = TALKS.find((t) => t.id === id);
  const at = Date.now() - (talk?.minutes ?? 0) * 60_000;
  return Response.json({ schema_version: 1, latest_message: "m", latest_message_at: new Date(at).toISOString(), recap: talk?.recap ? { recap: talk.recap, next: talk.next ?? "Ei mitään.", through: "m", generated_at: at } : null });
};

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = kept.theme;
const box = document.getElementById("root")!;
const root = createRoot(box);
// The picker's arrows and digits belong to the product while one is inside it.
let inside = false;
box.addEventListener("keydown", (e) => { inside = !!(e.target as HTMLElement).closest(".pl-app"); }, true);
box.addEventListener("keydown", (e) => { if (inside && /^(Arrow|[0-9rR]$)/.test(e.key)) e.stopPropagation(); });
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
const variants = NAMES.map((_, v) => () => { if (switched) kept.compare = false; switched = true; return <Review key={v} dir={(v + 1) as 1 | 2 | 3} />; });
let switched = false;
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
NAMES.forEach((n) => { const b = document.createElement("button"); b.className = "proto-picker-item"; b.textContent = n; picker.append(b); });
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* Opaque preview frame. */ } },
});

/** For the video and the check; NOTES.md documents it. */
const settled = async () => { for (let i = 0; i < 100; i++) { await frame(); if (document.documentElement.dataset.ready) return; } };
Object.assign(window, {
  round: {
    moments: MOMENTS.map((m) => ({ id: m.id, hows: m.hows?.map((x) => x.id) })),
    async show(p: { v?: 1 | 2 | 3; at?: Moment; how?: How; step?: number; compare?: boolean; phone?: boolean; theme?: "light" | "dark" } = {}) {
      const item = p.v ? document.querySelectorAll<HTMLElement>(".proto-picker-item")[p.v - 1] : undefined;
      if (item && item.getAttribute("aria-current") !== "true") { item.click(); await frame(); await frame(); }
      const m = p.at ?? kept.moment;
      Object.assign(kept, settle(m, p.how ?? (p.at ? undefined : kept.how)), { step: p.step ?? 0, compare: !!p.compare, phone: !!p.phone, theme: p.theme ?? kept.theme });
      delete document.documentElement.dataset.ready;
      flushSync(() => redo());
      await settled();
    },
    next: () => document.getElementById("next")!.click(),
    length: () => walkOf(kept.moment, kept.how, kept.compare ? 0 : ((Number([...document.querySelectorAll(".proto-picker-item")].findIndex((e) => e.getAttribute("aria-current") === "true")) + 1) as Dir)).length,
  },
});
