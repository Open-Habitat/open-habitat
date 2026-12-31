import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { ControlButton, controlClassName } from "../components/ControlElements";
import { LetterMark } from "../components/Integrations";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { localGitHubText } from "../text/localGitHub";
import { controlGitHubLogin, type LoginView, readLogin } from "./integrations";
import { githubReadSignal, onGitHubReturn } from "./localGitHubObservation";
import {
  disconnectGitHub,
  type GitHubCodeHost,
  readGitHubCodeHost,
} from "./passkeys";

type View = LoginView<"github">;
type Attempt = View & { attempt_id: string };
type Flow =
  | { kind: "consent" | "starting" | "cancelling" | "disconnecting" }
  | { kind: "error"; reason?: "timeout" | "disconnect" }
  | { kind: "disconnect"; generation: string }
  | { kind: "waiting"; attempt: Attempt };
const deviceURL = "https://github.com/login/device";
const pollInterval = 850;
const promptLimit = 15_000;

function activeAttempt(view: View): view is Attempt {
  return (
    view.provider === "github" &&
    !!view.attempt_id &&
    (view.state === "starting" ||
      view.state === "device_code" ||
      view.state === "completing" ||
      view.state === "completed")
  );
}

export type LocalGitHubAccount = GitHubCodeHost | null | "failed" | undefined;

export function LocalGitHubSettings({
  csrf,
  observation,
  onAccount,
}: {
  csrf: string;
  observation: LocalGitHubAccount;
  onAccount: (account: LocalGitHubAccount) => void;
}) {
  const t = useText(localGitHubText);
  const readFailed = observation === "failed";
  const account = readFailed ? undefined : observation;
  const [flow, setFlow] = useState<Flow>();
  const [copyResult, setCopyResult] = useState<"copied" | "error">();
  const action = useRef<AbortController>(null);
  const owned = useRef<string>(undefined);
  const poll = useRef<AbortController>(null);

  const begin = useCallback(() => {
    action.current?.abort();
    poll.current?.abort();
    const controller = new AbortController();
    action.current = controller;
    return controller.signal;
  }, []);

  const refreshAccount = useCallback(
    async (signal: AbortSignal) => {
      try {
        const next = await readGitHubCodeHost(githubReadSignal(signal));
        if (!signal.aborted) onAccount(next);
      } catch {
        if (!signal.aborted) onAccount("failed");
      }
    },
    [onAccount],
  );

  const accept = useCallback((next: Attempt) => {
    owned.current = next.state === "completed" ? undefined : next.attempt_id;
    setFlow({ kind: "waiting", attempt: next });
  }, []);

  const recover = useCallback(
    async (signal: AbortSignal, includeCompleted: boolean) => {
      const next = await readLogin(githubReadSignal(signal), "github").catch(
        () => undefined,
      );
      if (
        signal.aborted ||
        !next ||
        !activeAttempt(next) ||
        (!includeCompleted && next.state === "completed")
      )
        return false;
      accept(next);
      return true;
    },
    [accept],
  );

  const sync = useCallback(
    async (signal: AbortSignal) => {
      if (!(await recover(signal, false)) && !signal.aborted)
        await refreshAccount(signal);
    },
    [recover, refreshAccount],
  );

  useEffect(() => {
    void sync(begin());
    return () => {
      action.current?.abort();
      poll.current?.abort();
      const attempt = owned.current;
      owned.current = undefined;
      if (attempt)
        void controlGitHubLogin(csrf, attempt, AbortSignal.timeout(5000)).catch(
          () => {},
        );
    };
  }, [begin, csrf, sync]);

  useEffect(() => {
    if (flow) return;
    return onGitHubReturn(() => {
      const signal = begin();
      if (observation === undefined) void sync(signal);
      else void refreshAccount(signal);
    });
  }, [begin, flow, observation, refreshAccount, sync]);

  const start = async (retry: boolean) => {
    const signal = begin();
    setCopyResult(undefined);
    setFlow({ kind: "starting" });
    // Retry resumes a known active attempt instead of asking the host to
    // start a second one. A transport failure alone never resends the POST.
    if (retry && (await recover(signal, false))) return;
    if (signal.aborted) return;
    const request = githubReadSignal(signal);
    try {
      const next = await controlGitHubLogin(csrf, undefined, request);
      if (signal.aborted) return;
      if (activeAttempt(next)) accept(next);
      else setFlow({ kind: "error" });
    } catch {
      if (signal.aborted || (await recover(signal, true)) || signal.aborted)
        return;
      setFlow({
        kind: "error",
        reason: request.aborted ? "timeout" : undefined,
      });
    }
  };

  const attempt = flow?.kind === "waiting" ? flow.attempt : undefined;
  const attemptID = attempt?.attempt_id;
  useEffect(() => {
    if (!attemptID) return;
    const controller = new AbortController();
    poll.current = controller;
    const { signal } = controller;
    const promptDeadline = performance.now() + promptLimit;
    let readFailures = 0;
    let accountFailures = 0;
    let timer: number;
    const tick = async () => {
      try {
        const next = await readLogin(githubReadSignal(signal), "github");
        if (signal.aborted) return;
        readFailures = 0;
        if (next.attempt_id !== attemptID || !activeAttempt(next)) {
          owned.current = undefined;
          if (next.attempt_id === attemptID && next.failure === "cancelled") {
            setFlow(undefined);
            void refreshAccount(begin());
          } else setFlow({ kind: "error" });
          return;
        }
        if (next.state === "starting" && performance.now() >= promptDeadline) {
          setFlow({ kind: "error", reason: "timeout" });
          return;
        }
        accept(next);
        if (next.state === "completed") {
          try {
            const actual = await readGitHubCodeHost(githubReadSignal(signal));
            if (signal.aborted) return;
            onAccount(actual);
            setFlow(
              actual?.state === "connected" ? undefined : { kind: "error" },
            );
            return;
          } catch {
            if (signal.aborted) return;
            if (++accountFailures >= 3) {
              setFlow({ kind: "error" });
              return;
            }
          }
        }
      } catch {
        if (signal.aborted) return;
        if (++readFailures >= 3) {
          setFlow({ kind: "error" });
          return;
        }
      }
      timer = window.setTimeout(tick, pollInterval);
    };
    timer = window.setTimeout(tick, pollInterval);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accept, attemptID, begin, onAccount, refreshAccount]);

  const cancel = async (attemptID: string) => {
    const signal = begin();
    setFlow({ kind: "cancelling" });
    try {
      const next = await controlGitHubLogin(
        csrf,
        attemptID,
        githubReadSignal(signal),
      );
      if (signal.aborted) return;
      if (next.attempt_id === attemptID && next.failure === "cancelled") {
        owned.current = undefined;
        setFlow(undefined);
        void refreshAccount(signal);
      } else if (
        next.attempt_id === attemptID &&
        next.state === "completed" &&
        activeAttempt(next)
      ) {
        accept(next);
      } else {
        setFlow({ kind: "error" });
      }
    } catch {
      if (!signal.aborted) setFlow({ kind: "error" });
    }
  };

  const disconnect = async (generation: string) => {
    const signal = begin();
    setFlow({ kind: "disconnecting" });
    try {
      const next = await disconnectGitHub(generation, csrf, signal);
      if (next.state !== "disconnected")
        throw Error("invalid disconnect reply");
      if (signal.aborted) return;
      onAccount(next);
      setFlow(undefined);
    } catch {
      if (!signal.aborted) setFlow({ kind: "error", reason: "disconnect" });
    }
  };

  const close = () => {
    if (attempt && attempt.state !== "completed") {
      void cancel(attempt.attempt_id);
      return;
    }
    const signal = begin();
    setFlow(undefined);
    // A completed or uncertain operation can have changed the native account.
    // A close must not reopen an attempt, even if it is still running.
    if (
      attempt ||
      flow?.kind === "error" ||
      flow?.kind === "cancelling" ||
      flow?.kind === "disconnecting"
    )
      void refreshAccount(signal);
  };

  if (account === null) return null;
  const login = account?.state === "connected" ? account : undefined;
  const code =
    attempt?.verification_uri === deviceURL && attempt.state === "device_code"
      ? attempt.user_code
      : undefined;
  const disconnectFlow =
    flow?.kind === "disconnect" ||
    flow?.kind === "disconnecting" ||
    (flow?.kind === "error" && flow.reason === "disconnect");
  const checking =
    attempt?.state === "completed" || attempt?.state === "completing";
  const progress =
    flow?.kind === "disconnecting"
      ? t.disconnecting
      : flow?.kind === "cancelling"
        ? t.cancelling
        : checking
          ? t.checking
          : code
            ? t.waiting
            : flow?.kind === "starting" || attempt
              ? t.preparing
              : undefined;
  const mayRetry = flow?.kind === "error" && !disconnectFlow;

  return (
    <Surface
      pad="none"
      divided
      className="s-card"
      data-testid="local-github-card"
    >
      <div className="s-row s-marked" data-settings-row="github" tabIndex={-1}>
        <LetterMark mark="GH" tone={0} />
        <div className="s-lbl">
          <strong>GitHub</strong>
          <span
            className="s-desc"
            role={readFailed ? "alert" : "status"}
            data-testid="local-github-status"
          >
            {readFailed
              ? t.error
              : login
                ? t.connected(login.login)
                : account
                  ? t.disconnected
                  : t.loading}
          </span>
        </div>
        <div className="s-val">
          <ControlButton
            size="row"
            variant={login ? "secondary" : "primary"}
            data-testid="local-github-action"
            isDisabled={!account && !readFailed}
            onPress={() => {
              if (login)
                setFlow({ kind: "disconnect", generation: login.generation });
              else if (account) setFlow({ kind: "consent" });
              else void sync(begin());
            }}
          >
            {login ? t.disconnect : readFailed ? t.retry : t.connect}
          </ControlButton>
        </div>
      </div>
      {flow && (
        <ModalOverlay
          isOpen
          onOpenChange={(open) => {
            if (!open) close();
          }}
          className="ah-overlay"
        >
          <Modal className="ah-modal ig-dlg">
            <Dialog className="ah-dialog" data-testid="local-github-dialog">
              <div className="ig-dh">
                <Heading slot="title">
                  {disconnectFlow ? t.disconnectTitle : t.connect}
                </Heading>
              </div>
              <div className="ig-flow">
                {flow.kind === "consent" && (
                  <>
                    <p>{t.lead}</p>
                    <p>{t.risk}</p>
                    <p>{t.scopes}</p>
                    <p>{t.keeps}</p>
                  </>
                )}
                {flow.kind === "disconnect" && <p>{t.disconnectDetail}</p>}
                {code && (
                  <>
                    <p>{t.instructions}</p>
                    <div className="ig-code">
                      <code
                        className="ig-code-v"
                        data-testid="local-github-code"
                      >
                        {code}
                      </code>
                      <ControlButton
                        size="row"
                        data-testid="local-github-copy"
                        onPress={() => {
                          const signal = action.current?.signal;
                          void Promise.resolve()
                            .then(() => navigator.clipboard.writeText(code))
                            .then(
                              () => {
                                if (!signal?.aborted) setCopyResult("copied");
                              },
                              () => {
                                if (!signal?.aborted) setCopyResult("error");
                              },
                            );
                        }}
                      >
                        {t.copy}
                      </ControlButton>
                    </div>
                    <a
                      className={`ig-open ${controlClassName({ size: "row", text: true })}`}
                      href={deviceURL}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="local-github-device"
                    >
                      {t.open}
                    </a>
                    {copyResult === "copied" && (
                      <span role="status">{t.copied}</span>
                    )}
                  </>
                )}
                {(flow.kind === "error" ||
                  (code && copyResult === "error")) && (
                  <p
                    role="alert"
                    className="ig-err"
                    data-testid="local-github-error"
                  >
                    {flow.kind === "error" && flow.reason === "timeout"
                      ? t.noCode
                      : t.error}
                  </p>
                )}
                {progress && (
                  <p role="status" className="ig-wait">
                    {progress}
                  </p>
                )}
                <div className="ig-row">
                  <ControlButton
                    size="row"
                    data-testid="local-github-cancel"
                    onPress={close}
                  >
                    {flow.kind === "error" ||
                    flow.kind === "cancelling" ||
                    flow.kind === "disconnecting" ||
                    attempt?.state === "completed"
                      ? t.close
                      : t.cancel}
                  </ControlButton>
                  {(flow.kind === "consent" || mayRetry) && (
                    <ControlButton
                      size="row"
                      variant="primary"
                      data-testid="local-github-continue"
                      onPress={() => void start(mayRetry)}
                    >
                      {mayRetry ? t.retry : t.proceed}
                    </ControlButton>
                  )}
                  {flow.kind === "disconnect" && (
                    <ControlButton
                      size="row"
                      variant="danger"
                      data-testid="local-github-confirm"
                      onPress={() => void disconnect(flow.generation)}
                    >
                      {t.confirm}
                    </ControlButton>
                  )}
                </div>
              </div>
            </Dialog>
          </Modal>
        </ModalOverlay>
      )}
    </Surface>
  );
}
