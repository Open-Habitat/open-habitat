import { type ReactNode, useEffect, useRef, useState } from "react";
import schema from "../../../contracts/v1/google-login.schema.json";
import { ControlButton, ExternalLink } from "../components/ControlElements";
import { SignInStep, SignInSteps } from "../components/PiDeviceSignIn";
import { ProviderMark } from "../components/ProviderMark";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import { StatusMark } from "../components/Status";
import { liveText } from "../i18n";
import { googleSignInText } from "../text/googleSignIn";
import { LazyAjv } from "./lazyAjv";
import { hostRequest } from "./mutations";
import { modelsLine } from "./PiCredentials";
import { usePiModels } from "./PiModels";
import { readJSON } from "./readJSON";

const txt = liveText(googleSignInText);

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
  attempt_id?: string;
  verification_uri?: string;
};
const read = async (response: Response): Promise<Login> => {
  if (!response.ok) throw Error("unavailable");
  const value = await readJSON(response, 8192);
  if (!valid(value)) throw Error("invalid");
  return value as Login;
};

const path = "/api/v1/pi/google-login";
/** Google's redirect to the server's own loopback address, with the one-time
 * code, as the person copies it from the address bar. */
const redirected =
  /^http:\/\/127\.0\.0\.1:[0-9]{1,5}\/oauth2callback\?\S{8,2000}$/;

/** Sign in with a Google AI Ultra plan through Pi's own
 * sign-in. The server cannot receive Google's redirect in the person's
 * browser, so they paste the address it ends on. */
export function GoogleSignIn({
  csrf,
  onSignedIn,
  window: inWindow,
  onboarding = false,
  refused = false,
  blocked = false,
  existingOnly = false,
  settingsDetails,
  missingNotice,
}: {
  csrf?: string;
  /** Nothing new may be connected here now. A pending attempt can still be
   * cancelled. */
  blocked?: boolean;
  onSignedIn?: () => void;
  /** In the sign-in window over a conversation (AISignIn.tsx): the person
   * asked to sign in again by opening it, so the attempt starts at once,
   * and Peruuta ends it and closes the window. */
  window?: { onCancel: () => void };
  onboarding?: boolean;
  /** Google refused the stored sign-in (the snapshot's ai_refused). */
  refused?: boolean;
  existingOnly?: boolean;
  settingsDetails?: ReactNode;
  missingNotice?: ReactNode;
}) {
  const [login, setLogin] = useState<Login>();
  const models = modelsLine(usePiModels().data?.models, "google-ai-ultra");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [failed, setFailed] = useState(false);
  // The host refused the address as not this attempt's own; it was not used.
  const [rejected, setRejected] = useState(false);
  const alive = useRef(false);
  const writing = useRef(false);
  const generation = useRef(0);
  const signedIn = useRef(onSignedIn);
  signedIn.current = onSignedIn;
  const ownAttempt = useRef<string | undefined>(undefined);
  const cancelled = useRef(false);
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
          await fetch(path, {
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
  }, [login?.state]);
  const action = async (method: "GET" | "POST" | "PUT" | "DELETE") => {
    if ((method !== "GET" && !csrf) || writing.current) return;
    writing.current = true;
    ++generation.current;
    setBusy(true);
    setFailed(false);
    setRejected(false);
    const body =
      method === "POST" || method === "GET"
        ? undefined
        : JSON.stringify({
            attempt_id: login?.attempt_id,
            ...(method === "PUT" ? { callback_url: address.trim() } : {}),
          });
    // Erase the address, which carries the one-time code, immediately,
    // including on an uncertain outcome.
    setAddress("");
    if (method === "PUT") setSubmitted(true);
    if (method === "POST") setSubmitted(false);
    try {
      const response = await hostRequest("pi.google_login", path, {
        method,
        credentials: "same-origin",
        headers: {
          "X-Agent-Host-CSRF": csrf ?? "",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body,
      });
      // A definite refusal means the attempt did not consume the address:
      // the field comes back instead of waiting for a confirmation that
      // cannot come.
      if (method === "PUT" && response.status === 400) {
        if (alive.current) {
          setSubmitted(false);
          setRejected(true);
        }
        return;
      }
      const next = await read(response);
      // Peruuta pressed while this write was on its way: end the attempt
      // it answers with, even though the window has closed.
      if (
        cancelled.current &&
        method !== "DELETE" &&
        next.attempt_id &&
        (next.state === "pending" || next.state === "code")
      )
        void hostRequest("pi.google_login", path, {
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
  const addressValid = redirected.test(address.trim());
  // The window starts the attempt once its first read is in.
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
        data-testid="google-sign-in"
        aria-label={txt.label}
        className="ah-sign-in-window-steps"
      >
        {login?.state === "unavailable" ? (
          <p role="alert">{txt.unavailableLong}</p>
        ) : login?.state === "code" && login.verification_uri ? (
          <SignInSteps>
            <SignInStep number={1} title={txt.windowStep1}>
              <ExternalLink
                data-testid="google-sign-in-link"
                href={login.verification_uri}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {txt.open}
              </ExternalLink>
            </SignInStep>
            {!submitted ? (
              <SignInStep number={2} title={txt.windowStep2}>
                <p>{txt.addressHelp}</p>
                <form
                  className="ah-inline-field"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void action("PUT");
                  }}
                >
                  <input
                    type="password"
                    data-testid="google-address-input"
                    aria-label={txt.windowStep2}
                    autoComplete="off"
                    value={address}
                    maxLength={2048}
                    onChange={(event) => setAddress(event.target.value)}
                  />
                  <ControlButton
                    data-testid="google-address-confirm"
                    size="row"
                    variant="primary"
                    type="submit"
                    isDisabled={busy || !csrf || blocked || !addressValid}
                  >
                    {txt.confirm}
                  </ControlButton>
                </form>
              </SignInStep>
            ) : (
              <SignInStep number={2} title={txt.windowWait} status>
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
            data-testid="google-sign-in-start"
            onPress={() => void action("POST")}
          >
            {txt.signInAgain}
          </ControlButton>
        )}
        {rejected ? <p role="alert">{txt.rejected}</p> : null}
        {failed ? (
          <p role="alert">
            {txt.checkFailed}{" "}
            <ControlButton
              size="row"
              type="button"
              isDisabled={busy}
              onPress={() => void action("GET")}
            >
              {txt.check}
            </ControlButton>
          </p>
        ) : null}
        <div className="ah-sign-in-window-foot">
          <p className="ah-sign-in-hint">{txt.terms()}</p>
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
  const existing = login?.state === "completed" || login?.state === "unknown";
  if (existingOnly && !existing && !active && !refused && !failed)
    return login ? (missingNotice ?? null) : null;
  const signInUnknown = login?.state === "unknown";
  const needsSignIn = refused || signInUnknown;
  const start = (
    <ControlButton
      size="row"
      type="button"
      isDisabled={
        busy ||
        !csrf ||
        blocked ||
        !login ||
        login.state === "unavailable" ||
        (existingOnly && !existing && !refused)
      }
      data-testid="google-sign-in-start"
      onPress={() => void action("POST")}
    >
      {existing || refused ? txt.signInAgain : txt.signIn}
    </ControlButton>
  );
  return (
    <section
      data-testid="google-sign-in"
      aria-label={txt.subscription}
      className={onboarding ? "ah-google-onboarding" : "s-row s-marked"}
      data-settings-row={onboarding ? undefined : "google-ai"}
      tabIndex={onboarding ? undefined : -1}
    >
      {!onboarding && <ProviderMark provider="google" size={36} />}
      <div className="s-lbl">
        {!onboarding && <strong>{txt.subscription}</strong>}
        <span
          className="s-desc"
          role="status"
          data-testid="google-login-state"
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
        <span className="s-desc">{txt.terms()}</span>
        {settingsDetails}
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
          data-testid={refused ? "google-refused" : undefined}
          status={refused ? "waiting" : "info"}
          announce="status"
          message={refused ? txt.refusedRow : txt.signInUnknown}
          action={active ? undefined : start}
        />
      )}
      {login?.state === "code" && login.verification_uri ? (
        <div className="s-editor">
          <p>{txt.step1}</p>
          <a
            data-testid="google-sign-in-link"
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
                {txt.step2}
                <input
                  type="password"
                  data-testid="google-address-input"
                  autoComplete="off"
                  value={address}
                  maxLength={2048}
                  onChange={(event) => setAddress(event.target.value)}
                />
              </label>
              <div className="s-actions">
                <ControlButton
                  data-testid="google-address-confirm"
                  size="row"
                  type="submit"
                  isDisabled={busy || !csrf || blocked || !addressValid}
                >
                  {txt.confirm}
                </ControlButton>
              </div>
            </form>
          ) : (
            <p>{txt.waitingLong}</p>
          )}
        </div>
      ) : null}
      {rejected ? (
        <p className="s-editor" role="alert">
          {txt.rejected}
        </p>
      ) : null}
      {failed ? (
        <p className="s-editor" role="alert">
          {txt.checkFailed}
        </p>
      ) : null}
    </section>
  );
}
