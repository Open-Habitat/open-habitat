import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { AgentNavModel } from "../components/Navigation";
import { ToastRegion } from "../components/Status";
import { formatNumber, liveText, useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { conversationHandoffText } from "../text/conversationHandoff";
import type { WorkerAttention } from "./snapshot";

const t = liveText(conversationHandoffText);

export function workerReason(notice: WorkerAttention, compact = false) {
  const name = notice.title || t.worker;
  if (notice.kind === "finished")
    return compact ? t.finishedShort(name) : t.workerFinished(name);
  if (notice.kind === "stopped")
    return compact ? t.stoppedShort(name) : t.workerStopped(name);
  if (notice.others)
    return compact
      ? t.questionsShort(name, formatNumber(notice.others + 1))
      : t.workerQuestions(name, notice.others);
  return compact ? t.questionShort(name) : t.workerQuestion(name);
}

function timeLeft(notice: WorkerAttention, now: number) {
  if (!notice.expires_at) return;
  const seconds = (Date.parse(notice.expires_at) - now) / 1000;
  if (!(seconds > 0)) return;
  return t.workerDeadline(
    formatNumber(Math.ceil(seconds < 60 ? seconds : seconds / 60), {
      style: "unit",
      unit: seconds < 60 ? "second" : "minute",
      unitDisplay: "short",
    }),
  );
}

const noticeKey = (row: AgentNavModel) =>
  `${row.agentId}:${row.workerAttention?.key}`;
const tabHidden = () => document.visibilityState === "hidden";
function onVisibility(change: () => void) {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
}

/** A short in-app notice, using the same episode as the row and its sound.
 * Remember only opaque keys on this device so a refresh or daemon restart
 * doesn't announce the same episode again. The row outlasts the notice. */
export function WorkerAttentionNotice({
  identity,
  rows,
  connected,
}: {
  identity?: string;
  rows: readonly AgentNavModel[];
  connected: boolean;
}) {
  useText(conversationHandoffText);
  const hidden = useSyncExternalStore(onVisibility, tabHidden);
  const storage = identity && `nah:${identity}:worker-notices`;
  const seen = useRef<{ storage: string; keys: string[] }>(undefined);
  const [shown, show] = useState<{
    storage: string;
    key: string;
    at: number;
  }>();
  const current =
    connected && shown?.storage === storage
      ? rows.find(
          (row) =>
            row.workerAttention &&
            (hidden || !row.selected) &&
            noticeKey(row) === shown?.key,
        )
      : undefined;
  useEffect(() => {
    if (shown) {
      if (!current) show(undefined);
      return;
    }
    if (!connected || !storage) return;
    if (seen.current?.storage !== storage) {
      let keys: string[] = [];
      try {
        const saved: unknown = JSON.parse(
          localStorage.getItem(storage) ?? "[]",
        );
        if (Array.isArray(saved))
          keys = saved.filter((key) => typeof key === "string");
      } catch {
        // Storage is optional; the tab still remembers what it showed.
      }
      seen.current = { storage, keys };
    }
    let keys = seen.current.keys;
    const next = rows.find(
      (row) =>
        row.workerAttention &&
        (hidden || !row.selected) &&
        !keys.includes(noticeKey(row)),
    );
    if (!next) return;
    const key = noticeKey(next);
    keys = [...keys.slice(-127), key];
    seen.current.keys = keys;
    try {
      localStorage.setItem(storage, JSON.stringify(keys));
    } catch {
      // The in-memory receipt lasts until this tab closes.
    }
    show({ storage, key, at: Date.now() });
  }, [connected, current, hidden, rows, shown, storage]);
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => show(undefined), 8000);
    return () => window.clearTimeout(timer);
  }, [shown]);
  if (!shown || !current?.workerAttention) return null;
  const fact = current.workerAttention;
  return (
    <ToastRegion
      message={
        <span data-testid="worker-attention-notice">
          {[workerReason(fact, true), timeLeft(fact, shown.at)]
            .filter(Boolean)
            .join(factSeparator())}
        </span>
      }
    />
  );
}
