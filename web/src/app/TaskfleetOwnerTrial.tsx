import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ControlButton } from "../components/ControlElements";
import { PermissionQuestion } from "../components/PermissionQuestion";
import { useText } from "../i18n";
import { taskfleetOwnerTrialText } from "../text/taskfleetOwnerTrial";
import { settingsHref } from "./settingsRoute";
import {
  type TrialOperation,
  type TrialStatus,
  type TrialVerb,
  type TrialView,
  trialCreate,
  trialId,
  trialOperate,
  trialStatus,
  trialView,
} from "./taskfleetOwnerTrial";

function useTrialStatus() {
  const [status, setStatus] = useState<TrialStatus>();
  useEffect(() => {
    const request = new AbortController();
    void trialStatus(request.signal).then(setStatus, () => undefined);
    return () => request.abort();
  }, []);
  return status;
}

export function TaskfleetOwnerTrialStatus() {
  const status = useTrialStatus();
  const t = useText(taskfleetOwnerTrialText);
  return (
    <dl className="ex-facts" data-testid="taskfleet-harness-status">
      {(
        [
          ["pi", "Pi"],
          ["claude", "Claude"],
          ["codex", "Codex"],
          ["agy", "Antigravity"],
        ] as const
      ).map(([id, name]) => (
        <div key={id}>
          <dt>{name}</dt>
          <dd data-testid={`taskfleet-${id}-status`}>
            {status?.[id] === "chatgpt_sign_in_required" ? (
              <Link to={settingsHref("tekoaly", "chatgpt")}>{t.signIn}</Link>
            ) : (
              t[status?.[id] ?? "unavailable"]
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// Only the separate trial route ID enters the URL. Selecting it never sends
// a prompt, adopts native history, or records a normal Pi conversation.
export function TaskfleetOwnerWorkspace({
  workspace,
  csrf,
}: {
  workspace: string;
  csrf: string;
}) {
  const t = useText(taskfleetOwnerTrialText);
  const status = useTrialStatus();
  const [params, setParams] = useSearchParams();
  const id = params.get("trial");
  const starting = useRef<string>(undefined);
  if (!id || !trialId.test(id)) {
    if (status?.pi !== "available") return null;
    return (
      <ControlButton
        size="row"
        data-testid="taskfleet-pi-start"
        onPress={() => {
          if (starting.current) return;
          starting.current = `tfpi_${crypto.randomUUID().replaceAll("-", "")}`;
          setParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set("trial", starting.current ?? "");
            return next;
          });
        }}
      >
        {t.start}
      </ControlButton>
    );
  }
  return (
    <TrialConversation
      key={id}
      id={id}
      workspace={workspace}
      csrf={csrf}
      start={id === starting.current}
    />
  );
}

function holds(op?: TrialOperation) {
  return (
    !!op &&
    (op.state === "unknown" ||
      op.state === "pending" ||
      op.state === "uncertain" ||
      op.state === "operator_required" ||
      (op.state === "acknowledged" &&
        op.verb !== "send" &&
        op.verb !== "reply"))
  );
}

function TrialConversation({
  id,
  workspace,
  csrf,
  start,
}: {
  id: string;
  workspace: string;
  csrf: string;
  start: boolean;
}) {
  const t = useText(taskfleetOwnerTrialText);
  const [view, setView] = useState<TrialView>();
  const [message, setMessage] = useState("");
  const [localOperation, setOperation] = useState<TrialOperation>();
  const [pending, setPending] = useState(false);
  const active = useRef(false);
  const first = useRef(false);

  const create = useCallback(() => {
    if (active.current) return;
    active.current = true;
    setPending(true);
    void trialCreate(id, workspace, csrf)
      .then(setView, () => setView(undefined))
      .finally(() => {
        active.current = false;
        setPending(false);
      });
  }, [id, workspace, csrf]);
  useEffect(() => {
    if (start && !first.current) {
      first.current = true;
      create();
    }
  }, [create, start]);
  useEffect(() => {
    if (pending || active.current) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const next = await trialView(id, workspace, abort.signal);
        if (!abort.signal.aborted && !active.current) {
          setView(next);
          setOperation(undefined);
        }
      } catch {
        if (!abort.signal.aborted && !active.current) setView(undefined);
      } finally {
        if (!abort.signal.aborted) timer = setTimeout(read, 1600);
      }
    }
    void read();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [id, pending, workspace]);

  const operation = localOperation ?? view?.operation;
  const resolution =
    view?.state === "ended"
      ? undefined
      : [
          view?.operation,
          view?.displaced_input,
          view?.displaced_send,
          view?.displaced_stop,
          view?.displaced_recovery,
        ].find(holds);
  const held = !!resolution || holds(localOperation);
  const recovery =
    view?.state === "parked_resume_available"
      ? "resume"
      : view?.state === "supervisor_replacement_required"
        ? "replace-supervisor"
        : undefined;
  const stopBlocked =
    holds(view?.operation) &&
    view?.operation?.verb !== "send" &&
    view?.operation?.verb !== "reply";
  const endBlocked = holds(view?.operation) && view?.operation?.verb === "end";
  const recoveryBlocked =
    recovery === "replace-supervisor"
      ? holds(view?.operation) && view?.operation?.verb !== "stop"
      : held;
  const sizeOK = new TextEncoder().encode(message).length <= 16_384;
  async function act(verb: TrialVerb | "reconcile", allow?: boolean) {
    if (
      active.current ||
      (verb === "send" && !sizeOK) ||
      (verb !== "reconcile" && !view?.target) ||
      ((verb === "reply" || verb === "send") && held) ||
      ((verb === "resume" || verb === "replace-supervisor") &&
        recoveryBlocked) ||
      (verb === "stop" && stopBlocked) ||
      (verb === "end" && endBlocked) ||
      (verb === "reconcile" && !resolution)
    )
      return;
    const op =
      verb === "reconcile" ? resolution : { id: crypto.randomUUID(), verb };
    if (!op) return;
    const body =
      verb === "reconcile"
        ? { id: op.id }
        : {
            id: op.id,
            target: view?.target,
            ...(verb === "reply"
              ? { approval: view?.approval?.id, allow }
              : {}),
            ...(verb === "send" ? { text: message } : {}),
          };
    active.current = true;
    setPending(true);
    if (verb === "stop" || verb === "end" || verb === "reply")
      setView((prev) => prev && { ...prev, approval: undefined });
    try {
      const state = await trialOperate(id, verb, body, csrf);
      setOperation({ id: op.id, verb: op.verb, state });
      if (verb === "send" && state !== "refused") setMessage("");
    } catch {
      setOperation({ id: op.id, verb: op.verb, state: "unknown" });
      setView(undefined);
    } finally {
      active.current = false;
      setPending(false);
    }
  }

  return (
    <section
      className="s-stack"
      data-testid="taskfleet-pi-conversation"
      aria-label={t.start}
    >
      <p role="status">{t.status[view?.state ?? "unavailable"]}</p>
      {view && ["gap", "truncated"].includes(view.history) && (
        <p>{t.partial}</p>
      )}
      {view?.messages.map((entry) => (
        <p key={entry.key} data-role={entry.role}>
          {entry.text}
        </p>
      ))}
      {operation && (
        <p role="status" data-testid="taskfleet-pi-action-state">
          {operation.state === "settled" && operation.settlement
            ? t.settlement[operation.settlement]
            : t.outcome[operation.state]}
        </p>
      )}
      {resolution && (
        <ControlButton
          size="row"
          data-testid="taskfleet-pi-reconcile"
          onPress={() => void act("reconcile")}
          isDisabled={pending || !view}
        >
          {t.check}
        </ControlButton>
      )}
      {view?.approval && !pending && !held ? (
        <PermissionQuestion
          key={view.approval.id}
          requestId={view.approval.id}
          permission={view.approval.permission}
          available={!!view.target}
          onAnswer={(choice) => void act("reply", choice === "allow")}
          onStop={() => void act("stop")}
          allowLabel={t.allowOnce}
        />
      ) : view?.state === "ready" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void act("send");
          }}
        >
          <label>
            {t.message}
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={16384}
            />
          </label>
          <button
            type="submit"
            data-testid="taskfleet-pi-send"
            disabled={pending || held || !message.trim() || !sizeOK}
          >
            {t.send}
          </button>
        </form>
      ) : null}
      {(!view?.approval || held) && view?.state === "busy" && (
        <ControlButton
          size="row"
          data-testid="taskfleet-pi-stop"
          onPress={() => void act("stop")}
          isDisabled={pending || stopBlocked}
        >
          {t.stop}
        </ControlButton>
      )}
      {recovery && view?.target && (
        <ControlButton
          size="row"
          data-testid="taskfleet-pi-recover"
          onPress={() => void act(recovery)}
          isDisabled={pending || recoveryBlocked}
        >
          {recovery === "resume" ? t.resume : t.reconnect}
        </ControlButton>
      )}
      {view?.target && view.can_end && (
        <ControlButton
          size="row"
          data-testid="taskfleet-pi-end"
          onPress={() => void act("end")}
          isDisabled={pending || endBlocked}
        >
          {t.end}
        </ControlButton>
      )}
      {(view?.retry_create || (start && !view && !operation)) && (
        <ControlButton
          size="row"
          data-testid="taskfleet-pi-reopen"
          onPress={create}
          isDisabled={pending}
        >
          {t.reopen}
        </ControlButton>
      )}
    </section>
  );
}
