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
import { workspaceIcons } from "../../../../web/src/app/workspaceIcons";
import { AccountShelf } from "../../../../web/src/components/Account";
import type { RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { AttachmentChips, splitAttachments } from "../../../../web/src/components/AttachmentChips";
import { ComposerModelPicker } from "../../../../web/src/components/ComposerModelPicker";
import { Composer, type ComposerSources } from "../../../../web/src/components/composer/Composer";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ExplainMode, useExplainMode } from "../../../../web/src/components/ExplainMode";
import { stop as stopExplain } from "../../../../web/src/components/explainModeState";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { type HomeConversation, HomeConversationGrid, homeSections, useCardArchiveAction } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { ABOUT, answerOf, first, forty, MODELS, modelOf, morning, nameOf, PLACES_MODEL, space, type Talk, titleOf, type Waiting, type World } from "./data";
import { dictation, heard } from "./host";
import { phonePreview } from "./phone";
import "./round.css";

// The front page's message field. Axis: what the front page is once one can
// write on it.
// 1 Sama kenttä: the conversation's composer, where a conversation has it.
// 2 Pelkkä rivi: write first, the place comes with the words, stay here.
// 3 Kirjoita tai etsi: the field and the list under it are one.

export const title = "Etusivun kenttä · mikä etusivu on, kun siihen voi kirjoittaa";
export const check = {
  ready: ".fl-app main",
  clicks: [
    ["#n-1", "[data-testid=send]", "#m-2", "#n-1", "[data-testid=send]", "#m-3", "#n-1", "#m-4", "#paikka", "#kaikki", "#paneeli-kirjanpito", "#w-12", "#w-0", "#m-6", "#n-1", "[data-testid=send]", "#m-1", "#a-fail", "#n-1", "[data-testid=send]", "#uudelleen"],
    ["#n-1", "#laheta-talous", "#m-2", "#n-1", "#laheta-kotisivu", "#m-3", "#n-1", "#m-4", "#n-1", "#kaikki-paikat", "#paneeli-kirjanpito", "#m-5", "#n-1", "#laheta-talous", "#n-2", "#laheta-talous", "#w-12", "#w-0", "#m-6", "#n-1", "[data-testid=send]", "#m-1", "#a-fail", "#n-1", "#laheta-talous", "#uudelleen"],
    ["#n-1", "#uusi-talous", "#m-2", "#n-2", "#avaa-yhteys", "#m-3", "#n-1", "#m-4", "#n-2", "#n-1", "#uusi-muualle", "#paneeli-kirjanpito", "#w-12", "#w-0", "#m-6", "#n-1", "[data-testid=send]", "#m-1", "#a-fail", "#n-1", "#uusi-talous", "#uudelleen"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const SAME = 0, LINE = 1, FINDS = 2;
const names = ["1 Sama kenttä", "2 Pelkkä rivi", "3 Kirjoita tai etsi"];
const lines = [
  "Keskustelun kenttä on etusivullakin alhaalla, samat painikkeet ja lisäksi työtila. Odottavat pysyvät paikallaan. Lähetys vie keskusteluun.",
  "Yksi rivi, ei muuta. Paikka kysytään vasta, kun on lähetettävää. Lähetyksen jälkeen jäät etusivulle, ja vastauskin tulee siihen.",
  "Sama kenttä aloittaa uuden ja löytää vanhan. Lista kapenee kirjoittaessa, ja kentän alla lukee aina, mitä Enter tekee.",
];

type Sample = [label: string, text: string];
const LEASE = "Vertaa näitä kahta vuokrasopimusta. Kerro, mitä uudessa on toisin kuin vanhassa, ja nosta esiin kohdat, joista kannattaa vielä neuvotella.\n\nKirjoita lopuksi kolme kysymystä vuokranantajalle. Pidä ne ystävällisinä, koska haluamme jäädä asuntoon.";
const FILES = "[vuokrasopimus-2024.pdf](/api/v1/attachments/11111111-1111-4111-8111-111111111111)\n[vuokrasopimus-2027.pdf](/api/v1/attachments/11111111-1111-4111-8111-111111111112)";
const moments: { short: string; task: string; samples: Sample[] }[] = [
  { short: "Aamu", task: "Neljä työtilaa, kolme keskustelua odottaa sinua.", samples: [["Uusi asia", "Lisää joulukuun sähkölasku taulukkoon"], ["Nimi viestissä", "Lisää kotisivulle joulun aukioloajat"], ["Yksi sana", "sähkö"]] },
  { short: "Pikkuasia väliin", task: "Luet keskustelua, ja mieleen tulee jotain pientä. Kenttä on etusivulla.", samples: [["Pikkuasia", "Montako grammaa on desilitra vehnäjauhoja?"], ["Takaisin sanalla", "yhteys"]] },
  { short: "Pitkä pyyntö", task: "Pidempi viesti ja kaksi liitettä.", samples: [["Pyyntö ja liitteet", `${LEASE}\n${FILES}`]] },
  { short: "40 työtilaa", task: "Neljäkymmentä työtilaa. Tiedät itse, mikä niistä on oikea.", samples: [["Uusi asia", "Mitkä tositteet puuttuvat marraskuulta?"], ["Yksi sana", "kirjan"], ["Nimi viestissä", "Kysy tarjous kesamokki-keittiöstä"]] },
  { short: "Kaksi peräkkäin", task: "Kaksi asiaa mielessä. Lähetä ensimmäinen ja heti toinen.", samples: [["Ensimmäinen", "Lisää muistiin: varaa parturi ennen joulua"], ["Toinen", "Milloin ensimmäinen lautta lähtee kesäkuussa?"]] },
  { short: "Ensikerta", task: "Yksi työtila, ei yhtään keskustelua.", samples: [["Ensimmäinen viesti", "Kerro, mitä kaikkea voit tehdä."]] },
];
type Starts = "ok" | "slow" | "fail";
const HOME = "/workspaces";
const hrefOf = (t: Pick<Talk, "id" | "ws">) => `/workspaces/${t.ws}?conversation=${t.id}`;
const narrowScreen = () => window.matchMedia("(max-width: 800px)").matches;

function usePhone() {
  const [phone, setPhone] = useState(narrowScreen);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 800px)");
    const change = () => setPhone(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return phone;
}

/* ---------- The world as production's models ---------- */

const yours = (t: Talk) => t.state === "reply" || t.state === "question";
const activityOf = (t: Talk) => (t.state === "working" ? "working" : t.state === "quiet" ? "idle" : "waiting");
const labelOf = (t: Talk) => t.start === "starting" ? "Käynnistyy" : t.start === "failed" ? "Ei käynnistynyt" : ({ reply: "Uusi vastaus", question: "Kysyy sinulta", working: "Työskentelee", quiet: "Valmis" })[t.state];
const ageOf = (t: Talk) => t.minutes < 1 ? "nyt" : t.minutes < 60 ? `${t.minutes} min` : t.minutes < 1440 ? `${Math.floor(t.minutes / 60)} t` : `${Math.floor(t.minutes / 1440)} pv`;
const homeModel = (t: Talk): HomeConversation => ({
  id: t.id, workspaceId: t.ws, workspace: nameOf(t.ws), href: hrefOf(t), title: t.title, browserSession: true, history: "readable",
  process: t.state === "quiet" ? "confirmed_exited" : "observed", attention: t.state === "reply" ? "new" : "seen", pendingQuestion: t.state === "question",
  status: { activity: activityOf(t), label: labelOf(t), yourTurn: yours(t), newReply: t.state === "reply", runActive: t.state === "working" } as HomeConversation["status"],
});

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Workspaces by their newest conversation: read from what exists, so the
 * list of places used lately needs no store of its own. */
const recents = (world: World) => {
  const age = (id: string) => Math.min(...world.talks.filter((t) => t.ws === id).map((t) => t.minutes), 1e9);
  return world.workspaces.map((w) => w.workspace_id).sort((a, b) => age(a) - age(b));
};
/** The places a message may go to, in the order they are offered. Only a
 * whole workspace name in the message, or the person's own press, lifts a
 * place to the front, so the order never rests on a guess. */
const offered = (world: World, text: string, pressed?: string) => {
  const said = fold(text).split(/[^a-z0-9]+/);
  const named = (id: string) => nameOf(id).length > 3 && said.some((w) => w.startsWith(fold(nameOf(id))));
  const all = recents(world);
  const rank = (id: string) => (id === pressed ? 0 : named(id) ? 1 : 2);
  return all.map((id, i) => ({ id, i, r: rank(id) })).sort((a, b) => a.r - b.r || a.i - b.i).map(({ id, r }) => ({ id, named: r === 1, why: r === 0 ? "Valitsit tämän" : r === 1 ? "Nimi on viestissäsi" : ABOUT[nameOf(id)] ?? "" }));
};

/** The message that has not been sent from the front page. */
type Draft = { text: string; ws?: string; model?: string };
type Act = {
  send: (ws: string, text: string) => void;
  carry: (id: string, text: string) => void;
  go: (href: string) => void;
  startIn: (ws: string) => void;
  browser: () => void;
  say: (text: string) => void;
  panel: () => void;
  retry: (id: string) => void;
  restore: (id: string) => void;
  archive: (id: string) => void;
};
const EXAMPLE = "Esimerkiksi: tee kuukauden laskuista yhteenveto";
type FieldProps = { fresh?: boolean; world: World; draft: Draft; setDraft: (d: Partial<Draft>) => void; act: Act; phone: boolean };

const Name = ({ id }: { id: string }) => <span className="ws-name">{nameOf(id)}</span>;
const PlaceIcon = ({ world, id, size = "s" }: { world: World; id: string; size?: "s" | "m" | "l" }) => {
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const icon = icons.get(id);
  return icon ? <WorkspaceIcon icon={icon} size={size} /> : null;
};

/* ---------- The list of places ---------- */

function Panel({ v, world, onPick, onClose }: { v: number; world: World; onPick: (id: string) => void; onClose: () => void }) {
  const all = recents(world);
  const [open, setOpen] = useState(all.length <= 5 || v !== SAME);
  const [filter, setFilter] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const long = open && all.length > 5;
  useEffect(() => { root.current?.querySelector<HTMLElement>(long ? "input" : ".ws-row")?.focus(); }, [long]);
  const shown = open ? all.filter((id) => fold(`${nameOf(id)} ${ABOUT[nameOf(id)] ?? ""}`).includes(fold(filter.trim()))) : all.slice(0, 4);
  const heading = v === SAME ? "Missä keskustelu alkaa?" : "Lähetä työtilaan";
  const step = (e: KeyboardEvent<HTMLElement>) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>("input, button")];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Tab") { e.preventDefault(); items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus(); }
    if (by && items[at + by]) { e.preventDefault(); items[at + by].focus(); }
  };
  return (
    <>
      <div className="ws-veil" onPointerDown={onClose} />
      <div ref={root} className="ws-panel" role="dialog" aria-modal="true" aria-label={heading} data-at={v === SAME ? "low" : "high"}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.stopPropagation(); onClose(); }
          if (!long && /^[1-9]$/.test(e.key) && shown[Number(e.key) - 1]) onPick(shown[Number(e.key) - 1]);
          if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT" && shown[0]) { e.preventDefault(); onPick(shown[0]); }
          step(e);
        }}>
        <h2>{heading}</h2>
        {long ? <input id="hae-tyotila" aria-label="Hae työtilaa" placeholder="Kirjoita nimi" value={filter} onChange={(e) => setFilter(e.target.value)} /> : <span hidden />}
        <div className="ws-rows">
          {shown.map((id, i) => (
            <button key={id} id={`paneeli-${nameOf(id)}`} type="button" className="ws-row" onClick={() => onPick(id)}>
              <PlaceIcon world={world} id={id} size="m" /><Name id={id} /><small>{ABOUT[nameOf(id)] ?? "Ei aloitussivua"}</small>
              {long ? null : <kbd aria-hidden="true">{i + 1}</kbd>}
            </button>
          ))}
          {shown.length ? null : <p className="sf-none">Tällä nimellä ei ole työtilaa.</p>}
          {open ? null : <button id="kaikki" type="button" className="ws-row ws-more" onClick={() => setOpen(true)}>Kaikki {all.length} työtilaa…</button>}
        </div>
      </div>
    </>
  );
}

/* ---------- The composer's parts ---------- */

const speech = { onOpenSettings: noop, deps: dictation };

function ModelPill({ value, own, open, onPick }: { value: string; own: boolean; open?: boolean; onPick: (id: string) => void }) {
  const models = open ? [PLACES_MODEL, ...MODELS] : MODELS;
  return (
    <ComposerModelPicker model={value} models={models} thinking={value === PLACES_MODEL.id ? "off" : "medium"}>
      {(close) => (
        <div className="sf-models" role="group" aria-label="Malli">
          {models.map((m) => (
            <button key={m.id} type="button" aria-pressed={m.id === value} onClick={() => { onPick(m.id); close(); }}>
              <span>{m.name}</span>{m.id === value && !own && !open ? <small>työtilan oletus</small> : null}
            </button>
          ))}
        </div>
      )}
    </ComposerModelPicker>
  );
}

const FILES_OF: Record<string, string[]> = {
  talous: ["sahkolaskut-2026.md", "joulukuu.md", "vakuutukset.md"], kotisivu: ["index.html", "yhteystiedot.html", "kuvat/"], pyoraretki: ["reitti-a.md", "reitti-b.md", "pakkauslista.md"],
};
const sourcesOf = (ws: string): ComposerSources => ({
  workspaceName: nameOf(ws),
  commands: async () => ({
    answered_by: "helper",
    commands: [
      ...(nameOf(ws) === "kotisivu" ? [{ name: "skill:julkaise", description: "Julkaise kotisivu tarkistuksen jälkeen", source: "skill", scope: "project", terminal_only: false }] : []),
      { name: "skill:tiivista", description: "Tee pitkästä tekstistä lyhyt", source: "skill", scope: "user", terminal_only: false },
      { name: "skill:oikolue", description: "Tarkista teksti ja ehdota korjaukset", source: "skill", scope: "user", terminal_only: false },
    ] as never,
  }),
  files: async (query) => {
    const files = [...(FILES_OF[nameOf(ws)] ?? ["muistio.md"]), "AGENTS.md"].filter((f) => f.includes(query.toLowerCase())).map((path) => ({ path }));
    return { files, matched: files.length, truncated: false };
  },
});

const fieldIn = (root: HTMLElement | null) => root?.querySelector<HTMLTextAreaElement>("[data-testid=message-input]");
/** The field takes the focus when the page opens, with the caret after a
 * message left unfinished; a phone waits for a press, since its keyboard
 * would cover what is waiting. */
function useFieldFocus(root: { current: HTMLElement | null }, phone: boolean) {
  useEffect(() => {
    if (phone) return;
    const timer = window.setTimeout(() => {
      const field = fieldIn(root.current);
      field?.focus({ preventScroll: true });
      field?.setSelectionRange(field.value.length, field.value.length);
    }, 40);
    return () => clearTimeout(timer);
  }, [phone, root]);
}

/* ---------- 1 Sama kenttä ---------- */

function SameField({ world, draft, setDraft, act, phone, fresh }: FieldProps) {
  const root = useRef<HTMLDivElement>(null);
  useFieldFocus(root, phone);
  const only = world.workspaces.length === 1;
  const ws = draft.ws ?? recents(world)[0];
  const sources = useMemo(() => sourcesOf(ws), [ws]);
  // A workspace named in the message is offered, never taken by itself.
  const named = draft.ws ? undefined : offered(world, draft.text).find((p) => p.named && p.id !== ws)?.id;
  return (
    <div ref={root} className="sf-same">
      <Composer
        value={draft.text} onChange={(text) => setDraft({ text })} activity="idle" selectedWorkingMode="steer" onModeChange={noop} csrf="esimerkki" speech={speech} sources={sources}
        idlePlaceholder={fresh ? EXAMPLE : phone ? "Aloita uusi keskustelu" : "Aloita uusi keskustelu: kerro, mitä haluat tehdä"}
        beforeField={only ? null : (
          <div className="sf-place-row"><button id="paikka" type="button" className="sf-place" aria-label={`Uusi keskustelu työtilaan ${nameOf(ws)}, vaihda`} onClick={act.panel}>
            <span className="sf-place-lead">Uusi keskustelu työtilaan</span><PlaceIcon world={world} id={ws} /><Name id={ws} /><Icon name="down" />
          </button>{named ? <button id="vaihda-nimettyyn" type="button" className="ws-btn" onClick={() => { setDraft({ ws: named }); fieldIn(root.current)?.focus(); }}><span>Vaihda: <Name id={named} /></span></button> : null}</div>
        )}
        modelPicker={<ModelPill value={draft.model ?? modelOf(ws)} own={!!draft.model} onPick={(model) => setDraft({ model })} />}
        onSendNow={(raw) => act.send(ws, raw ?? draft.text)} onSteer={noop} onFollowUp={noop}
      />
    </div>
  );
}

/* ---------- 2 Pelkkä rivi ---------- */

function LineField({ world, draft, setDraft, act, phone, fresh }: FieldProps) {
  const root = useRef<HTMLDivElement>(null);
  useFieldFocus(root, phone);
  const only = world.workspaces.length === 1;
  const ready = !!draft.text.trim();
  const near = offered(world, draft.text, draft.ws).slice(0, 4);
  const send = (raw?: string) => {
    const text = raw ?? draft.text;
    if (!text.trim()) return;
    if (only) return act.send(world.workspaces[0].workspace_id, text);
    // Nothing goes anywhere before a place is pressed: the places get the focus.
    setDraft({ text });
    window.setTimeout(() => root.current?.querySelector<HTMLElement>(".sf-to button")?.focus(), 30);
  };
  return (
    <div ref={root} className="sf-line" data-empty={ready ? undefined : ""} data-only={only || undefined}>
      <Composer
        value={draft.text} onChange={(text) => setDraft({ text })} activity="idle" selectedWorkingMode="steer" onModeChange={noop} csrf="esimerkki" speech={speech}
        idlePlaceholder={fresh ? EXAMPLE : draft.ws && !only ? `Mitä haluat tehdä työtilassa ${nameOf(draft.ws)}?` : "Mitä haluat tehdä?"}
        modelPicker={<ModelPill open={!only} value={draft.model ?? (only ? modelOf() : PLACES_MODEL.id)} own={!!draft.model} onPick={(id) => setDraft({ model: id === PLACES_MODEL.id ? undefined : id })} />}
        onSendNow={send} onSteer={noop} onFollowUp={noop}
      />
      {ready && !only ? (
        <div className="sf-to" role="group" aria-label="Lähetä työtilaan" onKeyDown={(e) => {
          const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button")];
          const at = all.indexOf(document.activeElement as HTMLElement);
          const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
          if (by) { e.preventDefault(); all[at + by]?.focus(); }
          if (e.key === "Escape") fieldIn(root.current)?.focus();
          if (/^[1-4]$/.test(e.key) && near[Number(e.key) - 1]) act.send(near[Number(e.key) - 1].id, draft.text);
        }}>
          <p>Lähetä työtilaan{phone ? "" : <span> · Enter vie tänne, toinen Enter lähettää ensimmäiseen</span>}</p>
          <div>
            {near.map(({ id }, i) => (
              <button key={id} id={`laheta-${nameOf(id)}`} type="button" className="ws-btn sf-go" onClick={() => act.send(id, draft.text)}>
                <PlaceIcon world={world} id={id} /><Name id={id} />{phone ? <Icon name="up" /> : <kbd aria-hidden="true">{i + 1}</kbd>}
              </button>
            ))}
            {world.workspaces.length > 4 ? <button id="kaikki-paikat" type="button" className="ws-btn" onClick={act.panel}>Kaikki {world.workspaces.length}…</button> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** What was sent from here, newest first, until the person leaves the page. */
function Sent({ world, ids, act }: { world: World; ids: string[]; act: Act }) {
  const talks = ids.map((id) => world.talks.find((t) => t.id === id)).filter((t): t is Talk => !!t);
  if (!talks.length) return null;
  return (
    <section className="sf-sent" aria-label="Juuri lähetetyt" aria-live="polite">
      <h2>Juuri lähetetyt</h2>
      {talks.map((t) => {
        const last = t.messages.at(-1);
        return (
          <article key={t.id} data-failed={t.start === "failed" || undefined}>
            <HabitatMark state={t.start === "failed" ? "error" : yours(t) ? "waiting" : "working"} size={16} />
            <div>
              <LinkRow kind="inline" href={hrefOf(t)}>{t.title}</LinkRow>
              <p className="sf-meta"><Name id={t.ws} /> · {labelOf(t)}</p>
              {t.start === "failed" ? <p>Agentti ei käynnistynyt. Viestisi on tallessa.</p> : last?.who === "agent" ? <Markdown text={last.text} /> : null}
            </div>
            <span className="sf-acts">
              {t.start === "failed" ? <><button id="uudelleen" type="button" className="ws-btn" onClick={() => act.retry(t.id)}>Yritä uudelleen</button><button id="takaisin" type="button" className="ws-btn" onClick={() => act.restore(t.id)}>Takaisin kenttään</button></>
                : <button type="button" className="ws-btn" onClick={() => act.go(hrefOf(t))}>{yours(t) ? "Jatka" : "Avaa"}</button>}
            </span>
          </article>
        );
      })}
    </section>
  );
}

/* ---------- 3 Kirjoita tai etsi ---------- */

type Row = { key: string; htmlId: string; group: string; talk?: Talk; ws?: string; line?: string; does: ReactNode; opens: boolean; run: (text: string) => void };

/** Every row is something Enter can do, and each says what it is. */
function rowsOf({ world, draft, act }: FieldProps, typed: boolean, raw: string): Row[] {
  const { text, attachments } = splitAttachments(raw);
  const said = fold(text).split(/\s+/).filter(Boolean);
  const open = (t: Talk, group: string): Row => ({ key: `t-${t.id}`, htmlId: `avaa-${t.id}`, group, talk: t, does: <>avaa keskustelun <b>{t.title}</b></>, opens: true, run: () => act.go(hrefOf(t)) });
  const enter = (id: string, group: string): Row => ({ key: `w-${id}`, htmlId: `tila-${nameOf(id)}`, group, ws: id, line: ABOUT[nameOf(id)] ?? "", does: <>avaa työtilan <Name id={id} /></>, opens: true, run: () => act.go(`/workspaces/${id}`) });
  const every: Row = { key: "every", htmlId: "kaikki-tilat", group: "Työtilat", line: `Kaikki ${world.workspaces.length} työtilaa…`, does: "näyttää kaikki työtilat", opens: true, run: act.panel };
  if (!typed || (!said.length && !attachments.length))
    return [
      ...world.talks.filter(yours).sort((a, b) => a.minutes - b.minutes).map((t) => open(t, "Sinun vuorosi")),
      ...world.talks.filter((t) => t.state === "working").map((t) => open(t, "Käynnissä")),
      ...recents(world).slice(0, 6).map((id) => enter(id, "Työtilat")),
      ...(world.workspaces.length > 6 ? [{ ...every, run: () => act.say("Kirjoita työtilan nimi kenttään, niin se löytyy.") }] : []),
    ];
  // A search is a few words that all stand in one name. Anything longer, or
  // with a file, is a message. The rule is the same every time.
  const has = (s: string) => said.every((w) => fold(s).includes(w));
  const search = said.length <= 3 && !attachments.length;
  const talks = search ? world.talks.filter((t) => has(`${t.title} ${nameOf(t.ws)}`)).sort((a, b) => Number(yours(b)) - Number(yours(a)) || a.minutes - b.minutes).slice(0, 5) : [];
  const spaces = search ? recents(world).filter((id) => has(nameOf(id))).slice(0, 4) : [];
  const only = world.workspaces.length === 1;
  const fresh: Row[] = offered(world, text, draft.ws).slice(0, 4).map(({ id, why }) => ({
    key: `n-${id}`, htmlId: `uusi-${nameOf(id)}`, group: "Uusi keskustelu tällä viestillä", ws: id, line: why, does: only ? "aloittaa uuden keskustelun" : <>aloittaa uuden keskustelun työtilassa <Name id={id} /></>, opens: false, run: (t) => act.send(id, t),
  }));
  if (world.workspaces.length > 4) fresh.push({ ...every, key: "more", htmlId: "uusi-muualle", group: fresh[0].group, line: `Muualle: kaikki ${world.workspaces.length} työtilaa…`, does: "näyttää kaikki työtilat, joihin viestin voi lähettää" });
  const root = (w: string) => w.slice(0, 6);
  const near = search ? [] : world.talks.filter((t) => fold(t.title).split(/[^a-z0-9]+/).some((w) => w.length > 5 && said.some((s) => s.length > 5 && root(s) === root(w)))).slice(0, 2);
  return [
    ...talks.map((t) => open(t, "Löytyi")),
    ...spaces.map((id) => enter(id, "Löytyi")),
    ...fresh,
    ...near.map((t): Row => ({ key: `c-${t.id}`, htmlId: `jatka-${t.id}`, group: "Tai jatka vanhaa", talk: t, does: <>vie viestin keskusteluun <b>{t.title}</b>. Se ei vielä lähde.</>, opens: true, run: (x) => act.carry(t.id, x) })),
  ];
}

function FindField(props: FieldProps & { children?: ReactNode }) {
  const { world, draft, setDraft, phone, fresh, children } = props;
  const root = useRef<HTMLDivElement>(null);
  useFieldFocus(root, phone);
  // A message left unfinished stays in the field but does not hide what
  // waits, until the person goes on with it.
  const [typed, setTyped] = useState(false);
  const seen = useRef(draft.text);
  useEffect(() => { if (draft.text !== seen.current) { seen.current = draft.text; setTyped(true); setSel(0); } }, [draft.text]);
  const [sel, setSel] = useState(0);
  const writing = typed && !!draft.text.trim();
  const rows = rowsOf(props, typed, draft.text);
  const at = writing ? Math.min(sel, rows.length - 1) : sel - 1;
  const now = rows[at];
  useEffect(() => {
    const field = fieldIn(root.current);
    if (!field) return;
    if (now) field.setAttribute("aria-activedescendant", now.htmlId); else field.removeAttribute("aria-activedescendant");
    if (now && sel > 0) root.current?.querySelector(`#${CSS.escape(now.htmlId)}`)?.scrollIntoView({ block: "nearest" });
  }, [now?.htmlId]);
  const enter = (raw?: string) => {
    // Dictated words are shown with their destination before they go, and a
    // message from earlier likewise.
    if ((raw !== undefined && raw !== draft.text) || !typed) { if (raw !== undefined) setDraft({ text: raw }); setTyped(true); setSel(0); return; }
    now?.run(draft.text);
  };
  const keys = (e: KeyboardEvent) => {
    const field = e.target as HTMLTextAreaElement;
    if (field.tagName !== "TEXTAREA" || e.nativeEvent.isComposing) return;
    const move = (by: number) => { e.preventDefault(); e.stopPropagation(); setSel((s) => Math.max(0, Math.min(rows.length - (writing ? 1 : 0), s + by))); };
    if (e.key === "ArrowDown" && field.selectionStart === field.value.length) move(1);
    else if (e.key === "ArrowUp" && sel > 0) move(-1);
    else if (e.key === "Escape" && draft.text) { e.stopPropagation(); if (typed) { setTyped(false); setSel(0); } }
    else if (e.key === "Enter" && !draft.text.trim() && now) { e.preventDefault(); e.stopPropagation(); now.run(""); }
  };
  const groups = [...new Set(rows.map((r) => r.group))];
  const only = world.workspaces.length === 1;
  const hint = now ? <>{phone ? <Icon name={now.opens ? "forward" : "up"} /> : <kbd>Enter</kbd>}<span>{now.does}</span></>
    : draft.text.trim() ? <span>Viesti jäi kesken. Jatka kirjoittamista tai avaa jokin alta.</span>
      : phone ? null : <span>Kirjoita uusi asia, tai etsi vanha parilla sanalla. Nuoli alas valitsee listasta.</span>;
  return (
    <div ref={root} className="sf-find" onKeyDownCapture={keys} data-opens={now?.opens || undefined}>
      <div className="sf-find-top">
        <Composer
          value={draft.text} onChange={(text) => setDraft({ text })} activity="idle" selectedWorkingMode="steer" onModeChange={noop} csrf="esimerkki" speech={speech}
          idlePlaceholder={fresh ? EXAMPLE : "Kirjoita uusi asia tai etsi vanha"} onSendNow={enter} onSteer={noop} onFollowUp={noop}
        />
        {hint && !(fresh && !writing) ? <p className="sf-enter" role="status">{hint}</p> : null}
      </div>
      {fresh || (only && writing && !rows.some((r) => r.talk)) ? null : (
        <div className="sf-list" role="listbox" aria-label="Keskustelut ja työtilat">
          {groups.map((g) => (
            <div key={g} role="group" aria-label={g} data-group={g}>
              <h2>{g}</h2>
              {rows.filter((r) => r.group === g).map((r) => (
                <button key={r.key} id={r.htmlId} type="button" role="option" aria-selected={r === now} className="sf-row" onClick={() => r.run(draft.text)}>
                  {r.talk ? (
                    <>
                      <HabitatMark state={yours(r.talk) ? "waiting" : r.talk.state === "working" ? "working" : "unknown"} size={16} />
                      <span className="sf-row-main"><b>{r.talk.title}</b>{yours(r.talk) && r.talk.next ? <small>{r.talk.next}</small> : null}</span>
                      <span className="sf-row-side"><Name id={r.talk.ws} /><small>{yours(r.talk) || r.talk.state === "working" ? `${labelOf(r.talk)} · ${ageOf(r.talk)}` : ageOf(r.talk)}</small></span>
                    </>
                  ) : r.ws ? (
                    <>
                      <PlaceIcon world={world} id={r.ws} size="m" />
                      <span className="sf-row-main"><b className="ws-name">{nameOf(r.ws)}</b>{r.line ? <small>{r.line}</small> : null}</span>
                      <span className="sf-row-side">{r.opens ? null : <small>Aloita täällä</small>}</span>
                    </>
                  ) : <span className="sf-row-main">{r.line}</span>}
                  {r === now && !phone ? <kbd aria-hidden="true">Enter</kbd> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {writing ? null : children}
    </div>
  );
}

/* ---------- The rail, as it is, without a way to start ---------- */

function Explain() {
  const mode = useExplainMode();
  return (
    <ControlButton data-explain-own="" size="row" variant="quiet" className="fl-explain" aria-pressed={mode.on} onPress={mode.toggle}>
      <Icon name="explain" /><span>{mode.on ? "Lopeta selitys" : "Selitä"}</span>
    </ControlButton>
  );
}
const AddWorkspace = ({ className = "" }: { className?: string }) => (
  <LinkRow href="/workspaces/new" data-testid="workspace-create" className={`fl-add ${className}`}>
    <Icon name="folderPlus" aria-hidden="true" /><span>Lisää työtila</span>
  </LinkRow>
);

function Rail({ world, phone, here, act }: { world: World; phone: boolean; here?: string; act: Act }) {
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
  const places = [page("home", "home-link", "Etusivu", HOME), shares, schedules, resources];
  const phoneRow = (p: RailPlace) => (
    <div className="ah-rail-home-row" key={p.id}>
      <LinkRow href={p.href ?? ""} data-testid={p.testId} kind="home" current={p.current} className="ah-rail-home ar-rail-link" aria-label={folding ? p.label : undefined}>
        <Icon name={p.id === "shares" ? "outputs" : p.id === "schedules" ? "clock" : "access"} /><span className="ah-rail-home-label">{p.label}</span>
      </LinkRow>
    </div>
  );
  const adaptive = !phone && !folding;
  const pages = (
    <>
      <div className="fl-pair" data-alone="">
        <ControlButton data-testid="browser-rail-row" size="row" variant="secondary" className="fl-pair-browser" aria-label="Oma selain" onPress={act.browser}>
          <Icon name="browser" /><span>Oma selain</span>
        </ControlButton>
      </div>
      {adaptive ? null : [shares, schedules, resources].map(phoneRow)}
    </>
  );
  const shelf = <AccountShelf profile={{ name: "Aino Lehto", email: "aino@example.org", avatar_url: "" }} onSettings={() => act.say("Tuotteessa tästä aukeavat asetukset.")} onLogout={() => act.say("Tuotteessa tästä kirjaudutaan ulos.")} />;
  const archive = { reason: () => "", run: (id: string, leave?: () => void) => { leave?.(); act.archive(id); } };
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => act.say("Haku toimii kuten nyt.") };
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={folding} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success"
      homeCurrent={pathname === HOME} filterValue={filter} resultSummary={String(world.workspaces.length)} listState="ready"
      adaptive={{ places, search: door, filter: world.workspaces.length > 8 }}
      pages={pages} search={adaptive || folding ? null : <SearchDoor {...door} />}
      onToggle={() => setCollapsed(!collapsed)} onFilter={setFilter} onRefresh={() => act.say("Lista on ajan tasalla.")}
      only={only && { name: only.name, href: `/workspaces/${only.workspace_id}`, current: here === only.workspace_id && !open, adding: pathname === "/workspaces/new" }}
      archived={<AddWorkspace className="fl-add-rail" />}
      sessionActions={folding ? shelf : <div className="fl-foot">{shelf}<Explain /></div>}
      now={!world.talks.length
        ? <section className="fl-quiet-start"><p>Keskustelusi tulevat tähän.</p></section>
        : <NowSections yours={rows("reply", "question")} running={rows("working")} collapsed={folding} workspaces={listed} card={card} archive={archive}
            quiet={<QuietSection rows={rows("quiet")} workspaces={listed} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} card={card} archive={archive} />} />}
    >
      {world.workspaces.filter((w) => w.name.includes(filter.toLowerCase())).map((w) => (
        <WorkspaceNavRow key={w.workspace_id} name={w.name} href={`/workspaces/${w.workspace_id}`} icon={icons.get(w.workspace_id)} selected={here === w.workspace_id && !open} />
      ))}
    </WorkspaceRail>
  );
}

/* ---------- Pages ---------- */

function Sections({ world, act, without }: { world: World; act: Act; without: string[] }) {
  const action = useCardArchiveAction(async (id) => { act.archive(id); return true; });
  const sections = homeSections(world.workspaces, world.talks.filter((t) => !without.includes(t.id)).map(homeModel));
  const resting = sections.filter((s) => !s.open.length);
  const start = (id: string) => <WorkspaceActions workspace={world.workspaces.find((w) => w.workspace_id === id) as never} onNew={act.startIn} />;
  return (
    <>
      {sections.filter((s) => s.open.length).map(({ workspace, open, done }) => (
        <section className="ah-home-section" key={workspace.workspace_id} aria-label={workspace.name}>
          <header className="ah-home-workspace-head">
            <LinkRow href={`/workspaces/${workspace.workspace_id}`} className="ah-home-name" data-testid={`workspace-${workspace.name}`}>{workspace.name}</LinkRow>
            <span className="ah-home-grow" />{done ? <span className="fl-done">{done} valmista</span> : null}{start(workspace.workspace_id)}
          </header>
          <HomeConversationGrid conversations={open} archiveAction={action} />
        </section>
      ))}
      {resting.length ? (
        <section aria-label="Ei avointa työtä" data-testid="empty-workspaces">
          <h2>Ei avointa työtä</h2>
          <div className="ah-home-quiet">
            {resting.map(({ workspace, done }) => (
              <div className="ah-home-row" key={workspace.workspace_id}>
                <LinkRow className="ah-home-name" href={`/workspaces/${workspace.workspace_id}`} data-testid={`workspace-${workspace.name}`}>{workspace.name}</LinkRow>
                <span className="ah-home-grow" />{done ? <span className="fl-done">{done} valmista</span> : null}{start(workspace.workspace_id)}
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <AddWorkspace />
    </>
  );
}

const Invite = ({ children }: { children: ReactNode }) => (
  <div className="ah-home sf-first">
    <h1>Mitä haluat tehdä?</h1>
    <p>Kirjoita se omin sanoin. Agentti tekee työn ja kysyy, jos jokin on epäselvää.</p>
    {children}
    <AddWorkspace />
  </div>
);

function Home({ v, sent, ...p }: FieldProps & { v: number; sent: string[] }) {
  const { world, act } = p;
  const began = useRef(!world.talks.length);
  if (world.talks.length && v !== LINE) began.current = false;
  const mine = world.talks.filter(yours).length;
  const busy = world.talks.filter((t) => t.state === "working").length;
  const facts = `${mine ? `${mine} odottaa sinua` : "Mikään ei odota sinua"} · ${busy} käynnissä`;
  if (v === SAME)
    return began.current ? <div className="fl-page"><Invite><SameField {...p} fresh /></Invite></div> : (
      <div className="sf-same-page">
        <div className="sf-same-scroll"><div className="ah-home"><header className="ah-home-head"><div><h1>Etusivu</h1><p>{facts}</p></div></header><Sections world={world} act={act} without={[]} /></div></div>
        <div className="ah-composer-stack"><div className="ah-composer-hold"><SameField {...p} /></div></div>
      </div>
    );
  if (v === LINE)
    return began.current ? <div className="fl-page"><Invite><LineField {...p} fresh /><Sent world={world} ids={sent} act={act} /></Invite></div> : (
      <div className="fl-page"><div className="ah-home">
        <div className="sf-line-top"><h1 className="ah-visually-hidden">Etusivu</h1><LineField {...p} /><Sent world={world} ids={sent} act={act} /></div>
        <Sections world={world} act={act} without={sent} />
      </div></div>
    );
  return began.current ? <div className="fl-page"><Invite><FindField {...p} fresh /></Invite></div> : (
    <div className="fl-page"><div className="ah-home"><h1 className="ah-visually-hidden">Etusivu</h1><FindField {...p} fresh={false}><AddWorkspace /></FindField></div></div>
  );
}

function WorkspaceView({ world, id, act }: { world: World; id: string; act: Act }) {
  const action = useCardArchiveAction(async (x) => { act.archive(x); return true; });
  const own = world.talks.filter((t) => t.ws === id);
  return (
    <div className="ah-home">
      <header className="ah-home-head">
        <div><h1 className="ah-home-name">{nameOf(id)}</h1><p>{ABOUT[nameOf(id)] ?? (own.length ? `${own.length} keskustelua` : "Ei vielä keskusteluja")}</p></div>
        <ControlButton data-testid="conversation-start" size="row" variant="primary" onPress={() => act.startIn(id)}><Icon name="plus" /><span>Uusi keskustelu</span></ControlButton>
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

function Conversation({ talk, text, setText, reply, act }: { talk: Talk; text: string; setText: (t: string) => void; reply: (id: string, text: string) => void; act: Act }) {
  const [details, setDetails] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const phone = usePhone();
  useFieldFocus(root, phone);
  const count = talk.messages.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows new messages.
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight }); }, [count]);
  const go = (raw?: string) => { const t = (raw ?? text).trim(); if (t) reply(talk.id, t); };
  const copied = () => act.say("Viesti kopioitiin.");
  const items = talk.messages.map((m, i) => {
    const { text: said, attachments } = splitAttachments(m.text);
    return {
      id: `m${i}`, kind: m.who === "me" ? "user" : "assistant",
      content: m.who === "me" ? <UserMessage sourceText={said} onCopy={copied}><Markdown text={said} /><AttachmentChips attachments={attachments} /></UserMessage> : <AssistantMessage sourceText={m.text} onCopy={copied}><Markdown text={m.text} /></AssistantMessage>,
    };
  });
  const start = talk.start === "starting" ? <div className="sf-start" role="status"><span className="ah-command-spinner" aria-hidden="true" /><p>Agentti käynnistyy työtilassa <Name id={talk.ws} />. Viestisi on tallessa ja lähtee, kun agentti on valmis.</p></div>
    : talk.start === "failed" ? (
      <div className="sf-start" role="alert" data-failed="">
        <Icon name="warning" /><p>Agentti ei käynnistynyt työtilassa <Name id={talk.ws} />. Viestisi on tallessa.</p>
        <span className="sf-acts"><button id="uudelleen" type="button" className="ws-btn" onClick={() => act.retry(talk.id)}>Yritä uudelleen</button><button id="takaisin" type="button" className="ws-btn" onClick={() => act.restore(talk.id)}>Takaisin etusivun kenttään</button></span>
      </div>
    ) : undefined;
  return (
    <div ref={root} className="sf-talk">
      <ConversationFrame>
        <AgentHeader title={talk.title} activityLabel={labelOf(talk)} activityKind={talk.state === "working" ? "working" : "neutral"} activityAnimated={talk.state === "working"}
          controlLabel="" workspaceLabel={nameOf(talk.ws)} workspaceHref={`/workspaces/${talk.ws}`} detailsExpanded={details} onToggleDetails={() => setDetails(!details)} detailsFacts={[{ label: "Työtila", value: nameOf(talk.ws) }]} />
        <ConversationStream label={talk.title} streamRef={feed}>
          <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
          {start}
        </ConversationStream>
        <div className="ah-composer-stack"><div className="ah-composer-hold">
          <Composer value={text} onChange={setText} activity={talk.state === "working" ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} csrf="esimerkki" speech={speech} onSendNow={go} onSteer={go} onFollowUp={go} />
        </div></div>
      </ConversationFrame>
    </div>
  );
}

/** A drawing of a phone's keyboard, so the preview shows what is left. */
const KEYS = ["qwertyuiopå", "asdfghjklöä", "zxcvbnm"];
const Keyboard = ({ onDone }: { onDone: () => void }) => (
  <div className="sf-kb" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
    <button type="button" onClick={onDone}>Valmis</button>
    <div aria-hidden="true">{KEYS.map((r) => <p key={r}>{[...r].map((k) => <i key={k}>{k}</i>)}</p>)}<p><i className="sf-kb-space">välilyönti</i></p></div>
  </div>
);

/* ---------- The scene ---------- */

const worldOf = (m: number, w: Waiting): World => (m === 5 ? first() : m === 3 ? forty(w) : morning(w));
let made = 0;
type Fill = { text: string; n: number; leave?: boolean };

function Scene({ v, m, waiting, starts, preview, fill }: { v: number; m: number; waiting: Waiting; starts: Starts; preview: boolean; fill: Fill }) {
  const [world, setWorld] = useState<World>(() => worldOf(m, waiting));
  const [draft, setDraftState] = useState<Draft>({ text: "" });
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<string[]>([]);
  const [panel, setPanel] = useState(false);
  const [note, setNote] = useState("");
  const [keyboard, setKeyboard] = useState(false);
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
  const page = /^\/workspaces\/(ws_[^/?]+)/.exec(pathname)?.[1];
  const open = new URLSearchParams(search).get("conversation") ?? undefined;
  const talk = world.talks.find((t) => t.id === open);
  const atHome = pathname === HOME;
  useEffect(() => { setPanel(false); if (!atHome) setSent([]); }, [atHome, pathname, open]);
  const setDraft = (d: Partial<Draft>) => setDraftState((x) => ({ ...x, ...d }));
  const focusField = () => later(60, () => { if (!phone) fieldIn(main.current)?.focus(); });
  const patch = (id: string, f: (t: Talk) => Talk) => setWorld((x) => ({ ...x, talks: x.talks.map((t) => (t.id === id ? f(t) : t)) }));

  // The agent starts, or does not, and then answers.
  const begin = (id: string, how: Starts) => {
    patch(id, (t) => ({ ...t, start: "starting", state: "working" }));
    if (how === "fail") return later(1200, () => patch(id, (t) => ({ ...t, start: "failed", state: "question" })));
    const wait = how === "slow" ? 7000 : 500;
    later(wait, () => patch(id, (t) => ({ ...t, start: undefined })));
    answer(id, wait + 1800);
  };
  const answer = (id: string, ms: number) => later(ms, () => patch(id, (t) => {
    const last = [...t.messages].reverse().find((x) => x.who === "me")?.text ?? "";
    return { ...t, state: "reply", minutes: 0, messages: [...t.messages, { who: "agent", text: answerOf(splitAttachments(last).text, t.ws) }] };
  }));
  const act: Act = {
    send: (ws, raw) => {
      const text = raw.trim();
      if (!text) return;
      setPanel(false);
      const id = `t${++made}`;
      const said = splitAttachments(text);
      setWorld((x) => ({ ...x, talks: [{ id, ws, title: titleOf(said.text.trim() || said.attachments[0]?.name || ""), state: "working", minutes: 0, start: "starting", messages: [{ who: "me", text }] }, ...x.talks.map((t) => ({ ...t, minutes: t.minutes + 1 }))] }));
      setDraftState({ text: "" });
      begin(id, starts);
      if (v === LINE) { setSent((s) => [id, ...s].slice(0, 3)); focusField(); }
      else navigate(hrefOf({ id, ws }));
    },
    carry: (id, text) => {
      const t = world.talks.find((x) => x.id === id);
      if (!t) return;
      setReplies((r) => ({ ...r, [id]: text }));
      setDraftState({ text: "" });
      navigate(hrefOf(t));
    },
    go: (href) => {
      // A search has done its work once something is opened with it; a
      // message stays, waiting for the person to come back.
      if (v === FINDS && draft.text.trim().split(/\s+/).length <= 3) setDraft({ text: "" });
      navigate(href);
    },
    startIn: (ws) => {
      if (atHome && v !== FINDS) { setDraft({ ws }); focusField(); return; }
      const id = `e${++made}`;
      setWorld((x) => ({ ...x, talks: [{ id, ws, title: "Uusi keskustelu", state: "quiet", minutes: 0, messages: [] }, ...x.talks] }));
      navigate(hrefOf({ id, ws }));
    },
    browser: () => setNote("Tuotteessa tästä aukeaa palvelimen selain."),
    say: setNote,
    panel: () => setPanel(true),
    retry: (id) => begin(id, "ok"),
    restore: (id) => {
      const t = world.talks.find((x) => x.id === id);
      if (!t) return;
      setWorld((x) => ({ ...x, talks: x.talks.filter((y) => y.id !== id) }));
      setSent((s) => s.filter((y) => y !== id));
      setDraftState((d) => ({ ...d, ws: t.ws, text: [t.messages[0].text, d.text].filter(Boolean).join("\n\n") }));
      navigate(HOME);
      focusField();
    },
    archive: (id) => setWorld((x) => ({ ...x, talks: x.talks.filter((t) => t.id !== id) })),
  };
  const reply = (id: string, said: string) => {
    patch(id, (t) => ({ ...t, title: t.messages.length ? t.title : titleOf(said), state: "working", minutes: 0, messages: [...t.messages, { who: "me", text: said }] }));
    setReplies((r) => ({ ...r, [id]: "" }));
    answer(id, 1800);
  };

  // The lab's sample message: written where the person would write it.
  const filled = useRef(fill.n);
  useEffect(() => {
    if (fill.n === filled.current) return;
    filled.current = fill.n;
    if (!atHome) navigate(HOME);
    // Arriving comes first, so the words count as written, not as left over.
    later(atHome ? 0 : 60, () => {
      setDraft({ text: fill.text });
      focusField();
      if (fill.leave) later(1100, () => { navigate(hrefOf(world.talks[0])); setNote("Viesti jäi kesken. Palaa etusivulle ja katso, missä se on."); });
    });
  }, [fill.n]);
  const typing = (el: EventTarget | null) => el instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(el.tagName);

  const view = pathname === "/workspaces/new"
    ? <NewWorkspace onCreate={(name) => { setWorld((x) => ({ ...x, workspaces: [...x.workspaces.filter((w) => w.name !== name), space(name)] })); navigate(`/workspaces/ws_${name}`); }} />
    : PAGES[pathname]
      ? <div className="ah-home"><header className="ah-home-head"><div><h1>{PAGES[pathname][0]}</h1><p>{PAGES[pathname][1]}</p></div></header></div>
      : page ? <WorkspaceView world={world} id={page} act={act} /> : null;
  const heading = talk ? talk.title : page ? nameOf(page) : pathname === "/workspaces/new" ? "Uusi työtila" : PAGES[pathname]?.[0] ?? "Etusivu";
  return (
    <div className="fl-scene" ref={main} data-phone={phone || undefined} data-kb={(keyboard && preview) || undefined}
      onFocus={(e) => { if (preview && typing(e.target)) setKeyboard(true); }}
      onBlur={() => { if (preview) window.setTimeout(() => { if (!typing(document.activeElement)) setKeyboard(false); }, 220); }}>
      <AppShell
        modeBar={<ExplainMode />} mobileTitle={heading} navigationBadge={world.talks.filter(yours).length}
        rail={<Rail world={world} phone={phone} here={page} act={act} />}
        main={<div className="ah-state">
          {talk ? <Conversation key={talk.id} talk={talk} text={replies[talk.id] ?? ""} setText={(t) => setReplies((r) => ({ ...r, [talk.id]: t }))} reply={reply} act={act} />
            : atHome ? <Home v={v} world={world} draft={draft} setDraft={setDraft} act={act} phone={phone} sent={sent} /> : <div className="fl-page">{view}</div>}
        </div>}
      />
      {panel ? <Panel v={v} world={world} onClose={() => { setPanel(false); focusField(); }} onPick={(ws) => { setPanel(false); if (v === SAME) { setDraft({ ws }); focusField(); } else act.send(ws, draft.text); }} /> : null}
      {keyboard && preview ? <Keyboard onDone={() => (document.activeElement as HTMLElement | null)?.blur()} /> : null}
      {note ? <p className="fl-note" role="status">{note}</p> : null}
    </div>
  );
}

/* ---------- The page ---------- */

const small = window.innerWidth <= 800;
const query = new URLSearchParams(window.location.search);
const pick = <T,>(name: string, all: readonly T[], or: T) => all.find((x) => String(x) === query.get(name)) ?? or;
const WAITING = [0, 3, 12] as const;
const STARTS = [["ok", "onnistuu"], ["slow", "kestää"], ["fail", "ei onnistu"]] as const;
const setup = { m: Math.min(5, Math.max(0, Number(query.get("m") ?? 1) - 1)), waiting: pick<Waiting>("w", WAITING, 3), starts: pick<Starts>("a", ["ok", "slow", "fail"], "ok"), phone: !small && query.get("puhelin") === "1" };

function App({ v }: { v: number }) {
  const [s, setS] = useState({ ...setup, run: 0 });
  const [fill, setFill] = useState<Fill>({ text: "", n: 0 });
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
  heard.text = splitAttachments(now.samples[0][1]).text.replace(/\s+/g, " ").trim();
  // ?n=2 opens a moment with its second message already written.
  useEffect(() => {
    const n = Number(query.get("n"));
    if (n && now.samples[n - 1]) window.setTimeout(() => setFill({ text: now.samples[n - 1][1], n: 1 }), 80);
  }, []);
  return (
    <>
      <div className="lab" ref={lab} role="group" aria-label="Kokeilu">
        <p className="lab-line"><b>{names[v]}</b> · {lines[v]}</p>
        <div className="lab-row">
          {moments.map((x, i) => <button key={x.short} id={`m-${i + 1}`} type="button" aria-pressed={s.m === i} onClick={() => change({ m: i })}>{x.short}</button>)}
        </div>
        <div className="lab-group"><div className="lab-row" role="group" aria-label="Montako keskustelua odottaa">
          <span className="lab-say">Odottaa:</span>
          {WAITING.map((n) => <button key={n} id={`w-${n}`} type="button" disabled={s.m === 5} aria-pressed={s.waiting === n} onClick={() => change({ waiting: n })}>{n}</button>)}
        </div>
        <div className="lab-row" role="group" aria-label="Agentin käynnistys">
          <span className="lab-say">Käynnistys:</span>
          {STARTS.map(([id, label]) => <button key={id} id={`a-${id}`} type="button" aria-pressed={s.starts === id} onClick={() => change({ starts: id })}>{label}</button>)}
        </div>
        <div className="lab-row">
          {small ? null : <button id="puhelin" type="button" aria-pressed={s.phone} onClick={() => change({ phone: !s.phone })}>Puhelin</button>}
          <button id="teema" type="button" aria-pressed={theme === "dark"} onClick={() => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; setTheme(t); }}>Yö</button>
        </div></div>
        <p className="lab-task">{now.task}</p>
        <div className="lab-row">
          <span className="lab-say">Kirjoita puolestani:</span>
          {now.samples.map(([label, text], i) => <button key={label} id={`n-${i + 1}`} type="button" title={splitAttachments(text).text} onClick={() => setFill((x) => ({ text, n: x.n + 1 }))}>{label}</button>)}
          {s.m === 5 ? null : <button id="kesken" type="button" onClick={() => setFill((x) => ({ text: "Suunnittele synttärit, joihin tulee", n: x.n + 1, leave: true }))}>Jätä kesken</button>}
        </div>
      </div>
      <div className="fl-stage">
        <div className="fl-app" data-frame={s.phone ? "phone" : undefined}>
          <MemoryRouter key={`${s.m}-${s.waiting}-${s.starts}-${s.phone}-${s.run}`} initialEntries={[s.m === 1 ? "/workspaces/ws_kotisivu?conversation=yhteys" : HOME]}>
            <StatusBellProvider items={[]}><Scene v={v} m={s.m} waiting={s.waiting} starts={s.starts} preview={s.phone} fill={fill} /></StatusBellProvider>
          </MemoryRouter>
        </div>
      </div>
    </>
  );
}

if (setup.phone) phonePreview(true);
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
