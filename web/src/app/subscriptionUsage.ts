import { useEffect, useState } from "react";
import schema from "../../../contracts/v1/subscription-usage.schema.json";
import { useSession } from "./accountPreferences";
import { LazyAjv } from "./lazyAjv";

export type UsageMeter = {
  kind: string;
  label?: string;
  scope?: string;
  percent: number;
  starts_at?: string;
  resets_at?: string;
  is_active?: boolean;
};
export type Subscription = {
  provider: string;
  state: "fresh" | "stale" | "unknown" | "signed_out";
  /** Why an unknown subscription has no figures. */
  reason?: "login_unreadable" | "no_report";
  measured_at?: string;
  meters: UsageMeter[];
};
type Report = { schema_version: 1; subscriptions: Subscription[] };
const validate = new LazyAjv({
  strict: false,
  addFormats: true,
}).compile<Report>(schema);
const path = "/api/v1/account/subscription-usage";
export const subscriptionLimitsLearned = new EventTarget();

// A layout hint, not a usage observation. Zero means a successful empty read;
// a missing or invalid hint must not hide the row on its first opening.
const ringCountKey = (identity: string) => `nah:usage-ring-count:${identity}`;

export function lastUsageRingCount(identity?: string) {
  if (!identity) return undefined;
  try {
    const stored = localStorage.getItem(ringCountKey(identity));
    const count = Number(stored);
    if (
      stored === String(count) &&
      Number.isInteger(count) &&
      count >= 0 &&
      count <= schema.properties.subscriptions.maxItems
    )
      return count;
  } catch {
    // Storage can be disabled. The menu can still reserve its default slot.
  }
  return undefined;
}

// The daemon, not the browser, decides whether an old observation is still
// tied to the same Claude credentials. Never carry data across sessions or
// reuse an earlier browser observation when a fresh request fails.
export function useSubscriptionUsage(active: boolean) {
  const { identity, csrf } = useSession();
  const [revision, setRevision] = useState(0);
  const [read, setRead] = useState<{
    identity: string;
    csrf: string;
    /** Absent when the read failed: nothing is known about any service. */
    value?: Subscription[];
    revision: number;
  }>();
  const refresh = () => setRevision((n) => n + 1);
  useEffect(() => {
    if (!active || !identity || !csrf) {
      setRead(undefined);
      return;
    }
    let controller: AbortController | undefined;
    let pending = false;
    const fetchUsage = () => {
      if (document.visibilityState !== "visible") return;
      if (controller) {
        pending = true;
        return;
      }
      pending = false;
      const task = new AbortController();
      controller = task;
      void (async () => {
        let value: Subscription[] | undefined;
        try {
          const response = await fetch(path, {
            credentials: "same-origin",
            cache: "no-store",
            signal: task.signal,
          });
          const data: unknown = response.ok ? await response.json() : undefined;
          if (validate(data)) value = data.subscriptions;
        } catch {
          /* The display distinguishes unknown from a measured zero. */
        }
        if (controller === task) {
          controller = undefined;
          if (!task.signal.aborted) {
            setRead({ identity, csrf, value, revision });
            if (value !== undefined) {
              try {
                localStorage.setItem(
                  ringCountKey(identity),
                  String(value.length),
                );
              } catch {
                // The reading still works without browser storage.
              }
            }
          }
          if (pending) fetchUsage();
        }
      })();
    };
    const visibility = () => {
      if (document.visibilityState === "visible") fetchUsage();
      else {
        controller?.abort();
        controller = undefined;
        pending = false;
        setRead(undefined);
      }
    };
    fetchUsage();
    subscriptionLimitsLearned.addEventListener("change", fetchUsage);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      controller?.abort();
      controller = undefined;
      subscriptionLimitsLearned.removeEventListener("change", fetchUsage);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active, identity, csrf, revision]);
  const current =
    active &&
    read?.identity === identity &&
    read?.csrf === csrf &&
    read?.revision === revision
      ? read
      : undefined;
  return {
    subscriptions: current?.value,
    failed: !!current && !current.value,
    refresh,
  };
}

export function meterPace(meter: UsageMeter, measuredAt?: string) {
  const start = Date.parse(meter.starts_at ?? "");
  const end = Date.parse(meter.resets_at ?? "");
  const at = Date.parse(measuredAt ?? "");
  const elapsed = end > start ? (at - start) / (end - start) : NaN;
  const full = meter.percent >= 100;
  // Don't judge the first tenth of a period: one burst would look like a
  // sustained pace. A small deviation (five points) isn't a warning.
  const mark =
    !full && elapsed >= 0.1 && elapsed < 1 ? elapsed * 100 : undefined;
  const early = !full && elapsed >= 0 && elapsed < 0.1;
  const runout =
    mark !== undefined && meter.percent - Math.round(mark) > 5
      ? start + ((at - start) * 100) / meter.percent
      : undefined;
  return {
    full,
    mark,
    early,
    runout,
    calm: mark !== undefined && runout === undefined,
    tone: full ? "full" : runout !== undefined ? "warning" : "calm",
  } as const;
}

export function usageAttentionOrder(a: Subscription, b: Subscription) {
  const rank = (s: Subscription) => {
    if (s.state === "stale") return 3;
    if (s.state === "signed_out" || s.state === "unknown") return 4;
    const meter = followedMeter(s);
    const tone = meter && meterPace(meter, s.measured_at).tone;
    return tone === "full" ? 0 : tone === "warning" ? 1 : 2;
  };
  return rank(a) - rank(b);
}

export function followedMeter(subscription: Subscription) {
  const { meters, measured_at } = subscription;
  const full = meters.find((meter) => meter.percent >= 100);
  if (full) return full;
  const score = (meter: UsageMeter) => {
    const { mark } = meterPace(meter, measured_at);
    return mark === undefined
      ? -1000 + meter.percent
      : meter.percent -
          Math.round(mark) +
          (meter.kind.startsWith("weekly_") ? 0.5 : 0);
  };
  return meters.reduce<UsageMeter | undefined>(
    (best, meter) => (!best || score(meter) > score(best) ? meter : best),
    undefined,
  );
}
