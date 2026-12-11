import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import type { Account } from "../app/integrations";
import {
  type CompanionConnection,
  type CompanionLevel,
  type CompanionSignIn,
  type CompanionView,
  connectionName,
  finishMove,
  type MoveOutcome,
  microsoftCompanion,
  removeHeld,
} from "../app/microsoftCompanion";
import { formatNumber, useText } from "../i18n";
import { microsoftCliText } from "../text/microsoftCli";
import { microsoftProtectedText } from "../text/microsoftProtected";
import { ControlButton } from "./ControlElements";
import { MicrosoftCliConfirm } from "./MicrosoftCliConfirm";
import "./Integrations.css";
import "./MessagingSettings.css";

const levels: readonly string[] = ["full", "nosend", "drafts", "read"];

type Row =
  | { kind: "legacy"; name: string; account: Account }
  | {
      kind: "held";
      name: string;
      state: CompanionConnection["state"] | "missing";
      level?: CompanionLevel;
      wired: boolean;
    };

/** The rows: every legacy Microsoft connection, labelled not isolated, and
 * every connection the companion holds or the daemon's entries name. */
export function protectedRows(
  accounts: readonly Account[],
  held: readonly string[],
  companion: CompanionView | undefined,
): Row[] {
  const rows: Row[] = [];
  const seen = new Set<string>();
  // A move counts as finished only once the legacy connection is gone: held
  // entries beside a remaining legacy store are a cutover that stopped half
  // way, and finishing it (a repeated hold) removes the store.
  const legacy = new Set(
    accounts
      .filter((a) => a.provider === "microsoft" && a.tenant_id)
      .map((a) => connectionName(a.address, a.tenant_id as string)),
  );
  for (const c of companion?.connections ?? []) {
    seen.add(c.name);
    rows.push({
      kind: "held",
      name: c.name,
      state: c.state,
      level: c.level,
      wired: held.includes(c.name) && !legacy.has(c.name),
    });
  }
  // Entries that name a connection the companion no longer holds reach
  // nothing; they are shown so they can be removed.
  if (companion)
    for (const name of held)
      if (!seen.has(name)) {
        seen.add(name);
        rows.push({ kind: "held", name, state: "missing", wired: true });
      }
  for (const a of accounts) {
    if (a.provider !== "microsoft" || !a.tenant_id) continue;
    const name = connectionName(a.address, a.tenant_id);
    if (!seen.has(name)) rows.push({ kind: "legacy", name, account: a });
  }
  return rows;
}

type Open =
  | { kind: "move"; name: string; level?: CompanionLevel }
  | { kind: "again"; name: string; level: CompanionLevel }
  | { kind: "finish"; name: string }
  | { kind: "remove"; name: string; inCompanion: boolean };

export function MicrosoftProtected({
  csrf,
  accounts,
  held,
  onChanged,
}: {
  csrf: string;
  accounts: readonly Account[];
  held: readonly string[];
  /** The daemon's list changed (a hold or unhold); read it again. */
  onChanged: () => void;
}) {
  const t = useText(microsoftProtectedText);
  const cliText = useText(microsoftCliText);
  const [view, setView] = useState<CompanionView>();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Open>();
  const [cli, setCli] = useState(false);
  const scope = useRef<AbortController | null>(null);
  const read = useCallback(() => {
    const signal = scope.current?.signal;
    if (!signal || signal.aborted) return;
    microsoftCompanion(csrf, { op: "status" }, signal)
      .then((next) => {
        if (signal.aborted) return;
        setView(next);
        setFailed(false);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
  }, [csrf]);
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    read();
    return () => controller.abort();
  }, [read]);
  const rows = protectedRows(accounts, held, view);
  if (!rows.length && !failed) return null;
  return (
    <section
      className="ig"
      data-testid="microsoft-protected"
      aria-label={t.title}
    >
      <h2>{t.title}</h2>
      <p className="ig-meta">{t.intro}</p>
      <p>
        <ControlButton
          size="row"
          data-testid="microsoft-cli-open"
          onPress={() => setCli(true)}
        >
          {cliText.open}
        </ControlButton>
      </p>
      {failed && (
        <p role="alert" data-testid="microsoft-protected-failed">
          {t.readFailed}{" "}
          <ControlButton
            size="row"
            data-testid="microsoft-protected-retry"
            onPress={read}
          >
            {t.retry}
          </ControlButton>
        </p>
      )}
      <div className="ig-tiles">
        {rows.map((row) => {
          const state =
            row.kind === "legacy"
              ? "not-isolated"
              : row.state === "signin_required"
                ? "signin-required"
                : !row.wired
                  ? "unfinished"
                  : row.state === "ready"
                    ? "isolated"
                    : "unavailable";
          const label = {
            "not-isolated": t.notIsolated,
            "signin-required": t.signInRequired,
            unfinished: t.unfinished,
            isolated: t.isolated,
            unavailable: t.unavailable,
          }[state];
          const level =
            row.kind === "legacy" && levels.includes(row.account.level ?? "")
              ? (row.account.level as CompanionLevel)
              : undefined;
          return (
            <div
              className="ig-tile"
              key={row.name}
              data-testid="microsoft-protected-row"
              data-connection={row.name}
            >
              <div>
                <strong>
                  {row.kind === "legacy"
                    ? row.account.address
                    : row.name.slice(0, row.name.lastIndexOf("~"))}
                </strong>
                <p
                  className="ig-meta"
                  data-testid="microsoft-isolation"
                  data-state={state}
                >
                  {label}
                </p>
              </div>
              <div className="messaging-actions">
                {row.kind === "legacy" && view && (
                  <ControlButton
                    size="row"
                    data-testid="microsoft-protect"
                    onPress={() =>
                      setOpen({ kind: "move", name: row.name, level })
                    }
                  >
                    {t.protect}
                  </ControlButton>
                )}
                {row.kind === "held" &&
                  row.state === "signin_required" &&
                  row.level && (
                    <ControlButton
                      size="row"
                      data-testid="microsoft-signin-again"
                      onPress={() =>
                        row.level &&
                        setOpen({
                          kind: "again",
                          name: row.name,
                          level: row.level,
                        })
                      }
                    >
                      {t.signInAgain}
                    </ControlButton>
                  )}
                {row.kind === "held" &&
                  !row.wired &&
                  row.state !== "signin_required" && (
                    <ControlButton
                      size="row"
                      data-testid="microsoft-finish"
                      onPress={() =>
                        setOpen({ kind: "finish", name: row.name })
                      }
                    >
                      {t.finish}
                    </ControlButton>
                  )}
                {row.kind === "held" && (
                  <ControlButton
                    size="row"
                    data-testid="microsoft-unprotect"
                    onPress={() =>
                      setOpen({
                        kind: "remove",
                        name: row.name,
                        inCompanion: Boolean(
                          view?.connections.some((c) => c.name === row.name),
                        ),
                      })
                    }
                  >
                    {t.remove}
                  </ControlButton>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {cli && (
        <MicrosoftCliConfirm
          csrf={csrf}
          close={(done) => {
            setCli(false);
            if (done) {
              read();
              onChanged();
            }
          }}
        />
      )}
      {open && (
        <MoveDialog
          key={`${open.kind}:${open.name}`}
          csrf={csrf}
          open={open}
          close={() => {
            setOpen(undefined);
            read();
          }}
          update={setView}
          changed={onChanged}
        />
      )}
    </section>
  );
}

type Page =
  | { page: "intro" }
  | { page: "code"; signIn: CompanionSignIn; sent: number }
  | { page: "finishing" }
  | { page: "done"; kept: string[] }
  | { page: "removed" }
  | { page: "failed"; reason: string };

function MoveDialog({
  csrf,
  open,
  close,
  update,
  changed,
}: {
  csrf: string;
  open: Open;
  close: () => void;
  update: (view: CompanionView) => void;
  changed: () => void;
}) {
  const t = useText(microsoftProtectedText);
  const [page, setPage] = useState<Page>(
    open.kind === "finish" ? { page: "finishing" } : { page: "intro" },
  );
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => performance.now());
  const scope = useRef<AbortController | null>(null);
  const owned = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    return () => controller.abort();
  }, []);
  const signal = () => scope.current?.signal ?? AbortSignal.abort();

  const settle = useCallback(
    (outcome: MoveOutcome) => {
      changed();
      setPage(
        outcome.ok
          ? { page: "done", kept: outcome.kept }
          : { page: "failed", reason: outcome.reason },
      );
    },
    [changed],
  );
  const finish = useCallback(() => {
    const s = scope.current?.signal;
    if (!s) return;
    owned.current = false;
    setPage({ page: "finishing" });
    void finishMove(csrf, open.name, s).then((outcome) => {
      if (!s.aborted) settle(outcome);
    });
  }, [csrf, open.name, settle]);
  // A move resumed from the tile goes straight to its root and daemon steps.
  const started = useRef(false);
  useEffect(() => {
    if (open.kind !== "finish" || started.current) return;
    started.current = true;
    finish();
  }, [open.kind, finish]);

  // While the code waits, the companion's status says when the sign-in is
  // done; the countdown runs on the monotonic clock from the host's
  // remaining lifetime.
  const waiting = page.page === "code";
  useEffect(() => {
    if (!waiting) return;
    const controller = new AbortController();
    let polling = false;
    const timer = window.setInterval(async () => {
      setNow(performance.now());
      if (polling) return;
      polling = true;
      try {
        const next = await microsoftCompanion(
          csrf,
          { op: "status" },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        update(next);
        const s = next.sign_in;
        if (s?.connection !== open.name && s?.state !== "busy") {
          // The attempt is gone: it ended elsewhere (another tab, logout).
          if (next.connections.some((c) => c.name === open.name)) finish();
          else setPage({ page: "failed", reason: "failed" });
        } else if (s?.state === "done") finish();
        else if (s?.state === "failed" || s?.state === "busy")
          setPage({
            page: "failed",
            reason: s.state === "busy" ? "busy" : (s.reason ?? "failed"),
          });
        else if (s?.user_code)
          setPage((p) =>
            p.page === "code" && p.signIn.user_code === s.user_code
              ? p
              : { page: "code", signIn: s, sent: performance.now() },
          );
      } catch {
        /* A lost read is retried by the next tick. */
      } finally {
        polling = false;
      }
    }, 2000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [waiting, csrf, open.name, update, finish]);

  const start = () => {
    if ((open.kind !== "move" && open.kind !== "again") || !open.level || busy)
      return;
    setBusy(true);
    owned.current = true;
    const sent = performance.now();
    microsoftCompanion(
      csrf,
      { op: "signin", connection: open.name, level: open.level },
      signal(),
    )
      .then((next) => {
        update(next);
        const s = next.sign_in;
        if (s?.state === "done") finish();
        else if (s && (s.state === "waiting" || s.state === "starting"))
          setPage({ page: "code", signIn: s, sent });
        else
          setPage({
            page: "failed",
            reason:
              s?.state === "busy" ? "busy" : (s?.reason ?? ("failed" as const)),
          });
      })
      .catch((e: unknown) => {
        owned.current = false;
        setPage({
          page: "failed",
          reason: (e as { status?: number }).status === 409 ? "busy" : "failed",
        });
      })
      .finally(() => setBusy(false));
  };
  const remove = () => {
    if (open.kind !== "remove" || busy) return;
    setBusy(true);
    removeHeld(csrf, open.name, open.inCompanion, signal())
      .then(() => {
        changed();
        setPage({ page: "removed" });
      })
      .catch(() => setPage({ page: "failed", reason: "uncertain" }))
      .finally(() => setBusy(false));
  };
  const dismiss = () => {
    if (busy || page.page === "finishing") return;
    if (owned.current && page.page === "code") {
      owned.current = false;
      // The attempt this dialog began ends with it.
      // Its own signal: closing the dialog must not abort the cancel.
      void microsoftCompanion(
        csrf,
        { op: "cancel" },
        new AbortController().signal,
      ).catch(() => {});
    }
    close();
  };
  const signIn = page.page === "code" ? page.signIn : undefined;
  const remaining =
    page.page === "code" && signIn?.expires_in
      ? Math.max(
          0,
          Math.ceil((page.sent + signIn.expires_in * 1000 - now) / 1000),
        )
      : undefined;
  const failures = t.failed as Record<string, string>;
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      className="ah-overlay"
      isKeyboardDismissDisabled={busy || page.page === "finishing"}
    >
      <Modal className="ah-modal ig-dlg messaging-dialog">
        <Dialog data-testid="microsoft-protected-dialog" className="ah-dialog">
          <Heading slot="title">
            {open.kind === "remove"
              ? t.confirmRemove
              : open.kind === "again"
                ? t.signInAgain
                : t.moveTitle}
          </Heading>
          {page.page === "intro" && open.kind === "move" && (
            <>
              <p>{t.freshSignIn}</p>
              <p>{t.syncStops}</p>
              <p>{t.noFileTools}</p>
              <p>{t.priorGrant}</p>
              {!open.level && <p role="alert">{t.noLevel}</p>}
            </>
          )}
          {page.page === "intro" && open.kind === "again" && (
            <p>{t.againIntro}</p>
          )}
          {page.page === "intro" && open.kind === "remove" && (
            <p>{t.removeConfirm}</p>
          )}
          {page.page === "code" &&
            (signIn?.user_code && signIn.verification_uri ? (
              <>
                <p>{t.codeAt}</p>
                <p>
                  <a
                    href={signIn.verification_uri}
                    target="_blank"
                    rel="noreferrer noopener"
                    data-testid="microsoft-protected-uri"
                  >
                    {signIn.verification_uri}
                  </a>
                </p>
                <p>
                  <strong data-testid="microsoft-protected-code">
                    {signIn.user_code}
                  </strong>
                </p>
                {remaining !== undefined && (
                  <p>{t.expires(formatNumber(remaining))}</p>
                )}
              </>
            ) : (
              <p role="status">{t.waiting}</p>
            ))}
          {page.page === "finishing" && (
            <p role="status" data-testid="microsoft-protected-finishing">
              {t.finishing}
            </p>
          )}
          {page.page === "done" && open.kind === "again" && (
            <p role="status" data-testid="microsoft-protected-done">
              {t.againDone}
            </p>
          )}
          {page.page === "done" && open.kind !== "again" && (
            <>
              <p role="status" data-testid="microsoft-protected-done">
                {t.done}
              </p>
              <p>{t.restart}</p>
              <p>{t.priorGrant}</p>
              {page.kept.length > 0 && (
                <>
                  <p>{t.kept}</p>
                  <ul data-testid="microsoft-protected-kept">
                    {page.kept.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          {page.page === "removed" && (
            <p role="status" data-testid="microsoft-protected-removed">
              {t.removed}
            </p>
          )}
          {page.page === "failed" && (
            <p
              role="alert"
              data-testid="microsoft-protected-error"
              data-reason={page.reason}
            >
              {failures[page.reason] ?? t.failed.failed}
            </p>
          )}
          <div className="messaging-actions">
            <ControlButton
              size="page"
              data-testid="microsoft-protected-close"
              isDisabled={busy || page.page === "finishing"}
              onPress={dismiss}
            >
              {page.page === "intro" || page.page === "code"
                ? t.cancel
                : t.close}
            </ControlButton>
            {page.page === "intro" &&
              (open.kind === "move" || open.kind === "again") && (
                <ControlButton
                  size="page"
                  variant="primary"
                  data-testid="microsoft-protected-start"
                  isDisabled={busy || !open.level}
                  onPress={start}
                >
                  {t.start}
                </ControlButton>
              )}
            {page.page === "intro" && open.kind === "remove" && (
              <ControlButton
                size="page"
                variant="primary"
                data-testid="microsoft-protected-confirm"
                isDisabled={busy}
                onPress={remove}
              >
                {t.confirmRemove}
              </ControlButton>
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
