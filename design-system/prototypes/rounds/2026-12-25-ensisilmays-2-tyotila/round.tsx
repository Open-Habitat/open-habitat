import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { type HomeConversation, HomeConversationGrid, homeSections, useCardArchiveAction } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { workspaceIcons } from "../../../../web/src/app/workspaceIcons";
import { ABOUT, first, forty, morning, nameOf, space, type Talk, TALKS, team, type Trouble, type World, wrong } from "./data";
import { type Clue, read } from "./match";
import { phonePreview } from "./phone";
import "./round.css";

// The first look, round 2. Axis: how the right workspace is found.
// 1 Koti: it is always the same one, and the agent goes to the others.
// 2 Lukee viestin: the words tell, and the guess is shown before sending.
// 3 Näet paikan: the person sees where they are and presses a place.
// The plus, the field or both start the conversation in every direction.

export const title = "Ensisilmäys 2 · miten oikea työtila löytyy";
export const check = {
  ready: ".fl-app main",
  clicks: [
    ["#k-kentta", "#m-2", "#k-plus", "#n-1", "[data-testid=send]", "#m-4", "#n-1", "#siella", "#m-5", "#siirra", "#m-6", "#n-1", "#m-7"],
    ["#k-kentta", "#m-2", "#n-1", "#n-2", "#n-3", "#n-4", "[data-testid=send]", "#m-3", "#n-1", "#paikka", "#m-5", "#siirra", "#m-6", "#n-1", "#m-7"],
    ["#k-kentta", "#m-2", "#n-1", "#laheta-talous", "#m-3", "#n-1", "#kaikki-kentta", "#kaikki", "#paneeli-kesamokki", "#m-4", "#m-5", "#vaihda", "#paneeli-kotisivu", "#m-6", "#ei-loydy", "#m-7"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const HOME = 0, READS = 1, SEES = 2;
const names = ["1 Koti", "2 Lukee viestin", "3 Näet paikan"];
const lines = [
  "Kaikki alkaa samasta työtilasta, kodistasi. Paikkaa ei kysytä, ja agentti käy muissa työtiloissa sieltä.",
  "Kirjoita ensin. Sanasi kertovat, mihin asia kuuluu, ja ehdotus syineen näkyy lähetysnuolen vieressä ennen lähetystä.",
  "Uusi keskustelu alkaa siitä työtilasta, joka on edessäsi. Etusivulla painat itse yhtä viimeksi käyttämistäsi.",
];
type Mode = "plus" | "kentta" | "molemmat";
const modes: [Mode, string][] = [["plus", "Plus"], ["kentta", "Kenttä"], ["molemmat", "Molemmat"]];
type Sample = [string, string];
const moments: { short: string; task: string; samples: Sample[] }[] = [
  { short: "Ensikerta", task: "Yksi työtila, ei keskusteluja. Paikkaa ei kysytä missään suunnassa.", samples: [["Ensimmäinen viesti", "Kerro, mitä kaikkea voit tehdä."]] },
  { short: "Aamu", task: "Neljä työtilaa. Haluat lisätä sähkölaskun. Mihin keskustelu menee?", samples: [["Selvä asia", "Lisää joulukuun sähkölasku taulukkoon"], ["Kaksi paikkaa", "Muuta lasku kuvaksi"], ["Ei vihjettä", "Mitä tänään kannattaisi tehdä?"], ["Nimellä", "@pyoraretki Milloin ensimmäinen lautta lähtee?"]] },
  { short: "40 työtilaa", task: "Sinulla on neljäkymmentä työtilaa ja tiedät itse, mikä niistä on oikea.", samples: [["Selvä asia", "Mitkä tositteet puuttuvat marraskuulta?"], ["Kaksi paikkaa", "Kirjoita blogiin juttu talvipyöräilystä"], ["Arvaa väärin", "Laita olohuoneen valot ajastimeen"], ["Nimellä", "@kesamokki Kysy tarjous keittiöstä"]] },
  { short: "Kesken toista", task: "Luet keskustelua kotisivusta. Aloita uusi samasta asiasta tai aivan muusta.", samples: [["Sama asia", "Lisää samalle sivulle myös kartta"], ["Eri asia", "Paljonko sähkö maksoi marraskuussa?"]] },
  { short: "Väärä paikka", task: "Ensimmäinen vastaus tuli, ja keskustelu on väärässä työtilassa. Asia kuuluu kotisivuun.", samples: [] },
  { short: "Ei valmis", task: "Työtila muistiinpanot haetaan vielä, tai sitä ei löydy palvelimelta.", samples: [["Muistiinpanoihin", "Tuplaa pipareiden määrä"]] },
  { short: "Tiimi", task: "Tiimi aloittaa aina työtilasta yhteinen, joka kertoo, missä muut ovat.", samples: [["Tuoteteksti", "Kirjoita uuden repun tuoteteksti"], ["Luvut", "Päivitä marraskuun luvut raporttiin"]] },
];
const NEW = "/new";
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
const labelOf = (t: Talk) => t.waits ? "Odottaa työtilaa" : ({ reply: "Uusi vastaus", question: "Kysyy sinulta", working: "Työskentelee", quiet: "Valmis" })[t.state];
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
const placesOf = (world: World) => world.workspaces.map((w) => ({ id: w.workspace_id, name: w.name, about: ABOUT[w.name], titles: world.talks.filter((t) => t.ws === w.workspace_id).map((t) => t.title) }));

/* ---------- The place of a conversation that has not begun ---------- */

/** `by` is who set it: the person's press outranks everything. */
type Draft = { ws?: string; by?: "press" | "place"; from?: string };
type Target = { ws?: string; how: "only" | "home" | "named" | "sure" | "none" | "empty" | "press" | "torn" | "open"; why?: string; torn?: [Clue, Clue] };

function targetOf(v: number, world: World, text: string, draft: Draft): Target {
  if (world.workspaces.length === 1) return { ws: world.workspaces[0].workspace_id, how: "only" };
  if (draft.ws) return { ws: draft.ws, how: "press" };
  if (v === SEES) return { how: "open" };
  const reading = read(text, placesOf(world), draft.from);
  if (reading.kind === "named") return { ws: reading.id, how: "named", why: reading.why };
  if (v === HOME) return { ws: world.home, how: "home" };
  if (!text.trim()) return { ws: draft.from ?? recents(world)[0], how: "empty" };
  if (reading.kind === "torn") return { how: "torn", torn: reading.clues };
  if (reading.kind === "none") return { ws: recents(world)[0], how: "none" };
  return { ws: reading.id, how: "sure", why: reading.why };
}

type Actions = {
  plus: () => void;
  startIn: (ws: string) => void;
  browser: () => void;
  say: (text: string) => void;
  panel: (kind: "start" | "choose" | "move") => void;
  makeHome: (ws: string) => void;
};

const Name = ({ id }: { id: string }) => <span className="ws-name">{nameOf(id)}</span>;
const PlaceIcon = ({ world, id, size = "s" }: { world: World; id: string; size?: "s" | "m" | "l" }) => {
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const icon = icons.get(id);
  return icon ? <WorkspaceIcon icon={icon} size={size} /> : null;
};
const troubleText = { fetching: "haetaan vielä palvelimelle", missing: "ei löydy palvelimelta" };

function PlaceButton({ world, id, sends, htmlId, onPress }: { world: World; id: string; sends?: boolean; htmlId?: string; onPress: () => void }) {
  const off = world.trouble[id];
  return (
    <button id={htmlId} type="button" className="ws-btn" data-place="" data-off={off === "missing" || undefined} aria-disabled={off === "missing" || undefined} onClick={onPress}>
      <PlaceIcon world={world} id={id} /><span><Name id={id} />{off ? ` · ${troubleText[off]}` : ""}</span>{sends && off !== "missing" ? <Icon name="up" /> : null}
    </button>
  );
}

const arrows = (e: KeyboardEvent<HTMLElement>) => {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (!step || ((e.target as HTMLElement).tagName === "INPUT" && !["ArrowDown", "ArrowUp"].includes(e.key))) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>("input, button")];
  const next = all[all.indexOf(document.activeElement as HTMLElement) + step];
  if (next) { e.preventDefault(); next.focus(); }
};

/** Places, newest first: a few at once and the rest behind one press. */
function Panel({ world, kind, current, onPick, onClose }: { world: World; kind: "start" | "choose" | "move"; current?: string; onPick: (id: string) => void; onClose: () => void }) {
  const all = recents(world).filter((id) => kind !== "move" || id !== current);
  const [open, setOpen] = useState(all.length <= 5);
  const [filter, setFilter] = useState("");
  const [reason, setReason] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const back = useRef(document.activeElement as HTMLElement | null);
  const long = open && all.length > 5;
  useEffect(() => { root.current?.querySelector<HTMLElement>(long ? "input" : ".ws-row")?.focus(); }, [long]);
  useEffect(() => () => back.current?.focus?.(), []);
  const shown = open ? all.filter((id) => `${nameOf(id)} ${ABOUT[nameOf(id)] ?? ""}`.toLowerCase().includes(filter.trim().toLowerCase())) : all.slice(0, 4);
  const pick = (id: string) => world.trouble[id] === "missing" ? setReason(`Työtilaa ${nameOf(id)} ei löydy palvelimelta. Valitse toinen.`) : onPick(id);
  const heading = kind === "move" ? "Mihin keskustelu siirretään?" : kind === "start" ? "Missä uusi keskustelu alkaa?" : "Valitse työtila";
  return (
    <>
      <div className="ws-veil" onPointerDown={onClose} />
      <div ref={root} className="ws-panel" role="dialog" aria-modal="true" aria-label={heading} data-at={kind === "start" ? "plus" : "middle"}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.stopPropagation(); onClose(); }
          if (e.key === "Tab") {
            const items = [...e.currentTarget.querySelectorAll<HTMLElement>("input, button")];
            const edge = e.shiftKey ? items[0] : items[items.length - 1];
            if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? items[items.length - 1] : items[0]).focus(); }
          }
          if (!long && /^[1-9]$/.test(e.key) && shown[Number(e.key) - 1]) pick(shown[Number(e.key) - 1]);
          if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT" && shown[0]) { e.preventDefault(); pick(shown[0]); }
          arrows(e);
        }}>
        <h2>{heading}</h2>
        {long ? <input id="hae-tyotila" aria-label="Hae työtilaa" placeholder="Kirjoita nimi" value={filter} onChange={(e) => setFilter(e.target.value)} /> : <span hidden />}
        <div className="ws-rows">
          {reason ? <p className="ws-line" data-tone="warn" role="status">{reason}</p> : null}
          {shown.map((id, i) => (
            <button key={id} id={`paneeli-${nameOf(id)}`} type="button" className="ws-row" data-off={world.trouble[id] === "missing" || undefined} onClick={() => pick(id)}>
              <PlaceIcon world={world} id={id} size="m" /><Name id={id} />
              <small>{world.trouble[id] ? troubleText[world.trouble[id]] : ABOUT[nameOf(id)] ?? "Ei aloitussivua"}</small>
              {long ? null : <kbd aria-hidden="true">{i + 1}</kbd>}
            </button>
          ))}
          {shown.length ? null : <p className="ws-line">Tällä nimellä ei ole työtilaa.</p>}
          {open ? null : <button id="kaikki" type="button" className="ws-row ws-more" onClick={() => setOpen(true)}>Kaikki {all.length} työtilaa…</button>}
        </div>
      </div>
    </>
  );
}

/** What each direction says about the place, by the field. */
function PlaceLine({ v, world, target, draft, text, setDraft, act, send }: {
  v: number; world: World; target: Target; draft: Draft; text: string; setDraft: (d: Draft) => void; act: Actions; send: (ws: string) => void;
}) {
  if (target.how === "only") return null;
  const choose = (ws: string) => setDraft({ ...draft, ws, by: "press" });
  const some = recents(world).filter((id) => id !== target.ws && !world.trouble[id]).slice(0, 3);
  const trouble = target.ws ? world.trouble[target.ws] : undefined;
  if (target.ws && trouble === "missing")
    return (
      <div className="ws-line" data-tone="warn" role="status">
        <Icon name="warning" /><span>{v === HOME ? "Kotiasi" : "Työtilaa"} <Name id={target.ws} /> ei löydy palvelimelta. Valitse, missä aloitat{v === HOME ? " tällä kertaa" : ""}:</span>
        {some.map((id, i) => <PlaceButton key={id} htmlId={i ? undefined : "tilalle"} world={world} id={id} onPress={() => choose(id)} />)}
      </div>
    );
  if (target.ws && trouble === "fetching")
    return (
      <div className="ws-line" data-tone="warn" role="status">
        <Icon name="clock" /><span>Työtilaa <Name id={target.ws} /> haetaan vielä. Viestisi odottaa ja lähtee itse, kun haku on valmis.</span>
        <button type="button" className="ws-btn" onClick={() => act.panel("choose")}>Aloita muualla…</button>
      </div>
    );
  if (v === HOME)
    return (
      <div className="ws-line">
        <Icon name={target.ws === world.home ? "home" : "folder"} />
        {target.how === "home" ? <span>Alkaa kodissasi <Name id={world.home} />. Muualle pääset nimellä, esim. @{nameOf(some[0] ?? world.home)}</span>
          : <span>Alkaa työtilassa <Name id={target.ws ?? ""} />{target.how === "named" ? ", koska nimesit sen" : ""}.</span>}
        {target.how === "home" && draft.from && draft.from !== world.home ? <button id="siella" type="button" className="ws-btn" onClick={() => choose(draft.from as string)}><span>Olit työtilassa <Name id={draft.from} />: aloita siellä</span></button> : null}
        {target.how === "press" && target.ws !== world.home ? <button type="button" className="ws-btn" onClick={() => setDraft({ from: draft.from })}>Kotiin</button> : null}
      </div>
    );
  if (v === READS)
    return (
      <div className="ws-line" role="status">
        {target.torn ? (
          <>
            <Icon name="question" /><span>Sopii kahteen paikkaan. Kumpaan?</span>
            {target.torn.map((c, i) => <PlaceButton key={c.id} htmlId={i ? "kumpi-2" : "kumpi-1"} world={world} id={c.id} onPress={() => choose(c.id)} />)}
          </>
        ) : target.how === "empty" ? <span>Paikka valitaan sanoistasi. Voit myös kirjoittaa @ ja työtilan nimen.</span>
          : target.how === "none" ? <span>Sanoista ei selviä paikkaa. Alkaa työtilassa <Name id={target.ws ?? ""} />, jota käytit viimeksi.</span>
            : target.how === "press" ? <span>Alkaa työtilassa <Name id={target.ws ?? ""} />, koska valitsit sen.</span>
              : <span>Alkaa työtilassa <Name id={target.ws ?? ""} />, koska {target.why}.</span>}
      </div>
    );
  if (target.how === "open") {
    const ready = !!text.trim();
    const near = recents(world).slice(0, 4);
    const press = (id: string) => world.trouble[id] === "missing" ? act.say(`Työtilaa ${nameOf(id)} ei löydy palvelimelta. Valitse toinen.`) : ready ? send(id) : choose(id);
    return (
      <div className="ws-sendto" data-ready={ready || undefined}>
        <p>{ready ? "Lähetä työtilaan:" : "Missä aloitat? Voit myös kirjoittaa ensin."}</p>
        <div onKeyDown={arrows}>
          {near.map((id) => <PlaceButton key={id} htmlId={`laheta-${nameOf(id)}`} world={world} id={id} sends={ready} onPress={() => press(id)} />)}
          {world.workspaces.length > near.length ? <button id="kaikki-kentta" type="button" className="ws-btn" onClick={() => act.panel("choose")}>Kaikki {world.workspaces.length}…</button> : null}
        </div>
      </div>
    );
  }
  return null;
}

/** The message field of a conversation that has not begun, on any page. */
function StartField({ v, world, text, setText, draft, setDraft, act, begin, phone, page }: {
  v: number; world: World; text: string; setText: (t: string) => void; draft: Draft; setDraft: (d: Draft) => void; act: Actions; begin: (ws: string, text: string) => void; phone: boolean;
  /** The front page: the place reads under the field, not over it. */
  page?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const target = targetOf(v, world, text, draft);
  const send = (raw?: string) => {
    const said = (raw ?? text).trim();
    if (!said) return;
    if (target.ws && world.trouble[target.ws] !== "missing") return begin(target.ws, said.replace(/^@[\p{L}\p{N}-]+\s+/u, (m) => (target.how === "named" ? "" : m)));
    // Nothing goes anywhere before the place is known: the choice gets the focus.
    root.current?.querySelector<HTMLElement>(".ws-line .ws-btn, .ws-sendto .ws-btn")?.focus();
    act.say(target.torn ? "Valitse ensin, kumpaan työtilaan." : "Valitse ensin työtila.");
  };
  // The pressed button goes away with its question, so writing goes on.
  const choose = (d: Draft) => { setDraft(d); if (!phone) window.setTimeout(() => root.current?.querySelector<HTMLElement>("[data-testid=message-input]")?.focus(), 30); };
  const line = <PlaceLine v={v} world={world} target={target} draft={draft} text={text} setDraft={choose} act={act} send={(ws) => begin(ws, text.trim())} />;
  const chip = v === READS && target.how !== "only" ? (
    <button id="paikka" type="button" className="ws-chip" data-found={["sure", "named", "press"].includes(target.how) || undefined} data-torn={target.torn ? "" : undefined} aria-label={target.ws ? `Työtila ${nameOf(target.ws)}, vaihda` : "Valitse työtila"} onClick={() => act.panel("choose")}>
      {target.torn ? <span>Kumpaan?</span> : target.how === "empty" ? <span>Paikka</span> : <><PlaceIcon world={world} id={target.ws ?? ""} /><span className="ws-name">{nameOf(target.ws ?? "")}</span></>}<Icon name="down" />
    </button>
  ) : undefined;
  const invite = v === SEES && target.ws && target.how !== "only" ? `Kirjoita agentille, ${nameOf(target.ws)}` : phone ? "Kirjoita agentille…" : "Esimerkiksi: tee kuukauden laskuista yhteenveto";
  return (
    <div ref={root} className={target.how === "open" ? "ws-unplaced" : undefined} data-page={page || undefined}>
      <Composer value={text} onChange={setText} activity="idle" selectedWorkingMode="steer" onModeChange={noop} idlePlaceholder={invite}
        modelPicker={chip} beforeField={page ? undefined : line} onSendNow={send} onSteer={noop} onFollowUp={noop} />
      {page ? line : null}
    </div>
  );
}

/* ---------- The rail, from round 1's direction 1 ---------- */

function Explain({ id }: { id?: string }) {
  const mode = useExplainMode();
  return (
    <ControlButton id={id} data-explain-own="" size="row" variant="quiet" className="fl-explain" aria-pressed={mode.on} onPress={mode.toggle}>
      <Icon name="explain" /><span>{mode.on ? "Lopeta selitys" : "Selitä"}</span>
    </ControlButton>
  );
}
const AddWorkspace = ({ className = "" }: { className?: string }) => (
  <LinkRow href="/workspaces/new" data-testid="workspace-create" className={`fl-add ${className}`}>
    <Icon name="folderPlus" aria-hidden="true" /><span>Lisää työtila</span>
  </LinkRow>
);

function Rail({ v, world, phone, plus, here, act, archive }: { v: number; world: World; phone: boolean; plus: boolean; here?: string; act: Actions; archive: (id: string) => void }) {
  const { pathname, search } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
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
  const shares = page("shares", "rail-shares", "Tuotokset", "/shares");
  const schedules = page("schedules", "rail-schedules", "Ajastukset", "/schedules");
  const resources = page("resources", "rail-resources", "Agentin käytössä", "/resources");
  const places = [page("home", "home-link", "Etusivu", "/workspaces"), shares, schedules, resources];
  const phoneRow = (p: RailPlace) => (
    <div className="ah-rail-home-row" key={p.id}>
      <LinkRow href={p.href ?? ""} data-testid={p.testId} kind="home" current={p.current} className="ah-rail-home ar-rail-link" aria-label={folding ? p.label : undefined}>
        <Icon name={p.id === "shares" ? "outputs" : p.id === "schedules" ? "clock" : "access"} /><span className="ah-rail-home-label">{p.label}</span>
      </LinkRow>
    </div>
  );
  const adaptive = !phone && !folding;
  const said = v === SEES && !only ? here ? nameOf(here) : "valitse paikka" : "";
  const pages = (
    <>
      <div className="fl-pair" data-alone={plus ? undefined : ""}>
        {plus ? (
          <ControlButton id={phone ? undefined : "uusi"} size="row" variant="primary" className="fl-pair-new" aria-label={said ? `Uusi keskustelu, ${said}` : "Uusi keskustelu"} onPress={act.plus}>
            <Icon name="plus" />{said ? <span className="ws-two">Uusi keskustelu<small>{said}</small></span> : <span>Uusi keskustelu</span>}
          </ControlButton>
        ) : null}
        <ControlButton data-testid="browser-rail-row" size="row" variant="secondary" className="fl-pair-browser" aria-label="Oma selain" onPress={act.browser}>
          <Icon name="browser" /><span>Oma selain</span>
        </ControlButton>
      </div>
      {adaptive ? null : [shares, schedules, resources].map(phoneRow)}
    </>
  );
  const shelf = <AccountShelf profile={{ name: "Aino Lehto", email: "aino@example.org", avatar_url: "" }} onSettings={() => act.say("Tuotteessa tästä aukeavat asetukset.")} onLogout={() => act.say("Tuotteessa tästä kirjaudutaan ulos.")} />;
  const rowArchive = { reason: () => "", run: (id: string, leave?: () => void) => { leave?.(); archive(id); } };
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => act.say("Haku toimii kuten nyt.") };
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={folding} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success"
      homeCurrent={pathname === "/workspaces"} filterValue={filter} resultSummary={String(world.workspaces.length)} listState="ready"
      adaptive={{ places, search: door, filter: world.workspaces.length > 8 }}
      pages={pages} search={adaptive || folding ? null : <SearchDoor {...door} />}
      onToggle={() => setCollapsed(!collapsed)} onFilter={setFilter} onRefresh={() => act.say("Lista on ajan tasalla.")}
      only={only && { name: only.name, href: `/workspaces/${only.workspace_id}`, current: here === only.workspace_id && !open, adding: pathname === "/workspaces/new" }}
      archived={<AddWorkspace className="fl-add-rail" />}
      sessionActions={folding ? shelf : <div className="fl-foot">{shelf}<Explain id="selita-alhaalla" /></div>}
      now={!world.talks.length
        ? <section className="fl-quiet-start"><p>Keskustelusi tulevat tähän.</p></section>
        : <NowSections yours={rows("reply", "question")} running={rows("working")} collapsed={folding} workspaces={listed} card={card} archive={rowArchive}
            quiet={<QuietSection rows={rows("quiet")} workspaces={listed} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} card={card} archive={rowArchive} />} />}
    >
      {world.workspaces.filter((w) => w.name.includes(filter.toLowerCase())).map((w) => (
        <WorkspaceNavRow key={w.workspace_id} name={w.name} href={`/workspaces/${w.workspace_id}`} icon={icons.get(w.workspace_id)} selected={here === w.workspace_id && !open && pathname !== NEW} />
      ))}
    </WorkspaceRail>
  );
}

/* ---------- Pages ---------- */

const HomeTag = ({ world }: { world: World }) => <span className="ws-tag"><Icon name="home" />{world.homeBy === "admin" ? "koti, ylläpitäjän osoittama" : "koti"}</span>;

function Sections({ v, world, act, archive }: { v: number; world: World; act: Actions; archive: (id: string) => void }) {
  const action = useCardArchiveAction(async (id) => { archive(id); return true; });
  const sections = homeSections(world.workspaces, world.talks.map(homeModel));
  const resting = sections.filter((s) => !s.open.length);
  const mark = (id: string) => (v === HOME && id === world.home ? <HomeTag world={world} /> : null);
  const start = (id: string) => <WorkspaceActions workspace={world.workspaces.find((w) => w.workspace_id === id) as never} onNew={act.startIn} />;
  return (
    <>
      {sections.filter((s) => s.open.length).map(({ workspace, open, done }) => (
        <section className="ah-home-section" key={workspace.workspace_id} aria-label={workspace.name}>
          <header className="ah-home-workspace-head">
            <LinkRow href={`/workspaces/${workspace.workspace_id}`} className="ah-home-name" data-testid={`workspace-${workspace.name}`}>{workspace.name}</LinkRow>
            {mark(workspace.workspace_id)}<span className="ah-home-grow" />
            {done ? <span className="fl-done">{done} valmista</span> : null}{start(workspace.workspace_id)}
          </header>
          <HomeConversationGrid conversations={open} archiveAction={action} />
        </section>
      ))}
      <section aria-label="Ei avointa työtä" data-testid="empty-workspaces">
        {resting.length ? <h2>Ei avointa työtä</h2> : null}
        <div className="ah-home-quiet">
          {resting.map(({ workspace, done }) => (
            <div className="ah-home-row" key={workspace.workspace_id}>
              <LinkRow className="ah-home-name" href={`/workspaces/${workspace.workspace_id}`} data-testid={`workspace-${workspace.name}`}>{workspace.name}</LinkRow>
              {mark(workspace.workspace_id)}{world.trouble[workspace.workspace_id] ? <span className="fl-done">{troubleText[world.trouble[workspace.workspace_id]]}</span> : null}
              <span className="ah-home-grow" />{done ? <span className="fl-done">{done} valmista</span> : null}{start(workspace.workspace_id)}
            </div>
          ))}
        </div>
      </section>
      <AddWorkspace />
    </>
  );
}

function Home({ v, world, act, archive, field }: { v: number; world: World; act: Actions; archive: (id: string) => void; field: ReactNode }) {
  const fresh = !world.talks.length;
  const waiting = world.talks.filter((t) => t.state === "reply" || t.state === "question").length;
  const facts = `${waiting} odottaa sinua · ${world.talks.filter((t) => t.state === "working").length} käynnissä`;
  if (fresh)
    return field ? (
      <div className="ah-home ws-write ws-write-first fl-write-first">
        <h1>Mitä haluat tehdä?</h1>
        <p>Kirjoita se omin sanoin. Agentti tekee työn ja kysyy, jos jokin on epäselvää.</p>
        {field}
        <AddWorkspace />
      </div>
    ) : (
      <div className="ah-home fl-hero">
        <h1>Aloita keskustelu agentin kanssa</h1>
        <p>Kerro omin sanoin, mitä haluat tehdä. Agentti tekee työn ja kysyy, jos jokin on epäselvää.</p>
        <button id="aloita" type="button" className="fl-bigplus" onClick={act.plus}><Icon name="plus" /><span>Uusi keskustelu</span></button>
        <AddWorkspace />
      </div>
    );
  return (
    <div className="ah-home">
      {field ? <section className="ws-write"><h1>Mitä haluat tehdä?</h1>{field}</section> : <header className="ah-home-head"><div><h1>Etusivu</h1><p>{facts}</p></div></header>}
      {field ? <p className="ws-facts">{facts}</p> : null}
      <Sections v={v} world={world} act={act} archive={archive} />
    </div>
  );
}

function WorkspaceView({ v, world, id, act, archive, field }: { v: number; world: World; id: string; act: Actions; archive: (id: string) => void; field: ReactNode }) {
  const action = useCardArchiveAction(async (x) => { archive(x); return true; });
  const own = world.talks.filter((t) => t.ws === id);
  return (
    <div className="ah-home">
      <header className="ah-home-head fl-ws-head">
        <div><h1 className="ah-home-name">{nameOf(id)}</h1><p>{ABOUT[nameOf(id)] ?? (own.length ? `${own.length} keskustelua` : "Ei vielä keskusteluja")}</p></div>
        <div className="fl-ws-actions">
          {v !== HOME || world.workspaces.length < 2 ? null : id === world.home ? <HomeTag world={world} /> : <ControlButton id="tee-kodiksi" size="row" variant="quiet" onPress={() => act.makeHome(id)}><Icon name="home" /><span>Tee kodiksi</span></ControlButton>}
          {field ? null : <ControlButton data-testid="conversation-start" size="row" variant="primary" onPress={() => act.startIn(id)}><Icon name="plus" /><span>{v === HOME ? "Uusi keskustelu täällä" : "Uusi keskustelu"}</span></ControlButton>}
        </div>
      </header>
      {field}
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

/** The empty conversation the plus opens. */
function NewTalk({ v, world, draft, act, field }: { v: number; world: World; draft: Draft; act: Actions; field: ReactNode }) {
  const placed = v === SEES && draft.ws && world.workspaces.length > 1 ? draft.ws : undefined;
  return (
    <ConversationFrame>
      <AgentHeader title="Uusi keskustelu" activityLabel="" activityKind="neutral" controlLabel="" workspaceLabel={placed ? nameOf(placed) : ""} workspaceHref={placed ? `/workspaces/${placed}` : "/workspaces"} detailsExpanded={false} onToggleDetails={noop} emptyConversation detailsFacts={[]} />
      <ConversationStream label="Uusi keskustelu">
        <section className="ws-here" data-testid="start-here">
          {placed ? (
            <>
              <p>Uusi keskustelu työtilassa</p>
              <div className="ws-here-place"><PlaceIcon world={world} id={placed} size="l" /><h2 className="ws-name">{nameOf(placed)}</h2></div>
              {ABOUT[nameOf(placed)] ? <p>{ABOUT[nameOf(placed)]}</p> : null}
              <button id="muualla" type="button" className="ws-btn" onClick={() => act.panel("choose")}><Icon name="folder" />Aloita muualla…</button>
            </>
          ) : <><h2>Mitä haluat tehdä?</h2><p>Kirjoita se alla olevaan kenttään omin sanoin.</p></>}
        </section>
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold">{field}</div></div>
    </ConversationFrame>
  );
}

function Conversation({ v, world, talk, text, setText, reply, act, move, stay, undo }: {
  v: number; world: World; talk: Talk; text: string; setText: (t: string) => void; reply: (id: string, text: string) => void; act: Actions; move: (to: string) => void; stay: () => void; undo?: () => void;
}) {
  const [details, setDetails] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const count = talk.messages.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows new messages.
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight }); }, [count]);
  const go = (raw?: string) => { const t = (raw ?? text).trim(); if (t) reply(talk.id, t); };
  const copied = () => act.say("Viesti kopioitiin.");
  const items = talk.messages.map((m, i) => ({
    id: `m${i}`, kind: m.who === "me" ? "user" : "assistant",
    content: m.who === "me" ? <UserMessage sourceText={m.text} onCopy={copied}><Markdown text={m.text} /></UserMessage> : <AssistantMessage sourceText={m.text} onCopy={copied}><Markdown text={m.text} /></AssistantMessage>,
  }));
  const offer = talk.wrong ? (
    <section className="ws-offer" aria-label="Siirto toiseen työtilaan">
      <p>{v === HOME ? <>Agentti ehdottaa: jatketaan työtilassa <Name id={talk.wrong} />.</> : <>Tämä näyttää kuuluvan työtilaan <Name id={talk.wrong} />.</>}</p>
      <div>
        <button id="siirra" type="button" className="ws-btn" onClick={() => move(talk.wrong as string)}><Icon name="swap" />Siirrä sinne</button>
        <button id="pida" type="button" className="ws-btn" onClick={stay}>Jatka tässä</button>
        <button id="siirra-muu" type="button" className="ws-btn" onClick={() => act.panel("move")}>Muu työtila…</button>
      </div>
    </section>
  ) : v === SEES && world.workspaces.length > 1 ? (
    <div className="ws-band"><PlaceIcon world={world} id={talk.ws} /><Name id={talk.ws} /><button id="vaihda" type="button" className="ws-btn" onClick={() => act.panel("move")}>Vaihda työtilaa…</button></div>
  ) : undefined;
  return (
    <ConversationFrame>
      <AgentHeader title={talk.title} activityLabel={labelOf(talk)} activityKind={talk.state === "working" ? "working" : "neutral"} activityAnimated={talk.state === "working"}
        controlLabel="" workspaceLabel={nameOf(talk.ws)} workspaceHref={`/workspaces/${talk.ws}`} detailsExpanded={details} onToggleDetails={() => setDetails(!details)} detailsFacts={[{ label: "Työtila", value: nameOf(talk.ws) }]} />
      <ConversationStream label={talk.title} streamRef={feed}>
        {talk.moved ? (
          <div className="ws-moved" role="status">
            <p>Siirretty työtilasta <Name id={talk.moved.from} />. Viestisi lähti täällä uudelleen.{talk.moved.file ? <> Agentin jo tekemä <span className="ws-name">{talk.moved.file}</span> jäi sinne.</> : null}</p>
            {undo ? <button id="kumoa" type="button" className="ws-btn" onClick={undo}>Kumoa</button> : null}
          </div>
        ) : null}
        {talk.waits ? <div className="ws-moved" role="status"><p>Viestisi odottaa. Agentti aloittaa, kun työtila <Name id={talk.ws} /> on haettu.</p></div> : null}
        <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold">
        <Composer value={text} onChange={setText} activity={talk.state === "working" ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={go} onSteer={go} onFollowUp={go} beforeField={offer} />
      </div></div>
    </ConversationFrame>
  );
}

/* ---------- The scene ---------- */

const worldOf = (v: number, m: number, trouble: Trouble): World =>
  [() => first(), () => morning(v === HOME), () => forty(v === HOME), () => morning(v === HOME), () => wrong(v), () => morning(v === HOME, trouble), () => team()][m]();

function Scene({ v, m, mode, trouble, fill }: { v: number; m: number; mode: Mode; trouble: Trouble; fill: { text: string; n: number } }) {
  const [world, setWorld] = useState<World>(() => worldOf(v, m, trouble));
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft>({});
  const [panel, setPanel] = useState<"start" | "choose" | "move">();
  const [note, setNote] = useState("");
  const [before, setBefore] = useState<{ world: World; href: string; id: string }>();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const phone = usePhone();
  const main = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
  useEffect(() => () => { timers.current.forEach(clearTimeout); stopExplain(); }, []);
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(""), 3200);
    return () => clearTimeout(timer);
  }, [note]);
  const plus = mode !== "kentta";
  const field = mode !== "plus";
  const page = /^\/workspaces\/(ws_[^/?]+)/.exec(pathname)?.[1];
  const open = new URLSearchParams(search).get("conversation") ?? undefined;
  const talk = world.talks.find((t) => t.id === open);
  const starting = pathname === NEW;
  const here = starting ? draft.ws : page;

  // The front page starts from nowhere, except right after a conversation.
  const last = useRef<string>();
  useEffect(() => {
    if (talk) last.current = talk.ws;
    if (pathname === "/workspaces") setDraft({ from: last.current });
    else if (page && !open) setDraft({ ws: page, by: "place" });
    setPanel(undefined);
  }, [pathname, open]);
  const focusField = () => later(60, () => { if (!phone) main.current?.querySelector<HTMLElement>("[data-testid=message-input]")?.focus(); });
  const begin = (d: Draft, say = "") => { navigate(NEW); setDraft(d); setText(say); focusField(); };
  const start = (say = "") => {
    if (v === SEES && world.workspaces.length > 1) {
      if (here) return begin({ ws: here, by: "place" }, say);
      setText(say);
      return setPanel("start");
    }
    begin({ from: talk?.ws ?? (page && !open ? page : undefined) }, say);
  };
  const act: Actions = {
    plus: () => start(),
    startIn: (ws) => begin({ ws, by: "press" }),
    browser: () => setNote("Tuotteessa tästä aukeaa palvelimen selain."),
    say: setNote,
    panel: setPanel,
    makeHome: (ws) => { setWorld((x) => ({ ...x, home: ws, homeBy: "me" })); setNote(`Uudet keskustelut alkavat nyt työtilasta ${nameOf(ws)}.`); },
  };
  // The lab's sample message: written where the person would write it.
  const filled = useRef(fill.n);
  useEffect(() => {
    if (fill.n === filled.current) return;
    filled.current = fill.n;
    if (starting || (field && !open && (pathname === "/workspaces" || page))) { setText(fill.text); focusField(); }
    else if (plus) start(fill.text);
    else { navigate("/workspaces"); setText(fill.text); focusField(); }
  }, [fill.n]);

  const answerTo = (t: Talk, x: World) => {
    if (t.moved) return "Lisäsin joulun aukioloajat yhteystietosivulle. Sivu odottaa julkaisua, ja teen sen, kun sanot.";
    // What the agent would find by looking around: the match elsewhere.
    const reading = read(t.messages[0].text, placesOf(x).filter((p) => p.id !== t.ws));
    const other = reading.kind === "sure" ? nameOf(reading.id) : undefined;
    return other && (v === HOME || nameOf(t.ws) === "yhteinen") ? `Tämä kuuluu työtilaan \`${other}\`. Luin sen ohjeet ja teen työn siellä.` : `Selvä. Katson ensin, mitä työtilassa \`${nameOf(t.ws)}\` on, ja kerron sitten, miten etenen.`;
  };
  const answer = (id: string, ms = 1600) => later(ms, () => setWorld((x) => ({
    ...x, trouble: {}, talks: x.talks.map((t) => t.id === id ? { ...t, waits: false, state: "reply", messages: [...t.messages, { who: "agent", text: answerTo(t, x) }] } : t),
  })));
  const send = (ws: string, said: string) => {
    if (!said) return;
    const id = `t${Date.now()}`;
    const waits = world.trouble[ws] === "fetching";
    setWorld((x) => ({ ...x, talks: [{ id, ws, title: said.slice(0, 48), state: "working", minutes: 0, waits, messages: [{ who: "me", text: said }] }, ...x.talks] }));
    setText("");
    navigate(hrefOf({ id, ws }));
    answer(id, waits ? 4000 : 1600);
  };
  const reply = (id: string, said: string) => {
    setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === id ? { ...t, state: "working", minutes: 0, moved: undefined, wrong: undefined, messages: [...t.messages, { who: "me", text: said }] } : t)) }));
    setText("");
    answer(id);
  };
  // Moving is a new conversation in the right place with the same words. The
  // agent there reads that place's instructions and skills from the start.
  const move = (to: string) => {
    if (!talk || to === talk.ws) return setPanel(undefined);
    setBefore({ world, href: hrefOf(talk), id: talk.id });
    const id = `s${Date.now()}`;
    const file = /`([\w-]+\.md)`/.exec(talk.messages.at(-1)?.text ?? "")?.[1];
    setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === talk.id ? { ...t, id, ws: to, state: "working", minutes: 0, wrong: undefined, moved: { from: t.ws, file }, messages: [t.messages[0]] } : t)) }));
    navigate(hrefOf({ id, ws: to }));
    answer(id, 2200);
  };
  const undo = before ? () => { timers.current.forEach(clearTimeout); setWorld(before.world); navigate(before.href); setBefore(undefined); } : undefined;
  const pick = (id: string) => {
    const kind = panel;
    setPanel(undefined);
    if (kind === "move") return move(id);
    if (kind === "start") return begin({ ws: id, by: "press" }, text);
    setDraft({ ...draft, ws: id, by: "press" });
    focusField();
  };
  const archive = (id: string) => setWorld((x) => ({ ...x, talks: x.talks.filter((t) => t.id !== id) }));

  const startField = (onPage: boolean) => <StartField v={v} world={world} text={text} setText={setText} draft={draft} setDraft={setDraft} act={act} begin={send} phone={phone} page={onPage} />;
  const view = pathname === "/workspaces/new"
    ? <NewWorkspace onCreate={(name) => { setWorld((x) => ({ ...x, workspaces: [...x.workspaces.filter((w) => w.name !== name), space(name)] })); navigate(`/workspaces/ws_${name}`); }} />
    : PAGES[pathname]
      ? <div className="ah-home"><header className="ah-home-head"><div><h1>{PAGES[pathname][0]}</h1><p>{PAGES[pathname][1]}</p></div></header></div>
      : starting
        ? <NewTalk v={v} world={world} draft={draft} act={act} field={startField(false)} />
        : talk
          ? <Conversation key={talk.id} v={v} world={world} talk={talk} text={text} setText={setText} reply={reply} act={act} move={move} stay={() => setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === talk.id ? { ...t, wrong: undefined } : t)) }))} undo={undo} />
          : page
            ? <WorkspaceView v={v} world={world} id={page} act={act} archive={archive} field={field ? startField(true) : null} />
            : <Home v={v} world={world} act={act} archive={archive} field={field ? startField(true) : null} />;
  const heading = starting ? "Uusi keskustelu" : talk ? talk.title : page ? nameOf(page) : pathname === "/workspaces/new" ? "Uusi työtila" : PAGES[pathname]?.[0] ?? "Etusivu";
  const talking = starting || !!talk;
  const button = plus && !starting ? (
    <ControlButton id="uusi" size="row" variant="primary" presentation="icon" className="fl-phone-plus" aria-label={v === SEES && here ? `Uusi keskustelu, ${nameOf(here)}` : "Uusi keskustelu"} onPress={act.plus}><Icon name="plus" /></ControlButton>
  ) : null;
  return (
    <div className="fl-scene" ref={main} data-phone={phone || undefined} data-plus={button ? "" : undefined}>
      <AppShell
        modeBar={<ExplainMode />} mobileTitle={heading} navigationBadge={world.talks.filter((t) => t.state === "reply" || t.state === "question").length}
        bell={phone && !talking ? button ?? undefined : undefined}
        rail={<Rail v={v} world={world} phone={phone} plus={plus} here={here} act={act} archive={archive} />}
        main={<div className="ah-state">{talking ? view : <div className="fl-page">{view}</div>}</div>}
      />
      {phone && talking ? button : null}
      {panel ? <Panel world={world} kind={panel} current={talk?.ws} onPick={pick} onClose={() => setPanel(undefined)} /> : null}
      {note ? <p className="fl-note" role="status">{note}</p> : null}
    </div>
  );
}

/* ---------- The page ---------- */

const small = window.innerWidth <= 800;
const query = new URLSearchParams(window.location.search);
const setup = { m: Math.min(6, Math.max(0, Number(query.get("m") ?? 1) - 1)), mode: (query.get("k") ?? "plus") as Mode, trouble: "fetching" as Trouble, phone: false };
const startOf = (m: number, v: number) => (m === 3 ? "/workspaces/ws_kotisivu?conversation=yhteys" : m === 4 ? `/workspaces/${v === HOME ? "ws_muistiinpanot" : "ws_talous"}?conversation=vaara` : "/workspaces");

function App({ v }: { v: number }) {
  const [s, setS] = useState({ ...setup, run: 0 });
  const [fill, setFill] = useState({ text: "", n: 0 });
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const lab = useRef<HTMLDivElement>(null);
  const change = (next: Partial<typeof setup>) => {
    Object.assign(setup, next);
    if (next.phone !== undefined) phonePreview(next.phone);
    setS((x) => ({ ...x, ...next, run: x.run + 1 }));
  };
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
        <div className="lab-row" role="group" aria-label="Millä keskustelu alkaa">
          {modes.map(([id, label]) => <button key={id} id={`k-${id}`} type="button" aria-pressed={s.mode === id} onClick={() => change({ mode: id })}>{label}</button>)}
        </div>
        <div className="lab-row">
          {small ? null : <button id="puhelin" type="button" aria-pressed={s.phone} onClick={() => change({ phone: !s.phone })}>Puhelin</button>}
          <button id="teema" type="button" aria-pressed={theme === "dark"} onClick={() => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; setTheme(t); }}>Yö</button>
        </div>
        <p className="lab-task">{now.task}</p>
        <div className="lab-row">
          {s.m === 5 ? (["fetching", "missing"] as const).map((t) => <button key={t} id={t === "missing" ? "ei-loydy" : "haetaan"} type="button" aria-pressed={s.trouble === t} onClick={() => change({ trouble: t })}>{t === "missing" ? "Ei löydy" : "Haetaan"}</button>) : null}
          {now.samples.length ? <span className="lab-say">Kirjoita puolestani:</span> : null}
          {now.samples.map(([label, text], i) => <button key={label} id={`n-${i + 1}`} type="button" title={text} onClick={() => setFill((x) => ({ text, n: x.n + 1 }))}>{label}</button>)}
        </div>
      </div>
      <div className="fl-stage">
        <div className="fl-app" data-frame={s.phone ? "phone" : undefined}>
          <MemoryRouter key={`${s.m}-${s.mode}-${s.trouble}-${s.phone}-${s.run}`} initialEntries={[startOf(s.m, v)]}>
            <StatusBellProvider items={[]}><Scene v={v} m={s.m} mode={s.mode} trouble={s.trouble} fill={fill} /></StatusBellProvider>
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
  const talk = [...TALKS, ...team().talks, ...forty(false).talks].find((t) => t.id === id);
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
