import { type KeyboardEvent, type ReactNode, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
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
import { PLACE_ICONS, type RailPlace } from "../../../../web/src/components/AdaptiveRail";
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
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { workspaceIcons } from "../../../../web/src/app/workspaceIcons";
import { ABOUT, first, forty, morning, nameOf, space, type Talk, type World } from "./data";
import { phonePreview } from "./phone";
import "./round.css";

// The first look, round 3, thread B: the plus in the rail. Axis: what comes
// when one presses it.
// 1 Heti kirjoittamaan: a new conversation, with its place written in it.
// 2 Paikka ensin: the places, the likeliest where the button was.
// 3 Lappu päälle: a writing place over the page, which stays.

export const title = "Ensisilmäys 3 · plus: mitä painallus tuo";
export const check = {
  ready: ".fl-app main",
  clicks: [
    ["#uusi", "#s-1", "[data-testid=send]", "#m-2", "#uusi", "#vaihda-talous", "#m-4", "#uusi", "#muu", "#paikka-kesamokki", "#m-5", "#uusi", "#m-6", "#k-fail", "#uusi", "#yrita"],
    ["#uusi", "#paikka-1", "#s-1", "[data-testid=send]", "#m-2", "#uusi", "#paikka-2", "#m-4", "#uusi", "#paikka-3", "#vaihda-paikka", "#paikka-kotisivu", "#m-5", "#uusi", "#m-6", "#k-fail", "#uusi", "#paikka-1", "#yrita"],
    ["#uusi", "#s-1", ".pl-sheet [data-testid=send]", "#m-2", "#uusi", "#vaihda-talous", "#s-2", "#laheta-avaa", "#m-4", "#uusi", "#muu", "#m-5", "#uusi", "#m-6", "#uusi", "#sulje-lappu"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const ONCE = 0, ASKS = 1, SHEET = 2;
const names = ["1 Heti kirjoittamaan", "2 Paikka ensin", "3 Lappu päälle"];
const lines = [
  "Painallus vie suoraan uuteen keskusteluun. Työtila lukee siinä, ja sen voi vaihtaa ennen ensimmäistä viestiä.",
  "Painallus avaa työtilat napin kohdalle. Todennäköisin on heti osoittimen alla, joten kaksi nopeaa painallusta riittää.",
  "Painallus tuo pienen kirjoituslapun sivun päälle. Lähetät sen ja jatkat siitä, missä olit.",
];
type Sample = { label: string; text: string; answer: string };
const SAME: Sample = { label: "Sama asia", text: "Lisää kotisivulle myös kartta", answer: "Lisäsin kartan yhteystietojen alle. Katso, onko paikka oikea." };
const OTHER: Sample = { label: "Eri asia", text: "Paljonko sähkö maksoi marraskuussa?", answer: "Marraskuun sähkö maksoi 84,20 €." };
const BILL: Sample = { label: "Sähkölasku", text: "Lisää joulukuun sähkölasku taulukkoon", answer: "Joulukuun lasku on nyt taulukossa." };
const moments: { short: string; task: string; samples: Sample[]; at?: string; narrow?: boolean; phone?: boolean }[] = [
  { short: "Etusivulta", task: "Tavallinen aamu, neljä työtilaa. Sinulle tuli mieleen uusi asia.", samples: [BILL, OTHER] },
  { short: "Kesken toista", task: "Luet keskustelua kotisivusta, ja vastauksesi on kesken. Aloita uusi samasta asiasta tai aivan muusta.", samples: [SAME, OTHER], at: "kotisivu" },
  { short: "Kolme peräkkäin", task: "Aloita kolme asiaa peräkkäin.", samples: [{ ...BILL, label: "1. asia" }, { ...SAME, label: "2. asia" }, { label: "3. asia", text: "Milloin ensimmäinen lautta lähtee?", answer: "Ensimmäinen lautta lähtee klo 6.40." }] },
  { short: "40 työtilaa", task: "Neljäkymmentä työtilaa. Tiedät itse, mihin asia kuuluu.", samples: [{ label: "Mökkiasia", text: "Kysy tarjous keittiöstä", answer: "Kirjoitin tarjouspyynnön luonnoksen. Lue se ennen lähetystä." }, OTHER] },
  { short: "Ensikerta", task: "Yksi työtila, ei keskusteluja. Et ole nähnyt tätä ennen.", samples: [{ label: "Ensimmäinen viesti", text: "Kerro, mitä kaikkea voit tehdä.", answer: "Voin kirjoittaa, laskea, etsiä tietoa ja tehdä tiedostoja. Kerro jokin asia, joka sinulla on nyt kesken." }] },
  { short: "Kapea palkki", task: "Sivupalkki on kavennettu kuvakkeiksi, ja luet keskustelua.", samples: [SAME, OTHER], at: "kotisivu", narrow: true },
  { short: "Puhelin", task: "Olet puhelimella keskustelussa. Sivupalkki on valikon takana.", samples: [SAME, OTHER], at: "kotisivu", phone: true },
];
const ALL = moments.flatMap((x) => x.samples);
type Speed = "fast" | "slow" | "fail";
const speeds: [Speed, string][] = [["fast", "Nopea"], ["slow", "Hidas"], ["fail", "Epäonnistuu"]];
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
const labelOf = (t: Talk) => t.failed ? "Ei käynnistynyt" : t.waits ? "Käynnistyy" : ({ reply: "Uusi vastaus", question: "Kysyy sinulta", working: "Työskentelee", quiet: "Valmis" })[t.state];
const homeModel = (t: Talk): HomeConversation => ({
  id: t.id, workspaceId: t.ws, workspace: nameOf(t.ws), href: hrefOf(t), title: t.title, browserSession: true, history: "readable",
  process: t.state === "quiet" ? "confirmed_exited" : "observed", attention: t.state === "reply" ? "new" : "seen", pendingQuestion: t.state === "question",
  status: { activity: activityOf(t), label: labelOf(t), yourTurn: t.state === "reply" || t.state === "question", newReply: t.state === "reply", runActive: t.state === "working" } as HomeConversation["status"],
});

/** Workspaces by their newest conversation: read from what exists, so the
 * list of places used lately needs no store of its own. */
const recents = (world: World) => {
  const age = (id: string) => Math.min(...world.talks.filter((t) => t.ws === id).map((t) => t.minutes), 1e9);
  return world.workspaces.map((w) => w.workspace_id).sort((a, b) => age(a) - age(b));
};

/* ---------- A conversation that has not begun ---------- */

type Why = "only" | "here" | "last" | "press";
/** One at a time: what is unsent comes back at the next press of the plus. */
type Draft = { ws: string; why: Why; text: string; resumed?: boolean; agent: "starting" | "ready" | "failed" };
const whyText: Record<Why, string> = { only: "", here: "Olit juuri täällä", last: "Käytit tätä viimeksi", press: "" };

type Actions = {
  plus: (button: HTMLElement | null) => void;
  startIn: (ws: string) => void;
  say: (text: string) => void;
};

const Name = ({ id }: { id: string }) => <span className="ws-name">{nameOf(id)}</span>;
const PlaceIcon = ({ world, id, size = "s" }: { world: World; id: string; size?: "s" | "m" | "l" }) => {
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const icon = icons.get(id);
  return icon ? <WorkspaceIcon icon={icon} size={size} /> : null;
};

/** The places over the button that asked. With `lead`, the likeliest lies
 * exactly where the pressed plus was, so the same finger takes it. */
function Places({ world, lead, leadWhy, anchor, skip = [], onPick, onClose, onNewPlace }: {
  world: World; lead?: string; leadWhy?: Why; anchor: HTMLElement; skip?: string[]; onPick: (id: string) => void; onClose: () => void; onNewPlace?: () => void;
}) {
  const others = recents(world).filter((id) => id !== lead && !skip.includes(id));
  const [filter, setFilter] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const back = useRef(document.activeElement as HTMLElement | null);
  const picked = useRef(false);
  const [box, setBox] = useState<{ left: number; top?: number; bottom?: number; width: number; max: number }>();
  const many = others.length > 4;
  const term = filter.trim().toLowerCase();
  const found = term ? recents(world).filter((id) => `${nameOf(id)} ${ABOUT[nameOf(id)] ?? ""}`.toLowerCase().includes(term)).sort((a, b) => Number(nameOf(b).startsWith(term)) - Number(nameOf(a).startsWith(term))) : others;
  useLayoutEffect(() => {
    const scene = root.current?.closest<HTMLElement>(".fl-scene")?.getBoundingClientRect();
    const b = anchor.getBoundingClientRect();
    if (!scene || !root.current) return;
    const width = Math.min(Math.max(lead ? b.width + 12 : 0, 320), scene.width - 16);
    const right = b.left - scene.left > scene.width / 2;
    const left = Math.max(8, Math.min(right ? b.right - scene.left + 6 - width : b.left - scene.left - 6, scene.width - width - 8));
    const top = b.top - scene.top - 7;
    if (lead) return setBox({ left, top: Math.max(2, top), width, max: scene.height - Math.max(2, top) - 12 });
    const above = b.top - scene.top - 6;
    const below = scene.bottom - b.bottom - 6;
    setBox(above > below ? { left, bottom: scene.bottom - b.top + 6, width, max: above - 8 } : { left, top: b.bottom - scene.top + 6, width, max: below - 8 });
  }, [anchor]);
  useEffect(() => {
    if (box) root.current?.querySelector<HTMLElement>(lead ? ".pl-lead" : many ? "input" : ".ws-row")?.focus({ preventScroll: true });
  }, [!!box]);
  useEffect(() => () => { if (!picked.current) back.current?.focus?.({ preventScroll: true }); }, []);
  const pick = (id: string) => { picked.current = true; onPick(id); };
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const input = root.current?.querySelector<HTMLInputElement>("input");
    const typing = e.target === input;
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button, input")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const step = (n: number) => { e.preventDefault(); all[(at + n + all.length) % all.length]?.focus(); };
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return onClose(); }
    if (e.key === "Tab") return step(e.shiftKey ? -1 : 1);
    if (e.key === "ArrowDown") return step(1);
    if (e.key === "ArrowUp") return step(-1);
    if (e.key === "Enter" && typing && found[0]) { e.preventDefault(); return pick(found[0]); }
    if (e.altKey || e.ctrlKey || e.metaKey || typing) return;
    const ordered = lead ? [lead, ...others] : others;
    if (/^[1-9]$/.test(e.key) && ordered[Number(e.key) - 1]) { e.preventDefault(); return pick(ordered[Number(e.key) - 1]); }
    // Any letter goes to the name field, wherever the focus is.
    if (input && /^\p{L}$/u.test(e.key)) input.focus();
  };
  const offset = lead ? 2 : 1;
  return (
    <>
      <div className="ws-veil" onPointerDown={(e) => { e.preventDefault(); onClose(); }} />
      <div ref={root} className="pl-places" role="dialog" aria-modal="true" aria-label={lead ? "Missä uusi keskustelu alkaa?" : "Valitse työtila"} data-many={many || undefined}
        style={box ? { left: box.left, top: box.top, bottom: box.bottom, width: box.width, maxHeight: box.max } : { visibility: "hidden" }} onKeyDown={keys}>
        {lead ? (
          <>
            <button id="paikka-1" type="button" className="pl-lead" data-aside={!!term || undefined} onClick={() => pick(lead)}>
              <Icon name="plus" /><span>Aloita: <Name id={lead} /><small>{leadWhy ? whyText[leadWhy] : ""}</small></span>{term ? null : <kbd aria-hidden="true">Enter</kbd>}
            </button>
            <p className="pl-or">Tai muualla</p>
          </>
        ) : null}
        <div className="ws-rows">
          {found.map((id, i) => (
            <button key={id} id={!lead || term ? `paikka-${nameOf(id)}` : `paikka-${i + offset}`} type="button" className="ws-row" data-first={(!!term && i === 0) || undefined} onClick={() => pick(id)}>
              <PlaceIcon world={world} id={id} size="m" /><Name id={id} />
              {ABOUT[nameOf(id)] ? <small>{ABOUT[nameOf(id)]}</small> : null}
              {term ? i === 0 ? <kbd aria-hidden="true">Enter</kbd> : null : i + offset < 10 ? <kbd aria-hidden="true">{i + offset}</kbd> : null}
            </button>
          ))}
          {found.length ? null : <p className="pl-or">Tällä nimellä ei ole työtilaa.</p>}
        </div>
        {many ? <input id="hae-tyotila" aria-label="Hae työtilaa nimellä" placeholder={`Kirjoita nimi, ${world.workspaces.length} työtilaa`} value={filter} onChange={(e) => setFilter(e.target.value)} /> : null}
        {onNewPlace ? <button id="uusi-tyotila" type="button" className="ws-row pl-newplace" onClick={() => { picked.current = true; onNewPlace(); }}><Icon name="folder" /><span>Uuteen työtilaan…</span></button> : null}
      </div>
    </>
  );
}

/** The place of a conversation that has not begun, with the way to change it
 * by one press: directions 1 and 3. */
function PlaceChoice({ world, ws, onPick, rest = 3 }: { world: World; ws: string; onPick: (id: string) => void; rest?: number }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const others = recents(world).filter((id) => id !== ws);
  return (
    <div className="pl-change" role="group" aria-label="Vaihda työtila">
      <span>Vaihda:</span>
      {others.slice(0, rest).map((id) => <button key={id} id={`vaihda-${nameOf(id)}`} type="button" className="ws-btn" onClick={() => onPick(id)}><PlaceIcon world={world} id={id} /><Name id={id} /></button>)}
      {others.length > rest ? <button id="muu" type="button" className="ws-btn" aria-haspopup="dialog" onClick={(e) => setAnchor(e.currentTarget)}>Muu…</button> : null}
      {anchor ? <Portal from={anchor}><Places world={world} anchor={anchor} skip={[ws, ...others.slice(0, rest)]} onPick={(id) => { setAnchor(null); onPick(id); }} onClose={() => setAnchor(null)} /></Portal> : null}
    </div>
  );
}
/** To the scene's top layer: the stream and the sheet both clip. */
function Portal({ from, children }: { from: HTMLElement; children: ReactNode }) {
  const [host] = useState(() => from.closest<HTMLElement>(".fl-scene"));
  return host ? createPortal(children, host) : null;
}

/* ---------- The plus ---------- */

function Plus({ v, id, look, asks, unsent, onPress }: { v: number; id?: string; look: "wide" | "square"; asks: boolean; unsent: boolean; onPress: (button: HTMLElement | null) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const said = `Uusi keskustelu${unsent ? ", viestisi on kesken" : ""}`;
  return (
    <ControlButton ref={ref} id={id} size="row" variant="primary" presentation={look === "square" ? "icon" : undefined} className="pl-plus" data-look={look} data-unsent={unsent || undefined}
      aria-label={said} title={`${said} · ${KEY}`} aria-keyshortcuts="Alt+N" aria-haspopup={v === ASKS && asks ? "dialog" : undefined} onPress={() => onPress(ref.current)}>
      <Icon name="plus" />
      {look === "wide" ? <><span>Uusi keskustelu</span>{unsent ? <small className="pl-unsent">kesken</small> : <kbd aria-hidden="true">{KEY}</kbd>}{v === ASKS && asks ? <Icon name="down" /> : null}</> : null}
    </ControlButton>
  );
}

/* ---------- The rail, as in the product, and the plus over it ---------- */

const AddWorkspace = () => (
  <LinkRow href="/workspaces/new" data-testid="workspace-create" className="fl-add">
    <Icon name="folder" aria-hidden="true" /><span>Lisää työtila…</span>
  </LinkRow>
);

function Rail({ v, world, phone, startNarrow, here, act, unsent, archive }: { v: number; world: World; phone: boolean; startNarrow: boolean; here?: string; act: Actions; unsent: boolean; archive: (id: string) => void }) {
  const { pathname, search } = useLocation();
  const [collapsed, setCollapsed] = useState(startNarrow);
  const [folded, setFolded] = useState(false);
  const [filter, setFilter] = useState("");
  const folding = collapsed && !phone;
  const open = new URLSearchParams(search).get("conversation");
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const row = (t: Talk) => ({
    agentId: t.id, href: hrefOf(t), title: t.title, activity: activityOf(t), activityLabel: labelOf(t), controlLabel: "",
    changedAt: Date.now() - t.minutes * 60_000, selected: open === t.id, question: t.state === "question", readyKey: t.state === "reply" ? `reply:${t.id}` : undefined,
    detail: `${nameOf(t.ws)} · ${labelOf(t)}`, workspaceId: t.ws, workspaceName: nameOf(t.ws), workspaceIcon: icons.get(t.ws),
  }) as AgentNavModel;
  const rows = (...states: Talk["state"][]) => world.talks.filter((t) => states.includes(t.state)).map(row);
  const only = world.workspaces.length === 1 ? world.workspaces[0] : undefined;
  const listed = world.workspaces.map((w) => ({ id: w.workspace_id, name: w.name, icon: icons.get(w.workspace_id) }));
  const card = { onNew: act.startIn, newReason: () => "" };
  const page = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: pathname === href });
  const browser: RailPlace = { id: "browser", testId: "browser-rail-row", label: "Oma selain", onOpen: () => act.say("Tuotteessa tästä aukeaa palvelimen selain.") };
  const own = [page("shares", "rail-shares", "Tuotokset", "/shares"), page("schedules", "rail-schedules", "Ajastukset", "/schedules"), browser, page("resources", "rail-resources", "Agentin käytössä", "/resources")];
  const places = [page("home", "home-link", "Etusivu", "/workspaces"), ...own];
  const adaptive = !phone && !folding;
  const railRow = (p: RailPlace) => (
    <div className="ah-rail-home-row" key={p.id}>
      {p.href ? (
        <LinkRow href={p.href} data-testid={p.testId} kind="home" current={p.current} className="ah-rail-home ar-rail-link" aria-label={folding ? p.label : undefined}>
          <Icon name={PLACE_ICONS[p.id]} /><span className="ah-rail-home-label">{p.label}</span>
        </LinkRow>
      ) : (
        <button type="button" data-testid={p.testId} className={`${controls.link} ${controls.home} ah-rail-home sb-rail-item pl-rail-browser`} aria-label={p.label} onClick={p.onOpen}><Icon name="browser" /><span className="ah-rail-home-label">{p.label}</span></button>
      )}
    </div>
  );
  const dismiss = useDismissRailDrawer();
  const plus = showPlus ? (
    <div className="pl-row">
      <Plus v={v} id={phone ? "uusi-valikossa" : "uusi"} look={folding ? "square" : "wide"} asks={!only} unsent={unsent} onPress={(b) => { if (v !== ASKS || only) dismiss(); act.plus(b); }} />
    </div>
  ) : null;
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => act.say("Haku toimii kuten nyt.") };
  const rowArchive = { reason: () => "", run: (id: string, leave?: () => void) => { leave?.(); archive(id); } };
  const navigate = useNavigate();
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={folding} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success"
      homeCurrent={pathname === "/workspaces"} filterValue={filter} resultSummary={String(world.workspaces.length)} listState="ready"
      adaptive={{ places, search: door, filter: world.workspaces.length > 12 }}
      pages={<>{plus}{adaptive ? null : own.map(railRow)}</>} search={adaptive || folding ? null : <SearchDoor {...door} />}
      onToggle={() => setCollapsed(!collapsed)} onFilter={setFilter} onRefresh={() => act.say("Lista on ajan tasalla.")}
      only={only && { name: only.name, href: `/workspaces/${only.workspace_id}`, current: here === only.workspace_id && !open, adding: pathname === "/workspaces/new" }}
      onCreateWorkspace={v === ASKS && !only ? undefined : () => { dismiss(); navigate("/workspaces/new"); }}
      sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "aino@example.org", avatar_url: "" }} onSettings={() => navigate("/settings")} onLogout={() => act.say("Tuotteessa tästä kirjaudutaan ulos.")} />}
      now={!world.talks.length
        ? <section className="fl-quiet-start"><p>Keskustelusi tulevat tähän.</p></section>
        : <NowSections yours={rows("reply", "question")} running={rows("working")} collapsed={folding} workspaces={listed} card={card} archive={rowArchive}
            quiet={<QuietSection rows={rows("quiet")} workspaces={listed} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} card={card} archive={rowArchive} />} />}
    >
      {world.workspaces.filter((w) => w.name.includes(filter.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, "fi")).map((w) => (
        <WorkspaceNavRow key={w.workspace_id} name={w.name} href={`/workspaces/${w.workspace_id}`} icon={icons.get(w.workspace_id)} selected={here === w.workspace_id && !open && pathname !== NEW}
          workspaceMenu={v === ASKS ? undefined : <WorkspaceActions workspace={w} onNew={(id) => { dismiss(); act.startIn(id); }} rail />} />
      ))}
    </WorkspaceRail>
  );
}

/* ---------- Pages ---------- */

function Home({ v, world, act, archive }: { v: number; world: World; act: Actions; archive: (id: string) => void }) {
  const action = useCardArchiveAction(async (id) => { archive(id); return true; });
  if (!world.talks.length)
    return (
      <div className="ah-home fl-hero">
        <h1>Aloita keskustelu agentin kanssa</h1>
        <p>Kerro omin sanoin, mitä haluat tehdä. Agentti tekee työn ja kysyy, jos jokin on epäselvää.</p>
        <button id="aloita" type="button" className="fl-bigplus" onClick={(e) => act.plus(e.currentTarget)}><Icon name="plus" /><span>Uusi keskustelu</span></button>
        <AddWorkspace />
      </div>
    );
  const waiting = world.talks.filter((t) => t.state === "reply" || t.state === "question").length;
  const sections = homeSections(world.workspaces, world.talks.map(homeModel));
  const resting = sections.filter((s) => !s.open.length);
  // Direction 2 asks the place in one spot only, so the rows' own plus goes.
  const start = (id: string) => v === ASKS ? null : <WorkspaceActions workspace={world.workspaces.find((w) => w.workspace_id === id) as never} onNew={act.startIn} />;
  return (
    <div className="ah-home">
      <header className="ah-home-head"><div><h1>Etusivu</h1><p>{waiting} odottaa sinua · {world.talks.filter((t) => t.state === "working").length} käynnissä</p></div></header>
      {sections.filter((s) => s.open.length).map(({ workspace, open, done }) => (
        <section className="ah-home-section" key={workspace.workspace_id} aria-label={workspace.name}>
          <header className="ah-home-workspace-head">
            <LinkRow href={`/workspaces/${workspace.workspace_id}`} className="ah-home-name">{workspace.name}</LinkRow>
            <span className="ah-home-grow" />{done ? <span className="fl-done">{done} valmista</span> : null}{start(workspace.workspace_id)}
          </header>
          <HomeConversationGrid conversations={open} archiveAction={action} />
        </section>
      ))}
      <section aria-label="Ei avointa työtä">
        {resting.length ? <h2>Ei avointa työtä</h2> : null}
        <div className="ah-home-quiet">
          {resting.map(({ workspace, done }) => (
            <div className="ah-home-row" key={workspace.workspace_id}>
              <LinkRow className="ah-home-name" href={`/workspaces/${workspace.workspace_id}`}>{workspace.name}</LinkRow>
              <span className="ah-home-grow" />{done ? <span className="fl-done">{done} valmista</span> : null}{start(workspace.workspace_id)}
            </div>
          ))}
        </div>
      </section>
      <AddWorkspace />
    </div>
  );
}

function WorkspaceView({ world, id, act, archive }: { world: World; id: string; act: Actions; archive: (id: string) => void }) {
  const action = useCardArchiveAction(async (x) => { archive(x); return true; });
  const own = world.talks.filter((t) => t.ws === id);
  return (
    <div className="ah-home">
      <header className="ah-home-head fl-ws-head">
        <div><h1 className="ah-home-name">{nameOf(id)}</h1><p>{ABOUT[nameOf(id)] ?? (own.length ? `${own.length} keskustelua` : "Ei vielä keskusteluja")}</p></div>
        <ControlButton data-testid="conversation-start" size="row" variant="secondary" onPress={() => act.startIn(id)}><Icon name="plus" /><span>Uusi keskustelu täällä</span></ControlButton>
      </header>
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

function AgentLine({ draft, retry }: { draft: Draft; retry: () => void }) {
  if (draft.agent === "failed")
    return <div className="ws-line" data-tone="warn" role="status"><Icon name="warning" /><span>Agentti ei käynnistynyt: palvelimella on jo liian monta agenttia. Viestisi säilyy.</span><button id="yrita" type="button" className="ws-btn" onClick={retry}>Yritä uudelleen</button></div>;
  return null;
}
const Resumed = ({ clear }: { clear: () => void }) => (
  <div className="ws-line pl-resumed"><span>Tämä viesti jäi kesken.</span><button id="tyhjenna" type="button" className="ws-btn" onClick={clear}>Aloita tyhjästä</button></div>
);

/** The page of a conversation that has not begun: directions 1 and 2. */
function NewTalk({ v, world, draft, slow, setText, setPlace, retry, clear, send, back, onBack, act }: {
  v: number; world: World; draft: Draft; slow: boolean; setText: (t: string) => void; setPlace: (id: string) => void; retry: () => void; clear: () => void; send: (text: string) => void; back?: string; onBack: () => void; act: Actions;
}) {
  const one = world.workspaces.length === 1;
  const name = nameOf(draft.ws);
  return (
    <ConversationFrame>
      <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" controlLabel="" workspaceLabel={name} workspaceHref={`/workspaces/${draft.ws}`} detailsExpanded={false} onToggleDetails={noop} emptyConversation detailsFacts={[]} />
      <ConversationStream label="Uusi keskustelu">
        <section className="ws-here" data-testid="start-here">
          {back ? <button id="palaa" type="button" className="pl-back" title="Esc" onClick={onBack}><Icon name="back" /><span>Palaa: {back}</span></button> : null}
          {one ? <><h2>Mitä haluat tehdä?</h2><p>Kirjoita se alla olevaan kenttään omin sanoin.</p></> : (
            <>
              <p>Uusi keskustelu työtilassa</p>
              <div className="ws-here-place"><PlaceIcon world={world} id={draft.ws} size="l" /><h2 className="ws-name">{name}</h2></div>
              <p>{[ABOUT[name], whyText[draft.why]].filter(Boolean).join(" · ")}</p>
              {v === ONCE ? <PlaceChoice world={world} ws={draft.ws} onPick={setPlace} /> : <button id="vaihda-paikka" type="button" className="ws-btn" onClick={(e) => act.plus(e.currentTarget)}>Vaihda työtila…</button>}
            </>
          )}
          {slow && draft.agent === "starting" ? <p className="pl-starting" role="status">Agentti käynnistyy vielä. Voit kirjoittaa ja lähettää jo nyt.</p> : null}
        </section>
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold">
        <Composer value={draft.text} onChange={setText} activity="idle" selectedWorkingMode="steer" onModeChange={noop} idlePlaceholder={one ? "Kirjoita agentille…" : `Kirjoita agentille, ${name}`}
          beforeField={draft.agent === "failed" ? <AgentLine draft={draft} retry={retry} /> : draft.resumed ? <Resumed clear={clear} /> : undefined}
          onSendNow={(raw) => send(raw ?? draft.text)} onSteer={noop} onFollowUp={noop} />
      </div></div>
    </ConversationFrame>
  );
}

/** Direction 3: the same, small, over the page one is on. It lies over that
 * conversation's own field, so there is one field to write to at a time. */
function Sheet({ world, draft, frame, setText, setPlace, clear, send, onClose, phone }: {
  world: World; draft: Draft; frame: RefObject<HTMLDivElement | null>; setText: (t: string) => void; setPlace: (id: string) => void; clear: () => void; send: (text: string, open: boolean) => void; onClose: () => void; phone: boolean;
}) {
  const one = world.workspaces.length === 1;
  const name = nameOf(draft.ws);
  const [box, setBox] = useState<{ left: number; width: number }>();
  const sheet = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const scene = frame.current;
    const main = scene?.querySelector<HTMLElement>("main");
    if (!scene || !main) return;
    const measure = () => { const m = main.getBoundingClientRect(), s = scene.getBoundingClientRect(); setBox({ left: m.left - s.left, width: m.width }); };
    measure();
    const o = new ResizeObserver(measure);
    o.observe(main);
    // The page under it gives way, so its last lines stay readable.
    const tall = new ResizeObserver(() => {
      const feed = scene.querySelector<HTMLElement>("main [data-pl-feed]");
      const end = feed && feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
      scene.style.setProperty("--sheet-h", `${sheet.current?.offsetHeight ?? 0}px`);
      if (feed && end) feed.scrollTop = feed.scrollHeight;
    });
    if (sheet.current) tall.observe(sheet.current);
    return () => { o.disconnect(); tall.disconnect(); };
  }, [frame]);
  return (
    <div className="pl-sheet-hold" style={box ? { left: box.left, width: box.width } : { visibility: "hidden" }}>
      <section ref={sheet} className="pl-sheet" role="dialog" aria-label="Uusi keskustelu">
        <header>
          <h2>Uusi keskustelu</h2>
          <button id="sulje-lappu" type="button" className="pl-close" aria-label="Sulje, viesti säilyy" title="Sulje (Esc), viesti säilyy" onClick={onClose}><Icon name="cross" /></button>
        </header>
        {one ? null : (
          <div className="pl-sheet-place">
            <p><PlaceIcon world={world} id={draft.ws} size="m" /><span>Alkaa työtilassa <Name id={draft.ws} /></span></p>
            <PlaceChoice world={world} ws={draft.ws} onPick={setPlace} rest={phone ? 1 : 2} />
          </div>
        )}
        <Composer value={draft.text} onChange={setText} activity="idle" selectedWorkingMode="steer" onModeChange={noop} idlePlaceholder={one ? "Kirjoita agentille…" : `Kirjoita agentille, ${name}`}
          beforeField={draft.resumed ? <Resumed clear={clear} /> : undefined} onSendNow={(raw) => send(raw ?? draft.text, false)} onSteer={noop} onFollowUp={noop} />
        <footer><span>{world.talks.length ? "Lähetyksen jälkeen jatkat tältä sivulta." : "Vastaus tulee uuteen keskusteluun."}</span>
          {world.talks.length ? <button id="laheta-avaa" type="button" className="ws-btn" disabled={!draft.text.trim()} onClick={() => send(draft.text, true)}>Lähetä ja avaa</button> : null}</footer>
      </section>
    </div>
  );
}

function Conversation({ talk, text, setText, reply, retry, act, covered }: { talk: Talk; text: string; setText: (t: string) => void; reply: (id: string, text: string) => void; retry: (id: string) => void; act: Actions; covered: boolean }) {
  const [details, setDetails] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const count = talk.messages.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows new messages.
  useEffect(() => { feed.current?.setAttribute("data-pl-feed", ""); feed.current?.scrollTo({ top: feed.current.scrollHeight }); }, [count]);
  const go = (raw?: string) => { const t = (raw ?? text).trim(); if (t) reply(talk.id, t); };
  const copied = () => act.say("Viesti kopioitiin.");
  const items = talk.messages.map((m, i) => ({
    id: `m${i}`, kind: m.who === "me" ? "user" : "assistant",
    content: m.who === "me" ? <UserMessage sourceText={m.text} onCopy={copied}><Markdown text={m.text} /></UserMessage> : <AssistantMessage sourceText={m.text} onCopy={copied}><Markdown text={m.text} /></AssistantMessage>,
  }));
  return (
    <ConversationFrame>
      <AgentHeader title={talk.title} activityLabel={labelOf(talk)} activityKind={talk.state === "working" ? "working" : "neutral"} activityAnimated={talk.state === "working"}
        controlLabel="" workspaceLabel={nameOf(talk.ws)} workspaceHref={`/workspaces/${talk.ws}`} detailsExpanded={details} onToggleDetails={() => setDetails(!details)} detailsFacts={[{ label: "Työtila", value: nameOf(talk.ws) }]} />
      <ConversationStream label={talk.title} streamRef={feed}>
        <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
        {talk.waits ? <p className="ws-moved" role="status">Viestisi odottaa. Se lähtee, kun agentti on käynnistynyt.</p> : null}
        {talk.failed ? <div className="ws-moved" role="status"><p>Agentti ei käynnistynyt: palvelimella on jo liian monta agenttia. Viestisi on tallessa.</p><button id="yrita" type="button" className="ws-btn" onClick={() => retry(talk.id)}>Yritä uudelleen</button></div> : null}
      </ConversationStream>
      <div className="ah-composer-stack" inert={covered}><div className="ah-composer-hold">
        <Composer value={text} onChange={setText} activity={talk.state === "working" ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={go} onSteer={go} onFollowUp={go} />
      </div></div>
    </ConversationFrame>
  );
}

/* ---------- The scene ---------- */

function Scene({ v, m, speed, fill, opened }: { v: number; m: number; speed: Speed; fill: { sample?: Sample; n: number }; opened?: string }) {
  const [world, setWorld] = useState<World>(() => (m === 3 ? forty() : m === 4 ? first() : morning()));
  const [texts, setTexts] = useState<Record<string, string>>(moments[m].at ? { yhteys: "Hyvä. Vaihda vielä puhelinaika, " } : {});
  const [draft, setDraft] = useState<Draft>();
  const [asking, setAsking] = useState<HTMLElement | null>(null);
  const [sheet, setSheet] = useState(false);
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<string>();
  const [from, setFrom] = useState<{ href: string; name: string }>();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const phone = usePhone();
  const scene = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const later = (ms: number, run: () => void) => { const id = window.setTimeout(run, ms); timers.current.push(id); return id; };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote(""), 3200); return () => clearTimeout(t); }, [note]);
  const page = /^\/workspaces\/(ws_[^/?]+)/.exec(pathname)?.[1];
  const open = new URLSearchParams(search).get("conversation") ?? undefined;
  const talk = world.talks.find((t) => t.id === open);
  const starting = pathname === NEW;
  const here = starting ? draft?.ws : page;
  const only = world.workspaces.length === 1;
  const heading = starting ? "Uusi keskustelu" : talk ? talk.title : page ? nameOf(page) : pathname === "/workspaces/new" ? "Uusi työtila" : PAGES[pathname]?.[0] ?? "Etusivu";
  const visible = starting || sheet;
  const unsent = !!draft?.text.trim() && !visible;

  /** The likeliest place, and why it is that. */
  const likely = (): [string, Why] => only ? [world.workspaces[0].workspace_id, "only"] : page ? [page, "here"] : [recents(world)[0], "last"];

  // The field takes the keyboard as soon as it is drawn: whoever presses
  // Alt+N and types at once must not lose the first letters.
  const focusing = useRef(0);
  const focusField = useCallback(() => {
    // On a phone the keyboard would cover what the press just brought.
    if (narrow()) return;
    cancelAnimationFrame(focusing.current);
    let tries = 0;
    const take = () => {
      const root = scene.current;
      const sheetField = root?.querySelector<HTMLElement>(".pl-sheet [data-testid=message-input]");
      const field = sheetField ?? root?.querySelector<HTMLElement>("[data-testid=message-input]");
      if (field && !field.closest("[inert]")) field.focus();
      if (tries++ < 4 || (document.activeElement !== field && tries < 20)) focusing.current = requestAnimationFrame(take);
    };
    focusing.current = requestAnimationFrame(take);
  }, []);
  const begun = useRef(0);
  const warm = (tries = speed) => {
    clearTimeout(begun.current);
    setDraft((d) => d && { ...d, agent: "starting" });
    begun.current = later(tries === "slow" ? 8000 : tries === "fail" ? 1500 : 500, () => setDraft((d) => d && { ...d, agent: tries === "fail" ? "failed" : "ready" }));
  };
  const enter = (d: Omit<Draft, "agent">) => {
    setDraft({ ...d, agent: v === SHEET ? "ready" : "starting" });
    setReceipt(undefined);
    if (v === SHEET) setSheet(true);
    else {
      warm();
      if (!starting) setFrom({ href: pathname + search, name: heading });
      navigate(NEW, { replace: starting });
    }
    focusField();
  };
  /** Leaving: what was written stays, an empty one goes without a trace. */
  const drop = () => { clearTimeout(begun.current); setSheet(false); setDraft((d) => (d?.text.trim() ? { ...d, resumed: true } : undefined)); };
  const startIn = (ws: string) => enter({ ws, why: only ? "only" : "press", text: draft?.text ?? "" });
  const plus = (button: HTMLElement | null, text?: string) => {
    setNote("");
    if (v === ASKS && !only) {
      if (text !== undefined) setDraft((d) => ({ ws: "", why: "press", agent: "starting", ...d, text, resumed: false }));
      return setAsking(button ?? scene.current?.querySelector<HTMLElement>("#uusi") ?? null);
    }
    if (visible) { if (text !== undefined) setDraft((d) => d && { ...d, text, resumed: false }); return focusField(); }
    if (text === undefined && draft?.text.trim()) return enter({ ...draft, resumed: true });
    const [ws, why] = likely();
    enter({ ws, why, text: text ?? "" });
  };
  const act: Actions = { plus, startIn, say: setNote };

  // Alt+N from anywhere, also from inside a field.
  const press = useRef(plus);
  press.current = plus;
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.code !== "KeyN" || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      press.current(null);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  // The lab's sample: the plus is pressed if it was not, and the words written.
  const filled = useRef(fill.n);
  useEffect(() => {
    if (fill.n === filled.current || !fill.sample) return;
    filled.current = fill.n;
    if (visible && !asking) { setDraft((d) => d && { ...d, text: fill.sample?.text ?? "", resumed: false }); focusField(); }
    else plus(null, fill.sample.text);
  }, [fill.n]);
  // An address can open the page with the plus already pressed.
  useEffect(() => { if (opened) later(350, () => press.current(null, opened === "kirjoitettu" ? moments[m].samples[0].text : undefined)); }, []);

  // A page elsewhere ends an unsent conversation's page, but not the sheet.
  const was = useRef(pathname);
  useEffect(() => {
    if (was.current === NEW && pathname !== NEW && draft) drop();
    was.current = pathname;
    setAsking(null);
  }, [pathname, open]);
  useEffect(() => { if (receipt && receipt === open) setReceipt(undefined); }, [open, receipt]);

  const change = (id: string, next: (t: Talk) => Talk) => setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === id ? next(t) : t)) }));
  const answer = (id: string, ms = 2600) => later(ms, () => change(id, (t) => ({
    ...t, waits: false, state: "reply", messages: [...t.messages, { who: "agent", text: ALL.find((s) => s.text === t.messages.at(-1)?.text)?.answer ?? `Selvä. Katson ensin, mitä työtilassa \`${nameOf(t.ws)}\` on, ja kerron sitten, miten etenen.` }],
  })));
  const run = (id: string, how: Speed) => {
    if (how === "fail") return later(1500, () => { change(id, (t) => ({ ...t, waits: false, failed: true, state: "question" })); if (v === SHEET) setReceipt(id); });
    later(how === "slow" ? 6000 : 700, () => { change(id, (t) => ({ ...t, waits: false })); answer(id); });
  };
  const retry = (id: string) => { change(id, (t) => ({ ...t, failed: false, waits: true, state: "working" })); run(id, "fast"); setReceipt((r) => (r === id ? undefined : r)); };
  const send = (raw: string, show = true) => {
    const said = raw.trim();
    if (!said || !draft) return;
    const id = `t${Date.now()}`;
    const ready = v !== SHEET && draft.agent === "ready";
    setWorld((x) => ({ ...x, talks: [{ id, ws: draft.ws, title: said.slice(0, 48), state: "working", minutes: 0, waits: !ready, messages: [{ who: "me", text: said }] }, ...x.talks] }));
    if (ready) answer(id); else run(id, draft.agent === "failed" ? "fast" : speed);
    clearTimeout(begun.current);
    setDraft(undefined);
    setSheet(false);
    // The very first one opens: an empty page would say nothing happened.
    focusField();
    if (show || !world.talks.length) return navigate(hrefOf({ id, ws: draft.ws }), { replace: starting });
    setReceipt(id);
    later(80, () => {
      const row = scene.current?.querySelector<HTMLElement>(`[data-testid="agent-item-${id}"]`);
      row?.scrollIntoView({ block: "nearest" });
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) row?.animate([{ background: "var(--ah-accent-soft)" }, { background: "var(--ah-accent-soft)", offset: 0.6 }, { background: "transparent" }], { duration: 2200, easing: "ease-out" });
    });
    later(7000, () => setReceipt((r) => (r === id && !worldNow.current.talks.find((t) => t.id === id)?.failed ? undefined : r)));
  };
  const worldNow = useRef(world);
  worldNow.current = world;
  const reply = (id: string, said: string) => {
    change(id, (t) => ({ ...t, state: "working", minutes: 0, messages: [...t.messages, { who: "me", text: said }] }));
    setTexts((x) => ({ ...x, [id]: "" }));
    answer(id);
  };
  const leave = () => { const to = from?.href ?? "/workspaces"; drop(); navigate(to); focusField(); };
  const shut = () => { drop(); if (talk) focusField(); else scene.current?.querySelector<HTMLElement>("#uusi")?.focus(); };
  // Esc also after the pressed control went away and left the focus nowhere.
  const escape = useRef(noop);
  escape.current = () => { if (asking) return; if (sheet) shut(); else if (starting) leave(); };
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) escape.current(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const archive = (id: string) => setWorld((x) => ({ ...x, talks: x.talks.filter((t) => t.id !== id) }));
  const setText = (text: string) => setDraft((d) => d && { ...d, text });
  const setPlace = (ws: string) => { setDraft((d) => d && { ...d, ws, why: "press" }); if (v !== SHEET) warm(); focusField(); };
  const clear = () => { setDraft((d) => d && { ...d, text: "", resumed: false }); focusField(); };

  const view = pathname === "/workspaces/new"
    ? <NewWorkspace onCreate={(name) => { setWorld((x) => ({ ...x, workspaces: [...x.workspaces.filter((w) => w.name !== name), space(name)] })); navigate(`/workspaces/ws_${name}`); }} />
    : PAGES[pathname]
      ? <div className="ah-home"><header className="ah-home-head"><div><h1>{PAGES[pathname][0]}</h1><p>{PAGES[pathname][1]}</p></div></header></div>
      : starting && draft
        ? <NewTalk v={v} world={world} draft={draft} slow={speed === "slow"} setText={setText} setPlace={setPlace} retry={() => warm("fast")} clear={clear} send={send} back={from?.name} onBack={leave} act={act} />
        : talk
          ? <Conversation key={talk.id} talk={talk} text={texts[talk.id] ?? ""} setText={(t) => setTexts((x) => ({ ...x, [talk.id]: t }))} reply={reply} retry={retry} act={act} covered={sheet} />
          : page ? <WorkspaceView world={world} id={page} act={act} archive={archive} /> : <Home v={v} world={world} act={act} archive={archive} />;
  const talking = (starting && !!draft) || !!talk;
  const corner = phone && showPlus ? <Plus v={v} id="uusi" look="square" asks={!only} unsent={unsent} onPress={plus} /> : null;
  const sent = world.talks.find((t) => t.id === receipt);
  // From the page's own button the present place is not an answer.
  const changing = asking?.id === "vaihda-paikka";
  const [lead, leadWhy] = asking && !changing ? (starting && draft?.ws ? [draft.ws, "press" as Why] : likely()) : ["", undefined];
  return (
    <div className="fl-scene" ref={scene} data-phone={phone || undefined} data-sheet={sheet || undefined}>
      <AppShell
        mobileTitle={heading} navigationBadge={world.talks.filter((t) => t.state === "reply" || t.state === "question").length}
        rail={<Rail v={v} world={world} phone={phone} startNarrow={!!moments[m].narrow} here={here} act={act} unsent={unsent} archive={archive} />}
        main={<div className="ah-state">{talking ? view : <div className="fl-page">{view}</div>}</div>}
      />
      {corner}
      {sheet && draft ? <Sheet world={world} draft={draft} frame={scene} setText={setText} setPlace={setPlace} clear={clear} send={send} onClose={shut} phone={phone} /> : null}
      {asking ? <Places world={world} lead={lead || undefined} skip={changing && draft ? [draft.ws] : []} leadWhy={leadWhy} anchor={asking} onClose={() => setAsking(null)} onPick={(id) => { setAsking(null); enter({ ws: id, why: id === lead && leadWhy ? leadWhy : "press", text: draft?.text ?? "", resumed: draft?.resumed && !!draft.text.trim() }); }} onNewPlace={() => { setAsking(null); navigate("/workspaces/new"); }} /> : null}
      {sent ? (
        <div className="pl-receipt" role="status" data-failed={sent.failed || undefined}>
          <Icon name={sent.failed ? "warning" : "check"} />
          <p>{sent.failed ? <>Keskustelu ei alkanut työtilassa <Name id={sent.ws} />. Viestisi on tallessa.</> : <>Alkoi työtilassa <Name id={sent.ws} /></>}</p>
          {sent.failed ? <button id="yrita-lapusta" type="button" className="ws-btn" onClick={() => retry(sent.id)}>Yritä uudelleen</button> : null}
          <button id="avaa-uusi" type="button" className="ws-btn" onClick={() => { setReceipt(undefined); navigate(hrefOf(sent)); }}>Avaa</button>
          {sent.failed ? <button type="button" className="pl-close" aria-label="Sulje ilmoitus" onClick={() => setReceipt(undefined)}><Icon name="cross" /></button> : null}
        </div>
      ) : null}
      {note ? <p className="fl-note" role="status">{note}</p> : null}
    </div>
  );
}

/* ---------- The page ---------- */

const small = window.innerWidth <= 800;
const query = new URLSearchParams(window.location.search);
/** `?plus=0` draws the rail without it: what the plus takes is measured. */
const showPlus = query.get("plus") !== "0";
const setup = { m: Math.min(moments.length - 1, Math.max(0, Number(query.get("m") ?? 1) - 1)), speed: (query.get("k") ?? "fast") as Speed, phone: false };
let openedAt = query.get("at") ?? undefined;

function App({ v }: { v: number }) {
  const [s, setS] = useState({ ...setup, run: 0 });
  const [fill, setFill] = useState<{ sample?: Sample; n: number }>({ n: 0 });
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [opened] = useState(openedAt);
  useEffect(() => { openedAt = undefined; }, []);
  const lab = useRef<HTMLDivElement>(null);
  const change = (next: Partial<typeof setup>) => {
    // The phone moment brings the frame, and leaving it takes it away.
    if (next.m !== undefined && !small) next.phone = !!moments[next.m].phone;
    Object.assign(setup, next);
    if (next.phone !== undefined) phonePreview(next.phone);
    setS((x) => ({ ...x, ...next, run: x.run + 1 }));
  };
  useEffect(() => { if (moments[setup.m].phone && !small && !setup.phone) change({ phone: true }); }, []);
  useLayoutEffect(() => {
    if (!lab.current) return;
    const el = lab.current;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const now = moments[s.m];
  return (
    <>
      <div className="lab" ref={lab} role="group" aria-label="Kokeilu">
        <p className="lab-line"><b>{names[v]}</b> · {lines[v]}</p>
        <div className="lab-row">
          {moments.map((x, i) => <button key={x.short} id={`m-${i + 1}`} type="button" aria-pressed={s.m === i} onClick={() => change({ m: i })}>{x.short}</button>)}
        </div>
        <div className="lab-row" role="group" aria-label="Agentin käynnistys">
          <span className="lab-say">Käynnistys:</span>
          {speeds.map(([id, label]) => <button key={id} id={`k-${id}`} type="button" aria-pressed={s.speed === id} onClick={() => change({ speed: id })}>{label}</button>)}
        </div>
        <div className="lab-row">
          {small ? null : <button id="puhelin" type="button" aria-pressed={s.phone} onClick={() => change({ phone: !s.phone })}>Puhelimena</button>}
          <button id="teema" type="button" aria-pressed={theme === "dark"} onClick={() => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; setTheme(t); }}>Yö</button>
        </div>
        <p className="lab-task">{now.task}</p>
        <div className="lab-row">
          <span className="lab-say">Kirjoita puolestani:</span>
          {now.samples.map((x, i) => <button key={x.label} id={`s-${i + 1}`} type="button" title={x.text} onClick={() => setFill((f) => ({ sample: x, n: f.n + 1 }))}>{x.label}</button>)}
        </div>
      </div>
      <div className="fl-stage">
        <div className="fl-app" data-frame={s.phone ? "phone" : undefined}>
          <MemoryRouter key={`${s.m}-${s.speed}-${s.phone}-${s.run}`} initialEntries={[now.at ? "/workspaces/ws_kotisivu?conversation=yhteys" : "/workspaces"]}>
            <StatusBellProvider items={[]}><Scene v={v} m={s.m} speed={s.speed} fill={fill} opened={opened} /></StatusBellProvider>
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
  const talk = forty().talks.find((t) => t.id === id);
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
// The review picker flips directions with arrows and digits anywhere on the
// page; inside the product they belong to the product.
// The press may remove its own button, so where it began is read first.
let inside = false;
const box = document.getElementById("root")!;
box.addEventListener("keydown", (e) => { inside = !!(e.target as HTMLElement).closest(".fl-app"); }, true);
box.addEventListener("keydown", (e) => { if (inside && /^(Arrow|[0-9rR]$)/.test(e.key)) e.stopPropagation(); });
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
