# app/SharedConversation.tsx

Generated from web/src/app/SharedConversation.tsx; do not edit.

```tsx
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button } from "../components";
import type { TurnStep } from "../components/AgentTurn";
import { ConversationEndsStatus } from "../components/Conversation";
import { ConversationFrame } from "../components/ConversationFrame";
import { Composer } from "../components/composer/Composer";
import { conversationEndsAria } from "../components/conversationEndKeys";
import {
  PersonAvatar,
  QueuedParticipantMessage,
  SharedViewer,
} from "../components/Multiplayer";
import {
  OpenQuestionsList,
  OpenQuestionsNotice,
  type PanelQuestion,
} from "../components/OpenQuestions";
import { PageNotice } from "../components/PageNotice";
import { useText } from "../i18n";
import { conversationText } from "../text/conversation";
import { multiplayerText } from "../text/multiplayer";
import {
  conversationEventKinds,
  parseConversationEvent,
} from "./conversationEvents";
import { type LiveTurnInput, TurnText, timelineItems } from "./HistoryView";
import type { HistoryEntry } from "./history";
import {
  abortGuest,
  cancelGuest,
  type GuestHeld,
  type GuestState,
  guestEventsURL,
  guestImageFile,
  guestImageLimit,
  guestImageTypes,
  type Invite,
  joinShare,
  presenceGuest,
  readGuestHistory,
  readGuestState,
  readInvite,
  readShares,
  resendGuest,
  type Share,
  sendGuest,
  Unavailable,
} from "./multiplayer";
import { loadedPrompts } from "./promptRecall";
import { useReadingLayoutSpace } from "./readingLayoutSpace";
import { ServerBrowserWaitHeader } from "./ServerBrowser";
import { moveConversation, useConversationEnds } from "./useConversationEnds";

// A participant's view of another person's conversation (ADR 0038 section
// 6): the invitation under Jaettu kanssasi, and once joined, the
// conversation read through the share with the strip above the composer.
// The owner's daemon decides everything shown: the turn's mode, waiting
// requests, held messages and who is here. Nothing of the owner's workspace
// is reachable from here; the workspace is a name, not a link.

export const sharedPath = (share: string) => `/shared/${share}`;
const journalInstance = (cursor: string) => cursor.split(":")[1] ?? "";

const sharesPoll = 20000;

/** Incoming invitations are already addressed to this person. The experiment
 * controls starting a shared conversation, not accepting someone else's. */
export function SharedWithYouRail({
  pathname,
  sessionBinding,
  onboarding = false,
}: {
  pathname: string;
  sessionBinding?: string;
  onboarding?: boolean;
}) {
  const t = useText(multiplayerText);
  const [shares, setShares] = useState<Share[]>([]);
  const [paused, setPaused] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a move to another page reads the list again.
  useEffect(() => {
    setShares([]);
    if (!sessionBinding) return;
    let controller = new AbortController();
    const read = () => {
      controller.abort();
      controller = new AbortController();
      const signal = controller.signal;
      void readShares(signal)
        .then((v) => {
          if (signal.aborted) return;
          setShares(v.shares);
          setPaused(v.site_rule === "off");
        })
        .catch(() => {
          /* The list stays as it was; the next read tries again. */
        });
    };
    read();
    const timer = globalThis.setInterval(() => {
      if (document.visibilityState === "visible") read();
    }, sharesPoll);
    return () => {
      globalThis.clearInterval(timer);
      controller.abort();
    };
  }, [sessionBinding, pathname]);
  if (!shares.length) return null;
  return (
    <nav
      className={`ah-mp-rail${onboarding ? " ah-mp-first" : ""}`}
      data-testid="shared-with-you"
      aria-label={t.sharedWithYou}
    >
      <h2>{t.sharedWithYou}</h2>
      {shares.map((s) => (
        <Link
          key={s.share_id}
          to={sharedPath(s.share_id)}
          data-testid="shared-with-you-item"
          data-state={s.state}
          aria-current={
            pathname === sharedPath(s.share_id) ? "page" : undefined
          }
        >
          <PersonAvatar
            subject={`share:${s.share_id}`}
            name={s.owner.display_name}
            avatarUrl={s.owner.avatar_url}
          />
          <span>{s.owner.display_name}</span>
          {paused ? (
            <span className="ah-mp-badge" data-testid="shared-item-paused">
              {t.pausedBadge}
            </span>
          ) : s.state === "invited" ? (
            <span className="ah-mp-badge">{t.inviteBadge}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

/** /shared/<share_id>: the invitation before joining, the conversation
 * after. */
export function SharedPage({
  share,
  csrf,
  onLogin,
}: {
  share: string;
  csrf?: string;
  onLogin: () => void;
}) {
  const t = useText(multiplayerText);
  const [entry, setEntry] = useState<Share | null>();
  const [invite, setInvite] = useState<Invite | "gone" | "paused" | "host">();
  const [generation, setGeneration] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: generation reads again after joining.
  useEffect(() => {
    const controller = new AbortController();
    setEntry(undefined);
    setInvite(undefined);
    void readShares(controller.signal)
      .then(async (v) => {
        const found = v.shares.find((s) => s.share_id === share) ?? null;
        setEntry(found);
        if (!found) return;
        if (v.site_rule === "off") {
          setInvite("paused");
          return;
        }
        const read = await readInvite(share, controller.signal);
        setInvite(read);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error instanceof Unavailable && error.reason === "login") onLogin();
        setInvite(
          error instanceof Unavailable &&
            (error.reason === "gone" || error.reason === "paused")
            ? error.reason
            : "host",
        );
      });
    return () => controller.abort();
    // generation: read again after joining.
  }, [share, generation, onLogin]);
  const paused = invite === "paused";
  useEffect(() => {
    if (!paused) return;
    const timer = globalThis.setTimeout(
      () => setGeneration((g) => g + 1),
      sharesPoll,
    );
    return () => globalThis.clearTimeout(timer);
  }, [paused]);
  if (invite === "paused")
    return <SharedPaused onRetry={() => setGeneration((g) => g + 1)} />;
  if (entry === undefined && invite === undefined)
    return (
      <p role="status" className="ah-mp-invite">
        {t.loading}
      </p>
    );
  if (entry === null || invite === "gone") return <SharedUnavailable />;
  if (invite === "host")
    return (
      <div className="ah-mp-invite">
        <PageNotice
          title={t.hostProblem}
          tone="neutral"
          actions={[
            { label: t.retry, onPress: () => setGeneration((g) => g + 1) },
          ]}
        />
      </div>
    );
  if (!entry || !invite)
    return (
      <p role="status" className="ah-mp-invite">
        {t.loading}
      </p>
    );
  if (invite.state === "invited")
    return (
      <InviteCard
        share={share}
        owner={entry.owner.display_name}
        title={invite.title}
        csrf={csrf}
        onJoined={() => setGeneration((g) => g + 1)}
      />
    );
  return (
    <SharedConversationView
      key={share}
      share={share}
      owner={entry.owner.display_name}
      csrf={csrf}
      onLogin={onLogin}
    />
  );
}

function SharedUnavailable() {
  const t = useText(multiplayerText);
  return (
    <div className="ah-mp-invite" data-testid="shared-unavailable">
      <h1>{t.unavailable}</h1>
      <p>{t.unavailableDetail}</p>
      <Link to="/workspaces">{t.toAll}</Link>
    </div>
  );
}

/** The site's rule has paused every shared conversation. The invitation and
 * the conversation are kept. */
function SharedPaused({ onRetry }: { onRetry: () => void }) {
  const t = useText(multiplayerText);
  return (
    <div className="ah-mp-invite" data-testid="shared-paused">
      <h1>{t.pausedTitle}</h1>
      <p>{t.pausedDetail}</p>
      <div className="ah-mp-card-actions">
        <Button
          data-testid="shared-paused-retry"
          size="page"
          variant="secondary"
          label={t.retry}
          onPress={onRetry}
        />
        <Link to="/workspaces">{t.toAll}</Link>
      </div>
    </div>
  );
}

function InviteCard({
  share,
  owner,
  title,
  csrf,
  onJoined,
}: {
  share: string;
  owner: string;
  title: string;
  csrf?: string;
  onJoined: () => void;
}) {
  const t = useText(multiplayerText);
  const navigate = useNavigate();
  const [state, setState] = useState<"open" | "pending" | "failed">("open");
  return (
    <section className="ah-mp-invite" data-testid="shared-invite">
      <h1>{t.invitedBy(owner)}</h1>
      <p>
        <strong>{title || t.untitled}</strong>
      </p>
      <p>{t.inviteWhose}</p>
      <p>{t.inviteNothing}</p>
      {state === "failed" ? <p role="alert">{t.joinFailed}</p> : null}
      <div className="ah-mp-card-actions">
        <Button
          data-testid="shared-join"
          size="page"
          label={t.join}
          pending={state === "pending"}
          availability={
            !csrf ? { state: "disabled", reason: t.busy } : undefined
          }
          onPress={() => {
            if (!csrf || state === "pending") return;
            setState("pending");
            void joinShare(share, csrf).then((outcome) => {
              if (outcome.kind === "ok") onJoined();
              else setState("failed");
            });
          }}
        />
        <Button
          data-testid="shared-not-now"
          size="page"
          variant="secondary"
          label={t.notNow}
          onPress={() => navigate("/workspaces")}
        />
      </div>
    </section>
  );
}

type Live = { text: string; tool?: string };

function SharedConversationView({
  share,
  owner,
  csrf,
  onLogin,
}: {
  share: string;
  owner: string;
  csrf?: string;
  onLogin: () => void;
}) {
  const t = useText(multiplayerText);
  const conversation = useText(conversationText);
  const [resolving, setResolving] = useState(false);
  const [resolutionFailed, setResolutionFailed] = useState(false);
  const [state, setState] = useState<GuestState>();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [revision, setRevision] = useState("");
  // Pages before the latest one, read on request and kept across rereads of
  // the latest page; before is where the next older page ends.
  const [older, setOlder] = useState<{
    entries: HistoryEntry[];
    before?: string;
    pending: boolean;
  }>({ entries: [], pending: false });
  const olderRead = useRef<Promise<string | undefined> | undefined>(undefined);
  const [problem, setProblem] = useState<"gone" | "paused" | "host">();
  // A refused stream does not reconnect: opening again after a pause does.
  const [opening, setOpening] = useState(0);
  const wasPaused = useRef(false);
  const [live, setLive] = useState<Live>({ text: "" });
  const [{ text: draft, file: draftImage }, setDraft] = useState<{
    text: string;
    file?: File;
  }>({ text: "" });
  const setDraftImage = useCallback((file: File | undefined) => {
    setDraft((d) => ({ ...d, file }));
    setSendState((s) => (s === "rejected" ? "idle" : s));
  }, []);
  const [sendRule, setSendRule] = useState(false);
  const [sendState, setSendState] = useState<"idle" | "pending" | "rejected">(
    "idle",
  );
  const [stopSent, setStopSent] = useState(false);
  const alive = useRef(true);
  const streamInstance = useRef("");
  const streamWanted = useRef(false);
  const reading = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const feed = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const { clear: clearLayoutSpace } = useReadingLayoutSpace({
    feed,
    scope: share,
    following: atEnd,
    contentKey: entries.findLast((entry) => entry.kind === "user")?.entry_key,
  });

  const read = useCallback(async (): Promise<GuestState | undefined> => {
    try {
      const [next, page] = await Promise.all([
        readGuestState(share),
        readGuestHistory(share),
      ]);
      if (!alive.current) return;
      setProblem(undefined);
      if (wasPaused.current) {
        wasPaused.current = false;
        setOpening((n) => n + 1);
      }
      const instance = journalInstance(next.journal_cursor);
      if (
        next.journal_cursor &&
        (streamWanted.current ||
          (streamInstance.current &&
            instance &&
            streamInstance.current !== instance))
      ) {
        streamWanted.current = false;
        streamInstance.current = "";
        setOpening((n) => n + 1);
      }
      setState(next);
      setEntries(page.entries);
      setRevision(page.native_revision);
      setOlder((o) =>
        o.entries.length
          ? o
          : {
              ...o,
              before: page.older_complete ? undefined : page.next_before,
            },
      );
      if (next.run.state !== "running") setLive({ text: "" });
      // Stop is pressable again once a read is back; while a stop is on its
      // way the daemon says so (aborting).
      setStopSent(false);
      return next;
    } catch (error) {
      if (!alive.current) return;
      if (error instanceof Unavailable) {
        if (error.reason === "login") onLogin();
        wasPaused.current = error.reason === "paused";
        setProblem(
          error.reason === "gone" || error.reason === "paused"
            ? error.reason
            : "host",
        );
      }
    }
  }, [share, onLogin]);
  // One read at a time; a change during a read reads once more after it.
  const reread = useCallback(() => {
    if (reading.current) {
      again.current = true;
      return;
    }
    reading.current = read().then(() => {
      reading.current = null;
      if (again.current) {
        again.current = false;
        reread();
      }
    });
  }, [read]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: opening starts the stream again.
  useEffect(() => {
    alive.current = true;
    let source: EventSource | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(reread, 250);
    };
    // A slow read beside the stream catches what a stream cannot carry, and
    // is the only follow-up when the daemon has no journal.
    const poll = globalThis.setInterval(reread, 15000);
    void read().then((first) => {
      if (!alive.current) return;
      if (!first) {
        streamWanted.current = true;
        return;
      }
      // The running answer so far, taken with the cursor the stream starts
      // after, so it continues where this text ends.
      const tail = first.live_tail
        .map((f) => f as { kind?: string; payload?: { text?: unknown } })
        .filter((f) => f.kind === "assistant.delta")
        .map((f) => String(f.payload?.text ?? ""))
        .join("");
      if (tail && first.run.state === "running") setLive({ text: tail });
      if (!first.journal_cursor) {
        streamWanted.current = true;
        return;
      }
      streamWanted.current = false;
      streamInstance.current = journalInstance(first.journal_cursor);
      source = new EventSource(guestEventsURL(share, first.journal_cursor));
      const onEvent = (message: Event) => {
        if (!(message instanceof MessageEvent)) return;
        let frame: ReturnType<typeof parseConversationEvent>;
        try {
          frame = parseConversationEvent(message.data);
          if (frame.kind !== message.type)
            throw new Error("mismatched SSE kind");
        } catch {
          soon();
          return;
        }
        if (frame.kind === "assistant.delta") {
          setLive((l) => ({
            ...l,
            text: l.text + String(frame.payload.text ?? ""),
          }));
          return;
        }
        if (
          frame.kind === "assistant.thinking.delta" ||
          frame.kind === "assistant.toolcall.delta"
        )
          return;
        if (frame.kind.startsWith("tool."))
          setLive((l) => ({
            ...l,
            tool: String(frame.payload.tool_name ?? ""),
          }));
        if (frame.kind === "presence.changed") {
          const present = (frame.payload as { present?: GuestState["present"] })
            .present;
          if (present) setState((s) => (s ? { ...s, present } : s));
          return;
        }
        if (
          frame.kind === "history.entry" &&
          frame.payload.entry_kind === "assistant"
        )
          setLive({ text: "" });
        soon();
      };
      // The guest relay preserves named SSE events; onmessage cannot see
      // queue invalidations or the settled history revision.
      for (const kind of conversationEventKinds)
        source.addEventListener(kind, onEvent);
      // A network drop reconnects by itself with Last-Event-ID. A restart
      // gives the journal a new instance and refuses the old cursor, so a
      // read that sees the new instance reopens the stream below.
      source.onerror = () => soon();
    });
    return () => {
      alive.current = false;
      streamInstance.current = "";
      globalThis.clearInterval(poll);
      clearTimeout(timer);
      source?.close();
    };
  }, [share, read, reread, opening]);

  // Being here: said while the view is open, and left when it closes.
  useEffect(() => {
    if (!csrf) return;
    void presenceGuest(share, "present", csrf);
    const timer = globalThis.setInterval(
      () => void presenceGuest(share, "present", csrf),
      30000,
    );
    return () => {
      globalThis.clearInterval(timer);
      void presenceGuest(share, "left", csrf);
    };
  }, [share, csrf]);
  const typed = useRef(0);

  // Follow the end of the conversation while the reader is there.
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll after each change of what is shown.
  useEffect(() => {
    const el = feed.current;
    if (el && atEnd.current) el.scrollTop = el.scrollHeight;
  }, [entries, live, state?.held.length]);

  const [showQuestions, setShowQuestions] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<string>();
  const guestQuestions = state?.open_questions ?? [];
  const openGuestCount = guestQuestions.filter(
    (q) => !q.withdrawn && q.pending_answer === undefined,
  ).length;
  const keepGuestQuestions =
    guestQuestions.find((q) => q.entry_key === selectedQuestion)?.withdrawn !==
    undefined;
  useEffect(() => {
    if (!showQuestions || problem || !state) return;
    if (openGuestCount > 0 || keepGuestQuestions) return;
    setShowQuestions(false);
    setSelectedQuestion(undefined);
    requestAnimationFrame(() => feed.current?.focus({ preventScroll: true }));
  }, [showQuestions, problem, state, openGuestCount, keepGuestQuestions]);
  const loadOlder = (before: string) => {
    if (olderRead.current) return olderRead.current;
    setOlder((o) => ({ ...o, pending: true }));
    const read = readGuestHistory(share, undefined, before)
      .then((page) => {
        if (!alive.current || !page.boundary_found)
          throw new Error("older history unavailable");
        const next = page.older_complete ? undefined : page.next_before;
        if (!page.older_complete && (!next || next === before))
          throw new Error("older history unavailable");
        setOlder((o) => {
          const known = new Set(o.entries.map((e) => e.entry_key));
          return {
            entries: [
              ...page.entries.filter((e) => !known.has(e.entry_key)),
              ...o.entries,
            ],
            before: next,
            pending: o.pending,
          };
        });
        return next;
      })
      .finally(() => {
        olderRead.current = undefined;
        if (alive.current) setOlder((o) => ({ ...o, pending: false }));
      });
    olderRead.current = read;
    return read;
  };
  const ends = useConversationEnds({
    scope: share,
    feed,
    enabled: !!state && !problem && !showQuestions,
    before: older.before,
    loadOlder,
    atBeginning: (viewport) => {
      clearLayoutSpace();
      atEnd.current = false;
      moveConversation(viewport, 0, false);
    },
    atEnd: (viewport) => {
      clearLayoutSpace();
      atEnd.current = true;
      // A guest's scroll handler derives following directly from the position.
      // Do not let intermediate frames of an animation switch it off.
      moveConversation(
        viewport,
        viewport.scrollHeight - viewport.clientHeight,
        false,
      );
    },
  });
  if (problem === "gone") return <SharedUnavailable />;
  if (problem === "paused") return <SharedPaused onRetry={reread} />;
  if (!state)
    return problem === "host" ? (
      <div className="ah-mp-invite">
        <PageNotice
          title={t.hostProblem}
          tone="neutral"
          actions={[{ label: t.retry, onPress: reread }]}
        />
      </div>
    ) : (
      <p role="status" className="ah-mp-invite">
        {t.loading}
      </p>
    );

  const running = state.run.state === "running";
  const questions: PanelQuestion[] = (state.open_questions ?? []).map((q) => ({
    id: q.entry_key,
    text: q.text,
    options: q.options,
    source: "agent",
    linkText: true,
    pendingAnswer: q.pending_answer,
    page: {
      details: q.details,
      ready: q.ready,
      effects: q.effects,
      recommended: q.recommended,
      priorRecommendation: q.prior_recommendation,
      recommendationChanged: q.recommendation_changed,
      withdrawn: q.withdrawn,
      thread: q.thread,
      readOnly: true,
      draft: "",
      changeDraft: () => {},
    },
  }));
  // The owner's views and file offers are theirs (ADR 0038 section 6): the
  // agent's notice text shows, never an open or download action, which here
  // would act on the participant's own account.
  const latest = new Set(entries.map((e) => e.entry_key));
  const all = [
    ...older.entries.filter((e) => !latest.has(e.entry_key)),
    ...entries,
  ];
  const shownEntries = all.map((e) =>
    e.notice && (e.notice.view || e.notice.file_offer)
      ? {
          ...e,
          notice: { ...e.notice, view: undefined, file_offer: undefined },
        }
      : e,
  );
  const liveInput: LiveTurnInput | undefined =
    running || live.text
      ? {
          working: running,
          activity: live.tool || t.stripRunning,
          steps: live.text
            ? [
                {
                  kind: "text",
                  key: "shared-live",
                  text: live.text,
                  node: (
                    <TurnText
                      block={{ type: "text", text: live.text }}
                      index={0}
                      entryKey="shared-live"
                    />
                  ),
                } satisfies TurnStep,
              ]
            : [],
        }
      : undefined;
  const restartCut =
    state.rest?.cause === "restart" && !!state.interrupted_turn;
  const items = timelineItems(
    shownEntries,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    liveInput,
    undefined,
    restartCut,
    undefined,
  );
  const mine = state.waiting_requests.filter(
    (w) => w.subject === state.you.subject,
  );
  const send = (text = draft) => {
    const body = text.trim();
    if (!csrf || resolving || (!body && !draftImage) || sendState === "pending")
      return;
    clearLayoutSpace();
    setSendState("pending");
    void sendGuest(share, body, csrf, draftImage).then((outcome) => {
      if (outcome.kind === "ok") {
        // Edits made while the message was on its way stay.
        setDraft((d) => ({
          text: d.text.trim() === body ? "" : d.text,
          file: d.file === draftImage ? undefined : d.file,
        }));
        setSendState("idle");
        reread();
      } else {
        if (outcome.kind === "login") onLogin();
        setSendRule(
          outcome.kind === "refused" && outcome.code === "capability_off",
        );
        setSendState("rejected");
      }
    });
  };
  const resolveHeld = async (
    h: GuestHeld,
    action: "send" | "edit" | "remove",
  ) => {
    if (!csrf || resolving || (action === "edit" && (draft || draftImage)))
      return;
    setResolving(true);
    setResolutionFailed(false);
    // Put the words back first: a lost cancel reply must not lose the draft.
    const edit =
      action === "edit"
        ? { text: h.text, file: h.image ? guestImageFile(h.image) : undefined }
        : undefined;
    if (edit) setDraft(edit);
    try {
      const outcome = await (action === "send" ? resendGuest : cancelGuest)(
        share,
        h.message_id,
        csrf,
      );
      if (outcome.kind === "refused" || outcome.kind === "login") {
        if (edit) setDraft((d) => (d === edit ? { text: "" } : d));
      }
      if (outcome.kind === "login") onLogin();
      else if (
        outcome.kind !== "ok" &&
        !(outcome.kind === "refused" && outcome.code === "not_held")
      ) {
        setResolutionFailed(true);
      }
    } finally {
      setResolving(false);
      reread();
    }
  };
  const held = state.held.filter(
    (h) => !all.some((e) => e.participant_message?.message_id === h.message_id),
  );
  const strip = (
    <div
      className="ah-mp-strip"
      data-testid="shared-strip"
      data-mode={state.you.role === "full_rights" ? "tools" : "text_only"}
      role="status"
    >
      <div className="ah-mp-strip-row">
        <span>
          {state.you.role === "full_rights" ? t.stripFull : t.stripTextOnly}
        </span>
      </div>
      {mine.length ? (
        <div className="ah-mp-strip-row" data-testid="shared-strip-waiting">
          {t.stripWaiting(mine.length)}
        </div>
      ) : null}
      {state.pending_question?.question_kind === "approval" ? (
        <div className="ah-mp-strip-row" data-testid="shared-strip-asked">
          {t.stripAsked}
        </div>
      ) : null}
      {running ? (
        <div className="ah-mp-strip-row">
          <span>{t.stripRunning}</span>
          <Button
            data-testid="shared-stop"
            size="row"
            variant="secondary"
            label={stopSent || state.run.aborting ? t.stopSent : t.stripStop}
            availability={
              !csrf || stopSent || state.run.aborting
                ? { state: "disabled", reason: t.stopSent }
                : undefined
            }
            onPress={() => {
              if (!csrf) return;
              setStopSent(true);
              void abortGuest(share, csrf).then((outcome) => {
                // A refused or lost stop leaves Stop pressable again.
                if (outcome.kind !== "ok") setStopSent(false);
                reread();
              });
            }}
          />
        </div>
      ) : null}
      {held.length ? (
        <div className="ah-mp-queue">
          {held.map((h) => (
            <QueuedParticipantMessage key={h.message_id} message={h}>
              {h.state === "undelivered" && h.subject === state.you.subject ? (
                <div className="ah-mp-held-actions">
                  {(
                    [
                      ["send", conversation.undeliveredSend],
                      ["edit", conversation.edit],
                      ["remove", conversation.undeliveredRemove],
                    ] as const
                  ).map(([action, label]) => (
                    <Button
                      key={action}
                      data-testid={`shared-undelivered-${action}`}
                      size="row"
                      variant="quiet"
                      label={label}
                      availability={
                        !csrf || resolving
                          ? { state: "disabled", reason: t.busy }
                          : action === "edit" && (draft || draftImage)
                            ? { state: "disabled", reason: t.finishDraft }
                            : undefined
                      }
                      onPress={() => void resolveHeld(h, action)}
                    />
                  ))}
                </div>
              ) : h.state === "held" && h.subject === state.you.subject ? (
                <Button
                  data-testid="shared-held-cancel"
                  size="row"
                  variant="quiet"
                  label={t.cancelHeld}
                  availability={
                    !csrf ? { state: "disabled", reason: t.busy } : undefined
                  }
                  onPress={() => {
                    if (!csrf) return;
                    void cancelGuest(share, h.message_id, csrf).then(
                      (outcome) => {
                        if (outcome.kind === "ok") {
                          const file = h.image
                            ? guestImageFile(h.image)
                            : undefined;
                          setDraft((d) =>
                            d.text.trim() || d.file
                              ? d
                              : { text: h.text, file },
                          );
                        }
                        reread();
                      },
                    );
                  }}
                />
              ) : null}
            </QueuedParticipantMessage>
          ))}
        </div>
      ) : null}
      {resolutionFailed ? <p role="alert">{t.heldChangeUnconfirmed}</p> : null}
      {sendState === "rejected" ? (
        <p role="alert" data-testid={sendRule ? "shared-send-rule" : undefined}>
          {sendRule ? t.sendRule : t.sendFailed}
        </p>
      ) : null}
    </div>
  );
  return (
    <SharedViewer.Provider
      value={{
        subject: state.you.subject,
        owner,
        share,
        agentId: state.agent_id,
        revision,
      }}
    >
      <ConversationFrame testId="shared-conversation">
        <header className="ah-mp-shared-head">
          <div className="ah-mp-shared-title">
            <h1>{state.title || t.untitled}</h1>
            <ServerBrowserWaitHeader csrf={csrf} />
          </div>
          <p>
            {t.ownerLine(owner)}
            {state.workspace_name
              ? ` · ${t.workspaceLine(state.workspace_name)}`
              : ""}
          </p>
          {state.members.length || state.present.length ? (
            <p className="ah-mp-stack" data-testid="shared-people">
              {state.members.map((m) => (
                <PersonAvatar
                  key={m.subject}
                  subject={m.subject}
                  name={m.display_name}
                  avatarUrl={
                    state.present.find((p) => p.subject === m.subject)
                      ?.avatar_url
                  }
                  presence={
                    state.present.some((p) => p.subject === m.subject)
                      ? "here"
                      : "away"
                  }
                />
              ))}
            </p>
          ) : null}
        </header>
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: Release reserved space before a native scroll gesture. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: Release reserved space before a native scroll gesture. */}
        <div
          className="ah-conversation-stream"
          data-testid="shared-conversation-stream"
          aria-keyshortcuts={showQuestions ? undefined : conversationEndsAria}
          ref={feed}
          tabIndex={-1}
          onWheel={(event) => {
            if (event.deltaY) clearLayoutSpace();
          }}
          onTouchMove={clearLayoutSpace}
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) clearLayoutSpace();
          }}
          onKeyDown={(event) => {
            if (
              [
                "ArrowUp",
                "ArrowDown",
                "PageUp",
                "PageDown",
                "Home",
                "End",
                " ",
              ].includes(event.key)
            )
              clearLayoutSpace();
          }}
          // A picture gets its height when it loads, after the message.
          onLoadCapture={() => {
            const el = feed.current;
            if (el && atEnd.current) el.scrollTop = el.scrollHeight;
          }}
          onScroll={() => {
            const el = feed.current;
            if (el)
              atEnd.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
        >
          {older.before ? (
            <div className="ah-history-pager">
              <Button
                data-testid="older-history"
                size="row"
                label={t.loadOlder}
                pending={older.pending}
                onPress={() => {
                  if (older.before)
                    void loadOlder(older.before).catch(() => {});
                }}
              />
            </div>
          ) : null}
          {showQuestions ? (
            <OpenQuestionsList
              questions={questions}
              selected={selectedQuestion}
              onSelect={setSelectedQuestion}
            />
          ) : (
            <ol className="ah-feed" data-testid="shared-feed">
              {items.map((item) => (
                <li key={item.id}>{item.content}</li>
              ))}
            </ol>
          )}
        </div>
        <ConversationEndsStatus ends={ends} />
        <Composer
          readPrompt={loadedPrompts(all, state.you.subject)}
          value={draft}
          onChange={(value) => {
            setDraft((d) => ({ ...d, text: value }));
            if (sendState === "rejected") setSendState("idle");
            const now = Date.now();
            if (csrf && value && now - typed.current > 5000) {
              typed.current = now;
              void presenceGuest(share, "typing", csrf);
            }
          }}
          inlineImage={{
            file: draftImage,
            onChange: csrf ? setDraftImage : undefined,
            types: guestImageTypes,
            maxBytes: guestImageLimit,
          }}
          activity={running ? "working" : "idle"}
          selectedWorkingMode="follow_up"
          sendState={sendState}
          availability={
            !csrf ? { state: "disabled", reason: t.busy } : undefined
          }
          editorAvailability={{ state: "enabled" }}
          idlePlaceholder={t.placeholder}
          beforeField={
            <>
              <OpenQuestionsNotice
                questions={questions}
                pressed={showQuestions}
                keepClose
                onToggle={() => {
                  setShowQuestions(!showQuestions);
                  if (showQuestions) setSelectedQuestion(undefined);
                }}
              />
              {strip}
            </>
          }
          onSendNow={send}
          onSteer={send}
          onFollowUp={send}
          onModeChange={() => {}}
        />
      </ConversationFrame>
    </SharedViewer.Provider>
  );
}

```
