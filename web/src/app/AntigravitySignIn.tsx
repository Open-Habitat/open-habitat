import { useCallback, useEffect, useRef, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { antigravitySignInText } from "../text/antigravitySignIn";
import { hostRequest } from "./mutations";

const path = "/api/v1/conversations/antigravity/account";
const states = [
  "signed_in",
  "signed_out",
  "pending",
  "code",
  "verifying",
  "cancelled",
  "expired",
  "failed",
  "unavailable",
  "upgrade_required",
  "busy",
  "sign_out_failed",
] as const;
type State = (typeof states)[number];
type Login = { state: State; attempt_id?: string; verification_uri?: string };
type Action = "GET" | "POST" | "PUT" | "DELETE" | "logout";

function loginView(raw: unknown): Login {
  const view = raw as { schema_version?: number } & Login;
  if (view?.schema_version !== 1 || !states.includes(view.state)) throw Error();
  if (view.state === "code") {
    if (
      !view.attempt_id ||
      !view.verification_uri ||
      view.verification_uri.length > 4096
    )
      throw Error();
    const uri = new URL(view.verification_uri);
    if (
      uri.origin !== "https://accounts.google.com" ||
      uri.username ||
      uri.password ||
      uri.pathname !== "/o/oauth2/auth" ||
      uri.searchParams.get("redirect_uri") !==
        "https://antigravity.google/oauth-callback"
    )
      throw Error();
  }
  return view;
}

export function AntigravitySignIn({ csrf }: { csrf?: string }) {
  const t = useText(antigravitySignInText);
  const [login, setLogin] = useState<Login>();
  const [failed, setFailed] = useState(false);
  const [working, setWorking] = useState(false);
  const inflight = useRef<{
    controller: AbortController;
    reading: boolean;
  } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const action = useCallback(
    async (action: Action, attempt?: string, code?: string) => {
      if (inflight.current) {
        if (action === "GET" || !inflight.current.reading) return;
        inflight.current.controller.abort();
      }
      const controller = new AbortController();
      inflight.current = { controller, reading: action === "GET" };
      // Status reads during polling must not disable an in-progress form.
      if (action !== "GET") setWorking(true);
      const headers: Record<string, string> = {};
      if (action !== "GET") headers["X-Agent-Host-CSRF"] = csrf ?? "";
      if (attempt) headers["Content-Type"] = "application/json";
      try {
        const response = await hostRequest(
          "antigravity.login",
          action === "logout" ? `${path}/logout` : path,
          {
            method: action === "logout" ? "POST" : action,
            cache: "no-store",
            headers,
            signal: controller.signal,
            body: attempt
              ? JSON.stringify({ attempt_id: attempt, code })
              : undefined,
          },
        );
        if (!response.ok) throw Error();
        const view = loginView(await response.json());
        if (!controller.signal.aborted) {
          setLogin(view);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLogin(undefined);
          setFailed(true);
        }
      } finally {
        if (inflight.current?.controller === controller) {
          inflight.current = null;
          if (action !== "GET") setWorking(false);
        }
      }
    },
    [csrf],
  );

  useEffect(() => {
    void action("GET");
    return () => {
      inflight.current?.controller.abort();
      inflight.current = null;
    };
  }, [action]);

  const state = login?.state;
  const attempt = login?.attempt_id;
  const verificationURI = login?.verification_uri;
  const active =
    state === "pending" || state === "code" || state === "verifying";
  useEffect(() => {
    // The next check is scheduled only after its predecessor returns.
    if (
      working ||
      !login ||
      !["pending", "code", "verifying", "busy"].includes(login.state)
    )
      return;
    const timer = window.setTimeout(() => void action("GET"), 1200);
    return () => window.clearTimeout(timer);
  }, [action, login, working]);

  const start =
    state === "signed_out" ||
    state === "failed" ||
    state === "cancelled" ||
    state === "expired";
  return (
    <Surface pad="none" className="s-card s-ai-connections">
      <section
        className="s-row"
        aria-label={t.title}
        data-settings-row="antigravity"
        data-testid="antigravity-account"
        tabIndex={-1}
      >
        <div className="s-lbl">
          <strong>{t.title}</strong>
          <span
            className="s-desc"
            role="status"
            data-testid="antigravity-login-state"
            data-state={failed ? "unknown" : state}
          >
            {failed ? t.unknown : state ? t[state] : t.checking}
          </span>
          {state === "signed_in" && (
            <span className="s-desc">{t.signOutEffect}</span>
          )}
        </div>
        <div className="s-val">
          {start && (
            <ControlButton
              size="row"
              data-testid="antigravity-sign-in-start"
              isDisabled={working || !csrf}
              onPress={() => void action("POST")}
            >
              {t.start}
            </ControlButton>
          )}
          {active && (
            <ControlButton
              size="row"
              data-testid="antigravity-sign-in-cancel"
              isDisabled={working || !csrf || !attempt}
              onPress={() => void action("DELETE", attempt)}
            >
              {t.cancel}
            </ControlButton>
          )}
          {state === "signed_in" && (
            <ControlButton
              size="row"
              data-testid="antigravity-sign-out"
              isDisabled={working || !csrf}
              onPress={() => void action("logout")}
            >
              {t.signOut}
            </ControlButton>
          )}
          {(failed ||
            state === "unavailable" ||
            state === "upgrade_required" ||
            state === "sign_out_failed") && (
            <ControlButton
              size="row"
              data-testid="antigravity-status-check"
              isDisabled={working}
              onPress={() => void action("GET")}
            >
              {t.check}
            </ControlButton>
          )}
        </div>
        {state === "code" && verificationURI && (
          <form
            className="s-editor"
            onSubmit={(event) => {
              event.preventDefault();
              // Keep the one-time code out of React state. Erase it before
              // submitting, and never retry a write with an unknown outcome.
              if (
                !csrf ||
                !input.current ||
                !attempt ||
                working ||
                inflight.current?.reading === false
              )
                return;
              const code = input.current.value;
              input.current.value = "";
              void action("PUT", attempt, code);
            }}
          >
            <a
              href={verificationURI}
              data-testid="antigravity-sign-in-link"
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
            >
              {t.open}
            </a>
            <label className="s-field">
              {t.codeLabel}
              <input
                ref={input}
                type="password"
                autoComplete="off"
                required
                minLength={8}
                maxLength={2048}
                pattern={String.raw`[A-Za-z0-9_\/.~+%=\-]{8,2048}`}
                data-testid="antigravity-code-input"
              />
            </label>
            <div className="s-actions">
              <ControlButton
                size="row"
                type="submit"
                data-testid="antigravity-code-confirm"
                isDisabled={working || !csrf}
              >
                {t.send}
              </ControlButton>
            </div>
          </form>
        )}
      </section>
    </Surface>
  );
}
