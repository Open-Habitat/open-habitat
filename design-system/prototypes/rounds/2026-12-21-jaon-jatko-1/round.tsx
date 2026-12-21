import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Dialog as AriaDialog, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/Multiplayer.css";
import "../../../../web/src/components/ChoiceMenu.css";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/components/Shares.css";
import "../../../../web/src/app/ReceivedShare.css";
import type { ItemSharing } from "../../../../web/src/app/internalShares";
import type { AccessView } from "../../../../web/src/app/serverAccess";
import { AccountShelf } from "../../../../web/src/components/Account";
import { Callout } from "../../../../web/src/components/Callout";
import { ControlButton, Segmented } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { OfferActions, OfferCard, type OfferKind, OfferMark } from "../../../../web/src/components/OfferCard";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { ServerAccess } from "../../../../web/src/components/ServerAccess";
import { PeopleList, PeopleRow, SectionCard, SectionRow, SectionSubhead } from "../../../../web/src/components/ServerSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { type ViewSummary, viewDownload, viewFacts } from "../../../../web/src/components/ViewOffer";
import { ViewHeader, ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import {
  type Answer, counts, DAY, DIRECTORY, endedText, EXPIRY, first, type Grant, had, has, IN_CONVERSATION, type Level, live, moveShare,
  NOW, person, recordAnswer, recordOpen, SERVER_USERS, type Share, summary, TITLE, TODAY, VERSION, type VersionId, type World, WORLDS,
} from "./world";
import "./round.css";

// The four follow-ups to share-within-server in one story. Axis: how much of
// sharing sits in the card's share control and how much in a place of its
// own. 1 everything in the control's menu; 2 the menu shares, the opened
// output carries the follow-up; 3 a separate sharing panel, no menu.
// NOTES.md has the reasoning.

export const title = "Jaetun tuotoksen jatko 1 · valikko vai paneeli";
export const check = {
  ready: ".so-app main",
  clicks: [
    ["#w-ennen", "[data-level=named]", "[data-testid=from-conversation]", "[data-testid=share-save]", "#w-vastaukset", "[data-follow=sanna] [data-testid=forward]", "#w-uusi", "[data-testid=move-share]", "#p-matti", "[data-row=v2]", "[data-testid=answer-open]", "[data-answer=changes]", "[data-testid=answer-send]", "#p-kaisa", "[data-grant=v2] [data-testid=grant-end]", "[data-testid=grant-end-yes]"],
    ["#w-ennen", "[data-level=server]", "[data-testid=segment-30]", "[data-testid=share-save]", "#w-vastaukset", "[data-testid=strip-toggle]", "#p-matti", "[data-row=v1]", "[data-answer=ok]", "[data-testid=answer-send]", "#p-aino", "#w-peruttu", "#p-matti", "[data-testid=dismiss-ended]", "#w-tauolla", "#p-aino", "#p-kaisa"],
    ["#w-uusi", "[data-testid=same-people]", "[data-testid=share-save]", "#w-paivitetty", "#p-matti", "[data-row=v2]", "[data-testid=gate-open]", "[data-answer=ok]", "[data-testid=answer-send]", "#p-aino", "#w-kaikille", "#p-matti", "#p-kaisa", "#w-tauolla", "#p-matti", "#theme-contrast"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const names = ["1 Valikossa", "2 Tuotoksen yllä", "3 Omassa paneelissa"];
const axes = [
  "Kaikki on kortin jakovalikossa: taso, ihmiset, avaamiset, vastaukset ja uuden version jako. Ei uutta paikkaa.",
  "Valikko vain jakaa. Avaamiset, vastaukset ja uusi versio ovat avatun tuotoksen yllä, sekä jakajalla että vastaanottajalla.",
  "Valikkoa ei ole. Jakokuvake avaa oman Jako-paneelin, jossa ovat taso, ihmiset, vastaukset, versiot ja tapahtumat.",
];
type Persona = "aino" | "matti" | "kaisa";
const personas: [Persona, string, string][] = [["aino", "Aino", "jakaa"], ["matti", "Matti", "saa"], ["kaisa", "Kaisa", "ylläpitää"]];

type SetWorld = (f: (w: World) => World) => void;
type Ctx = { d: number; w: World; set: SetWorld; draft: string; setDraft: (t: string) => void };
const latest = (w: World): VersionId => (w.v2 ? "v2" : "v1");
const shareOf = (w: World, v: VersionId): Share => w[v] ?? { level: "own", grants: [], opened: 0 };
const viewOf = (v: VersionId): ViewSummary => ({ view_id: v, title: TITLE, entry: "index.html", files: 1, bytes: v === "v1" ? 48_200 : 48_900, created_at: "2026-12-17T08:42:00Z" });
/** The old copy is shared and the new one is not: the owner has a choice. */
const canMove = (w: World, v: VersionId) => v === "v2" && !live(w.v2) && !w.v2?.ended && live(w.v1);

/* ---------- Choosing who sees it: the same form in the menu and the panel ---------- */

const LEVELS: { id: Level | "public"; label: string; icon: IconName }[] = [
  { id: "own", label: "Vain sinä", icon: "lock" },
  { id: "named", label: "Valitut henkilöt", icon: "users" },
  { id: "server", label: "Kaikki palvelimella", icon: "server" },
  { id: "public", label: "Julkinen linkki", icon: "globe" },
];
type Start = { step: "level" | "named" | "server"; picked?: string[] };

function Expiry({ value, onChange }: { value?: string; onChange: (day?: string) => void }) {
  const id = EXPIRY.find((e) => ("day" in e ? e.day : undefined) === value)?.id ?? "none";
  return (
    <div className="so-expiry">
      <span>{value ? `Jako päättyy ${value}` : "Jako on voimassa, kunnes perut sen"}</span>
      <Segmented size="row" label="Jaon päättyminen" value={id} options={EXPIRY.map((e) => ({ id: e.id, label: e.label }))}
        onChange={(next) => { const e = EXPIRY.find((x) => x.id === next); onChange(e && "day" in e ? e.day : undefined); }} />
    </div>
  );
}

function ShareForm({ c, v, start = { step: "level" }, onDone, children }: { c: Ctx; v: VersionId; start?: Start; onDone?: () => void; children?: ReactNode }) {
  const sh = shareOf(c.w, v);
  const current = live(sh) ? sh.level : "own";
  const before = current === "named" ? sh.grants.map((g) => g.s) : [];
  const [step, setStep] = useState(start.step);
  const [picked, setPicked] = useState<string[]>(start.picked ?? before);
  const [until, setUntil] = useState(sh.ended ? undefined : sh.until);
  const [q, setQ] = useState("");
  const put = (next: Share) => { c.set((w) => ({ ...w, [v]: next })); setStep("level"); onDone?.(); };
  const save = () => put({
    level: step === "server" ? "server" : "named",
    until,
    opened: step === "server" && current === "server" ? sh.opened : 0,
    grants: step === "server" ? (current === "server" ? sh.grants : []) : picked.map((s) => (live(sh) && sh.grants.find((g) => g.s === s)) || { s }),
  });
  const pick = (l: Level | "public") => {
    if (l === "own") { if (current !== "own") put({ ...sh, ended: { why: "withdrawn", at: NOW } }); else onDone?.(); }
    else if (l !== "public") { if (l === "named") setPicked(before.length ? before : (start.picked ?? [])); setStep(l); }
  };
  const toggle = (s: string) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const added = picked.filter((s) => !before.includes(s)).length;
  const removed = before.filter((s) => !picked.includes(s)).length;
  const changed = step === "server" ? current !== "server" || until !== sh.until : picked.length > 0 && (added > 0 || removed > 0 || until !== sh.until);
  const head = (label: string) => (
    <div className="ah-share-step-head">
      <ControlButton size="row" variant="quiet" aria-label="Takaisin" onPress={() => setStep("level")}><Icon name="back" /></ControlButton>
      <h2>{label}</h2>
    </div>
  );
  const foot = (note: string, verb: string) => (
    <>
      <Expiry value={until} onChange={setUntil} />
      <footer className="ah-share-step-footer">
        <span aria-live="polite">{note}</span>
        <ControlButton size="row" variant="quiet" onPress={() => setStep("level")}>Peruuta</ControlButton>
        <ControlButton size="row" variant="primary" data-testid="share-save" isDisabled={!changed} onPress={save}>{verb}</ControlButton>
      </footer>
    </>
  );
  if (step === "server")
    return (
      <>
        {head("Kaikki palvelimella")}
        <p>Tämän version voivat avata kaikki palvelimen {SERVER_USERS} käyttäjää sekä jokainen, joka liittyy myöhemmin.</p>
        <p>Näet, moniko on avannut, mutta et nimiä. Vastauksissa nimi näkyy.</p>
        {foot("", current === "server" ? "Tallenna" : "Jaa kaikille")}
      </>
    );
  if (step === "named") {
    const missing = IN_CONVERSATION.filter((s) => !picked.includes(s));
    const rows = DIRECTORY.filter((p) => `${p.name} ${p.login}`.toLowerCase().split(" ").some((t) => t.startsWith(q.trim().toLowerCase())));
    return (
      <>
        {head("Valitut henkilöt")}
        {!missing.length ? null : (
          <ControlButton size="row" variant="secondary" className="so-prefill" data-testid="from-conversation" onPress={() => setPicked((p) => [...p, ...missing])}>
            <Icon name="plus" /> Keskustelun ihmiset: {missing.map(first).join(", ")}
          </ControlButton>
        )}
        <div className="ah-share-chip-field">
          {picked.map((s) => (
            <ControlButton key={s} size="row" className="ah-share-person-chip" variant="quiet" aria-label={`Poista: ${person(s).name}`} onPress={() => toggle(s)}>
              {person(s).name} <span aria-hidden="true">×</span>
            </ControlButton>
          ))}
          <input value={q} aria-label="Hae nimellä tai tunnuksella" placeholder="Hae nimellä tai tunnuksella" onChange={(e) => setQ(e.target.value)} />
        </div>
        <ul className="ah-share-people">
          {rows.map((p) => (
            <li key={p.s}>
              <label>
                <PersonAvatar subject={p.s} name={p.name} />
                <span><span>{p.name}</span>{p.name.startsWith("Matti") ? <small>@{p.login}</small> : null}</span>
                <input type="checkbox" checked={picked.includes(p.s)} onChange={() => toggle(p.s)} />
              </label>
            </li>
          ))}
          {rows.length ? null : <li>Ei hakua vastaavia henkilöitä.</li>}
        </ul>
        {foot(added || removed ? `Lisäät ${added}, poistat ${removed}.` : "", before.length ? "Tallenna" : "Jaa")}
      </>
    );
  }
  return (
    <>
      <h2>Kuka näkee tämän?</h2>
      <div className="ah-share-levels">
        {LEVELS.map((l) => {
          const on = l.id === current;
          const off = l.id === "public" || (c.w.paused && l.id !== "own");
          return (
            <ControlButton key={l.id} size="row" variant="quiet" data-level={l.id} aria-pressed={on} isDisabled={off} onPress={() => pick(l.id)}>
              <Icon name={l.icon} /> {l.label}
              {l.id === "public" ? <small>Ei käytössä tällä palvelimella</small> : (
                <span>
                  {on && sh.level === "named" && live(sh) ? `${sh.grants.length} ` : ""}
                  {on && live(sh) && sh.until ? `${sh.until} asti ` : ""}
                  {on ? "✓" : ""}{l.id !== "own" ? " ›" : ""}
                </span>
              )}
            </ControlButton>
          );
        })}
      </div>
      {c.w.paused ? <p className="so-paused"><Icon name="warning" /> Jakaminen on tauolla koko palvelimella. Jakosi palaa, kun ylläpitäjä jatkaa jakamista. Voit silti perua sen.</p> : null}
      {children}
      {current === "own" ? <p className="ah-share-level-note">Jaat version {VERSION[v]}. Uudet versiot eivät näy siinä.</p> : null}
    </>
  );
}

/* ---------- Following up: receipts, answers, a new version ---------- */

function State({ g }: { g: Grant }) {
  const [icon, tone, text]: [IconName, string, string] = g.answer
    ? g.answer.kind === "ok" ? ["check", "ok", `Hyväksyi ${g.answer.at}`] : ["pencil", "warn", `Pyytää muutoksia ${g.answer.at}`]
    : g.opened ? ["eye", "", `Avasi ${g.opened}`] : ["clock", "", "Ei ole vielä avannut"];
  return <span className="so-st" data-tone={tone}><Icon name={icon} />{text}</span>;
}

function forward(c: Ctx, v: VersionId, g: Grant) {
  c.setDraft(`${person(g.s).name} pyytää muutoksia (${TITLE}, versio ${DAY[v]}):\n”${g.answer?.text ?? ""}”`);
  c.set((w) => ({ ...w, [v]: recordAnswer(shareOf(w, v), g.s, { ...g.answer!, sent: true }) }));
}
function Forward({ c, v, g, after }: { c: Ctx; v: VersionId; g: Grant; after?: () => void }) {
  if (g.answer?.kind !== "changes" || !g.answer.text) return null;
  return g.answer.sent
    ? <span className="so-st"><Icon name="check" />Viety viestikenttään</span>
    : <ControlButton size="row" variant="secondary" data-testid="forward" onPress={() => { forward(c, v, g); after?.(); }}>Vie agentille</ControlButton>;
}

/** Everyone a named share reached, answers that need work first. At the
 * server level only the people who answered are named. */
function Follow({ c, v, after }: { c: Ctx; v: VersionId; after?: () => void }) {
  const sh = shareOf(c.w, v);
  if (!live(sh)) return null;
  const rank = (g: Grant) => (g.answer?.kind === "changes" ? 0 : g.answer ? 1 : g.opened ? 2 : 3);
  const rows = [...sh.grants].filter((g) => sh.level === "named" || g.answer).sort((a, b) => rank(a) - rank(b));
  return (
    <section className="so-follow" aria-label="Avaamiset ja vastaukset">
      {sh.level === "server" ? <p>{sh.opened} käyttäjää {SERVER_USERS}:sta on avannut tämän.</p> : null}
      <ul>
        {rows.map((g) => (
          <li key={g.s} data-follow={g.s}>
            <PersonAvatar subject={g.s} name={person(g.s).name} />
            <span className="so-who">
              <span>{person(g.s).name}</span>
              <State g={g} />
              {g.answer?.text ? <q>{g.answer.text}</q> : null}
            </span>
            <Forward c={c} v={v} g={g} after={after} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function MoveChoice({ c, onSame, onMoved }: { c: Ctx; onSame: () => void; onMoved?: () => void }) {
  const old = c.w.v1;
  const whom = old.level === "server" ? "kaikille palvelimella" : `${old.grants.length} henkilölle`;
  return (
    <section className="so-move" aria-label="Uusi versio">
      <strong>Aiempi versio {DAY.v1} on jaettu {whom}</strong>
      <p>Päivitys antaa heille tämän version ja sulkee aiemman. Hyväksynnät eivät siirry, vaan jokainen vastaa uuteen versioon erikseen.</p>
      <div>
        <ControlButton size="row" variant="primary" data-testid="move-share" onPress={() => { c.set(moveShare); onMoved?.(); }}>Päivitä jako</ControlButton>
        <ControlButton size="row" variant="quiet" data-testid="same-people" onPress={onSame}>Jaa samoille, pidä aiempi…</ControlButton>
      </div>
    </section>
  );
}

/* ---------- The menu of directions 1 and 2 ---------- */

/** Non-modal, so the review picker and lab bar stay usable while it is open;
 * it closes itself on a press outside or Esc. The side is chosen once. */
function ShareMenu({ anchor, open, onClose, label, tall, children }: { anchor: RefObject<HTMLElement | null>; open: boolean; onClose: () => void; label: string; tall?: boolean; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  const [side, setSide] = useState<"bottom end" | "top end">("bottom end");
  const [height, setHeight] = useState(520);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const r = anchor.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const down = below >= 520 || below >= above;
    setSide(down ? "bottom end" : "top end");
    setHeight(Math.min(520, Math.max(260, (down ? below : above) - 6)));
  }, [open, anchor]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !anchor.current?.contains(t)) close.current();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close.current();
      anchor.current?.querySelector<HTMLElement>("button")?.focus();
    };
    document.addEventListener("pointerdown", out, true);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out, true); document.removeEventListener("keydown", esc); };
  }, [open, anchor]);
  return (
    <Popover ref={box} triggerRef={anchor} isOpen={open} isNonModal placement={side} shouldFlip={false} containerPadding={12}
      style={{ "--sharing-height": tall ? `${height}px` : "auto" } as React.CSSProperties}
      className="ah-popover ah-choice-popover ah-share-level-popover so-pop" data-tall={tall || undefined}>
      <AriaDialog className="ah-share-level-dialog" aria-label={label}><div className="ah-share-level-body">{children}</div></AriaDialog>
    </Popover>
  );
}

/* ---------- Aino: the conversation where the output was made ---------- */

function PriceList({ v }: { v: VersionId }) {
  const rows = [["Pellavatakki", "149 €"], ["Laukku, kierrätyskangas", v === "v1" ? "79 €" : "89 €"], ["Neulepaita", "95 €"], ["Huivi", "39 €"], ["Sadetakki", "129 €"]];
  return (
    <div className="so-doc">
      <p>Example Studio · kevät 2027</p>
      <h3>Kevätmalliston hinnasto</h3>
      <table><thead><tr><th>Tuote</th><th>Suositushinta</th></tr></thead><tbody>{rows.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
      <p>Hinnat sisältävät arvonlisäveron. Myynti alkaa 1.3.</p>
    </div>
  );
}

function Rail({ who, count, settings }: { who: Persona; count?: number; settings?: boolean }) {
  const row = {
    agentId: "a1", href: "/c/a1", title: who === "aino" ? "Kevätmalliston hinnat" : "Tilausten seuranta", workspaceId: "myynti", workspaceName: "Myynti",
    changedAt: Date.now() - 60_000, activity: "idle", activityLabel: "", controlLabel: "", detail: "", selected: who === "aino" && !settings,
  } as never;
  return (
    <WorkspaceRail collapsed={false} serverLabel="Example Studio" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="1" listState="ready"
      adaptive={{
        places: [
          { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" },
          { id: "shares", testId: "rail-shares", label: "Tuotokset", href: "/shares", current: who === "matti", count: count ? String(count) : undefined },
        ],
        search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false,
      }}
      onToggle={noop} onFilter={noop} onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: person(who).name, email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={<section className="ah-now" aria-label="Myynti"><h2 className="ah-rail-section-head">Myynti</h2><ul><AgentNavItem {...(row as object as never)} now={Date.now()} /></ul></section>}
    >
      <WorkspaceNavRow name="Myynti" href="/workspaces/myynti" />
    </WorkspaceRail>
  );
}

type Panel = { kind: "view" | "share"; v: VersionId; start?: Start } | null;
type MenuAt = { v: VersionId; at: "card" | "header"; start?: Start } | null;

/** The level's icon in the globe's place; what it opens is the direction. */
function LevelButton({ sh, paused, onPress, anchor }: { sh: Share; paused: boolean; onPress: () => void; anchor?: RefObject<HTMLSpanElement | null> }) {
  const l = LEVELS.find((x) => x.id === (live(sh) ? sh.level : "own"))!;
  return (
    <span ref={anchor} className="so-anchor">
      <ControlButton size="row" variant="quiet" className="ah-offer-ib" data-testid="share-level" data-public={live(sh) || undefined}
        aria-label={`Kuka näkee tämän? ${l.label}${paused ? ", tauolla" : ""}`} title={`Kuka näkee: ${l.label}`} onPress={onPress}>
        <Icon name={l.icon} />
      </ControlButton>
    </span>
  );
}

function MenuBody({ c, v, start, onClose, onFollow }: { c: Ctx; v: VersionId; start?: Start; onClose: () => void; onFollow: () => void }) {
  const [from, setFrom] = useState(start);
  const sh = shareOf(c.w, v);
  return (
    <ShareForm key={from?.step} c={c} v={v} start={from} onDone={onClose}>
      {c.d === 0 ? (
        <>
          {canMove(c.w, v) ? <MoveChoice c={c} onSame={() => setFrom({ step: "named", picked: c.w.v1.grants.map((g) => g.s) })} /> : null}
          <Follow c={c} v={v} after={onClose} />
        </>
      ) : live(sh) ? (
        <ControlButton size="row" variant="quiet" className="so-tofollow" onPress={onFollow}>
          <Icon name="eye" /> {summary(sh)} <span aria-hidden="true">›</span>
        </ControlButton>
      ) : null}
    </ShareForm>
  );
}

function Card({ c, v, panel, setPanel, menu, setMenu }: { c: Ctx; v: VersionId; panel: Panel; setPanel: (p: Panel) => void; menu: MenuAt; setMenu: (m: MenuAt) => void }) {
  const sh = shareOf(c.w, v);
  const anchor = useRef<HTMLSpanElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const view = viewOf(v);
  const mine = menu?.v === v && menu.at === "card" ? menu : null;
  const isLive = live(sh);
  // Production's OfferSeen knows the lock and named people only.
  useEffect(() => {
    if (!isLive || sh.level !== "server") return;
    const el = host.current?.querySelector(".ah-offer-seen");
    el?.setAttribute("aria-label", "Kaikki palvelimella");
    el?.setAttribute("title", "Kaikki palvelimella");
  });
  const openShare = () => (c.d === 2 ? setPanel({ kind: "share", v }) : setMenu(mine ? null : { v, at: "card" }));
  const openFollow = () => (c.d === 1 ? setPanel({ kind: "view", v }) : openShare());
  const sharing: ItemSharing | undefined = isLive && sh.level === "named" ? {
    named: true, available: !c.w.paused, directory: async () => [], save: async () => {},
    recipients: sh.grants.map((g) => ({ subject: g.s, display_name: person(g.s).name, removed: false })),
  } : undefined;
  const line = sh.ended ? endedText(sh.ended) : canMove(c.w, v) ? `Aiempi versio ${DAY.v1} on yhä jaettu` : isLive && !c.w.paused ? `${sh.level === "server" ? "Kaikki palvelimella · " : ""}${summary(sh)}${sh.until ? ` · päättyy ${sh.until}` : ""}` : "";
  return (
    <div className="ah-offer-row so-card" ref={host} data-v={v} data-menu={mine ? "" : undefined} data-shared={isLive ? sh.level : "own"}>
      <OfferCard data-testid="view-offer" aria-label={`Näkymä: ${TITLE}`} kind="view" title={TITLE} facts={[...viewFacts(view), DAY[v]]} sharing={sharing}
        open={panel?.kind === "view" && panel.v === v} onToggle={() => setPanel(panel?.kind === "view" && panel.v === v ? null : { kind: "view", v })}
        actions={<span className="so-acts"><LevelButton sh={sh} paused={c.w.paused} onPress={openShare} anchor={anchor} /><OfferActions label={TITLE} onTab={noop} download={viewDownload(view)} /></span>}
        status={line ? (
          sh.ended ? <span className="so-line" data-quiet="">{line}</span> : (
            <button type="button" className="so-line" data-testid="card-line" onClick={openFollow}>{line}<Icon name="forward" /></button>
          )
        ) : null}
      />
      {c.d < 2 ? (
        <ShareMenu anchor={anchor} open={!!mine} onClose={() => setMenu(null)} label="Kuka näkee tämän?" tall>
          {mine ? <MenuBody c={c} v={v} start={mine.start} onClose={() => setMenu(null)} onFollow={() => { setMenu(null); setPanel({ kind: "view", v }); }} /> : null}
        </ShareMenu>
      ) : null}
    </div>
  );
}

/** Direction 2: what is known of the share, on top of what was shared. */
function OwnerStrip({ c, v, onSame }: { c: Ctx; v: VersionId; onSame: () => void }) {
  const sh = shareOf(c.w, v);
  const [open, setOpen] = useState(true);
  if (canMove(c.w, v)) return <div className="so-strip"><MoveChoice c={c} onSame={onSame} /></div>;
  if (!live(sh)) return sh.ended ? <div className="so-strip"><p>{endedText(sh.ended)}</p></div> : null;
  if (c.w.paused) return <div className="so-strip"><p><Icon name="warning" /> Jakaminen on tauolla koko palvelimella. Kukaan muu ei nyt voi avata tätä.</p></div>;
  return (
    <div className="so-strip">
      <button type="button" className="so-strip-head" data-testid="strip-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span><strong>{sh.level === "server" ? "Jaettu kaikille palvelimella" : `Jaettu ${sh.grants.length} henkilölle`}</strong>{sh.until ? `, päättyy ${sh.until}` : ""}</span>
        <span className="so-muted">{summary(sh)}</span>
        <Icon name="down" />
      </button>
      {open ? <Follow c={c} v={v} /> : null}
    </div>
  );
}

function SharePanel({ c, panel, setPanel }: { c: Ctx; panel: NonNullable<Panel>; setPanel: (p: Panel) => void }) {
  const { v } = panel;
  const sh = shareOf(c.w, v);
  const versions = (["v2", "v1"] as VersionId[]).filter((x) => c.w[x]);
  const events = versions.flatMap((x) => {
    const s = shareOf(c.w, x);
    return s.grants.flatMap((g) => [
      ...(g.answer ? [{ at: g.answer.at, text: `${person(g.s).name} ${g.answer.kind === "ok" ? "hyväksyi" : "pyysi muutoksia"}` }] : []),
      ...(g.opened && s.level === "named" ? [{ at: g.opened, text: `${person(g.s).name} avasi` }] : []),
    ]).concat(s.ended ? [{ at: s.ended.at, text: `${endedText(s.ended).split(":")[0]} (${DAY[x]})` }] : []);
  }).sort((a, b) => b.at.replace(".", "").localeCompare(a.at.replace(".", "")));
  return (
    <section className="ah-view-pane" aria-label={`Jako: ${TITLE}`} data-testid="share-panel">
      <ViewHeader title={`Jako: ${TITLE}`} mark={<Icon name="users" />} facts={`Versio ${VERSION[v]}`} expanded={false} onToggleExpanded={noop} onClose={() => setPanel(null)}
        actions={<ControlButton size="row" variant="quiet" onPress={() => setPanel({ kind: "view", v })}><Icon name="eye" /> Näytä tuotos</ControlButton>} />
      <div className="so-panel ah-share-level-dialog">
        <div className="so-panel-form">
          <ShareForm key={`${v}${panel.start?.step}`} c={c} v={v} start={panel.start} onDone={() => setPanel({ kind: "share", v })}>
            {canMove(c.w, v) ? <MoveChoice c={c} onSame={() => setPanel({ kind: "share", v, start: { step: "named", picked: c.w.v1.grants.map((g) => g.s) } })} /> : null}
            {live(sh) ? <><h3>Avaamiset ja vastaukset</h3><Follow c={c} v={v} /></> : null}
          </ShareForm>
        </div>
        <h3>Versiot</h3>
        <ul className="so-versions">
          {versions.map((x) => {
            const s = shareOf(c.w, x);
            return (
              <li key={x}>
                <button type="button" aria-current={x === v || undefined} onClick={() => setPanel({ kind: "share", v: x })}>
                  <strong>{VERSION[x]}</strong>
                  <span>{live(s) ? `Jaettu · ${summary(s)}` : s.ended ? endedText(s.ended) : "Vain sinä"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {events.length ? <><h3>Tapahtumat</h3><ol className="so-events">{events.map((e) => <li key={e.at + e.text}><time>{e.at}</time> {e.text}</li>)}</ol></> : null}
      </div>
    </section>
  );
}

function OwnerPanel({ c, panel, setPanel, menu, setMenu }: { c: Ctx; panel: Panel; setPanel: (p: Panel) => void; menu: MenuAt; setMenu: (m: MenuAt) => void }) {
  const anchor = useRef<HTMLSpanElement>(null);
  if (!panel) return null;
  if (panel.kind === "share") return <SharePanel c={c} panel={panel} setPanel={setPanel} />;
  const { v } = panel;
  const mine = menu?.at === "header" && menu.v === v ? menu : null;
  return (
    <section className="ah-view-pane" aria-label={TITLE} data-testid="view-panel">
      <ViewHeader title={TITLE} facts={`${viewFacts(viewOf(v)).join(" · ")} · versio ${VERSION[v]}`} expanded={false} onToggleExpanded={noop} onClose={() => setPanel(null)}
        actions={<><LevelButton anchor={anchor} sh={shareOf(c.w, v)} paused={c.w.paused} onPress={() => (c.d === 2 ? setPanel({ kind: "share", v }) : setMenu(mine ? null : { v, at: "header" }))} /><OfferActions label={TITLE} onTab={noop} download={viewDownload(viewOf(v))} /></>} />
      {c.d < 2 ? (
        <ShareMenu anchor={anchor} open={!!mine} onClose={() => setMenu(null)} label="Kuka näkee tämän?" tall>
          {mine ? <MenuBody key={mine.start?.step} c={c} v={v} start={mine.start} onClose={() => setMenu(null)} onFollow={() => setMenu(null)} /> : null}
        </ShareMenu>
      ) : null}
      {c.d === 1 ? <OwnerStrip key={v} c={c} v={v} onSame={() => setMenu({ v, at: "header", start: { step: "named", picked: c.w.v1.grants.map((g) => g.s) } })} /> : null}
      <div className="ah-view-frame so-frame"><PriceList v={v} /></div>
    </section>
  );
}

/** What the originating conversation says. It is for the owner to read; the
 * agent learns of it only through the button. */
function Notices({ c, v, setPanel }: { c: Ctx; v: VersionId; setPanel: (p: Panel) => void }) {
  const said = shareOf(c.w, v).grants.filter((g) => g.answer);
  if (!said.length) return null;
  if (c.d === 2) {
    const n = counts(shareOf(c.w, v));
    return (
      <Surface pad="row" className="so-notice" data-testid="answer-notice">
        <span className="so-who"><strong>{said.length === 1 ? "1 vastaus" : `${said.length} vastausta`} jakoon</strong><span className="so-muted">{[n.changes ? `${n.changes} pyytää muutoksia` : "", n.ok ? `${n.ok} hyväksyi` : ""].filter(Boolean).join(" · ")} · versio {DAY[v]} · näkyy vain sinulle</span></span>
        <ControlButton size="row" variant="secondary" onPress={() => setPanel({ kind: "share", v })}>Avaa jako</ControlButton>
      </Surface>
    );
  }
  return (
    <div className="so-notices" data-testid="answer-notice">
      {said.map((g) => (
        <Surface key={g.s} pad="row" className="so-notice" data-follow-notice={g.s}>
          <PersonAvatar subject={g.s} name={person(g.s).name} />
          <span className="so-who">
            <span><strong>{person(g.s).name}</strong> {g.answer!.kind === "ok" ? "hyväksyi" : "pyytää muutoksia"}</span>
            {g.answer!.text ? <q>{g.answer!.text}</q> : null}
            <span className="so-muted">Versio {DAY[v]} · näkyy vain sinulle</span>
          </span>
          <Forward c={c} v={v} g={g} />
        </Surface>
      ))}
    </div>
  );
}

function OwnerScene({ c }: { c: Ctx }) {
  const v = latest(c.w);
  const [panel, setPanel] = useState<Panel>(c.d === 2 ? { kind: "share", v } : c.d === 1 && v && c.w[v] && (live(c.w[v]) || canMove(c.w, v) || c.w[v]!.ended) ? { kind: "view", v } : null);
  const [menu, setMenu] = useState<MenuAt>(null);
  const [width, setWidth] = useState(540);
  const fresh = !live(c.w[v]) && !canMove(c.w, v) && !c.w[v]!.ended;
  // Direction 1 (and 2 before sharing) starts with its menu open: that is
  // where the difference between the directions is.
  useEffect(() => {
    const show = () => document.querySelector(`.so-card[data-v=${v}]`)?.scrollIntoView({ block: "center" });
    const early = window.setTimeout(show, 80);
    const late = window.setTimeout(() => {
      show();
      if (c.d === 0 || (c.d === 1 && fresh)) setMenu({ v, at: "card" });
    }, 180);
    return () => { window.clearTimeout(early); window.clearTimeout(late); };
  }, []);
  const card = (x: VersionId) => <Card c={c} v={x} panel={panel} setPanel={setPanel} menu={menu} setMenu={setMenu} />;
  const say = (id: string, kind: "user" | "assistant", text: string) => ({ id, kind, content: kind === "user" ? <UserMessage sourceText={text} onCopy={noop} /> : <AssistantMessage streamState="complete" onCopy={noop}><Markdown text={text} /></AssistantMessage> });
  const items = [
    say("u1", "user", "Tee kevätmalliston hinnoista hinnasto, jonka voin hyväksyttää ennen kuin se menee myyntiin."),
    say("a1", "assistant", "Hinnasto on valmis. Siinä on viisi tuotetta ja suositushinnat arvonlisäveroineen."),
    { id: "v1", kind: "notice", content: <>{card("v1")}<Notices c={c} v="v1" setPanel={setPanel} /></> },
    ...(c.w.v2 ? [
      say("u2", "user", "Sanna Virtanen pyytää muutoksia (Kevätmalliston hinnasto, versio 17.12.): ”Laukun hinta on vielä vanha: pitäisi olla 89 €, ei 79 €.” Korjaa tämä."),
      say("a2", "assistant", "Korjasin laukun hinnaksi 89 €. Muut hinnat ovat ennallaan. Tämä on uusi versio, ja aiempi jako näyttää yhä vanhan."),
      { id: "v2", kind: "notice", content: <>{card("v2")}<Notices c={c} v="v2" setPanel={setPanel} /></> },
    ] : []),
  ];
  return (
    <AppShell mobileTitle="Kevätmalliston hinnat" rail={<Rail who="aino" />}
      main={
        <ViewSplit open={!!panel} expanded={false} width={width} min={360} max={900} panel={<OwnerPanel c={c} panel={panel} setPanel={setPanel} menu={menu} setMenu={setMenu} />} onResize={(n) => setWidth(n)} onReset={() => setWidth(540)} onShowConversation={() => setPanel(null)}>
          <ConversationFrame>
            <AgentHeader title="Kevätmalliston hinnat" activityLabel="" activityKind="neutral" activityAnimated={false} controlLabel="" workspaceLabel="Myynti" workspaceHref="/workspaces/myynti" detailsExpanded={false} onToggleDetails={noop} />
            <ConversationStream label="Kevätmalliston hinnat"><ConversationTimeline state="ready" onJumpToLatest={noop} items={items as never} /></ConversationStream>
            <Composer value={c.draft} onChange={c.setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={() => c.setDraft("")} onSteer={noop} onFollowUp={noop} />
          </ConversationFrame>
        </ViewSplit>
      }
    />
  );
}

/* ---------- Matti: Tuotokset › Jaettu sinulle ---------- */

function Row({ id, kind = "view", title, meta, state, tone, onOpen, onDismiss, note }: { id: string; kind?: OfferKind; title: string; meta: string; state?: string; tone?: string; onOpen?: () => void; onDismiss?: () => void; note?: string }) {
  const text = (
    <>
      <OfferMark kind={kind} size="s" />
      <span className="sh-row-text">
        <strong>{title}</strong>
        <span className="sh-meta">{meta}</span>
        {state ? <span className="so-row-state" data-tone={tone}>{state}</span> : null}
        {note ? <span className="sh-meta so-row-note">{note}</span> : null}
      </span>
    </>
  );
  return (
    <li className="so-row-li" data-ended={onDismiss ? "" : undefined}>
      {onOpen ? <button type="button" className="sh-row" data-row={id} onClick={onOpen}>{text}<Icon name="forward" /></button> : <div className="sh-row" data-row={id}>{text}</div>}
      {onDismiss ? <ControlButton size="row" variant="quiet" data-testid={id.startsWith("v") ? "dismiss-ended" : `dismiss-${id}`} aria-label={`Poista listalta: ${title}`} title="Poista listalta" onPress={onDismiss}><Icon name="cross" /></ControlButton> : null}
    </li>
  );
}

const receiptRule = (sh: Share) => (sh.level === "server" ? "Aino näkee avanneiden määrän, ei nimiä." : "Aino näkee, milloin avaat tämän ensimmäisen kerran.");

function MattiList({ c, open }: { c: Ctx; open: (v: VersionId) => void }) {
  const mine = (["v2", "v1"] as VersionId[]).filter((v) => has(c.w[v], "matti"));
  const gone = (["v2", "v1"] as VersionId[]).filter((v) => had(c.w[v], "matti") && c.w[v]!.ended!.why !== "moved" && !c.w.dismissed.includes(v));
  const dismiss = (id: string) => c.set((w) => ({ ...w, dismissed: [...w.dismissed, id] }));
  const other = !c.w.adminEnded.includes("kartta");
  const old = [
    { id: "kuvasto", title: "Syyskauden kuvasto", meta: "Jakanut Sanna Virtanen", state: "Jako päättyi 12.12." },
    { id: "budjetti", kind: "folder" as const, title: "Messubudjetti", meta: "Jakanut Jussi Niemi", state: "Jakaja poisti tuotoksen 10.12." },
    ...(other ? [] : [{ id: "kartta", kind: "folder" as const, title: "Messuosaston pohjapiirros", meta: "Jakanut Jussi Niemi", state: `Ylläpitäjä lopetti jaon ${TODAY}` }]),
  ].filter((r) => !c.w.dismissed.includes(r.id));
  return (
    <div className="sh-layout so-layout">
      <div className="sh-list">
        <section className="sh-received" aria-label="Jaettu sinulle">
          <h2>Jaettu sinulle</h2>
          {c.w.paused ? (
            <Callout tone="warning" title="Jakaminen on tauolla">Ylläpitäjä on keskeyttänyt jakamisen palvelimen sisällä. Et voi nyt avata näitä, mutta voimassa olevat jaot palaavat, kun jakaminen jatkuu.</Callout>
          ) : c.d === 0 ? (
            <p className="sh-meta so-rule"><Icon name="eye" /> Kun avaat jaon, jakaja näkee ensimmäisen avaamisen ajan. Kaikille jaetusta hän näkee vain määrän. Listan selaaminen ei näy.</p>
          ) : null}
          <ul className="sh-rows">
            {mine.map((v) => {
              const sh = c.w[v]!;
              const g = sh.grants.find((x) => x.s === "matti");
              const before = v === "v2" && c.w.v1.ended?.why === "moved" ? c.w.v1.grants.find((x) => x.s === "matti") : undefined;
              const state = g?.answer ? (g.answer.kind === "ok" ? "Hyväksyit" : "Pyysit muutoksia") : g?.opened ? "Avattu, ei vastausta" : before ? "Uusi versio" : "Uusi";
              return (
                <Row key={v} id={v} title={TITLE} meta={`Jakanut Aino Lehto · versio ${DAY[v]}${sh.until ? ` · avoinna ${sh.until} asti` : ""}`} state={c.w.paused ? "Tauolla" : state} tone={!g?.opened && !c.w.paused ? "new" : undefined}
                  onOpen={c.w.paused ? undefined : () => open(v)}
                  note={before?.answer && !g?.answer ? `${before.answer.kind === "ok" ? "Hyväksyntäsi" : "Muutospyyntösi"} koski aiempaa versiota ${DAY.v1}` : c.d === 1 && !g?.opened && !c.w.paused ? receiptRule(sh) : undefined} />
              );
            })}
            {other ? <Row id="kartta" kind="folder" title="Messuosaston pohjapiirros" meta="Jakanut Jussi Niemi kaikille · avoinna 15.1. asti" state={c.w.paused ? "Tauolla" : "Avattu"} onOpen={c.w.paused ? undefined : noop} /> : null}
          </ul>
          {gone.length + old.length ? (
            <>
              <h3 className="so-ended-h">Eivät enää aukea</h3>
              <ul className="sh-rows">
                {gone.map((v) => <Row key={v} id={v} title={TITLE} meta="Jakanut Aino Lehto" state={c.w[v]!.ended!.why === "admin" ? `Ylläpitäjä lopetti jaon ${TODAY}` : `Aino perui jaon ${TODAY}`} onDismiss={() => dismiss(v)} />)}
                {old.map((r) => <Row key={r.id} {...r} onDismiss={() => dismiss(r.id)} />)}
              </ul>
            </>
          ) : null}
        </section>
      </div>
      <div className="sh-detail so-own"><p className="sh-meta">Matin omat tuotokset näkyvät tässä kuten nyt.</p></div>
    </div>
  );
}

function AnswerForm({ c, v, onDone }: { c: Ctx; v: VersionId; onDone?: () => void }) {
  const said = shareOf(c.w, v).grants.find((g) => g.s === "matti")?.answer;
  const [kind, setKind] = useState<Answer["kind"] | null>(null);
  const [text, setText] = useState("");
  if (said && !kind)
    return (
      <div className="so-answer">
        <span className="so-st" data-tone={said.kind === "ok" ? "ok" : "warn"}><Icon name={said.kind === "ok" ? "check" : "pencil"} />{said.kind === "ok" ? "Hyväksyit" : "Pyysit muutoksia"} tähän versioon {said.at}</span>
        {said.text ? <q>{said.text}</q> : null}
        <ControlButton size="row" variant="quiet" onPress={() => { setKind(said.kind); setText(said.text ?? ""); }}>Muuta vastausta</ControlButton>
      </div>
    );
  return (
    <div className="so-answer">
      <div className="so-answer-kinds">
        <ControlButton size="row" variant="secondary" data-answer="ok" aria-pressed={kind === "ok"} onPress={() => setKind("ok")}><Icon name="check" /> Hyväksy</ControlButton>
        <ControlButton size="row" variant="secondary" data-answer="changes" aria-pressed={kind === "changes"} onPress={() => setKind("changes")}><Icon name="pencil" /> Pyydä muutoksia</ControlButton>
      </div>
      {kind ? (
        <>
          <textarea className="so-comment" rows={2} maxLength={280} value={text} aria-label="Kommentti" placeholder={kind === "ok" ? "Kommentti, jos haluat" : "Mitä pitäisi muuttaa?"} onChange={(e) => setText(e.target.value)} />
          <div className="so-answer-foot">
            <span className="so-muted">Vastaus koskee versiota {DAY[v]} ja näkyy Ainolle.</span>
            <ControlButton size="row" variant="quiet" onPress={() => setKind(null)}>Peruuta</ControlButton>
            <ControlButton size="row" variant="primary" data-testid="answer-send" onPress={() => {
              c.set((w) => ({ ...w, [v]: recordAnswer(shareOf(w, v), "matti", { kind, at: NOW, text: text.trim() || undefined }) }));
              setKind(null);
              onDone?.();
            }}>Lähetä</ControlButton>
          </div>
        </>
      ) : null}
    </div>
  );
}

function MattiOpen({ c, v, onClose }: { c: Ctx; v: VersionId; onClose: () => void }) {
  const sh = shareOf(c.w, v);
  const me = sh.grants.find((g) => g.s === "matti");
  const [gate, setGate] = useState(c.d === 2 && !me?.opened);
  const [menu, setMenu] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const here = has(sh, "matti") && !c.w.paused;
  // Recorded when the content is on screen, never for the row or the gate.
  useEffect(() => {
    if (here && !gate) c.set((w) => ({ ...w, [v]: recordOpen(shareOf(w, v), "matti") }));
  }, [here, gate]);
  const seen = sh.level === "server" ? receiptRule(sh) : `Aino näkee, että avasit tämän ${me?.opened ?? NOW}.`;
  const status = me?.answer ? (me.answer.kind === "ok" ? "Hyväksyit" : "Pyysit muutoksia") : "Vastaa";
  const facts = <><p>Jakanut Aino Lehto · versio {VERSION[v]}{sh.until ? ` · avoinna ${sh.until} asti` : ""}</p>{gate || !here ? null : <p className="so-rule"><Icon name="eye" /> {seen} Voit katsoa mutta et muuttaa.</p>}</>;
  return (
    <section className="sh-received-detail so-detail" data-d={c.d + 1}>
      <header>
        <ControlButton size="row" variant="quiet" onPress={onClose}><Icon name="back" /> Jaettu sinulle</ControlButton>
        <div className="so-detail-head">
          <div><h2>{TITLE}</h2>{facts}</div>
          {here && c.d === 0 ? (
            <>
              <span ref={anchor}><ControlButton size="row" variant={me?.answer ? "secondary" : "primary"} data-testid="answer-open" onPress={() => setMenu((m) => !m)}>{status}<span aria-hidden="true" className="ah-menu-chevron" /></ControlButton></span>
              <ShareMenu anchor={anchor} open={menu} onClose={() => setMenu(false)} label="Vastaa"><AnswerForm c={c} v={v} onDone={() => setMenu(false)} /></ShareMenu>
            </>
          ) : null}
        </div>
      </header>
      {!here ? <Callout tone="neutral" title="Tämä ei enää aukea">{c.w.paused ? "Jakaminen on tauolla koko palvelimella." : "Jako on päättynyt. Pyydä Ainolta uusi, jos tarvitset tätä."}</Callout>
        : gate ? (
          <Surface className="so-gate">
            <OfferMark kind="view" />
            <strong>{TITLE}</strong>
            <p>{receiptRule(sh)} {sh.level === "named" ? "Tämän sivun näkeminen ei vielä kerro Ainolle mitään." : ""}</p>
            <ControlButton size="page" variant="primary" data-testid="gate-open" onPress={() => setGate(false)}>Avaa</ControlButton>
          </Surface>
        ) : (
          <div className="so-reading">
            {c.d === 1 ? <div className="so-strip so-ask"><strong>{me?.answer ? "Vastauksesi" : "Mitä sanot tästä versiosta?"}</strong><AnswerForm c={c} v={v} /></div> : null}
            <div className="so-paper"><PriceList v={v} /></div>
            {c.d === 2 ? <aside className="so-side"><h3>Jako</h3><p>Ainolta sinulle{sh.level === "server" ? " ja kaikille palvelimella" : ""}. Muut saajat eivät näy sinulle, etkä sinä heille.</p><h3>Vastauksesi</h3><AnswerForm c={c} v={v} /></aside> : null}
          </div>
        )}
    </section>
  );
}

function MattiScene({ c }: { c: Ctx }) {
  const [open, setOpen] = useState<VersionId | null>(null);
  const news = c.w.paused ? 0 : (["v1", "v2"] as VersionId[]).filter((v) => has(c.w[v], "matti") && !c.w[v]!.grants.find((g) => g.s === "matti")?.opened).length;
  return (
    <AppShell mobileTitle="Tuotokset" rail={<Rail who="matti" count={news} />}
      main={<div className="ah-state"><section className="sh-page">
        <PlaceHeader title="Tuotokset" onClose={noop}><p>{news ? `${news} uusi jako` : "Ei uusia jakoja"}</p></PlaceHeader>
        {open ? <MattiOpen key={open} c={c} v={open} onClose={() => setOpen(null)} /> : <MattiList c={c} open={setOpen} />}
      </section></div>} />
  );
}

/* ---------- Kaisa: Asetukset › Käyttäjät ja pääsy ---------- */

const ACCESS: AccessView = {
  schema_version: 1, mode: "allowlist", runtime_admission: true, teams: [],
  entries: (["kaisa", "aino", "matti"] as const).map((s, i) => ({
    id: `5123400${i}`, source: i ? "site_admin" : "operator", state: "joined", username: person(s).login, login_hint: `${person(s).login}-esim`,
    at: "2026-10-20T08:00:00Z", last_seen: "2026-12-17T08:00:00Z", administrator: !i, denied: false,
    ...(i ? {} : { administrator_role: { source: "operator", state: "granted" } }),
  })) as AccessView["entries"],
};

function Grants({ c }: { c: Ctx }) {
  const [filter, setFilter] = useState<"all" | "named" | "server">("all");
  const [asking, setAsking] = useState<string | null>(null);
  type G = { id: string; title: string; owner: string; level: Level; n?: number; made: string; until?: string; over?: string };
  const all: G[] = [
    ...(["v2", "v1"] as VersionId[]).flatMap((v): G[] => {
      const s = c.w[v];
      if (!s || (!live(s) && !s.ended)) return [];
      return [{ id: v, title: TITLE, owner: "Aino Lehto", level: s.level, n: s.grants.length, made: DAY[v], until: s.until, over: s.ended ? (s.ended.why === "admin" ? `Lopetit ${TODAY}` : s.ended.why === "moved" ? `Korvattu ${TODAY}` : `Jakaja perui ${TODAY}`) : undefined }];
    }),
    { id: "kartta", title: "Messuosaston pohjapiirros", owner: "Jussi Niemi", level: "server", made: "14.12.", until: "15.1.", over: c.w.adminEnded.includes("kartta") ? `Lopetit ${TODAY}` : undefined },
    { id: "kuvasto", title: "Syyskauden kuvasto", owner: "Sanna Virtanen", level: "named", n: 2, made: "12.11.", over: "Päättyi 12.12." },
  ];
  const rows = all.filter((g) => filter === "all" || g.level === filter);
  const end = (id: string) => {
    setAsking(null);
    c.set((w) => (id === "v1" || id === "v2" ? { ...w, [id]: { ...w[id]!, ended: { why: "admin", at: NOW } } } : { ...w, adminEnded: [...w.adminEnded, id] }));
  };
  return (
    <div className="s-stack so-grants" data-testid="grants">
      <SectionSubhead aside={<Segmented size="row" label="Jaot tason mukaan" value={filter} options={[{ id: "all", label: "Kaikki jaot" }, { id: "named", label: "Valituille" }, { id: "server", label: "Koko palvelimelle" }]} onChange={setFilter} />}>Jaot palvelimen sisällä</SectionSubhead>
      <SectionCard>
        <SectionRow label="Sisäinen jakaminen" description={c.w.paused ? "Mikään jako ei nyt aukea. Voimassa olevat jaot palaavat, kun jakaminen otetaan taas käyttöön; perutut ja päättyneet eivät. Julkiset linkit ovat erillinen asetus." : "Käyttäjät voivat jakaa tuotoksia valituille henkilöille tai koko palvelimelle. Asetetaan palvelimen site.json-tiedostossa. Julkiset linkit ovat erillinen asetus."}>
          <span className="so-setting" data-off={c.w.paused || undefined}><Icon name={c.w.paused ? "stop" : "check"} />{c.w.paused ? "Tauolla" : "Käytössä"}</span>
        </SectionRow>
        <div className="s-row"><p className="s-desc so-blind"><Icon name="eyeOff" /> Näet, mitä on jaettu, kuka jakoi ja kuinka laajasti. Et voi avata sisältöä etkä nähdä saajien nimiä, avaamisia tai vastauksia.</p></div>
        <PeopleList columns={["Tuotos", "Kenelle", "Voimassa"]} actions>
          {rows.map((g) => (
            <PeopleRow key={g.id} data-grant={g.id} data-over={g.over ? "" : undefined} name={g.title} detail={<span className="s-desc">{g.owner} · jaettu {g.made}</span>}
              cells={[g.level === "server" ? "Kaikki palvelimella" : `Valitut henkilöt: ${g.n}`, g.over ?? `${c.w.paused ? "Tauolla, " : ""}${g.until ? `${g.until} asti` : c.w.paused ? "ei päättymispäivää" : "Ei päättymispäivää"}`]}
              end={g.over ? <span className="so-noend" /> : asking === g.id ? (
                <span className="so-confirm"><ControlButton size="row" variant="danger" data-testid="grant-end-yes" onPress={() => end(g.id)}>Lopeta</ControlButton><ControlButton size="row" variant="quiet" onPress={() => setAsking(null)}>Peruuta</ControlButton></span>
              ) : <ControlButton size="row" variant="quiet" data-testid="grant-end" aria-label={`Lopeta jako: ${g.title}`} onPress={() => setAsking(g.id)}>Lopeta jako…</ControlButton>} />
          ))}
        </PeopleList>
      </SectionCard>
    </div>
  );
}

function KaisaScene({ c }: { c: Ctx }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => at.current?.scrollIntoView({ block: "start" }), 60);
    return () => window.clearTimeout(t);
  }, []);
  const nav: [IconName, string][] = [["server", "Yleiset"], ["access", "Käyttäjät ja pääsy"], ["plug", "Integraatiot"], ["disk", "Tallennustila"]];
  return (
    <AppShell mobileTitle="Asetukset" rail={<Rail who="kaisa" settings />}
      main={<div className="ah-state">
        <section className="ah-account-settings s-page s-server-area detail">
          <nav className="s-nav" aria-label="Palvelimen ylläpito">
            <h1>Palvelimen ylläpito</h1>
            <div className="s-server-links">{nav.map(([icon, l]) => <a key={l} className="s-nav-i" href="#x" onClick={(e) => e.preventDefault()} aria-current={l === "Käyttäjät ja pääsy" ? "page" : undefined}><Icon name={icon} />{l}</a>)}</div>
          </nav>
          <div className="s-main">
            <h2>Käyttäjät ja pääsy</h2>
            <ServerAccess view={ACCESS} lookup={async () => ({ kind: "unavailable" })} onAdd={async () => ({ kind: "changed" }) as never} onRemove={noop} onRole={noop} onRefresh={noop} />
            <div ref={at}><Grants c={c} /></div>
          </div>
        </section>
      </div>} />
  );
}

/* ---------- The page ---------- */

const keep: { world: string; persona: Persona } = { world: "vastaukset", persona: "aino" };
function App({ d }: { d: number }) {
  const [world, setWorld] = useState(keep.world);
  const [persona, setPersona] = useState<Persona>(keep.persona);
  const [w, setW] = useState<World>(() => WORLDS.find((x) => x.id === keep.world)!.make());
  const [draft, setDraft] = useState("");
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const [run, setRun] = useState(0);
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
  const c: Ctx = { d, w, set: (f) => setW(f), draft, setDraft };
  const go = (id: string) => { keep.world = id; setWorld(id); setW(WORLDS.find((x) => x.id === id)!.make()); setDraft(""); setRun((n) => n + 1); };
  const be = (p: Persona) => { keep.persona = p; setPersona(p); };
  const Scene = persona === "aino" ? OwnerScene : persona === "matti" ? MattiScene : KaisaScene;
  return (
    <MemoryRouter initialEntries={["/"]}>
      <StatusBellProvider items={[]}>
        <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
          <p className="lab-axis"><b>{names[d]}.</b> {axes[d]}{persona === "kaisa" ? " Ylläpitäjän lista on sama kaikissa suunnissa." : ""}</p>
          <div className="lab-row">
            <span className="lab-l">Kuka katsoo</span>
            {personas.map(([id, n, r]) => <button key={id} id={`p-${id}`} type="button" aria-pressed={persona === id} onClick={() => be(id)}>{n} <small>{r}</small></button>)}
            <span className="lab-sep" />
            {[["light", "Päivä"], ["dark", "Yö"], ["contrast", "Kontrasti"]].map(([t, l]) => <button key={t} id={`theme-${t}`} type="button" aria-pressed={theme === t} onClick={() => { document.documentElement.dataset.theme = t; setTheme(t); }}>{l}</button>)}
          </div>
          <div className="lab-row">
            <span className="lab-l">Tilanne</span>
            {WORLDS.map((x) => <button key={x.id} id={`w-${x.id}`} type="button" aria-pressed={world === x.id} onClick={() => go(x.id)}>{x.label}</button>)}
          </div>
        </div>
        <div className="so-app" data-d={d + 1}><Scene key={`${persona}${run}`} c={c} /></div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark", "contrast"]);
const root = createRoot(document.getElementById("root")!);
const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
let revision = 0;
const variants = names.map((_, d) => () => <App key={++revision} d={d} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + names.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
document.body.append(picker);
new Function("stage", "variants", "history", pickerSource)(stage, variants, {
  replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* Opaque preview frame. */ } },
});
