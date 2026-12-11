import { useEffect, useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import {
  type CliClaim,
  CliError,
  claimCli,
  decideCli,
  normalCliCode,
} from "../app/microsoftCli";
import { useText } from "../i18n";
import { microsoftCliText } from "../text/microsoftCli";
import { microsoftLevelsText } from "../text/microsoftLevels";
import { ControlButton } from "./ControlElements";
import { TextField } from "./Primitives";

type Page =
  | { page: "code"; error?: string }
  | { page: "confirm"; code: string; claim: CliClaim }
  | { page: "result"; text: string; ok: boolean };

// The whole connection: an address can be connected in several
// organisations, and the person confirms exactly one of them.
const address = (name: string) => {
  const i = name.lastIndexOf("~");
  return `${name.slice(0, i)} (${name.slice(i + 1)})`;
};

/** Confirms one command-line request: the person types the code the CLI
 * printed, sees the one operation it asks for and confirms or denies it.
 * The confirmation runs the operation for that CLI, once. It serves both
 * protected Microsoft connections and the protected web search key, since
 * one code may name either. */
export function MicrosoftCliConfirm({
  csrf,
  close,
}: {
  csrf: string;
  /** done: something may have changed; read the state again. */
  close: (done: boolean) => void;
}) {
  const t = useText(microsoftCliText);
  const levels = useText(microsoftLevelsText);
  const [page, setPage] = useState<Page>({ page: "code" });
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const decided = useRef(false);
  const scope = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    return () => controller.abort();
  }, []);
  const signal = () => scope.current?.signal ?? AbortSignal.abort();
  const failure = (e: unknown, fallback: string) => {
    const status = e instanceof CliError ? e.status : 0;
    return status === 404
      ? t.failed.notFound
      : status === 429
        ? t.failed.tooMany
        : (t.failed[fallback] ?? t.failed.unknown);
  };

  const claim = () => {
    const code = normalCliCode(typed);
    if (busy) return;
    if (!code) {
      setPage({ page: "code", error: t.invalid });
      return;
    }
    setBusy(true);
    claimCli(csrf, code, signal())
      .then((c) => setPage({ page: "confirm", code, claim: c }))
      .catch((e: unknown) =>
        setPage({ page: "code", error: failure(e, "unknown") }),
      )
      .finally(() => setBusy(false));
  };
  const decide = (action: "confirm" | "deny") => {
    if (page.page !== "confirm" || busy) return;
    setBusy(true);
    decided.current = true;
    decideCli(csrf, page.code, page.claim, action, signal())
      .then((d) =>
        setPage(
          d.outcome === "confirmed"
            ? {
                page: "result",
                ok: true,
                text:
                  page.claim.operation === "move"
                    ? t.confirmedMove
                    : t.confirmed,
              }
            : d.outcome === "denied"
              ? { page: "result", ok: true, text: t.denied }
              : {
                  page: "result",
                  ok: false,
                  text: t.failed[d.reason ?? ""] ?? t.failed.unknown,
                },
        ),
      )
      .catch((e: unknown) =>
        setPage({ page: "result", ok: false, text: failure(e, "unknown") }),
      )
      .finally(() => setBusy(false));
  };
  const dismiss = () => {
    if (!busy) close(decided.current);
  };
  const c = page.page === "confirm" ? page.claim : undefined;
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      className="ah-overlay"
      isKeyboardDismissDisabled={busy}
    >
      <Modal className="ah-modal ig-dlg messaging-dialog">
        <Dialog data-testid="microsoft-cli-dialog" className="ah-dialog">
          <Heading slot="title">{t.title}</Heading>
          {page.page === "code" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                claim();
              }}
            >
              <p>{t.intro}</p>
              <TextField
                data-testid="microsoft-cli-code"
                label={t.codeLabel}
                value={typed}
                onChange={setTyped}
                autoFocus
                mono
                error={page.error}
              />
            </form>
          )}
          {c && (
            <div
              data-testid="microsoft-cli-request"
              data-operation={c.operation}
            >
              <p>
                <strong>
                  {c.operation === "status"
                    ? t.status
                    : c.operation === "move"
                      ? t.move(
                          address(c.connection ?? ""),
                          levels.short[c.level ?? ""] ?? c.level ?? "",
                        )
                      : c.operation === "web-search-status"
                        ? t.webSearchStatus
                        : c.operation === "web-search-key"
                          ? t.webSearchKey
                          : c.operation === "web-search-disconnect"
                            ? t.webSearchDisconnect
                            : t.disconnect(address(c.connection ?? ""))}
                </strong>
              </p>
              {c.operation === "move" && <p>{t.moveNotes}</p>}
              <p>
                {c.operation === "web-search-key"
                  ? t.onlyYourKey
                  : t.onlyIfYours}
              </p>
            </div>
          )}
          {page.page === "result" && (
            <p
              role={page.ok ? "status" : "alert"}
              data-testid="microsoft-cli-result"
            >
              {page.text}
            </p>
          )}
          <div className="messaging-actions">
            <ControlButton
              size="page"
              data-testid="microsoft-cli-close"
              isDisabled={busy}
              onPress={page.page === "confirm" ? () => decide("deny") : dismiss}
            >
              {page.page === "confirm"
                ? t.deny
                : page.page === "code"
                  ? t.cancel
                  : t.close}
            </ControlButton>
            {page.page === "code" && (
              <ControlButton
                size="page"
                variant="primary"
                data-testid="microsoft-cli-next"
                isDisabled={busy || !typed.trim()}
                onPress={claim}
              >
                {t.next}
              </ControlButton>
            )}
            {page.page === "confirm" && (
              <ControlButton
                size="page"
                variant="primary"
                data-testid="microsoft-cli-confirm"
                isDisabled={busy}
                onPress={() => decide("confirm")}
              >
                {t.confirm}
              </ControlButton>
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
