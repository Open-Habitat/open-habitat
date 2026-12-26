import { Fragment, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { AccountShelf } from "../../../../web/src/components/Account";
import { PLACE_ICONS, type RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { AttachmentChips, splitAttachments } from "../../../../web/src/components/AttachmentChips";
import { altKey } from "../../../../web/src/components/altKey";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import controls from "../../../../web/src/components/Controls.module.css";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { type HomeConversation, HomeConversationGrid, homeSections, useCardArchiveAction } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { useDismissRailDrawer } from "../../../../web/src/components/railDrawer";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { add, back, bring, BUTTONS, type Choice, firsts, hold, homeOf, LIST, listed, named, news, none, out, quick, release, replace, setHome, settle, SPACE, touched } from "./choice";
import { ABOUT, idOf, nameOf, ordinary, seen, type Size, space, TALKS, type Talk, type Time, titleOf, useOf, type World, worldOf } from "./data";
import { ListEditor, type Mode, PlaceMenu, SpaceSettings, whereIs, WhoseDialog } from "./manage";
import { phonePreview } from "./phone";
import { type Draft, Name, PlaceDialog, PlacedField, type PlaceProps, type RowAction, type Told, ToldLine, Top, type Why } from "./places";
import "./round.css";

// The first look, round 5. Chosen in round 4: five buttons that keep their
// places, and # at the start of the message. Axis: how the person has a say
// in which workspaces the buttons are, and which one is the default.
// 1 Napeista: each button has its own menu.
// 2 Omassa listassa: the buttons are a list one edits.
// 3 Työtilasta: every workspace's own page says whether it is a button.

export const title = "Ensisilmäys 5 · kuka valitsee napit ja oletuksen";
export const check = {
  ready: ".fl-app main",
  clicks: [
    ["#m-2", "#valikko-talous", "#oletus", "#told-kumoa", "#m-3", "#muut", "#esille-kesamokki", "#m-4", "#valikko-puutarha", "#pois", "#valikko-kotisivu", "#vaihda", "#rivi-talous", "#m-5", "#s-3", "#m-6", "#m-8", "#fate-back", "#m-10", "#valikko-talous", "#oletus", "#m-11", "#nimi"],
    ["#m-2", "#muokkaa", "#oletus-talous", "#valmis", "#m-3", "#muokkaa", "#lisaa", "#rivi-kesamokki", "#te-kumoa", "#valmis", "#m-4", "#muokkaa", "#pois-puutarha", "#palauta", "#m-5", "#s-3", "#offer-add", "#m-8", "#fate-back", "#m-10", "#muokkaa", "#oletus-talous", "#m-11", "#nimi"],
    ["#m-2", "#paikka-talous", "#asetukset", "#oletus", "#m-3", "#muut", "#esille-kesamokki", "#tapa-always", "#told-kumoa", "#m-4", "#paikka-puutarha", "#asetukset", "#tapa-never", "#palauta", "#m-5", "#s-3", "#m-8", "#fate-back", "#m-10", "#paikka-talous", "#asetukset", "#oletus", "#m-11", "#nimi"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Napeista", "2 Omassa listassa", "3 Työtilasta"];
const lines = [
  "Jokaisella napilla on oma valikkonsa: pidä tässä, oletus, vaihda, ota pois. Käyttö täyttää ne, joita et pidä.",
  "Napit ovat oma listasi. Muokkaa avaa sen: järjestä, lisää, ota pois. Ensimmäinen on oletus, eikä mikään muutu ilman sinua.",
  "Työtilan omalla sivulla sanot, onko se napeissa ja onko se oletus. Napit vain näyttävät tuloksen.",
];
const BILL = "[sahkolasku-marraskuu.pdf](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
type Fate = "hidden" | "renamed" | "trash" | "missing";
/** `on` and `does`: the workspace the moment changes, and how. */
type Moment = {
  short: string; task: string; sample: string; answer: string; target: string; from?: string; size?: Size; time?: Time; phone?: boolean; page?: "/workspaces" | "/schedules"; at?: At;
  does?: "home" | "bring" | "out"; own?: string[]; /** Direction 2, when its list says more than what the others hold. */ list?: string[]; home?: string; fate?: Fate; text?: string; subs?: { word: string; set: Partial<Moment> }[];
};
const BASE = { sample: "Paljonko sähkö maksoi marraskuussa?", answer: "Marraskuun sähkö maksoi 84,20 €.", target: "talous" };
const moments: Moment[] = [
  { ...BASE, short: "Ei valintoja", task: "Kaksikymmentä työtilaa, mitään ei ole valittu. Luit keskustelua työtilassa kotisivu ja painoit plussaa.", from: "yhteys" },
  { ...BASE, short: "Toinen oletukseksi", task: "Painoit plussaa etusivulla, ja ehdotus on kotisivu. Haluat, että siellä ehdotetaan aina työtilaa talous.", does: "home" },
  { ...BASE, short: "Harvinainen mukaan", task: "Kesämökki on pian ajankohtainen. Tuo kesamokki nappeihin, vaikka et ole avannut sitä kuukauteen.", target: "kesamokki", sample: "Kysy tarjous keittiön kaapeista", answer: "Kirjoitin tarjouspyynnön luonnoksen. Lue se ennen lähetystä.", from: "yhteys", does: "bring" },
  { ...BASE, short: "Yksi pois", task: "Käytät työtilaa puutarha joka viikko, mutta et aloita siellä mitään itse. Ota se pois napeista.", target: "puutarha", from: "yhteys", does: "out" },
  { ...BASE, short: "Kuudes yleistyy", task: "Viisi viikkoa myöhemmin putkiremontti vie päivät. Pyöräretkellä et ole käynyt kuukauteen.", target: "taloyhtion-putkiremontti-2026", sample: "Milloin vesi on poikki meidän rapussa?", answer: "Vesi on poikki tiistaina klo 8–16.", from: "yhteys", time: "later", subs: [
    { word: "Ei valintoja", set: {} },
    { word: "Kolme valittu", set: { own: ["kotisivu", "talous", "pyoraretki"] } },
    { word: "Kaikki viisi valittu", set: { own: ["kotisivu", "talous", "pyoraretki", "muistiinpanot", "puutarha"] } },
  ] },
  { ...BASE, short: "# viestin alussa", task: "Kirjoita viestin alkuun # ja nimen alku. Muualla viestissä # on tavallista tekstiä.", from: "yhteys", text: "#ta", subs: [
    { word: "Alussa", set: {} },
    { word: "Keskellä", set: { text: "Vaihda otsikon väriksi #tal" } },
    { word: "Alkuun jälkikäteen", set: { text: "#tal Paljonko sähkö maksoi marraskuussa?" } },
  ] },
  { ...BASE, short: "Mistä painat", task: "Oletuksesi on talous. Paina plussaa.", at: "ennen", home: "talous", own: ["talous"], list: ["talous", "kotisivu", "pyoraretki", "muistiinpanot", "puutarha"], subs: [
    { word: "Etusivulta", set: {} },
    { word: "Työtilasta kotisivu", set: { from: "yhteys" } },
  ] },
  { ...BASE, short: "Valittu katoaa", task: "Oletuksesi oli puutarha. Sitten sille kävi näin:", home: "puutarha", own: ["puutarha", "kotisivu"], list: ["puutarha", "kotisivu", "talous", "muistiinpanot"], subs: [
    { word: "Piilotettiin", set: { fate: "hidden" } },
    { word: "Sai uuden nimen", set: { fate: "renamed" } },
    { word: "Roskakoriin", set: { fate: "trash" } },
    { word: "Kansio puuttuu", set: { fate: "missing" } },
  ] },
  { ...BASE, short: "Neljä työtilaa", task: "Työtiloja on neljä, ja kaikki mahtuvat napeiksi. Tee oletukseksi talous.", size: 4, does: "home" },
  { ...BASE, short: "Puhelin", task: "Puhelimella, näppäimistö ylhäällä. Tee oletukseksi talous.", phone: true, does: "home" },
  { ...BASE, short: "Muualla", task: "Samat valinnat, talous ja kesamokki, ovat ensimmäisinä myös täällä ja sivupalkin luettelossa. Paina nimeä.", home: "talous", own: ["talous", "kotisivu", "kesamokki"], page: "/workspaces", subs: [
    { word: "Etusivun kenttä", set: {} },
    { word: "Ajastus", set: { page: "/schedules" } },
  ] },
  { ...BASE, short: "Ensimmäiset päivät", task: "Kolmas päivä. Kaksikymmentä kansiota on tuotu, mutta vasta kahdessa on työskennelty.", target: "muistiinpanot", sample: "Tee ostoslista viikonlopuksi", answer: "Lista on valmis.", time: "first" },
];
const sizes: Size[] = [1, 4, 20, 40];
/** What a moment opens with. `auki`: the place where the choice is made is
 * open. `tehty`: the moment's change is made. `teksti`: the message is written. */
type At = "painettu" | "ennen" | "auki" | "teksti" | "tehty";
const momentOf = (m: number, sub: number): Moment => ({ ...moments[m], ...moments[m].subs?.[sub]?.set });
function startOf(moment: Moment, size: Size, v: number): { world: World; choice: Choice } {
  let world = worldOf(size, moment.time);
  let choice = none(world);
  const own = (moment.own ?? []).map(idOf).filter((id) => seen(world).includes(id));
  if (own.length) {
    if (v === LIST) choice = { ...choice, list: (moment.list ?? moment.own ?? []).map(idOf).filter((id) => seen(world).includes(id)) };
    else {
      choice = { ...choice, held: own.filter((id) => choice.places.includes(id)) };
      for (const id of own.filter((x) => !choice.places.includes(x))) choice = bring(world, choice, id) ?? choice;
      const home = moment.home && idOf(moment.home);
      if (home && own.includes(home)) choice = setHome(world, choice, v, home) ?? choice;
    }
  }
  if (moment.fate && size > 4) {
    const id = idOf(moment.target === "talous" ? moment.home ?? "" : moment.target);
    if (moment.fate === "renamed") world = { ...world, renamed: { [id]: "kasvimaa" }, workspaces: world.workspaces.map((w) => (w.workspace_id === id ? { ...w, name: "kasvimaa" } : w)) };
    else world = { ...world, gone: moment.fate === "hidden" ? {} : { [id]: moment.fate }, workspaces: world.workspaces.map((w) => (w.workspace_id === id ? { ...w, visibility: "hidden" as const } : w)) };
  }
  return { world, choice };
}
const NEW = "/new";
const KEY = altKey("N");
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
  id: t.id, workspaceId: t.ws, workspace: nameOf(t.ws), href: hrefOf(t), title: t.title, browserSession: true, history: "readable",
  process: t.state === "quiet" ? "confirmed_exited" : "observed", attention: t.state === "reply" ? "new" : "seen", pendingQuestion: t.state === "question",
  status: { activity: activityOf(t), label: labelOf(t), yourTurn: t.state === "reply" || t.state === "question", newReply: t.state === "reply", runActive: t.state === "working" } as HomeConversation["status"],
});

type Actions = { plus: () => void; startIn: (ws: string) => void; say: (text: string) => void };

/* ---------- The rail, as in the product, with round 3's plus ---------- */

function Plus({ id, look, unsent, onPress }: { id: string; look: "wide" | "square"; unsent: boolean; onPress: () => void }) {
  const said = `Uusi keskustelu${unsent ? ", viestisi on kesken" : ""}`;
  return (
    <ControlButton id={id} size="row" variant="primary" presentation={look === "square" ? "icon" : undefined} className="pl-plus" data-look={look} data-unsent={unsent || undefined} aria-label={said} title={`${said} · ${KEY}`} aria-keyshortcuts="Alt+N" onPress={onPress}>
      <Icon name="plus" />
      {look === "wide" ? <><span>Uusi keskustelu</span>{unsent ? <small className="pl-unsent">kesken</small> : <kbd aria-hidden="true">{KEY}</kbd>}</> : null}
    </ControlButton>
  );
}

function Rail({ world, first, phone, here, act, unsent, archive }: { world: World; first?: string[]; phone: boolean; here?: string; act: Actions; unsent: boolean; archive: (id: string) => void }) {
  const { pathname, search } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [folded, setFolded] = useState(false);
  const [filter, setFilter] = useState("");
  const folding = collapsed && !phone;
  const open = new URLSearchParams(search).get("conversation");
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const shown = world.workspaces.filter((w) => w.visibility !== "hidden");
  const place = (id: string) => { const i = first?.indexOf(id) ?? -1; return i < 0 ? 99 : i; };
  const row = (t: Talk) => ({
    agentId: t.id, href: hrefOf(t), title: t.title, activity: activityOf(t), activityLabel: labelOf(t), controlLabel: "",
    changedAt: Date.now() - t.minutes * 60_000, selected: open === t.id, question: t.state === "question", readyKey: t.state === "reply" ? `reply:${t.id}` : undefined,
    detail: `${nameOf(t.ws)} · ${labelOf(t)}`, workspaceId: t.ws, workspaceName: nameOf(t.ws), workspaceIcon: icons.get(t.ws),
  }) as AgentNavModel;
  const rows = (...states: Talk["state"][]) => world.talks.filter((t) => states.includes(t.state)).map(row);
  const only = shown.length === 1 ? shown[0] : undefined;
  const listed = shown.map((w) => ({ id: w.workspace_id, name: w.name, icon: icons.get(w.workspace_id) }));
  const card = { onNew: act.startIn, newReason: () => "" };
  const page = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: pathname === href });
  const browser: RailPlace = { id: "browser", testId: "browser-rail-row", label: "Oma selain", onOpen: () => act.say("Tuotteessa tästä aukeaa palvelimen selain.") };
  const own = [page("shares", "rail-shares", "Tuotokset", "/shares"), page("schedules", "rail-schedules", "Ajastukset", "/schedules"), browser, page("resources", "rail-resources", "Agentin käytössä", "/resources")];
  const places = [page("home", "home-link", "Etusivu", "/workspaces"), ...own];
  const adaptive = !phone && !folding;
  const railRow = (p: RailPlace) => (
    <div className="ah-rail-home-row" key={p.id}>
      {p.href ? (
        <LinkRow href={p.href} data-testid={p.testId} kind="home" current={p.current} className="ah-rail-home ar-rail-link" aria-label={folding ? p.label : undefined}><Icon name={PLACE_ICONS[p.id]} /><span className="ah-rail-home-label">{p.label}</span></LinkRow>
      ) : (
        <button type="button" data-testid={p.testId} className={`${controls.link} ${controls.home} ah-rail-home sb-rail-item pl-rail-browser`} aria-label={p.label} onClick={p.onOpen}><Icon name="browser" /><span className="ah-rail-home-label">{p.label}</span></button>
      )}
    </div>
  );
  const dismiss = useDismissRailDrawer();
  const navigate = useNavigate();
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => act.say("Haku toimii kuten nyt.") };
  const rowArchive = { reason: () => "", run: (id: string, leave?: () => void) => { leave?.(); archive(id); } };
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={folding} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success"
      homeCurrent={pathname === "/workspaces"} filterValue={filter} resultSummary={String(shown.length)} listState="ready"
      adaptive={{ places, search: door, filter: shown.length > 12 }}
      pages={<><div className="pl-row"><Plus id={phone ? "uusi-valikossa" : "uusi"} look={folding ? "square" : "wide"} unsent={unsent} onPress={() => { dismiss(); act.plus(); }} /></div>{adaptive ? null : own.map(railRow)}</>}
      search={adaptive || folding ? null : <SearchDoor {...door} />}
      onToggle={() => setCollapsed(!collapsed)} onFilter={setFilter} onRefresh={() => act.say("Lista on ajan tasalla.")}
      only={only && { name: only.name, href: `/workspaces/${only.workspace_id}`, current: here === only.workspace_id && !open, adding: false }}
      onCreateWorkspace={() => act.say("Tuotteessa tästä aukeaa uuden työtilan sivu.")}
      sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "aino@example.org", avatar_url: "" }} onSettings={() => { dismiss(); navigate("/settings"); }} onLogout={() => act.say("Tuotteessa tästä kirjaudutaan ulos.")} />}
      now={<NowSections yours={rows("reply", "question")} running={rows("working")} collapsed={folding} workspaces={listed} card={card} archive={rowArchive}
        quiet={<QuietSection rows={rows("quiet")} workspaces={listed} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} card={card} archive={rowArchive} />} />}
    >
      {shown.filter((w) => w.name.includes(filter.toLowerCase())).sort((a, b) => place(a.workspace_id) - place(b.workspace_id) || a.name.localeCompare(b.name, "fi")).map((w, i, all) => {
        const mine = place(w.workspace_id) < 99, head = first && (i === 0 || (!mine && place(all[i - 1].workspace_id) < 99));
        return (
          <Fragment key={w.workspace_id}>
            {head && !folding ? <p className="rl-group">{mine ? "Pikavalinnat" : "Muut"}</p> : null}
            <WorkspaceNavRow name={w.name} href={`/workspaces/${w.workspace_id}`} icon={icons.get(w.workspace_id)} selected={here === w.workspace_id && !open && pathname !== NEW} workspaceMenu={<WorkspaceActions workspace={w} onNew={(id) => { dismiss(); act.startIn(id); }} rail />} />
          </Fragment>
        );
      })}
    </WorkspaceRail>
  );
}

/* ---------- Pages ---------- */

function Home({ world, act, archive, field }: { world: World; act: Actions; archive: (id: string) => void; field?: ReactNode }) {
  const action = useCardArchiveAction(async (id) => { archive(id); return true; });
  const waiting = world.talks.filter((t) => t.state === "reply" || t.state === "question").length;
  const sections = homeSections(world.workspaces.filter((w) => w.visibility !== "hidden"), world.talks.map(homeModel));
  const resting = sections.filter((s) => !s.open.length);
  const start = (id: string) => <WorkspaceActions workspace={world.workspaces.find((w) => w.workspace_id === id) as never} onNew={act.startIn} />;
  return (
    <div className="ah-home">
      {field ?? <header className="ah-home-head"><div><h1>Etusivu</h1><p>{waiting} odottaa sinua</p></div></header>}
      {sections.filter((s) => s.open.length).map(({ workspace, open }) => (
        <section className="ah-home-section" key={workspace.workspace_id} aria-label={workspace.name}>
          <header className="ah-home-workspace-head"><LinkRow href={`/workspaces/${workspace.workspace_id}`} className="ah-home-name">{workspace.name}</LinkRow><span className="ah-home-grow" />{start(workspace.workspace_id)}</header>
          <HomeConversationGrid conversations={open} archiveAction={action} />
        </section>
      ))}
      {resting.length ? (
        <section aria-label="Ei avointa työtä">
          <h2>Ei avointa työtä</h2>
          <div className="ah-home-quiet">
            {resting.map(({ workspace }) => <div className="ah-home-row" key={workspace.workspace_id}><LinkRow className="ah-home-name" href={`/workspaces/${workspace.workspace_id}`}>{workspace.name}</LinkRow><span className="ah-home-grow" />{start(workspace.workspace_id)}</div>)}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function WorkspaceView({ world, id, act, archive, settings }: { world: World; id: string; act: Actions; archive: (id: string) => void; settings?: ReactNode }) {
  const action = useCardArchiveAction(async (x) => { archive(x); return true; });
  const own = world.talks.filter((t) => t.ws === id);
  return (
    <div className="ah-home">
      <header className="ah-home-head"><div><h1 className="ah-home-name">{titleOf(world, id)}</h1><p>{ABOUT[nameOf(id)] ?? (own.length ? `${own.length} keskustelua` : "Ei vielä keskusteluja")}</p></div>
        <ControlButton data-testid="conversation-start" size="row" variant="secondary" onPress={() => act.startIn(id)}><Icon name="plus" /><span>Uusi keskustelu täällä</span></ControlButton></header>
      {settings}
      {own.length ? <HomeConversationGrid conversations={own.map(homeModel)} archiveAction={action} /> : null}
    </div>
  );
}

const PAGES: Record<string, [string, string]> = {
  "/shares": ["Tuotokset", "Täällä ovat sivut ja tiedostot, jotka agentti on tehnyt sinulle."],
  "/schedules": ["Ajastukset", "Täällä ovat työt, jotka agentti tekee itse sovittuun aikaan."],
  "/resources": ["Agentin käytössä", "Täällä ovat palvelut ja kansiot, joita agentti voi käyttää."],
  "/settings": ["Asetukset", "Täällä ovat ulkoasu, kieli, mallit ja yhteydet. Plus toimii täälläkin."],
};
const times = ["Joka päivä klo 8", "Joka maanantai klo 8", "Kuun ensimmäisenä klo 8"];
type Timed = { id: string; ws: string; text: string; when: string };
function Schedules({ place, onAdd, list }: { place: PlaceProps; onAdd: (when: string) => void; list: Timed[] }) {
  const [when, setWhen] = useState(times[1]);
  return (
    <div className="ah-home">
      <header className="ah-home-head"><div><h1>Uusi ajastus</h1><p>Agentti tekee tämän itse sovittuun aikaan.</p></div></header>
      <PlacedField {...place} plain compact lead="Ajastus työtilassa" action="Luo ajastus" placeholder="Mitä agentti tekee?" onSend={() => onAdd(when)}>
        <div className="tp-when" role="group" aria-label="Milloin">{times.map((t) => <button key={t} type="button" className="ws-btn" aria-pressed={t === when} onClick={() => setWhen(t)}>{t}</button>)}</div>
      </PlacedField>
      <section aria-label="Ajastukset"><h2>Ajastukset</h2><div className="ah-home-quiet">{list.map((x) => <div className="ah-home-row tp-timed" key={x.id}><b>{x.text}</b><span>{x.when} · <Name world={place.world} id={x.ws} /></span></div>)}</div></section>
    </div>
  );
}

/** The page of a conversation that has not begun. The place is attached to
 * the field, so no length of text or keyboard takes it out of sight. */
function NewTalk({ place, send, back, onBack }: { place: PlaceProps; send: (text: string) => void; back?: string; onBack: () => void }) {
  const one = seen(place.world).length === 1;
  return (
    <ConversationFrame>
      <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" controlLabel="" workspaceLabel={titleOf(place.world, place.draft.ws)} workspaceHref={`/workspaces/${place.draft.ws}`} detailsExpanded={false} onToggleDetails={noop} emptyConversation detailsFacts={[]} />
      <ConversationStream label="Uusi keskustelu">
        <section className="ws-here" data-testid="start-here">
          {back ? <button id="palaa" type="button" className="pl-back" title="Esc" onClick={onBack}><Icon name="back" /><span>Palaa: {back}</span></button> : null}
          {one ? <><h2>Mitä haluat tehdä?</h2><p>Kirjoita se alla olevaan kenttään omin sanoin.</p></> : null}
        </section>
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold"><PlacedField {...place} lead="Uusi keskustelu työtilassa" onSend={send} /></div></div>
    </ConversationFrame>
  );
}

function Conversation({ talk, reply, act }: { talk: Talk; reply: (id: string, text: string) => void; act: Actions }) {
  const [text, setText] = useState("");
  const [details, setDetails] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const go = (raw?: string) => { const t = (raw ?? text).trim(); if (t) { reply(talk.id, t); setText(""); } };
  const copied = () => act.say("Viesti kopioitiin.");
  const items = talk.messages.map((m, i) => {
    const { text: said, attachments } = splitAttachments(m.text);
    return { id: `m${i}`, kind: m.who === "me" ? "user" : "assistant", content: m.who === "me" ? <UserMessage sourceText={said} onCopy={copied}><Markdown text={said} /><AttachmentChips attachments={attachments} /></UserMessage> : <AssistantMessage sourceText={said} onCopy={copied}><Markdown text={said} /></AssistantMessage> };
  });
  return (
    <ConversationFrame>
      <AgentHeader title={talk.title} activityLabel={labelOf(talk)} activityKind={talk.state === "working" ? "working" : "neutral"} activityAnimated={talk.state === "working"} controlLabel="" workspaceLabel={nameOf(talk.ws)} workspaceHref={`/workspaces/${talk.ws}`} detailsExpanded={details} onToggleDetails={() => setDetails(!details)} detailsFacts={[{ label: "Työtila", value: nameOf(talk.ws) }]} />
      <ConversationStream label={talk.title} streamRef={feed}><ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} /></ConversationStream>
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

/* ---------- The scene ---------- */

type Panel = { kind: "menu" | "replace" | "whose" | "editor" | "adding"; id: string; anchor: HTMLElement; then?: "home" };
function Scene({ v, moment, size, at, preview, fill }: { v: number; moment: Moment; size: Size; at: At; preview: boolean; fill: number }) {
  const [begin] = useState(() => startOf(moment, size, v));
  const [world, setWorld] = useState<World>(begin.world);
  const [choice, setChoice] = useState<Choice>(begin.choice);
  const [told, setTold] = useState<Told>();
  const [panel, setPanel] = useState<Panel>();
  const pins = quick(world, choice, v);
  const came = TALKS.find((t) => t.id === moment.from);
  const only = seen(world).length === 1;
  /** The one that is open; on a page of no workspace the usual one. */
  const suggest = (here?: string): [string, Why] => only ? [seen(world)[0], "only"] : here ? [here, "here"] : [homeOf(world, choice, v).id, homeOf(world, choice, v).own ? "home" : "usual"];
  const [draft, setDraft] = useState<Draft | undefined>(() => {
    if (at === "ennen") return;
    const [ws, why] = suggest(came?.ws);
    const change = moment.does || !moment.target;
    if (at === "teksti" || (at === "tehty" && !change)) {
      const to = idOf(moment.target);
      return at === "tehty" && to !== ws && !moment.page ? { ws: to, why: "press", was: ws, text: moment.sample } : { ws, why, text: moment.sample };
    }
    return { ws, why, text: moment.text ?? "" };
  });
  const [timed, setTimed] = useState<Timed[]>([{ id: "a", ws: idOf("talous"), text: "Kokoa viikon kulut", when: times[1] }]);
  const [note, setNote] = useState("");
  const [from, setFrom] = useState<{ href: string; name: string } | undefined>({ href: came ? hrefOf(came) : "/workspaces", name: came?.title ?? "Etusivu" });
  const [keyboard, setKeyboard] = useState(false);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const phone = usePhone();
  const scene = useRef<HTMLDivElement>(null);
  const chooser = useRef<(begin?: string) => void>(noop);
  const timers = useRef<number[]>([]);
  const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote(""), 4200); return () => clearTimeout(t); }, [note]);
  const page = /^\/workspaces\/(ws_[^/?]+)/.exec(pathname)?.[1];
  const open = new URLSearchParams(search).get("conversation") ?? undefined;
  const talk = world.talks.find((t) => t.id === open);
  const starting = pathname === NEW && !!draft;
  // The front page and the schedules have a field only in their own moments.
  const placed = starting || (!!moment.page && pathname === moment.page);
  const heading = starting ? "Uusi keskustelu" : talk ? talk.title : page ? titleOf(world, page) : PAGES[pathname]?.[0] ?? "Etusivu";

  const field = () => scene.current?.querySelector<HTMLTextAreaElement>("[data-testid=message-input]");
  const focusing = useRef(0);
  const focusField = useCallback(() => {
    cancelAnimationFrame(focusing.current);
    let tries = 0;
    const take = () => {
      const el = field();
      const end = moment.text && el?.value === moment.text ? /^#\p{Ll}*/u.exec(el.value)?.[0].length ?? el.value.length : el?.value.length ?? 0;
      if (el && document.activeElement !== el) { el.focus({ preventScroll: true }); el.setSelectionRange(end, end); }
      if (tries++ < 4 || (!el && tries < 20)) focusing.current = requestAnimationFrame(take);
    };
    focusing.current = requestAnimationFrame(take);
  }, []);
  const enter = (d: Draft) => { setDraft(d); if (!starting) setFrom({ href: pathname + search, name: heading }); navigate(NEW, { replace: pathname === NEW }); focusField(); };
  const plus = () => {
    if (placed && moment.page !== "/schedules") return focusField();
    if (draft?.text.trim() && !moment.page) return enter({ ...draft, resumed: true });
    const [ws, why] = suggest(page);
    enter({ ws, why, text: "" });
  };
  const act: Actions = { plus, startIn: (ws) => enter({ ws, why: "press", text: draft?.text ?? "" }), say: setNote };

  // Alt+N anywhere brings the field; in the field it goes to the places.
  const press = useRef(noop);
  press.current = () => {
    if (panel) { setPanel(undefined); return focusField(); }
    const inside = document.activeElement?.closest(".tp-field, .tp-list");
    if (placed && inside) chooser.current(); else plus();
  };
  const leave = useRef(noop);
  leave.current = () => {
    if (panel) return setPanel(undefined);
    if (!starting) return; const to = from?.href ?? "/workspaces"; if (!draft?.text.trim()) setDraft(undefined); navigate(to); focusField(); };
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.code === "KeyN" && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); press.current(); }
      else if (e.key === "Escape" && !e.defaultPrevented) leave.current();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  // A slow machine draws the new page late: the caret goes there once it is
  // drawn, not to the field of the page being left.
  useEffect(() => { if (starting) focusField(); }, [starting]);
  // The moment opens as if the plus had just been pressed.
  useEffect(() => { if (at !== "ennen") focusField(); if (at === "auki") later(420, open_.current); if (at === "tehty" && moment.does) later(420, done.current); }, []);
  const filled = useRef(fill);
  useEffect(() => {
    if (fill === filled.current) return;
    filled.current = fill;
    if (placed) setDraft((d) => d && { ...d, text: moment.sample, resumed: false });
    else { const [ws, why] = suggest(page); enter({ ws, why, text: moment.sample }); }
    focusField();
  }, [fill]);

  const change = (id: string, next: (t: Talk) => Talk) => setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === id ? next(t) : t)) }));
  const answer = (id: string) => later(2400, () => change(id, (t) => ({ ...t, state: "reply", messages: [...t.messages, { who: "agent", text: t.messages.at(-1)?.text.trim() === moment.sample.trim() && nameOf(t.ws) === moment.target ? moment.answer : `Selvä. Katson ensin, mitä työtilassa \`${nameOf(t.ws)}\` on, ja kerron sitten, miten etenen.` }] })));
  const send = (raw: string) => {
    if (!raw.trim() || !draft) return;
    const id = `t${Date.now()}`;
    setWorld((x) => ({ ...x, use: { ...x.use, [draft.ws]: { days: (x.use[draft.ws]?.days ?? 0) + (x.use[draft.ws]?.last === 0 ? 0 : 1), last: 0 } }, talks: [{ id, ws: draft.ws, title: splitAttachments(raw).text.trim().slice(0, 48) || "Liite", state: "working", minutes: 0, messages: [{ who: "me", text: raw.trim() }] }, ...x.talks] }));
    answer(id);
    setChoice(settle(world, choice));
    setTold(undefined);
    setDraft(undefined);
    navigate(hrefOf({ id, ws: draft.ws }), { replace: starting });
    focusField();
  };
  const reply = (id: string, said: string) => { change(id, (t) => ({ ...t, state: "working", messages: [...t.messages, { who: "me", text: said }] })); answer(id); };
  const archive = (id: string) => setWorld((x) => ({ ...x, talks: x.talks.filter((t) => t.id !== id) }));
  const setPlace = (ws: string, text?: string) => setDraft((d) => d && (ws === d.ws ? { ...d, text: text ?? d.text } : ws === d.was ? { ...d, ws, text: text ?? d.text, was: undefined, why: "press" } : { ...d, ws, text: text ?? d.text, why: "press", was: d.was ?? d.ws }));
  const [ws, why] = suggest(page);
  const now: Draft = draft ?? { ws, why, text: "" };

  /* ---------- The person's say ---------- */

  const N = ({ id }: { id: string }) => <Name world={world} id={id} />;
  /** Every change says what it did, and one press takes it back. */
  const apply = (next: Choice, text: ReactNode) => {
    const before = choice;
    setChoice(next);
    setTold({ key: `${Date.now()}`, text, act: [{ id: "told-kumoa", word: "Kumoa", run: () => { setChoice(before); setTold(undefined); } }] });
    setPanel(undefined);
  };
  const near = () => scene.current?.querySelector<HTMLElement>(".tp-five, .sp") ?? scene.current!;
  const reset = () => apply(back(world), "Napit ja oletus ovat taas käytön mukaan.");
  const swapped = (next: Choice, id: string) => { const gone = pins.find((x) => !quick(world, next, v).includes(x)); return gone ? <><N id={id} /> on nyt napeissa. <N id={gone} /> on kohdassa Muut.</> : <><N id={id} /> on nyt napeissa.</>; };
  const bringIn = (id: string) => {
    if (v === LIST) {
      const next = { ...choice, list: add(listed(world, choice), id), passed: [...choice.passed, id] };
      return apply(next, choice.list ? swapped(next, id) : <>{swapped(next, id)} Napit ovat nyt oma listasi.</>);
    }
    const next = bring(world, choice, id);
    if (next) apply(next, swapped(next, id)); else setPanel({ kind: "whose", id, anchor: near() });
  };
  const makeHome = (id: string) => {
    if (v === LIST) return;
    if (choice.home === id) return apply(setHome(world, choice, v)!, <>Oma oletus poistettiin. Nyt ehdotetaan sitä, jota käytät eniten.</>);
    const next = setHome(world, choice, v, id);
    if (next) apply(next, <><N id={id} /> on nyt oletus. Uusi keskustelu alkaa siellä, kun mikään työtila ei ole auki.</>); else setPanel({ kind: "whose", id, anchor: near(), then: "home" });
  };
  const takeOut = (id: string) => {
    const next = out(world, choice, id), comes = quick(world, next, v).find((x) => !pins.includes(x));
    apply(next, <><N id={id} /> on nyt kohdassa Muut.{comes ? <> Tilalle tuli <N id={comes} />.</> : null}{choice.home === id ? " Oma oletus poistui samalla." : ""}</>);
  };
  const letGo = (id: string) => apply(release(world, choice, id), <><N id={id} /> on taas käytön mukaan.{choice.home === id ? " Oma oletus poistui samalla." : ""}</>);
  const modeOf = (id: string): Mode => (choice.held.includes(id) ? "always" : choice.away.includes(id) ? "never" : "use");
  const setMode = (id: string, m: Mode) => { if (m === modeOf(id)) return; if (m === "always") bringIn(id); else if (m === "never") takeOut(id); else letGo(id); };
  const reveal = (id: string, on = true) => setWorld((x) => { const gone = { ...x.gone }; delete gone[id]; return { ...x, gone, workspaces: x.workspaces.map((w) => (w.workspace_id === id ? { ...w, visibility: on ? "visible" as const : "hidden" as const } : w)) }; });
  const goTo = (id: string) => { if (!draft?.text.trim()) setDraft(undefined); setTold(undefined); navigate(`/workspaces/${id}`); };
  const manage = (anchor: HTMLElement, id: string) => { if (v === SPACE) goTo(id); else setPanel({ kind: v === LIST ? "editor" : "menu", id, anchor }); };

  /** What has happened since: one thing at a time, the person's own first. */
  const since = (): Told | undefined => {
    if (told) return told;
    const own = [named(choice, v), ...(v === LIST ? choice.list ?? [] : choice.held)].filter((x): x is string => !!x);
    const lost = own.find((id) => !seen(world).includes(id));
    if (lost) {
      const kind = world.gone?.[lost], next = homeOf(world, choice, v);
      const sub = begin.world === world ? pins.find((x) => !own.includes(x) && !choice.places.includes(x)) : undefined;
      return {
        key: `lost-${lost}`,
        text: <>{lost === named(choice, v) ? "Oletuksesi " : ""}<N id={lost} /> {kind === "missing" ? "ei ole paikallaan: kansiota ei löydy." : kind ? "on roskakorissa." : "on piilotettu."} {lost === named(choice, v) ? <>Ehdotus on nyt <N id={next.id} />.</> : sub ? <>Sen paikalla on <N id={sub} />.</> : null}</>,
        act: kind === "missing" ? undefined : [{ id: "fate-back", word: kind ? "Palauta" : "Näytä taas", run: () => reveal(lost) }],
      };
    }
    const fresh = news(world, choice, v)[0];
    if (fresh) return {
      key: `new-${fresh.id}`, text: <><N id={fresh.id} /> tuli nappeihin, koska käytät sitä nyt usein. <N id={fresh.was} /> on kohdassa Muut.</>,
      act: [{ id: "news-back", word: "Palauta entinen", run: () => (v === LIST ? apply({ ...choice, list: listed(world, choice).map((x) => (x === fresh.id ? fresh.was : x)), passed: [fresh.id] }, <><N id={fresh.was} /> palasi. Napit ovat nyt oma listasi.</>) : apply(replace(world, choice, fresh.id, fresh.was), <><N id={fresh.was} /> pysyy nyt napeissa.</>)) }],
    };
    const offer = v === LIST && choice.list ? ordinary(world).find((id) => !choice.list?.includes(id) && !choice.passed.includes(id) && useOf(world, id).days >= 9) : undefined;
    if (offer) return {
      key: `offer-${offer}`, text: <>Käytät nyt usein työtilaa <N id={offer} />, mutta se ei ole napeissasi.</>,
      act: [{ id: "offer-add", word: "Lisää", run: () => bringIn(offer) }, { id: "offer-no", word: "Ei", run: () => setChoice({ ...choice, passed: [...choice.passed, offer] }) }],
    };
  };
  const line = since();
  const extra: RowAction = v === SPACE ? { word: "Asetukset", said: (n) => `Avaa työtilan ${n} asetukset`, skip: [], run: goTo } : { word: "Esille", said: (n) => `Pidä ${n} napeissa`, skip: firsts(world, choice, v).filter((id) => v === LIST ? pins.includes(id) : choice.held.includes(id)), run: bringIn };
  const foot = v === SPACE ? <p className="tp-tip">Napit valitaan kunkin työtilan omalla sivulla.{touched(choice, v) ? <button id="palauta" type="button" className="tp-undo" onClick={reset}>Palauta käytetyimmät</button> : null}</p> : undefined;

  // For the addresses: opens where the moment's choice is made, or makes it.
  const target = idOf(moment.target);
  const open_ = useRef(noop), done = useRef(noop);
  open_.current = () => {
    const press = (sel: string) => { const el = scene.current?.querySelector<HTMLElement>(sel); el?.click(); return !!el; };
    if (!moment.does) { if (!moment.text) chooser.current(); return; }
    if (v === SPACE) goTo(target);
    else if (v === LIST) press("#muokkaa");
    else if (!press(`#valikko-${moment.target}`)) chooser.current(moment.target.slice(0, 4));
  };
  done.current = () => {
    if (v === LIST) {
      const list = listed(world, choice);
      const next = moment.does === "bring" ? add(list, target) : moment.does === "out" ? list.filter((x) => x !== target) : [target, ...list.filter((x) => x !== target)];
      return apply({ ...choice, list: moment.does === "home" ? list.map((x, i) => (i === 0 ? target : x === target ? list[0] : x)) : next }, moment.does === "out" ? <><N id={target} /> otettiin pois.</> : moment.does === "bring" ? <><N id={target} /> lisättiin.</> : <><N id={target} /> on nyt oletus.</>);
    }
    if (moment.does === "home") makeHome(target); else if (moment.does === "bring") bringIn(target); else takeOut(target);
  };
  const place: PlaceProps = {
    v, world, choice, pins, firsts: firsts(world, choice, v), told: line, phone, draft: now, chooser, setPlace, extra, foot,
    onManage: manage, managing: panel?.kind === "menu" ? panel.id : undefined,
    setText: (text) => setDraft((d) => ({ ...(d ?? now), text })),
    undo: () => setDraft((d) => d?.was ? { ...d, ws: d.was, was: undefined, why: "press" } : d),
    create: (name, text) => { setWorld((x) => ({ ...x, workspaces: [...x.workspaces, space(name)] })); setPlace(idOf(name), text); setNote(`Työtila ${name} syntyy, kun lähetät viestin.`); },
    clear: () => setDraft((d) => d && { ...d, text: "", resumed: false }),
  };
  const view = starting ? <NewTalk place={place} send={send} back={from?.name} onBack={() => leave.current()} />
    : talk ? <Conversation key={talk.id} talk={talk} reply={reply} act={act} />
    : page ? <WorkspaceView world={world} id={page} act={act} archive={archive} settings={v === SPACE && !only ? (
      <SpaceSettings world={world} id={page} mode={modeOf(page)} home={choice.home === page} shows={pins.includes(page)} full={choice.held.filter((x) => pins.includes(x)).length === 5} touched={touched(choice, v)} onMode={(m) => setMode(page, m)} onHome={() => makeHome(page)} onReset={reset} onSay={setNote}
        told={told ? <ToldLine told={told} /> : null} onHide={() => reveal(page, !seen(world).includes(page))} />
    ) : undefined} />
    : placed && pathname === "/schedules" ? <Schedules place={place} list={timed} onAdd={(when) => { setTimed((x) => [{ id: `a${x.length}`, ws: now.ws, text: now.text.trim(), when }, ...x]); setNote(`Ajastus on luotu työtilaan ${titleOf(world, now.ws)}.`); const [ws, why] = suggest(); setDraft({ ws, why, text: "" }); }} />
    : PAGES[pathname] ? <div className="ah-home"><header className="ah-home-head"><div><h1>{PAGES[pathname][0]}</h1><p>{PAGES[pathname][1]}</p></div></header></div>
    : <Home world={world} act={act} archive={archive} field={placed ? <PlacedField {...place} compact lead="Uusi keskustelu työtilassa" onSend={send} /> : undefined} />;
  const unsent = !!draft?.text.trim() && !placed;
  return (
    <div className="fl-scene" ref={scene} data-phone={phone || undefined} data-kb={(keyboard && preview) || undefined}
      onFocus={(e) => { if (preview && typing(e.target)) setKeyboard(true); }} onBlur={() => { if (preview) window.setTimeout(() => { if (!typing(document.activeElement)) setKeyboard(false); }, 260); }}>
      <AppShell
        mobileTitle={heading} navigationBadge={world.talks.filter((t) => t.state === "reply" || t.state === "question").length}
        rail={<Rail world={world} first={moment.page ? firsts(world, choice, v) : undefined} phone={phone} here={starting ? draft?.ws : page} act={act} unsent={unsent} archive={archive} />}
        main={<div className="ah-state">{starting || talk ? view : <div className="fl-page">{view}</div>}</div>}
      />
      {phone ? <Plus id="uusi" look="square" unsent={unsent} onPress={plus} /> : null}
      {keyboard && preview ? <Keyboard onDone={() => (document.activeElement as HTMLElement | null)?.blur()} /> : null}
      {panel && scene.current ? (
        <Top from={panel.anchor}>
          {panel.kind === "menu" ? (
            <PlaceMenu world={world} id={panel.id} anchor={panel.anchor} held={choice.held.includes(panel.id)} home={choice.home === panel.id} touched={touched(choice, v)} comes={quick(world, out(world, choice, panel.id), v).find((x) => !pins.includes(x))} onClose={() => { setPanel(undefined); panel.anchor.focus(); }}
              act={{
                hold: () => { if (choice.held.includes(panel.id)) letGo(panel.id); else apply(hold(world, choice, panel.id), <><N id={panel.id} /> pysyy nyt tässä.</>); focusField(); },
                home: () => { makeHome(panel.id); focusField(); }, replace: () => setPanel({ ...panel, kind: "replace" }), out: () => { takeOut(panel.id); focusField(); }, reset: () => { reset(); focusField(); },
              }} />
          ) : panel.kind === "replace" ? (
            <PlaceDialog world={world} current={panel.id} first={pins} anchor={near()} heading={<>Mikä tulee kohtaan, jossa nyt on <N id={panel.id} />?</>} onClose={() => { setPanel(undefined); focusField(); }}
              onPick={(x) => { apply(replace(world, choice, panel.id, x), pins.includes(x) ? <><N id={x} /> ja <N id={panel.id} /> vaihtoivat paikkaa.</> : <><N id={x} /> on nyt tässä. <N id={panel.id} /> on kohdassa Muut.</>); focusField(); }} />
          ) : panel.kind === "whose" ? (
            <WhoseDialog world={world} pins={pins} id={panel.id} anchor={panel.anchor} onClose={() => setPanel(undefined)}
              onPick={(slot) => { const next = replace(world, choice, slot, panel.id), last = panel.then ? setHome(world, next, v, panel.id) ?? next : next; apply(last, <><N id={panel.id} /> on nyt napeissa. <N id={slot} /> on kohdassa Muut.</>); if (placed) focusField(); }} />
          ) : (
            <ListEditor world={world} choice={choice} anchor={panel.anchor} adding={panel.kind === "adding"} onAdding={(on) => setPanel({ ...panel, kind: on ? "adding" : "editor" })} onList={(list) => { setTold(undefined); setChoice({ ...choice, list }); }} onReset={() => { setTold(undefined); setChoice(back(world)); }} onClose={() => { setPanel(undefined); focusField(); }} />
          )}
        </Top>
      ) : null}
      {note ? <p className="fl-note" role="status">{note}</p> : null}
    </div>
  );
}

/* ---------- The page ---------- */

const small = window.innerWidth <= 480;
const query = new URLSearchParams(window.location.search);
type Setup = { m: number; s: number; n: Size; at: At; phone: boolean };
const opening = Math.min(moments.length - 1, Math.max(0, Number(query.get("m") ?? 1) - 1));
const setup: Setup = {
  m: opening, s: Math.min((moments[opening].subs?.length ?? 1) - 1, Math.max(0, Number(query.get("s") ?? 1) - 1)), n: (sizes.find((n) => n === Number(query.get("n"))) ?? moments[opening].size ?? 20), at: (query.get("at") as At | null) ?? moments[opening].at ?? "painettu",
  phone: !small && (query.get("puhelin") === "1" || !!moments[opening].phone),
};
let changeSetup: (next: Partial<Setup>) => void = noop;

function App({ v }: { v: number }) {
  const [s, setS] = useState({ ...setup, run: 0 });
  const [fill, setFill] = useState(0);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const lab = useRef<HTMLDivElement>(null);
  const change = (next: Partial<Setup>) => {
    // A moment brings its own number of workspaces and the phone's frame.
    const m = next.m ?? setup.m;
    const full = next.m === undefined ? next : { s: 0, n: moments[m].size ?? 20, phone: !small && !!moments[m].phone, at: moments[m].at ?? "painettu" as At, ...next };
    Object.assign(setup, full);
    phonePreview(setup.phone);
    setS((x) => ({ ...x, ...full, run: x.run + 1 }));
  };
  changeSetup = change;
  useLayoutEffect(() => {
    phonePreview(setup.phone);
    if (!lab.current) return;
    const el = lab.current;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const now = momentOf(s.m, s.s), subs = moments[s.m].subs;
  const came = TALKS.find((t) => t.id === now.from);
  const start = now.page ?? (s.at === "ennen" ? (came && s.n > 1 ? hrefOf(came) : "/workspaces") : NEW);
  return (
    <>
      <div className="lab" ref={lab} role="group" aria-label="Kokeilu">
        <p className="lab-line"><b>{names[v]}</b> · {lines[v]}</p>
        <div className="lab-row lab-moments">{moments.map((x, i) => <button key={x.short} id={`m-${i + 1}`} type="button" aria-pressed={s.m === i} onClick={() => change({ m: i })}>{x.short}</button>)}</div>
        <p className="lab-task">{now.task}</p>
        {subs ? <div className="lab-row lab-subs" role="group" aria-label="Tapaus">{subs.map((x, i) => <button key={x.word} id={`s-${i + 1}`} type="button" aria-pressed={s.s === i} onClick={() => change({ m: s.m, s: i, n: s.n, phone: s.phone })}>{x.word}</button>)}</div> : null}
        <div className="lab-row">
          <button id="nayte" type="button" title={splitAttachments(now.sample).text} onClick={() => setFill((n) => n + 1)}>Kirjoita puolestani</button>
          <button id="alkuun" type="button" onClick={() => change({ m: s.m, s: s.s, n: s.n, phone: s.phone })}>Alusta</button>
        </div>
        <div className="lab-row" role="group" aria-label="Työtiloja"><span className="lab-say">Työtiloja</span>{sizes.map((n) => <button key={n} id={`n-${n}`} type="button" aria-pressed={s.n === n} onClick={() => change({ n, at: now.at ?? "painettu" })}>{n}</button>)}</div>
        <div className="lab-row">
          {small ? null : <button id="puhelin" type="button" aria-pressed={s.phone} onClick={() => change({ phone: !s.phone, at: now.at ?? "painettu" })}>Puhelimena</button>}
          <button id="teema" type="button" aria-pressed={theme === "dark"} onClick={() => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; setTheme(t); }}>Yö</button>
        </div>
      </div>
      <div className="fl-stage">
        <div className="fl-app" data-frame={s.phone ? "phone" : undefined}>
          <MemoryRouter key={`${s.m}-${s.s}-${s.n}-${s.phone}-${s.run}`} initialEntries={[start]}>
            <StatusBellProvider items={[]}><Scene v={v} moment={now} size={s.n} at={s.at} preview={s.phone} fill={fill} /></StatusBellProvider>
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
  if (path.startsWith("/api/v1/attachments/")) return new Response("Esimerkkitiedosto.", { headers: { "content-type": "text/plain" } });
  const id = /\/agents\/([^/]+)\/recap$/.exec(path)?.[1];
  const talk = TALKS.find((t) => t.id === id);
  if (!id) return new Response("", { status: 404 });
  const at = Date.now() - (talk?.minutes ?? 0) * 60_000;
  return new Response(JSON.stringify({ schema_version: 1, latest_message: "m", latest_message_at: new Date(at).toISOString(), recap: talk?.recap ? { recap: talk.recap, next: talk.next, through: "m", generated_at: at } : null }), { headers: { "content-type": "application/json" } });
};

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
const box = document.getElementById("root")!;
const root = createRoot(box);
// The review picker flips directions with arrows and digits anywhere on the
// page; inside the product they belong to the product.
let inside = false;
box.addEventListener("keydown", (e) => { inside = !!(e.target as HTMLElement).closest(".fl-app"); }, true);
box.addEventListener("keydown", (e) => { if (inside && /^(Arrow|[0-9rR]$)/.test(e.key)) e.stopPropagation(); });
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
let revision = 0;
// Before the first drawing, so the first page already is the phone's.
phonePreview(setup.phone);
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

/** For the round's video and checks: opens a direction in a moment, as the
 * addresses `?v=2&m=5&s=3&at=auki&n=40&puhelin=1` do. NOTES.md documents it. */
(window as unknown as { round5: unknown }).round5 = {
  moments: moments.map((x) => ({ short: x.short, cases: x.subs?.map((y) => y.word) ?? [] })),
  show({ v, m = 1, s = 1, at, n, phone }: { v?: number; m?: number; s?: number; at?: At; n?: Size; phone?: boolean } = {}) {
    const next = { m: m - 1, s: s - 1, ...(at ? { at } : {}), ...(n ? { n } : {}), ...(phone === undefined ? {} : { phone: phone && !small }) };
    const items = [...document.querySelectorAll<HTMLElement>(".proto-picker-item")];
    if (v && items[v - 1]?.getAttribute("aria-current") !== "true") {
      items[v - 1]?.click();
      // The picker draws the new direction on the next frame.
      requestAnimationFrame(() => requestAnimationFrame(() => changeSetup(next)));
    } else changeSetup(next);
  },
};
