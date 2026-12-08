import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AssistantMessage,
  Composer,
  UserMessage,
} from "../../../../web/src/components/Conversation";
import type { ComposerSources } from "../../../../web/src/components/composer/Composer";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import {
  type ConversationLineFact,
  ConversationLine,
  ParticipantMessage,
  PersonAvatar,
  SharedCard,
  SharedViewer,
} from "../../../../web/src/components/Multiplayer";
import {
  AgentHeader,
  AgentNavItem,
  type AgentNavModel,
} from "../../../../web/src/components/Navigation";
import { Button } from "../../../../web/src/components/Primitives";
import { useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { CONV, P, PROCS, T, TOOL_ARGS, type Who, WS } from "./text";

// Shared pieces of the round. Production components are imported unchanged;
// where production's piece is an app-layer component bound to the host's
// store (OwnerPeopleBand, WaitingCard, ApprovalCard, TakeBackCard,
// SharedWithYouRail, the shared page's strip and invite), the same markup is
// written here with production's classes, SharedCard, Button and the
// multiplayer text catalogue, so it looks exactly as it ships.

export const noop = () => {};
export const NOW = Date.parse("2026-12-08T12:30:00Z");

/** The review's toast, set by App. */
export const Toast = createContext<(t: string) => void>(noop);
export const useToast = () => useContext(Toast);

export const SOURCES: ComposerSources = {
  commands: async () => ({ answered_by: "helper", commands: [] }),
  files: async () => ({
    files: [
      { path: "sivut/kevatjuhla.md" },
      { path: "data/ilmoittautumiset.csv" },
    ],
    matched: 2,
    truncated: false,
  }),
  workspaceName: WS,
};

// ---------- Frames ----------

/** One simulated screen. Wide frames (container ≥ 700 px) show the rail. */
export function Frame({
  phone,
  rail,
  railAlways,
  children,
  label,
  testId,
}: {
  phone?: boolean;
  rail?: ReactNode;
  railAlways?: boolean;
  children: ReactNode;
  label: string;
  testId?: string;
}) {
  return (
    <section
      className={`mv-frame${phone ? " mv-phone" : ""}${railAlways ? " mv-rail-always" : ""}`}
      aria-label={label}
      data-testid={testId}
    >
      {phone ? (
        <header className="mv-phonebar">
          <Icon name="menu" />
          <span>{label}</span>
        </header>
      ) : (
        <header className="mv-cap">{label}</header>
      )}
      <div className="mv-frame-body">
        {rail && !phone ? (
          <aside className="mv-frame-rail">{rail}</aside>
        ) : null}
        <div className="mv-frame-main">{children}</div>
      </div>
    </section>
  );
}

/** A dialog inside its frame, with production's dialog classes. A real
 * react-aria modal would cover the whole review page. */
export function Dlg({
  title,
  testId,
  onClose,
  children,
  actions,
}: {
  title: string;
  testId: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const t = useText(multiplayerText);
  return (
    <div className="mv-scrim">
      <div className="ah-modal mv-modal">
        <section
          className="ah-dialog"
          role="dialog"
          aria-label={title}
          data-testid={testId}
        >
          <h2 className="mv-dlg-title">{title}</h2>
          {children}
          <div className="ah-dialog-actions">
            <Button
              data-testid={`${testId}-close`}
              size="page"
              variant="secondary"
              label={actions ? t.cancel : t.close}
              onPress={onClose}
            />
            {actions}
          </div>
        </section>
      </div>
    </div>
  );
}

// ---------- Conversation pieces ----------

export function OwnerHead({
  title = CONV,
  mp,
  model,
}: {
  title?: string;
  mp?: boolean;
  model?: string;
}) {
  return (
    <AgentHeader
      title={title}
      workspaceLabel={WS}
      workspaceHref={`/workspaces/${WS}`}
      activityLabel=""
      controlLabel=""
      detailsExpanded={false}
      onToggleDetails={noop}
      settings={model ? { model } : undefined}
      guideControl={mp ? <MpMark /> : undefined}
    />
  );
}

export function MpMark() {
  return (
    <span className="mv-mpmark" data-testid="mp-mark">
      <Icon name="users" />
      {T.mpMark}
    </span>
  );
}

/** The shared page's head, as the participant sees it. */
export function GuestHead({
  people,
  children,
}: {
  people: Who[];
  children?: ReactNode;
}) {
  const t = useText(multiplayerText);
  return (
    <header className="ah-mp-shared-head">
      <h1>{CONV}</h1>
      <p>
        {t.ownerLine(P.aino.name)} · {t.workspaceLine(WS)}
      </p>
      {children ?? (
        <p className="ah-mp-stack" data-testid="shared-people">
          {people.map((w) => (
            <PersonAvatar
              key={w}
              subject={P[w].subject}
              name={P[w].name}
              presence={w === "maija" ? "away" : "here"}
            />
          ))}
        </p>
      )}
    </header>
  );
}

export function Feed({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const atEnd = useRef(true);
  // The feed follows its end, as the conversation does, until the reader
  // scrolls up; fonts and portals settle after the first paint.
  useLayoutEffect(() => {
    const el = ref.current;
    const ol = list.current;
    if (!el || !ol) return;
    const follow = () => {
      if (atEnd.current) el.scrollTop = el.scrollHeight;
    };
    follow();
    const o = new ResizeObserver(follow);
    o.observe(ol);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <div
      className="ah-conversation-stream mv-stream"
      ref={ref}
      onScroll={() => {
        const el = ref.current;
        if (el)
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }}
    >
      <ol className="ah-feed" ref={list}>
        {children}
      </ol>
    </div>
  );
}

export function Me({ text, time = "14.02" }: { text: string; time?: string }) {
  return (
    <li>
      <UserMessage sourceText={text} onCopy={noop} time={time}>
        <Markdown text={text} />
      </UserMessage>
    </li>
  );
}

export function Agent({
  text,
  time = "14.03",
  above,
  testId,
}: {
  text: string;
  time?: string;
  above?: ReactNode;
  testId?: string;
}) {
  return (
    <li data-testid={testId}>
      {above}
      <AssistantMessage streamState="complete" time={time} onCopy={noop}>
        <Markdown text={text} />
      </AssistantMessage>
    </li>
  );
}

export function Other({
  who,
  text,
  time = "14.05",
  role = "participant",
  children,
}: {
  who: Who;
  text: string;
  time?: string;
  role?: "participant" | "full_rights" | "owner";
  children?: ReactNode;
}) {
  return (
    <li>
      <ParticipantMessage
        fact={{
          message_id: `m-${who}-${time}`,
          subject: P[who].subject,
          display_name: P[who].name,
          role: role as "participant",
          text,
        }}
        at={time}
      />
      {children}
    </li>
  );
}

/** Habitat's line: production's for its own facts, the same markup for a new one. */
export function Line({
  fact,
  text,
  testId,
}: {
  fact?: Omit<ConversationLineFact, "line_id">;
  text?: string;
  testId?: string;
}) {
  return (
    <li>
      {fact ? (
        <ConversationLine fact={{ line_id: "l", ...fact }} />
      ) : (
        <p
          className="ah-mp-line"
          role="note"
          data-testid={testId ?? "habitat-line"}
        >
          <span className="ah-mp-line-mark" aria-hidden="true" />
          {text}
        </p>
      )}
    </li>
  );
}

/** The participant's view: their own messages say "Sinä". */
export function AsGuest({ children }: { children: ReactNode }) {
  return (
    <SharedViewer.Provider
      value={{
        subject: P.ville.subject,
        owner: P.aino.name,
        share: "sexampleexampleexampleexample",
        agentId: "pi:example",
        revision: "r1",
      }}
    >
      {children}
    </SharedViewer.Provider>
  );
}

// ---------- Owner's people row (OwnerPeopleBand's markup) ----------

export type Member = {
  who: Who;
  state: "invited" | "joined";
  role: "participant" | "full_rights";
  here?: boolean;
  remembered?: number;
};

export function Band({
  members,
  onOpen,
  onInvite,
  extra,
}: {
  members: Member[];
  onOpen?: () => void;
  onInvite?: () => void;
  extra?: ReactNode;
}) {
  const t = useText(multiplayerText);
  const here = members.filter((m) => m.here).length;
  return (
    <div className="ah-mp-band" data-testid="people-band">
      <button
        type="button"
        className="ah-mp-band-people"
        data-testid="people-band-open"
        aria-label={t.people}
        onClick={onOpen}
      >
        {members.length ? (
          <span className="ah-mp-stack">
            {members.map((m) => (
              <PersonAvatar
                key={m.who}
                subject={P[m.who].subject}
                name={P[m.who].name}
                presence={
                  m.state === "invited" ? "invited" : m.here ? "here" : "away"
                }
              />
            ))}
          </span>
        ) : null}
        <span>{members.length ? t.present(here) : t.nobody}</span>
        {members
          .filter((m) => m.role === "full_rights")
          .map((m) => (
            <span key={m.who} className="ah-mp-role" data-role="full_rights">
              {P[m.who].first} · {t.roles.full_rights}
            </span>
          ))}
        {members
          .filter((m) => m.remembered)
          .map((m) => (
            <span
              key={m.who}
              className="ah-mp-role"
              data-testid="band-remembered"
            >
              {P[m.who].first} · {T.remembered(m.remembered ?? 0)}
            </span>
          ))}
      </button>
      {onInvite ? (
        <Button
          data-testid="people-invite"
          size="row"
          variant="quiet"
          label={t.invite}
          onPress={onInvite}
        />
      ) : null}
      {extra}
    </div>
  );
}

/** InviteDialog's list, with production copy unless `lead` replaces it. */
export function InvitePicker({
  invited,
  onInvite,
  lead,
  testId = "invite-dialog",
  onClose,
}: {
  invited: Who[];
  onInvite: (w: Who) => void;
  lead?: string;
  testId?: string;
  onClose: () => void;
}) {
  const t = useText(multiplayerText);
  return (
    <Dlg title={t.inviteTitle} testId={testId} onClose={onClose}>
      <p>{lead ?? t.inviteLead}</p>
      <ul className="ah-mp-list">
        {(["ville", "maija", "oskari"] as Who[]).map((w) => (
          <li key={w} data-testid="invite-person" data-subject={w}>
            <PersonAvatar subject={P[w].subject} name={P[w].name} />
            <span className="ah-mp-person">
              <strong>{P[w].name}</strong>
              {invited.includes(w) ? <span>{t.membership.invited}</span> : null}
            </span>
            {!invited.includes(w) ? (
              <span className="ah-mp-row-actions">
                <Button
                  data-testid={`invite-add-${w}`}
                  size="row"
                  variant="secondary"
                  label={t.inviteOne}
                  onPress={() => onInvite(w)}
                />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </Dlg>
  );
}

// ---------- Composers ----------

export function OwnerComposer({
  model,
  onSend,
  before,
}: {
  model?: string;
  onSend?: (text: string) => void;
  before?: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const toast = useToast();
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (onSend) onSend(text);
    else toast(T.notInRound);
    setDraft("");
  };
  return (
    <Composer
      value={draft}
      onChange={setDraft}
      activity="idle"
      selectedWorkingMode="steer"
      onModeChange={noop}
      onSendNow={send}
      onSteer={send}
      onFollowUp={send}
      sources={SOURCES}
      beforeField={before}
      modelPicker={model ? <ModelChip compact model={model} /> : undefined}
    />
  );
}

/** The participant's composer as SharedPage draws it: no csrf, so no
 * attachments, pasted pictures or dictation. */
export function GuestComposer({
  strip,
  onSend,
  placeholder,
}: {
  strip?: ReactNode;
  onSend?: (text: string) => void;
  placeholder?: string;
}) {
  const t = useText(multiplayerText);
  const [draft, setDraft] = useState("");
  const toast = useToast();
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (onSend) onSend(text);
    else toast(T.notInRound);
    setDraft("");
  };
  return (
    <Composer
      value={draft}
      onChange={setDraft}
      activity="idle"
      selectedWorkingMode="follow_up"
      editorAvailability={{ state: "enabled" }}
      idlePlaceholder={placeholder ?? t.placeholder}
      beforeField={strip}
      onSendNow={send}
      onSteer={send}
      onFollowUp={send}
      onModeChange={noop}
    />
  );
}

/** SharedPage's strip, production text. */
export function Strip({
  full,
  waiting = 0,
  text,
}: {
  full?: boolean;
  waiting?: number;
  text?: string;
}) {
  const t = useText(multiplayerText);
  return (
    <div
      className="ah-mp-strip"
      data-testid="shared-strip"
      data-mode={full ? "tools" : "text_only"}
      role="status"
    >
      <div className="ah-mp-strip-row">
        <span>{text ?? (full ? t.stripFull : t.stripTextOnly)}</span>
      </div>
      {waiting ? (
        <div className="ah-mp-strip-row" data-testid="shared-strip-waiting">
          {t.stripWaiting(waiting)}
        </div>
      ) : null}
    </div>
  );
}

// ---------- Rail ----------

export type RailRow = {
  id: string;
  title: string;
  mp?: boolean;
  activity?: AgentNavModel["activity"];
  attention?: string;
  note?: string;
  selected?: boolean;
};
export type RailSection = { title: string; rows: RailRow[]; testId?: string };
export type ShareRow = {
  owner: Who;
  title?: string;
  invited?: boolean;
  note?: string;
};

const navRow = (r: RailRow): AgentNavModel => ({
  agentId: r.id,
  href: `/workspaces/${WS}?conversation=${r.id}`,
  title: r.title,
  workspaceId: WS,
  workspaceName: WS,
  changedAt: NOW - 25 * 60_000,
  activity: r.activity ?? "idle",
  activityLabel: r.activity === "working" ? "Työskentelee" : "",
  controlLabel: "",
  attentionLabel: r.attention,
  selected: r.selected,
});

/** Rail sections from production's AgentNavItem, Jaettu kanssasi in
 * SharedWithYouRail's markup. A multiplayer row gets the `users` glyph the
 * rail research names, added beside the title. */
export function Rail({
  sections,
  shares,
  sharesTitle = T.sec.shared,
}: {
  sections: RailSection[];
  shares?: ShareRow[];
  sharesTitle?: string;
}) {
  const t = useText(multiplayerText);
  const box = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<
    { el: Element; note?: string; key: string }[]
  >([]);
  const want = sections
    .flatMap((s) => s.rows)
    .filter((r) => r.mp || r.note)
    .map((r) => `${r.id}:${r.mp ? 1 : 0}:${r.note ?? ""}`)
    .join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: want summarises the rows.
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const found: { el: Element; note?: string; key: string }[] = [];
    for (const s of sections)
      for (const r of s.rows) {
        if (!r.mp && !r.note) continue;
        const link = root.querySelector(
          `[data-testid="agent-item-${r.id}"] .ah-nav-link`,
        );
        if (!link) continue;
        let slot = link.querySelector(":scope > .mv-row-extra");
        if (!slot) {
          slot = document.createElement("span");
          slot.className = "mv-row-extra";
          link.append(slot);
        }
        found.push({
          el: slot,
          note: r.mp ? `mp:${r.note ?? ""}` : `:${r.note ?? ""}`,
          key: r.id,
        });
      }
    setSlots(found);
  }, [want]);
  return (
    <div className="mv-rail" ref={box}>
      {sections.map((s) =>
        s.rows.length ? (
          <section
            className="ah-now"
            key={s.title || "untitled"}
            data-testid={s.testId}
            aria-label={s.title}
          >
            {s.title ? (
              <h2 className="ah-rail-section-head">{s.title}</h2>
            ) : null}
            <ul>
              {s.rows.map((r) => (
                <AgentNavItem key={r.id} {...navRow(r)} now={NOW} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
      {shares?.length ? (
        <nav
          className="ah-mp-rail"
          data-testid="shared-with-you"
          aria-label={sharesTitle}
        >
          <h2>{sharesTitle}</h2>
          {shares.map((s) => (
            // biome-ignore lint/a11y/useValidAnchor: simulated navigation.
            <a
              key={s.owner + (s.title ?? "")}
              href="#"
              onClick={(e) => e.preventDefault()}
              data-testid="shared-with-you-item"
              data-state={s.invited ? "invited" : "joined"}
            >
              <PersonAvatar
                subject={`share:${s.owner}`}
                name={P[s.owner].name}
              />
              <span>
                {s.title ? `${s.title} · ${P[s.owner].first}` : P[s.owner].name}
              </span>
              {s.invited ? (
                <span className="ah-mp-badge">{t.inviteBadge}</span>
              ) : null}
              {s.note ? <span className="mv-share-note">{s.note}</span> : null}
            </a>
          ))}
        </nav>
      ) : null}
      {slots.map((s) => {
        const [mp, note] = [
          s.note?.startsWith("mp:"),
          s.note?.split(":").slice(1).join(":"),
        ];
        return createPortal(
          <>
            {mp ? (
              <span
                className="mv-glyph"
                data-testid="rail-mp-glyph"
                role="img"
                aria-label={T.mpMark}
              >
                <Icon name="users" />
              </span>
            ) : null}
            {note ? <span className="mv-row-note">{note}</span> : null}
          </>,
          s.el,
          s.key,
        );
      })}
    </div>
  );
}

// ---------- Owner cards (WaitingCard, ApprovalCard, TakeBackCard markup) ----------

export function WaitingCardView({
  who = "ville",
  onAll,
  onEach,
  onDecline,
  labels,
  extra,
}: {
  who?: Who;
  onAll: () => void;
  onEach: () => void;
  onDecline: () => void;
  labels?: { all?: string; each?: string; decline?: string };
  extra?: ReactNode;
}) {
  const t = useText(multiplayerText);
  return (
    <li>
      <SharedCard
        testId="waiting-card"
        tone="attention"
        subject={P[who].subject}
        title={t.waitingTitle}
        subtitle={t.requester(P[who].name)}
        actions={
          <>
            <Button
              data-testid="waiting-allow-all"
              size="row"
              variant="secondary"
              label={labels?.all ?? t.allowAll}
              onPress={onAll}
            />
            <Button
              data-testid="waiting-approve-each"
              size="row"
              variant="secondary"
              label={labels?.each ?? t.approveEach}
              onPress={onEach}
            />
            <Button
              data-testid="waiting-decline"
              size="row"
              variant="quiet"
              label={labels?.decline ?? t.decline}
              onPress={onDecline}
            />
          </>
        }
      >
        <p>{t.waitingLead}</p>
        {extra}
      </SharedCard>
    </li>
  );
}

export function ApprovalCardView({
  who = "ville",
  answer,
  onAnswer,
  extraActions,
}: {
  who?: Who;
  answer?: "allowed" | "denied" | "allow_all";
  onAnswer: (a: "allowed" | "denied" | "allow_all") => void;
  extraActions?: ReactNode;
}) {
  const t = useText(multiplayerText);
  return (
    <li>
      <SharedCard
        testId="approval-card"
        tone={answer ? "neutral" : "attention"}
        title={t.approvalTitle}
        subtitle={t.requester(P[who].name)}
        actions={
          answer ? undefined : (
            <>
              <Button
                data-testid="approval-allow"
                size="row"
                variant="secondary"
                label={t.allow}
                onPress={() => onAnswer("allowed")}
              />
              <Button
                data-testid="approval-deny"
                size="row"
                variant="quiet"
                label={t.deny}
                onPress={() => onAnswer("denied")}
              />
              <Button
                data-testid="approval-allow-all"
                size="row"
                variant="quiet"
                label={t.allowAll}
                onPress={() => onAnswer("allow_all")}
              />
              {extraActions}
            </>
          )
        }
      >
        <p>{t.approvalTool("bash")}</p>
        <pre className="ah-mp-args" data-testid="approval-arguments">
          {TOOL_ARGS}
        </pre>
        {answer ? (
          <ul className="ah-mp-rows">
            <li data-answer={answer}>
              <code>npm test -- lomake</code>
              <span>{t.answers[answer]}</span>
            </li>
          </ul>
        ) : null}
      </SharedCard>
    </li>
  );
}

export function TakeBackCardView({
  who = "ville",
  removed,
  onDone,
}: {
  who?: Who;
  removed?: boolean;
  onDone?: () => void;
}) {
  const t = useText(multiplayerText);
  const [stopped, setStopped] = useState<number[]>([]);
  const [left, setLeft] = useState(false);
  const [runStop, setRunStop] = useState(false);
  const live = PROCS.map((_, i) => i).filter((i) => !stopped.includes(i));
  if (left)
    return (
      <li>
        <p
          className="ah-mp-line ah-mp-folded"
          data-testid="take-back-card"
          data-state="left"
        >
          <span className="ah-mp-line-mark" aria-hidden="true" />
          <span>
            {t.leftRunning(live.map((i) => `”${PROCS[i].cmd}”`).join(", "))}
          </span>
          <Button
            data-testid="take-back-reopen"
            size="row"
            variant="quiet"
            label={t.show}
            onPress={() => setLeft(false)}
          />
        </p>
      </li>
    );
  return (
    <li>
      <SharedCard
        testId="take-back-card"
        subject={P[who].subject}
        state={live.length ? "open" : "resolved"}
        tone={live.length ? "attention" : "neutral"}
        title={removed ? t.removed(P[who].name) : t.tookBack(P[who].name)}
        subtitle={removed ? t.removedNote : undefined}
        actions={
          <>
            {live.length > 1 ? (
              <Button
                data-testid="take-back-stop-all"
                size="row"
                variant="danger-subtle"
                label={t.stopAll(live.length)}
                onPress={() => setStopped([0, 1])}
              />
            ) : null}
            {live.length ? (
              <Button
                data-testid="take-back-leave"
                size="row"
                variant="quiet"
                label={t.leaveRunning}
                onPress={() => setLeft(true)}
              />
            ) : (
              <Button
                data-testid="take-back-close"
                size="row"
                variant="quiet"
                label={t.close}
                onPress={onDone ?? noop}
              />
            )}
          </>
        }
      >
        {!removed ? (
          <>
            <p>{t.runContinues}</p>
            <Button
              data-testid="take-back-stop-run"
              size="row"
              variant="secondary"
              label={runStop ? t.stopRunSent : t.stopRun}
              availability={
                runStop
                  ? { state: "disabled", reason: t.stopRunSent }
                  : undefined
              }
              onPress={() => setRunStop(true)}
            />
          </>
        ) : null}
        <h4>{t.processes}</h4>
        <p className="ah-mp-card-sub">
          {live.length ? t.processesNote : t.ended}
        </p>
        <ul className="ah-mp-procs">
          {PROCS.map((p, i) => (
            <li
              key={p.cmd}
              className="ah-mp-proc"
              data-state={stopped.includes(i) ? "stopped" : "live"}
            >
              <code className="ah-mp-proc-cmd">{p.cmd}</code>
              <div className="ah-mp-proc-origin">
                <span>{t.fromMessage(p.at)}</span>
              </div>
              <p className="ah-mp-card-sub">{t.started(p.at, t.ago(p.ago))}</p>
              <div className="ah-mp-proc-actions">
                {stopped.includes(i) ? (
                  <span>{t.stoppedRow}</span>
                ) : (
                  <Button
                    data-testid={`take-back-stop-${i}`}
                    size="row"
                    variant="danger-subtle"
                    label={t.stop}
                    onPress={() => setStopped((s) => [...s, i])}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </SharedCard>
    </li>
  );
}

/** The round's people panel (direction 2): one column at the frame's right. */
export function PeoplePanel({
  children,
  testId = "people-panel-side",
}: {
  children: ReactNode;
  testId?: string;
}) {
  return (
    <aside className="mv-side" data-testid={testId} aria-label={T.peopleTitle}>
      <h3>
        <Icon name="users" /> {T.peopleTitle}
      </h3>
      {children}
    </aside>
  );
}

export function PersonRow({
  who,
  sub,
  children,
  testId,
}: {
  who: Who;
  sub: string;
  children?: ReactNode;
  testId?: string;
}) {
  return (
    <div className="mv-person" data-testid={testId ?? `person-${who}`}>
      <PersonAvatar
        subject={P[who].subject}
        name={P[who].name}
        presence={who === "aino" || who === "ville" ? "here" : "away"}
      />
      <span className="mv-person-text">
        <strong>{P[who].name}</strong>
        <span>{sub}</span>
      </span>
      {children ? <div className="mv-person-actions">{children}</div> : null}
    </div>
  );
}

export function Quiet({
  children,
  onPress,
  testId,
}: {
  children: ReactNode;
  onPress: () => void;
  testId: string;
}) {
  return (
    <ControlButton
      data-testid={testId}
      size="row"
      variant="quiet"
      onPress={onPress}
    >
      {children}
    </ControlButton>
  );
}
