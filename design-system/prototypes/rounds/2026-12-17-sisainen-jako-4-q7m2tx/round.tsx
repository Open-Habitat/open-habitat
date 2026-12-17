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
import { ControlButton, ControlMenuItem } from "../../../../web/src/components/ControlElements";
import { FileOfferCard, offerDownload, offerFacts, singleItem } from "../../../../web/src/components/FileOffer";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OfferActions, OfferMark, OfferSeen } from "../../../../web/src/components/OfferCard";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { type ViewSummary, type ViewVisibility, ViewOfferCard, formatUntil, viewDownload, viewFacts } from "../../../../web/src/components/ViewOffer";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { factSeparator } from "../../../../web/src/i18n/facts";
import { statusText } from "../../../../web/src/text/status";
import "./round.css";

// share-within-server, round 4: 2 Toinen askel, the second step riffed.
//
// Everything round 3 made production stays: the production ViewOfferCard,
// FileOfferCard, ViewHeader and OfferActions, and the level control in the
// globe's place. The first step (the four levels) and the Jaa / Tallenna
// flow are round 3's direction 2, which Jari chose. Two fixes apply to all
// three riffs:
//
// - The popover no longer jumps between the steps. Its side (below or above
//   the control) is chosen once when it opens, from the room there is for
//   the taller second step, and never flipped; its height is reserved for
//   the second step from the start, so neither edge moves when "Valitut
//   henkilöt ›" is pressed. On a phone the sheet has one fixed height.
// - The level symbol on the card's facts line sits where the production
//   lock and globe sit (OfferSeen's vertical-align), in every level.
//
// The riffs differ only in the second step, choosing people:
// 1 Sirut, a name field holding the chosen people as chips over a ticked
//   list grouped "Tällä jaolla", "Jaat usein", "Muut palvelimella";
// 2 Kaksi osaa, "Näkevät tämän" with inline Poista over "Lisää henkilöitä"
//   with a name field and inline Lisää, no chips and no ticks;
// 3 Tiivis, one-line ticked rows, recent people first, "Näytä kaikki"
//   opens the alphabetical directory with letter headings.

export const title = "Jakaminen palvelimen sisällä 4 · Toinen askel";
export const check = {
  ready: ".ts-app [data-testid=view-offer]",
  clicks: [
    [
      "#hover", "#pos-bottom", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]",
      "[data-pick=matti]", "[data-pick=jussi]", "[data-chip-remove=jussi]", "[data-testid=share-confirm]",
      "#step-2", "#pos-top", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]", "[data-pick=kaisa]", "[data-testid=share-confirm]",
      "#step-3", "#theme-contrast", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]", "[data-testid=chips-more]",
    ],
    [
      "#hover", "#pos-mid", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]",
      "[data-add=matti]", "[data-add=sanna]", "[data-drop=sanna]", "[data-testid=share-confirm]",
      "#step-2", "#pos-bottom", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]", "[data-drop=jussi]", "[data-drop=kaisa]", "[data-testid=share-confirm]",
      "#step-3", "#theme-contrast", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]", "[data-testid=who-more]",
    ],
    [
      "#hover", "#pos-top", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]",
      "[data-pick=matti]", "[data-testid=show-all]", "[data-pick=aleksi]", "[data-testid=share-confirm]",
      "#step-2", "#pos-bottom", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]", "[data-pick=leena]", "[data-testid=share-confirm]",
      "#step-3", "#theme-contrast", "[data-item=kysely][data-place=card] [data-testid=share-level]", "[data-level-choice=named]",
    ],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Sirut", "2 Kaksi osaa", "3 Tiivis"];
const axes = [
  "Valitut ovat siruina nimikentässä, ja rastilista kertoo saman: tällä jaolla, jaat usein, muut palvelimella.",
  "Kaksi listaa: ylempänä ne, jotka näkevät tämän (Poista rivillä), alempana muut (Lisää rivillä). Ei siruja eikä rasteja.",
  "Tiiviit yhden rivin rastit: tällä jaolla ja viimeaikaiset ensin, koko palvelin vasta Näytä kaikki -painikkeesta.",
];
const steps = ["Ennen jakoa", "Jaettu, vastauksia tullut", "Jaettu 32 henkilölle"];
const places = [["top", "ylhäällä"], ["mid", "keskellä"], ["bottom", "alhaalla"]] as const;
type Place = (typeof places)[number][0];

/* ---------- Fictional people on one server ---------- */

type Person = { s: string; name: string; login: string; note?: string };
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
const LEVELS: { id: Level; label: string; icon: IconName }[] = [
  { id: "own", label: "Vain sinä", icon: "lock" },
  { id: "named", label: "Valitut henkilöt", icon: "users" },
  { id: "server", label: "Kaikki palvelimella", icon: "server" },
  { id: "public", label: "Julkinen linkki", icon: "globe" },
];
const levelOf = (id: Level) => LEVELS.find((l) => l.id === id)!;

type Grant = { s: string; st: "approved" | "changes" | "opened" | "unopened" | "new"; at?: string; text?: string };
type Share = { level: Level; grants: Grant[]; until?: string };
type World = Record<ItemId, Share>;
const DAY = 86_400_000;
const FRESH: World = { kysely: { level: "own", grants: [] }, budjetti: { level: "own", grants: [] } };
const ANSWERED: Grant[] = [
  { s: "matti", st: "approved", at: "11.05", text: "Näyttää hyvältä, viedään torstain johtoryhmään." },
  { s: "sanna", st: "changes", at: "11.20", text: "Lisätkää vertailu kevääseen." },
  { s: "jussi", st: "opened", at: "10.58" },
  { s: "leena", st: "unopened" },
  { s: "kaisa", st: "unopened" },
];
const FOLLOW: World = { kysely: { level: "named", grants: ANSWERED }, budjetti: { level: "server", grants: [] } };
// The whole unit: the five above and 27 more, a third of whom opened it.
const MANY: World = {
  kysely: {
    level: "named",
    grants: [
      ...ANSWERED,
      ...DIRECTORY.filter((p) => !ANSWERED.some((g) => g.s === p.s) && p.s !== "ville" && p.s !== "tuomas" && p.s !== "oskari")
        .slice(0, 27)
        .map((p, i): Grant => (i % 3 === 0 ? { s: p.s, st: "opened", at: `10.${String(10 + i).padStart(2, "0")}` } : { s: p.s, st: "unopened" })),
    ],
  },
  budjetti: { level: "own", grants: [] },
};
const WORLDS = [FRESH, FOLLOW, MANY];
const gone = (s: string) => s === "kaisa";
const liveGrants = (sh: Share) => sh.grants.filter((g) => !gone(g.s));

/** One grant's state in words, as the owner reads it. */
function grantText(g: Grant): { text: string; short: string; icon?: IconName; tone?: string } {
  if (gone(g.s)) return { text: `Ei enää palvelimella · ${KAISA_GONE}`, short: "ei enää palvelimella", icon: "warning", tone: "gone" };
  switch (g.st) {
    case "approved": return { text: `Hyväksyi ${g.at}`, short: "hyväksyi", icon: "check", tone: "ok" };
    case "changes": return { text: `Pyytää muutoksia ${g.at}`, short: "pyytää muutoksia", icon: "pencil", tone: "warn" };
    case "opened": return { text: `Avasi ${g.at}`, short: "avasi", icon: "eye" };
    case "new": return { text: "Lisätty juuri · sai ilmoituksen", short: "lisätty juuri" };
    default: return { text: "Ei ole vielä avannut", short: "ei avannut" };
  }
}

/** The card's line after the share: answers first, then who has opened. */
function cardLine(sh: Share): string {
  const g = liveGrants(sh);
  const said = g.filter((x) => x.st === "approved" || x.st === "changes").map((x) => `${first(x.s)} ${x.st === "approved" ? "hyväksyi" : "pyytää muutoksia"}`);
  const fresh = g.filter((x) => x.st === "new");
  const opened = g.filter((x) => x.st === "opened").length;
  const waiting = g.filter((x) => x.st === "unopened").length;
  return [
    ...said,
    fresh.length ? (fresh.length <= 2 ? `jaettu juuri: ${fresh.map((x) => first(x.s)).join(", ")}` : `jaettu juuri ${fresh.length} henkilölle`) : "",
    opened ? `${opened} avannut` : "",
    waiting ? `${waiting} ei vielä avannut` : "",
  ].filter(Boolean).join(" · ").replace(/^./, (c) => c.toUpperCase());
}

/* ---------- The level control in the globe's place ---------- */

type Set = (f: (w: World) => World) => void;

/** The trigger shows the current level's symbol where the lock/globe is
 * today: a lock for "Vain sinä", and for "Julkinen linkki" exactly the
 * production pressed globe; the internal levels draw their own icon in the
 * same button. */
function LevelTrigger({ sh, onOpen, triggerRef }: { sh: Share; onOpen: () => void; triggerRef: RefObject<HTMLSpanElement | null> }) {
  const l = levelOf(sh.level);
  const label = sh.level === "named" ? `Kuka näkee: ${liveGrants(sh).length} valittua henkilöä` : `Kuka näkee: ${l.label}`;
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
    </span>
  );
}

function levelDesc(id: Level, sh: Share): string {
  switch (id) {
    case "own": return "Kukaan muu ei näe tätä.";
    case "named": {
      const g = liveGrants(sh);
      if (sh.level !== "named" || !g.length) return "Valitsemasi tämän palvelimen käyttäjät.";
      return g.length <= 3 ? g.map((x) => first(x.s)).join(", ") : `${g.slice(0, 2).map((x) => first(x.s)).join(", ")} ja ${g.length - 2} muuta`;
    }
    case "server": return `Kaikki ${ON_SERVER} käyttäjää, myös myöhemmin liittyvät.`;
    case "public": return sh.level === "public" && sh.until ? `Kuka tahansa linkin saanut, ${formatUntil(sh.until)} asti.` : "Kuka tahansa linkin saanut, 30 päivää.";
  }
}

/** Step one: the four levels, as the production single-choice menu. */
function LevelList({ sh, onPick }: { sh: Share; onPick: (l: Level) => void }) {
  return (
    <Menu aria-label="Kuka näkee" className="ts-levels" selectionMode="single" selectedKeys={[sh.level]} autoFocus onAction={(k) => onPick(k as Level)}>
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
              {l.id === "named" ? <Icon name="forward" className="ts-level-go" /> : null}
            </>
          )}
        </ControlMenuItem>
      ))}
    </Menu>
  );
}

/* ---------- Keyboard over a name field and its list ---------- */

/** Arrows move a visible highlight through the list while focus stays in
 * the field; Enter ticks or adds the highlighted person. Esc clears the
 * field first; on an empty field it goes back to the levels. Backspace on
 * an empty field takes away the newest choice (riff 1's chips). */
function usePeopleKeys(rows: Person[], onEnter: (p: Person) => void, q: string, setQ: (q: string) => void, onEmptyBackspace?: () => void) {
  const [active, setActive] = useState(-1);
  useEffect(() => setActive(q ? 0 : -1), [q]);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && rows.length) {
      e.preventDefault();
      setActive((a) => Math.min(rows.length - 1, a + 1));
    } else if (e.key === "ArrowUp" && rows.length) {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && rows[active]) {
      e.preventDefault();
      onEnter(rows[active]);
    } else if (e.key === "Escape" && q) {
      e.preventDefault();
      e.stopPropagation();
      setQ("");
    } else if (e.key === "Backspace" && !q && onEmptyBackspace) {
      onEmptyBackspace();
    }
  };
  const activeId = rows[active] ? rows[active].s : undefined;
  useEffect(() => {
    if (activeId) document.querySelector(`[data-row-id="${activeId}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);
  return { active: activeId, onKeyDown };
}

function NameField({ listId, value, onChange, onKeyDown, active, placeholder, inputRef, children, label = "Hae nimellä" }: {
  listId: string; value: string; onChange: (q: string) => void; onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  active?: string; placeholder: string; inputRef?: RefObject<HTMLInputElement | null>; children?: ReactNode; label?: string;
}) {
  return (
    <label className="ts-field" data-has-chips={children ? true : undefined}>
      {children ? null : <Icon name="search" />}
      {children}
      <input
        ref={inputRef}
        data-testid="share-search"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={active ? `${listId}-${active}` : undefined}
        aria-label={label}
        placeholder={placeholder}
        // biome-ignore lint/a11y/noAutofocus: The second step opens to type a name.
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </label>
  );
}

function Tick({ on }: { on: boolean }) {
  return <span className="ts-tick" data-on={on || undefined} aria-hidden="true">{on ? <Icon name="check" /> : null}</span>;
}

function Status({ g, short }: { g?: Grant; short?: boolean }) {
  if (!g) return null;
  const t = grantText(g);
  return (
    <span className="ts-st" data-tone={t.tone}>
      {t.icon && !short ? <Icon name={t.icon} /> : null}
      <span className="ts-st-t">{short ? t.short : t.text}</span>
    </span>
  );
}

function Name({ p }: { p: Person }) {
  return (
    <span className="ts-who-name" data-gone={gone(p.s) || undefined}>
      {p.name}
      {duplicate(p) ? <span className="ts-login"> {p.login}</span> : null}
    </span>
  );
}

/* ---------- Step two: what the three riffs share ---------- */

type Draft = { draft: string[]; setDraft: (f: (d: string[]) => string[]) => void; toggle: (s: string) => void; sh: Share; item: ItemId };
const grantOf = (sh: Share, s: string) => sh.grants.find((g) => g.s === s);

/** The second step's frame: back to the levels, the body, and the foot
 * with the change summary, Peruuta and the commit button. */
function StepTwo({ item, sh, draft, onBack, onCommit, children, count }: {
  item: ItemId; sh: Share; draft: string[]; onBack: () => void; onCommit: () => void; children: ReactNode; count?: boolean;
}) {
  const before = sh.level === "named" ? sh.grants.map((g) => g.s) : [];
  const added = draft.filter((s) => !before.includes(s));
  const removed = before.filter((s) => !draft.includes(s));
  const summary = [added.length ? `lisäät ${added.length}` : "", removed.length ? `poistat ${removed.length}` : ""].filter(Boolean).join(", ");
  const verb = !before.length ? (draft.length ? `Jaa ${draft.length} henkilölle` : "Jaa") : draft.length ? "Tallenna" : "Lopeta jakaminen";
  return (
    <div
      className="ts-step ts-step-2"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          e.stopPropagation();
          onBack();
        }
      }}
    >
      <div className="ts-step-head">
        <ControlButton size="row" variant="quiet" data-testid="share-back" aria-label="Takaisin tasoihin" title="Takaisin tasoihin (Esc)" onPress={onBack}>
          <Icon name="back" />
        </ControlButton>
        <span className="ts-step-title">
          <strong>Valitut henkilöt</strong>
          <span className="ts-step-of">{TITLE[item]}</span>
        </span>
        {count ? <span className="ts-count" aria-live="polite">{draft.length} valittu</span> : null}
      </div>
      {children}
      <div className="ts-foot">
        <span className="ts-foot-note" aria-live="polite">{summary ? `Kun painat, ${summary}.` : "Ei muutoksia."}</span>
        <ControlButton size="row" variant="secondary" data-testid="share-cancel" onPress={onBack}>Peruuta</ControlButton>
        <ControlButton size="row" variant="primary" data-testid="share-confirm" isDisabled={!summary} onPress={onCommit}>{verb}</ControlButton>
      </div>
    </div>
  );
}

function GoneWarning({ draft }: { draft: string[] }) {
  return draft.some(gone) ? (
    <p className="ts-warn">
      <Icon name="warning" /> Kaisa Rantanen ei ole enää palvelimella. Poista hänet listalta.
    </p>
  ) : null;
}

/* ---------- Riff 1: chips in the field over a ticked list ---------- */

const CHIP_LIMIT = 6;

function PickChips({ draft, setDraft, toggle, sh, item }: Draft) {
  const [q, setQ] = useState("");
  const [allChips, setAllChips] = useState(false);
  const before = sh.level === "named" ? sh.grants.map((g) => g.s) : [];
  const onShare = before.map(person);
  const often = OFTEN.filter((s) => !before.includes(s)).map(person);
  const rest = DIRECTORY.filter((p) => !before.includes(p.s) && !OFTEN.includes(p.s));
  const groups: [string, Person[]][] = q
    ? [["", search(q)]]
    : [[`Tällä jaolla · ${onShare.length}`, onShare], ["Jaat usein", often], [`Muut palvelimella · ${rest.length}`, rest]];
  const rows = groups.flatMap(([, ps]) => ps);
  const keys = usePeopleKeys(rows, (p) => toggle(p.s), q, setQ, () => setDraft((d) => d.slice(0, -1)));
  const listId = `${item}-r1-list`;
  const shown = allChips || draft.length <= CHIP_LIMIT + 1 ? draft : draft.slice(-CHIP_LIMIT);
  return (
    <>
      <NameField listId={listId} value={q} onChange={setQ} onKeyDown={keys.onKeyDown} active={keys.active} placeholder={draft.length ? "Lisää nimellä…" : "Kirjoita nimi"}>
        {draft.length ? (
          <span className="ts-chips" data-all={allChips || undefined}>
            {shown.length < draft.length ? (
              <button type="button" className="ts-chip ts-chip-more" data-testid="chips-more" onClick={() => setAllChips(true)} title="Näytä kaikki valitut">
                +{draft.length - shown.length}
              </button>
            ) : null}
            {shown.map((s) => (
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
      <GoneWarning draft={draft} />
      <ul className="ts-results ts-fill" role="listbox" aria-multiselectable="true" id={listId} aria-label="Henkilöt">
        {groups.map(([head, ps]) =>
          ps.length ? (
            <React.Fragment key={head || "q"}>
              {head ? <li className="ts-group" role="presentation">{head}</li> : null}
              {ps.map((p) => (
                // biome-ignore lint/a11y/useKeyWithClickEvents: The name field's arrows and Enter are the keyboard route.
                <li key={p.s} id={`${listId}-${p.s}`} data-row-id={p.s} role="option" aria-selected={draft.includes(p.s)} data-active={keys.active === p.s || undefined} data-pick={p.s} className="ts-person" onClick={() => toggle(p.s)}>
                  <Tick on={draft.includes(p.s)} />
                  <PersonAvatar subject={p.s} name={p.name} />
                  <span className="ts-who-text">
                    <Name p={p} />
                    {grantOf(sh, p.s) ? <Status g={grantOf(sh, p.s)} /> : p.note ? <span className="ts-st">{p.note}</span> : null}
                  </span>
                </li>
              ))}
            </React.Fragment>
          ) : null,
        )}
        {q && !rows.length ? <li className="ts-empty" role="presentation">Ei ketään nimellä ”{q}” tällä palvelimella</li> : null}
      </ul>
    </>
  );
}

/* ---------- Riff 2: two sections, inline Poista and Lisää ---------- */

const WHO_LIMIT = 5;

function PickSections({ draft, setDraft, sh, item }: Draft) {
  const [q, setQ] = useState("");
  const [allWho, setAllWho] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const before = sh.level === "named" ? sh.grants.map((g) => g.s) : [];
  // Who sees it after the commit, in order: those who had it (a removed one
  // stays in place, struck, until the commit), then the newly added.
  const who = [...before, ...draft.filter((s) => !before.includes(s))];
  const visibleWho = allWho || who.length <= WHO_LIMIT + 1 ? who : who.slice(0, WHO_LIMIT);
  const others = q ? search(q).filter((p) => !draft.includes(p.s)) : [
    ...OFTEN.filter((s) => !draft.includes(s) && !before.includes(s)).map(person),
    ...DIRECTORY.filter((p) => !OFTEN.includes(p.s) && !draft.includes(p.s) && !before.includes(p.s)),
  ];
  const oftenCount = q ? 0 : OFTEN.filter((s) => !draft.includes(s) && !before.includes(s)).length;
  const add = (s: string) => {
    setDraft((d) => (d.includes(s) ? d : [...d, s]));
    setFresh(s);
  };
  const drop = (s: string) => setDraft((d) => d.filter((x) => x !== s));
  const keys = usePeopleKeys(others, (p) => add(p.s), q, setQ);
  const listId = `${item}-r2-list`;
  const live = draft.filter((s) => !gone(s)).length;
  return (
    <>
      <section className="ts-sec ts-sec-who" aria-label="Näkevät tämän">
        <p className="ts-sec-head">
          <span>Näkevät tämän</span>
          <span className="ts-sec-n">{live}</span>
        </p>
        {who.length ? (
          <ul className="ts-who" data-testid="share-who">
            {visibleWho.map((s) => {
              const out = !draft.includes(s);
              const isNew = !before.includes(s);
              return (
                <li key={s} data-person={s} data-out={out || undefined} data-new={isNew || undefined} data-flash={fresh === s || undefined}>
                  <PersonAvatar subject={s} name={person(s).name} />
                  <span className="ts-who-text">
                    <Name p={person(s)} />
                    {out ? <span className="ts-st">{gone(s) ? "Poistuu listalta, kun tallennat" : "Ei enää näe, kun tallennat"}</span> : isNew ? <span className="ts-st" data-tone="new">Uusi · saa ilmoituksen, kun jaat</span> : <Status g={grantOf(sh, s)} />}
                  </span>
                  {out ? (
                    <ControlButton size="row" variant="quiet" className="ts-inline" data-restore={s} aria-label={`Palauta ${person(s).name}`} onPress={() => add(s)}>Palauta</ControlButton>
                  ) : (
                    <ControlButton size="row" variant="quiet" className="ts-inline" data-drop={s} aria-label={`Poista ${person(s).name}`} onPress={() => drop(s)}>{gone(s) ? "Poista listalta" : "Poista"}</ControlButton>
                  )}
                </li>
              );
            })}
            {visibleWho.length < who.length ? (
              <li className="ts-who-more">
                <ControlButton size="row" variant="quiet" data-testid="who-more" onPress={() => setAllWho(true)}>{`Näytä kaikki ${who.length}`}</ControlButton>
              </li>
            ) : null}
          </ul>
        ) : (
          <p className="ts-sec-empty">Ei vielä ketään. Lisää henkilöt alta.</p>
        )}
      </section>
      <section className="ts-sec ts-sec-add" aria-label="Lisää henkilöitä">
        <p className="ts-sec-head"><span>Lisää henkilöitä</span></p>
        <NameField listId={listId} value={q} onChange={setQ} onKeyDown={keys.onKeyDown} active={keys.active} placeholder="Hae nimellä tai tunnuksella" />
        <ul className="ts-results ts-fill" role="listbox" id={listId} aria-label="Muut palvelimella">
          {others.map((p, i) => (
            <React.Fragment key={p.s}>
              {!q && i === 0 && oftenCount ? <li className="ts-group" role="presentation">Jaat usein</li> : null}
              {!q && i === oftenCount ? <li className="ts-group" role="presentation">Muut palvelimella · {others.length - oftenCount}</li> : null}
              <li id={`${listId}-${p.s}`} data-row-id={p.s} role="option" aria-selected="false" data-active={keys.active === p.s || undefined} className="ts-person ts-person-add">
                <PersonAvatar subject={p.s} name={p.name} />
                <span className="ts-who-text">
                  <Name p={p} />
                  {p.note ? <span className="ts-st">{p.note}</span> : null}
                </span>
                <ControlButton size="row" variant="quiet" className="ts-inline" data-add={p.s} aria-label={`Lisää ${p.name}`} onPress={() => add(p.s)}>
                  <Icon name="plus" />
                  <span>Lisää</span>
                </ControlButton>
              </li>
            </React.Fragment>
          ))}
          {q && !others.length ? (
            <li className="ts-empty" role="presentation">
              {search(q).length ? "Kaikki osumat näkevät jo tämän." : `Ei ketään nimellä ”${q}” tällä palvelimella`}
            </li>
          ) : null}
        </ul>
      </section>
    </>
  );
}

/* ---------- Riff 3: compact rows, recent first, "Näytä kaikki" ---------- */

function PickCompact({ draft, toggle, sh, item }: Draft) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const before = sh.level === "named" ? sh.grants.map((g) => g.s) : [];
  const recent = [...before, ...OFTEN.filter((s) => !before.includes(s))].map(person);
  const recentCap = all ? recent : recent.slice(0, 8);
  const rest = DIRECTORY.filter((p) => !recent.includes(p));
  const rows = q ? search(q) : all ? [...recent, ...rest] : recentCap;
  const keys = usePeopleKeys(rows, (p) => toggle(p.s), q, setQ);
  const listId = `${item}-r3-list`;
  let letter = "";
  const row = (p: Person) => (
    // biome-ignore lint/a11y/useKeyWithClickEvents: The name field's arrows and Enter are the keyboard route.
    <li key={p.s} id={`${listId}-${p.s}`} data-row-id={p.s} role="option" aria-selected={draft.includes(p.s)} data-active={keys.active === p.s || undefined} data-pick={p.s} className="ts-person ts-compact" onClick={() => toggle(p.s)}>
      <Tick on={draft.includes(p.s)} />
      <PersonAvatar subject={p.s} name={p.name} />
      <Name p={p} />
      <Status g={grantOf(sh, p.s)} short />
    </li>
  );
  return (
    <>
      <NameField listId={listId} value={q} onChange={setQ} onKeyDown={keys.onKeyDown} active={keys.active} placeholder="Hae nimellä tai tunnuksella" />
      <GoneWarning draft={draft} />
      <ul className="ts-results ts-fill ts-compact-list" role="listbox" aria-multiselectable="true" id={listId} aria-label="Henkilöt">
        {q ? (
          rows.length ? rows.map(row) : <li className="ts-empty" role="presentation">Ei ketään nimellä ”{q}” tällä palvelimella</li>
        ) : (
          <>
            <li className="ts-group" role="presentation">{before.length ? "Tällä jaolla ja viimeaikaiset" : "Viimeaikaiset"}</li>
            {recentCap.map(row)}
            {all ? (
              rest.map((p) => {
                const l = p.name[0];
                const head = l !== letter ? ((letter = l), <li key={`h-${l}`} className="ts-letter" role="presentation">{l}</li>) : null;
                return (
                  <React.Fragment key={p.s}>
                    {head}
                    {row(p)}
                  </React.Fragment>
                );
              })
            ) : (
              <li className="ts-show-all" role="presentation">
                <ControlButton size="row" variant="quiet" data-testid="show-all" onPress={() => setAll(true)}>
                  <span>Näytä kaikki {DIRECTORY.length} käyttäjää</span>
                  <Icon name="down" />
                </ControlButton>
              </li>
            )}
          </>
        )}
      </ul>
    </>
  );
}

/* ---------- The menu: step one, and the riff's step two ---------- */

type MenuProps = { v: number; item: ItemId; sh: Share; set: Set; close: () => void };

function setShare(set: Set, item: ItemId, f: (s: Share) => Share) {
  set((w) => ({ ...w, [item]: f(w[item]) }));
}
function toLevel(sh: Share, l: Level): Share {
  if (l === "public") return { level: "public", grants: [], until: new Date(Date.now() + 30 * DAY).toISOString() };
  if (l === "named") return { ...sh, level: "named", until: undefined };
  return { level: l, grants: [], until: undefined };
}

function StepMenu({ v, item, sh, set, close }: MenuProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const current = () => (sh.level === "named" ? sh.grants.map((g) => g.s) : []);
  const [draft, setDraftState] = useState<string[]>(current);
  const back = useRef<HTMLDivElement>(null);
  const setDraft = (f: (d: string[]) => string[]) => setDraftState(f);
  const toggle = (s: string) => setDraftState((d) => (d.includes(s) ? d.filter((x) => x !== s) : [...d, s]));
  const goBack = () => {
    setStep(1);
    requestAnimationFrame(() => back.current?.querySelector<HTMLElement>("[data-level-choice=named]")?.focus());
  };
  const pick = (l: Level) => {
    if (l === "named") {
      setDraftState(current());
      setStep(2);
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
    close();
  };
  const Body = v === 1 ? PickChips : v === 2 ? PickSections : PickCompact;
  return (
    <div className="ts-menu ts-steps" data-riff={v} data-step={step}>
      <div className="ts-step ts-step-1" ref={back} inert={step === 2 || undefined}>
        <p className="ah-view-offer-durations-head">Kuka näkee: {TITLE[item]}</p>
        <LevelList sh={sh} onPick={pick} />
        <p className="ts-frozen">
          {sh.level === "own" ? `Jaat aina version ${VERSION[item]}.` : `Jaettu versio ${VERSION[item]}.`} Agentin myöhemmät muutokset eivät näy jaossa.
        </p>
      </div>
      {step === 2 ? (
        <StepTwo item={item} sh={sh} draft={draft} onBack={goBack} onCommit={commit} count={v === 3}>
          <Body draft={draft} setDraft={setDraft} toggle={toggle} sh={sh} item={item} />
        </StepTwo>
      ) : null}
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

/** The internal level in the facts, in the production OfferSeen's class
 * and therefore its vertical-align: the glyph is a direct inline child of
 * the facts line as the production lock is, not inside a flex wrapper. */
function LevelGlyph({ sh, words }: { sh: Share; words?: boolean }) {
  const l = levelOf(sh.level);
  const g = liveGrants(sh);
  const label = sh.level === "named" ? `Valitut henkilöt: ${g.length}` : l.label;
  return words ? (
    <span className="ah-offer-seen ts-seen" data-level={sh.level} data-public="true">
      <Icon name={l.icon} />
      <span>{sh.level === "named" ? (g.length <= 3 ? g.map((x) => first(x.s)).join(", ") : `${g.length} valittua henkilöä`) : "Kaikki palvelimella"}</span>
    </span>
  ) : (
    <span className="ah-offer-seen ts-seen" data-level={sh.level} data-public="true" role="img" title={label} aria-label={label}>
      <Icon name={l.icon} />
      {sh.level === "named" ? <span className="ts-seen-n">{g.length}</span> : null}
    </span>
  );
}

/** Height reserved for the menu from the moment it opens: the second step
 * fits in it, so going to the second step and back moves neither edge. */
const MENU_H = 520;
const EDGE = 12;

/** One item's control: the trigger in the production row, and the menu as
 * a production popover that is a sheet on a phone (ah-choice-popover). */
function ShareControl({ v, item, place, host, w, set, open, onOpenChange, narrow }: {
  v: number; item: ItemId; place: "card" | "header"; host: HTMLElement | null; w: World; set: Set; open: boolean; onOpenChange: (o: boolean) => void; narrow: boolean;
}) {
  const sh = w[item];
  const anchor = useRef<HTMLSpanElement>(null);
  const [side, setSide] = useState<"bottom end" | "top end">("bottom end");
  // The side is decided once, before the popover mounts, from the room for
  // the reserved height; Aria is not allowed to flip it afterwards.
  const openMenu = () => {
    const r = anchor.current?.getBoundingClientRect();
    if (r) {
      const below = window.innerHeight - r.bottom - EDGE;
      const above = r.top - EDGE;
      setSide(below >= MENU_H || below >= above ? "bottom end" : "top end");
    }
    onOpenChange(true);
  };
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
      <LevelTrigger sh={sh} triggerRef={anchor} onOpen={openMenu} />
      <Popover
        triggerRef={anchor}
        isOpen={open}
        onOpenChange={onOpenChange}
        placement={side}
        shouldFlip={false}
        containerPadding={EDGE}
        className="ah-popover ah-choice-popover ts-pop"
        data-riff={v}
        data-side={side.split(" ")[0]}
        style={{ "--ts-menu-h": `${MENU_H}px` } as React.CSSProperties}
      >
        <AriaDialog className="ts-pop-body" aria-label={`Kuka näkee: ${TITLE[item]}`}>
          {narrow ? <span className="ts-grab" aria-hidden="true" /> : null}
          <StepMenu v={v} item={item} sh={sh} set={set} close={() => onOpenChange(false)} />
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

/** Scrolls the conversation so the survey card's top sits near the top,
 * the middle or the bottom of the visible conversation. */
function usePlace(place: Place, deps: unknown[]) {
  useLayoutEffect(() => {
    const go = () => {
      const card = document.querySelector<HTMLElement>("[data-item=kysely][data-place=card]");
      let s = card?.parentElement ?? null;
      while (s && !(s.scrollHeight > s.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      if (!card || !s) return;
      const box = s.getBoundingClientRect();
      const at = card.getBoundingClientRect().top - box.top + s.scrollTop;
      const want = place === "top" ? 16 : place === "mid" ? box.height * 0.45 : box.height - card.offsetHeight - 24;
      s.scrollTop = Math.max(0, at - want);
    };
    go();
    const t = window.setTimeout(go, 120);
    return () => window.clearTimeout(t);
  }, deps);
}

const EARLIER = [
  "Avaa syyskyselyn vastaukset kansiosta henkilosto/kysely-2026 ja kerro, montako vastausta tuli.",
  "Vastauksia on 212, vastausaste 78 %. Avovastauksia on 164; ne ovat tiedostossa avovastaukset.csv.",
  "Ryhmittele avovastaukset teemoittain ja poimi kustakin pari edustavaa lainausta.",
  "Teemoja on kolme: kokousten määrä, päällekkäiset raportit ja epäselvät vastuut projektien välillä. Lainaukset ovat kunkin teeman alla yhteenvedossa.",
  "Vertaa vielä kevääseen: mikä parani ja mikä heikkeni?",
  "Työn mielekkyys ja yhteistyö paranivat selvästi. Työkuorma heikkeni neljä pistettä, ja se näkyy myös avovastauksissa.",
];

// After the cards, so the card can be scrolled to the top of the view.
const LATER = [
  "Tee työkuormasta oma sivu ensi viikolla, kun Matti on katsonut tämän.",
  "Selvä. Teen sen, kun pyydät, ja käytän samoja vastauksia.",
  "Montako avovastausta mainitsi kokoukset?",
  "Kokoukset mainittiin 61 avovastauksessa, eniten tuotekehityksessä (24) ja asiakaspalvelussa (17).",
  "Lisää se yhteenvedon teemoihin luvuksi, älä vielä jaa uutta versiota.",
  "Lisäsin luvun teemaan. Jaettu versio pysyy ennallaan, kunnes jaat uuden.",
]

function OwnerScene({ v, w, set, step, place }: { v: number; w: World; set: Set; step: number; place: Place }) {
  const narrow = useNarrow();
  const [open, setOpen] = useState<ItemId | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [width, setWidth] = useState(560);
  const [header, setHeader] = useState<HTMLElement | null>(null);
  usePlace(place, [place, step, open]);
  const items = [
    ...EARLIER.map((t, i) => ({
      id: `e${i}`,
      kind: i % 2 ? "assistant" : "user",
      content: i % 2 ? <AssistantMessage onCopy={noop}><Markdown text={t} /></AssistantMessage> : <UserMessage sourceText={t} onCopy={noop} />,
    })),
    { id: "u1", kind: "user", content: <UserMessage sourceText="Tee syyskyselyn vastauksista yhteenveto, jonka voin näyttää Matille ja johtoryhmälle. Liitä budjettiehdotus samaan." onCopy={noop} /> },
    { id: "a1", kind: "assistant", content: <AssistantMessage onCopy={noop}><Markdown text="Tein yhteenvedon näkymäksi: vastausmäärät, osa-alueiden pisteet ja avovastausten teemat. Budjettiehdotus on samassa kansiossa kuin viime viikolla, päivitettynä." /></AssistantMessage> },
    ...(["kysely", "budjetti"] as ItemId[]).map((id) => ({
      id,
      kind: "notice",
      content: <OfferItem v={v} item={id} w={w} set={set} narrow={narrow} menu={menu} setMenu={setMenu} open={open === id} onToggle={() => setOpen((o) => (o === id ? null : id))} />,
    })),
    { id: "a2", kind: "assistant", content: <AssistantMessage streamState="complete" onCopy={noop}><Markdown text="Työkuorma on ainoa osa-alue, joka heikkeni keväästä. Kerro, jos haluat sen omaksi sivukseen." /></AssistantMessage> },
    ...LATER.map((t, i) => ({
      id: `l${i}`,
      kind: i % 2 ? "assistant" : "user",
      content: i % 2 ? <AssistantMessage streamState="complete" onCopy={noop}><Markdown text={t} /></AssistantMessage> : <UserMessage sourceText={t} onCopy={noop} />,
    })),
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
  const [place, setPlace] = useState<Place>("mid");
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
    setW(WORLDS[i]);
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
            {places.map(([id, l]) => (
              <button key={id} id={`pos-${id}`} type="button" aria-pressed={place === id} onClick={() => setPlace(id)} title={`Vierittää keskustelun niin, että kysely-kortti on näkymän ${l}`}>Kortti {l}</button>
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
          <OwnerScene key={`o${step}`} v={memo} w={w} set={set} step={step} place={place} />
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
