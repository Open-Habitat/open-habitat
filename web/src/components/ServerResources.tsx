import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { ResourceStopResult } from "../app/accountResourceStop";
import type { AccountResourcesState } from "../app/accountResources";
import {
  initialServerHistoryState,
  type ServerHistoryRange,
  type ServerHistoryState,
} from "../app/serverHistory";
import {
  adviceKey,
  missingReadings,
  readingReasons,
  type ServerReading,
  type ServerReason,
  type ServerResourcesState,
  unconfirmedReasons,
} from "../app/serverResources";
import { TerminalSocket, terminalURL } from "../app/terminals";
import { formatDate, formatNumber, useText } from "../i18n";
import { sentences } from "../i18n/facts";
import { navigationText } from "../text/navigation";
import { serverHistoryText } from "../text/serverHistory";
import { serverResourcesText } from "../text/serverResources";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { useMobileNavigation } from "./mobileNav";
import { ServerHistory } from "./ServerHistory";
import {
  type ConversationTitle,
  ServerOwnWork,
  type WorkRow,
} from "./ServerOwnWork";
import { ServerWorkProcess } from "./ServerWorkProcess";
import { type TerminalHandle, TerminalSurface } from "./Terminal";
import "./ServerResources.css";

const clock = (value: number | string) =>
  formatDate(new Date(value), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const gibValue = (bytes: number) =>
  formatNumber(bytes / 1024 ** 3, { maximumFractionDigits: 1 });

const heat = (n: number) =>
  n > 0.8 ? "var(--ah-warn)" : n > 0.5 ? "var(--ah-ok)" : "var(--ah-accent)";

const DOTS = Array.from({ length: 9 }, (_, j) => ({ id: `dot-${j}`, j }));

/** The one ring in the chosen round: memory, the server's disk and the
 * person's own quota each show their used share and the plain figure beside. */
function Ring({
  percent,
  alarm,
  label,
  ariaLabel,
  detail,
  testId,
  missing,
}: {
  percent: number;
  alarm?: boolean;
  label: string;
  ariaLabel: string;
  detail: string;
  testId: string;
  missing?: string;
}) {
  const shown = Math.max(0, Math.min(100, percent));
  return (
    <div
      className="srv-dial"
      data-testid={testId}
      data-missing={missing ? "" : undefined}
    >
      {missing ? (
        <span className="srv-dial-text">
          <span className="srv-dial-label">{label}</span>
          <strong>{missing}</strong>
        </span>
      ) : (
        <>
          <span
            className="srv-ring"
            role="img"
            aria-label={ariaLabel}
            style={
              {
                "--srv-pct": `${shown}%`,
                background: `conic-gradient(var(--ah-${alarm ? "err" : "accent"}) ${shown}%, var(--ah-line) 0)`,
              } as CSSProperties
            }
          >
            <b>
              {formatNumber(Math.round(shown))}
              <span className="srv-percent">%</span>
            </b>
          </span>
          <span className="srv-dial-text">
            <span className="srv-dial-label">{label}</span>
            <strong>{detail}</strong>
          </span>
        </>
      )}
    </div>
  );
}

function Machine({
  reading,
  reasons,
  history,
}: {
  reading: ServerReading;
  reasons: readonly ServerReason[];
  history: readonly (number | null)[];
}) {
  const txt = useText(serverResourcesText);
  const cpu = reading.cpu;
  const memory = reading.memory;
  const disk = reading.disk;
  const memoryPct = memory
    ? ((memory.total_bytes - memory.available_bytes) / memory.total_bytes) * 100
    : 0;
  const diskPct = disk
    ? ((disk.capacity_bytes - disk.free_bytes) / disk.capacity_bytes) * 100
    : 0;
  const series = Array.from({ length: 60 }, (_, i) => {
    const at = history.length - 60 + i;
    return { id: `slot-${i}`, sample: at >= 0 ? history[at] : undefined };
  });
  const threads = (cpu?.per_cpu_bp ?? []).map((bp, i) => ({
    id: `thread-${i}`,
    bp,
  }));
  const known = history.filter((v): v is number => v !== null);
  const cpuLow = known.length ? Math.min(...known) / 100 : 0;
  const cpuHigh = known.length ? Math.max(...known) / 100 : 0;
  const perCpu = cpu?.per_cpu_bp ?? null;
  return (
    <section className="srv-machine" data-testid="server-machine">
      <div
        className="srv-cpu"
        data-testid="server-cpu"
        data-missing={!cpu ? "" : undefined}
      >
        <div className="srv-cpu-line">
          {cpu ? (
            <>
              <strong>
                {txt.cpuTitle(formatNumber(Math.round(cpu.busy_bp / 100)))}
              </strong>
              <span>
                {history.length >= 60
                  ? txt.cpuThreadsWindow(formatNumber(cpu.logical_cpus))
                  : txt.cpuThreads(formatNumber(cpu.logical_cpus))}
              </span>
            </>
          ) : (
            <>
              <strong>{txt.cpu}</strong>
              <span>{txt.missingValue}</span>
            </>
          )}
        </div>
        {cpu ? (
          <>
            <div
              className="srv-lights"
              role="img"
              aria-label={
                known.length
                  ? txt.cpuAria(
                      formatNumber(Math.round(cpuLow)),
                      formatNumber(Math.round(cpuHigh)),
                    )
                  : txt.cpuAriaLoading(formatNumber(cpu.logical_cpus))
              }
            >
              {series.map(({ id, sample }) => (
                <span key={id}>
                  {DOTS.map(({ id: dotId, j }) => (
                    <i
                      key={dotId}
                      style={
                        sample === null || sample === undefined
                          ? undefined
                          : {
                              background:
                                (sample * 9) / 10000 > 8 - j
                                  ? heat((9 - j) / 9)
                                  : undefined,
                            }
                      }
                    />
                  ))}
                </span>
              ))}
            </div>
            {perCpu?.length ? (
              <div
                className="srv-threads"
                data-testid="server-threads"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(cpu.logical_cpus, 16)},1fr)`,
                }}
              >
                {threads.map(({ id, bp }, i) => {
                  const n = Math.min(1, Math.max(0, bp / 10000));
                  const label = txt.threadAria(
                    formatNumber(i + 1),
                    formatNumber(Math.round(n * 100)),
                  );
                  return (
                    <i
                      key={id}
                      role="img"
                      aria-label={label}
                      title={label}
                      style={{ background: heat(n), opacity: 0.18 + 0.82 * n }}
                    />
                  );
                })}
              </div>
            ) : (
              <span
                className="srv-threads-missing"
                data-testid="server-threads-missing"
              >
                {txt.threadsMissing}
              </span>
            )}
          </>
        ) : null}
      </div>
      <div className="srv-dials">
        <Ring
          testId="server-memory"
          label={txt.memory}
          ariaLabel={
            memory
              ? txt.memoryAria(
                  formatNumber(Math.round(memoryPct)),
                  txt.free(txt.gib(gibValue(memory.available_bytes))),
                )
              : txt.missingAria(txt.memory, txt.missingValue)
          }
          percent={memoryPct}
          alarm={reasons.includes("memory_low")}
          detail={
            memory ? txt.free(txt.gib(gibValue(memory.available_bytes))) : ""
          }
          missing={!memory ? txt.missingValue : undefined}
        />
        <Ring
          testId="server-disk"
          label={txt.disk}
          ariaLabel={
            disk
              ? txt.diskAria(
                  formatNumber(Math.round(diskPct)),
                  txt.free(txt.gib(gibValue(disk.free_bytes))),
                )
              : txt.missingAria(txt.disk, txt.missingValue)
          }
          percent={diskPct}
          alarm={reasons.includes("disk_low")}
          detail={disk ? txt.free(txt.gib(gibValue(disk.free_bytes))) : ""}
          missing={!disk ? txt.missingValue : undefined}
        />
      </div>
    </section>
  );
}

function Quota({ used, limit }: { used: number; limit: number }) {
  const txt = useText(serverResourcesText);
  const pct = limit > 0 ? (used / limit) * 100 : 0;
  const shown = Math.max(0, Math.min(100, pct));
  return (
    <section
      className="srv-quota"
      data-testid="server-quota"
      aria-label={txt.quotaTitle}
    >
      <div className="srv-dial">
        <span
          className="srv-ring"
          role="img"
          aria-label={txt.quotaAria(
            formatNumber(Math.round(pct)),
            txt.gib(gibValue(used)),
            txt.gib(gibValue(limit)),
          )}
          style={{
            background: `conic-gradient(var(--ah-accent) ${shown}%, var(--ah-line) 0)`,
          }}
        >
          <b>
            {formatNumber(Math.round(pct))}
            <span className="srv-percent">%</span>
          </b>
        </span>
        <span className="srv-dial-text">
          <span className="srv-dial-label">{txt.quotaTitle}</span>
          <strong>
            {txt.ofLimit(txt.gib(gibValue(used)), txt.gib(gibValue(limit)))}
          </strong>
          <small>{txt.quotaNote}</small>
        </span>
      </div>
    </section>
  );
}

function BtopTerminal({
  csrf,
  onClose,
}: {
  csrf: string;
  onClose: () => void;
}) {
  const txt = useText(serverResourcesText).ownWork;
  const surface = useRef<TerminalHandle | null>(null);
  const socket = useRef<TerminalSocket | undefined>(undefined);
  const size = useRef({ cols: 80, rows: 24 });
  const held = useRef<Uint8Array[]>([]);
  const [phase, setPhase] = useState<
    "connecting" | "open" | "missing" | "failed" | "ended"
  >("connecting");
  useEffect(() => {
    let cancelled = false;
    const connection = new TerminalSocket(
      terminalURL("", { kind: "btop" }),
      csrf,
      () => size.current,
      {
        ready: () => {
          if (!cancelled) setPhase("open");
        },
        data: (bytes) => {
          if (surface.current) surface.current.write(bytes);
          else held.current.push(bytes);
        },
        exit: () => {
          if (!cancelled) setPhase("ended");
        },
        closed: (_code, reason) => {
          if (cancelled) return;
          if (reason === "btop_missing") setPhase("missing");
          else setPhase("failed");
        },
      },
    );
    socket.current = connection;
    return () => {
      cancelled = true;
      connection.close();
      if (socket.current === connection) socket.current = undefined;
    };
  }, [csrf]);
  return (
    <section
      className="srv-btop"
      data-testid="server-btop"
      data-state={phase}
      aria-label={txt.btopTitle}
    >
      <button
        type="button"
        className="srv-btop-close"
        data-testid="server-btop-close"
        onClick={onClose}
      >
        {txt.btopClose}
      </button>
      <h2>{txt.btopTitle}</h2>
      {phase === "connecting" ? <p>{txt.btopConnecting}</p> : null}
      {phase === "missing" ? (
        <p data-testid="server-btop-missing">{txt.btopMissing}</p>
      ) : null}
      {phase === "failed" ? <p>{txt.btopFailed}</p> : null}
      {phase === "ended" ? <p>{txt.btopEnded}</p> : null}
      {phase === "open" ? (
        <div className="srv-btop-surface">
          <TerminalSurface
            ref={surface}
            label={txt.btopTitle}
            onData={(data) => socket.current?.send(data)}
            onResize={(cols, rows) => {
              size.current = { cols, rows };
              socket.current?.resize(cols, rows);
            }}
            onSelection={() => {}}
            onPasteRequest={(text) => socket.current?.send(text)}
            onOpen={() => {
              const waiting = held.current;
              held.current = [];
              for (const bytes of waiting) surface.current?.write(bytes);
              surface.current?.focus();
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

export function ServerResourcesPageView({
  state,
  ready,
  featureOn,
  quota,
  ownWork,
  csrf,
  onBack,
  onOpenSettings,
  onRetry,
  administrator = false,
  historyOpen = false,
  onToggleHistory,
  historyRange = "hour",
  onHistoryRange,
  historyState = initialServerHistoryState,
  onHistoryRetry,
  onOpenSiteRules,
}: {
  state: ServerResourcesState;
  ready: boolean;
  featureOn: boolean;
  quota?: { used: number; limit: number };
  ownWork?: {
    state: AccountResourcesState;
    titles: Record<string, ConversationTitle>;
    onRetry: () => void;
    onStop?: (
      target: string,
      signal: AbortSignal,
    ) => Promise<ResourceStopResult>;
  };
  csrf?: string;
  onBack: () => void;
  onOpenSettings: () => void;
  onRetry: () => void;
  administrator?: boolean;
  historyOpen?: boolean;
  onToggleHistory?: () => void;
  historyRange?: ServerHistoryRange;
  onHistoryRange?: (range: ServerHistoryRange) => void;
  historyState?: ServerHistoryState;
  onHistoryRetry?: () => void;
  onOpenSiteRules?: () => void;
}) {
  const txt = useText(serverResourcesText);
  const histTxt = useText(serverHistoryText);
  const navTxt = useText(navigationText);
  const mobileNav = useMobileNavigation();
  const [terminal, setTerminal] = useState(false);
  const [selected, setSelected] = useState<WorkRow & { programs: string[] }>();
  const [receipt, setReceipt] = useState<{
    target: string;
    outcome: ResourceStopResult;
  }>();
  const activeStop = useRef<AbortController | undefined>(undefined);
  const opener = useRef<HTMLButtonElement | undefined>(undefined);
  const process = txt.ownWork.process;
  useEffect(() => () => activeStop.current?.abort(), []);
  useEffect(() => {
    if (!selected && opener.current) {
      const button = opener.current;
      opener.current = undefined;
      if (button.isConnected) button.focus();
    }
  }, [selected]);
  const isSpent = (row: WorkRow) =>
    row.stopTarget != null && receipt?.target === row.stopTarget;
  const stopSelected = () => {
    const target = selected?.stopTarget;
    if (
      !selected ||
      !target ||
      isSpent(selected) ||
      activeStop.current ||
      !ownWork?.onStop ||
      ownWork.state.outcome !== "ok" ||
      document.visibilityState !== "visible"
    )
      return;
    const abort = new AbortController();
    activeStop.current = abort;
    setReceipt({ target, outcome: { result: "pending" } });
    setSelected(undefined);
    void ownWork
      .onStop(target, abort.signal)
      .catch((): ResourceStopResult => ({ result: "unknown" }))
      .then((outcome) => {
        if (abort.signal.aborted) return;
        activeStop.current = undefined;
        setReceipt({ target, outcome });
        ownWork.onRetry();
      });
  };
  const reasons = readingReasons(state.reading);
  const unconfirmed = unconfirmedReasons(state.reading);
  const missing = missingReadings(state.reading);
  const warning = reasons.length > 0 && state.outcome === "ok";
  const readingTime = state.reading
    ? clock(state.reading.sampled_at)
    : undefined;
  const contactTime = state.lastContactAt
    ? clock(state.lastContactAt)
    : undefined;

  let title = txt.normalTitle;
  let body = "";
  let retry = false;
  let settings = false;
  if (!ready) {
    title = txt.loadingTitle;
    body = txt.loadingBody;
  } else if (!featureOn || state.outcome === "disabled") {
    title = txt.experimentOffTitle;
    body = txt.experimentOffBody;
    settings = true;
  } else if (state.outcome === "login") {
    title = txt.loginEndedTitle;
    body = txt.loginEndedBody;
  } else if (state.outcome === "idle" && !state.reading) {
    title = txt.loadingTitle;
    body = txt.loadingBody;
  } else if (state.outcome === "silent") {
    title = txt.silentTitle;
    body = readingTime ? txt.silentBody(readingTime) : txt.silentNoReading;
    retry = true;
  } else if (state.outcome === "unavailable") {
    title = txt.unavailableTitle;
    retry = true;
  } else if (state.outcome === "unreadable") {
    title = txt.unreadableTitle;
    body = txt.unreadableBody;
    retry = true;
  } else if (warning) {
    const key = reasons.length === 1 ? reasons[0] : "multiple";
    title = txt.warning[key].title;
    body = txt.warning[key].advice;
    if (unconfirmed.length) body = sentences(body, txt.unconfirmed);
  } else if (missing.length) {
    title = txt.missingTitle;
  }

  const neutral =
    state.outcome === "unavailable" ||
    state.outcome === "unreadable" ||
    (state.outcome === "ok" && missing.length > 0 && !warning);
  const warn =
    state.outcome === "silent" || (state.outcome === "ok" && warning);
  const showDot =
    state.outcome === "silent" ||
    (reasons.length > 0 &&
      state.outcome !== "login" &&
      state.outcome !== "disabled" &&
      state.outcome !== "unavailable" &&
      state.outcome !== "unreadable");
  const now = contactTime ?? readingTime ?? "";
  const stamp =
    state.outcome === "silent"
      ? contactTime || readingTime
        ? txt.headerLast(contactTime ?? readingTime ?? "")
        : ""
      : state.outcome === "unavailable" || state.outcome === "unreadable"
        ? readingTime || contactTime
          ? txt.headerLast(readingTime ?? contactTime ?? "")
          : ""
        : now;
  const shownState = !ready
    ? "loading"
    : !featureOn
      ? "disabled"
      : state.outcome;
  const canHistory =
    administrator &&
    ready &&
    featureOn &&
    state.outcome !== "disabled" &&
    state.outcome !== "login";

  return (
    <section
      className="srv-page"
      data-testid="server-resources-page"
      data-state={shownState}
      data-last-contact={state.lastContactAt}
      data-sampled-at={state.reading?.sampled_at}
      aria-label={txt.pageLabel}
    >
      <div className="srv-panel">
        <header className="srv-header">
          {mobileNav ? (
            <button
              type="button"
              className={`srv-menu${mobileNav.badge ? " ah-navigation-open" : ""}`}
              data-testid="navigation-open"
              aria-label={
                mobileNav.badge
                  ? navTxt.openNavigationWaiting(mobileNav.badge)
                  : navTxt.openNavigation
              }
              aria-expanded={mobileNav.expanded}
              onClick={mobileNav.open}
            >
              <Icon name="menu" />
              {mobileNav.badge ? (
                <span
                  data-testid="navigation-badge"
                  className="ah-navigation-badge"
                  aria-hidden="true"
                >
                  {mobileNav.badge}
                </span>
              ) : null}
            </button>
          ) : null}
          <h1 className="srv-title">
            {txt.title}
            {showDot ? (
              <span
                className="alarm-dot"
                role="img"
                aria-label={txt.warningLabel}
              />
            ) : null}
          </h1>
          <span className="srv-stamp" data-testid="server-stamp">
            {stamp}
          </span>
          {canHistory && onToggleHistory && !selected && !terminal ? (
            <ControlButton
              size="row"
              variant="quiet"
              className="srv-history-toggle"
              data-testid="server-history-toggle"
              onPress={onToggleHistory}
            >
              {historyOpen ? histTxt.now : histTxt.history}
            </ControlButton>
          ) : null}
          <button
            type="button"
            className="srv-return"
            data-testid="server-back"
            onClick={onBack}
          >
            {txt.returnToConversation}
          </button>
        </header>
        <div className="srv-inside">
          <div
            className={`srv-notice${warn ? " warn" : ""}${neutral ? " neutral" : ""}`}
            role="status"
            data-testid="server-notice"
            data-reason={reasons.join(" ")}
          >
            <strong>{title}</strong>{" "}
            {body ? <span data-testid="server-notice-body">{body}</span> : null}
            {retry ? (
              <button
                type="button"
                className="srv-retry"
                data-testid="server-retry"
                onClick={onRetry}
              >
                {txt.retry}
              </button>
            ) : null}
            {settings ? (
              <button
                type="button"
                className="srv-retry"
                data-testid="server-open-settings"
                onClick={onOpenSettings}
              >
                {txt.openSettings}
              </button>
            ) : null}
          </div>
          {ownWork && receipt ? (
            <div
              className="srv-stop-result"
              data-testid="own-work-stop-result"
              data-result={receipt.outcome.result}
              role="status"
            >
              {receipt.outcome.result === "remaining"
                ? process.result.remaining(receipt.outcome.programs)
                : process.result[receipt.outcome.result]}
            </div>
          ) : null}
          {ownWork && selected ? (
            <ServerWorkProcess
              row={selected}
              programs={selected.programs}
              live={!!ownWork.onStop && ownWork.state.outcome === "ok"}
              pending={receipt?.outcome.result === "pending"}
              spent={isSpent(selected)}
              onClose={() => setSelected(undefined)}
              onStop={stopSelected}
            />
          ) : null}
          {terminal && csrf ? (
            <BtopTerminal csrf={csrf} onClose={() => setTerminal(false)} />
          ) : (
            <div className="srv-overview" hidden={!!(ownWork && selected)}>
              {historyOpen &&
              canHistory &&
              onHistoryRange &&
              onHistoryRetry &&
              onOpenSiteRules ? (
                <ServerHistory
                  key={historyRange}
                  state={historyState}
                  range={historyRange}
                  onRange={onHistoryRange}
                  onRetry={onHistoryRetry}
                  onOpenRule={onOpenSiteRules}
                  live={state}
                />
              ) : (
                <>
                  {state.reading ? (
                    <Machine
                      reading={state.reading}
                      reasons={reasons}
                      history={state.history}
                    />
                  ) : null}
                  {ownWork ? (
                    <ServerOwnWork
                      state={ownWork.state}
                      titles={ownWork.titles}
                      onRetry={ownWork.onRetry}
                      onOpen={(row, button) => {
                        opener.current = button;
                        const programs = [row.program];
                        if (row.stopTarget) {
                          for (const group of ownWork.state.data?.groups ??
                            []) {
                            for (const member of group.processes) {
                              if (
                                member.stop_target === row.stopTarget &&
                                member.pid !== row.pid
                              )
                                programs.push(member.program);
                            }
                          }
                        }
                        setSelected({ ...row, programs });
                      }}
                    />
                  ) : null}
                  {state.reading && quota && quota.limit > 0 ? (
                    <Quota used={quota.used} limit={quota.limit} />
                  ) : null}
                </>
              )}
              {ready &&
              featureOn &&
              csrf &&
              state.outcome !== "disabled" &&
              state.outcome !== "login" ? (
                <footer className="srv-foot">
                  <button
                    type="button"
                    className="srv-btop-open"
                    data-testid="server-btop-open"
                    onClick={() => setTerminal(true)}
                  >
                    <Icon name="terminal" /> {txt.ownWork.btopOpen}
                  </button>
                </footer>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** The plain advice beside the message field; pressing it opens /server. */
export function ServerResourcesAdvice({
  state,
  onOpen,
}: {
  state: ServerResourcesState;
  onOpen: () => void;
}) {
  const txt = useText(serverResourcesText);
  const key = adviceKey(state);
  if (!key) return null;
  return (
    <button
      type="button"
      className="srv-advice"
      data-testid="server-advice"
      data-reason={key}
      onClick={onOpen}
    >
      <span>{txt.composeAdvice[key]}</span>{" "}
      <span className="srv-advice-link">{txt.composeOpen}</span>
    </button>
  );
}
