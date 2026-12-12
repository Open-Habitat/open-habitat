import { useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { ControlButton } from "../components/ControlElements";
import type { BrowserAction } from "../components/composer/Composer";
import { liveText } from "../i18n";
import { composerBuiltinsText } from "../text/composerBuiltins";
import { jsonWrite, writeOutcome } from "./mutations";

const txt = liveText(composerBuiltinsText);
type Phase =
  | "pending"
  | "confirm"
  | "busy"
  | "trust"
  | "stopped"
  | "unavailable"
  | "unknown";

export function useReload({
  scope,
  id,
  csrf,
  busy,
  stopped,
  onLogin,
  onReload,
}: {
  scope: string;
  id?: string;
  csrf?: string;
  busy: boolean;
  stopped: boolean;
  onLogin: () => void;
  onReload: () => void;
}) {
  const active = useRef(scope);
  active.current = scope;
  const inFlight = useRef<string>(undefined);
  const [notice, setNotice] = useState<{ scope: string; phase: Phase }>();
  const phase = notice?.scope === scope ? notice.phase : undefined;
  const set = (next?: Phase) =>
    setNotice(next ? { scope, phase: next } : undefined);
  const run = async (confirmJobs: boolean) => {
    if (!id || !csrf || inFlight.current === scope || active.current !== scope)
      return;
    if (busy) return set("busy");
    if (stopped) return set("stopped");
    inFlight.current = scope;
    set("pending");
    try {
      const response = await jsonWrite(
        "conversation.reload",
        `/api/v1/conversations/${id.slice(3)}/reload`,
        confirmJobs ? { confirm_jobs: true } : {},
        csrf,
      );
      const outcome = await writeOutcome(response);
      if (active.current !== scope) return;
      if (outcome.kind === "login") {
        set();
        return onLogin();
      }
      if (outcome.kind === "ok") {
        const body = await outcome.response.json();
        if (active.current !== scope) return;
        if (body?.schema_version !== 1 || body?.state !== "done")
          return set("unknown");
        set();
        return onReload();
      }
      if (outcome.kind === "refused") {
        if (outcome.code === "reload_confirm_jobs") return set("confirm");
        if (outcome.code === "reload_trust_required") return set("trust");
        if (outcome.code === "turn_running") return set("busy");
        if (outcome.code === "resource_not_found") return set("stopped");
        if (outcome.code === "reload_unavailable") return set("unavailable");
      }
      set("unknown");
    } catch {
      if (active.current === scope) set("unknown");
    } finally {
      if (inFlight.current === scope) inFlight.current = undefined;
    }
  };
  const disabled = busy
    ? txt.reloadBusy
    : stopped
      ? txt.reloadStopped
      : phase === "pending" || phase === "confirm"
        ? txt.reloadPending
        : undefined;
  const action: BrowserAction = {
    name: "reload",
    description: txt.reload,
    availability: disabled
      ? { state: "disabled", reason: disabled }
      : undefined,
    run: () => void run(false),
  };
  const message =
    phase === "pending"
      ? txt.reloadPending
      : phase === "busy"
        ? txt.reloadBusy
        : phase === "trust"
          ? txt.reloadTrust
          : phase === "stopped"
            ? txt.reloadStopped
            : phase === "unavailable"
              ? txt.reloadUnavailable
              : phase === "unknown"
                ? txt.reloadUnknown
                : undefined;
  return {
    action,
    notice: message ? (
      <p role="status" data-testid="reload-notice">
        {message}
      </p>
    ) : null,
    dialog:
      phase === "confirm" ? (
        <ModalOverlay
          className="ah-overlay"
          isOpen
          isDismissable
          onOpenChange={(open) => {
            if (!open) set();
          }}
        >
          <Modal className="ah-modal">
            <Dialog className="ah-dialog" data-testid="reload-dialog">
              <Heading slot="title">{txt.reloadJobs}</Heading>
              <p>{txt.reloadJobsDetail}</p>
              <div className="ah-dialog-actions">
                <ControlButton
                  variant="quiet"
                  size="row"
                  data-testid="reload-cancel"
                  onPress={() => set()}
                >
                  {txt.reloadCancel}
                </ControlButton>
                <ControlButton
                  variant="primary"
                  size="row"
                  data-testid="reload-confirm"
                  onPress={() => void run(true)}
                >
                  {txt.reloadConfirm}
                </ControlButton>
              </div>
            </Dialog>
          </Modal>
        </ModalOverlay>
      ) : null,
  };
}
