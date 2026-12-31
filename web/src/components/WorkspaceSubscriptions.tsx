import { type FormEvent, type ReactNode, useEffect, useState } from "react";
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
import { ChoiceMenu } from "./ChoiceMenu";
import { ControlButton, controlClassName } from "./ControlElements";
import { ProviderMark } from "./ProviderMark";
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
    case "subscription_experiment_off":
      return t.experimentOff;
    case "subscription_withheld":
      return t.withheld;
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
  personalSignIns,
}: {
  state: WorkspaceSubscriptions;
  workspaces: readonly Workspace[];
  csrf: string;
  refresh: () => void;
  personalSignIns: ReactNode;
}) {
  const t = useText(workspaceSubscriptionsText);
  const [label, setLabel] = useState("");
  const [attempt, setAttempt] = useState<SubscriptionAttempt>();
  const [moving, setMoving] = useState(false);
  const [workspaceToMove, setWorkspaceToMove] = useState("");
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
      await chooseWorkspaceSignIn(
        choice,
        target === "personal" ? null : target,
        csrf,
      );
      if (workspaceToMove === choice.workspace_id) {
        setMoving(false);
        setWorkspaceToMove("");
      }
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
  const personal = choices.filter((row) => row.choice === "personal");
  const pending = choices.filter((row) => row.choice === "choose");
  const selected = personal.find((row) => row.workspace_id === workspaceToMove);
  const ready = state.subscriptions.filter((sub) => sub.status === "ready");
  const nameOf = (id: string) => known.get(id) ?? id;
  const targetOptions = (current?: string | null) =>
    state.subscriptions
      .filter(
        (sub) =>
          sub.id === current ||
          (!state.recovery_only && sub.status === "ready"),
      )
      .map(({ id, label }) => ({ id, label }));
  const rows = (items: WorkspaceSignInChoice[]) =>
    items.map((row) => {
      const name = nameOf(row.workspace_id);
      const value =
        row.choice === "choose" ? "" : (row.subscription_id ?? "personal");
      return (
        <li
          className="s-row"
          key={row.workspace_id}
          data-workspace-sign-in-choice
        >
          <strong className="s-lbl">{name}</strong>
          <ChoiceMenu
            label={t.change(name)}
            options={[
              ...(value === "" ? [{ id: "", label: t.pickSignIn }] : []),
              { id: "personal", label: t.personal },
              ...targetOptions(row.subscription_id),
            ]}
            value={value}
            isDisabled={busy}
            onChange={(target) => {
              if (target && target !== value) void change(row, target);
            }}
          />
        </li>
      );
    });
  const begin = (event: FormEvent) => {
    event.preventDefault();
    if (label.trim()) void start();
  };
  return (
    <div className="workspace-subscription-settings">
      <div
        className="workspace-subscription-lists"
        data-split={state.subscriptions.length > 0 || undefined}
      >
        <Surface pad="none" divided className="s-card">
          {personalSignIns}
          {!state.recovery_only && state.subscriptions.length > 0 && (
            <div className="s-row" data-workspace-sign-in-choice>
              <div className="s-lbl">
                <strong>{t.personal}</strong>
                <span className="s-desc">
                  {t.workspaceCount(personal.length)}
                </span>
              </div>
              {personal.length > 0 && ready.length > 0 && (
                <ControlButton
                  size="row"
                  variant="secondary"
                  aria-expanded={moving}
                  onPress={() => {
                    setMoving(!moving);
                    setWorkspaceToMove("");
                    setProblem(undefined);
                  }}
                >
                  {moving ? t.cancel : t.moveWorkspace}
                </ControlButton>
              )}
            </div>
          )}
          {moving && (
            <div
              className="s-row workspace-sign-in-picker"
              data-workspace-sign-in-choice
            >
              <ChoiceMenu
                label={t.moveWorkspace}
                options={[
                  { id: "", label: t.pickWorkspace },
                  ...personal.map(({ workspace_id }) => ({
                    id: workspace_id,
                    label: nameOf(workspace_id),
                  })),
                ]}
                value={selected?.workspace_id ?? ""}
                onChange={setWorkspaceToMove}
                isDisabled={busy}
                data-testid="workspace-subscription-move-workspace"
              />
              {selected && (
                <ChoiceMenu
                  label={t.change(nameOf(selected.workspace_id))}
                  options={[
                    { id: "", label: t.pickSignIn },
                    ...targetOptions(),
                  ]}
                  value=""
                  isDisabled={busy}
                  data-testid="workspace-subscription-move-sign-in"
                  onChange={(target) => {
                    if (target) void change(selected, target);
                  }}
                />
              )}
            </div>
          )}
          {pending.length > 0 && (
            <ul className="workspace-sign-in-rows">{rows(pending)}</ul>
          )}
        </Surface>
        {state.subscriptions.length > 0 && (
          <div className="workspace-subscription-added">
            {state.subscriptions.map((sub) => {
              const assigned = choices.filter(
                (choice) => choice.subscription_id === sub.id,
              );
              return (
                <Surface
                  pad="none"
                  divided
                  className="s-card"
                  data-testid="workspace-subscription-added"
                  key={sub.id}
                >
                  <div className="s-row s-marked">
                    <ProviderMark provider="openai" size={36} />
                    <div className="s-lbl">
                      <h4>{sub.label}</h4>
                      <span className="s-desc">
                        {state.recovery_only
                          ? t.withheld
                          : sub.status === "ready"
                            ? t.usage
                            : t.reconnectRequired}
                      </span>
                    </div>
                    {!state.recovery_only && (
                      <div className="s-val">
                        <ControlButton
                          size="row"
                          variant="secondary"
                          data-workspace-subscription-login
                          isDisabled={busy || active}
                          onPress={() => void start(sub.id)}
                        >
                          {t.connect}
                        </ControlButton>
                      </div>
                    )}
                  </div>
                  {assigned.length ? (
                    <ul className="workspace-sign-in-rows">{rows(assigned)}</ul>
                  ) : (
                    <p className="s-row s-desc">{t.empty}</p>
                  )}
                </Surface>
              );
            })}
          </div>
        )}
      </div>
      {state.recovery_only ? (
        problem && <p role="alert">{workspaceSubscriptionReason(problem)}</p>
      ) : (
        <Surface pad="none" className="s-card">
          {!active && (
            <form
              className="s-row"
              data-workspace-subscription-login
              onSubmit={begin}
            >
              <label className="s-field">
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
            <div
              className="s-row"
              data-workspace-subscription-login
              aria-live="polite"
            >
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
      )}
    </div>
  );
}
