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
import { navigationText } from "../text/navigation";
import { type Lookup, lookup } from "./github";
import {
  type GitHubRestriction,
  orgWarning,
  returnedRepository,
  takeReturnedRepository,
} from "./githubConnection";

const Renewal = createContext<{
  start?: (repository: string) => void;
  restrictions?: readonly GitHubRestriction[];
  returnedRepository?: string;
}>({});

export const useGitHubRestrictions = () => useContext(Renewal).restrictions;
export const useReturnedGitHubRepository = () =>
  useContext(Renewal).returnedRepository;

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
}: {
  children: ReactNode;
  identity?: string;
  route: string;
  restrictions?: readonly GitHubRestriction[];
  reconnect?: (repository: string) => void;
}) {
  const t = useText(githubText);
  const nav = useText(navigationText);
  const [flow, setFlow] = useState<Flow>();
  const active = useRef<AbortController | null>(null);
  function close() {
    active.current?.abort();
    active.current = null;
    setFlow(undefined);
  }
  useEffect(() => {
    const abort = () => active.current?.abort();
    const repository = returnedRepository(route, identity);
    if (!identity || !repository || exactName(repository) !== repository) {
      if (identity) takeReturnedRepository(route, identity);
      setFlow(undefined);
      return abort;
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
    return abort;
  }, [identity, route]);
  const owner = flow?.repository.split("/")[0] ?? "";
  function verifyBeforeReconnect(repository: string) {
    if (flow?.kind !== "steps" || !flow.opened || flow.checking || !reconnect)
      return;
    const controller = new AbortController();
    active.current = controller;
    setFlow({ ...flow, checking: true });
    void lookup(repository, controller.signal).then(
      (answer) => {
        if (controller.signal.aborted) return;
        if (
          answer.state === "restricted" &&
          answer.restriction === "saml" &&
          answer.site_reconnect
        )
          reconnect(repository);
        else setFlow({ kind: "result", repository, answer });
      },
      () => {
        if (!controller.signal.aborted)
          setFlow({ kind: "result", repository, answer: "unavailable" });
      },
    );
  }
  const answer = flow?.kind === "result" ? flow.answer : undefined;
  return (
    <Renewal.Provider
      value={{
        restrictions,
        returnedRepository:
          flow?.kind === "result" && flow.returnedTo === route
            ? flow.repository
            : undefined,
        start:
          reconnect &&
          ((repository) => {
            if (exactName(repository) === repository)
              setFlow({ kind: "steps", repository, opened: false });
          }),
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
                  {nav.close}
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
