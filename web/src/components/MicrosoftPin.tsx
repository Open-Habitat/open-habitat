import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
  ProgressBar,
} from "react-aria-components";
import { Link } from "react-router";
import { Refused, syncedTime } from "../app/integrations";
import {
  type PinArchives,
  type PinIssue,
  type PinOffer,
  type PinPage,
  type PinStatus,
  readPin,
  type StopMode,
  writePin,
} from "../app/microsoftPin";
import { settingsHref } from "../app/settingsRoute";
import { formatNumber, useText } from "../i18n";
import { colon, factSeparator, sentences } from "../i18n/facts";
import { microsoftPinText } from "../text/microsoftPin";
import { ControlButton, controlClassName } from "./ControlElements";
import { formatOfferSize as bytes } from "./FileOffer";
import { Icon } from "./Icon";
import { RadioGroup } from "./Primitives";
import { ServiceFailureRow } from "./ServiceFailureRow";
import "./MicrosoftPin.css";

type PinDialogIntent =
  | { kind: "add" | "archives" }
  | ((
      | { kind: "stop"; mode?: StopMode }
      | { kind: "archive" | "resume" | "check" }
    ) & {
      transaction: string;
      destination?: string;
      folder?: string;
    });
type Words = typeof microsoftPinText.fi;

function pinError(error: unknown): PinIssue {
  if (error instanceof Refused) {
    switch (error.code) {
      case "pin_uncertain":
        return "uncertain";
      case "pin_changed":
        return "changed";
      case "pin_connection":
        return "connection";
      case "pin_space":
        return "space";
      case "pin_pending":
        return "pending";
      case "pin_retry":
        return "retry";
    }
  }
  return "attention";
}

function pinRecoveryAction(
  issue: PinIssue,
  words: Words,
  onSignInAgain?: () => void,
): ReactNode {
  if (issue === "space")
    return (
      <Link
        to={settingsHref("tila")}
        className={controlClassName({
          size: "row",
          variant: "quiet",
          text: true,
        })}
        data-explain="microsoft-pin-storage"
      >
        {words.openStorage}
      </Link>
    );
  if (issue === "connection" && onSignInAgain)
    return (
      <ControlButton
        size="row"
        variant="quiet"
        data-explain="microsoft-pin-reauth"
        onPress={onSignInAgain}
      >
        {words.signInAgain}
      </ControlButton>
    );
  return null;
}

function PinFailure({
  issue,
  words,
  detail,
  action,
  retrying = false,
}: {
  issue: PinIssue;
  words: Words;
  detail?: PinIssue;
  action?: ReactNode;
  retrying?: boolean;
}) {
  return (
    <ServiceFailureRow
      announce="status"
      status={
        issue === "uncertain" ? "uncertain" : retrying ? "handling" : "waiting"
      }
      message={retrying ? words.retrying : words.faults[issue]}
      detail={detail && words.faults[detail]}
      action={action}
    />
  );
}

function pinState(words: Words, view?: PinStatus): string {
  if (!view) return words.loading;
  if (view.phase === "published") {
    return view.last_pass &&
      view.last_pass === view.observed_at &&
      view.pending === 0 &&
      view.separate === 0 &&
      !view.historical &&
      !view.issue &&
      !view.uncertain
      ? words.current
      : words.published;
  }
  if (
    view.phase === "stopping" &&
    !view.retrying &&
    (view.issue || view.checking)
  )
    return words.stopPaused;
  return words[view.phase];
}

export function MicrosoftPin({
  account,
  csrf,
  canAdd,
  paused = false,
  onSignInAgain,
}: {
  account: string;
  csrf: string;
  /** A site rule has paused folder sync: only its state is shown. */
  paused?: boolean;
  canAdd: boolean;
  onSignInAgain?: () => void;
}) {
  const words = useText(microsoftPinText);
  const [view, setView] = useState<PinStatus>();
  const [readError, setReadError] = useState<PinIssue>();
  const [readAgain, setReadAgain] = useState(0);
  const [recovery, setRecovery] = useState<string>();
  const [dialog, setDialog] = useState<PinDialogIntent>();
  const refresh = () => setReadAgain((n) => n + 1);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh cancels the old read and starts a fresh one.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let next: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let delay = 15_000;
      try {
        const status = await readPin(account, signal);
        if (signal.aborted) return;
        setView(status);
        setReadError(undefined);
        if (
          ["copying", "published", "stopping", "waiting"].includes(status.phase)
        )
          delay = 2500;
      } catch (error) {
        if (signal.aborted) return;
        setReadError(pinError(error));
      }
      next = setTimeout(poll, delay);
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(next);
    };
  }, [account, readAgain]);

  const issue = paused
    ? undefined
    : (readError ?? (view?.uncertain ? "uncertain" : view?.issue));
  const retrying = !readError && issue === "retry" && !!view?.retrying;
  const last = view?.last_pass ? syncedTime(view.last_pass) : undefined;
  const observed =
    view?.observed_at && view.observed_at !== view.last_pass
      ? syncedTime(view.observed_at)
      : undefined;
  const active = view?.phase === "published" || view?.phase === "stopping";
  const progress = view?.copy;
  const percent = progress?.total
    ? Math.min(100, (100 * progress.staged) / progress.total)
    : undefined;
  const copyCount = progress?.total
    ? words.copyCount(
        formatNumber(progress.staged),
        formatNumber(progress.total),
      )
    : undefined;
  if (paused && (!view || view.phase === "none")) return null;
  return (
    <div
      className="ig-svc ig-pin"
      data-testid="microsoft-pin"
      data-explain="microsoft-pin"
    >
      <span className="ig-ic sm">
        <Icon name="folder" />
      </span>
      <div className="ig-pin-main">
        <span className="ig-rn">{words.row}</span>
        {view?.folder && <span className="ig-pin-path">{view.folder}</span>}
        <span
          className="ig-meta"
          role="status"
          data-testid="microsoft-pin-status"
        >
          {paused ? words.pausedByRule : !readError && pinState(words, view)}
        </span>
        {view?.destination && (
          <code className="ig-meta ig-pin-path">{view.destination}</code>
        )}
        {!readError && !paused && view?.phase === "copying" && (
          <>
            <ProgressBar
              className="ig-bar ig-pin-progress"
              aria-label={words.copying}
              aria-valuetext={copyCount}
              isIndeterminate={percent === undefined}
              value={percent}
            >
              <span
                style={
                  percent === undefined ? undefined : { width: `${percent}%` }
                }
              />
            </ProgressBar>
            {copyCount && <span className="ig-meta">{copyCount}</span>}
          </>
        )}
        {!readError && active && (
          <div className="ig-meta">
            {last && view?.last_pass && (
              <time dateTime={view.last_pass}>{words.lastPass(last)}</time>
            )}
            {observed && view?.observed_at && (
              <div>
                <time dateTime={view.observed_at}>
                  {words.observed(observed)}
                </time>
              </div>
            )}
            {view?.pending === undefined || view?.separate === undefined ? (
              <div>{words.countsUnknown}</div>
            ) : (
              <>
                <div>{words.pending(formatNumber(view.pending))}</div>
                <div>{words.separate(formatNumber(view.separate))}</div>
                <PinDetails view={view} words={words} />
              </>
            )}
          </div>
        )}
        {!readError && view?.checking ? (
          <ServiceFailureRow
            status="handling"
            announce="status"
            message={words.checkingWrite}
          />
        ) : (
          issue && (
            <PinFailure
              issue={issue}
              words={words}
              retrying={retrying}
              detail={
                issue === "uncertain" && view?.issue !== issue
                  ? view?.issue
                  : undefined
              }
              action={
                readError ? (
                  <ControlButton
                    size="row"
                    variant="quiet"
                    onPress={refresh}
                    data-explain="microsoft-pin"
                  >
                    {words.retry}
                  </ControlButton>
                ) : view?.can_check && view.transaction ? (
                  <ControlButton
                    size="row"
                    variant="quiet"
                    data-explain="microsoft-pin-check"
                    onPress={() => {
                      if (view.transaction)
                        setDialog({
                          kind: "check",
                          transaction: view.transaction,
                          folder: view.folder,
                        });
                    }}
                  >
                    {words.checkWrite}
                  </ControlButton>
                ) : (
                  pinRecoveryAction(issue, words, onSignInAgain)
                )
              }
            />
          )
        )}
        {recovery && (
          <p className="ig-meta">
            {words.archived}
            {colon()}
            <code className="ig-pin-path">{recovery}</code>
          </p>
        )}
      </div>
      <div className="ig-pin-actions">
        {!readError && !paused && (
          <>
            {view?.phase === "none" && canAdd && (
              <ControlButton
                size="row"
                variant="secondary"
                onPress={() => setDialog({ kind: "add" })}
                data-explain="microsoft-pin"
              >
                {words.add}
              </ControlButton>
            )}
            {view?.phase === "waiting" && view.transaction && (
              <ControlButton
                size="row"
                variant="secondary"
                data-explain="microsoft-pin-resume"
                onPress={() => {
                  if (view.transaction)
                    setDialog({
                      kind: "resume",
                      transaction: view.transaction,
                      destination: view.destination,
                      folder: view.folder,
                    });
                }}
              >
                {words.resumeOpen}
              </ControlButton>
            )}
            {view?.transaction &&
              !view.checking &&
              (view.phase === "published" ||
                (view.phase === "stopping" && issue && !retrying)) && (
                <ControlButton
                  size="row"
                  variant="quiet"
                  onPress={() => {
                    if (view.transaction)
                      setDialog({
                        kind: "stop",
                        transaction: view.transaction,
                        destination: view.destination,
                        folder: view.folder,
                        mode: view.stop_mode,
                      });
                  }}
                  data-explain="microsoft-pin"
                >
                  {view.phase === "stopping" ? words.retryStop : words.stop}
                </ControlButton>
              )}
            {view?.archive && (
              <ControlButton
                size="row"
                variant="secondary"
                onPress={() => {
                  if (view.transaction)
                    setDialog({
                      kind: "archive",
                      transaction: view.transaction,
                      destination: view.destination,
                      folder: view.folder,
                    });
                }}
                data-explain="microsoft-pin"
              >
                {words.archive}
              </ControlButton>
            )}
            {view && (
              <ControlButton
                size="row"
                variant="quiet"
                onPress={() => setDialog({ kind: "archives" })}
                data-explain="microsoft-pin-archives"
              >
                {words.archives}
              </ControlButton>
            )}
          </>
        )}
      </div>
      {dialog && (
        <PinDialog
          intent={dialog}
          words={words}
          account={account}
          csrf={csrf}
          onClose={() => setDialog(undefined)}
          onChanged={(path) => {
            if (path) setRecovery(path);
            setDialog(undefined);
            refresh();
          }}
          onCheck={refresh}
          onSignInAgain={onSignInAgain}
        />
      )}
    </div>
  );
}

function PinDetails({ view, words }: { view: PinStatus; words: Words }) {
  const pending = view.pending_files ?? [];
  const separate = view.separate_files ?? [];
  const hidden =
    (view.pending ?? 0) +
    (view.separate ?? 0) -
    pending.length -
    separate.length;
  if ((view.pending ?? 0) + (view.separate ?? 0) === 0) return null;
  return (
    <details className="ig-pin-details" data-explain="microsoft-pin">
      <summary>{words.fileDetails}</summary>
      {pending.length > 0 && (
        <ul>
          {pending.map((file) => (
            <li key={file.path}>
              <code className="ig-pin-path">{file.path}</code>
              <div>{words.reasons[file.reason]}</div>
              {view.phase === "stopping" && file.reason === "local_edit" && (
                <div>{words.recoverLocal}</div>
              )}
            </li>
          ))}
        </ul>
      )}
      {separate.length > 0 && view.recovery_directory && (
        <ServiceFailureRow
          status="info"
          message={words.noReplace}
          detail={
            <details data-explain="microsoft-pin-recover">
              <summary>{words.recover}</summary>
              <p>{words.recoverSteps}</p>
              <ul>
                {separate.map((file) => (
                  <li key={file.name}>
                    <div className="ig-pin-path">{file.path}</div>
                    <code className="ig-pin-path">
                      {view.recovery_directory}/{file.name}
                    </code>
                  </li>
                ))}
              </ul>
              {view.phase === "stopping" && <p>{words.recoverStop}</p>}
            </details>
          }
        />
      )}
      {hidden > 0 && <div>{words.moreFiles(formatNumber(hidden))}</div>}
    </details>
  );
}

function PinDialog({
  intent,
  words,
  account,
  csrf,
  onClose,
  onChanged,
  onCheck,
  onSignInAgain,
}: {
  intent: PinDialogIntent;
  words: Words;
  account: string;
  csrf: string;
  onClose: () => void;
  onChanged: (path?: string) => void;
  onCheck: () => void;
  onSignInAgain?: () => void;
}) {
  const { kind } = intent;
  const [page, setPage] = useState<PinPage>();
  const [archives, setArchives] = useState<PinArchives>();
  const [trail, setTrail] = useState<string[]>([]);
  const [offer, setOffer] = useState<{ name: string; quote: PinOffer }>();
  const [mode, setMode] = useState<StopMode>(
    intent.kind === "stop" ? (intent.mode ?? "keep") : "keep",
  );
  const [busy, setBusy] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<PinIssue>();
  const [checkRequired, setCheckRequired] = useState(false);
  const request = useRef<AbortController | null>(null);

  const send = async (
    work: (signal: AbortSignal) => Promise<void>,
    commit = false,
  ) => {
    if (request.current) return;
    const run = new AbortController();
    request.current = run;
    setBusy(true);
    setCommitting(commit);
    setError(undefined);
    try {
      await work(run.signal);
    } catch (err) {
      if (!run.signal.aborted) {
        setError(pinError(err));
        if (commit) {
          setCheckRequired(true);
          onCheck();
        }
      }
    } finally {
      if (!run.signal.aborted) {
        request.current = null;
        setBusy(false);
        setCommitting(false);
      }
    }
  };
  const browse = (folder?: { choice: string; name: string }) =>
    void send(async (signal) => {
      const next = await writePin(account, csrf, signal, {
        action: "browse",
        choice: folder?.choice,
      });
      if (!signal.aborted) {
        setTrail((names) => (folder ? [...names, folder.name] : []));
        setPage(next);
        setOffer(undefined);
      }
    });
  // Initial discovery is explicit (opening this dialog), never a page-level
  // inventory scan. Abort on unmount or a session change.
  const listArchives = () =>
    void send(async (signal) => {
      const next = await writePin(account, csrf, signal, {
        action: "archives",
      });
      if (!signal.aborted) setArchives(next);
    });
  const initial = useRef(() =>
    kind === "archives" ? listArchives() : browse(),
  );
  useEffect(() => {
    let start: ReturnType<typeof setTimeout> | undefined;
    if (kind === "add" || kind === "archives")
      start = setTimeout(() => initial.current(), 0);
    return () => {
      clearTimeout(start);
      request.current?.abort();
      request.current = null;
    };
  }, [kind]);

  const quote = (choice: string, name: string, child = false) =>
    void send(async (signal) => {
      const next = await writePin(account, csrf, signal, {
        action: child ? "quote_child" : "quote",
        choice,
      });
      if (!signal.aborted) setOffer({ name, quote: next });
    });
  const finish = (work: (signal: AbortSignal) => Promise<string | undefined>) =>
    void send(async (signal) => {
      const path = await work(signal);
      if (!signal.aborted) onChanged(path);
    }, true);

  const title =
    kind === "add"
      ? words.add
      : kind === "stop"
        ? words.stopConfirm
        : kind === "resume"
          ? words.resume
          : kind === "archives"
            ? words.archivesTitle
            : kind === "check"
              ? words.checkWriteConfirm
              : words.archiveConfirm;
  let content: ReactNode;
  let submit: ReactNode;
  if (kind === "add") {
    const selected = page?.selected;
    content = offer ? (
      <>
        <h3>{offer.name}</h3>
        <PinCost
          words={words}
          offer={offer.quote}
          disabled={busy || checkRequired}
          onChild={(choice, name) => quote(choice, name, true)}
        />
        <ControlButton
          size="row"
          variant="quiet"
          isDisabled={busy || checkRequired}
          onPress={() => browse()}
          data-explain="microsoft-pin-browse"
        >
          {words.change}
        </ControlButton>
      </>
    ) : (
      <section
        className="ig-pin-browser"
        aria-label={words.folder}
        aria-busy={busy}
      >
        {!!trail.length && <h3>{trail.join(" › ")}</h3>}
        {page?.limited && (
          <ServiceFailureRow status="info" message={words.limited} />
        )}
        {page?.folders.length ? (
          <ul>
            {page.folders.map((folder) => (
              <li key={folder.choice}>
                <ControlButton
                  size="row"
                  variant="secondary"
                  isDisabled={busy}
                  onPress={() => browse(folder)}
                  data-explain="microsoft-pin-browse"
                >
                  <Icon name="folder" /> {folder.name}
                </ControlButton>
              </li>
            ))}
          </ul>
        ) : (
          page && <p>{trail.length ? words.empty : words.noLibraries}</p>
        )}
        {(trail.length > 0 || !page || error === "changed") && (
          <ControlButton
            size="row"
            variant="quiet"
            isDisabled={busy}
            onPress={() => browse()}
            data-explain="microsoft-pin-browse"
          >
            {page ? words.libraries : words.retry}
          </ControlButton>
        )}
      </section>
    );
    submit = offer
      ? offer.quote.confirm && (
          <ControlButton
            size="page"
            variant="primary"
            isDisabled={busy || checkRequired}
            onPress={() => {
              const choice = offer.quote.confirm;
              if (choice)
                finish((signal) =>
                  writePin(account, csrf, signal, {
                    action: "confirm",
                    choice,
                  }),
                );
            }}
            data-explain="microsoft-pin-confirm"
          >
            {words.pin}
          </ControlButton>
        )
      : selected && (
          <ControlButton
            size="page"
            variant="primary"
            isDisabled={busy}
            onPress={() => quote(selected.choice, selected.name)}
            data-explain="microsoft-pin-browse"
          >
            {words.estimate}
          </ControlButton>
        );
  } else if (kind === "stop") {
    content = (
      <>
        <RadioGroup
          label={words.row}
          value={mode}
          onChange={(v) => setMode(v === "remove" ? "remove" : "keep")}
          disabled={busy || checkRequired}
          options={[
            { value: "keep", label: words.keep, description: words.keepHint },
            {
              value: "remove",
              label: words.remove,
              description: words.removeHint,
            },
          ]}
        />
        <p>{words.stopHelp}</p>
      </>
    );
    submit = (
      <ControlButton
        size="page"
        variant="danger"
        isDisabled={busy || checkRequired}
        onPress={() =>
          finish((signal) =>
            writePin(account, csrf, signal, {
              action: "stop",
              mode,
              transaction: intent.transaction,
            }),
          )
        }
        data-explain="microsoft-pin-confirm"
      >
        {words.stopConfirm}
      </ControlButton>
    );
  } else if (kind === "archives") {
    content = archives && (
      <>
        {archives.items.length ? (
          <ul className="ig-pin-archives">
            {archives.items.map((item) => (
              <li key={item.directory}>
                {item.folder && <h3 className="ig-pin-path">{item.folder}</h3>}
                <div>
                  {words.archived}
                  {colon()}
                  <code className="ig-pin-path">{item.directory}</code>
                </div>
                {item.stopped_copy && (
                  <div>
                    {words.stoppedCopy}
                    {colon()}
                    <code className="ig-pin-path">{item.stopped_copy}</code>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          !archives.more && <p>{words.archivesEmpty}</p>
        )}
        {archives.more && <p>{words.archivesMore}</p>}
      </>
    );
    if (error)
      submit = (
        <ControlButton
          size="page"
          variant="quiet"
          isDisabled={busy}
          onPress={listArchives}
          data-explain="microsoft-pin-archives"
        >
          {words.retry}
        </ControlButton>
      );
  } else if (kind === "check" || kind === "resume" || kind === "archive") {
    content = (
      <p>
        {kind === "resume"
          ? words.resumeHelp
          : kind === "check"
            ? words.checkWriteHelp
            : words.archiveHelp}
      </p>
    );
    submit = (
      <ControlButton
        size="page"
        variant="primary"
        isDisabled={busy || checkRequired}
        onPress={() =>
          finish((signal) =>
            writePin(account, csrf, signal, {
              action:
                kind === "resume"
                  ? "resume_copy"
                  : kind === "check"
                    ? "check_write"
                    : "archive",
              transaction: intent.transaction,
            }),
          )
        }
        data-explain={
          kind === "check"
            ? "microsoft-pin-check-confirm"
            : "microsoft-pin-confirm"
        }
      >
        {kind === "resume"
          ? words.resume
          : kind === "check"
            ? words.checkWriteConfirm
            : words.archiveConfirm}
      </ControlButton>
    );
  }
  return (
    <ModalOverlay
      className="ah-overlay"
      isOpen
      isDismissable={!committing}
      isKeyboardDismissDisabled={committing}
      onOpenChange={(open) => {
        if (!open && !committing) onClose();
      }}
    >
      <Modal className="ah-modal ig-dlg">
        <Dialog
          className="ah-dialog"
          data-testid={`microsoft-pin-${kind}-dialog`}
        >
          <div className="ig-flow ig-pin-flow">
            <Heading slot="title">{title}</Heading>
            {"folder" in intent && intent.folder && (
              <h3 className="ig-pin-path">{intent.folder}</h3>
            )}
            {"destination" in intent && intent.destination && (
              <code className="ig-pin-path">{intent.destination}</code>
            )}
            {content}
            {busy && (
              <p role="status">
                {kind === "add" && page?.selected && !committing
                  ? words.counting
                  : words.loading}
              </p>
            )}
            {error && (
              <PinFailure
                issue={error}
                words={words}
                action={pinRecoveryAction(
                  error,
                  words,
                  onSignInAgain &&
                    (() => {
                      onClose();
                      onSignInAgain();
                    }),
                )}
              />
            )}
            <div className="ah-dialog-actions">
              <ControlButton
                size="page"
                variant="secondary"
                isDisabled={committing}
                onPress={onClose}
                data-explain="microsoft-pin-browse"
              >
                {kind === "archives" ? words.close : words.cancel}
              </ControlButton>
              {submit}
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function PinCost({
  offer,
  words,
  disabled,
  onChild,
}: {
  offer: PinOffer;
  words: Words;
  disabled: boolean;
  onChild: (choice: string, name: string) => void;
}) {
  const fits = !!offer.confirm;
  const space = words.space(bytes(offer.room), bytes(offer.additional));
  return (
    <div className="ig-pin-cost" data-testid="microsoft-pin-cost">
      <p>
        <strong>{words.size(bytes(offer.bytes))}</strong>
        {factSeparator()}
        {words.files(offer.files)}
      </p>
      <div className="ig-bar" role="img" aria-label={space}>
        <span
          style={{
            width: `${100 * Math.min(1, offer.additional / Math.max(offer.room, 1))}%`,
          }}
        />
      </div>
      <p>
        {sentences(
          space,
          fits &&
            words.after(bytes(Math.max(0, offer.room - offer.additional))),
          offer.reusable && words.reusable(bytes(offer.reusable)),
        )}
      </p>
      {fits ? (
        <>
          <code className="ig-pin-path">{offer.destination}</code>
          <p>{words.runs}</p>
          <p>{words.noReplace}</p>
        </>
      ) : (
        <>
          <ServiceFailureRow
            status="waiting"
            message={words.noFit}
            action={pinRecoveryAction("space", words)}
          />
          {!!offer.children?.length && (
            <>
              <p>{words.fitting}</p>
              <ul>
                {offer.children.map((child) => (
                  <li key={child.choice}>
                    <ControlButton
                      size="row"
                      variant="secondary"
                      isDisabled={disabled}
                      onPress={() => onChild(child.choice, child.name)}
                      data-explain="microsoft-pin-browse"
                    >
                      {child.name}
                    </ControlButton>
                    <span className="ig-meta">
                      {words.size(bytes(child.bytes))}
                      {factSeparator()}
                      {words.files(child.files)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
