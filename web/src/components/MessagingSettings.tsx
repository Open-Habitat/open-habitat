import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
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
} from "../app/messagingSettings";
import { formatNumber, useText } from "../i18n";
import { messagingSettingsText } from "../text/messagingSettings";
import { QrCode } from "./DeviceLink";
import { LetterMark } from "./Integrations";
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
  const [open, setOpen] = useState<{ app: MessagingApp; page: Page }>();
  useEffect(() => {
    const request = new AbortController();
    void Promise.allSettled(
      messagingApps.map((app) =>
        messagingSettings(app, csrf, { op: "status" }, request.signal),
      ),
    ).then((results) => {
      if (request.signal.aborted) return;
      setViews(
        Object.fromEntries(
          results.flatMap((r) =>
            r.status === "fulfilled" && r.value.state !== "runtime_unavailable"
              ? [[r.value.app, r.value]]
              : [],
          ),
        ),
      );
    });
    return () => request.abort();
  }, [csrf]);
  const view = open && views[open.app];
  if (!Object.keys(views).length) return null;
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
          if (!v) return null;
          return (
            <div className="ig-tile" key={app}>
              <LetterMark
                mark={app === "signal" ? "S" : "W"}
                tone={app === "signal" ? 0 : 1}
              />
              <div>
                <strong>{names[app]}</strong>
                <p className="ig-meta">{t.state[v.state]}</p>
              </div>
              {linked(v) ? (
                <div className="ig-actions">
                  <Button
                    className="ah-btn"
                    data-testid={`messaging-edit-${app}`}
                    onPress={() => setOpen({ app, page: "chats" })}
                  >
                    {t.choose}
                  </Button>
                  <Button
                    className="ah-btn"
                    data-testid={`messaging-disconnect-${app}`}
                    onPress={() => setOpen({ app, page: "disconnect" })}
                  >
                    {t.disconnect}
                  </Button>
                </div>
              ) : (
                v.state !== "runtime_unavailable" &&
                v.state !== "unavailable" && (
                  <Button
                    className="ah-btn"
                    data-testid={`messaging-connect-${app}`}
                    onPress={() => setOpen({ app, page: "intro" })}
                  >
                    {v.state === "relink_required" ||
                    v.state === "conflicting_session"
                      ? t.relink
                      : t.connect}
                  </Button>
                )
              )}
            </div>
          );
        })}
      </div>
      {open && view && (
        <MessagingDialog
          key={open.app}
          initial={view}
          initialPage={open.page}
          csrf={csrf}
          close={() => setOpen(undefined)}
          update={({ pairing: _pairing, ...next }) =>
            setViews((previous) => ({ ...previous, [next.app]: next }))
          }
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now);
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

  const accept = useCallback((next: MessagingView) => {
    setView(next);
    publish.current(next);
    setNow(Date.now());
  }, []);
  const choices = useCallback((next: MessagingView) => {
    owned.current = false;
    setPicks(selected(next));
    setPage("chats");
  }, []);
  useEffect(() => {
    if (page !== "pairing") return;
    const controller = new AbortController();
    let polling = false;
    const timer = window.setInterval(async () => {
      setNow(Date.now());
      if (polling || work.current) return;
      polling = true;
      const sent = revision.current;
      try {
        const next = await messagingSettings(
          app,
          csrf,
          { op: "pairing" },
          controller.signal,
        );
        if (controller.signal.aborted || sent !== revision.current) return;
        accept(next);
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
        const next = await messagingSettings(app, csrf, action, signal);
        if (signal.aborted) return;
        accept(next);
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
          else if (!linked(next) && (page === "chats" || page === "disconnect"))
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
    ? Math.max(0, Math.ceil((Date.parse(pairing.expires_at) - now) / 1000))
    : undefined;
  const expired = page === "expired" || remaining === 0;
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
              <p>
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
              <p>{t.noChats}</p>
              <fieldset aria-label={t.choose} className="messaging-chat-list">
                {view.chats.map((chat) => (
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
          <div className="ig-actions">
            <Button
              className="ah-btn"
              autoFocus
              ref={closeButton}
              data-testid="messaging-close"
              isDisabled={busy}
              onPress={dismiss}
            >
              {page === "done" ? t.close : t.cancel}
            </Button>
            {page === "intro" && (
              <Button
                className="ah-btn primary"
                data-testid="messaging-start"
                isDisabled={busy}
                onPress={start}
              >
                {t.qr}
              </Button>
            )}
            {(page === "pairing" || page === "expired") && (
              <Button
                className="ah-btn"
                data-testid="messaging-refresh"
                isDisabled={busy}
                onPress={start}
              >
                {t.refresh}
              </Button>
            )}
            {page === "chats" && (
              <Button
                className="ah-btn primary"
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
              </Button>
            )}
            {page === "disconnect" && (
              <Button
                className="ah-btn danger"
                data-testid="messaging-confirm-disconnect"
                isDisabled={busy}
                onPress={() => run({ op: "disconnect" }, () => setPage("done"))}
              >
                {t.disconnect}
              </Button>
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function selected(view: MessagingView) {
  return view.chats
    .filter((chat) => chat.selected && !chat.group)
    .map((chat) => chat.id);
}
