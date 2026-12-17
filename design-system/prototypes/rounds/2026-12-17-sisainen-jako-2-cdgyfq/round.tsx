import React, { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  Dialog as AriaDialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
  Popover,
} from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Shares.css";
import "../../../../web/src/components/Multiplayer.css";
import "../../../../web/src/components/ChoiceMenu.css";
import type { AgentNavModel } from "../../../../web/src/components/Navigation";
import type { FileOfferSummary, OfferState } from "../../../../web/src/app/fileOffers";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { offerFacts, offerKind } from "../../../../web/src/components/FileOffer";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OfferActions, OfferCard, OfferMark } from "../../../../web/src/components/OfferCard";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { Button, Checkbox, TextArea } from "../../../../web/src/components/Primitives";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { type ViewSummary, viewDownload, viewFacts } from "../../../../web/src/components/ViewOffer";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { factSeparator } from "../../../../web/src/i18n/facts";
import { statusText } from "../../../../web/src/text/status";
import "./round.css";

// share-within-server, round 2: direction Taso on the production components.
// Round 1 drew the cards itself and Jari could not judge it against the
// real thing. Here the conversation, the offer cards (OfferCard with the
// production facts, marks and icon row), the panel (ViewSplit, ViewHeader),
// the Tuotokset page (PlaceHeader, Segmented and the sh-* markup of
// SharesPage), the rail (AppShell, WorkspaceRail with its places) and the
// Kutsu list (the InviteDialog's ah-mp-list with PersonAvatar) are
// production. Round-own are only the level control and what it opens,
// the recipient's response, and the fake view content inside the frame.
//
// The three riffs differ in where the share lives on those components:
// 1 Valikko, the globe's place in the icon row opens a level menu;
// 2 Rivillä, the level is words on the card's facts line, people and their
//   responses are a status line on the card;
// 3 Otsake, the card shows only the level, and sharing is managed in the
//   open panel's header and a sheet under it.

export const title = "Jakaminen palvelimen sisällä 2 · Taso oikeissa korteissa";
export const check = {
  ready: ".ts-app [data-testid=view-offer]",
  clicks: [
    [
      "#hover", "[data-item=kysely] [data-testid=share-level]", "[data-level-choice=named]",
      "[data-person=matti] [data-testid=invite-person-add]", "[data-person=sanna] [data-testid=invite-person-add]",
      "[data-testid=share-people-done]",
      "#step-2", "[data-row=kysely]", "[data-testid=share-open]", "[data-testid=share-respond]", "[data-respond=ok]", "[data-testid=share-send]",
      "#step-3", "[data-testid=share-notice-forward]", "#theme-contrast", "[data-item=kysely] [data-testid=share-level]",
    ],
    [
      "[data-item=kysely] [data-testid=share-level]", "[data-level-choice=named]",
      "[data-person=matti] .ah-checkbox", "[data-person=jussi] .ah-checkbox", "[data-testid=share-people-done]",
      "#step-2", "[data-row=kysely]", "[data-testid=share-open]", "[data-respond=changes]", "[data-testid=share-send]",
      "#step-3", "#theme-contrast", "[data-item=kysely] [data-testid=share-level]", "[data-withdraw=jussi]",
    ],
    [
      "#hover", "[data-item=kysely] [data-testid=share-level]", "[data-testid=share-sheet] [data-testid=segment-named]",
      "[data-person=matti] [data-testid=invite-person-add]", "[data-person=leena] [data-testid=invite-person-add]",
      "#step-2", "[data-row=kysely]", "[data-testid=share-open]", "[data-respond=ok]", "[data-testid=share-send]",
      "#step-3", "[data-withdraw=leena]", "#theme-contrast",
    ],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Valikko", "2 Rivillä", "3 Otsake"];
const axes = [
  "Tason valinta on maapallon paikalla kortin kuvakkeissa ja paneelin otsakkeessa. Ihmiset valitaan Kutsu-listasta yksi kerrallaan; kuka näkee ja vastaukset ovat samassa valikossa.",
  "Taso on sanoina kortin tietorivillä. Ihmiset valitaan rastein; heidän tilansa ja vastauksensa näkyvät kortilla koko ajan.",
  "Kortti näyttää vain tason. Jako hoidetaan avatun paneelin otsakkeesta: alle avautuu jakolevy, jossa taso, ihmiset ja vastaukset.",
];
const steps = ["Aino jakaa", "Matti avaa", "Aino seuraa"];

/* ---------- Fictional people and items on one server. ---------- */

type Person = { subject: string; name: string; note?: string };
const AINO: Person = { subject: "aino", name: "Aino Lehto" };
const PEOPLE: Person[] = [
  { subject: "matti", name: "Matti Korhonen", note: "Mukana keskustelussa" },
  { subject: "sanna", name: "Sanna Virtanen" },
  { subject: "jussi", name: "Jussi Niemi" },
  { subject: "leena", name: "Leena Mäkinen" },
  { subject: "oskari", name: "Oskari Heinonen" },
  { subject: "pekka", name: "Pekka Salo" },
];
const person = (s: string) => [AINO, ...PEOPLE].find((p) => p.subject === s)!;
const first = (s: string) => person(s).name.split(" ")[0];

const created = "2026-12-17T08:42:00Z";
const VIEW: ViewSummary = {
  view_id: "v-kysely",
  title: "Syyskyselyn yhteenveto",
  entry: "index.html",
  files: 3,
  bytes: 188_400,
  created_at: created,
};
const FILES: FileOfferSummary = {
  offer_id: "f-budjetti",
  title: "Budjetti 2027",
  folder: "budjetti-2027",
  files: 3,
  bytes: 1_240_000,
  created_at: "2026-12-09T12:05:00Z",
  conversation_id: "c1",
};
const FILES_STATE: OfferState = {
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
const VERSION: Record<ItemId, string> = { kysely: "17.12. klo 10.42", budjetti: "9.12. klo 14.05" };
const TITLE: Record<ItemId, string> = { kysely: VIEW.title, budjetti: FILES.title };

type Level = "own" | "named" | "server" | "public";
const LEVELS: { id: Level; label: string; short: string; icon: IconName; desc: string }[] = [
  { id: "own", label: "Vain sinä", short: "Vain sinä", icon: "lock", desc: "Kukaan muu ei näe tätä." },
  { id: "named", label: "Valitut henkilöt", short: "Valitut", icon: "users", desc: "Valitsemasi tämän palvelimen käyttäjät, kirjautuneina." },
  { id: "server", label: "Kaikki palvelimella", short: "Kaikki palvelimella", icon: "server", desc: "Jokainen tälle palvelimelle kirjautuva, myös myöhemmin liittyvät." },
  { id: "public", label: "Julkinen linkki", short: "Julkinen", icon: "globe", desc: "Ylläpitäjä on ottanut julkiset linkit pois käytöstä tällä palvelimella." },
];
const level = (id: Level) => LEVELS.find((l) => l.id === id)!;

/** The state the three steps of one riff look at. */
type Resp = { kind: "ok" | "changes"; text: string; at: string };
type Share = { level: Level; people: string[]; withdrawn: string[] };
type World = { items: Record<ItemId, Share>; response?: Resp; touched: boolean };
const FRESH: World = {
  items: { kysely: { level: "own", people: [], withdrawn: [] }, budjetti: { level: "named", people: ["matti", "jussi"], withdrawn: [] } },
  touched: false,
};
/** Steps 2–3 show a share made in step 1, or this one when it was skipped. */
const shared = (w: World): World =>
  w.touched && w.items.kysely.level !== "own"
    ? w
    : { ...w, items: { ...w.items, kysely: { level: "named", people: ["matti", "sanna", "jussi"], withdrawn: [] } } };
const SEED_RESP: Resp = { kind: "ok", text: "Näyttää hyvältä, viedään torstain johtoryhmään.", at: "11.05" };
const live = (s: Share) => s.people.filter((p) => !s.withdrawn.includes(p));

/** What one recipient has done, as the owner sees it. */
function status(w: World, item: ItemId, s: string, follow: boolean): { text: string; icon?: IconName; tone?: string } {
  const share = w.items[item];
  if (share.withdrawn.includes(s)) return { text: "Poistettu jaosta · ei enää näe tätä", tone: "gone" };
  if (!follow) return { text: "Ei ole vielä avannut" };
  if (item === "kysely" && s === "matti") {
    const r = w.response ?? SEED_RESP;
    return r.kind === "ok"
      ? { text: `Hyväksyi ${r.at}${r.text ? ` · ”${r.text}”` : ""}`, icon: "check", tone: "ok" }
      : { text: `Pyytää muutoksia ${r.at}${r.text ? ` · ”${r.text}”` : ""}`, icon: "pencil", tone: "warn" };
  }
  if (s === "jussi") return { text: "Avasi 10.58", icon: "eye" };
  return { text: "Ei ole vielä avannut" };
}

/* ---------- Shared small pieces ---------- */

/** The level as the production facts glyph (the same class as OfferSeen). */
function LevelGlyph({ share }: { share: Share }) {
  const l = level(share.level);
  const n = live(share).length;
  const label = share.level === "named" ? `${l.label}: ${live(share).map(first).join(", ")}` : l.label;
  return (
    <span className="ah-offer-seen ts-seen" data-level={share.level} role="img" title={label} aria-label={label}>
      <Icon name={l.icon} />
      {share.level === "named" && n ? <span className="ts-seen-n">{n}</span> : null}
    </span>
  );
}

/** Renders children at the end of the card's facts line, as earlier rounds
 * placed a direction's piece inside an unchanged production card. */
function InFacts({ host, children }: { host: HTMLElement | null; children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const target = host?.querySelector<HTMLElement>(".ah-offer-body > .ah-offer-facts");
    if (!target) return;
    const span = document.createElement("span");
    span.className = "ts-own-facts";
    target.append(span);
    setSlot(span);
    return () => {
      span.remove();
      setSlot(null);
    };
  }, [host]);
  return slot ? createPortal(children, slot) : null;
}

/** One level row in the level menu: the production single-choice item look. */
function LevelChoices({ value, onPick }: { value: Level; onPick: (l: Level) => void }) {
  return (
    <div className="ts-levels" role="radiogroup" aria-label="Kuka näkee">
      {LEVELS.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={value === l.id}
          disabled={l.id === "public"}
          className="ts-level"
          data-level-choice={l.id}
          onClick={() => onPick(l.id)}
        >
          <span className="ah-single-choice-mark" aria-hidden="true">{value === l.id ? "✓" : ""}</span>
          <Icon name={l.icon} />
          <span className="ts-level-text">
            <strong>{l.label}</strong>
            <span>{l.desc}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Who has it, as the owner sees each person: avatar, name, what they did. */
function PeopleStatus({ w, item, follow, onWithdraw, onEdit }: {
  w: World; item: ItemId; follow: boolean; onWithdraw: (s: string) => void; onEdit?: () => void;
}) {
  const share = w.items[item];
  return (
    <div className="ts-who">
      <ul className="ah-mp-list ts-who-list">
        {share.people.map((s) => {
          const st = status(w, item, s, follow);
          const gone = share.withdrawn.includes(s);
          return (
            <li key={s} data-person={s} data-gone={gone || undefined}>
              <PersonAvatar subject={s} name={person(s).name} />
              <span className="ah-mp-person">
                <strong>{person(s).name}</strong>
                <span className="ts-st" data-tone={st.tone}>
                  {st.icon ? <Icon name={st.icon} /> : null}
                  {st.text}
                </span>
              </span>
              {gone ? null : (
                <span className="ts-who-x">
                  <ControlButton size="row" variant="quiet" className="ah-offer-ib" data-withdraw={s} aria-label={`Poista ${person(s).name} jaosta`} title={`Poista ${first(s)} jaosta`} onPress={() => onWithdraw(s)}>
                    <Icon name="cross" />
                  </ControlButton>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {onEdit ? (
        <ControlButton size="row" variant="quiet" data-testid="share-edit-people" onPress={onEdit}>
          <Icon name="plus" /> Lisää henkilöitä
        </ControlButton>
      ) : null}
    </div>
  );
}

/** "Jaat version …": the frozen-copy promise, the same wording everywhere. */
function Frozen({ item }: { item: ItemId }) {
  return (
    <p className="ts-frozen">
      <Icon name="lock" />
      <span>Jaat version {VERSION[item]}. Agentin myöhemmät muutokset eivät näy jaossa.</span>
    </p>
  );
}

/* ---------- Picking people: the Kutsu list ---------- */

/** The production InviteDialog's look (OwnerModal: ah-overlay, ah-modal,
 * ah-dialog, ah-mp-list with PersonAvatar). Riff 1 and 3 add with one press
 * per person as Kutsu does; riff 2 ticks people and shares them at once. */
function PeopleDialog({ v, item, w, set, onClose }: {
  v: number; item: ItemId; w: World; set: (f: (w: World) => World) => void; onClose: () => void;
}) {
  const share = w.items[item];
  const [ticked, setTicked] = useState<string[]>(share.people);
  const [q, setQ] = useState("");
  const shown = PEOPLE.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  const add = (s: string) =>
    set((x) => ({ ...x, touched: true, items: { ...x.items, [item]: { level: "named", people: [...x.items[item].people.filter((p) => p !== s), s], withdrawn: x.items[item].withdrawn.filter((p) => p !== s) } } }));
  const remove = (s: string) =>
    set((x) => ({ ...x, items: { ...x.items, [item]: { ...x.items[item], people: x.items[item].people.filter((p) => p !== s) } } }));
  const commit = () => {
    set((x) => ({ ...x, touched: true, items: { ...x.items, [item]: { level: ticked.length ? "named" : "own", people: ticked, withdrawn: [] } } }));
    onClose();
  };
  return (
    <ModalOverlay className="ah-overlay" isDismissable isOpen onOpenChange={(o) => { if (!o) onClose(); }}>
      <Modal className="ah-modal">
        <AriaDialog className="ah-dialog ts-people" data-testid="share-people" aria-label="Jaa henkilöille">
          <Heading slot="title">Jaa henkilöille</Heading>
          <p>
            {TITLE[item]} näkyy valitsemillesi tämän palvelimen käyttäjille, kun he ovat kirjautuneina. He näkevät sen vain luettavana.
          </p>
          <input className="ts-search" placeholder="Hae nimellä" aria-label="Hae nimellä" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="ah-mp-list">
            {shown.map((p) => {
              const on = v === 2 ? ticked.includes(p.subject) : share.people.includes(p.subject) && !share.withdrawn.includes(p.subject);
              return (
                <li key={p.subject} data-testid="invite-person" data-person={p.subject}>
                  {v === 2 ? (
                    <span className="ts-tick">
                      <Checkbox label="" checked={on} onChange={(c) => setTicked((t) => (c ? [...t, p.subject] : t.filter((s) => s !== p.subject)))} />
                    </span>
                  ) : null}
                  <PersonAvatar subject={p.subject} name={p.name} />
                  <span className="ah-mp-person">
                    <strong>{p.name}</strong>
                    {on && v !== 2 ? <span>Näkee tämän</span> : p.note ? <span>{p.note}</span> : null}
                  </span>
                  {v === 2 ? null : (
                    <span className="ah-mp-row-actions">
                      {on ? (
                        <Button data-testid="invite-person-remove" size="row" variant="quiet" label="Poista" onPress={() => remove(p.subject)} />
                      ) : (
                        <Button data-testid="invite-person-add" size="row" variant="secondary" label="Lisää" onPress={() => add(p.subject)} />
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <Frozen item={item} />
          <div className="ah-dialog-actions">
            {v === 2 ? (
              <>
                <Button data-testid="share-people-cancel" size="page" variant="secondary" label="Peruuta" onPress={onClose} />
                <Button data-testid="share-people-done" size="page" label={ticked.length ? `Jaa ${ticked.length} henkilölle` : "Jaa"} onPress={commit} />
              </>
            ) : (
              <Button data-testid="share-people-done" size="page" variant="secondary" label="Valmis" onPress={onClose} />
            )}
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/* ---------- The level control, per riff ---------- */

type Ctl = {
  v: number;
  item: ItemId;
  w: World;
  set: (f: (w: World) => World) => void;
  follow: boolean;
  /** Riff 3: open the panel and its share sheet. */
  onSheet?: () => void;
  place: "card" | "header";
};

function setLevel(set: Ctl["set"], item: ItemId, l: Level) {
  set((x) => ({ ...x, touched: true, items: { ...x.items, [item]: { ...x.items[item], level: l } } }));
}
function withdraw(set: Ctl["set"], item: ItemId, s: string) {
  set((x) => ({ ...x, items: { ...x.items, [item]: { ...x.items[item], withdrawn: [...x.items[item].withdrawn, s] } } }));
}

/** Riff 1 and 2: a popover with the levels and, when people are chosen,
 * who has it. Riff 1's trigger is an icon in the globe's place; riff 2's is
 * the level in words on the facts line, like the publication's date. */
function LevelMenu({ v, item, w, set, follow, place }: Ctl) {
  const share = w.items[item];
  const l = level(share.level);
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState(false);
  const pick = (next: Level) => {
    setLevel(set, item, next);
    if (next === "named") {
      setOpen(false);
      setPicking(true);
    }
  };
  const words = v === 2;
  const peopleWords = share.level === "named" && live(share).length ? live(share).map(first).join(", ") : l.short;
  return (
    <>
      <DialogTrigger isOpen={open} onOpenChange={setOpen}>
        <ControlButton
          size="row"
          variant="quiet"
          className={words ? "ts-level-words" : "ah-offer-ib"}
          data-testid="share-level"
          data-level={share.level}
          aria-label={`Kuka näkee: ${l.label}`}
          title={words ? undefined : `Kuka näkee: ${l.label}`}
        >
          <Icon name={l.icon} />
          {words ? <span className="ts-level-words-t">{peopleWords}</span> : null}
          {words ? <span aria-hidden="true" className="ah-menu-chevron" /> : null}
        </ControlButton>
        <Popover placement={place === "card" ? "bottom end" : "bottom end"} className="ah-popover ts-pop">
          <AriaDialog className="ts-pop-body" aria-label={`Kuka näkee: ${TITLE[item]}`}>
            <p className="ah-view-offer-durations-head">Kuka näkee: {TITLE[item]}</p>
            <LevelChoices value={share.level} onPick={pick} />
            {share.level === "named" && share.people.length ? (
              <>
                <p className="ah-view-offer-durations-head">Jaettu henkilöille</p>
                <PeopleStatus
                  w={w}
                  item={item}
                  follow={follow}
                  onWithdraw={(s) => withdraw(set, item, s)}
                  onEdit={() => {
                    setOpen(false);
                    setPicking(true);
                  }}
                />
              </>
            ) : null}
            {share.level !== "own" ? <Frozen item={item} /> : null}
          </AriaDialog>
        </Popover>
      </DialogTrigger>
      {picking ? <PeopleDialog v={v} item={item} w={w} set={set} onClose={() => setPicking(false)} /> : null}
    </>
  );
}

/** Riff 3: on the card and in the header the level is an icon that opens
 * the panel's share sheet. */
function SheetButton({ item, w, onSheet, place }: Ctl) {
  const share = w.items[item];
  const l = level(share.level);
  return (
    <ControlButton
      size="row"
      variant="quiet"
      className={place === "header" ? "ts-share-btn" : "ah-offer-ib"}
      data-testid="share-level"
      data-level={share.level}
      aria-label={`Jaa · ${l.label}`}
      title={`Jaa · ${l.label}`}
      onPress={() => onSheet?.()}
    >
      <Icon name={l.icon} />
      {place === "header" ? <span>Jaa</span> : null}
    </ControlButton>
  );
}

function LevelControl(p: Ctl) {
  return p.v === 3 ? <SheetButton {...p} /> : <LevelMenu {...p} />;
}

/** Riff 3's sheet under the panel header: level as the production
 * Segmented, the Kutsu list inline, and who has it with their responses. */
function ShareSheet({ item, w, set, follow, onClose }: Ctl & { onClose: () => void }) {
  const share = w.items[item];
  const [q, setQ] = useState("");
  const add = (s: string) =>
    set((x) => ({ ...x, touched: true, items: { ...x.items, [item]: { level: "named", people: [...x.items[item].people.filter((p) => p !== s), s], withdrawn: x.items[item].withdrawn.filter((p) => p !== s) } } }));
  const others = PEOPLE.filter((p) => !share.people.includes(p.subject) && p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <section className="ts-sheet" aria-label="Jako" data-testid="share-sheet">
      <div className="ts-sheet-head">
        <strong>Kuka näkee</strong>
        <ControlButton size="row" variant="quiet" className="ah-offer-ib" aria-label="Sulje jako" title="Sulje jako" data-testid="share-sheet-close" onPress={onClose}>
          <Icon name="cross" />
        </ControlButton>
      </div>
      <div className="ts-seg">
        <Segmented
          size="row"
          label="Kuka näkee"
          value={share.level}
          options={LEVELS.map((l) => ({ id: l.id, label: l.short, icon: <Icon name={l.icon} />, isDisabled: l.id === "public", title: l.desc }))}
          onChange={(l) => setLevel(set, item, l)}
        />
      </div>
      <p className="ts-sheet-desc" data-level-choice-desc>
        {level(share.level).desc}
      </p>
      {share.level === "named" ? (
        <>
          {share.people.length ? (
            <PeopleStatus w={w} item={item} follow={follow} onWithdraw={(s) => withdraw(set, item, s)} />
          ) : null}
          <input className="ts-search" placeholder="Lisää henkilö nimellä" aria-label="Lisää henkilö nimellä" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="ah-mp-list ts-sheet-add">
            {others.map((p) => (
              <li key={p.subject} data-person={p.subject}>
                <PersonAvatar subject={p.subject} name={p.name} />
                <span className="ah-mp-person">
                  <strong>{p.name}</strong>
                  {p.note ? <span>{p.note}</span> : null}
                </span>
                <span className="ah-mp-row-actions">
                  <Button data-testid="invite-person-add" size="row" variant="secondary" label="Lisää" onPress={() => add(p.subject)} />
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {share.level !== "own" ? <Frozen item={item} /> : null}
    </section>
  );
}

/* ---------- The owner's conversation ---------- */

function OfferItem({ ctl, open, onToggle, hover }: { ctl: Ctl; open: boolean; onToggle: () => void; hover: boolean }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const { v, item, w } = ctl;
  const share = w.items[item];
  const isView = item === "kysely";
  const facts = isView ? viewFacts(VIEW) : offerFacts(FILES, FILES_STATE);
  const follow = ctl.follow;
  const responses =
    v === 2 && share.level === "named" && share.people.length ? (
      <span className="ts-card-status" data-testid="share-card-status">
        {share.people.map((s) => {
          const st = status(w, item, s, follow);
          return (
            <span key={s} className="ts-card-person" data-tone={st.tone} data-person-status={s}>
              <PersonAvatar subject={s} name={person(s).name} />
              <span>
                <b>{first(s)}</b> {st.text.replace(/ · ”.*$/, "").toLowerCase()}
              </span>
            </span>
          );
        })}
      </span>
    ) : null;
  return (
    <div className="ts-offer" ref={setHost} data-item={item} data-hover={hover || undefined}>
      <OfferCard
        data-testid={isView ? "view-offer" : "file-offer"}
        aria-label={TITLE[item]}
        kind={isView ? "view" : offerKind(FILES, FILES_STATE)}
        title={TITLE[item]}
        facts={facts}
        open={open}
        onToggle={onToggle}
        status={responses}
        actions={
          <span className="ts-acts">
            {v !== 2 ? <LevelControl {...ctl} place="card" /> : null}
            <OfferActions label={TITLE[item]} onTab={noop} download={isView ? viewDownload(VIEW) : { href: "#", name: "budjetti-2027.zip", label: "Lataa zip" }} />
          </span>
        }
      />
      <InFacts host={host}>{v === 2 ? <LevelControl {...ctl} place="card" /> : <LevelGlyph share={share} />}</InFacts>
    </div>
  );
}

function ReportMock() {
  const bars = [
    ["Työn mielekkyys", 82],
    ["Johtamisen selkeys", 64],
    ["Työkuorma", 47],
    ["Yhteistyö tiimien välillä", 71],
  ] as const;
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
    agentId: "a-kysely",
    href: "/c/a-kysely",
    title: "Syyskyselyn analyysi",
    workspaceId: "henkilosto",
    workspaceName: "Henkilöstö",
    changedAt: Date.now() - 60_000,
    activity: "idle",
    activityLabel: "",
    controlLabel: "",
    detail: "",
    selected: true,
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

function OwnerScene({ v, w, set, follow, hover }: { v: number; w: World; set: (f: (w: World) => World) => void; follow: boolean; hover: boolean }) {
  const [open, setOpen] = useState<ItemId | null>(follow && v === 3 ? "kysely" : null);
  const [sheet, setSheet] = useState(follow && v === 3);
  const [width, setWidth] = useState(560);
  const [forwarded, setForwarded] = useState(false);
  const [draft, setDraft] = useState("");
  const ctl = (item: ItemId): Ctl => ({
    v, item, w, set, follow, place: "card",
    onSheet: () => {
      setOpen(item);
      setSheet(true);
    },
  });
  const resp = w.response ?? SEED_RESP;
  const notice = follow ? (
    <div className="ts-notice" data-testid="share-notice">
      <p className="ah-mp-line" role="note">
        <span className="ah-mp-line-mark" aria-hidden="true" />
        {resp.kind === "ok" ? "Matti Korhonen hyväksyi" : "Matti Korhonen pyytää muutoksia:"} {VIEW.title} (versio {VERSION.kysely}) klo {resp.at}
        {resp.text ? `: ”${resp.text}”` : ""}
      </p>
      {forwarded ? (
        <span className="ts-notice-done">Viety agentille</span>
      ) : (
        <ControlButton size="row" variant="quiet" data-testid="share-notice-forward" onPress={() => {
          setForwarded(true);
          setDraft(`Matti ${resp.kind === "ok" ? "hyväksyi syyskyselyn yhteenvedon" : "pyysi muutoksia syyskyselyn yhteenvetoon"}${resp.text ? `: ”${resp.text}”` : "."}`);
        }}>
          <Icon name="reply" /> Vie agentille
        </ControlButton>
      )}
    </div>
  ) : null;
  const items = [
    { id: "u1", kind: "user", content: <UserMessage sourceText="Tee syyskyselyn vastauksista yhteenveto, jonka voin näyttää Matille ja johtoryhmälle. Liitä budjettiehdotus samaan." onCopy={noop} /> },
    { id: "a1", kind: "assistant", content: <AssistantMessage onCopy={noop}><Markdown text="Tein yhteenvedon näkymäksi: vastausmäärät, osa-alueiden pisteet ja avovastausten teemat. Budjettiehdotus on samassa kansiossa kuin viime viikolla, päivitettynä." /></AssistantMessage> },
    ...(["kysely", "budjetti"] as ItemId[]).map((id) => ({
      id,
      kind: "notice",
      content: <OfferItem ctl={ctl(id)} hover={hover} open={open === id} onToggle={() => { setOpen((o) => (o === id ? null : id)); setSheet(false); }} />,
    })),
    { id: "a2", kind: "assistant", content: <AssistantMessage streamState="complete" onCopy={noop}><Markdown text="Työkuorma on ainoa osa-alue, joka heikkeni keväästä. Kerro, jos haluat sen omaksi sivukseen." /></AssistantMessage> },
    ...(notice ? [{ id: "n1", kind: "notice", content: notice }] : []),
  ];
  const share = open ? w.items[open] : undefined;
  const headerCtl = open ? { ...ctl(open), place: "header" as const } : undefined;
  const panel = open && share && headerCtl ? (
    <section className="ah-view-pane" aria-label={TITLE[open]} data-testid="view-panel">
      <ViewHeader
        kind={open === "kysely" ? "view" : "folder"}
        title={TITLE[open]}
        facts={
          <>
            {(open === "kysely" ? viewFacts(VIEW) : offerFacts(FILES, FILES_STATE)).join(factSeparator())}
            {factSeparator()}
            {v === 2 ? <LevelControl {...headerCtl} /> : <LevelGlyph share={share} />}
            {v !== 2 && share.level === "named" ? <span className="ts-head-people"> {live(share).map(first).join(", ")}</span> : null}
          </>
        }
        expanded={false}
        onToggleExpanded={noop}
        onClose={() => setOpen(null)}
        actions={
          <span className="ts-acts">
            {v === 1 ? <LevelControl {...headerCtl} /> : null}
            {v === 3 ? <SheetButton {...headerCtl} onSheet={() => setSheet((s) => !s)} /> : null}
            <OfferActions label={TITLE[open]} onTab={noop} download={open === "kysely" ? viewDownload(VIEW) : undefined} />
          </span>
        }
      />
      {v === 3 && sheet ? <ShareSheet {...headerCtl} onClose={() => setSheet(false)} /> : null}
      <div className="ah-view-frame ts-frame">{open === "kysely" ? <ReportMock /> : <FilesMock />}</div>
      <p className="ah-view-note">Sisältö on erillään Habitatista eikä pääse verkkoon.</p>
    </section>
  ) : null;
  return (
    <AppShell
      mobileTitle="Syyskyselyn analyysi"
      rail={<OwnerRail />}
      main={
        <ViewSplit open={!!open} expanded={false} width={width} min={360} max={900} panel={panel} onResize={(n) => setWidth(n)} onReset={() => setWidth(560)} onShowConversation={noop}>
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
            <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={noop} onSteer={noop} onFollowUp={noop} />
          </ConversationFrame>
        </ViewSplit>
      }
    />
  );
}

/* ---------- The recipient: Tuotokset › Jaettu sinulle ---------- */

type Row = {
  id: string;
  title: string;
  kind: "view" | "folder" | "file";
  when: string;
  fact: string;
  state: "shared" | "private" | "public";
  from?: string;
  level?: Level;
  fresh?: boolean;
};
const SHARED_ROWS: Row[] = [
  { id: "kysely", title: VIEW.title, kind: "view", when: "ke 17.12. klo 10.42", fact: "Näkymä", state: "shared", from: "aino", level: "named", fresh: true },
  { id: "budjetti", title: FILES.title, kind: "folder", when: "ti 9.12. klo 14.05", fact: "3 tiedostoa", state: "shared", from: "aino", level: "named" },
  { id: "loma", title: "Lomakalenteri 2027", kind: "view", when: "ma 15.12. klo 9.20", fact: "Näkymä", state: "shared", from: "oskari", level: "server" },
];
const OWN_ROWS: Row[] = [
  { id: "kurssit", title: "Kevään kurssitarjonta", kind: "view", when: "ma 15.12. klo 13.10", fact: "Näkymä", state: "private" },
  { id: "matka", title: "Matkalaskut marraskuu", kind: "file", when: "pe 12.12. klo 8.55", fact: "PDF", state: "private" },
];

const othersText = (n: number) => (n ? `Sinulle ja ${n} muulle` : "Vain sinulle");

function RecipientRail({ fresh }: { fresh: boolean }) {
  const status = useText(statusText);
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
          { id: "shares", testId: "rail-shares", label: "Tuotokset", href: "/shares", current: true, count: fresh ? "1" : undefined, said: fresh ? "1 uusi jako" : undefined },
        ],
        search: { label: "Hae", keyHint: "/", onOpen: noop },
        filter: false,
      }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: "Matti Korhonen", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
    >
      <WorkspaceNavRow name="Opetus" href="/workspaces/opetus" />
    </WorkspaceRail>
  );
}

/** The recipient's response. Riff 1: a Vastaa popover in the header;
 * riff 2: both answers as buttons in the header; riff 3: a bar at the
 * foot of the panel. The form is the same. */
function RespondForm({ kind, onKind, onSend, onCancel }: {
  kind?: Resp["kind"]; onKind: (k: Resp["kind"]) => void; onSend: (text: string) => void; onCancel?: () => void;
}) {
  const [text, setText] = useState("");
  return (
    <div className="ts-respond" data-testid="share-respond-form">
      <div className="ts-respond-choice" role="radiogroup" aria-label="Vastauksesi">
        <ControlButton size="row" variant={kind === "ok" ? "primary" : "secondary"} data-respond="ok" aria-pressed={kind === "ok"} onPress={() => onKind("ok")}>
          <Icon name="check" /> Hyväksyn
        </ControlButton>
        <ControlButton size="row" variant={kind === "changes" ? "primary" : "secondary"} data-respond="changes" aria-pressed={kind === "changes"} onPress={() => onKind("changes")}>
          <Icon name="pencil" /> Pyydän muutoksia
        </ControlButton>
      </div>
      {kind ? (
        <>
          <TextArea label="Kommentti (valinnainen)" value={text} onChange={setText} rows={2} placeholder={kind === "ok" ? "Esim. viedään torstain johtoryhmään" : "Mitä pitäisi muuttaa?"} />
          <p className="ts-respond-note">Vastaus koskee versiota {VERSION.kysely}. Aino näkee sen jaossa ja keskustelussaan.</p>
          <div className="ts-respond-actions">
            {onCancel ? <Button data-testid="share-respond-cancel" size="row" variant="quiet" label="Peruuta" onPress={onCancel} /> : null}
            <Button data-testid="share-send" size="row" label="Lähetä vastaus" onPress={() => onSend(text.trim() || (kind === "ok" ? "" : "Lisää vertailu kevääseen jokaiselle osa-alueelle."))} />
          </div>
        </>
      ) : null}
    </div>
  );
}

function Answered({ r, onChange }: { r: Resp; onChange: () => void }) {
  return (
    <p className="ts-answered" data-tone={r.kind === "ok" ? "ok" : "warn"} data-testid="share-answered">
      <Icon name={r.kind === "ok" ? "check" : "pencil"} />
      <span>{r.kind === "ok" ? "Hyväksyit" : "Pyysit muutoksia"} {r.at}{r.text ? ` · ”${r.text}”` : ""}</span>
      <ControlButton size="row" variant="quiet" data-testid="share-answer-change" onPress={onChange}>Muuta</ControlButton>
    </p>
  );
}

function RecipientScene({ v, w, set }: { v: number; w: World; set: (f: (w: World) => World) => void }) {
  const narrow = useNarrow();
  const [filter, setFilter] = useState<"all" | "public" | "private" | "shared">("shared");
  const [selected, setSelected] = useState<string | null>(narrow ? null : "kysely");
  const [opened, setOpened] = useState(false);
  const [seen, setSeen] = useState(false);
  const [width, setWidth] = useState(620);
  const [kind, setKind] = useState<Resp["kind"]>();
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(false);
  const fresh = !seen;
  const r = w.response;
  const send = (text: string) => {
    if (!kind) return;
    set((x) => ({ ...x, response: { kind, text, at: "11.05" } }));
    setAsking(false);
    setEditing(false);
  };
  const form = (onCancel?: () => void) =>
    r && !editing ? (
      <Answered r={r} onChange={() => { setEditing(true); setKind(r.kind); }} />
    ) : (
      <RespondForm kind={kind} onKind={setKind} onSend={send} onCancel={onCancel} />
    );
  const rows = filter === "shared" ? SHARED_ROWS : filter === "private" ? OWN_ROWS : filter === "public" ? [] : [...SHARED_ROWS, ...OWN_ROWS];
  const groups: { id: string; head: ReactNode; meta: string; rows: Row[]; when: string }[] = [];
  for (const from of ["aino", "oskari"]) {
    const g = rows.filter((x) => x.from === from);
    if (g.length) groups.push({ id: from, head: <span className="ts-from"><PersonAvatar subject={from} name={person(from).name} /> {person(from).name}</span>, meta: `jakoi sinulle · ${g.length} ${g.length === 1 ? "tuotos" : "tuotosta"}`, rows: g, when: g[0].when.split(" klo")[0] });
  }
  const own = rows.filter((x) => !x.from);
  if (own.length) groups.push({ id: "own", head: "Kevään kurssit", meta: "Opetus · 2 tuotosta", rows: own, when: "ma 15.12." });
  const sel = [...SHARED_ROWS, ...OWN_ROWS].find((x) => x.id === selected);
  const state = (row: Row) => (
    <span className="sh-state ts-state" data-state={row.state === "shared" ? "shared" : row.state}>
      <Icon name={row.state === "shared" ? level(row.level ?? "named").icon : "lock"} />
      {row.state === "shared"
        ? `${row.level === "server" ? "Kaikille palvelimella" : othersText(row.id === "kysely" ? Math.max(0, live(w.items.kysely).length - 1) : 1)}${row.id === "kysely" && fresh ? " · uusi" : ""}`
        : "Vain sinä"}
    </span>
  );
  const isKysely = sel?.id === "kysely";
  const panel = opened && isKysely ? (
    <section className="ah-view-pane" aria-label={VIEW.title} data-testid="view-panel">
      <ViewHeader
        title={VIEW.title}
        facts={
          <>
            <span className="ts-from-inline"><PersonAvatar subject="aino" name={AINO.name} /> Aino Lehto jakoi {VERSION.kysely}</span>
            {factSeparator()}
            Vain luku
          </>
        }
        expanded={false}
        onToggleExpanded={noop}
        onClose={() => setOpened(false)}
        actions={
          <span className="ts-acts">
            {v === 1 ? (
              <DialogTrigger isOpen={asking} onOpenChange={setAsking}>
                <ControlButton size="row" variant={r ? "quiet" : "secondary"} data-testid="share-respond" className="ts-respond-btn">
                  <Icon name={r ? (r.kind === "ok" ? "check" : "pencil") : "reply"} />
                  {r ? (r.kind === "ok" ? "Hyväksytty" : "Muutoksia pyydetty") : "Vastaa"}
                </ControlButton>
                <Popover placement="bottom end" className="ah-popover ts-pop">
                  <AriaDialog className="ts-pop-body" aria-label="Vastaa Ainolle">
                    <p className="ah-view-offer-durations-head">Vastaa Ainolle</p>
                    {form(() => setAsking(false))}
                  </AriaDialog>
                </Popover>
              </DialogTrigger>
            ) : null}
            {v === 2 && !(r && !editing) ? (
              <span className="ts-head-answers">
                <ControlButton size="row" variant={kind === "ok" ? "primary" : "secondary"} data-respond="ok" onPress={() => setKind("ok")}><Icon name="check" /> Hyväksyn</ControlButton>
                <ControlButton size="row" variant={kind === "changes" ? "primary" : "secondary"} data-respond="changes" onPress={() => setKind("changes")}><Icon name="pencil" /> Pyydän muutoksia</ControlButton>
              </span>
            ) : null}
            <OfferActions label={VIEW.title} onTab={noop} download={viewDownload(VIEW)} />
          </span>
        }
      />
      {v === 2 && (kind || r) ? (
        <div className="ts-head-strip">{r && !editing ? <Answered r={r} onChange={() => { setEditing(true); setKind(r.kind); }} /> : <RespondForm kind={kind} onKind={setKind} onSend={send} onCancel={() => setKind(undefined)} />}</div>
      ) : null}
      <div className="ah-view-frame ts-frame"><ReportMock /></div>
      {v === 3 ? (
        <div className="ts-bar-foot" data-testid="share-respond-bar">
          {!r || editing ? <p className="ts-bar-ask"><b>Aino Lehto</b> jakoi tämän version sinulle. Hyväksytkö sen?</p> : null}
          {form()}
        </div>
      ) : null}
      <p className="ah-view-note">Vain luku. Aino Lehto näkee, että olet avannut tämän.</p>
    </section>
  ) : null;
  return (
    <AppShell
      mobileTitle="Tuotokset"
      rail={<RecipientRail fresh={fresh} />}
      main={
        <ViewSplit open={!!panel} expanded={false} width={width} min={360} max={900} panel={panel} onResize={(n) => setWidth(n)} onReset={() => setWidth(620)} onShowConversation={noop}>
          <section className="sh-page" data-testid="shares-page">
            <PlaceHeader title="Tuotokset" onClose={noop}>
              <p>3 jaettu sinulle, {fresh ? "1 uusi" : "kaikki avattu"} · 2 vain sinulle</p>
            </PlaceHeader>
            <div className="sh-layout" data-detail={(narrow && !!sel) || undefined}>
              <div className="sh-list">
                <Segmented
                  size="row"
                  data-testid="shares-filter"
                  label="Tuotokset"
                  value={filter}
                  options={[
                    { id: "all", label: narrow ? "Kaikki" : "Kaikki 5" },
                    { id: "shared", label: narrow ? "Jaettu sinulle" : "Jaettu sinulle 3" },
                    { id: "private", label: narrow ? "Vain sinä" : "Vain sinä 2" },
                    { id: "public", label: narrow ? "Julkiset" : "Julkiset 0" },
                  ]}
                  onChange={(f) => setFilter(f)}
                />
                {rows.length === 0 ? <p>Ei tuotoksia tässä ryhmässä.</p> : null}
                <ol className="sh-timeline">
                  {groups.map((g) => (
                    <li key={g.id} className="sh-group" data-testid="shares-conversation">
                      <span className="sh-dot" />
                      <header className="sh-group-head">
                        <h2>{g.head}</h2>
                        <time>{g.when}</time>
                        <div className="sh-meta">{g.meta}</div>
                      </header>
                      <ul className="sh-rows">
                        {g.rows.map((row) => (
                          <li key={row.id}>
                            <button type="button" className="sh-row" data-row={row.id} data-fresh={(row.id === "kysely" && fresh) || undefined} aria-current={selected === row.id ? "true" : undefined} onClick={() => setSelected(row.id)}>
                              <span className="sh-thumb"><OfferMark kind={row.kind} size="s" /></span>
                              <span className="sh-row-text">
                                <strong>{row.title}</strong>
                                <span className="sh-meta">{row.from ? "jaettu" : "luotu"} {row.when}{factSeparator()}{row.fact}</span>
                                {state(row)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </div>
              {sel && (!narrow || selected) ? (
                <div className="sh-detail">
                  <div className="sh-pane">
                    <ControlButton size="row" className="sh-back" data-testid="shares-back" onPress={() => setSelected(null)}>
                      <Icon name="back" />
                      Tuotokset
                    </ControlButton>
                    {sel.from ? (
                      <div className="sh-meta ts-from">
                        <PersonAvatar subject={sel.from} name={person(sel.from).name} /> {person(sel.from).name} jakoi sinulle
                      </div>
                    ) : <div className="sh-meta">Keskustelusta Kevään kurssit</div>}
                    <header>
                      <h2>{sel.title}</h2>
                      <div className="sh-meta">{sel.fact}{isKysely ? " · 3 sivua · 184 kt" : ""} · {sel.from ? "versio" : "luotu"} {sel.when}</div>
                    </header>
                    <div className="sh-publication">
                      {state(sel)}
                      {sel.from ? (
                        <p className="sh-hint">
                          Vain luku. Näet tämän version; {first(sel.from)}n myöhemmät muutokset eivät näy tässä.
                          {isKysely ? " Aino näkee, että olet avannut tämän." : ""}
                        </p>
                      ) : null}
                      <div className="sh-actions ts-detail-actions">
                        {isKysely ? (
                          <Button data-testid="share-open" size="row" label="Avaa" onPress={() => { setOpened(true); setSeen(true); }} />
                        ) : null}
                        <OfferActions label={sel.title} onTab={noop} download={{ href: "#", name: "kohde.zip", label: "Lataa zip" }} />
                      </div>
                      {isKysely && r ? <Answered r={r} onChange={() => { setOpened(true); setEditing(true); setKind(r.kind); }} /> : null}
                    </div>
                    {isKysely ? <div className="ts-preview" aria-hidden="true"><ReportMock /></div> : null}
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        </ViewSplit>
      }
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
  const [hover, setHover] = useState(false);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [w, setW] = useState<World>(FRESH);
  const set = (f: (w: World) => World) => setW(f);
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
  const seen = step === 0 ? w : shared(w);
  return (
    <MemoryRouter initialEntries={["/c/a-kysely"]}>
      <StatusBellProvider items={[]}>
        <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
          <p className="lab-axis"><b>{names[v]}</b> · {axes[v]}</p>
          <div className="lab-row">
            {steps.map((s, i) => (
              <button key={s} id={`step-${i + 1}`} type="button" aria-pressed={step === i} onClick={() => { if (i > 0 && step === 0) setW(shared(w)); setStep(i); }}>{i + 1} {s}</button>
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
          {step === 1 ? (
            <RecipientScene key="r" v={v + 1} w={seen} set={set} />
          ) : (
            <OwnerScene key={`o${step}`} v={v + 1} w={seen} set={set} follow={step === 2} hover={hover} />
          )}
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
