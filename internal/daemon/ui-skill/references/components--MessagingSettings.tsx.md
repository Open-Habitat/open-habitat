# components/MessagingSettings.tsx

Generated from web/src/components/MessagingSettings.tsx; do not edit.

```tsx
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Checkbox,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import {
  type MessagingApp,
  type MessagingView,
  messagingApps,
  messagingSettings,
  offeredApps,
  rememberOffered,
} from "../app/messagingSettings";
import { formatNumber, useText } from "../i18n";
import { messagingSettingsText } from "../text/messagingSettings";
import { ControlButton } from "./ControlElements";
import { QrCode } from "./DeviceLink";
import { LetterMark } from "./Integrations";
import { isImeKey } from "./ime";
import "./Integrations.css";
import "./MessagingSettings.css";

const names = { signal: "Signal", whatsapp: "WhatsApp" };
const linked = (v: MessagingView) => Boolean(v.generation);
type Page = "intro" | "pairing" | "expired" | "chats" | "disconnect" | "done";

export function MessagingSettings({ csrf }: { csrf: string }) {
  const t = useText(messagingSettingsText);
  const [views, setViews] = useState<
    Partial<Record<MessagingApp, MessagingView>>
  >({});
  // Apps seen offered before whose status cannot be read now.
  const [failed, setFailed] = useState<MessagingApp[]>([]);
  const [open, setOpen] = useState<{ app: MessagingApp; page: Page }>();
  const scope = useRef<AbortController | null>(null);
  const read = useCallback(
    (apps: readonly MessagingApp[]) => {
      const signal = scope.current?.signal;
      if (!signal || signal.aborted) return;
      void Promise.allSettled(
        apps.map((app) =>
          messagingSettings(app, csrf, { op: "status" }, signal),
        ),
      ).then((results) => {
        if (signal.aborted) return;
        const seen = offeredApps();
        const next: Partial<Record<MessagingApp, MessagingView>> = {};
        const hidden: MessagingApp[] = [];
        const lost: MessagingApp[] = [];
        results.forEach((r, i) => {
          const app = apps[i];
          if (r.status === "fulfilled") {
            const offered = r.value.state !== "disabled";
            rememberOffered(app, offered);
            if (offered) next[app] = r.value;
            else hidden.push(app);
          } else if (seen.has(app)) lost.push(app);
        });
        setViews((previous) => {
          const out = { ...previous, ...next };
          for (const app of hidden) delete out[app];
          return out;
        });
        setFailed((previous) => [
          ...previous.filter((app) => !apps.includes(app)),
          ...lost,
        ]);
      });
    },
    [csrf],
  );
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    read(messagingApps);
    return () => controller.abort();
  }, [read]);
  const dialogView =
    open &&
    (views[open.app] ??
      (failed.includes(open.app)
        ? ({ app: open.app, state: "unavailable", chats: [] } as MessagingView)
        : undefined));
  if (!Object.keys(views).length && !failed.length) return null;
  return (
    <section
      className="ig"
      data-testid="messaging-settings"
      aria-label={t.title}
    >
      <h2>{t.title}</h2>
      <div className="ig-tiles">
        {messagingApps.map((app) => {
          const v = views[app];
          const unreadable = failed.includes(app);
          if (!v && !unreadable) return null;
          const disconnect = (
            <ControlButton
              size="row"
              data-testid={`messaging-disconnect-${app}`}
              onPress={() => setOpen({ app, page: "disconnect" })}
            >
              {t.disconnect}
            </ControlButton>
          );
          return (
            <div
              className="ig-tile"
              key={app}
              data-testid={`messaging-tile-${app}`}
            >
              <LetterMark
                mark={app === "signal" ? "S" : "W"}
                tone={app === "signal" ? 0 : 1}
              />
              <div>
                <strong>{names[app]}</strong>
                <p className="ig-meta" data-testid={`messaging-state-${app}`}>
                  {unreadable || !v ? t.statusFailed : t.state[v.state]}
                </p>
              </div>
              {unreadable || !v ? (
                // Revocation must not depend on reading the status first.
                <div className="messaging-actions">
                  <ControlButton
                    size="row"
                    data-testid={`messaging-retry-${app}`}
                    onPress={() => read([app])}
                  >
                    {t.retry}
                  </ControlButton>
                  {disconnect}
                </div>
              ) : linked(v) || v.state === "unavailable" ? (
                // An unavailable device may still be restoring with no
                // chats to show; it can always be disconnected.
                <div className="messaging-actions">
                  {linked(v) && (
                    <ControlButton
                      size="row"
                      data-testid={`messaging-edit-${app}`}
                      onPress={() => setOpen({ app, page: "chats" })}
                    >
                      {t.choose}
                    </ControlButton>
                  )}
                  {disconnect}
                </div>
              ) : (
                v.state !== "runtime_unavailable" && (
                  <ControlButton
                    size="row"
                    data-testid={`messaging-connect-${app}`}
                    onPress={() => setOpen({ app, page: "intro" })}
                  >
                    {v.state === "relink_required" ||
                    v.state === "conflicting_session"
                      ? t.relink
                      : t.connect}
                  </ControlButton>
                )
              )}
            </div>
          );
        })}
      </div>
      {open && dialogView && (
        <MessagingDialog
          key={open.app}
          initial={dialogView}
          initialPage={open.page}
          csrf={csrf}
          close={() => setOpen(undefined)}
          update={({ pairing: _pairing, ...next }) => {
            rememberOffered(next.app, next.state !== "disabled");
            setFailed((previous) => previous.filter((a) => a !== next.app));
            setViews((previous) => ({ ...previous, [next.app]: next }));
          }}
        />
      )}
    </section>
  );
}

function MessagingDialog({
  initial,
  initialPage,
  csrf,
  close,
  update,
}: {
  initial: MessagingView;
  initialPage: Page;
  csrf: string;
  close: () => void;
  update: (view: MessagingView) => void;
}) {
  const t = useText(messagingSettingsText);
  const [page, setPage] = useState(initialPage);
  const [view, setView] = useState(initial);
  const [picks, setPicks] = useState(() => selected(initial));
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  // The countdown runs on the monotonic clock from the server's remaining
  // lifetime, so a skewed or changed wall clock cannot shorten or extend it.
  const [now, setNow] = useState(() => performance.now());
  const deadline = useRef(0);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!busy) closeButton.current?.focus();
  }, [busy]);
  const scope = useRef<AbortController | null>(null);
  const work = useRef(false);
  const revision = useRef(0);
  const owned = useRef(false);
  const publish = useRef(update);
  publish.current = update;
  const { app, pairing } = view;
  useEffect(() => {
    const controller = new AbortController();
    scope.current = controller;
    return () => controller.abort();
  }, []);

  const code = useRef("");
  // sent is when the request left: the lifetime was counted on the host
  // after that, so anchoring there never extends it, and a repeat of the
  // same code can only shorten what was shown.
  const accept = useCallback(
    (next: MessagingView, sent?: number, keepChatOrder = false) => {
      const at = performance.now();
      if (next.pairing) {
        const until = (sent ?? at) + next.pairing.expires_in * 1000;
        deadline.current =
          next.pairing.uri === code.current
            ? Math.min(deadline.current, until)
            : until;
        code.current = next.pairing.uri;
      }
      setView((previous) =>
        keepChatOrder
          ? {
              ...next,
              chats: keepPickerOrder(previous.chats, next.chats),
            }
          : next,
      );
      publish.current(next);
      setNow(at);
    },
    [],
  );
  const choices = useCallback((next: MessagingView) => {
    owned.current = false;
    setPicks(selected(next));
    setPage("chats");
  }, []);
  const leave = useRef(close);
  leave.current = close;
  useEffect(() => {
    // Chats and picks may have changed since the tile was read (another tab,
    // a new message): choose from the companion's current list.
    if (initialPage !== "chats") return;
    const controller = new AbortController();
    work.current = true;
    setBusy(true);
    messagingSettings(app, csrf, { op: "status" }, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        accept(next);
        if (linked(next)) choices(next);
        else leave.current();
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        work.current = false;
        setBusy(false);
      });
    return () => controller.abort();
  }, [initialPage, app, csrf, accept, choices]);
  useEffect(() => {
    if (page !== "chats" || app !== "signal") return;
    const controller = new AbortController();
    let polling = false;
    const until = performance.now() + 45_000;
    const timer = window.setInterval(async () => {
      if (performance.now() >= until) {
        window.clearInterval(timer);
        return;
      }
      if (polling || work.current || document.hidden) return;
      polling = true;
      const sent = revision.current;
      try {
        const next = await messagingSettings(
          app,
          csrf,
          { op: "status" },
          controller.signal,
        );
        if (
          controller.signal.aborted ||
          work.current ||
          sent !== revision.current ||
          next.generation !== view.generation
        )
          return;
        // Refresh labels and add new rows without moving existing targets or
        // silently changing the draft. The same generation guards Save.
        accept(next, undefined, true);
      } catch {
        // A background read failure leaves the last known list and draft intact.
      } finally {
        polling = false;
      }
    }, 3000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [page, app, csrf, view.generation, accept]);
  useEffect(() => {
    if (page !== "pairing") return;
    const controller = new AbortController();
    let polling = false;
    const timer = window.setInterval(async () => {
      setNow(performance.now());
      if (polling || work.current) return;
      polling = true;
      const sent = revision.current;
      const started = performance.now();
      try {
        const next = await messagingSettings(
          app,
          csrf,
          { op: "pairing" },
          controller.signal,
        );
        if (controller.signal.aborted || sent !== revision.current) return;
        accept(next, started);
        setError(false);
        if (linked(next)) choices(next);
        else if (next.state !== "linking") {
          owned.current = false;
          setPage("expired");
        }
      } catch {
        if (!controller.signal.aborted && sent === revision.current) {
          setView((v) => ({ ...v, pairing: undefined }));
          setError(true);
        }
      } finally {
        polling = false;
      }
    }, 1000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [app, csrf, page, accept, choices]);

  function run(
    action: Parameters<typeof messagingSettings>[2],
    done: (next: MessagingView) => void,
  ) {
    const signal = scope.current?.signal;
    if (!signal || signal.aborted || work.current) return;
    work.current = true;
    revision.current++;
    setBusy(true);
    setError(false);
    setView((v) => ({ ...v, pairing: undefined }));
    void (async () => {
      try {
        const started = performance.now();
        const next = await messagingSettings(app, csrf, action, signal);
        if (signal.aborted) return;
        accept(next, started);
        done(next);
      } catch {
        if (signal.aborted) return;
        setError(true);
        if (action.op === "cancel") {
          owned.current = false;
          setPage("done");
          return;
        }
        // Never retry a write with an uncertain outcome. Read back the policy.
        try {
          const next = await messagingSettings(
            app,
            csrf,
            { op: "status" },
            signal,
          );
          if (signal.aborted) return;
          accept(next);
          if (linked(next) && page !== "disconnect") choices(next);
          else if (
            next.state === "unlinked" &&
            (page === "chats" || page === "disconnect")
          )
            // Only a read-back that positively shows no device ends here;
            // a device still restoring or a stand-in companion does not.
            setPage("done");
        } catch {
          /* Leave the failure visible. */
        }
      } finally {
        work.current = false;
        if (!signal.aborted) setBusy(false);
      }
    })();
  }
  const start = () => {
    owned.current = true;
    run({ op: "link" }, (next) => {
      if (linked(next)) choices(next);
      else setPage(next.state === "linking" ? "pairing" : "expired");
    });
  };
  const dismiss = () => {
    if (work.current) return;
    if (owned.current)
      run({ op: "cancel" }, (next) => {
        owned.current = false;
        if (linked(next)) choices(next);
        else setPage("done");
      });
    else close();
  };
  const remaining = pairing
    ? Math.max(0, Math.ceil((deadline.current - now) / 1000))
    : undefined;
  const expired = page === "expired" || remaining === 0;
  const query = chatSearchKey(search.trim());
  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      className="ah-overlay"
      isKeyboardDismissDisabled={busy}
    >
      <Modal className="ah-modal ig-dlg messaging-dialog">
        <Dialog data-testid="messaging-dialog" className="ah-dialog">
          <Heading slot="title">{names[app]}</Heading>
          {page === "intro" && (
            <>
              <p>{t.unofficial}</p>
              <p>{t.delegation}</p>
              <p>{t.history}</p>
            </>
          )}
          {(page === "pairing" || page === "expired") && (
            <>
              <p>{app === "signal" ? t.signalPath : t.whatsappPath}</p>
              <p>{t.device}</p>
              <p>{t.secondScreen}</p>
              {pairing && !expired && !busy && <QrCode value={pairing.uri} />}
              <p data-testid="messaging-expiry">
                {expired
                  ? t.expired
                  : remaining === undefined
                    ? t.waiting
                    : t.expires(formatNumber(remaining))}
              </p>
            </>
          )}
          {page === "chats" && (
            <>
              <p>{t.delegation}</p>
              <p>{t.history}</p>
              <p>{app === "signal" ? t.signalChats : t.noChats}</p>
              <input
                type="search"
                aria-label={t.searchChats}
                placeholder={t.searchChats}
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Escape") return;
                  if (isImeKey(event)) event.stopPropagation();
                  else if (search) {
                    event.preventDefault();
                    event.stopPropagation();
                    setSearch("");
                  }
                }}
              />
              <fieldset aria-label={t.choose} className="messaging-chat-list">
                {view.chats
                  .filter((chat) => chatSearchKey(chat.label).includes(query))
                  .map((chat) => (
                    <Checkbox
                      key={chat.id}
                      data-testid={`messaging-chat-${chat.id}`}
                      className="messaging-chat"
                      isDisabled={
                        busy ||
                        chat.group ||
                        (view.state === "unavailable" && !chat.selected)
                      }
                      isSelected={picks.includes(chat.id)}
                      onChange={(checked) =>
                        setPicks((p) =>
                          checked
                            ? [...p, chat.id]
                            : p.filter((id) => id !== chat.id),
                        )
                      }
                    >
                      <span aria-hidden="true" className="messaging-chat-check">
                        {picks.includes(chat.id) ? "✓" : ""}
                      </span>
                      <span>
                        {chat.label}
                        {chat.group && <small>{t.group}</small>}
                      </span>
                    </Checkbox>
                  ))}
              </fieldset>
            </>
          )}
          {page === "disconnect" && <p>{t.confirm}</p>}
          {(page === "done" || page === "disconnect" || page === "expired") && (
            <p>{t.removeOnPhone}</p>
          )}
          {error && <p role="alert">{t.failed}</p>}
          <div className="messaging-actions">
            <ControlButton
              size="page"
              autoFocus
              ref={closeButton}
              data-testid="messaging-close"
              isDisabled={busy}
              onPress={dismiss}
            >
              {page === "done" ? t.close : t.cancel}
            </ControlButton>
            {page === "intro" && (
              <ControlButton
                size="page"
                variant="primary"
                data-testid="messaging-start"
                isDisabled={busy}
                onPress={start}
              >
                {t.qr}
              </ControlButton>
            )}
            {(page === "pairing" || page === "expired") && (
              <ControlButton
                size="page"
                data-testid="messaging-refresh"
                isDisabled={busy}
                onPress={start}
              >
                {t.refresh}
              </ControlButton>
            )}
            {page === "chats" && (
              <ControlButton
                size="page"
                variant="primary"
                data-testid="messaging-save"
                isDisabled={busy || !view.generation}
                onPress={() => {
                  if (view.generation)
                    run(
                      {
                        op: "select",
                        selection: {
                          generation: view.generation,
                          chats: picks,
                        },
                      },
                      close,
                    );
                }}
              >
                {t.save}
              </ControlButton>
            )}
            {page === "disconnect" && (
              <ControlButton
                size="page"
                variant="danger"
                data-testid="messaging-confirm-disconnect"
                isDisabled={busy}
                onPress={() => run({ op: "disconnect" }, () => setPage("done"))}
              >
                {t.disconnect}
              </ControlButton>
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function keepPickerOrder(
  previous: MessagingView["chats"],
  next: MessagingView["chats"],
) {
  const remaining = new Map(next.map((chat) => [chat.id, chat]));
  const ordered: MessagingView["chats"] = [];
  for (const chat of previous) {
    const updated = remaining.get(chat.id);
    if (updated) {
      ordered.push(updated);
      remaining.delete(chat.id);
    }
  }
  return [...ordered, ...remaining.values()];
}

function chatSearchKey(value: string) {
  return value.normalize("NFC").toLowerCase();
}

function selected(view: MessagingView) {
  return view.chats
    .filter((chat) => chat.selected && !chat.group)
    .map((chat) => chat.id);
}

```
