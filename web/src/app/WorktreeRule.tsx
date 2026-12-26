import { useEffect, useRef, useState } from "react";
import { ControlButton, LinkRow } from "../components/ControlElements";
import { WarningBanner } from "../components/WarningBanner";
import { TrashModal } from "../components/WorkspaceTrash";
import { formatDate, useText } from "../i18n";
import {
  colon,
  factSeparator,
  fullStop,
  gapAfter,
  sentences,
} from "../i18n/facts";
import { worktreeRuleText } from "../text/worktreeRule";
import { bytes } from "./trashText";
import { WorkspaceTrashError } from "./workspaceTrash";
import {
  type RuleAction,
  type RuleReport,
  type RuleRow,
  worktreeRule,
} from "./workspaceWorktrees";
import "./WorktreeRule.css";

export function useWorktreeRule(csrf: string | undefined, enabled = true) {
  const [report, setReport] = useState<RuleReport>();
  const [preview, setPreview] = useState<RuleReport>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [read, setRead] = useState(0);
  const request = useRef<AbortController | null>(null);
  const mutation = useRef<AbortController | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the authenticated session changes.
  useEffect(() => {
    setReport(undefined);
    setPreview(undefined);
    setBusy(false);
    setError("");
    return () => {
      mutation.current?.abort();
      mutation.current = null;
    };
  }, [csrf]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: read is a deliberate refresh.
  useEffect(() => {
    if (!enabled || !csrf || busy) return;
    function refresh() {
      if (!csrf || mutation.current) return;
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      void worktreeRule(csrf, "status", undefined, controller.signal).then(
        (next) => {
          if (!controller.signal.aborted) setReport(next);
        },
        () => {
          if (!controller.signal.aborted) setError("unavailable");
        },
      );
    }
    refresh();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      request.current?.abort();
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [csrf, busy, read, enabled]);
  const send = async (action: RuleAction, id?: string) => {
    if (!csrf || mutation.current) return false;
    request.current?.abort();
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    setError("");
    try {
      const next = await worktreeRule(csrf, action, id, controller.signal);
      if (controller.signal.aborted) return false;
      if (action === "preview") setPreview(next);
      else {
        setReport(next);
        setPreview(undefined);
      }
      return true;
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof WorkspaceTrashError ? e.code : "unavailable");
      return false;
    } finally {
      if (mutation.current === controller) mutation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  return {
    report: enabled && csrf ? report : undefined,
    preview: enabled && csrf ? preview : undefined,
    busy,
    error,
    refresh: () => {
      setError("");
      setPreview(undefined);
      setRead((n) => n + 1);
    },
    closePreview: () => setPreview(undefined),
    send,
  };
}

export type RuleControl = ReturnType<typeof useWorktreeRule>;

const date = (value: string) =>
  formatDate(new Date(value), { dateStyle: "medium" });

export function RuleRowControl({
  row,
  rule,
}: {
  row: RuleRow;
  rule: RuleControl;
}) {
  const t = useText(worktreeRuleText);
  const keep = row.outcome === "waiting";
  const undo = row.reason === "exception";
  const label = undo ? t.undo : t.keep;
  return (
    <div
      className="ah-rule-row"
      data-testid="worktree-rule-row"
      data-reason={row.reason}
    >
      {row.review_on ? (
        <span data-testid="worktree-rule-date">
          {t.date} <time dateTime={row.review_on}>{date(row.review_on)}</time>
        </span>
      ) : (
        <span>{t.reason[row.reason]}</span>
      )}
      {!row.run_id && (keep || undo) ? (
        <ControlButton
          variant="quiet"
          size="row"
          data-testid={undo ? "worktree-rule-undo" : "worktree-rule-keep"}
          aria-label={`${label}: ${row.name}`}
          isDisabled={rule.busy || !!rule.error}
          onPress={() => void rule.send(undo ? "undo" : "keep", row.id)}
        >
          {label}
        </ControlButton>
      ) : null}
    </div>
  );
}

export function WorktreeRulePanel({
  rule,
  storage,
}: {
  rule: RuleControl;
  storage: boolean;
}) {
  const t = useText(worktreeRuleText);
  const { report, preview, error, busy } = rule;
  if (!storage && !report?.enabled) return null;
  return (
    <div className="ah-rule-panel" data-testid="worktree-rule-panel">
      <h4>{t.title}</h4>
      <p>{t.advisory}</p>
      {error ? <RuleError rule={rule} /> : null}
      {report?.enabled ? (
        <ControlButton
          size="row"
          variant="quiet"
          isDisabled={busy}
          data-testid="worktree-rule-stop"
          onPress={() => void rule.send("stop")}
        >
          {t.stop}
        </ControlButton>
      ) : report && !preview ? (
        <ControlButton
          size="row"
          variant="secondary"
          isDisabled={busy || !!error}
          data-testid="worktree-rule-preview"
          onPress={() => void rule.send("preview")}
        >
          {t.preview}
        </ControlButton>
      ) : null}
      {storage && preview && !report?.enabled ? (
        <div data-testid="worktree-rule-preview-result">
          <p>{t.previewIntro}</p>
          <RuleResults report={preview} />
          <div className="ah-rule-row">
            <ControlButton
              size="row"
              data-testid="worktree-rule-enable"
              isDisabled={busy || !!error}
              onPress={() => void rule.send("enable")}
            >
              {t.enable}
            </ControlButton>
            <ControlButton
              size="row"
              variant="quiet"
              isDisabled={busy}
              onPress={rule.closePreview}
            >
              {t.close}
            </ControlButton>
          </div>
        </div>
      ) : null}
      {report?.enabled && !report.complete ? <p>{t.incomplete}</p> : null}
    </div>
  );
}

function RuleError({ rule }: { rule: RuleControl }) {
  const t = useText(worktreeRuleText);
  const text =
    rule.error === "worktree_restore_partial"
      ? t.restorePartial
      : rule.error === "worktree_restore_unavailable"
        ? t.restoreUnavailable
        : t.error;
  return (
    <p role="alert">
      {text}
      {gapAfter(text)}
      <ControlButton
        size="row"
        variant="quiet"
        isDisabled={rule.busy}
        onPress={rule.refresh}
      >
        {t.retry}
      </ControlButton>
    </p>
  );
}

type RunLink = (row: RuleRow) => string | undefined;

function RuleResults({
  report,
  onRestore,
  runLink,
}: {
  report: RuleReport;
  onRestore?: (row: RuleRow) => void;
  runLink?: RunLink;
}) {
  const t = useText(worktreeRuleText);
  return (
    <>
      {report.rows.length ? (
        <ul className="ah-rule-results">
          {report.rows.map((row) => (
            <li
              key={`${row.id}:${row.outcome}`}
              data-testid={`worktree-rule-result-${row.outcome}`}
            >
              <b>{row.name}</b>
              {factSeparator()}
              {sentences(
                `${t.state[row.outcome]}${fullStop()}`,
                t.reason[row.reason],
              )}
              {row.run_id ? (
                <>
                  {" "}
                  <RuleRun row={row} link={runLink?.(row)} />
                </>
              ) : null}
              {row.review_on ? (
                <>
                  {gapAfter(fullStop())}
                  {t.date}{" "}
                  <time dateTime={row.review_on}>{date(row.review_on)}</time>
                  {fullStop()}
                </>
              ) : null}
              {row.size_bytes !== undefined ? (
                <>
                  {gapAfter(fullStop())}
                  {t.estimated}
                  {colon()}
                  {bytes(row.size_bytes)}
                  {fullStop()}
                </>
              ) : null}
              {row.outcome === "removed" && row.branch && onRestore ? (
                <ControlButton
                  size="row"
                  data-testid="worktree-rule-restore"
                  variant="secondary"
                  onPress={() => onRestore(row)}
                >
                  {t.restore}
                </ControlButton>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p>{t.none}</p>
      )}
      {!report.complete && report.checked_at ? <p>{t.incomplete}</p> : null}
    </>
  );
}

function RuleRun({ row, link }: { row: RuleRow; link?: string }) {
  const id = <code>{row.run_id}</code>;
  return link ? (
    <LinkRow href={link} kind="inline">
      {id}
    </LinkRow>
  ) : (
    id
  );
}

export function WorktreeRuleNotice({
  csrf,
  onRestored,
  runLink,
  rule: given,
}: {
  csrf: string;
  onRestored: () => void;
  runLink?: RunLink;
  /** A rule already read by the bell's notice source. */
  rule?: RuleControl;
}) {
  const t = useText(worktreeRuleText);
  const own = useWorktreeRule(csrf, !given);
  const rule = given ?? own;
  const [restore, setRestore] = useState<RuleRow>();
  const { report } = rule;
  if (!report || (!report.checked_at && !report.rows.length)) return null;
  const removed = report.rows.filter(
    (row) => row.outcome === "removed" || row.outcome === "restored",
  ).length;
  return (
    <div className="ah-rule-start">
      <WarningBanner
        title={removed ? t.notice : t.checkNotice}
        tone="neutral"
        data-testid="worktree-rule-notice"
      >
        <p>{removed ? t.removed(removed) : t.noRemoval}</p>
        {rule.error && !restore ? <RuleError rule={rule} /> : null}
        <details className="ah-rule-notice" data-testid="worktree-rule-details">
          <summary>
            {t.details}
            {report.checked_at ? ` · ${date(report.checked_at)}` : ""}
          </summary>
          <RuleResults
            report={report}
            onRestore={setRestore}
            runLink={runLink}
          />
        </details>
        <TrashModal
          testId="worktree-rule-restore-dialog"
          label={t.confirm}
          isOpen={!!restore}
          dismissable={!rule.busy}
          onClose={() => setRestore(undefined)}
        >
          <p>{t.restoreIntro(restore?.branch ?? "")}</p>
          {rule.error ? <RuleError rule={rule} /> : null}
          <div className="ah-rule-row">
            <ControlButton
              autoFocus
              size="row"
              variant="quiet"
              isDisabled={rule.busy}
              onPress={() => setRestore(undefined)}
            >
              {t.cancel}
            </ControlButton>
            <ControlButton
              size="row"
              isDisabled={rule.busy || !!rule.error}
              data-testid="worktree-rule-confirm-restore"
              onPress={() => {
                if (restore)
                  void rule.send("restore", restore.id).then((ok) => {
                    if (ok) {
                      setRestore(undefined);
                      onRestored();
                    }
                  });
              }}
            >
              {t.confirm}
            </ControlButton>
          </div>
        </TrashModal>
      </WarningBanner>
    </div>
  );
}
