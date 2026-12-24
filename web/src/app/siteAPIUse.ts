import { useCallback, useEffect, useState } from "react";
import schema from "../../../contracts/v1/site-api-report.schema.json";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";

// The counts of site API key use as the host gives them: the
// administrator's report, the keys that have stopped working, and a
// person's own use. All three are totals by day; the host has nothing else.

const keys = "/api/v1/server/site-api-keys";

export type Failing = { since: string; failed: number };
export type Report = {
  today: string;
  days: number;
  counts: "available" | "unavailable";
  services: {
    id: string;
    name: string;
    limit: number | null;
    failing: Failing | null;
  }[];
  people: { id: string; name: string }[];
  /** person and service are "" for people who left and removed keys. */
  rows: {
    day: string;
    person: string;
    service: string;
    used: number;
    refused: number;
  }[];
  denied: { day: string; service: string; denied: number }[];
};
export type Health = {
  counts: "available" | "unavailable";
  failing: ({ id: string; name: string } & Failing)[];
};
export type OwnService = {
  name: string;
  purpose: string;
  hosts: string[];
  limit: number | null;
  used: number;
  refused: number;
  week: number;
  month: number;
  working: boolean;
};
export type OwnUse = {
  today: string;
  renews: string;
  counts: "available" | "unavailable";
  services: OwnService[];
  hidden: number;
};

const ajv = new LazyAjv({ strict: false, addFormats: true }).addSchema(schema);
const report = ajv.getSchema<Report>(`${schema.$id}#/$defs/report`);
const health = ajv.getSchema<Health>(`${schema.$id}#/$defs/health`);
const own = ajv.getSchema<OwnUse>(`${schema.$id}#/$defs/own`);

/** Fired when this browser changed a limit or a key, so that what is shown
 * of them elsewhere (the bell, the conversation's notice) is read again. */
export const siteAPIChanges = new EventTarget();
export const siteAPIChanged = () =>
  siteAPIChanges.dispatchEvent(new Event("change"));

const POLL_MS = 60_000;

/** One of the three reads. A read that fails drops what was known: a
 * condition that cannot be read is not shown as still holding. */
function useRead<T>(
  path: string,
  valid: (value: unknown) => value is T,
  enabled: boolean,
  poll: boolean,
) {
  const [value, setValue] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    // `turn` only asks for another read.
    if (!enabled || turn < 0) {
      setValue(undefined);
      setFailed(false);
      return;
    }
    let controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = () => {
      controller.abort();
      clearTimeout(timer);
      controller = new AbortController();
      const { signal } = controller;
      void (async () => {
        const response = await fetch(path, {
          credentials: "same-origin",
          cache: "no-store",
          signal,
        });
        if (!response.ok) throw new Error("unavailable");
        const reply = await readJSON(response, 4 * 1024 * 1024);
        if (!valid(reply)) throw new Error("invalid reply");
        if (!signal.aborted) {
          setValue(reply);
          setFailed(false);
        }
      })()
        .catch(() => {
          if (signal.aborted) return;
          setValue(undefined);
          setFailed(true);
        })
        .finally(() => {
          if (!signal.aborted && poll) timer = setTimeout(read, POLL_MS);
        });
    };
    read();
    siteAPIChanges.addEventListener("change", read);
    return () => {
      controller.abort();
      clearTimeout(timer);
      siteAPIChanges.removeEventListener("change", read);
    };
  }, [path, valid, enabled, poll, turn]);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  return { value: enabled ? value : undefined, failed, reload };
}

const isReport = (v: unknown): v is Report => report(v);
const isHealth = (v: unknown): v is Health => health(v);
const isOwn = (v: unknown): v is OwnUse => own(v);

export const useSiteAPIReport = (enabled: boolean) =>
  useRead(`${keys}/report`, isReport, enabled, false);

/** The keys that have stopped working, reread every minute: the
 * administrator's bell. */
export const useSiteAPIHealth = (enabled: boolean) =>
  useRead(`${keys}/health`, isHealth, enabled, true);

/** The person's own use, reread every minute while `poll`. */
export const useSiteAPIOwnUse = (enabled: boolean, poll = true) =>
  useRead("/api/v1/account/site-api-usage", isOwn, enabled, poll);

/** The person has used up today's limit of the service. */
export const atLimit = (s: OwnService) => s.limit !== null && s.used >= s.limit;

/** The calendar days of a span ending today, oldest first, as the host
 * writes them. */
export function spanDays(today: string, days: number): string[] {
  const [y, m, d] = today.split("-").map(Number);
  const out: string[] = [];
  for (let back = days - 1; back >= 0; back--)
    out.push(new Date(Date.UTC(y, m - 1, d - back)).toISOString().slice(0, 10));
  return out;
}

/** A host day at local noon, for showing its date in the reader's words. */
export const dayDate = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
