import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { LetterMark } from "../components/Integrations";
import { Surface } from "../components/Surface";
import { useText } from "../i18n";
import { localGitHubText } from "../text/localGitHub";
import { controlGitHubLogin, type LoginView, readLogin } from "./integrations";
import {
  disconnectGitHub,
  type GitHubCodeHost,
  readGitHubCodeHost,
} from "./passkeys";

type View = LoginView<"github">;
type Flow =
  | { kind: "consent" | "starting" | "disconnecting" | "error" }
  | { kind: "disconnect"; generation: string }
  | { kind: "waiting" | "cancelling"; attempt: View & { attempt_id: string } };
const deviceURL = "https://github.com/login/device";

export function LocalGitHubSettings({ csrf }: { csrf: string }) {
  const t = useText(localGitHubText);
  const [account, setAccount] = useState<GitHubCodeHost | null>();
  const [readFailed, setReadFailed] = useState(false);
  const [flow, setFlow] = useState<Flow>();
  const [copyResult, setCopyResult] = useState<"copied" | "error">();
  const lifetime = useRef<AbortController>(null);
  const owned = useRef<string>(undefined);
  const poll = useRef<AbortController>(null);

  const readAccount = useCallback(async (signal: AbortSignal) => {
    try {
      const next = await readGitHubCodeHost(signal);
      if (!signal.aborted) {
        setAccount(next);
        setReadFailed(false);
      }
      return next;
    } catch (error) {
      if (!signal.aborted) {
        setAccount(undefined);
        setReadFailed(true);
      }
      throw error;
    }
  }, []);

  const applyAttempt = useCallback(
    async (next: View, signal: AbortSignal) => {
      if (signal.aborted) return;
      if (next.state === "completed") {
        owned.current = undefined;
        setFlow({ kind: "starting" });
        const actionSignal = lifetime.current?.signal;
        if (!actionSignal || actionSignal.aborted) return;
        try {
          const actual = await readAccount(actionSignal);
          if (!actionSignal.aborted)
            setFlow(
              actual?.state === "connected" ? undefined : { kind: "error" },
            );
        } catch {
          if (!actionSignal.aborted) setFlow({ kind: "error" });
        }
        return;
      }
      if (
        next.provider !== "github" ||
        !next.attempt_id ||
        next.state === "failed"
      ) {
        owned.current = undefined;
        setFlow({ kind: "error" });
        return;
      }
      owned.current = next.attempt_id;
      setFlow({
        kind: "waiting",
        attempt: { ...next, attempt_id: next.attempt_id },
      });
    },
    [readAccount],
  );

  const recover = useCallback(
    async (signal: AbortSignal) => {
      const next = await readLogin(signal, "github").catch(() => undefined);
      if (signal.aborted) return false;
      if (
        next?.attempt_id &&
        (next.state === "starting" ||
          next.state === "device_code" ||
          next.state === "completing")
      ) {
        await applyAttempt(next, signal);
        return true;
      }
      return false;
    },
    [applyAttempt],
  );

  const sync = useCallback(
    async (signal: AbortSignal) => {
      if (!(await recover(signal)) && !signal.aborted)
        await readAccount(signal).catch(() => {});
    },
    [recover, readAccount],
  );

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    void sync(controller.signal);
    return () => {
      controller.abort();
      const attempt = owned.current;
      owned.current = undefined;
      if (attempt) void controlGitHubLogin(csrf, attempt).catch(() => {});
    };
  }, [csrf, sync]);

  const start = async () => {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted) return;
    setCopyResult(undefined);
    setFlow({ kind: "starting" });
    try {
      const next = await controlGitHubLogin(csrf);
      if (signal.aborted && next.attempt_id) {
        void controlGitHubLogin(csrf, next.attempt_id).catch(() => {});
      } else {
        await applyAttempt(next, signal);
      }
    } catch {
      if (!signal.aborted && !(await recover(signal)) && !signal.aborted)
        setFlow({ kind: "error" });
    }
  };

  useEffect(() => {
    if (flow?.kind !== "waiting") return;
    const controller = new AbortController();
    poll.current = controller;
    const { signal } = controller;
    const timer = window.setTimeout(async () => {
      try {
        const next = await readLogin(signal, "github");
        if (signal.aborted) return;
        if (next.attempt_id !== flow.attempt.attempt_id)
          throw Error("attempt changed");
        await applyAttempt(next, signal);
      } catch {
        if (!signal.aborted) setFlow({ kind: "error" });
      }
    }, 850);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [flow, applyAttempt]);

  const cancel = async () => {
    const signal = lifetime.current?.signal;
    if (flow?.kind !== "waiting" || !signal || signal.aborted) return;
    poll.current?.abort();
    setFlow({ kind: "cancelling", attempt: flow.attempt });
    try {
      const next = await controlGitHubLogin(csrf, flow.attempt.attempt_id);
      if (signal.aborted) return;
      if (next.state === "failed" && next.failure === "cancelled") {
        owned.current = undefined;
        await readAccount(signal);
        if (!signal.aborted) setFlow(undefined);
      } else {
        await applyAttempt(next, signal);
      }
    } catch {
      if (!signal.aborted) setFlow({ kind: "error" });
    }
  };

  const disconnect = async (generation: string) => {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted) return;
    setFlow({ kind: "disconnecting" });
    try {
      const next = await disconnectGitHub(generation, csrf, signal);
      if (next.state !== "disconnected")
        throw Error("invalid disconnect reply");
      if (signal.aborted) return;
      setAccount(next);
      setFlow(undefined);
    } catch {
      if (signal.aborted) return;
      setFlow({ kind: "error" });
    }
  };

  const close = () => {
    if (flow?.kind === "waiting") void cancel();
    else if (flow?.kind === "error") {
      const signal = lifetime.current?.signal;
      if (!signal || signal.aborted) return;
      // Closing reports and recovers current native state without racing our
      // own cancellation or losing an attempt whose POST reply was dropped.
      setFlow(undefined);
      void sync(signal);
    } else if (flow?.kind === "disconnect" || flow?.kind === "consent")
      setFlow(undefined);
  };

  if (account === null) return null;
  const login = account?.state === "connected" ? account : undefined;
  const attempt = flow?.kind === "waiting" ? flow.attempt : undefined;
  const code =
    attempt?.verification_uri === deviceURL && attempt.state === "device_code"
      ? attempt.user_code
      : undefined;
  const disconnectFlow =
    flow?.kind === "disconnect" || flow?.kind === "disconnecting";
  const busy =
    flow?.kind === "starting" ||
    flow?.kind === "disconnecting" ||
    flow?.kind === "cancelling";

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
        <Button
          className="ah-btn s-btn"
          data-testid="local-github-action"
          isDisabled={!account && !readFailed}
          onPress={() => {
            if (login)
              setFlow({ kind: "disconnect", generation: login.generation });
            else if (account) setFlow({ kind: "consent" });
            else if (lifetime.current) void sync(lifetime.current.signal);
          }}
        >
          {login ? t.disconnect : readFailed ? t.retry : t.connect}
        </Button>
      </div>
      {flow && (
        <ModalOverlay
          isOpen
          onOpenChange={(open) => {
            if (!open) close();
          }}
          isKeyboardDismissDisabled={busy}
          className="ah-modal-overlay"
        >
          <Modal className="ah-modal ig-dlg">
            <Dialog className="ig-dialog" data-testid="local-github-dialog">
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
                      <Button
                        className="ah-btn s-btn"
                        data-testid="local-github-copy"
                        onPress={() => {
                          const signal = lifetime.current?.signal;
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
                      </Button>
                    </div>
                    <a
                      className="ah-btn s-btn"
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
                    {t.error}
                  </p>
                )}
                {(busy || attempt) && (
                  <p role="status" className="ig-wait">
                    {flow.kind === "disconnecting"
                      ? t.disconnecting
                      : code || flow.kind === "cancelling"
                        ? t.waiting
                        : t.preparing}
                  </p>
                )}
              </div>
              <div className="ig-row">
                <Button
                  className="ah-btn s-btn"
                  isDisabled={busy}
                  data-testid="local-github-cancel"
                  onPress={close}
                >
                  {flow.kind === "error" ? t.close : t.cancel}
                </Button>
                {flow.kind === "consent" && (
                  <Button
                    className="ah-btn s-btn primary"
                    data-testid="local-github-continue"
                    onPress={() => void start()}
                  >
                    {t.proceed}
                  </Button>
                )}
                {flow.kind === "disconnect" && (
                  <Button
                    className="ah-btn s-btn primary"
                    data-testid="local-github-confirm"
                    onPress={() => void disconnect(flow.generation)}
                  >
                    {t.confirm}
                  </Button>
                )}
              </div>
            </Dialog>
          </Modal>
        </ModalOverlay>
      )}
    </Surface>
  );
}
