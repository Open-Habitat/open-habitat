import { useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { formatNumber, useText } from "../i18n";
import { serverResourcesText } from "../text/serverResources";
import { ControlButton } from "./ControlElements";
import { type WorkRow, workAgeText } from "./ServerOwnWork";

export function ServerWorkProcess({
  row,
  programs,
  live,
  pending,
  spent,
  onClose,
  onStop,
}: {
  row: WorkRow;
  programs: readonly string[];
  live: boolean;
  pending: boolean;
  spent: boolean;
  onClose: () => void;
  onStop: () => void;
}) {
  const txt = useText(serverResourcesText).ownWork;
  const p = txt.process;
  const titleId = useId();
  const questionId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const stop = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const program = row.program === "unknown" ? txt.programUnknown : row.program;
  const workerHref =
    row.href &&
    row.runId &&
    `${row.href}&spinoff=${encodeURIComponent(row.runId)}`;
  const reason = row.worker
    ? p.worker
    : spent
      ? p.spent
      : !row.stopTarget
        ? row.href
          ? p.readOnlyConversation
          : p.readOnly
        : !live
          ? p.waitForRead
          : pending
            ? p.waitForStop
            : "";
  const value = (n: number | null, scale: number) =>
    n === null
      ? txt.unknown
      : formatNumber(n / scale, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });

  useLayoutEffect(() => {
    heading.current?.focus();
  }, []);
  useLayoutEffect(() => {
    if (confirming) question.current?.focus();
  }, [confirming]);

  return (
    <section
      className="srv-work-detail"
      aria-labelledby={titleId}
      data-testid="own-work-process-detail"
    >
      <ControlButton
        variant="quiet"
        size="row"
        data-testid="own-work-process-back"
        onPress={onClose}
      >
        {p.back}
      </ControlButton>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        {p.identity(program, String(row.pid))}
      </h2>
      <div className="srv-detail-facts">
        {row.href ? (
          <Link
            to={row.href}
            data-testid="own-work-process-conversation"
            aria-label={txt.openConversation(row.title)}
          >
            {row.title}
          </Link>
        ) : (
          <span>{row.title}</span>
        )}
        <span>{p.elapsed(workAgeText(row.age, txt))}</span>
      </div>
      <dl className="srv-detail-readings">
        <div>
          <dt>{txt.columns.memory}</dt>
          <dd>
            {value(row.memory, 1024 ** 3)}
            {row.memory === null ? null : ` ${txt.memoryUnit}`}
          </dd>
        </div>
        <div>
          <dt>{txt.columns.threads}</dt>
          <dd>{value(row.cpu, 10000)}</dd>
        </div>
        <div>
          <dt>{txt.columns.disk}</dt>
          <dd>
            {value(row.disk, 1_000_000)}
            {row.disk === null ? null : ` ${txt.diskUnit}`}
          </dd>
        </div>
      </dl>
      {reason ? (
        <p className="srv-detail-reason" data-testid="own-work-process-reason">
          {reason}
        </p>
      ) : null}
      {row.worker && workerHref ? (
        <Link to={workerHref} data-testid="own-work-process-worker">
          {p.openWorker}
        </Link>
      ) : null}
      {confirming ? (
        <section
          className="srv-stop-question"
          aria-labelledby={questionId}
          data-testid="own-work-stop-question"
        >
          <h3 id={questionId} ref={question} tabIndex={-1}>
            {p.question}
          </h3>
          <p data-testid="own-work-stop-programs">
            {p.programs(
              programs
                .slice(0, 4)
                .map((name) =>
                  name === "unknown" ? txt.programUnknown : name,
                ),
              Math.max(0, programs.length - 4),
            )}
          </p>
          <p>{p.consequences}</p>
          <div className="srv-detail-actions">
            <ControlButton
              variant="secondary"
              size="row"
              data-testid="own-work-stop-cancel"
              onPress={() => {
                setConfirming(false);
                requestAnimationFrame(() => stop.current?.focus());
              }}
            >
              {p.cancel}
            </ControlButton>
            <ControlButton
              variant="danger"
              size="row"
              data-testid="own-work-stop-confirm"
              isDisabled={!!reason}
              onPress={onStop}
            >
              {p.confirm}
            </ControlButton>
          </div>
        </section>
      ) : !reason ? (
        <ControlButton
          ref={stop}
          variant="danger-subtle"
          size="row"
          data-testid="own-work-stop"
          onPress={() => setConfirming(true)}
        >
          {p.stop}
        </ControlButton>
      ) : null}
    </section>
  );
}
