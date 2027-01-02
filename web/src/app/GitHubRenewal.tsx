import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { ControlButton, controlClassName } from "../components/ControlElements";
import { exactName } from "../components/repoCatalog";
import { useText } from "../i18n";
import { githubText } from "../text/github";
import { localGitHubText } from "../text/localGitHub";
import { navigationText } from "../text/navigation";
import { GitHubDevicePrompt, githubDeviceCode } from "./GitHubDevicePrompt";
import { type Lookup, lookup } from "./github";
import {
  type GitHubRestriction,
  orgWarning,
  returnedRepository,
  takeReturnedRepository,
} from "./githubConnection";
import { controlGitHubLogin, type LoginView, readLogin } from "./integrations";
import { githubReadSignal } from "./localGitHubObservation";

type RenewalFailure =
  | "failed"
  | "expired"
  | "changed"
  | "wrongAccount"
  | "unknown";

function isPending(view: LoginView<"github">) {
  return view.state === "starting" || view.state === "device_code";
}
const Renewal = createContext<{
  start?: (repository: string) => void;
  restrictions?: readonly GitHubRestriction[];
  returnedRepository?: string;
  readback?: Lookup;
}>({});

export const useGitHubRestrictions = () => useContext(Renewal).restrictions;
export const useReturnedGitHubRepository = () =>
  useContext(Renewal).returnedRepository;
export const useGitHubRenewalReadback = () => useContext(Renewal).readback;

export function GitHubRenewButton({ repository }: { repository: string }) {
  const { start } = useContext(Renewal);
  const t = useText(githubText);
  if (!start) return null;
  return (
    <ControlButton
      data-testid="github-renew"
      size="row"
      variant="primary"
      onPress={() => start(repository)}
    >
      {t.renew}
    </ControlButton>
  );
}

type Flow =
  | { kind: "steps"; repository: string; opened: boolean; checking?: true }
  | { kind: "device"; repository: string; attempt: LoginView<"github"> }
  | { kind: "failed"; repository: string; reason: RenewalFailure }
  | {
      kind: "result";
      repository: string;
      answer?: Lookup | "unavailable";
      returnedTo?: string;
    };

/** All entry points share one ordered flow and one exact-repository readback. */
export function GitHubRenewal({
  children,
  identity,
  route,
  restrictions,
  reconnect,
  csrf,
}: {
  children: ReactNode;
  identity?: string;
  route: string;
  restrictions?: readonly GitHubRestriction[];
  reconnect?: (repository: string) => void;
  csrf?: string;
}) {
  const t = useText(githubText);
  const nav = useText(navigationText);
  const device = useText(localGitHubText);
  const [flow, setFlow] = useState<Flow>();
  const active = useRef<AbortController | null>(null);
  function close() {
    active.current?.abort();
    active.current = null;
    setFlow(undefined);
  }
  useEffect(() => {
    const abort = () => active.current?.abort();
    window.addEventListener("pagehide", abort);
    const cleanup = () => {
      window.removeEventListener("pagehide", abort);
      abort();
    };
    const repository = returnedRepository(route, identity);
    if (!identity || !repository || exactName(repository) !== repository) {
      if (identity) takeReturnedRepository(route, identity);
      setFlow(undefined);
      return cleanup;
    }
    const controller = new AbortController();
    active.current = controller;
    setFlow({ kind: "result", repository, returnedTo: route });
    const finish = (answer: Lookup | "unavailable") => {
      if (controller.signal.aborted) return;
      takeReturnedRepository(route, identity);
      setFlow({ kind: "result", repository, answer, returnedTo: route });
    };
    void lookup(repository, controller.signal).then(finish, () =>
      finish("unavailable"),
    );
    return cleanup;
  }, [identity, route]);
  const owner = flow?.repository.split("/")[0] ?? "";
  async function renewCLI(
    repository: string,
    csrf: string,
    signal: AbortSignal,
  ) {
    const fail = (reason: RenewalFailure) => {
      if (!signal.aborted) setFlow({ kind: "failed", repository, reason });
    };
    let id: string | undefined;
    const cancel = () => {
      if (id)
        void controlGitHubLogin(csrf, id, AbortSignal.timeout(5000)).catch(
          () => {},
        );
      id = undefined;
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      const read = () => readLogin(githubReadSignal(signal), "github");
      const matches = (view: LoginView<"github">) =>
        view.relogin === true &&
        view.repository === repository &&
        !!view.attempt_id;
      const previous = await read();
      if (signal.aborted) return;
      let next = previous;
      if (isPending(previous)) {
        if (!matches(previous)) return fail("unknown");
      } else {
        try {
          next = await controlGitHubLogin(
            csrf,
            undefined,
            AbortSignal.timeout(12000),
            repository,
          );
        } catch {
          // A lost POST reply (or a second tab winning admission) is not
          // permission to start again. Read only our session's new attempt.
          next = await read();
          if (next.attempt_id === previous.attempt_id) return fail("unknown");
        }
      }
      if (!matches(next)) return fail("unknown");
      id = next.attempt_id;
      if (signal.aborted) return;
      while (isPending(next)) {
        setFlow({ kind: "device", repository, attempt: next });
        await new Promise((resolve) => window.setTimeout(resolve, 850));
        if (signal.aborted) return;
        next = await read();
        if (next.attempt_id !== id || !matches(next)) return fail("unknown");
      }
      if (next.state === "failed") {
        id = undefined;
        return fail(
          next.failure === "expired"
            ? "expired"
            : next.failure === "sign_in_changed"
              ? "changed"
              : next.failure === "account_mismatch"
                ? "wrongAccount"
                : "failed",
        );
      }
      if (next.state !== "completed") return fail("unknown");
      id = undefined;
      setFlow({ kind: "result", repository, returnedTo: route });
      const answer = await lookup(repository, signal).catch(
        () => "unavailable" as const,
      );
      if (!signal.aborted)
        setFlow({ kind: "result", repository, answer, returnedTo: route });
    } catch {
      fail("unknown");
    } finally {
      if (id) cancel();
      signal.removeEventListener("abort", cancel);
    }
  }
  function verifyBeforeReconnect(repository: string) {
    if (flow?.kind !== "steps" || !flow.opened || flow.checking) return;
    const controller = new AbortController();
    active.current = controller;
    setFlow({ ...flow, checking: true });
    void lookup(repository, controller.signal).then(
      (answer) => {
        if (controller.signal.aborted) return;
        if (answer.state === "restricted" && answer.restriction === "saml") {
          if (answer.cli_renew && csrf) {
            void renewCLI(repository, csrf, controller.signal);
            return;
          }
          if (answer.site_reconnect && reconnect) {
            reconnect(repository);
            return;
          }
        }
        setFlow({ kind: "result", repository, answer, returnedTo: route });
      },
      () => {
        if (!controller.signal.aborted)
          setFlow({ kind: "result", repository, answer: "unavailable" });
      },
    );
  }
  const answer = flow?.kind === "result" ? flow.answer : undefined;
  const code = githubDeviceCode(
    flow?.kind === "device" ? flow.attempt : undefined,
  );
  return (
    <Renewal.Provider
      value={{
        restrictions,
        returnedRepository:
          flow?.kind === "result" && flow.returnedTo === route
            ? flow.repository
            : undefined,
        readback: typeof answer === "object" ? answer : undefined,
        start:
          reconnect || csrf
            ? (repository) => {
                if (exactName(repository) === repository)
                  setFlow({ kind: "steps", repository, opened: false });
              }
            : undefined,
      }}
    >
      {children}
      {flow && identity && (
        <ModalOverlay
          isOpen
          onOpenChange={(open) => {
            if (!open) close();
          }}
          className="ah-overlay"
        >
          <Modal className="ah-modal ig-dlg">
            <Dialog className="ah-dialog" data-testid="github-renew-dialog">
              <Heading slot="title">{t.renew}</Heading>
              {flow.kind === "steps" ? (
                <>
                  <p>{t.renewIntro}</p>
                  <p>
                    <a
                      href={`https://github.com/orgs/${owner}/sso`}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="github-renew-sign-in"
                      className={`ig-open ${controlClassName({ size: "row", text: true })}`}
                      onClick={() => setFlow({ ...flow, opened: true })}
                    >
                      {t.renewFirst(owner)}
                    </a>
                  </p>
                  {flow.checking ? (
                    <p role="status">{t.renewChecking}</p>
                  ) : (
                    <p>{t.renewReturn}</p>
                  )}
                </>
              ) : flow.kind === "device" ? (
                <div className="ig-flow">
                  {code && (
                    <GitHubDevicePrompt
                      key={code}
                      code={code}
                      part="github-renew"
                      instructions={t.renewDeviceInstructions}
                    />
                  )}
                  <p role="status">
                    {code ? device.waiting : device.preparing}
                  </p>
                </div>
              ) : flow.kind === "failed" ? (
                <p
                  role="status"
                  data-testid="github-renew-failure"
                  data-reason={flow.reason}
                >
                  {t.renewFailure[flow.reason]}
                </p>
              ) : (
                <p
                  role="status"
                  data-testid="github-renew-result"
                  data-state={
                    typeof answer === "object"
                      ? answer.state
                      : (answer ?? "checking")
                  }
                >
                  {!answer
                    ? t.renewChecking
                    : answer === "unavailable"
                      ? t.renewUnavailable
                      : answer.state === "found"
                        ? t.renewReadable(flow.repository)
                        : answer.state === "restricted"
                          ? orgWarning(owner, answer.restriction).title
                          : t.renewUnreadable(flow.repository)}
                </p>
              )}
              <div className="ah-dialog-actions">
                <ControlButton size="row" onPress={close}>
                  {flow.kind === "device" ? device.cancel : nav.close}
                </ControlButton>
                {flow.kind === "steps" && (
                  <ControlButton
                    size="row"
                    variant="primary"
                    data-testid="github-renew-continue"
                    isDisabled={!flow.opened || flow.checking}
                    onPress={() => verifyBeforeReconnect(flow.repository)}
                  >
                    {t.renewSecond}
                  </ControlButton>
                )}
              </div>
            </Dialog>
          </Modal>
        </ModalOverlay>
      )}
    </Renewal.Provider>
  );
}
