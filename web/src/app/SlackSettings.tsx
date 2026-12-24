import { useEffect, useRef, useState } from "react";
import manifest from "../../../docs/slack-app-manifest.json";
import { ControlButton } from "../components/ControlElements";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { slackText } from "../text/slack";
import { mutationFetch } from "./mutations";
import "./SlackSettings.css";

interface Identity {
  team_id: string;
  user_id: string;
}
interface Workspace extends Identity {
  disconnect_pending: boolean;
  handoff_pending?: boolean;
}
interface SlackState {
  available: boolean;
  workspaces: Workspace[];
}
const route = "/api/v1/slack";
const manifestURL = `data:application/json,${encodeURIComponent(`${JSON.stringify(manifest, null, 2)}\n`)}`;

function identity(value: unknown): value is Identity {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<Identity>;
  return (
    typeof row.team_id === "string" &&
    /^T[A-Z0-9]{1,63}$/.test(row.team_id) &&
    typeof row.user_id === "string" &&
    /^[UW][A-Z0-9]{1,63}$/.test(row.user_id)
  );
}
function state(value: Record<string, unknown>): SlackState {
  if (
    typeof value.available !== "boolean" ||
    !Array.isArray(value.workspaces) ||
    value.workspaces.length > 8 ||
    !value.workspaces.every(
      (w: unknown): w is Workspace =>
        identity(w) &&
        typeof (w as Workspace).disconnect_pending === "boolean" &&
        ((w as Workspace).handoff_pending === undefined ||
          typeof (w as Workspace).handoff_pending === "boolean"),
    )
  )
    throw new Error("slack_unavailable");
  return { available: value.available, workspaces: value.workspaces };
}

class SlackRequestError extends Error {
  readonly excessScopes: string[];

  constructor(code: string, scopes?: unknown) {
    super(code);
    this.excessScopes =
      code === "slack_excess_scopes" && Array.isArray(scopes)
        ? scopes
            .slice(0, 8)
            .filter(
              (scope): scope is string =>
                typeof scope === "string" &&
                scope.length <= 64 &&
                /^[a-z]/.test(scope) &&
                !/[^a-z0-9_.:-]/.test(scope) &&
                !scope.includes("xoxp-"),
            )
        : [];
  }
}

async function request(
  csrf: string,
  method: "GET" | "POST" | "DELETE",
  input: unknown,
  signal: AbortSignal,
) {
  const options = {
    signal,
    redirect: "error",
    cache: "no-store",
    credentials: "same-origin",
  } as const;
  const reply = await (method === "GET"
    ? fetch(route, options)
    : mutationFetch("integrations.slack", route, {
        ...options,
        method,
        headers: {
          "Content-Type": "application/json",
          "X-Agent-Host-CSRF": csrf,
        },
        body: JSON.stringify(input),
      }));
  const value = await reply.json();
  if (!reply.ok)
    throw new SlackRequestError(
      typeof value?.error?.code === "string"
        ? value.error.code
        : "slack_unavailable",
      value?.error?.details?.excess_scopes,
    );
  if (value?.schema_version !== 1) throw new Error("slack_unavailable");
  return value as Record<string, unknown>;
}

export function SlackSettings({ csrf }: { csrf: string }) {
  const txt = useText(slackText);
  const [view, setView] = useState<SlackState>();
  const [verified, setVerified] = useState<Identity>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<"saved" | "removed">();
  const [failure, setFailure] = useState<SlackRequestError>();
  const secret = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController>(null);
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    void request(csrf, "GET", undefined, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setView(state(value));
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setFailure(new SlackRequestError("slack_unavailable"));
      });
    return () => controller.abort();
  }, [csrf]);

  const mutate = async (
    action: "verify" | "save" | "remove",
    teamID?: string,
  ) => {
    const signal = active.current?.signal;
    if (!signal || signal.aborted || busy) return;
    setBusy(true);
    setFailure(undefined);
    setNotice(undefined);
    const input = secret.current;
    try {
      if (action !== "remove" && !input?.value)
        throw new SlackRequestError("slack_token_invalid");
      const value = await request(
        csrf,
        action === "remove" ? "DELETE" : "POST",
        action === "remove"
          ? { team_id: teamID }
          : {
              action,
              token: input?.value.trim(),
              ...(action === "save" ? verified : {}),
            },
        signal,
      );
      if (signal.aborted) return;
      if (action === "verify") {
        if (!identity(value.verified)) throw new Error("slack_unavailable");
        setVerified(value.verified);
      } else {
        setView(state(value));
        setVerified(undefined);
        if (input) input.value = "";
        setNotice(action === "save" ? "saved" : "removed");
      }
    } catch (e) {
      if (signal.aborted) return;
      const error =
        e instanceof SlackRequestError
          ? e
          : new SlackRequestError("slack_unavailable");
      setFailure(error);
      if (action !== "remove") {
        setVerified(undefined);
        if (input) input.value = "";
      }
      if (
        error.message === "slack_cutoff_unconfirmed" ||
        error.message === "slack_save_unconfirmed"
      ) {
        // Observe what was recorded without replaying either write.
        try {
          const observed = state(await request(csrf, "GET", undefined, signal));
          if (!signal.aborted) setView(observed);
        } catch {
          /* Keep the last known workspace and the uncertainty notice. */
        }
      }
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };

  const errors: Record<string, string> = {
    slack_token_invalid: txt.denied,
    slack_identity_invalid: txt.denied,
    slack_excess_scopes: txt.excess,
    slack_missing_scopes: txt.missing,
    slack_identity_changed: txt.changed,
    slack_different_user: txt.different,
    slack_workspace_limit: txt.limit,
    slack_cutoff_unconfirmed: txt.pending,
    slack_save_unconfirmed: txt.saveUncertain,
  };
  const apps = (
    <a href="https://api.slack.com/apps" target="_blank" rel="noreferrer">
      {txt.apps}
    </a>
  );
  return (
    <Surface
      as="section"
      className="ig-card slack-card"
      data-testid="slack-settings"
      data-settings-row="slack"
      aria-label={txt.title}
      tabIndex={-1}
    >
      <h3 className="ig-h3">{txt.title}</h3>
      {failure ? (
        <p role="alert">
          {Object.hasOwn(errors, failure.message)
            ? errors[failure.message]
            : txt.unavailable}
          {failure.excessScopes.length > 0 && (
            <> {txt.excessNames(failure.excessScopes.join(", "))}</>
          )}
        </p>
      ) : null}
      {notice ? <p role="status">{txt[notice]}</p> : null}
      {!view && !failure ? <p role="status">{txt.loading}</p> : null}
      {view && !view.available && !failure ? (
        <p role="status">{txt.unavailable}</p>
      ) : null}
      {view?.workspaces.map((row) => (
        <div
          key={row.team_id}
          className="slack-workspace"
          data-testid="slack-workspace"
        >
          <span>{txt.workspace(row.team_id, row.user_id)}</span>
          {row.disconnect_pending ? (
            <span className="ig-meta">{txt.pending}</span>
          ) : null}
          {row.handoff_pending ? (
            <span className="ig-meta">{txt.saveUncertain}</span>
          ) : null}
          <ControlButton
            variant="secondary"
            size="row"
            data-testid="slack-remove"
            isDisabled={busy}
            onPress={() => void mutate("remove", row.team_id)}
          >
            {row.disconnect_pending ? txt.retryRemove : txt.remove}
          </ControlButton>
        </div>
      ))}
      {view?.workspaces.length || notice === "removed" ? (
        <p>{txt.revoke(apps)}</p>
      ) : null}
      {view?.available ? (
        <div className="slack-paste">
          <p>
            {txt.setup(
              <a href={manifestURL} download="slack-app-manifest.json">
                {txt.manifest}
              </a>,
              apps,
            )}
          </p>
          <label>
            {txt.token}
            <input
              ref={secret}
              type="password"
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="none"
              maxLength={1024}
              disabled={busy}
              data-testid="slack-token"
              onChange={() => {
                setVerified(undefined);
                setFailure(undefined);
                setNotice(undefined);
              }}
            />
          </label>
          {verified ? (
            <p role="status" data-testid="slack-verified">
              {txt.verified(verified.team_id, verified.user_id)}
            </p>
          ) : null}
          <div>
            {verified ? (
              <ControlButton
                variant="primary"
                size="row"
                data-testid="slack-save"
                isDisabled={busy}
                onPress={() => void mutate("save")}
              >
                {txt.save}
              </ControlButton>
            ) : (
              <ControlButton
                variant="secondary"
                size="row"
                data-testid="slack-verify"
                isDisabled={busy}
                onPress={() => void mutate("verify")}
              >
                {txt.verify}
              </ControlButton>
            )}
          </div>
        </div>
      ) : null}
    </Surface>
  );
}
