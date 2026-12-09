import React, { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: ihmiset sirurivillä';
export const check = {
  ready: '.ra-review[data-frames-ready]',
  clicks: [
    ['[data-testid="rq-working"]', '[data-testid="rq-empty"]'],
    ['[data-testid="rq-working"]', '[data-testid="rq-empty"]'],
    ['[data-testid="rq-empty"]', '[data-testid="rq-busy"]'],
    ['[data-testid="rq-empty"]'],
  ],
};
import { Dialog as AriaDialog, DialogTrigger, Heading, Modal, ModalOverlay, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import type { FileOfferSummary, OfferState } from "../../../../web/src/app/fileOffers";
import type { Spinoff } from "../../../../web/src/app/spinoffs";
import type { ComposerSources } from "../../../../web/src/components/composer/Composer";
import { AccountShelf } from "../../../../web/src/components/Account";
import { BackgroundStrip, type WorkerAsk } from "../../../../web/src/components/BackgroundStrip";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { type AssetControls, ConversationAssets, assetEntries } from "../../../../web/src/components/ConversationAssets";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import {
  ConversationLine,
  type ConversationLineFact,
  ParticipantMessage,
  PersonAvatar,
  SharedViewer,
} from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, type AgentNavModel, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Checkbox } from "../../../../web/src/components/Primitives";
import { ProcessProvider, useProcessView } from "../../../../web/src/components/ProcessTray";
import { SpinoffContext } from "../../../../web/src/components/Spinoffs";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { liveText, setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ChoiceMenu.css";
import { first, INVITABLE, NAMES, type Op, OPS, T, type Who } from "./text";
import "./round.css";

// Multiplayer, people round 2 (issue proto-multiplayer-views). Jari 9.12.2026
// chose the chip over the header in round 1 and asked to try it in the chip
// row above the message field, where production's background strip already
// keeps the workers, helpers and processes pills and the views/files chip,
// instead of the composer's tool row beside the model. The menu is round 1's,
// unchanged (people with presence, invite more, full rights, remembered
// approvals, remove, the server's model; the participant's rights in plain
// words and what Stop stops). The axis is the chip's order and look in that
// row:
// 1 Kasvot ensin: first in the row, faces, and "2 paikalla" while the row
//   has room; the words go first when it fills.
// 2 Merkkinä viimeisenä: last, after the views/files chip, in production's
//   own assets slot; an icon and a count like every other pill, never
//   changing with the row.
// 3 Nimillä: first, faces and the others' names while there is room; then
//   only who is here; then faces.
// Rinnakkain: the three at phone width with the row full, closed and open.
//
// Every view is a real production layout at a real width, framed in srcdoc
// iframes as in round 1. The owner's row is production's BackgroundStrip fed
// by production's ProcessProvider (two running processes from the round's
// host stand-in) and SpinoffContext (two working workers), with production's
// ConversationAssets chip. The participant has no strip in production; their
// row holds the people chip alone. Every person and text is synthetic.
setPersonalLanguage("fi");

// The page's own script, captured while it runs, so a frame can run it too.
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? "";
const noop = () => {};
const REAL_NOW = Date.now();
const mpt = liveText(multiplayerText);

type Role = "participant" | "full_rights";
type Dir = 1 | 2 | 3;
type Cfg = {
  who: "owner" | "guest";
  dir: Dir;
  device: "desk" | "phone";
  role: Role;
  working: boolean;
  /** The owner's background work: workers, processes and offered files. */
  bg: boolean;
  /** The people menu is open at the start. */
  menu: boolean;
  theme: "light" | "dark";
  expand?: Who;
};
const FRAME: Cfg | null = window.name.startsWith("mpf:") ? (JSON.parse(window.name.slice(4)) as Cfg) : null;

// ---------- The conversation's synthetic facts ----------

type Member = { who: Who; state: "invited" | "joined"; role: Role; here: boolean; typing: boolean };
type Item =
  | { k: "line"; id: string; text: string }
  | { k: "fact"; id: string; fact: ConversationLineFact }
  | { k: "owner"; id: string; text: string; time: string }
  | { k: "person"; id: string; who: Who; role: Role; text: string; time: string }
  | { k: "agent"; id: string; text: string; time: string; live?: boolean };
type World = { members: Member[]; items: Item[]; remembered: Partial<Record<Who, Op[]>>; seq: number; draft: string };

const membership = (id: string, who: Who, event: NonNullable<ConversationLineFact["event"]>): Item => ({
  k: "fact",
  id,
  fact: { line_id: id, kind: "membership", event, subject: who, display_name: NAMES[who] },
});

function newWorld(cfg: Cfg): World {
  const role = cfg.role;
  const items: Item[] = [
    { k: "line", id: "l0", text: T.lineStarted },
    { k: "owner", id: "m1", text: T.m1, time: "13.40" },
    { k: "agent", id: "r1", text: T.r1, time: "13.40" },
    membership("j1", "ville", "joined"),
    membership("j2", "eero", "joined"),
    ...(role === "full_rights" ? [membership("f1", "ville", "full_rights_given")] : []),
    { k: "person", id: "m2", who: "ville", role, text: T.m2, time: "13.52" },
    { k: "agent", id: "r2", text: role === "full_rights" ? T.r2 : T.r2text, time: "13.52" },
    ...(role === "participant" && cfg.who === "guest" ? [{ k: "line" as const, id: "w1", text: T.lineWaiting }] : []),
    { k: "person", id: "m3", who: "eero", role: "participant", text: T.m3, time: "13.58" },
    ...(cfg.working
      ? [{ k: "agent" as const, id: "r3", text: T.r3, time: "13.58", live: true }]
      : [{ k: "owner" as const, id: "m4", text: T.m4, time: "14.01" }]),
  ];
  return {
    members: [
      { who: "ville", state: "joined", role, here: true, typing: !cfg.working },
      { who: "eero", state: "joined", role: "participant", here: false, typing: false },
      { who: "maija", state: "invited", role: "participant", here: false, typing: false },
    ],
    items,
    remembered: role === "participant" ? { ville: ["test"] } : {},
    seq: 1,
    draft: "",
  };
}

// ---------- Shared pieces ----------

function Line({ children }: { children: ReactNode }) {
  return (
    <p className="ah-mp-line" role="note" data-testid="habitat-line">
      <span className="ah-mp-line-mark" aria-hidden="true" />
      {children}
    </p>
  );
}

function MpMark() {
  return (
    <span className="mpi-mark" data-testid="mp-mark">
      <Icon name="users" aria-hidden="true" />
      <span className="mpi-mark-text">{T.mpMark}</span>
    </span>
  );
}

function Window({ label, testId, onClose, children }: { label: string; testId: string; onClose: () => void; children: ReactNode }) {
  return (
    <ModalOverlay isOpen isDismissable className="ah-overlay" onOpenChange={(o) => !o && onClose()}>
      <Modal className="ah-modal">
        <AriaDialog className="ah-dialog ah-helper-dialog mpi-dialog" aria-label={label} data-testid={testId}>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

type Person = { who: Who; name: string; presence: "here" | "away" | "invited" };
function people(w: World, owner: { here: boolean }): Person[] {
  return [
    { who: "aino", name: NAMES.aino, presence: owner.here ? "here" : "away" },
    ...w.members.map((m) => ({ who: m.who, name: NAMES[m.who], presence: m.state === "invited" ? ("invited" as const) : m.here ? ("here" as const) : ("away" as const) })),
  ];
}

// ---------- The menus ----------

function OwnerMenu({ w, setW, expandFirst, onConfirm }: { w: World; setW: (f: (w: World) => World) => void; expandFirst?: Who; onConfirm: (who: Who) => void }) {
  const [open, setOpen] = useState<Who | undefined>(expandFirst);
  const [remembering, setRemembering] = useState<{ who: Who; ops: Op[] }>();
  const [inviting, setInviting] = useState(false);
  const t = useText(multiplayerText);
  const add = (x: World, ...items: Item[]): World => ({ ...x, seq: x.seq + 1, items: [...x.items, ...items.map((i) => ({ ...i, id: `${i.id}-${x.seq}` }))] });
  const change = (who: Who, f: (m: Member) => Member | null, ...lines: Item[]) =>
    setW((x) => add({ ...x, members: x.members.map(f as (m: Member) => Member).filter(Boolean) as Member[] }, ...lines));
  const mine = w.members.filter((m) => m.state === "joined" && m.role === "full_rights");
  const remembered = (Object.entries(w.remembered) as [Who, Op[]][]).filter(([, ops]) => ops.length);
  const invitable = INVITABLE.filter((p) => !w.members.some((m) => m.who === p));
  return (
    <div className="mpi-menu" data-testid="people-menu">
      <Heading slot="title" className="mpi-menu-title">
        {T.menuTitle}
      </Heading>
      <ul className="mpi-people">
        <li className="mpi-person" data-testid="person-aino">
          <PersonAvatar subject="aino" name={NAMES.aino} presence="here" />
          <span className="mpi-person-text">
            <strong>
              {NAMES.aino} ({T.you})
            </strong>
            <span>
              {T.roleOwner} · {T.states.here}
            </span>
          </span>
        </li>
        {w.members.map((m) => {
          const name = NAMES[m.who];
          const state = m.state === "invited" ? T.states.invited : m.typing ? T.states.typing : m.here ? T.states.here : T.states.away;
          const rowOpen = open === m.who;
          const ops = w.remembered[m.who] ?? [];
          return (
            <li key={m.who} className="mpi-person" data-testid={`person-${m.who}`} data-open={rowOpen || undefined}>
              <PersonAvatar subject={m.who} name={name} presence={m.state === "invited" ? "invited" : m.here ? "here" : "away"} />
              <span className="mpi-person-text">
                <strong>{name}</strong>
                <span>
                  {m.state === "invited" ? state : `${t.roles[m.role]} · ${state}`}
                  {ops.length && m.role === "participant" ? ` · ${T.approvalsLabel.toLowerCase()}: ${ops.length}` : ""}
                </span>
              </span>
              <ControlButton
                size="row"
                variant="quiet"
                presentation="icon"
                className="mpi-row-more"
                data-testid={`person-more-${m.who}`}
                aria-label={T.rowMore(name)}
                aria-expanded={rowOpen}
                onPress={() => setOpen(rowOpen ? undefined : m.who)}
              >
                <Icon name="more" />
              </ControlButton>
              {rowOpen ? (
                <div className="mpi-row-actions" data-testid={`person-actions-${m.who}`}>
                  {m.state === "invited" ? (
                    <ControlButton
                      size="row"
                      variant="danger-subtle"
                      data-testid="person-cancel-invite"
                      onPress={() => {
                        setOpen(undefined);
                        change(m.who, (x) => (x.who === m.who ? null : x), { k: "line", id: "ci", text: T.lineInviteCancelled(first(m.who)) });
                      }}
                    >
                      {T.cancelInvite}
                    </ControlButton>
                  ) : (
                    <>
                      {m.role === "participant" ? (
                        <>
                          <ControlButton size="row" variant="secondary" data-testid="person-remember" onPress={() => setRemembering({ who: m.who, ops })}>
                            {T.remember}
                          </ControlButton>
                          <ControlButton size="row" variant="secondary" data-testid="person-full-rights" onPress={() => onConfirm(m.who)}>
                            {t.giveFull}
                          </ControlButton>
                        </>
                      ) : (
                        <ControlButton
                          size="row"
                          variant="danger-subtle"
                          data-testid="person-take-back"
                          onPress={() => change(m.who, (x) => (x.who === m.who ? { ...x, role: "participant" } : x), membership("tb", m.who, "full_rights_taken"))}
                        >
                          {t.takeBack}
                        </ControlButton>
                      )}
                      <ControlButton
                        size="row"
                        variant="danger-subtle"
                        data-testid="person-remove"
                        onPress={() => {
                          setOpen(undefined);
                          setW((x) => ({ ...x, remembered: { ...x.remembered, [m.who]: [] } }));
                          change(m.who, (x) => (x.who === m.who ? null : x), membership("rm", m.who, "removed"));
                        }}
                      >
                        {t.remove}
                      </ControlButton>
                    </>
                  )}
                </div>
              ) : null}
              {remembering?.who === m.who ? (
                <fieldset className="mpi-remember" data-testid="remember-panel">
                  <legend>{T.rememberTitle(first(m.who))}</legend>
                  {(Object.keys(OPS) as Op[]).map((op) => (
                    <Checkbox
                      key={op}
                      data-testid={`remember-${op}`}
                      label={
                        <>
                          {OPS[op].label} <code>{OPS[op].code}</code>
                        </>
                      }
                      checked={remembering.ops.includes(op)}
                      onChange={(on) => setRemembering({ who: m.who, ops: on ? [...remembering.ops, op] : remembering.ops.filter((o) => o !== op) })}
                    />
                  ))}
                  <p className="mpi-help">{T.rememberNote}</p>
                  <div className="mpi-inline-actions">
                    <ControlButton size="row" variant="quiet" onPress={() => setRemembering(undefined)}>
                      {T.rememberCancel}
                    </ControlButton>
                    <ControlButton
                      size="row"
                      variant="primary"
                      data-testid="remember-save"
                      onPress={() => {
                        const ops = remembering.ops;
                        setRemembering(undefined);
                        setW((x) =>
                          add(
                            { ...x, remembered: { ...x.remembered, [m.who]: ops } },
                            ops.length
                              ? { k: "line", id: "rm", text: T.lineRemembered(first(m.who), ops.map((o) => OPS[o].label.toLowerCase()).join(", ")) }
                              : { k: "line", id: "fg", text: T.lineForgot(first(m.who)) },
                          ),
                        );
                      }}
                    >
                      {T.rememberSave}
                    </ControlButton>
                  </div>
                </fieldset>
              ) : null}
            </li>
          );
        })}
      </ul>
      {inviting ? (
        <div className="mpi-invite" data-testid="invite-list">
          <p className="mpi-sub">{T.inviteTitle}</p>
          {invitable.length ? (
            <ul className="mpi-people">
              {invitable.map((p) => (
                <li key={p} className="mpi-person">
                  <PersonAvatar subject={p} name={NAMES[p]} />
                  <span className="mpi-person-text">
                    <strong>{NAMES[p]}</strong>
                  </span>
                  <ControlButton
                    size="row"
                    variant="secondary"
                    data-testid={`invite-${p}`}
                    onPress={() =>
                      setW((x) =>
                        add(
                          { ...x, members: [...x.members, { who: p, state: "invited", role: "participant", here: false, typing: false }] },
                          { k: "line", id: "iv", text: T.lineInvited(first(p)) },
                        ),
                      )
                    }
                  >
                    {T.inviteOne}
                  </ControlButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mpi-help">{T.inviteNone}</p>
          )}
        </div>
      ) : (
        <ControlButton size="row" variant="secondary" className="mpi-invite-more" data-testid="people-invite" onPress={() => setInviting(true)}>
          <Icon name="plus" />
          {T.inviteMore}
        </ControlButton>
      )}
      <section className="mpi-settings" data-testid="mp-settings" aria-label={T.settingsTitle}>
        <p className="mpi-sub">{T.settingsTitle}</p>
        <dl>
          <div>
            <dt>{T.modelLabel}</dt>
            <dd>
              <span className="mpi-model">
                <span className="mpi-model-name">{T.model}</span>
                <span className="mpi-tag">{T.modelServer}</span>
              </span>
              <span className="mpi-help">{T.modelNote}</span>
            </dd>
          </div>
          <div>
            <dt>{T.approvalsLabel}</dt>
            <dd data-testid="approvals">
              {remembered.length || mine.length ? (
                <ul className="mpi-approvals">
                  {remembered.map(([who, ops]) => (
                    <li key={who}>
                      <span>
                        <strong>{first(who)}</strong>: {ops.map((o) => OPS[o].label.toLowerCase()).join(", ")}{" "}
                        {ops.map((o) => (
                          <code key={o}>{OPS[o].code}</code>
                        ))}
                      </span>
                      <ControlButton
                        size="row"
                        variant="quiet"
                        data-testid={`forget-${who}`}
                        onPress={() => setW((x) => add({ ...x, remembered: { ...x.remembered, [who]: [] } }, { k: "line", id: "fg", text: T.lineForgot(first(who)) }))}
                      >
                        {T.forget}
                      </ControlButton>
                    </li>
                  ))}
                  {mine.map((m) => (
                    <li key={m.who}>
                      <span>
                        <strong>{T.fullRightsRow(first(m.who))}</strong>. {T.fullRightsNote}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="mpi-help">{T.approvalsNone}</span>
              )}
            </dd>
          </div>
        </dl>
        <p className="mpi-help">{T.yoursNote}</p>
      </section>
    </div>
  );
}

function GuestMenu({ w, cfg }: { w: World; cfg: Cfg }) {
  const t = useText(multiplayerText);
  const me = w.members.find((m) => m.who === "ville")!;
  const ops = w.remembered.ville ?? [];
  return (
    <div className="mpi-menu" data-testid="people-menu">
      <Heading slot="title" className="mpi-menu-title">
        {T.menuTitle}
      </Heading>
      <section className="mpi-rights" data-testid="guest-rights" data-role={me.role}>
        <p className="mpi-sub">
          {T.rightsTitle}
          <span className="ah-mp-role" data-role={me.role}>
            {t.roles[me.role]}
          </span>
        </p>
        {me.role === "full_rights" ? (
          <p>{T.rightsFull(first("aino"))}</p>
        ) : (
          <>
            <p>{T.rightsParticipant(NAMES.aino)}</p>
            {ops.length ? (
              <>
                <p>{T.rightsRemembered(first("aino"))}</p>
                <ul className="mpi-approvals">
                  {ops.map((o) => (
                    <li key={o}>
                      {OPS[o].label} <code>{OPS[o].code}</code>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        )}
        <p className="mpi-sub">{T.stopTitle}</p>
        <p>{T.stopText}</p>
        {cfg.working ? (
          <p className="mpi-now" data-testid="guest-stop-now">
            {T.stopNow}
          </p>
        ) : null}
      </section>
      <ul className="mpi-people">
        {people(w, { here: true }).map((p) => {
          const m = w.members.find((x) => x.who === p.who);
          const own = p.who === "ville";
          const state = p.presence === "invited" ? T.states.invited : m?.typing && !own ? T.states.typing : p.presence === "here" ? T.states.here : T.states.away;
          const role = p.who === "aino" ? T.roleOwner : m?.state === "invited" ? "" : t.roles[m!.role];
          return (
            <li key={p.who} className="mpi-person" data-testid={`person-${p.who}`}>
              <PersonAvatar subject={p.who} name={p.name} presence={p.presence} />
              <span className="mpi-person-text">
                <strong>{own ? `${p.name} (${T.you})` : p.name}</strong>
                <span>{role ? `${role} · ${state}` : state}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <section className="mpi-settings" aria-label={T.settingsTitle}>
        <dl>
          <div>
            <dt>{T.modelLabel}</dt>
            <dd>
              <span className="mpi-model">
                <span className="mpi-model-name">{T.model}</span>
                <span className="mpi-tag">{T.modelServer}</span>
              </span>
              <span className="mpi-help">{T.guestModel}</span>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}


// ---------- The chip in the row ----------

/** Everyone but the viewer, owner first, for the chip's faces and names. */
function others(cfg: Cfg, w: World): Person[] {
  const me: Who = cfg.who === "owner" ? "aino" : "ville";
  return people(w, { here: true }).filter((p) => p.who !== me);
}

/** How much the chip says: 0 is the most; higher levels say less. */
const LEVELS: Record<Dir, number> = { 1: 2, 2: 1, 3: 3 };

function Faces({ list, max = 3 }: { list: Person[]; max?: number }) {
  const shown = list.slice(0, max);
  return (
    <span className="ah-mp-stack mpc-faces" aria-hidden="true">
      {shown.map((p) => (
        <PersonAvatar key={p.who} subject={p.who} name={p.name} presence={p.presence} />
      ))}
      {list.length > max ? <span className="mpc-more">+{list.length - max}</span> : null}
    </span>
  );
}

function ChipFace({ cfg, w, level }: { cfg: Cfg; w: World; level: number }) {
  const list = others(cfg, w);
  const here = people(w, { here: true }).filter((p) => p.presence === "here").length;
  if (cfg.dir === 2)
    return (
      <>
        <Icon name="users" className="ah-bg-kind-ic" />
        <span className="ah-bg-n mpc-n">
          {list.some((p) => p.presence === "here") ? <span className="mpc-dot" aria-hidden="true" /> : null}
          {list.length + 1}
        </span>
      </>
    );
  if (cfg.dir === 1)
    return (
      <>
        <Faces list={list} />
        {level === 0 ? <span className="mpc-words">{T.here(here)}</span> : null}
      </>
    );
  const present = list.filter((p) => p.presence === "here").map((p) => first(p.who));
  return (
    <>
      <Faces list={list} max={level === 0 ? 3 : 2} />
      {level === 0 ? (
        <span className="mpc-words mpc-names">{list.map((p) => first(p.who)).join(", ")}</span>
      ) : level === 1 && present.length ? (
        <span className="mpc-words">{T.presentNames(present)}</span>
      ) : null}
    </>
  );
}

/** The chip and its menu, opening up from the row. One floating panel at a
 * time: the strip's own panel closes the menu, and the menu closes it. */
function People({ cfg, w, setW, level }: { cfg: Cfg; w: World; setW: (f: (w: World) => World) => void; level: number }) {
  const [open, setOpen] = useState(cfg.menu);
  const [confirming, setConfirming] = useState<Who>();
  const t = useText(multiplayerText);
  const view = useProcessView();
  const list = people(w, { here: true });
  const here = list.filter((p) => p.presence === "here").length;
  const label = T.peopleLabel(list.length, here);
  const phone = cfg.device === "phone";
  useEffect(() => {
    if (view?.panel) setOpen(false);
  }, [view?.panel]);
  return (
    <>
      <DialogTrigger
        isOpen={open}
        onOpenChange={(o) => {
          if (o) view?.setPanel(null);
          setOpen(o);
        }}
      >
        <ControlButton
          size="inline"
          variant="quiet"
          presentation="pill"
          className="ah-bg-badge mpc-chip"
          data-dir={cfg.dir}
          data-level={level}
          data-testid="people-open"
          aria-label={label}
          title={label}
        >
          <ChipFace cfg={cfg} w={w} level={level} />
        </ControlButton>
        <Popover placement={phone ? "top" : "top start"} offset={8} className="ah-popover mpi-popover" isNonModal shouldFlip={false}>
          <AriaDialog aria-label={T.menuTitle} className="mpi-dialog-root">
            {cfg.who === "owner" ? (
              <OwnerMenu
                w={w}
                setW={setW}
                expandFirst={cfg.expand}
                onConfirm={(who) => {
                  setOpen(false);
                  setConfirming(who);
                }}
              />
            ) : (
              <GuestMenu w={w} cfg={cfg} />
            )}
          </AriaDialog>
        </Popover>
      </DialogTrigger>
      {confirming ? (
        <Window
          label={t.confirmTitle(NAMES[confirming])}
          testId="full-rights-confirm"
          onClose={() => {
            setConfirming(undefined);
            setOpen(true);
          }}
        >
          <Heading slot="title">{t.confirmTitle(NAMES[confirming])}</Heading>
          <p>{t.confirmLead}</p>
          <ul className="ah-mp-lent">
            {t.lent.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{t.confirmAfter}</p>
          <div className="ah-dialog-actions">
            <ControlButton
              size="row"
              variant="quiet"
              onPress={() => {
                setConfirming(undefined);
                setOpen(true);
              }}
            >
              {t.cancel}
            </ControlButton>
            <ControlButton
              size="row"
              variant="danger"
              data-testid="full-rights-confirm-give"
              onPress={() => {
                const who = confirming;
                setConfirming(undefined);
                setOpen(true);
                setW((x) => ({
                  ...x,
                  seq: x.seq + 1,
                  remembered: { ...x.remembered, [who]: [] },
                  members: x.members.map((m) => (m.who === who ? { ...m, role: "full_rights" as const } : m)),
                  items: [...x.items, { ...membership("fr", who, "full_rights_given"), id: `fr-${x.seq}` }],
                }));
              }}
            >
              {t.confirm}
            </ControlButton>
          </div>
        </Window>
      ) : null}
    </>
  );
}

/** Says less, a level at a time, while the row's last chip runs past its end;
 * starts from the most again when the row's width or its other chips change. */
function useFit(levels: number, line: React.RefObject<HTMLElement | null>) {
  // The tick makes a reset measure again even when the level was already 0:
  // the strip's pills arrive after the chip, without the chip rendering.
  const [{ level }, setFit] = useState({ level: 0, tick: 0 });
  const setLevel = (n: number) => setFit((f) => ({ level: n, tick: f.tick }));
  const restart = () => setFit((f) => ({ level: 0, tick: f.tick + 1 }));
  useLayoutEffect(() => {
    const el = line.current;
    if (!el || level >= levels - 1) return;
    const end = el.getBoundingClientRect().right;
    let right = 0;
    for (const c of el.querySelectorAll(".ah-bg-badge, .ah-bg-tell")) right = Math.max(right, c.getBoundingClientRect().right);
    if (right > end + 0.5) setLevel(level + 1);
  });
  useEffect(() => {
    const el = line.current;
    if (!el) return;
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        restart();
      }
    });
    ro.observe(el);
    const mo = new MutationObserver((records) => {
      if (records.some((r) => !(r.target as Element).closest?.(".mpc-chip, .ah-bg-pop"))) restart();
    });
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [line]);
  return level;
}

// The owner's background work: two workers, two processes, two offered files.
const CONVO = "pi:7c2e9a41-5b3d-4e8f-a1c6-0d9b8e7f6a52";
const ago = (min: number) => new Date(REAL_NOW - min * 60000).toISOString();
const run = (id: string, title: string, min: number): Spinoff =>
  ({
    run_id: `01m9ab${id}`.padEnd(26, "0"),
    title,
    created_at: ago(min),
    state: "working",
    preserved: false,
    branch: `wt/${title}`,
    worktree: `/home/aino/src/yhdistys-sivut__worktrees/wt-${title}`,
    source_branch: "main",
    summary: "",
    harness: "pi",
  }) as Spinoff;
const SPINOFFS = {
  data: { schema_version: 1 as const, parent_id: CONVO, availability: "available" as const, runs: [run("w1", "etusivun-uutiset", 6), run("w2", "kokouskutsu-pdf", 3)], transcripts: [] },
  open: noop,
};
const NO_SPINOFFS = { data: { ...SPINOFFS.data, runs: [] }, open: noop };
const ASK: WorkerAsk = { phases: {}, target: "here", send: noop };
const fileOffer = (id: string, title: string, path: string, bytes: number, min: number, lines: number) => {
  const offer = { offer_id: id, title, files: 1, bytes, created_at: ago(min), conversation_id: CONVO } as FileOfferSummary;
  const state = { state: "ready", manifest: { offer, items: [{ path, bytes, kind: "markdown", lines }] } } as OfferState;
  return { offer, state };
};
const ENTRIES = assetEntries(
  [],
  [
    fileOffer("fb7q2mkx9c4t1n8w3r6y5p0zda", "Tapahtumasivun luonnos", "sivut/tapahtumat.md", 4200, 20, 64),
    fileOffer("fc3w8nq1x6m4k9t2r7y5p0zdab", "Kokouskutsu", "kokouskutsu.md", 1900, 12, 31),
  ],
);
const ASSET_CONTROLS: AssetControls = { toggle: noop, href: () => "#", until: () => undefined, actions: () => null };
const PROCESSES = [
  { id: "p-dev", name: "sivujen esikatselu", command_preview: "npm run dev", min: 18 },
  { id: "p-links", name: "linkkien tarkistus", command_preview: "make check-links --watch", min: 7 },
].map((p) => ({
  id: p.id,
  name: p.name,
  command_preview: p.command_preview,
  process_token: `tok-${p.id}`,
  status: "running",
  started_at: REAL_NOW - p.min * 60000,
  ended_at: null,
  exit_code: null,
  signal: null,
  end_reason: null,
  wakes_agent: false,
  run_ids: [],
}));

/** The row above the message field. Direction 2 puts the chip in the strip's
 * own assets slot, after everything; 1 and 3 lead the row with it, which
 * production's strip has no slot for, so the round lines them up itself. */
function ChipRow({ cfg, w, setW, working }: { cfg: Cfg; w: World; setW: (f: (w: World) => World) => void; working: boolean }) {
  const line = useRef<HTMLDivElement>(null);
  const level = useFit(LEVELS[cfg.dir], line);
  const chip = <People cfg={cfg} w={w} setW={setW} level={level} />;
  const owner = cfg.who === "owner";
  const assets = owner && cfg.bg ? <ConversationAssets entries={ENTRIES} controls={ASSET_CONTROLS} /> : null;
  const strip = (slot: ReactNode) =>
    owner ? (
      <SpinoffContext.Provider value={cfg.bg ? SPINOFFS : NO_SPINOFFS}>
        <BackgroundStrip agentIdle={!working} ask={ASK} assets={slot} />
      </SpinoffContext.Provider>
    ) : slot ? (
      <BackgroundStrip assets={slot} />
    ) : null;
  if (cfg.dir === 2)
    return (
      <div className="mpc-slot" data-testid="chip-row">
        {strip(
          <>
            {assets}
            {chip}
          </>,
        )}
      </div>
    );
  return (
    <section className="ah-bg-strip mpc-lead" aria-label={T.rowLabel} data-testid="chip-row">
      <div className="mpc-line" ref={line}>
        {chip}
        {strip(assets)}
      </div>
    </section>
  );
}

// ---------- The frame: one production view at one width ----------

function Thread({ items, guest }: { items: Item[]; guest: boolean }) {
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === "owner" && !guest ? "user" : i.k === "agent" ? "assistant" : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === "line" ? (
              <Line>{i.text}</Line>
            ) : i.k === "fact" ? (
              <ConversationLine fact={i.fact} />
            ) : i.k === "owner" ? (
              guest ? (
                <ParticipantMessage
                  at={i.time}
                  fact={{ message_id: i.id, subject: "aino", display_name: NAMES.aino, role: "owner" as unknown as "participant", text: i.text }}
                />
              ) : (
                <UserMessage sourceText={i.text} onCopy={noop} time={i.time}>
                  <Markdown text={i.text} />
                </UserMessage>
              )
            ) : i.k === "person" ? (
              <ParticipantMessage at={i.time} fact={{ message_id: i.id, subject: i.who, display_name: NAMES[i.who], role: i.role, text: i.text }} />
            ) : (
              <AssistantMessage streamState={i.live ? "streaming" : "complete"} time={i.time} onCopy={noop}>
                <Markdown text={i.text} />
              </AssistantMessage>
            )}
          </div>
        ),
      }))}
    />
  );
}

const SOURCES: ComposerSources = {
  commands: async () => ({ answered_by: "helper", commands: [] }),
  files: async () => ({ files: [{ path: "sivut/tapahtumat.md" }], matched: 1, truncated: false }),
  workspaceName: T.workspace,
};

function Rail({ cfg }: { cfg: Cfg }) {
  const status = useText(statusText);
  const id = useId();
  const row: AgentNavModel = {
    agentId: "mp-kevat",
    href: "/c/mp-kevat",
    title: T.title1,
    workspaceId: T.workspace,
    workspaceName: T.workspace,
    changedAt: REAL_NOW - 120_000,
    activity: cfg.working ? "working" : "idle",
    activityLabel: cfg.working ? T.agentStates.working : "",
    controlLabel: "",
    detail: cfg.who === "guest" ? T.ownerOf(NAMES.aino) : "",
    selected: true,
  } as AgentNavModel;
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="1"
      listState="ready"
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: cfg.who === "owner" ? NAMES.aino : NAMES.ville, email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" aria-labelledby={id}>
          <h2 className="ah-rail-section-head" id={id}>
            {cfg.who === "owner" ? T.workspace : mpt.sharedWithYou}
          </h2>
          <ul>
            <AgentNavItem {...row} now={REAL_NOW} />
          </ul>
        </section>
      }
    >
      {cfg.who === "owner" ? <WorkspaceNavRow name={T.workspace} href={`/workspaces/${T.workspace}`} /> : null}
    </WorkspaceRail>
  );
}


function FrameApp({ cfg }: { cfg: Cfg }) {
  const [w, setWorld] = useState(() => newWorld(cfg));
  const setW = (f: (w: World) => World) => setWorld(f);
  const [stopSent, setStopSent] = useState(false);
  const guest = cfg.who === "guest";
  const send = () => {
    const text = w.draft.trim();
    if (!text) return;
    setW((x) => ({
      ...x,
      seq: x.seq + 1,
      draft: "",
      items: [...x.items, guest ? { k: "person", id: `s${x.seq}`, who: "ville", role: cfg.role, text, time: "14.05" } : { k: "owner", id: `s${x.seq}`, text, time: "14.05" }],
    }));
  };
  const working = cfg.working && !stopSent;
  const conversation = (
    <ConversationFrame>
      <AgentHeader
        title={T.title1}
        workspaceLabel={guest ? T.ownerOf(first("aino")) : T.workspace}
        workspaceHref={guest ? "/shared" : `/workspaces/${T.workspace}`}
        activityLabel={working ? T.agentStates.working : ""}
        activityKind={working ? "working" : "neutral"}
        activityAnimated={working}
        controlLabel=""
        detailsExpanded={false}
        onToggleDetails={noop}
        settings={{ model: T.model }}
        guideControl={<MpMark />}
      />
      <ConversationStream>
        <SharedViewer.Provider value={guest ? { subject: "ville", owner: NAMES.aino, share: "s-proto", agentId: "mp-kevat", revision: "1" } : undefined}>
          <Thread items={w.items} guest={guest} />
        </SharedViewer.Provider>
      </ConversationStream>
      <Composer
        value={w.draft}
        onChange={(v) => setW((x) => ({ ...x, draft: v }))}
        activity={working ? "working" : "idle"}
        selectedWorkingMode={guest ? "follow_up" : "steer"}
        onModeChange={noop}
        onSendNow={send}
        onSteer={send}
        onFollowUp={send}
        onInterrupt={() => setStopSent(true)}
        sources={guest ? undefined : SOURCES}
        csrf={guest ? undefined : "prototype"}
        idlePlaceholder={guest ? mpt.placeholder : undefined}
        beforeField={<ChipRow cfg={cfg} w={w} setW={setW} working={working} />}
        modelPicker={<ModelChip compact model={T.modelId} />}
      />
    </ConversationFrame>
  );
  useEffect(() => {
    parent.postMessage({ mpf: "ready", name: window.name }, "*");
  }, []);
  return (
    <MemoryRouter initialEntries={["/c/mp-kevat"]}>
      <StatusBellProvider items={[]}>
        <div className="mpi-frame" data-who={cfg.who} data-dir={cfg.dir} data-device={cfg.device} data-frame-ready>
          <AppShell
            mobileTitle={T.title1}
            rail={<Rail cfg={cfg} />}
            main={
              guest ? (
                conversation
              ) : (
                <ProcessProvider id={CONVO} csrf="prototype" onLogin={noop} onStatusEvent={() => noop}>
                  {conversation}
                </ProcessProvider>
              )
            }
          />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- The review page ----------

let SRC = "";
function frameSource(theme: string) {
  if (!SRC) {
    const css = Array.from(document.head.querySelectorAll("style"))
      .map((s) => s.textContent)
      .join("\n");
    SRC = `<!doctype html><html lang="fi" data-theme="__THEME__"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF_JS.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  }
  return SRC.replace("__THEME__", theme);
}

const DESK = { w: 1280, h: 780 };
const PHONE = { w: 390, h: 800 };

function Frame({ cfg, label, testId }: { cfg: Cfg; label: string; testId: string }) {
  const size = cfg.device === "desk" ? DESK : PHONE;
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / size.w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.w]);
  return (
    <figure className="mf-figure" data-device={cfg.device} data-testid={testId}>
      <figcaption>{label}</figcaption>
      <div className="mf-box" ref={box} style={{ height: size.h * scale, maxWidth: size.w }}>
        {scale ? (
          <iframe
            name={`mpf:${JSON.stringify(cfg)}`}
            srcDoc={frameSource(cfg.theme)}
            title={label}
            width={size.w}
            height={size.h}
            style={{ transform: `scale(${scale})` }}
          />
        ) : null}
      </div>
    </figure>
  );
}

type Review = { working: boolean; bg: boolean; theme: "light" | "dark" };
type Section = { section: string; note?: string; frames: { cfg: Cfg; label: string; id: string }[]; cls: string };

function frames(v: number, r: Review): Section[] {
  const base = { role: "participant" as Role, theme: r.theme };
  if (v < 3) {
    const dir = (v + 1) as Dir;
    return [
      {
        section: T.ownerSection,
        note: r.bg ? T.ownerSectionNote : T.ownerSectionEmpty,
        cls: "mf-one",
        frames: [{ cfg: { ...base, who: "owner", dir, device: "desk", working: r.working, bg: r.bg, menu: true }, label: T.desk, id: "f-owner-desk" }],
      },
      {
        section: T.guestSection,
        note: T.guestSectionNote,
        cls: "mf-one",
        frames: [{ cfg: { ...base, who: "guest", dir, device: "desk", working: r.working, bg: false, menu: true }, label: T.desk, id: "f-guest-desk" }],
      },
      {
        section: T.phone,
        note: T.phoneNote,
        cls: "mf-phones",
        frames: [
          { cfg: { ...base, who: "owner", dir, device: "phone", working: true, bg: r.bg, menu: false }, label: T.sideOwner, id: "f-owner-phone" },
          { cfg: { ...base, who: "guest", dir, device: "phone", working: true, bg: false, menu: false }, label: T.sideGuest, id: "f-guest-phone" },
        ],
      },
    ];
  }
  const three = (who: "owner" | "guest", menu: boolean, key: string) =>
    ([1, 2, 3] as const).map((dir) => ({
      cfg: { ...base, who, dir, device: "phone" as const, working: true, bg: who === "owner" && r.bg, menu },
      label: T.directions[dir - 1],
      id: `f-${key}-${dir}`,
    }));
  return [
    { section: T.sideClosed, cls: "mf-three", frames: three("owner", false, "closed") },
    { section: T.sideOpen, cls: "mf-three", frames: three("owner", true, "open") },
    { section: T.sideGuestOpen, cls: "mf-three", frames: three("guest", true, "guest") },
  ];
}

function ReviewApp({ v }: { v: number }) {
  const [r, setR] = useState<Review>({ working: false, bg: true, theme: initialTheme(["light", "dark"]) as "light" | "dark" });
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState<Set<string>>(new Set());
  const sections = frames(v, r);
  const total = sections.reduce((n, s) => n + s.frames.length, 0);
  useEffect(() => {
    document.documentElement.dataset.theme = r.theme;
    document.documentElement.lang = "fi";
  }, [r.theme]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf === "ready") setReady((s) => new Set(s).add(String(e.data.name)));
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  const change = (next: Partial<Review>) => {
    setReady(new Set());
    setR((x) => ({ ...x, ...next }));
  };
  const relaunch = (theme: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", theme);
    p.set("v", String(v + 1));
    location.search = p.toString();
  };
  return (
    <div className="ra-review" data-direction={v} data-frames-ready={ready.size >= total || undefined}>
      <header className="ra-bar">
        <strong className="ra-title">{T.title}</strong>
        <p className="ra-intro">{T.intro}</p>
        <ol className="ra-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={i === v || undefined}>
              <strong>{T.directions[i]}</strong> {l}
            </li>
          ))}
        </ol>
        <div className="ra-controls">
          <span className="ra-group" role="group" aria-label={T.bgLabel}>
            {T.bgLabel}{" "}
            <span className="ra-views">
              <button type="button" data-testid="rq-busy" aria-pressed={r.bg} onClick={() => change({ bg: true })}>
                {T.bgStates.busy}
              </button>
              <button type="button" data-testid="rq-empty" aria-pressed={!r.bg} onClick={() => change({ bg: false })}>
                {T.bgStates.empty}
              </button>
            </span>
          </span>
          {v < 3 ? (
            <span className="ra-group" role="group" aria-label={T.agent}>
              {T.agent}{" "}
              <span className="ra-views">
                <button type="button" data-testid="rq-idle" aria-pressed={!r.working} onClick={() => change({ working: false })}>
                  {T.agentStates.idle}
                </button>
                <button type="button" data-testid="rq-working" aria-pressed={r.working} onClick={() => change({ working: true })}>
                  {T.agentStates.working}
                </button>
              </span>
            </span>
          ) : null}
          <label>
            {T.theme}{" "}
            <select data-testid="rq-theme" value={r.theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
          <button
            type="button"
            className="ra-event"
            data-testid="rq-reset"
            onClick={() => {
              setReady(new Set());
              setRun((n) => n + 1);
            }}
          >
            {T.reset}
          </button>
        </div>
      </header>
      <main className="mf-page" key={`${run}-${r.bg}-${r.working}`}>
        {sections.map((s) => (
          <section key={s.section} className="mf-section">
            <h2>{s.section}</h2>
            {s.note ? <p className="mf-note">{s.note}</p> : null}
            <div className={s.cls}>
              {s.frames.map((f) => (
                <Frame key={f.id} cfg={f.cfg} label={f.label} testId={f.id} />
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}

// ---------- Host stand-in: only what the production shell asks for ----------

const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  if (path === "/api/v1/server") return json({ schema_version: 1, name: "Habitat", administrator: false, version: "0.0.0-proto" });
  if (path.endsWith("/processes"))
    return json({
      schema_version: 1,
      owner_generation: "og-proto",
      availability: "available",
      unavailable_reason: null,
      processes: FRAME?.bg ? PROCESSES : [],
      interrupted: [],
    });
  return new Response("", { status: 404 });
};

const root = createRoot(document.getElementById("root")!);
if (FRAME) {
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.lang = "fi";
  root.render(<FrameApp cfg={FRAME} />);
} else {
  const params = new URLSearchParams(location.search);
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === "" ? null : view));
    },
  };
  const variants = T.directions.map((_, v) => () => <ReviewApp key={v} v={v} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(T.directions.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
  T.directions.forEach((n, i) => {
    const button = document.createElement("button");
    button.className = "proto-picker-item";
    button.textContent = n;
    if (i === startAt) {
      button.setAttribute("data-active", "");
      button.setAttribute("aria-current", "true");
    }
    picker.append(button);
  });
  document.body.append(picker);
  new Function("stage", "variants", pickerSource)(stageSink, variants);
}
