import React, { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Dialog as AriaDialog, Menu, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Multiplayer.css";
import "../../../../web/src/components/ChoiceMenu.css";
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import type { FileOfferSummary, OfferState } from "../../../../web/src/app/fileOffers";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton, ControlMenuItem, Segmented } from "../../../../web/src/components/ControlElements";
import { FileOfferCard, offerDownload, offerFacts, singleItem } from "../../../../web/src/components/FileOffer";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OfferActions, OfferMark, OfferSeen } from "../../../../web/src/components/OfferCard";
import { Button } from "../../../../web/src/components/Primitives";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { type ViewSummary, type ViewVisibility, ViewOfferCard, formatUntil, viewDownload, viewFacts } from "../../../../web/src/components/ViewOffer";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { factSeparator } from "../../../../web/src/i18n/facts";
import { statusText } from "../../../../web/src/text/status";
import "./round.css";

// share-within-server, round 3: 1 Valikko finished on the real element.
//
// The cards are the production ViewOfferCard and FileOfferCard, mounted
// with a ViewVisibility as ViewHost gives them; their icon row, the
// duration menu, the copy icon, the timestamps and the phone row are
// production. The panel header is the production ViewHeader with the
// production OfferActions and OfferSeen words. Only one element is the
// round's own: the level control in the globe's place and the menu it
// opens. The control shows the current level's symbol: a lock for "Vain
// sinä", and at "Julkinen linkki" exactly the production pressed globe (the
// same ControlButton, class and icon); the production globe is hidden so a
// press opens the level menu instead of publishing at once. A public level
// goes through the card's own onPublic/onDuration, so what follows it is
// today's behaviour unchanged.
//
// The three riffs differ in how that menu grows into choosing people:
// 1 Samassa, the people section opens under the levels in the same popover
//   and every change applies at once, with Kumoa;
// 2 Toinen askel, "Valitut henkilöt" slides to a second step with a chip
//   field and ticks, and nothing changes until "Jaa";
// 3 Haku ensin, the menu opens on a name field and frequent collaborators;
//   the levels are a production Segmented at its foot.

export const title = "Jakaminen palvelimen sisällä 3 · Valikko ja ihmisten valinta";
export const check = {
  ready: ".ts-app [data-testid=view-offer]",
  clicks: [
    [
      "#hover", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]",
      "[data-pick=matti]", "[data-pick=sanna]", "[data-testid=share-undo]", "[data-testid=share-done]",
      "#step-2", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-remove=kaisa]", "[data-testid=share-done]",
      "#theme-contrast", "[data-item=budjetti][data-place=card] [data-testid=share-level]",
    ],
    [
      "#hover", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]",
      "[data-pick=matti]", "[data-pick=jussi]", "[data-pick=leena]", "[data-chip-remove=jussi]", "[data-testid=share-confirm]",
      "#step-2", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]", "[data-chip-remove=kaisa]", "[data-testid=share-confirm]",
      "#theme-contrast",
    ],
    [
      "#hover", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-quick=matti]", "[data-quick=sanna]",
      "[data-testid=share-undo]", "[data-testid=share-done]",
      "#step-2", "[data-item=kysely][data-place=card] .ah-offer-title-text", "[data-place=header] [data-testid=share-level]", "[data-remove=jussi]", "[data-testid=share-done]",
      "#theme-contrast", "[data-place=header] [data-testid=share-level]", "[data-testid=share-levels] [data-testid=segment-server]",
    ],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Samassa", "2 Toinen askel", "3 Haku ensin"];
const axes = [
  "Valitut henkilöt avautuu tasojen alle samaan valikkoon: haku, usein jaetut ja kenellä on. Jokainen muutos tulee voimaan heti, ja sen voi kumota.",
  "Valitut henkilöt liukuu valikon toiseksi askeleeksi: nimikenttä siruineen ja rastit. Mikään ei muutu ennen kuin painat Jaa.",
  "Valikko aukeaa nimikenttään ja usein jaettuihin. Kenellä on näkyy heti alla; tasot ovat valikon alareunassa. Muutos tulee voimaan heti.",
];
const steps = ["Ennen jakoa", "Jaettu, vastauksia tullut"];

/* ---------- Fictional people on one server ---------- */

type Person = { s: string; name: string; login: string; gone?: string; note?: string };
const AINO: Person = { s: "aino", name: "Aino Lehto", login: "alehto" };
const PEOPLE: Person[] = [
  ["matti", "Matti Korhonen", "mkorhonen", "Mukana tässä keskustelussa"],
  ["sanna", "Sanna Virtanen", "svirtanen"],
  ["jussi", "Jussi Niemi", "jniemi"],
  ["leena", "Leena Mäkinen", "lmakinen"],
  ["kaisa", "Kaisa Rantanen", "krantanen"],
  ["mattik", "Matti Kokko", "mkokko"],
  ["aleksi", "Aleksi Kettunen", "akettunen"],
  ["anni", "Anni Hiltunen", "ahiltunen"],
  ["antti", "Antti Laine", "alaine"],
  ["eero", "Eero Nurmi", "enurmi"],
  ["elina", "Elina Koskinen", "ekoskinen"],
  ["hanna", "Hanna Peltonen", "hpeltonen"],
  ["heikki", "Heikki Järvinen", "hjarvinen"],
  ["ilkka", "Ilkka Vainio", "ivainio"],
  ["jenni", "Jenni Anttila", "janttila"],
  ["johanna", "Johanna Lehtonen", "jlehtonen"],
  ["juha", "Juha Saarinen", "jsaarinen"],
  ["kalle", "Kalle Miettinen", "kmiettinen"],
  ["katja", "Katja Hämäläinen", "khamalainen"],
  ["lauri", "Lauri Laitinen", "llaitinen"],
  ["laura", "Laura Pitkänen", "lpitkanen"],
  ["maria", "Maria Ahonen", "mahonen"],
  ["marko", "Marko Seppälä", "mseppala"],
  ["mikko", "Mikko Turunen", "mturunen"],
  ["minna", "Minna Leinonen", "mleinonen"],
  ["noora", "Noora Kinnunen", "nkinnunen"],
  ["olli", "Olli Salminen", "osalminen"],
  ["oskari", "Oskari Heinonen", "oheinonen"],
  ["paivi", "Päivi Tuominen", "ptuominen"],
  ["pekka", "Pekka Salo", "psalo"],
  ["riikka", "Riikka Lindholm", "rlindholm"],
  ["sami", "Sami Heikkinen", "sheikkinen"],
  ["satu", "Satu Mattila", "smattila"],
  ["teemu", "Teemu Ojala", "tojala"],
  ["tiina", "Tiina Räsänen", "trasanen"],
  ["tuomas", "Tuomas Karjalainen", "tkarjalainen"],
  ["ville", "Ville Laaksonen", "vlaaksonen"],
].map(([s, name, login, note]) => ({ s, name, login, note }));
// Kaisa's account was removed after the share was made: she is still on
// the share's list until the owner clears her, never in the directory.
const KAISA_GONE = "Tili poistettu 3.12.";
const person = (s: string) => [AINO, ...PEOPLE].find((p) => p.s === s)!;
const first = (s: string) => person(s).name.split(" ")[0];
const DIRECTORY = PEOPLE.filter((p) => p.s !== "kaisa").sort((a, b) => a.name.localeCompare(b.name, "fi"));
const ON_SERVER = DIRECTORY.length + 1;
/** Frequent collaborators: people this owner shared with or invited
 * lately, newest first. */
const OFTEN = ["matti", "sanna", "jussi", "leena", "oskari"];
const duplicate = (p: Person) => DIRECTORY.some((o) => o !== p && o.name.split(" ")[0] === p.name.split(" ")[0]);
const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** A name matches when any of its words, or the login, begins with the query. */
function search(q: string): Person[] {
  const k = fold(q.trim());
  if (!k) return [];
  return DIRECTORY.filter((p) => fold(p.name).split(" ").some((w) => w.startsWith(k)) || fold(p.name).startsWith(k) || p.login.startsWith(k));
}

/* ---------- Items ---------- */

const VIEW: ViewSummary = { view_id: "v-kysely", title: "Syyskyselyn yhteenveto", entry: "index.html", files: 3, bytes: 188_400, created_at: "2026-12-17T08:42:00Z" };
const FILES: FileOfferSummary = { offer_id: "f-budjetti", title: "Budjetti 2027", folder: "budjetti-2027", files: 3, bytes: 1_240_000, created_at: "2026-12-09T12:05:00Z", conversation_id: "c1" };
const FILES_STATE = {
  state: "ready",
  manifest: {
    offer: FILES,
    items: [
      { path: "budjetti-2027/budjetti-2027.xlsx", bytes: 880_000, kind: "xlsx" },
      { path: "budjetti-2027/perustelut.pdf", bytes: 320_000, kind: "pdf" },
      { path: "budjetti-2027/kustannuspaikat.csv", bytes: 40_000, kind: "csv" },
    ],
  },
} as OfferState;
type ItemId = "kysely" | "budjetti";
const TITLE: Record<ItemId, string> = { kysely: VIEW.title, budjetti: FILES.title };
const VERSION: Record<ItemId, string> = { kysely: "17.12. klo 10.42", budjetti: "9.12. klo 14.05" };

/* ---------- Levels and grants ---------- */

type Level = "own" | "named" | "server" | "public";
const LEVELS: { id: Level; label: string; short: string; icon: IconName }[] = [
  { id: "own", label: "Vain sinä", short: "Vain sinä", icon: "lock" },
  { id: "named", label: "Valitut henkilöt", short: "Valitut", icon: "users" },
  { id: "server", label: "Kaikki palvelimella", short: "Kaikki", icon: "server" },
  { id: "public", label: "Julkinen linkki", short: "Julkinen", icon: "globe" },
];
const levelOf = (id: Level) => LEVELS.find((l) => l.id === id)!;

type Grant = { s: string; st: "approved" | "changes" | "opened" | "unopened" | "new"; at?: string; text?: string };
type Share = { level: Level; grants: Grant[]; until?: string };
type World = Record<ItemId, Share>;
const DAY = 86_400_000;
const FRESH: World = { kysely: { level: "own", grants: [] }, budjetti: { level: "own", grants: [] } };
const FOLLOW: World = {
  kysely: {
    level: "named",
    grants: [
      { s: "matti", st: "approved", at: "11.05", text: "Näyttää hyvältä, viedään torstain johtoryhmään." },
      { s: "sanna", st: "changes", at: "11.20", text: "Lisätkää vertailu kevääseen." },
      { s: "jussi", st: "opened", at: "10.58" },
      { s: "leena", st: "unopened" },
      { s: "kaisa", st: "unopened" },
    ],
  },
  budjetti: { level: "server", grants: [] },
};
const gone = (s: string) => s === "kaisa";
const liveGrants = (sh: Share) => sh.grants.filter((g) => !gone(g.s));
const has = (sh: Share, s: string) => sh.grants.some((g) => g.s === s);

/** One grant's state in words, as the owner reads it. */
function grantText(g: Grant): { text: string; icon?: IconName; tone?: string } {
  if (gone(g.s)) return { text: `Ei enää palvelimella · ${KAISA_GONE}`, icon: "warning", tone: "gone" };
  switch (g.st) {
    case "approved": return { text: `Hyväksyi ${g.at}`, icon: "check", tone: "ok" };
    case "changes": return { text: `Pyytää muutoksia ${g.at}`, icon: "pencil", tone: "warn" };
    case "opened": return { text: `Avasi ${g.at}`, icon: "eye" };
    case "new": return { text: "Lisätty juuri · saa ilmoituksen" };
    default: return { text: "Ei ole vielä avannut" };
  }
}

/** The card's line after the share: answers first, then who has opened. */
function cardLine(sh: Share): string {
  const g = liveGrants(sh);
  const said = g.filter((x) => x.st === "approved" || x.st === "changes").map((x) => `${first(x.s)} ${x.st === "approved" ? "hyväksyi" : "pyytää muutoksia"}`);
  const opened = g.filter((x) => x.st === "opened").length;
  const waiting = g.filter((x) => x.st === "unopened" || x.st === "new").length;
  return [...said, opened ? `${opened} avannut` : "", waiting ? `${waiting} ei vielä avannut` : ""].filter(Boolean).join(" · ");
}

/* ---------- The level control in the globe's place ---------- */

type Set = (f: (w: World) => World) => void;
type Undo = { text: string; before: Share } | null;

/** The trigger shows the current level's symbol where the lock/globe is
 * today (Jari, 17.12.): a lock for "Vain sinä", and for "Julkinen linkki"
 * exactly the production pressed globe; the internal levels draw their
 * own icon in the same button, pressed like the public globe. */
function LevelTrigger({ sh, item, onOpen, triggerRef }: { sh: Share; item: ItemId; onOpen: () => void; triggerRef: RefObject<HTMLSpanElement | null> }) {
  const l = levelOf(sh.level);
  const label = sh.level === "named" ? `Kuka näkee: ${liveGrants(sh).map((g) => first(g.s)).join(", ")}` : `Kuka näkee: ${l.label}`;
  return (
    <span ref={triggerRef} className="ts-trigger">
      <ControlButton
        size="row"
        variant="quiet"
        className="ah-offer-ib"
        data-testid="share-level"
        data-level={sh.level}
        data-public={sh.level !== "own" || undefined}
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onPress={onOpen}
      >
        <Icon name={l.icon} />
      </ControlButton>
      <span className="ts-sr" data-item={item} />
    </span>
  );
}

/** A level's line under its name in the menu. */
function levelDesc(id: Level, sh: Share): string {
  switch (id) {
    case "own": return "Kukaan muu ei näe tätä.";
    case "named": {
      const g = liveGrants(sh);
      return sh.level === "named" && g.length ? g.map((x) => first(x.s)).join(", ") : "Valitsemasi tämän palvelimen käyttäjät.";
    }
    case "server": return `Kaikki ${ON_SERVER} käyttäjää, myös myöhemmin liittyvät.`;
    case "public": return sh.level === "public" && sh.until ? `Kuka tahansa linkin saanut, ${formatUntil(sh.until)} asti.` : "Kuka tahansa linkin saanut, 30 päivää.";
  }
}

/** The four levels, as the production single-choice menu (the duration
 * menu's item look). */
function LevelList({ sh, onPick, step }: { sh: Share; onPick: (l: Level) => void; step?: boolean }) {
  return (
    <Menu
      aria-label="Kuka näkee"
      className="ts-levels"
      selectionMode="single"
      selectedKeys={[sh.level]}
      autoFocus
      onAction={(k) => onPick(k as Level)}
    >
      {LEVELS.map((l) => (
        <ControlMenuItem key={l.id} id={l.id} className="ah-single-choice-item ts-level" data-level-choice={l.id} textValue={l.label}>
          {({ isSelected }) => (
            <>
              <span className="ah-single-choice-mark" aria-hidden="true">{isSelected ? "✓" : ""}</span>
              <Icon name={l.icon} />
              <span className="ts-level-text">
                <span className="ts-level-name">{l.label}</span>
                <span className="ts-level-desc">{levelDesc(l.id, sh)}</span>
              </span>
              {step && l.id === "named" ? <Icon name="forward" className="ts-level-go" /> : null}
            </>
          )}
        </ControlMenuItem>
      ))}
    </Menu>
  );
}

/** Who has it, with what they did; × withdraws one person at once. */
function WhoHas({ sh, onRemove, compact }: { sh: Share; onRemove: (s: string) => void; compact?: boolean }) {
  if (!sh.grants.length) return null;
  return (
    <ul className="ts-who" aria-label="Kenellä on">
      {sh.grants.map((g) => {
        const t = grantText(g);
        return (
          <li key={g.s} data-person={g.s} data-gone={gone(g.s) || undefined}>
            <PersonAvatar subject={g.s} name={person(g.s).name} />
            <span className="ts-who-text">
              <span className="ts-who-name">{person(g.s).name}</span>
              <span className="ts-st" data-tone={t.tone}>
                {t.icon ? <Icon name={t.icon} /> : null}
                {t.text}
              </span>
              {g.text && !compact ? <span className="ts-quote">”{g.text}”</span> : null}
            </span>
            <ControlButton
              size="row"
              variant="quiet"
              className="ah-offer-ib"
              data-remove={g.s}
              aria-label={gone(g.s) ? `Poista ${person(g.s).name} listalta` : `Poista ${person(g.s).name} jaosta`}
              title={gone(g.s) ? "Poista listalta" : `Poista ${first(g.s)} jaosta`}
              onPress={() => onRemove(g.s)}
            >
              <Icon name="cross" />
            </ControlButton>
          </li>
        );
      })}
    </ul>
  );
}

function UndoLine({ undo, onUndo }: { undo: Undo; onUndo: () => void }) {
  return (
    <p className="ts-undo" role="status" aria-live="polite">
      {undo ? (
        <>
          <span>{undo.text}</span>
          <ControlButton size="row" variant="quiet" data-testid="share-undo" onPress={onUndo}>Kumoa</ControlButton>
        </>
      ) : null}
    </p>
  );
}

function Frozen({ item }: { item: ItemId }) {
  return <p className="ts-frozen">Jaat version {VERSION[item]}. Agentin myöhemmät muutokset eivät näy jaossa.</p>;
}

/** A name field over a list of people with arrow keys, Enter and Esc.
 * Esc clears the field first; on an empty field it lets the popover close,
 * which returns focus to the level control. */
function usePeopleKeys(results: Person[], onEnter: (p: Person) => void, q: string, setQ: (q: string) => void, onEmptyBackspace?: () => void, onEscEmpty?: () => boolean) {
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [q]);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      onEnter(results[active]);
    } else if (e.key === "Escape" && q) {
      e.preventDefault();
      e.stopPropagation();
      setQ("");
    } else if (e.key === "Escape" && onEscEmpty?.()) {
      e.preventDefault();
      e.stopPropagation();
    } else if (e.key === "Backspace" && !q && onEmptyBackspace) {
      onEmptyBackspace();
    }
  };
  return { active, setActive, onKeyDown };
}

function NameField(props: Parameters<typeof NameFieldInner>[0]) {
  // The active option follows the arrow keys into view.
  useEffect(() => {
    if (props.active) document.getElementById(props.active)?.scrollIntoView({ block: "nearest" });
  }, [props.active]);
  return <NameFieldInner {...props} />;
}

function NameFieldInner({ id, value, onChange, onKeyDown, active, placeholder, autoFocus, inputRef, children }: {
  id: string; value: string; onChange: (q: string) => void; onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  active?: string; placeholder: string; autoFocus?: boolean; inputRef?: RefObject<HTMLInputElement | null>; children?: ReactNode;
}) {
  return (
    <label className="ts-field" data-has-chips={children ? true : undefined}>
      {children ? null : <Icon name="search" />}
      {children}
      <input
        ref={inputRef}
        data-testid="share-search"
        role="combobox"
        aria-expanded={!!value}
        aria-controls={`${id}-list`}
        aria-activedescendant={active}
        aria-label="Hae nimellä"
        placeholder={placeholder}
        // biome-ignore lint/a11y/noAutofocus: The menu opens to type a name.
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </label>
  );
}

/** One person in a result list: avatar, name, the login when two share a
 * first name, and whether they already have it. */
function PersonRow({ p, on, active, id, onPress, tick, status }: {
  p: Person; on: boolean; active: boolean; id: string; onPress: () => void; tick?: boolean; status?: string;
}) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: The name field's arrow keys and Enter are the keyboard route.
    <li
      id={id}
      role="option"
      aria-selected={on}
      data-active={active || undefined}
      data-pick={p.s}
      className="ts-person"
      onClick={onPress}
    >
      {tick ? <span className="ts-tick" data-on={on || undefined} aria-hidden="true">{on ? <Icon name="check" /> : null}</span> : null}
      <PersonAvatar subject={p.s} name={p.name} />
      <span className="ts-who-text">
        <span className="ts-who-name">{p.name}{duplicate(p) ? <span className="ts-login"> {p.login}</span> : null}</span>
        {status ? <span className="ts-st">{status}</span> : p.note ? <span className="ts-st">{p.note}</span> : null}
      </span>
      {tick ? null : on ? <span className="ts-has"><Icon name="check" /> Näkee</span> : <span className="ts-add">Lisää</span>}
    </li>
  );
}

/* ---------- The three menus ---------- */

type MenuProps = { item: ItemId; sh: Share; set: Set; close: () => void; narrow: boolean };

function setShare(set: Set, item: ItemId, f: (s: Share) => Share) {
  set((w) => ({ ...w, [item]: f(w[item]) }));
}
function toLevel(sh: Share, l: Level): Share {
  if (l === "public") return { level: "public", grants: [], until: new Date(Date.now() + 30 * DAY).toISOString() };
  if (l === "named") return { ...sh, level: "named", until: undefined };
  return { level: l, grants: [], until: undefined };
}
function levelUndo(before: Share, l: Level): string {
  const n = liveGrants(before).length;
  if (before.level === "named" && n && l !== "named") return `${levelOf(l).label}: jako ${n} henkilölle päättyi.`;
  return `Nyt: ${levelOf(l).label}.`;
}

/** Riff 1: the levels, and under them the people section in the same popover. */
function InlineMenu({ item, sh, set, close }: MenuProps) {
  const [q, setQ] = useState("");
  const [picking, setPicking] = useState(sh.level === "named");
  const [undo, setUndo] = useState<Undo>(null);
  const field = useRef<HTMLInputElement>(null);
  const results = q ? search(q) : DIRECTORY.filter((p) => OFTEN.includes(p.s) && !has(sh, p.s)).sort((a, b) => OFTEN.indexOf(a.s) - OFTEN.indexOf(b.s));
  const toggle = (p: Person) => {
    const before = sh;
    if (has(sh, p.s)) {
      setShare(set, item, (x) => ({ ...x, grants: x.grants.filter((g) => g.s !== p.s), level: x.grants.length > 1 ? "named" : "own" }));
      setUndo({ text: `${first(p.s)} ei enää näe tätä.`, before });
    } else {
      setShare(set, item, (x) => ({ ...x, level: "named", until: undefined, grants: [...x.grants, { s: p.s, st: "new" }] }));
      setUndo({ text: `Jaettu: ${p.name}.`, before });
    }
  };
  const keys = usePeopleKeys(results, toggle, q, setQ);
  const pick = (l: Level) => {
    if (l === "named") {
      setPicking(true);
      requestAnimationFrame(() => field.current?.focus());
      return;
    }
    setPicking(false);
    const before = sh;
    setShare(set, item, (x) => toLevel(x, l));
    if (before.level !== l) setUndo({ text: levelUndo(before, l), before });
  };
  const remove = (s: string) => {
    const before = sh;
    setShare(set, item, (x) => {
      const grants = x.grants.filter((g) => g.s !== s);
      return { ...x, grants, level: grants.length ? x.level : "own" };
    });
    setUndo({ text: gone(s) ? `${person(s).name} poistettu listalta.` : `${first(s)} ei enää näe tätä.`, before });
  };
  const shown = picking || sh.level === "named";
  return (
    <div className="ts-menu" data-riff="1" data-picking={shown || undefined}>
      <p className="ah-view-offer-durations-head">Kuka näkee: {TITLE[item]}</p>
      <LevelList sh={sh} onPick={pick} />
      {shown ? (
        <section className="ts-people" aria-label="Valitut henkilöt">
          <NameField id={`${item}-r1`} inputRef={field} value={q} onChange={setQ} onKeyDown={keys.onKeyDown} active={results[keys.active] ? `${item}-r1-${results[keys.active].s}` : undefined} placeholder="Lisää henkilö nimellä" />
          {q || results.length ? (
            <>
              <p className="ts-sub">{q ? (results.length ? `${results.length} ${results.length === 1 ? "osuma" : "osumaa"}` : `Ei ketään nimellä ”${q}” tällä palvelimella`) : "Jaat usein"}</p>
              <ul className="ts-results" role="listbox" id={`${item}-r1-list`} aria-label="Henkilöt">
                {results.map((p, i) => (
                  <PersonRow key={p.s} id={`${item}-r1-${p.s}`} p={p} on={has(sh, p.s)} active={i === keys.active && !!q} onPress={() => toggle(p)} />
                ))}
              </ul>
            </>
          ) : null}
          {sh.grants.length ? <p className="ts-sub">Kenellä on · {liveGrants(sh).length}</p> : null}
          <WhoHas sh={sh} onRemove={remove} />
        </section>
      ) : null}
      {sh.level !== "own" ? <Frozen item={item} /> : null}
      <UndoLine undo={undo} onUndo={() => { if (undo) setShare(set, item, () => undo.before); setUndo(null); }} />
      <div className="ts-foot">
        <span className="ts-foot-note">Muutokset tulevat voimaan heti.</span>
        <Button size="row" variant="quiet" label="Valmis" data-testid="share-done" onPress={close} />
      </div>
    </div>
  );
}

/** Riff 2: "Valitut henkilöt" slides to a second step; nothing applies
 * until Jaa. */
function StepMenu({ item, sh, set, close }: MenuProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [draft, setDraft] = useState<string[]>(sh.grants.map((g) => g.s));
  const [q, setQ] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const before = sh.grants.map((g) => g.s);
  const added = draft.filter((s) => !before.includes(s));
  const removed = before.filter((s) => !draft.includes(s));
  const list = q ? search(q) : [];
  const toggle = (p: Person) => setDraft((d) => (d.includes(p.s) ? d.filter((s) => s !== p.s) : [...d, p.s]));
  const goBack = () => {
    setStep(1);
    setQ("");
    requestAnimationFrame(() => back.current?.querySelector<HTMLElement>("[data-level-choice=named]")?.focus());
  };
  const keys = usePeopleKeys(list, toggle, q, setQ, () => setDraft((d) => d.slice(0, -1)), () => { goBack(); return true; });
  const pick = (l: Level) => {
    if (l === "named") {
      setDraft(sh.grants.map((g) => g.s));
      setStep(2);
      requestAnimationFrame(() => field.current?.focus());
      return;
    }
    setShare(set, item, (x) => toLevel(x, l));
  };
  const commit = () => {
    setShare(set, item, (x) => ({
      ...x,
      level: draft.length ? "named" : "own",
      until: undefined,
      grants: draft.map((s) => x.grants.find((g) => g.s === s) ?? { s, st: "new" as const }),
    }));
    setStep(1);
    close();
  };
  const verb = !before.length ? (draft.length ? `Jaa ${draft.length} ${draft.length === 1 ? "henkilölle" : "henkilölle"}` : "Jaa") : draft.length ? "Tallenna" : "Lopeta jakaminen";
  const summary = [added.length ? `lisäät ${added.length}` : "", removed.length ? `poistat ${removed.length}` : ""].filter(Boolean).join(", ");
  const status = (s: string) => {
    const g = sh.grants.find((x) => x.s === s);
    return g ? grantText(g).text : undefined;
  };
  const all = [...OFTEN.map((s) => person(s)), ...DIRECTORY.filter((p) => !OFTEN.includes(p.s))];
  return (
    <div className="ts-menu ts-steps" data-riff="2" data-step={step}>
      <div className="ts-step ts-step-1" ref={back} inert={step === 2 || undefined}>
        <p className="ah-view-offer-durations-head">Kuka näkee: {TITLE[item]}</p>
        <LevelList sh={sh} onPick={pick} step />
        {sh.level !== "own" ? <Frozen item={item} /> : null}
      </div>
      {step === 2 ? (
        <div className="ts-step ts-step-2" onKeyDown={(e) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); goBack(); } }}>
          <div className="ts-step-head">
            <ControlButton size="row" variant="quiet" data-testid="share-back" aria-label="Takaisin tasoihin" title="Takaisin" onPress={goBack}>
              <Icon name="back" />
            </ControlButton>
            <strong>Valitut henkilöt</strong>
          </div>
          <NameField
            id={`${item}-r2`}
            inputRef={field}
            value={q}
            onChange={setQ}
            onKeyDown={keys.onKeyDown}
            active={list[keys.active] ? `${item}-r2-${list[keys.active].s}` : undefined}
            placeholder={draft.length ? "Lisää…" : "Kirjoita nimi"}
          >
            {draft.length ? (
              <span className="ts-chips">
                {draft.map((s) => (
                  <span key={s} className="ts-chip" data-gone={gone(s) || undefined} title={gone(s) ? `${person(s).name}: ei enää palvelimella` : person(s).name}>
                    <PersonAvatar subject={s} name={person(s).name} />
                    <span>{first(s)}</span>
                    <button type="button" data-chip-remove={s} aria-label={`Poista ${person(s).name}`} onClick={() => setDraft((d) => d.filter((x) => x !== s))}>
                      <Icon name="cross" />
                    </button>
                  </span>
                ))}
              </span>
            ) : null}
          </NameField>
          {draft.includes("kaisa") ? <p className="ts-warn"><Icon name="warning" /> Kaisa Rantanen ei ole enää palvelimella. Poista hänet listalta.</p> : null}
          <ul className="ts-results ts-results-tall" role="listbox" aria-multiselectable="true" id={`${item}-r2-list`} aria-label="Henkilöt">
            {(q ? list : all).map((p, i) => (
              <React.Fragment key={p.s}>
                {!q && i === 0 ? <li className="ts-group" role="presentation">Jaat usein</li> : null}
                {!q && i === OFTEN.length ? <li className="ts-group" role="presentation">Kaikki palvelimella · {DIRECTORY.length}</li> : null}
                <PersonRow id={`${item}-r2-${p.s}`} p={p} tick on={draft.includes(p.s)} active={!!q && i === keys.active} status={status(p.s)} onPress={() => toggle(p)} />
              </React.Fragment>
            ))}
            {q && !list.length ? <li className="ts-empty" role="presentation">Ei ketään nimellä ”{q}” tällä palvelimella</li> : null}
          </ul>
          <div className="ts-foot">
            <span className="ts-foot-note">{summary ? `Kun painat, ${summary}.` : "Ei muutoksia."}</span>
            <Button size="row" variant="secondary" label="Peruuta" data-testid="share-cancel" onPress={goBack} />
            <Button size="row" variant={draft.length || before.length ? "primary" : "secondary"} label={verb} data-testid="share-confirm" isDisabled={!summary} onPress={commit} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Riff 3: a name field and frequent collaborators first; levels at the
 * foot as the production Segmented. */
function SearchFirstMenu({ item, sh, set, close }: MenuProps) {
  const [q, setQ] = useState("");
  const [undo, setUndo] = useState<Undo>(null);
  const results = search(q);
  const add = (p: Person) => {
    if (has(sh, p.s)) return;
    const before = sh;
    setShare(set, item, (x) => ({ ...x, level: "named", until: undefined, grants: [...(x.level === "named" ? x.grants : []), { s: p.s, st: "new" }] }));
    setUndo({ text: before.level === "named" || before.level === "own" ? `Jaettu: ${p.name}.` : `Nyt: Valitut henkilöt (${first(p.s)}). ${levelOf(before.level).label} päättyi.`, before });
    setQ("");
  };
  const remove = (s: string) => {
    const before = sh;
    setShare(set, item, (x) => {
      const grants = x.grants.filter((g) => g.s !== s);
      return { ...x, grants, level: grants.length ? x.level : "own" };
    });
    setUndo({ text: gone(s) ? `${person(s).name} poistettu listalta.` : `${first(s)} ei enää näe tätä.`, before });
  };
  const keys = usePeopleKeys(results, add, q, setQ);
  const quick = OFTEN.filter((s) => !has(sh, s));
  return (
    <div className="ts-menu" data-riff="3">
      <p className="ah-view-offer-durations-head">Jaa: {TITLE[item]}</p>
      <NameField id={`${item}-r3`} autoFocus value={q} onChange={setQ} onKeyDown={keys.onKeyDown} active={results[keys.active] ? `${item}-r3-${results[keys.active].s}` : undefined} placeholder="Jaa henkilölle nimellä" />
      {q ? (
        <ul className="ts-results" role="listbox" id={`${item}-r3-list`} aria-label="Henkilöt">
          {results.map((p, i) => (
            <PersonRow key={p.s} id={`${item}-r3-${p.s}`} p={p} on={has(sh, p.s)} active={i === keys.active} onPress={() => add(p)} />
          ))}
          {!results.length ? <li className="ts-empty" role="presentation">Ei ketään nimellä ”{q}” tällä palvelimella</li> : null}
        </ul>
      ) : quick.length ? (
        <div className="ts-quick" role="group" aria-label="Jaat usein">
          <span className="ts-sub">Jaat usein</span>
          <div className="ts-quick-row">
            {quick.map((s) => (
              <button key={s} type="button" className="ts-quick-chip" data-quick={s} onClick={() => add(person(s))} title={`Jaa: ${person(s).name}`}>
                <PersonAvatar subject={s} name={person(s).name} />
                <span>{first(s)}</span>
                <Icon name="plus" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <p className="ts-sub">
        {sh.level === "named" ? `Kenellä on · ${liveGrants(sh).length}` : sh.level === "server" ? `Kaikki ${ON_SERVER} käyttäjää palvelimella näkevät tämän` : sh.level === "public" ? `Julkinen linkki ${sh.until ? formatUntil(sh.until) : ""} asti` : "Vain sinä näet tämän"}
      </p>
      {sh.level === "named" ? <WhoHas sh={sh} onRemove={remove} compact /> : null}
      <UndoLine undo={undo} onUndo={() => { if (undo) setShare(set, item, () => undo.before); setUndo(null); }} />
      <div className="ts-seg" data-testid="share-levels">
        <Segmented
          size="row"
          label="Kuka näkee"
          value={sh.level}
          options={LEVELS.map((l) => ({ id: l.id, label: l.short, icon: <Icon name={l.icon} />, title: l.label }))}
          onChange={(l) => {
            if (l === sh.level) return;
            if (l === "named") {
              setUndo(null);
              setShare(set, item, (x) => ({ ...x, level: "named", until: undefined }));
              return;
            }
            const before = sh;
            setShare(set, item, (x) => toLevel(x, l));
            setUndo({ text: levelUndo(before, l), before });
          }}
        />
      </div>
      {sh.level !== "own" ? <Frozen item={item} /> : null}
      <div className="ts-foot">
        <span className="ts-foot-note">Muutokset tulevat voimaan heti.</span>
        <Button size="row" variant="quiet" label="Valmis" data-testid="share-done" onPress={close} />
      </div>
    </div>
  );
}

/* ---------- Mounting the control into the production card and header ---------- */

/** Puts the level control first in the production icon row (where the
 * hidden production globe is), the internal level glyph at the end of the
 * card's facts, and the owner's line under them. */
function IntoProduction({ host, item, place, sh, children }: { host: HTMLElement | null; item: ItemId; place: "card" | "header"; sh: Share; children: ReactNode }) {
  const [slots, setSlots] = useState<{ icons: HTMLElement; facts?: HTMLElement; line?: HTMLElement } | null>(null);
  useLayoutEffect(() => {
    const icons = host?.querySelector<HTMLElement>(".ah-offer-icons");
    if (!host || !icons) return;
    const a = document.createElement("span");
    a.className = "ts-slot";
    icons.prepend(a);
    let f: HTMLElement | undefined;
    let l: HTMLElement | undefined;
    const facts = host.querySelector<HTMLElement>(".ah-offer-body > .ah-offer-facts");
    if (place === "card" && facts) {
      f = document.createElement("span");
      f.className = "ts-slot-facts";
      facts.append(f);
      l = document.createElement("span");
      l.className = "ts-slot-line";
      facts.after(l);
    }
    setSlots({ icons: a, facts: f, line: l });
    return () => {
      a.remove();
      f?.remove();
      l?.remove();
      setSlots(null);
    };
  }, [host, place]);
  if (!slots) return null;
  const internal = sh.level === "named" || sh.level === "server";
  const g = liveGrants(sh);
  return (
    <>
      {createPortal(children, slots.icons)}
      {slots.facts && internal ? createPortal(<LevelGlyph sh={sh} />, slots.facts) : null}
      {slots.line && sh.level === "named" && g.length
        ? createPortal(
            <span className="ts-card-line" data-testid="share-card-line" data-item={item}>
              <span className="ah-mp-stack">
                {g.slice(0, 4).map((x) => <PersonAvatar key={x.s} subject={x.s} name={person(x.s).name} />)}
              </span>
              <span>{cardLine(sh)}</span>
            </span>,
            slots.line,
          )
        : null}
    </>
  );
}

/** The internal level in the facts, in the production OfferSeen's class. */
function LevelGlyph({ sh, words }: { sh: Share; words?: boolean }) {
  const l = levelOf(sh.level);
  const g = liveGrants(sh);
  const label = sh.level === "named" ? `Valitut henkilöt: ${g.map((x) => first(x.s)).join(", ")}` : l.label;
  return words ? (
    <span className="ah-offer-seen ts-seen" data-level={sh.level}>
      <Icon name={l.icon} />
      <span>{sh.level === "named" ? g.map((x) => first(x.s)).join(", ") : "Kaikki palvelimella"}</span>
    </span>
  ) : (
    <span className="ah-offer-seen ts-seen" data-level={sh.level} role="img" title={label} aria-label={label}>
      <Icon name={l.icon} />
      {sh.level === "named" ? <span className="ts-seen-n">{g.length}</span> : null}
    </span>
  );
}

/** One item's control: the trigger in the production row, and the menu as
 * a production popover that is a sheet on a phone (ah-choice-popover). */
function ShareControl({ v, item, place, host, w, set, open, onOpenChange, narrow }: {
  v: number; item: ItemId; place: "card" | "header"; host: HTMLElement | null; w: World; set: Set; open: boolean; onOpenChange: (o: boolean) => void; narrow: boolean;
}) {
  const sh = w[item];
  const anchor = useRef<HTMLSpanElement>(null);
  const M = v === 1 ? InlineMenu : v === 2 ? StepMenu : SearchFirstMenu;
  // The card's icon row shows only under the pointer or focus; it stays
  // while its menu is open, so closing can give focus back to the control.
  useLayoutEffect(() => {
    if (host && open) host.dataset.menuOpen = "";
  }, [open, host]);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) {
      const b = anchor.current?.querySelector<HTMLElement>("[data-testid=share-level]");
      window.setTimeout(() => {
        const a = document.activeElement;
        if (b && (!a || a === document.body)) b.focus();
        if (host) delete host.dataset.menuOpen;
      }, 30);
    }
    wasOpen.current = open;
  }, [open]);
  return (
    <IntoProduction host={host} item={item} place={place} sh={sh}>
      <LevelTrigger sh={sh} item={item} triggerRef={anchor} onOpen={() => onOpenChange(true)} />
      <Popover triggerRef={anchor} isOpen={open} onOpenChange={onOpenChange} placement="bottom end" className="ah-popover ah-choice-popover ts-pop" data-riff={v}>
        <AriaDialog className="ts-pop-body" aria-label={`Kuka näkee: ${TITLE[item]}`}>
          {narrow ? <span className="ts-grab" aria-hidden="true" /> : null}
          <M item={item} sh={sh} set={set} close={() => onOpenChange(false)} narrow={narrow} />
        </AriaDialog>
      </Popover>
    </IntoProduction>
  );
}

/** The ViewVisibility the production card and header get. The globe that
 * reads it is hidden in favour of the level control; the duration menu
 * and the copy icon read it as in production. */
function visibility(w: World, set: Set, item: ItemId): ViewVisibility {
  const sh = w[item];
  return {
    public: sh.level === "public",
    until: sh.until,
    url: sh.level === "public" ? `https://jaot.example/v/${item}-7f3k9q` : undefined,
    maxDays: 90,
    onPublic: (on) => setShare(set, item, (x) => toLevel(x, on ? "public" : "own")),
    onDuration: (days) => setShare(set, item, (x) => ({ ...x, until: new Date(Date.now() + days * DAY).toISOString() })),
  };
}

/* ---------- The owner's conversation ---------- */

function OfferItem({ v, item, w, set, open, onToggle, menu, setMenu, narrow }: {
  v: number; item: ItemId; w: World; set: Set; open: boolean; onToggle: () => void;
  menu: string | null; setMenu: (m: string | null) => void; narrow: boolean;
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const vis = visibility(w, set, item);
  const key = `${item}:card`;
  return (
    <div className="ah-offer-row ts-item" ref={setHost} data-item={item} data-place="card" data-level={w[item].level}>
      {item === "kysely" ? (
        <ViewOfferCard view={VIEW} open={open} onToggle={onToggle} onOpenTab={noop} visibility={vis} />
      ) : (
        <FileOfferCard offer={FILES} state={FILES_STATE} open={open} onToggle={onToggle} onTab={noop} visibility={vis} />
      )}
      <ShareControl v={v} item={item} place="card" host={host} w={w} set={set} narrow={narrow} open={menu === key} onOpenChange={(o) => setMenu(o ? key : null)} />
    </div>
  );
}

function ReportMock() {
  const bars = [["Työn mielekkyys", 82], ["Johtamisen selkeys", 64], ["Työkuorma", 47], ["Yhteistyö tiimien välillä", 71]] as const;
  return (
    <div className="ts-report">
      <p className="ts-report-k">Henkilöstökysely · syksy 2026</p>
      <h3>Syyskyselyn yhteenveto</h3>
      <div className="ts-report-stats">
        <span><b>212</b> vastausta</span>
        <span><b>78 %</b> vastausaste</span>
        <span><b>+6</b> eNPS-muutos</span>
      </div>
      <ul className="ts-report-bars">
        {bars.map(([label, n]) => (
          <li key={label}>
            <span>{label}</span>
            <span className="ts-bar"><span style={{ width: `${n}%` }} /></span>
            <b>{n}</b>
          </li>
        ))}
      </ul>
      <p>Työkuorma on ainoa osa-alue, joka heikkeni keväästä. Avovastauksissa toistuu kolme teemaa: kokousten määrä, päällekkäiset raportit ja epäselvät vastuut projektien välillä.</p>
    </div>
  );
}

function OwnerRail() {
  const status = useText(statusText);
  const row = {
    agentId: "a-kysely", href: "/c/a-kysely", title: "Syyskyselyn analyysi", workspaceId: "henkilosto", workspaceName: "Henkilöstö",
    changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: true,
  } as unknown as AgentNavModel;
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="1"
      listState="ready"
      adaptive={{
        places: [
          { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" },
          { id: "shares", testId: "rail-shares", label: "Tuotokset", href: "/shares" },
        ],
        search: { label: "Hae", keyHint: "/", onOpen: noop },
        filter: false,
      }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: AINO.name, email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" aria-label="Henkilöstö">
          <h2 className="ah-rail-section-head">Henkilöstö</h2>
          <ul>
            <AgentNavItem {...row} now={Date.now()} />
          </ul>
        </section>
      }
    >
      <WorkspaceNavRow name="Henkilöstö" href="/workspaces/henkilosto" />
    </WorkspaceRail>
  );
}

function OwnerScene({ v, w, set, step }: { v: number; w: World; set: Set; step: number }) {
  const narrow = useNarrow();
  const [open, setOpen] = useState<ItemId | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [width, setWidth] = useState(560);
  const [header, setHeader] = useState<HTMLElement | null>(null);
  const items = [
    { id: "u1", kind: "user", content: <UserMessage sourceText="Tee syyskyselyn vastauksista yhteenveto, jonka voin näyttää Matille ja johtoryhmälle. Liitä budjettiehdotus samaan." onCopy={noop} /> },
    { id: "a1", kind: "assistant", content: <AssistantMessage onCopy={noop}><Markdown text="Tein yhteenvedon näkymäksi: vastausmäärät, osa-alueiden pisteet ja avovastausten teemat. Budjettiehdotus on samassa kansiossa kuin viime viikolla, päivitettynä." /></AssistantMessage> },
    ...(["kysely", "budjetti"] as ItemId[]).map((id) => ({
      id,
      kind: "notice",
      content: <OfferItem v={v} item={id} w={w} set={set} narrow={narrow} menu={menu} setMenu={setMenu} open={open === id} onToggle={() => setOpen((o) => (o === id ? null : id))} />,
    })),
    { id: "a2", kind: "assistant", content: <AssistantMessage streamState="complete" onCopy={noop}><Markdown text="Työkuorma on ainoa osa-alue, joka heikkeni keväästä. Kerro, jos haluat sen omaksi sivukseen." /></AssistantMessage> },
  ];
  const sh = open ? w[open] : undefined;
  const internal = sh && (sh.level === "named" || sh.level === "server");
  const panel = open && sh ? (
    <section className="ah-view-pane ts-item" aria-label={TITLE[open]} data-testid="view-panel" data-item={open} data-place="header" data-level={sh.level} ref={setHeader}>
      <ViewHeader
        kind={open === "kysely" ? "view" : "folder"}
        title={TITLE[open]}
        facts={
          <>
            {(open === "kysely" ? viewFacts(VIEW) : offerFacts(FILES, FILES_STATE)).join(factSeparator())}
            {factSeparator()}
            {internal ? <LevelGlyph sh={sh} words /> : <OfferSeen words until={sh.level === "public" ? sh.until : undefined} />}
          </>
        }
        expanded={false}
        onToggleExpanded={noop}
        onClose={() => setOpen(null)}
        actions={
          <OfferActions
            label={TITLE[open]}
            publish={visibility(w, set, open)}
            onTab={noop}
            download={open === "kysely" ? viewDownload(VIEW) : offerDownload(FILES, singleItem(FILES_STATE.state === "ready" ? FILES_STATE.manifest : undefined))}
          />
        }
      />
      <ShareControl v={v} item={open} place="header" host={header} w={w} set={set} narrow={narrow} open={menu === `${open}:header`} onOpenChange={(o) => setMenu(o ? `${open}:header` : null)} />
      <div className="ah-view-frame ts-frame">{open === "kysely" ? <ReportMock /> : <FilesMock />}</div>
      <p className="ah-view-note">Sisältö on erillään Habitatista eikä pääse verkkoon.</p>
    </section>
  ) : null;
  return (
    <AppShell
      mobileTitle="Syyskyselyn analyysi"
      rail={<OwnerRail />}
      main={
        <ViewSplit open={!!open} expanded={false} width={width} min={360} max={900} panel={panel} onResize={(n) => setWidth(n)} onReset={() => setWidth(560)} onShowConversation={() => setOpen(null)}>
          <ConversationFrame>
            <AgentHeader
              title="Syyskyselyn analyysi"
              activityLabel=""
              activityKind="neutral"
              activityAnimated={false}
              controlLabel=""
              workspaceLabel="Henkilöstö"
              workspaceHref="/workspaces/henkilosto"
              detailsExpanded={false}
              onToggleDetails={noop}
            />
            <ConversationStream label="Syyskyselyn analyysi">
              <ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} />
            </ConversationStream>
            <Composer value="" onChange={noop} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={noop} onSteer={noop} onFollowUp={noop} />
          </ConversationFrame>
        </ViewSplit>
      }
      key={step}
    />
  );
}

function FilesMock() {
  return (
    <ul className="ts-files">
      {FILES_STATE.state === "ready" &&
        FILES_STATE.manifest.items.map((i) => (
          <li key={i.path}>
            <OfferMark kind={i.kind} size="s" />
            <span>{i.path.split("/").pop()}</span>
          </li>
        ))}
    </ul>
  );
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 760px)");
    const f = () => setNarrow(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return narrow;
}

/* ---------- The page ---------- */

function App({ v }: { v: number }) {
  const [step, setStep] = useState(0);
  const [hover, setHover] = useState(false);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [w, setW] = useState<World>(FRESH);
  const set: Set = (f) => setW(f);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const f = () => document.documentElement.style.setProperty("--lab-h", `${el.getBoundingClientRect().height}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const pickTheme = (t: string) => {
    document.documentElement.dataset.theme = t;
    setTheme(t);
  };
  const go = (i: number) => {
    setStep(i);
    setW(i === 0 ? FRESH : FOLLOW);
  };
  const memo = useMemo(() => v + 1, [v]);
  return (
    <MemoryRouter initialEntries={["/c/a-kysely"]}>
      <StatusBellProvider items={[]}>
        <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
          <p className="lab-axis"><b>{names[v]}</b> · {axes[v]}</p>
          <div className="lab-row">
            {steps.map((s, i) => (
              <button key={s} id={`step-${i + 1}`} type="button" aria-pressed={step === i} onClick={() => go(i)}>{i + 1} {s}</button>
            ))}
            <span className="lab-sep" />
            <button id="hover" type="button" aria-pressed={hover} onClick={() => setHover((h) => !h)} title="Näyttää kortin kuvakkeet kuin osoitin olisi kortin päällä">Osoitin kortilla</button>
            <span className="lab-sep" />
            {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Korkea kontrasti"]].map(([t, l]) => (
              <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => pickTheme(t)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="ts-app" data-step={step + 1} data-hover={hover || undefined}>
          <OwnerScene key={`o${step}`} v={memo} w={w} set={set} step={step} />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
let revision = 0;
const variants = names.map((_, v) => () => <App key={++revision} v={v} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try {
      history.replaceState(...args);
    } catch {
      /* Opaque preview frame. */
    }
  },
});
void React;
