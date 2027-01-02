import { type ReactNode, useEffect, useRef, useState } from "react";
import schema from "../../../contracts/v1/claude-login.schema.json";
import { ControlButton, ExternalLink } from "../components/ControlElements";
import { SignInStep, SignInSteps } from "../components/PiDeviceSignIn";
import { ProviderMark } from "../components/ProviderMark";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { StatusMark } from "../components/Status";
import { liveText } from "../i18n";
import { claudeSignInText } from "../text/claudeSignIn";
import { LazyAjv } from "./lazyAjv";
import { hostRequest } from "./mutations";
import { modelsLine } from "./PiCredentials";
import { usePiModels } from "./PiModels";
import { readJSON } from "./readJSON";

const txt = liveText(claudeSignInText);

const valid = new LazyAjv({ strict: false }).compile(schema);
type Login = {
  schema_version: 1;
  state:
    | "missing"
    | "unavailable"
    | "unknown"
    | "pending"
    | "code"
    | "completed";
  reason?: "login_ended";
  attempt_id?: string;
  verification_uri?: string;
};
export const read = async (response: Response): Promise<Login> => {
  if (!response.ok) throw Error("unavailable");
  const value = await readJSON(response, 8192);
  if (!valid(value)) throw Error("invalid");
  return value as Login;
};

export function ClaudeSignIn({
  csrf,
  onSignedIn,
  onboarding = false,
  window: inWindow,
  refused = false,
  blocked = false,
  settingsLayout,
  settingsDetails,
  onRenew,
}: {
  csrf?: string;
  /** Nothing new may be connected here now. A pending attempt can still be
   * cancelled. */
  blocked?: boolean;
  /** Stacked inside the onboarding AI step's Claude row, which owns the
   * heading: numbered steps like the ChatGPT sign-in. Settings keeps its row. */
  onboarding?: boolean;
  onSignedIn?: () => void;
  /** In the sign-in window over a conversation (AISignIn.tsx): the person
   * asked to sign in again by opening it, so the attempt starts at once,
   * and Peruuta ends it and closes the window. */
  window?: { onCancel: () => void };
  /** Claude refused the stored sign-in (the snapshot's ai_refused), which
   * `claude auth status` cannot tell: it reads the store, it does not try it. */
  refused?: boolean;
  /** Keep the same sign-in control mounted between a quick choice and a row. */
  settingsLayout?: (showRow: boolean, content: ReactNode) => ReactNode;
  settingsDetails?: (ended: boolean) => ReactNode;
  onRenew?: () => void;
}) {
  const [login, setLogin] = useState<Login>();
  const windowed = !!inWindow;
  const models = modelsLine(usePiModels().data?.models, "claude-bridge");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [failed, setFailed] = useState(false);
  const alive = useRef(false);
  const writing = useRef(false);
  const generation = useRef(0);
  const signedIn = useRef(onSignedIn);
  signedIn.current = onSignedIn;
  const ownAttempt = useRef<string | undefined>(undefined);
  const cancelled = useRef(false);
  const settingsRow = useRef<HTMLElement>(null);
  const fromQuickChoice = useRef(false);
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      if (writing.current) {
        timer = setTimeout(check, 1500);
        return;
      }
      const g = generation.current;
      try {
        const result = await read(
          await fetch("/api/v1/pi/claude-login", {
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
          }),
        );
        if (
          !controller.signal.aborted &&
          alive.current &&
          g === generation.current
        ) {
          // Only the attempt's own browser session is told its ID: a
          // window opened again carries on with the attempt it started.
          if (
            windowed &&
            result.attempt_id &&
            (result.state === "pending" || result.state === "code")
          )
            ownAttempt.current = result.attempt_id;
          setLogin(result);
          setFailed(false);
        }
      } catch {
        if (
          !controller.signal.aborted &&
          alive.current &&
          g === generation.current
        )
          setFailed(true);
      }
      if (
        alive.current &&
        (login?.state === "pending" || login?.state === "code")
      )
        timer = setTimeout(check, 1500);
    };
    void check();
    return () => {
      alive.current = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [login?.state, windowed]);
  const action = async (method: "GET" | "POST" | "PUT" | "DELETE") => {
    if ((method !== "GET" && !csrf) || writing.current) return;
    writing.current = true;
    ++generation.current;
    setBusy(true);
    setFailed(false);
    const body =
      method === "POST" || method === "GET"
        ? undefined
        : JSON.stringify({
            attempt_id: login?.attempt_id,
            ...(method === "PUT" ? { code: code.trim() } : {}),
          });
    // Erase the returned code immediately, including on an uncertain outcome.
    setCode("");
    if (method === "PUT") setSubmitted(true);
    if (method === "POST") setSubmitted(false);
    try {
      const next = await read(
        await hostRequest("pi.claude_login", "/api/v1/pi/claude-login", {
          method,
          credentials: "same-origin",
          headers: {
            "X-Agent-Host-CSRF": csrf ?? "",
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          body,
        }),
      );
      // Peruuta pressed while this write was on its way: end the attempt
      // it answers with, even though the window has closed.
      if (
        cancelled.current &&
        method !== "DELETE" &&
        next.attempt_id &&
        (next.state === "pending" || next.state === "code")
      )
        void hostRequest("pi.claude_login", "/api/v1/pi/claude-login", {
          method: "DELETE",
          credentials: "same-origin",
          headers: {
            "X-Agent-Host-CSRF": csrf ?? "",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ attempt_id: next.attempt_id }),
        }).catch(() => {});
      if (alive.current) {
        if (method === "POST" || method === "PUT")
          ownAttempt.current = next.attempt_id;
        setLogin(next);
      }
    } catch {
      if (alive.current) setFailed(true);
    } finally {
      writing.current = false;
      if (alive.current) setBusy(false);
    }
  };
  useEffect(() => {
    if (
      login?.state === "completed" &&
      login.attempt_id &&
      ownAttempt.current === login.attempt_id
    ) {
      ownAttempt.current = undefined;
      signedIn.current?.();
    }
  }, [login?.state, login?.attempt_id]);
  const active = login?.state === "pending" || login?.state === "code";
  useEffect(() => {
    if ((!active && !failed) || !fromQuickChoice.current) return;
    fromQuickChoice.current = false;
    if (document.activeElement === document.body) settingsRow.current?.focus();
  }, [active, failed]);
  const codeValid = /^[A-Za-z0-9_~.\-#]{8,2048}$/.test(code.trim());
  // The window starts the attempt once its first read is in, unless this
  // session's attempt is already under way.
  const started = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, after the first read.
  useEffect(() => {
    if (!inWindow || started.current || !login || !csrf) return;
    started.current = true;
    if (!active && login.state !== "unavailable") void action("POST");
  }, [inWindow, login, csrf]);
  if (inWindow)
    return (
      <section
        data-testid="claude-sign-in"
        aria-label={txt.label}
        className="ah-sign-in-window-steps"
      >
        {login?.state === "unavailable" ? (
          <p role="alert">{txt.cannot}</p>
        ) : login?.state === "code" && login.verification_uri ? (
          <SignInSteps>
            <SignInStep number={1} title={txt.step1}>
              <ExternalLink
                data-testid="claude-sign-in-link"
                href={login.verification_uri}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {txt.openNewTab}
              </ExternalLink>
            </SignInStep>
            {!submitted ? (
              <SignInStep number={2} title={txt.step2}>
                <form
                  className="ah-inline-field"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void action("PUT");
                  }}
                >
                  <input
                    type="password"
                    data-testid="claude-code-input"
                    aria-label={txt.codeLabel}
                    autoComplete="off"
                    value={code}
                    maxLength={2048}
                    onChange={(event) => setCode(event.target.value)}
                  />
                  <ControlButton
                    data-testid="claude-code-confirm"
                    size="row"
                    variant="primary"
                    type="submit"
                    isDisabled={busy || !csrf || blocked || !codeValid}
                  >
                    {txt.confirmCode}
                  </ControlButton>
                </form>
              </SignInStep>
            ) : (
              <SignInStep number={2} title={txt.waitStep} status>
                <StatusMark
                  label={txt.waiting}
                  tone="info"
                  animated="running"
                />
              </SignInStep>
            )}
          </SignInSteps>
        ) : active || !login || busy ? (
          <StatusMark label={txt.preparing} tone="info" animated="running" />
        ) : (
          <ControlButton
            size="row"
            variant="primary"
            type="button"
            isDisabled={busy || !csrf || blocked}
            data-testid="claude-sign-in-start"
            onPress={() => void action("POST")}
          >
            {txt.signInAgainClaude}
          </ControlButton>
        )}
        {failed ? (
          <p role="alert">
            {txt.checkFailed}{" "}
            <ControlButton
              size="row"
              type="button"
              isDisabled={busy}
              onPress={() => void action("GET")}
            >
              {txt.checkState}
            </ControlButton>
          </p>
        ) : null}
        <div className="ah-sign-in-window-foot">
          <p className="ah-sign-in-hint">{txt.ownPage}</p>
          <ControlButton
            data-testid="sign-in-cancel"
            size="row"
            variant="quiet"
            type="button"
            onPress={() => {
              cancelled.current = true;
              if (active && csrf && !writing.current) void action("DELETE");
              inWindow.onCancel();
            }}
          >
            {txt.cancel}
          </ControlButton>
        </div>
      </section>
    );
  if (onboarding)
    return (
      <section
        data-testid="claude-sign-in"
        aria-label={txt.label}
        className="ah-claude-onboarding"
      >
        <div
          role="status"
          data-testid="claude-login-state"
          data-state={login?.state}
        >
          {login?.state === "completed" ? (
            <StatusMark label={txt.connected} tone="success" />
          ) : login?.state === "unavailable" ? (
            <StatusMark label={txt.unavailableShort} tone="danger" />
          ) : login?.state === "pending" ? (
            <StatusMark label={txt.preparing} tone="info" animated="running" />
          ) : null}
        </div>
        {login?.state === "completed" ? (
          <p>{txt.accessOnFirst}</p>
        ) : login?.state === "unavailable" ? (
          <p>{txt.cannot}</p>
        ) : null}
        {login?.state === "code" && login.verification_uri ? (
          <SignInSteps>
            <SignInStep number={1} title={txt.step1}>
              <ExternalLink
                data-testid="claude-sign-in-link"
                href={login.verification_uri}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {txt.openNewTab}
              </ExternalLink>
            </SignInStep>
            {!submitted ? (
              <SignInStep number={2} title={txt.step2}>
                <form
                  className="ah-inline-field"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void action("PUT");
                  }}
                >
                  <input
                    type="password"
                    data-testid="claude-code-input"
                    aria-label={txt.codeLabel}
                    autoComplete="off"
                    value={code}
                    maxLength={2048}
                    onChange={(event) => setCode(event.target.value)}
                  />
                  <ControlButton
                    data-testid="claude-code-confirm"
                    size="row"
                    variant="primary"
                    type="submit"
                    isDisabled={busy || !csrf || blocked || !codeValid}
                  >
                    {txt.confirmCode}
                  </ControlButton>
                </form>
              </SignInStep>
            ) : (
              <SignInStep number={2} title={txt.waitStep} status>
                <StatusMark
                  label={txt.waiting}
                  tone="info"
                  animated="running"
                />
                <p>{txt.notResent}</p>
              </SignInStep>
            )}
          </SignInSteps>
        ) : null}
        <div className="ah-sign-in-actions">
          {active ? (
            <ControlButton
              size="row"
              variant="quiet"
              type="button"
              isDisabled={busy || !csrf}
              onPress={() => void action("DELETE")}
            >
              {txt.cancelAttempt}
            </ControlButton>
          ) : login?.state !== "unavailable" ? (
            <ControlButton
              size="page"
              variant={login?.state === "completed" ? "secondary" : "primary"}
              type="button"
              isDisabled={busy || !csrf || blocked || !login}
              data-testid="claude-sign-in-start"
              onPress={() => void action("POST")}
            >
              {login?.state === "completed" ? txt.signInAgainClaude : txt.start}
            </ControlButton>
          ) : null}
          {failed ? (
            <ControlButton
              size="row"
              type="button"
              isDisabled={busy}
              onPress={() => void action("GET")}
            >
              {txt.checkState}
            </ControlButton>
          ) : null}
        </div>
        {failed ? <p role="alert">{txt.checkFailed}</p> : null}
        {active ? null : <p className="ah-sign-in-hint">{txt.ownPage}</p>}
      </section>
    );
  if (settingsLayout && !login && !failed) return settingsLayout(false, null);
  const ended = login?.reason === "login_ended";
  if (settingsLayout && login?.state === "missing" && !ended && !failed) {
    return settingsLayout(
      false,
      <ControlButton
        data-settings-row="claude"
        data-testid="claude-sign-in-start"
        className="s-ai-quick"
        size="row"
        isDisabled={busy || !csrf || blocked}
        onPress={() => {
          fromQuickChoice.current = true;
          void action("POST");
        }}
      >
        <ProviderMark provider="anthropic" size={22} />
        {txt.subscription}
      </ControlButton>,
    );
  }
  const needsSignIn = ended || (login?.state === "completed" && refused);
  const start = (
    <ControlButton
      size="row"
      type="button"
      isDisabled={
        busy || !csrf || blocked || !login || login.state === "unavailable"
      }
      data-testid="claude-sign-in-start"
      onPress={() => {
        if (login?.state === "completed" && !needsSignIn && onRenew) onRenew();
        else void action("POST");
      }}
    >
      {needsSignIn || login?.state === "completed"
        ? txt.signInAgain
        : txt.signIn}
    </ControlButton>
  );
  const row = (
    <section
      ref={settingsRow}
      data-testid="claude-sign-in"
      aria-label={txt.subscription}
      className="s-row s-marked"
      data-settings-row="claude"
      // A return from a Claude sign-in opened in Settings focuses this row.
      tabIndex={-1}
    >
      <ProviderMark provider="anthropic" size={36} />
      <div className="s-lbl">
        <strong>{txt.subscription}</strong>
        <span
          className="s-desc"
          role="status"
          data-testid="claude-login-state"
          data-state={login?.state}
        >
          {needsSignIn
            ? null
            : login?.state === "completed"
              ? txt.signedInModels(models)
              : login?.state === "unavailable"
                ? txt.unavailableLong
                : active
                  ? txt.pending
                  : txt.signedOut}
        </span>
        {settingsDetails?.(ended)}
      </div>
      <div className="s-val">
        {!needsSignIn && login?.state === "completed" ? (
          <StatusMark kind="success" tone="success" label={txt.signedIn} />
        ) : login?.state === "unavailable" ? (
          <StatusMark kind="error" tone="danger" label={txt.notAvailable} />
        ) : null}
        {active ? (
          <ControlButton
            size="row"
            type="button"
            isDisabled={busy || !csrf}
            onPress={() => void action("DELETE")}
          >
            {txt.interrupt}
          </ControlButton>
        ) : needsSignIn ? null : (
          start
        )}
        {failed ? (
          <ControlButton
            size="row"
            type="button"
            isDisabled={busy}
            onPress={() => void action("GET")}
          >
            {txt.check}
          </ControlButton>
        ) : null}
      </div>
      {needsSignIn && (
        <ServiceFailureRow
          className="s-service-failure"
          data-testid="claude-refused"
          status="waiting"
          announce="status"
          message={ended ? txt.ended : txt.refusedRow}
          action={start}
        />
      )}
      {login?.state === "code" && login.verification_uri ? (
        <div className="s-editor">
          <p>{txt.settingsStep1}</p>
          <a
            data-testid="claude-sign-in-link"
            href={login.verification_uri}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
          >
            {txt.open}
          </a>
          {!submitted ? (
            <form
              className="s-editor"
              onSubmit={(event) => {
                event.preventDefault();
                void action("PUT");
              }}
            >
              <label className="s-field">
                {txt.settingsStep2}
                <input
                  type="password"
                  data-testid="claude-code-input"
                  autoComplete="off"
                  value={code}
                  maxLength={2048}
                  onChange={(event) => setCode(event.target.value)}
                />
              </label>
              <div className="s-actions">
                <ControlButton
                  data-testid="claude-code-confirm"
                  size="row"
                  type="submit"
                  isDisabled={busy || !csrf || blocked || !codeValid}
                >
                  {txt.confirmClaudeCode}
                </ControlButton>
              </div>
            </form>
          ) : (
            <p>{txt.waitingLong}</p>
          )}
        </div>
      ) : null}
      {failed ? (
        <p className="s-editor" role="alert">
          {txt.checkFailed}
        </p>
      ) : null}
    </section>
  );
  return settingsLayout
    ? settingsLayout(login?.state === "completed" || active || ended, row)
    : row;
}
