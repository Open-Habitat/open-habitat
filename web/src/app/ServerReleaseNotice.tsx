import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { ControlButton, ExternalLink } from "../components/ControlElements";
import { ServiceFailureRow } from "../components/ServiceFailureRow";
import type { StatusItem } from "../components/StatusBell";
import { formatDate, useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { serverReleaseText } from "../text/serverRelease";
import { useExperimentalFeature } from "./accountPreferences";
import {
  checkServerRelease,
  type PublishedRelease,
  type ReleaseCheck,
  type ReleaseQuiet,
  readReleaseQuiet,
  releaseLinks,
  tomorrow,
  writeReleaseQuiet,
} from "./serverRelease";
import "./ServerReleaseNotice.css";

const date = (value: string | number) =>
  formatDate(new Date(value), { dateStyle: "medium" });
const dateTime = (value: string) =>
  formatDate(new Date(value), { dateStyle: "medium", timeStyle: "short" });

type View = {
  item?: StatusItem;
  message: string;
  failed: boolean;
  checked?: string;
  quiet?: string;
  error?: string;
  loading: boolean;
  refresh: () => void;
  details?: () => void;
  restore?: () => void;
};

const Notice = createContext<View | undefined>(undefined);

export function useServerReleaseItem() {
  return useContext(Notice)?.item;
}

export function ServerReleaseProvider({
  identity,
  administrator,
  version,
  children,
}: {
  identity?: string;
  administrator: boolean;
  version?: string;
  children: ReactNode;
}) {
  const enabled = useExperimentalFeature("server-update-bell");
  // The provider stays in place even when the experiment changes, so enabling
  // the bell or losing the role never remounts the app (including the composer).
  const active = administrator && enabled ? identity : undefined;
  const t = useText(serverReleaseText);
  const [generation, setGeneration] = useState(0);
  const [response, setResponse] = useState<{
    owner: string;
    check: ReleaseCheck | "denied";
  }>();
  const check =
    active && response?.owner === active ? response.check : undefined;
  const [expired, setExpired] = useState(false);
  const [view, setView] = useState<"details" | "prepare">();
  const [saveError, setSaveError] = useState(false);
  const [, updateClock] = useState(0);
  const release =
    check && typeof check === "object" && check.status === "newer"
      ? check.release
      : undefined;
  const checkedAt =
    check && typeof check === "object" && "checked_at" in check
      ? check.checked_at
      : undefined;
  const mark =
    active && release ? readReleaseQuiet(active, release.tag) : undefined;
  const snoozed = typeof mark === "number" && mark > Date.now();
  const quiet =
    mark === "dismissed"
      ? t.hidden
      : snoozed
        ? t.snoozed(date(mark))
        : undefined;

  const refresh = useCallback(() => {
    setResponse(undefined);
    setView(undefined);
    setSaveError(false);
    setGeneration((n) => n + 1);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: A manual recheck or a due reminder restarts the abortable read.
  useEffect(() => {
    setView(undefined);
    setResponse(undefined);
    setExpired(false);
    setSaveError(false);
    if (!active) return;
    const controller = new AbortController();
    const { signal } = controller;
    let expires: ReturnType<typeof setTimeout>;
    void checkServerRelease(signal).then(
      (result) => {
        if (signal.aborted) return;
        setResponse({ owner: active, check: result });
        if (typeof result === "object" && "checked_at" in result) {
          // Retire old display data without starting a background poll.
          expires = setTimeout(() => setExpired(true), 60 * 60 * 1000);
        }
      },
      () => {
        if (!signal.aborted)
          setResponse({
            owner: active,
            check: { schema_version: 1, status: "unavailable" },
          });
      },
    );
    return () => {
      clearTimeout(expires);
      controller.abort();
    };
  }, [active, generation]);

  // A snooze schedules one new comparison when it ends, not a periodic
  // poll. An open tab must not make an old release ring again unverified.
  useEffect(() => {
    if (!active || !release) return;
    let wake: ReturnType<typeof setTimeout>;
    const wasSnoozed = typeof mark === "number" && mark > Date.now();
    const read = () => {
      clearTimeout(wake);
      const at = readReleaseQuiet(active, release.tag);
      if (typeof at === "number") {
        const remaining = at - Date.now();
        if (remaining > 0) {
          wake = setTimeout(read, Math.min(26 * 60 * 60 * 1000, remaining));
        } else if (wasSnoozed && at === mark) {
          refresh();
          return;
        }
      }
      updateClock((n) => n + 1);
    };
    if (wasSnoozed) read();
    window.addEventListener("storage", read);
    window.addEventListener("focus", read);
    window.addEventListener("pageshow", read);
    document.addEventListener("visibilitychange", read);
    return () => {
      clearTimeout(wake);
      window.removeEventListener("storage", read);
      window.removeEventListener("focus", read);
      window.removeEventListener("pageshow", read);
      document.removeEventListener("visibilitychange", read);
    };
  }, [active, mark, refresh, release]);

  const change = (next: ReleaseQuiet | undefined) => {
    if (!active || !release) return false;
    const saved = writeReleaseQuiet(active, release.tag, next);
    setSaveError(!saved);
    updateClock((n) => n + 1);
    return saved;
  };
  const details = () => setView("details");
  const status = typeof check === "object" ? check.status : check;
  const message = expired
    ? t.expired
    : release
      ? t.newer(release.tag)
      : status === "unknown_version"
        ? t.unknown
        : status === "no_newer"
          ? t.current
          : status === "unavailable"
            ? t.unavailable
            : t.loading;
  const checked = checkedAt ? t.checked(dateTime(checkedAt)) : undefined;
  const item: StatusItem | undefined =
    release && !expired && !quiet
      ? {
          key: `server-release:${release.tag}`,
          data: { notice: "server-release" },
          tone: "info",
          icon: "server",
          group: "server",
          short: t.title,
          title: t.newer(release.tag),
          meta: [
            version ? t.runningVersion(version) : undefined,
            release.prerelease ? t.prerelease : t.release,
          ]
            .filter(Boolean)
            .join(factSeparator()),
          body: saveError ? t.saveError : t.bellBody,
          actions: [
            {
              label: t.details,
              testId: "server-release-details",
              primary: true,
              onPress: details,
            },
            {
              label: t.later,
              testId: "server-release-snooze",
              icon: "clock",
              keepOpen: true,
              onPress: () => change(tomorrow(Date.now())),
            },
          ],
        }
      : undefined;
  return (
    <Notice.Provider
      value={
        !active || check === "denied"
          ? undefined
          : {
              item,
              message,
              failed:
                expired ||
                status === "unknown_version" ||
                status === "unavailable",
              checked,
              quiet,
              error: saveError ? t.saveError : undefined,
              loading: !check,
              refresh,
              details: release && !expired ? details : undefined,
              restore: quiet ? () => change(undefined) : undefined,
            }
      }
    >
      {children}
      {release && !expired && view && (
        <ReleaseDialog
          release={release}
          checked={checked}
          version={version}
          view={view}
          mayDismiss={mark !== "dismissed"}
          saveError={saveError}
          onDismiss={() => change("dismissed")}
          onPrepare={() => setView("prepare")}
          onBack={details}
          onClose={() => setView(undefined)}
        />
      )}
    </Notice.Provider>
  );
}

export function ServerReleaseRow() {
  const notice = useContext(Notice);
  const t = useText(serverReleaseText);
  if (!notice) return null;
  return (
    <div
      className="s-row"
      data-testid="server-release-row"
      data-settings-row="server-release"
    >
      <div className="s-lbl">
        <strong>{t.update}</strong>
        {notice.failed ? (
          <ServiceFailureRow
            status="info"
            announce="status"
            message={notice.message}
          />
        ) : (
          <span className="s-desc" aria-live="polite">
            {notice.message}
          </span>
        )}
        {notice.checked && <span className="s-desc">{notice.checked}</span>}
        {notice.quiet && <span className="s-desc">{notice.quiet}</span>}
        {notice.error && (
          <span role="alert" className="s-desc">
            {notice.error}
          </span>
        )}
      </div>
      <div className="s-val ah-release-actions">
        {notice.details && (
          <ControlButton
            size="row"
            onPress={notice.details}
            data-testid="server-release-admin-details"
          >
            {t.details}
          </ControlButton>
        )}
        {notice.restore && (
          <ControlButton
            size="row"
            onPress={notice.restore}
            data-testid="server-release-restore"
          >
            {t.restore}
          </ControlButton>
        )}
        <ControlButton
          size="row"
          isDisabled={notice.loading}
          onPress={notice.refresh}
          data-testid="server-release-retry"
        >
          {t.retry}
        </ControlButton>
      </div>
    </div>
  );
}

function ReleaseDialog({
  release,
  checked,
  version,
  view,
  mayDismiss,
  saveError,
  onDismiss,
  onPrepare,
  onBack,
  onClose,
}: {
  release: PublishedRelease;
  checked?: string;
  version?: string;
  view: "details" | "prepare";
  mayDismiss: boolean;
  saveError: boolean;
  onDismiss: () => boolean;
  onPrepare: () => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const t = useText(serverReleaseText);
  const links = releaseLinks(release);
  const heading = useRef<HTMLHeadingElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Moving between details and advice removes the button that held focus.
  useEffect(() => {
    heading.current?.focus();
  }, [view]);
  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      className="ah-overlay"
    >
      <Modal className="ah-modal">
        <Dialog
          className="ah-dialog ah-release-dialog"
          data-testid="server-release-dialog"
        >
          <Heading slot="title" ref={heading} tabIndex={-1}>
            {view === "details" ? t.title : t.adviceTitle}
          </Heading>
          <p>
            {t.newer(release.tag)}{" "}
            {release.prerelease ? t.prerelease : t.release}
            {factSeparator()}
            {date(release.published_at)}
          </p>
          {version && (
            <p>
              {t.running}
              {factSeparator()}
              <code>{version}</code>
            </p>
          )}
          <p>{t.predecessor}</p>
          <p>{t.preflight}</p>
          {view === "details" ? (
            <>
              <ReleaseLink href={links.notes}>{t.releaseNotes}</ReleaseLink>
              {checked && <p className="s-desc">{checked}</p>}
              {!mayDismiss && <p role="status">{t.hidden}</p>}
              {saveError && <p role="alert">{t.saveError}</p>}
              <div className="ah-release-actions">
                <ControlButton
                  size="row"
                  variant="primary"
                  onPress={onPrepare}
                  data-testid="server-release-prepare"
                >
                  {t.prepare}
                </ControlButton>
                {mayDismiss && (
                  <ControlButton
                    size="row"
                    onPress={({ target }) => {
                      // Hand off focus before Hide unmounts. Escape can arrive
                      // before the focus trap recovers on the next frame.
                      if (
                        onDismiss() &&
                        target.ownerDocument.activeElement === target
                      ) {
                        closeButton.current?.focus();
                      }
                    }}
                    data-testid="server-release-dismiss"
                  >
                    {t.dismiss}
                  </ControlButton>
                )}
                <ControlButton ref={closeButton} size="row" onPress={onClose}>
                  {t.close}
                </ControlButton>
              </div>
            </>
          ) : (
            <>
              <p>{t.advice}</p>
              <p>{t.advisoryOnly}</p>
              <ReleaseLink href={links.upgrade}>{t.instructions}</ReleaseLink>
              <PreparationQuestions />
              <div className="ah-release-actions">
                <ControlButton
                  size="row"
                  onPress={onBack}
                  data-testid="server-release-advice-back"
                >
                  {t.back}
                </ControlButton>
                <ControlButton size="row" onPress={onClose}>
                  {t.close}
                </ControlButton>
              </div>
            </>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function PreparationQuestions() {
  const t = useText(serverReleaseText);
  const [question, setQuestion] = useState<"notice" | "unreachable">();
  return (
    <>
      <div className="ah-release-actions">
        <ControlButton
          size="row"
          aria-pressed={question === "notice"}
          onPress={() =>
            setQuestion(question === "notice" ? undefined : "notice")
          }
          data-testid="server-release-ask-notice"
        >
          {t.askNotice}
        </ControlButton>
        <ControlButton
          size="row"
          aria-pressed={question === "unreachable"}
          onPress={() =>
            setQuestion(question === "unreachable" ? undefined : "unreachable")
          }
          data-testid="server-release-ask-unreachable"
        >
          {t.askUnreachable}
        </ControlButton>
      </div>
      <div aria-live="polite">
        {question === "notice" && (
          <p data-testid="server-release-answer-notice">{t.answerNotice}</p>
        )}
        {question === "unreachable" && (
          <p data-testid="server-release-answer-unreachable">
            {t.answerUnreachable}
          </p>
        )}
      </div>
    </>
  );
}

function ReleaseLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <ExternalLink
      className="ah-release-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
    >
      {children}
    </ExternalLink>
  );
}
