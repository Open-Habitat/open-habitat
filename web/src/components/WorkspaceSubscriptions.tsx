import { type FormEvent, useEffect, useState } from "react";
import type { Workspace } from "../app/snapshot";
import {
  chooseWorkspaceSignIn,
  deviceAttempt,
  type SubscriptionAttempt,
  type WorkspaceSignIn,
  type WorkspaceSignInChoice,
  type WorkspaceSubscriptions,
} from "../app/workspaceSubscriptions";
import { textNow, useText } from "../i18n";
import { workspaceSubscriptionsText } from "../text/workspaceSubscriptions";
import { controlClassName } from "./ControlElements";
import { Surface } from "./Surface";
import "./WorkspaceSubscriptions.css";

export function workspaceSubscriptionReason(code: string | undefined) {
  const t = textNow(workspaceSubscriptionsText);
  switch (code) {
    case "subscription_workspace_busy":
      return t.busy;
    case "subscription_checkout_changed":
      return t.changed;
    case "subscription_identity_mismatch":
      return t.mismatch;
    case "subscription_identity_duplicate":
      return t.duplicate;
    case "subscription_reconnect_required":
      return t.blocked;
    case "subscription_quota_exhausted":
      return t.quota;
    case "subscription_request_failed":
      return t.requestFailed;
    case "subscription_history_read_only":
      return t.readOnly;
    case "subscription_feature_unavailable":
      return t.restricted;
    case "subscription_transfer_unavailable":
      return t.transfer;
    case "subscription_choice_required":
      return t.chooseHint;
    default:
      return t.unavailable;
  }
}

export function WorkspaceSubscriptionChip({ label }: { label: string }) {
  const t = useText(workspaceSubscriptionsText);
  return (
    <details className="workspace-subscription-chip">
      <summary
        data-testid="workspace-subscription-chip"
        className={controlClassName({ size: "inline", presentation: "pill" })}
      >
        {label}
      </summary>
      <Surface level="floating" size="small" pad="row">
        <p>{t.usage}</p>
        <p>{t.external}</p>
      </Surface>
    </details>
  );
}

export function WorkspaceSignInPrompt({
  choice,
  subscriptions,
  csrf,
  refresh,
}: {
  choice: WorkspaceSignInChoice;
  subscriptions: WorkspaceSignIn[];
  csrf: string;
  refresh: () => void;
}) {
  const t = useText(workspaceSubscriptionsText);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  async function pick(id: string | null) {
    setBusy(true);
    setProblem(undefined);
    try {
      await chooseWorkspaceSignIn(choice, id, csrf);
      refresh();
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  }
  return (
    <Surface
      className="workspace-sign-in-prompt"
      data-testid="workspace-sign-in-prompt"
    >
      <h3>{t.choose}</h3>
      <p>{t.chooseHint}</p>
      <div>
        <button
          data-workspace-sign-in-choice
          className={controlClassName({ size: "row", text: true })}
          type="button"
          disabled={busy}
          onClick={() => void pick(null)}
        >
          {t.personal}
        </button>
        {subscriptions.map((sub) => (
          <button
            data-workspace-sign-in-choice
            className={controlClassName({ size: "row", text: true })}
            type="button"
            key={sub.id}
            disabled={busy || sub.status !== "ready"}
            onClick={() => void pick(sub.id)}
          >
            {sub.label}
          </button>
        ))}
      </div>
      {problem && <p role="alert">{workspaceSubscriptionReason(problem)}</p>}
    </Surface>
  );
}

export function WorkspaceSubscriptionSettings({
  state,
  workspaces,
  csrf,
  refresh,
}: {
  state: WorkspaceSubscriptions;
  workspaces: readonly Workspace[];
  csrf: string;
  refresh: () => void;
}) {
  const t = useText(workspaceSubscriptionsText);
  const [label, setLabel] = useState("");
  const [attempt, setAttempt] = useState<SubscriptionAttempt>();
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const active = attempt?.status === "pending" || attempt?.status === "code";
  const attemptID = active ? attempt.id : undefined;
  useEffect(() => {
    if (!attemptID) return;
    const controller = new AbortController();
    let next: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await deviceAttempt(
          csrf,
          attemptID,
          false,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setAttempt(result);
        if (result.status === "connected") {
          setLabel("");
          refresh();
        } else if (result.status === "pending" || result.status === "code") {
          next = setTimeout(poll, 750);
        }
      } catch (error) {
        if (!controller.signal.aborted) setProblem((error as Error).message);
      }
    };
    next = setTimeout(poll, 500);
    return () => {
      controller.abort();
      clearTimeout(next);
    };
  }, [attemptID, csrf, refresh]);
  async function start(target?: string) {
    if (busy || active) return;
    setBusy(true);
    setProblem(undefined);
    try {
      setAttempt(
        await deviceAttempt(
          csrf,
          target
            ? { intent: "reconnect", subscription_id: target }
            : { intent: "add", label: label.trim() },
        ),
      );
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function change(choice: WorkspaceSignInChoice, target: string) {
    setBusy(true);
    setProblem(undefined);
    try {
      await chooseWorkspaceSignIn(choice, target || null, csrf);
      refresh();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const known = new Map(
    workspaces.map((w) => [w.workspace_id, w.display_name ?? w.name]),
  );
  const choices = state.workspaces.filter((row) => known.has(row.workspace_id));
  const group = (rows: WorkspaceSignInChoice[]) =>
    rows.length ? (
      <ul>
        {rows.map((row) => {
          const name = known.get(row.workspace_id) ?? row.workspace_id;
          return (
            <li key={row.workspace_id}>
              <span>{name}</span>
              {state.subscriptions.length > 0 && (
                <select
                  data-workspace-sign-in-choice
                  aria-label={t.change(name)}
                  value={
                    row.choice === "choose" ? "?" : (row.subscription_id ?? "")
                  }
                  disabled={busy}
                  onChange={(event) => void change(row, event.target.value)}
                >
                  {row.choice === "choose" && (
                    <option value="?" disabled>
                      {t.choose}
                    </option>
                  )}
                  <option value="">{t.personal}</option>
                  {state.subscriptions.map((sub) => (
                    <option
                      key={sub.id}
                      value={sub.id}
                      disabled={sub.status !== "ready"}
                    >
                      {sub.label}
                    </option>
                  ))}
                </select>
              )}
            </li>
          );
        })}
      </ul>
    ) : (
      <p>{t.empty}</p>
    );
  const begin = (event: FormEvent) => {
    event.preventDefault();
    if (label.trim()) void start();
  };
  return (
    <Surface
      className="workspace-subscriptions"
      data-testid="workspace-subscriptions"
    >
      <h2>{t.title}</h2>
      <div className="workspace-subscription-lists">
        <div>
          <h3>{t.personal}</h3>
          {group(choices.filter((choice) => choice.choice !== "assigned"))}
        </div>
        {state.subscriptions.map((sub) => (
          <div key={sub.id}>
            <h3>{sub.label}</h3>
            <p>{sub.status === "ready" ? t.usage : t.reconnectRequired}</p>
            {group(
              choices.filter((choice) => choice.subscription_id === sub.id),
            )}
            <button
              data-workspace-subscription-login
              className={controlClassName({ size: "row", text: true })}
              type="button"
              disabled={busy || active}
              onClick={() => void start(sub.id)}
            >
              {t.connect}
            </button>
          </div>
        ))}
      </div>
      {!active && (
        <form data-workspace-subscription-login onSubmit={begin}>
          <label>
            {t.name}
            <input
              value={label}
              maxLength={80}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          <button
            type="submit"
            className={controlClassName({ size: "row", text: true })}
            disabled={busy || !label.trim()}
          >
            {t.add}
          </button>
        </form>
      )}
      {active && (
        <div data-workspace-subscription-login aria-live="polite">
          {attempt?.status === "code" ? (
            <p>
              <code>{attempt.user_code}</code>{" "}
              <a
                href={attempt.verification_uri}
                target="_blank"
                rel="noreferrer"
              >
                {t.openDevice}
              </a>
            </p>
          ) : (
            <p>{t.waiting}</p>
          )}
          <button
            type="button"
            className={controlClassName({ size: "row", text: true })}
            onClick={() => {
              if (attemptID)
                void deviceAttempt(csrf, attemptID, true)
                  .then(setAttempt)
                  .catch((error: Error) => setProblem(error.message));
            }}
          >
            {t.cancel}
          </button>
        </div>
      )}
      {(problem ||
        attempt?.status === "refused" ||
        attempt?.status === "expired") && (
        <p role="alert">
          {problem
            ? workspaceSubscriptionReason(problem)
            : attempt?.status === "expired"
              ? t.expired
              : workspaceSubscriptionReason(attempt?.reason)}
        </p>
      )}
    </Surface>
  );
}
