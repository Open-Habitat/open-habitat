import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { ABOUT, FIVE, idOf, nameOf, seen, type Size, space, TALKS, type Talk, usual, type World, worldOf } from "./data";
import { phonePreview } from "./phone";
import { type Draft, Name, PlacedField, type PlaceProps, type Why } from "./places";
import "./round.css";

// The first look, round 4: the plus opens a new conversation at once (chosen
// in round 3). Axis: how the right workspace is at hand.
// 1 Vakiopaikat: the five ordinary ones as buttons that never move.
// 2 Nimestä: the large name is the chooser.
// 3 Viestissä: # and a name in the message itself.

export const title = "Ensisilmäys 4 · oikea työtila kahdestakymmenestä";
export const check = {
  ready: ".fl-app main",
  clicks: [
    ["#paikka-talous", "#kumoa", "#muut", "#rivi-kesamokki", "#m-5", "#nayte", "#paikka-talous", "#poista-tiedosto", "[data-testid=send]", "#m-6", "#ota", "#m-9", "#m-10", "#paikka-puutarha", "#m-11", "#muut"],
    ["#nimi", "#rivi-kesamokki", "#kumoa", "#m-5", "#nayte", "#nimi", "#rivi-talous", "#poista-tiedosto", "[data-testid=send]", "#m-9", "#nimi", "#m-10", "#nimi", "#rivi-puutarha", "#m-11", "#nimi"],
    ["#nimi", "#rivi-kesamokki", "#kumoa", "#m-5", "#nayte", "#nimi", "#rivi-talous", "#poista-tiedosto", "[data-testid=send]", "#m-9", "#nimi", "#m-10", "#nimi", "#rivi-puutarha", "#m-11", "#nimi"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Vakiopaikat", "2 Nimestä", "3 Viestissä"];
const lines = [
  "Viisi tavallista työtilaa ovat aina samoissa kohdissa, ja käsi oppii ne. Loput ovat yhden painalluksen takana.",
  "Paina isoa nimeä. Kaikki työtilat ovat yhdessä luettelossa, tavalliset ensin, ja nimen alku riittää.",
  "Kirjoita viestiin # ja nimen alku, esimerkiksi #tal. Paikka vaihtuu, ja merkintä katoaa viestistä.",
];
const BILL = "[sahkolasku-marraskuu.pdf](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
type Moment = { short: string; task: string; sample: string; answer: string; target: string; from?: string; size?: Size; later?: boolean; phone?: boolean; page?: "/workspaces" | "/schedules" };
const moments: Moment[] = [
  { short: "Samaan", task: "Luit keskustelua työtilassa kotisivu ja painoit plussaa. Uusi asia kuuluu samaan paikkaan.", sample: "Lisää kotisivulle myös kartta", answer: "Lisäsin kartan yhteystietojen alle. Katso, onko paikka oikea.", target: "kotisivu", from: "yhteys" },
  { short: "Muualta tavalliseen", task: "Olit työtilassa talous. Uusi asia kuuluu sinne, missä yleensä työskentelet: kotisivu.", sample: "Vaihda etusivun kuva talviseksi", answer: "Vaihdoin kuvan. Vanha on tallessa kansiossa.", target: "kotisivu", from: "sahko" },
  { short: "Yhteen viidestä", task: "Olit työtilassa kotisivu. Uusi asia kuuluu työtilaan pyoraretki.", sample: "Milloin ensimmäinen lautta lähtee?", answer: "Ensimmäinen lautta lähtee klo 6.40.", target: "pyoraretki", from: "yhteys" },
  { short: "Harvinaiseen", task: "Olit etusivulla. Mökin keittiö tuli mieleen: kesamokki, jota et ole avannut kuukauteen.", sample: "Kysy tarjous keittiön kaapeista", answer: "Kirjoitin tarjouspyynnön luonnoksen. Lue se ennen lähetystä.", target: "kesamokki" },
  { short: "Teksti ensin", task: "Viesti on jo kirjoitettu, ja mukana on liite. Vasta nyt huomaat paikan: oikea on talous.", sample: `Paljonko sähkö maksoi marraskuussa? Lisää summa myös tiedostoon @yhteystiedot.html\n${BILL}`, answer: "Marraskuun sähkö maksoi 84,20 €. Lisäsin sen taulukkoon.", target: "talous", from: "yhteys" },
  { short: "Tavat vaihtuvat", task: "Viisi viikkoa myöhemmin: pyöräretki on ohi, ja taloyhtiön putkiremontti vie päivät. Mene putkiremonttiin.", sample: "Milloin vesi on poikki meidän rapussa?", answer: "Vesi on poikki tiistaina klo 8–16.", target: "taloyhtion-putkiremontti-2026", from: "yhteys", later: true },
  { short: "Neljä työtilaa", task: "Työtiloja on vain neljä. Uusi asia kuuluu työtilaan talous.", sample: "Lisää joulukuun sähkölasku taulukkoon", answer: "Joulukuun lasku on nyt taulukossa.", target: "talous", from: "yhteys", size: 4 },
  { short: "Yksi", task: "Työtiloja on yksi. Paikkaa ei kysytä eikä näytetä.", sample: "Tee ostoslista viikonlopuksi", answer: "Lista on valmis. Lisäsin siihen myös kahvin.", target: "muistiinpanot", size: 1 },
  { short: "Puhelin", task: "Puhelimella, näppäimistö ylhäällä. Uusi asia kuuluu työtilaan talous.", sample: "Paljonko sähkö maksoi marraskuussa?", answer: "Marraskuun sähkö maksoi 84,20 €.", target: "talous", from: "yhteys", phone: true },
  { short: "Etusivun kenttä", task: "Sama valinta etusivun kentässä. Et ole vielä missään, joten ehdotus on se, jota käytät eniten.", sample: "Milloin tomaatit kylvetään?", answer: "Maaliskuun puolivälissä sisälle.", target: "puutarha", page: "/workspaces" },
  { short: "Ajastus", task: "Sama valinta uudessa ajastuksessa. Työ kuuluu työtilaan varmuuskopiot.", sample: "Tarkista, että viikon varmuuskopio onnistui", answer: "", target: "varmuuskopiot", page: "/schedules" },
];
const sizes: Size[] = [1, 4, 20, 40];
/** What a moment opens with. `auki`: the chooser is open. `teksti`: the
 * message is written. `vaihdettu`: written, and the place changed after. */
type At = "painettu" | "ennen" | "auki" | "teksti" | "vaihdettu";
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

function Rail({ world, phone, here, act, unsent, archive }: { world: World; phone: boolean; here?: string; act: Actions; unsent: boolean; archive: (id: string) => void }) {
  const { pathname, search } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [folded, setFolded] = useState(false);
  const [filter, setFilter] = useState("");
  const folding = collapsed && !phone;
  const open = new URLSearchParams(search).get("conversation");
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const shown = world.workspaces.filter((w) => w.visibility !== "hidden");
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
      {shown.filter((w) => w.name.includes(filter.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, "fi")).map((w) => (
        <WorkspaceNavRow key={w.workspace_id} name={w.name} href={`/workspaces/${w.workspace_id}`} icon={icons.get(w.workspace_id)} selected={here === w.workspace_id && !open && pathname !== NEW} workspaceMenu={<WorkspaceActions workspace={w} onNew={(id) => { dismiss(); act.startIn(id); }} rail />} />
      ))}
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

function WorkspaceView({ world, id, act, archive }: { world: World; id: string; act: Actions; archive: (id: string) => void }) {
  const action = useCardArchiveAction(async (x) => { archive(x); return true; });
  const own = world.talks.filter((t) => t.ws === id);
  return (
    <div className="ah-home">
      <header className="ah-home-head"><div><h1 className="ah-home-name">{nameOf(id)}</h1><p>{ABOUT[nameOf(id)] ?? (own.length ? `${own.length} keskustelua` : "Ei vielä keskusteluja")}</p></div>
        <ControlButton data-testid="conversation-start" size="row" variant="secondary" onPress={() => act.startIn(id)}><Icon name="plus" /><span>Uusi keskustelu täällä</span></ControlButton></header>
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
      <PlacedField {...place} plain lead="Ajastus työtilassa" action="Luo ajastus" placeholder="Mitä agentti tekee?" onSend={() => onAdd(when)}>
        <div className="tp-when" role="group" aria-label="Milloin">{times.map((t) => <button key={t} type="button" className="ws-btn" aria-pressed={t === when} onClick={() => setWhen(t)}>{t}</button>)}</div>
      </PlacedField>
      <section aria-label="Ajastukset"><h2>Ajastukset</h2><div className="ah-home-quiet">{list.map((x) => <div className="ah-home-row tp-timed" key={x.id}><b>{x.text}</b><span>{x.when} · <Name id={x.ws} /></span></div>)}</div></section>
    </div>
  );
}

/** The page of a conversation that has not begun. The place is attached to
 * the field, so no length of text or keyboard takes it out of sight. */
function NewTalk({ place, send, back, onBack }: { place: PlaceProps; send: (text: string) => void; back?: string; onBack: () => void }) {
  const one = seen(place.world).length === 1;
  return (
    <ConversationFrame>
      <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" controlLabel="" workspaceLabel={nameOf(place.draft.ws)} workspaceHref={`/workspaces/${place.draft.ws}`} detailsExpanded={false} onToggleDetails={noop} emptyConversation detailsFacts={[]} />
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

function Scene({ v, moment, size, at, preview, fill }: { v: number; moment: Moment; size: Size; at: At; preview: boolean; fill: number }) {
  const [world, setWorld] = useState<World>(() => worldOf(size, moment.later));
  const [pins, setPins] = useState(() => FIVE.filter((id) => seen(world).includes(id)));
  const came = TALKS.find((t) => t.id === moment.from);
  const only = seen(world).length === 1;
  /** The one that is open; on a page of no workspace the usual one. */
  const suggest = (here?: string): [string, Why] => only ? [seen(world)[0], "only"] : here ? [here, "here"] : [usual(world), "usual"];
  const [draft, setDraft] = useState<Draft | undefined>(() => {
    if (at === "ennen") return;
    const [ws, why] = suggest(came?.ws);
    const written = at === "teksti" || at === "vaihdettu" ? moment.sample : "";
    const to = idOf(moment.target);
    return at === "vaihdettu" && to !== ws ? { ws: to, why: "press", was: ws, text: written } : { ws, why, text: written };
  });
  const [timed, setTimed] = useState<Timed[]>([{ id: "a", ws: idOf("talous"), text: "Kokoa viikon kulut", when: times[1] }]);
  const [note, setNote] = useState("");
  const [from, setFrom] = useState<{ href: string; name: string } | undefined>({ href: came ? hrefOf(came) : "/workspaces", name: came?.title ?? "Etusivu" });
  const [keyboard, setKeyboard] = useState(false);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const phone = usePhone();
  const scene = useRef<HTMLDivElement>(null);
  const chooser = useRef<() => void>(noop);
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
  const heading = starting ? "Uusi keskustelu" : talk ? talk.title : page ? nameOf(page) : PAGES[pathname]?.[0] ?? "Etusivu";

  const field = () => scene.current?.querySelector<HTMLTextAreaElement>("[data-testid=message-input]");
  const focusing = useRef(0);
  const focusField = useCallback(() => {
    cancelAnimationFrame(focusing.current);
    let tries = 0;
    const take = () => {
      const el = field();
      if (el && document.activeElement !== el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); }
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
    const inside = document.activeElement?.closest(".tp-field, .tp-list");
    if (placed && inside) chooser.current(); else plus();
  };
  const leave = useRef(noop);
  leave.current = () => { if (!starting) return; const to = from?.href ?? "/workspaces"; if (!draft?.text.trim()) setDraft(undefined); navigate(to); focusField(); };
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
  useEffect(() => { if (at !== "ennen") focusField(); if (at === "auki") later(420, () => chooser.current()); }, []);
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
    setDraft(undefined);
    navigate(hrefOf({ id, ws: draft.ws }), { replace: starting });
    focusField();
  };
  const reply = (id: string, said: string) => { change(id, (t) => ({ ...t, state: "working", messages: [...t.messages, { who: "me", text: said }] })); answer(id); };
  const archive = (id: string) => setWorld((x) => ({ ...x, talks: x.talks.filter((t) => t.id !== id) }));
  const setPlace = (ws: string, text?: string) => setDraft((d) => d && (ws === d.ws ? { ...d, text: text ?? d.text } : ws === d.was ? { ...d, ws, text: text ?? d.text, was: undefined, why: "press" } : { ...d, ws, text: text ?? d.text, why: "press", was: d.was ?? d.ws }));
  const [ws, why] = suggest(page);
  const now: Draft = draft ?? { ws, why, text: "" };
  const place: PlaceProps = {
    v, world, pins, phone, draft: now, chooser, setPlace,
    setPins: (next, said) => { setPins(next); if (said) setNote(said); },
    setText: (text) => setDraft((d) => ({ ...(d ?? now), text })),
    undo: () => setDraft((d) => d?.was ? { ...d, ws: d.was, was: undefined, why: "press" } : d),
    create: (name, text) => { setWorld((x) => ({ ...x, workspaces: [...x.workspaces, space(name)] })); setPlace(idOf(name), text); setNote(`Työtila ${name} syntyy, kun lähetät viestin.`); },
    clear: () => setDraft((d) => d && { ...d, text: "", resumed: false }),
  };
  const view = starting ? <NewTalk place={place} send={send} back={from?.name} onBack={() => leave.current()} />
    : talk ? <Conversation key={talk.id} talk={talk} reply={reply} act={act} />
    : page ? <WorkspaceView world={world} id={page} act={act} archive={archive} />
    : placed && pathname === "/schedules" ? <Schedules place={place} list={timed} onAdd={(when) => { setTimed((x) => [{ id: `a${x.length}`, ws: now.ws, text: now.text.trim(), when }, ...x]); setNote(`Ajastus on luotu työtilaan ${nameOf(now.ws)}.`); const [ws, why] = suggest(); setDraft({ ws, why, text: "" }); }} />
    : PAGES[pathname] ? <div className="ah-home"><header className="ah-home-head"><div><h1>{PAGES[pathname][0]}</h1><p>{PAGES[pathname][1]}</p></div></header></div>
    : <Home world={world} act={act} archive={archive} field={placed ? <PlacedField {...place} lead="Uusi keskustelu työtilassa" onSend={send} /> : undefined} />;
  const unsent = !!draft?.text.trim() && !placed;
  return (
    <div className="fl-scene" ref={scene} data-phone={phone || undefined} data-kb={(keyboard && preview) || undefined}
      onFocus={(e) => { if (preview && typing(e.target)) setKeyboard(true); }} onBlur={() => { if (preview) window.setTimeout(() => { if (!typing(document.activeElement)) setKeyboard(false); }, 260); }}>
      <AppShell
        mobileTitle={heading} navigationBadge={world.talks.filter((t) => t.state === "reply" || t.state === "question").length}
        rail={<Rail world={world} phone={phone} here={starting ? draft?.ws : page} act={act} unsent={unsent} archive={archive} />}
        main={<div className="ah-state">{starting || talk ? view : <div className="fl-page">{view}</div>}</div>}
      />
      {phone ? <Plus id="uusi" look="square" unsent={unsent} onPress={plus} /> : null}
      {keyboard && preview ? <Keyboard onDone={() => (document.activeElement as HTMLElement | null)?.blur()} /> : null}
      {note ? <p className="fl-note" role="status">{note}</p> : null}
    </div>
  );
}

/* ---------- The page ---------- */

const small = window.innerWidth <= 480;
const query = new URLSearchParams(window.location.search);
type Setup = { m: number; n: Size; at: At; phone: boolean };
const opening = Math.min(moments.length - 1, Math.max(0, Number(query.get("m") ?? 1) - 1));
const setup: Setup = {
  m: opening, n: (sizes.find((n) => n === Number(query.get("n"))) ?? moments[opening].size ?? 20), at: (query.get("at") as At | null) ?? "painettu",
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
    const full = next.m === undefined ? next : { n: moments[next.m].size ?? 20, phone: !small && !!moments[next.m].phone, at: "painettu" as At, ...next };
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
  const now = moments[s.m];
  const came = TALKS.find((t) => t.id === now.from);
  const start = now.page ?? (s.at === "ennen" ? (came && s.n > 1 ? hrefOf(came) : "/workspaces") : NEW);
  return (
    <>
      <div className="lab" ref={lab} role="group" aria-label="Kokeilu">
        <p className="lab-line"><b>{names[v]}</b> · {lines[v]}</p>
        <div className="lab-row lab-moments">{moments.map((x, i) => <button key={x.short} id={`m-${i + 1}`} type="button" aria-pressed={s.m === i} onClick={() => change({ m: i })}>{x.short}</button>)}</div>
        <p className="lab-task">{now.task}</p>
        <div className="lab-row">
          <button id="nayte" type="button" title={splitAttachments(now.sample).text} onClick={() => setFill((n) => n + 1)}>Kirjoita puolestani</button>
          <button id="alkuun" type="button" onClick={() => change({ m: s.m })}>Alusta</button>
        </div>
        <div className="lab-row" role="group" aria-label="Työtiloja"><span className="lab-say">Työtiloja</span>{sizes.map((n) => <button key={n} id={`n-${n}`} type="button" aria-pressed={s.n === n} onClick={() => change({ n, at: "painettu" })}>{n}</button>)}</div>
        <div className="lab-row">
          {small ? null : <button id="puhelin" type="button" aria-pressed={s.phone} onClick={() => change({ phone: !s.phone, at: "painettu" })}>Puhelimena</button>}
          <button id="teema" type="button" aria-pressed={theme === "dark"} onClick={() => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; setTheme(t); }}>Yö</button>
        </div>
      </div>
      <div className="fl-stage">
        <div className="fl-app" data-frame={s.phone ? "phone" : undefined}>
          <MemoryRouter key={`${s.m}-${s.n}-${s.phone}-${s.run}`} initialEntries={[start]}>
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
 * addresses `?v=2&m=3&at=auki&n=40&puhelin=1` do. NOTES.md documents it. */
(window as unknown as { round4: unknown }).round4 = {
  show({ v, m = 1, at = "painettu", n, phone }: { v?: number; m?: number; at?: At; n?: Size; phone?: boolean } = {}) {
    const next = { m: m - 1, at, ...(n ? { n } : {}), ...(phone === undefined ? {} : { phone: phone && !small }) };
    const items = [...document.querySelectorAll<HTMLElement>(".proto-picker-item")];
    if (v && items[v - 1]?.getAttribute("aria-current") !== "true") {
      items[v - 1]?.click();
      // The picker draws the new direction on the next frame.
      requestAnimationFrame(() => requestAnimationFrame(() => changeSetup(next)));
    } else changeSetup(next);
  },
};
