import React, { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: ihmisten käsittely';
export const check = {
  ready: '.ra-review[data-frames-ready]',
  clicks: [
    ['[data-testid="rq-role-full"]', '[data-testid="rq-working"]'],
    ['[data-testid="rq-working"]', '[data-testid="rq-role-full"]'],
    ['[data-testid="rq-role-full"]'],
  ],
};
import { Dialog as AriaDialog, DialogTrigger, Heading, Modal, ModalOverlay, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import type { ComposerSources } from "../../../../web/src/components/composer/Composer";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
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
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { liveText, setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ChoiceMenu.css";
import { first, INVITABLE, NAMES, type Op, OPS, T, type Who } from "./text";
import "./round.css";

// Multiplayer, the people-handling round (issue proto-multiplayer-views).
// Jari 9.12.2026: no extra "Vain sinä / Kutsu" bar on top of the
// conversation; people live either in the conversation header or as a chip
// near the composer, and from there a menu handles the people (who is in,
// presence, invite more, give or take back full rights, remove) and the
// conversation's other multiplayer settings (remembered approvals, the model
// as the server's). The menu's content is the same in both directions; only
// its place differs:
// 1 Otsakkeessa: an avatar stack with "2 paikalla" at the header's right end,
//   the menu opening down.
// 2 Kentän vieressä: the same as a chip on the composer's row beside the
//   model, the menu opening up; the header keeps only a small mark.
// Rinnakkain: both directions side by side in the same state.
// The participant gets the same control with their rights in plain words,
// separate from turn state, and what Stop stops.
//
// Every view is a real production layout at a real width: the page frames
// itself in srcdoc iframes (the Habitat view sandbox allows only those), each
// running this same script with its configuration in window.name, so media
// queries and matchMedia in production components see a desktop or a phone.
// Production pieces: AppShell, WorkspaceRail, AgentNavItem, WorkspaceNavRow,
// AccountShelf, AgentHeader, ConversationFrame, ConversationTimeline,
// UserMessage, AssistantMessage, ParticipantMessage, ConversationLine,
// PersonAvatar, SharedViewer, Composer, ModelChip, ControlButton, Checkbox and
// react-aria's Popover/Dialog/Modal with production's ah-popover, ah-overlay,
// ah-modal and ah-dialog classes. The people control, its menu and the round's
// Habitat lines are the round's own. Every person and text is synthetic.
setPersonalLanguage("fi");

// The page's own script, captured while it runs, so a frame can run it too.
const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? "";
const noop = () => {};
const REAL_NOW = Date.now();
const mpt = liveText(multiplayerText);

type Role = "participant" | "full_rights";
type Cfg = {
  who: "owner" | "guest";
  dir: 1 | 2;
  device: "desk" | "phone";
  role: Role;
  working: boolean;
  theme: "light" | "dark";
  /** Which row's actions are open in the owner's menu at the start. */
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

/** The control's face: the same avatar stack and words in both places. */
function PeopleFace({ list }: { list: Person[] }) {
  const here = list.filter((p) => p.presence === "here").length;
  return (
    <>
      <span className="ah-mp-stack" aria-hidden="true">
        {list.slice(0, 4).map((p) => (
          <PersonAvatar key={p.who} subject={p.who} name={p.name} presence={p.presence} />
        ))}
      </span>
      <span className="mpi-face-text">{T.here(here)}</span>
    </>
  );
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

/** The control and its menu: in the header (1) or as a composer-row chip (2). */
function People({ cfg, w, setW }: { cfg: Cfg; w: World; setW: (f: (w: World) => World) => void }) {
  // Open at the start, except the participant's phone, which shows the
  // conversation and its turn state (Stop) instead.
  const [open, setOpen] = useState(!(cfg.who === "guest" && cfg.device === "phone"));
  const [confirming, setConfirming] = useState<Who>();
  const t = useText(multiplayerText);
  const list = people(w, { here: true });
  const here = list.filter((p) => p.presence === "here").length;
  const label = T.peopleLabel(list.length, here);
  const phone = cfg.device === "phone";
  const trigger =
    cfg.dir === 1 ? (
      <ControlButton size="row" variant="quiet" className="mpi-people-head" data-testid="people-open" aria-label={label}>
        <PeopleFace list={list} />
      </ControlButton>
    ) : (
      <ControlButton size="inline" variant="quiet" presentation="pill" className="ah-set-chip mpi-people-chip" data-testid="people-open" aria-label={label}>
        <PeopleFace list={list} />
      </ControlButton>
    );
  return (
    <>
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      {trigger}
      <Popover
        placement={cfg.dir === 1 ? "bottom end" : phone ? "top" : "top start"}
        offset={6}
        className="ah-popover mpi-popover"
        data-dir={cfg.dir}
        isNonModal
        shouldFlip={false}
      >
        <AriaDialog aria-label={T.menuTitle} className="mpi-dialog-root">
          {cfg.who === "owner" ? <OwnerMenu
              w={w}
              setW={setW}
              expandFirst={cfg.expand}
              onConfirm={(who) => {
                setOpen(false);
                setConfirming(who);
              }}
            /> : <GuestMenu w={w} cfg={cfg} />}
        </AriaDialog>
      </Popover>
    </DialogTrigger>
      {confirming ? (
        <Window label={t.confirmTitle(NAMES[confirming])} testId="full-rights-confirm" onClose={() => { setConfirming(undefined); setOpen(true); }}>
          <Heading slot="title">{t.confirmTitle(NAMES[confirming])}</Heading>
          <p>{t.confirmLead}</p>
          <ul className="ah-mp-lent">
            {t.lent.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{t.confirmAfter}</p>
          <div className="ah-dialog-actions">
            <ControlButton size="row" variant="quiet" onPress={() => { setConfirming(undefined); setOpen(true); }}>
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
                setW((x) => ({ ...x, remembered: { ...x.remembered, [who]: [] } }));
                setW((x) => ({ ...x, seq: x.seq + 1, members: x.members.map((m) => (m.who === who ? { ...m, role: "full_rights" as const } : m)), items: [...x.items, { ...membership("fr", who, "full_rights_given"), id: `fr-${x.seq}` }] }));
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
  const people = <People cfg={cfg} w={w} setW={setW} />;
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
        guideControl={cfg.dir === 1 ? people : <MpMark />}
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
        modelPicker={
          cfg.dir === 2 ? (
            <span className="mpi-row">
              {people}
              <ModelChip compact model={T.modelId} />
            </span>
          ) : (
            <ModelChip compact model={T.modelId} />
          )
        }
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
          <AppShell mobileTitle={T.title1} rail={<Rail cfg={cfg} />} main={conversation} />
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

type Review = { role: Role; working: boolean; theme: "light" | "dark" };

function frames(v: number, r: Review): { section: string; note?: string; frames: { cfg: Cfg; label: string; id: string }[]; cls: string }[] {
  const base = { role: r.role, working: r.working, theme: r.theme };
  if (v < 2) {
    const dir = (v + 1) as 1 | 2;
    return [
      {
        section: T.ownerSection,
        note: T.ownerSectionNote,
        cls: "mf-one",
        frames: [{ cfg: { ...base, who: "owner", dir, device: "desk", expand: "ville" }, label: T.desk, id: "f-owner-desk" }],
      },
      {
        section: T.guestSection,
        note: T.guestSectionNote,
        cls: "mf-one",
        frames: [{ cfg: { ...base, who: "guest", dir, device: "desk" }, label: T.desk, id: "f-guest-desk" }],
      },
      {
        section: T.phone,
        cls: "mf-phones",
        frames: [
          { cfg: { ...base, who: "owner", dir, device: "phone" }, label: T.sideOwner, id: "f-owner-phone" },
          { cfg: { ...base, who: "guest", dir, device: "phone" }, label: T.sideGuestPhone, id: "f-guest-phone" },
        ],
      },
    ];
  }
  const both = (who: "owner" | "guest", device: "desk" | "phone") =>
    ([1, 2] as const).map((dir) => ({
      cfg: { ...base, who, dir, device, expand: who === "owner" && device === "desk" ? ("ville" as Who) : undefined },
      label: T.directions[dir - 1],
      id: `f-${who}-${device}-${dir}`,
    }));
  return [
    { section: T.ownerSection, cls: "mf-two", frames: both("owner", "desk") },
    { section: T.guestSection, cls: "mf-two", frames: both("guest", "desk") },
    { section: `${T.phone} · ${T.sideOwner}`, cls: "mf-phones", frames: both("owner", "phone") },
    { section: `${T.phone} · ${T.sideGuest}`, cls: "mf-phones", frames: both("guest", "phone") },
  ];
}

function ReviewApp({ v }: { v: number }) {
  const [r, setR] = useState<Review>({ role: "participant", working: false, theme: initialTheme(["light", "dark"]) as "light" | "dark" });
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
          <span className="ra-group" role="group" aria-label={T.role}>
            {T.role}{" "}
            <span className="ra-views">
              <button type="button" data-testid="rq-role-part" aria-pressed={r.role === "participant"} onClick={() => change({ role: "participant" })}>
                {T.roles.participant}
              </button>
              <button type="button" data-testid="rq-role-full" aria-pressed={r.role === "full_rights"} onClick={() => change({ role: "full_rights" })}>
                {T.roles.full_rights}
              </button>
            </span>
          </span>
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
      <main className="mf-page" key={`${run}-${r.role}-${r.working}`}>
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
