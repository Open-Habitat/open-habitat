import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { goalAppendDraft, goalDraft } from "../components/StartHere";
import { WorkspaceIntro } from "../components/WorkspaceIntro";
import { useText } from "../i18n";
import { newConversationStartText } from "../text/newConversationStart";
import { workspaceLandingText } from "../text/workspaceLanding";
import { readStartPage, type StartGoal, type StartPage } from "./composerReads";
import {
  creationGuideOwner,
  guideOpensItself,
  prepareField,
  resolveGoal,
  setGuide,
} from "./goalGuide";
import "./NewConversationStartPage.css";

type ReadState = {
  workspaceId: string;
  state: "loading" | "ready" | "error";
  page?: StartPage | null;
};

type Pending = {
  workspaceId: string;
  goal: StartGoal;
  page: string;
  preview: string;
  draft: string;
  prepared: ReturnType<typeof goalAppendDraft>;
};

const noop = () => {};

/**
 * The chosen workspace's start page in a new conversation, in the empty area
 * above the workspace name and buttons. It uses the workspace page's reader
 * and WorkspaceIntro, folds behind a line while the person writes, and keeps
 * goal insertion editable: a goal never sends here, and text already typed is
 * only added to after the person accepts.
 */
export function NewConversationStartPage({
  workspaceId,
  identity,
  draft,
  onChange,
  onPage,
}: {
  workspaceId: string;
  identity: string;
  draft: string;
  onChange: (value: string) => void;
  onPage?: (page: StartPage | null) => void;
}) {
  const t = useText(newConversationStartText);
  const landing = useText(workspaceLandingText);
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef({ workspaceId, identity, draft, onChange, onPage });
  latest.current = { workspaceId, identity, draft, onChange, onPage };
  const [read, setRead] = useState<ReadState>(() => ({
    workspaceId,
    state: "loading",
  }));
  const [attempt, retry] = useState(0);
  const [pending, setPending] = useState<Pending>();
  const [preparing, setPreparing] = useState<{
    workspaceId: string;
    goal: StartGoal;
  }>();
  const [open, setOpen] = useState(false);
  const [shortStream, setShortStream] = useState(false);
  const [skillError, setSkillError] = useState<{
    workspaceId: string;
    text: string;
  }>();
  const preparation = useRef<AbortController | null>(null);
  const previousDraft = useRef(draft);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt retries a failed read.
  useEffect(() => {
    const controller = new AbortController();
    setRead({ workspaceId, state: "loading" });
    latest.current.onPage?.(null);
    readStartPage(workspaceId, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        latest.current.onPage?.(page);
        setRead({ workspaceId, state: "ready", page });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setRead({ workspaceId, state: "error" });
      });
    return () => controller.abort();
  }, [workspaceId, attempt]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the workspace changed; drop its preparation.
  useEffect(() => {
    setPending(undefined);
    setOpen(false);
    setPreparing(undefined);
    setSkillError(undefined);
    preparation.current?.abort();
    preparation.current = null;
  }, [workspaceId]);

  useEffect(() => {
    if (previousDraft.current === draft) return;
    previousDraft.current = draft;
    setPending(undefined);
    setOpen(false);
    setSkillError(undefined);
  }, [draft]);

  useEffect(
    () => () => {
      preparation.current?.abort();
    },
    [],
  );

  const focusField = () => {
    const frame = root.current?.closest(".ah-conversation-frame");
    const field =
      frame?.querySelector<HTMLTextAreaElement>(".ah-composer textarea") ??
      document.querySelector<HTMLTextAreaElement>(
        ".ah-conversation-frame .ah-composer textarea",
      );
    field?.focus({ preventScroll: true });
  };

  const currentRead: ReadState =
    read.workspaceId === workspaceId ? read : { workspaceId, state: "loading" };
  const activePending =
    pending?.workspaceId === workspaceId ? pending : undefined;
  const activePreparing =
    preparing?.workspaceId === workspaceId ? preparing.goal : undefined;
  const activeSkillError =
    skillError?.workspaceId === workspaceId ? skillError.text : undefined;
  const authored =
    currentRead.state === "ready" &&
    currentRead.page &&
    !("state" in currentRead.page)
      ? currentRead.page
      : null;
  const hasText = draft.length > 0;
  const canFold = hasText || shortStream;
  const expanded = !canFold || open;
  const full = !!authored && !activePending && expanded;

  // The composer and workspace controls have already taken their space.
  // Measure the remaining scrollport, not the height of the page we may fold.
  useLayoutEffect(() => {
    const start = root.current;
    const stream = start?.closest<HTMLElement>(".ah-conversation-stream");
    if (!authored || !start || !stream) return;
    const markBelow = () => {
      stream.toggleAttribute(
        "data-start-more-below",
        stream.scrollHeight - stream.clientHeight - stream.scrollTop > 1,
      );
    };
    const measure = () => {
      const em = Number.parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      // Below an introduction and a first goal row, offer the line instead.
      setShortStream(stream.clientHeight < em * 13.5);
      markBelow();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stream);
    observer.observe(start);
    stream.addEventListener("scroll", markBelow, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      stream.removeEventListener("scroll", markBelow);
      stream.removeAttribute("data-start-more-below");
    };
  }, [authored]);

  const pickGoal = async (goal: StartGoal, page: StartPage) => {
    if (preparation.current || !("goals" in page)) return;
    const ws = workspaceId;
    const draftAtPress = latest.current.draft;
    const controller = new AbortController();
    preparation.current = controller;
    setSkillError(undefined);
    setPreparing({ workspaceId: ws, goal });
    let resolved: Awaited<ReturnType<typeof resolveGoal>>;
    try {
      resolved = await resolveGoal(
        goal,
        { workspaceId: ws },
        controller.signal,
      );
    } catch {
      if (!controller.signal.aborted)
        setSkillError({ workspaceId: ws, text: landing.skillUnchecked });
      if (preparation.current === controller) preparation.current = null;
      setPreparing((old) => (old?.workspaceId === ws ? undefined : old));
      return;
    }
    if (preparation.current === controller) preparation.current = null;
    if (controller.signal.aborted) return;
    setPreparing((old) => (old?.workspaceId === ws ? undefined : old));
    if (latest.current.draft !== draftAtPress) return;
    const { goal: effective, carried } = resolved;
    const owner = creationGuideOwner(latest.current.identity, ws);
    if (!draftAtPress) {
      const prepared = goalDraft(effective, "", carried);
      prepareField(owner, {
        text: prepared.text,
        start: prepared.selectionStart,
        end: prepared.selectionEnd,
      });
      setGuide(owner, {
        goal: effective,
        page: page.title,
        open: guideOpensItself(),
      });
      setPending(undefined);
      latest.current.onChange(prepared.text);
      return;
    }
    const appended = goalAppendDraft(effective, draftAtPress);
    setPending({
      workspaceId: ws,
      goal: effective,
      page: page.title,
      preview: appended.appended,
      draft: draftAtPress,
      prepared: appended,
    });
    focusField();
  };

  const appendPending = () => {
    const active = activePending;
    if (!active) return;
    if (latest.current.draft !== active.draft) {
      setPending(undefined);
      return;
    }
    const owner = creationGuideOwner(latest.current.identity, workspaceId);
    prepareField(owner, {
      text: active.prepared.text,
      start: active.prepared.selectionStart,
      end: active.prepared.selectionEnd,
    });
    setGuide(owner, {
      goal: active.goal,
      page: active.page,
      open: guideOpensItself(),
    });
    setPending(undefined);
    latest.current.onChange(active.prepared.text);
  };

  const cancelPending = () => {
    setPending(undefined);
    focusField();
  };

  if (currentRead.state === "error") {
    if (hasText) return null;
    return (
      <div
        ref={root}
        className="ah-new-start"
        data-testid="new-conversation-start"
        data-reading-intro
      >
        <div
          className="ah-new-start-error"
          role="status"
          data-testid="new-start-error"
        >
          <p>{t.unreadable}</p>
          <ControlButton
            size="row"
            variant="quiet"
            data-testid="new-start-retry"
            onPress={() => retry((value) => value + 1)}
          >
            {t.retry}
          </ControlButton>
        </div>
      </div>
    );
  }

  if (!authored) return null;

  const count = authored.goals.length;
  return (
    <div
      ref={root}
      className="ah-new-start"
      data-testid="new-conversation-start"
      data-reading-intro
      data-full={full ? "" : undefined}
    >
      {activePending ? (
        <fieldset
          className="ah-new-start-confirm"
          aria-label={t.addGroup}
          data-testid="new-start-confirm"
        >
          <strong>{t.addTitle}</strong>
          <p data-testid="new-start-confirm-text">{activePending.preview}</p>
          <div className="ah-new-start-confirm-actions">
            <ControlButton
              size="row"
              variant="secondary"
              data-testid="new-start-append"
              onPress={appendPending}
            >
              {t.add}
            </ControlButton>
            <ControlButton
              size="row"
              variant="quiet"
              data-testid="new-start-cancel"
              onPress={cancelPending}
            >
              {t.cancel}
            </ControlButton>
          </div>
        </fieldset>
      ) : (
        <>
          {canFold ? (
            <button
              type="button"
              className="ah-new-start-line"
              data-testid="new-start-line"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              <span>{t.folded}</span>
              <b>
                {open ? t.close : count > 0 ? t.starts(count) : null}
                <Icon name="down" aria-hidden="true" />
              </b>
            </button>
          ) : null}
          {expanded ? (
            <WorkspaceIntro
              key={workspaceId}
              page={authored}
              state="ready"
              onRetry={noop}
              onGoal={(goal) => void pickGoal(goal, authored)}
              preparing={activePreparing}
              onCreatePage={noop}
              hint={t.goalHint}
            />
          ) : null}
        </>
      )}
      {activeSkillError ? (
        <p
          className="ah-new-start-status"
          role="status"
          data-testid="new-start-skill-error"
        >
          {activeSkillError}
        </p>
      ) : null}
    </div>
  );
}
