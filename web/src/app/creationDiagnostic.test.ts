import { afterEach, expect, it, vi } from "vitest";
import { CreationDiagnostic } from "./creationDiagnostic";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const catalog = (snapshot_id: string, ids: string[] = []) => ({
  snapshot_id,
  agents: ids.map((agent_id) => ({ agent_id })),
});
function fixture() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  const fetch = vi.fn().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", fetch);
  return {
    fetch,
    diagnostic: new CreationDiagnostic(),
    body: () => JSON.parse(fetch.mock.calls.at(-1)?.[1].body),
  };
}

it("reports aged placeholders with counts only and counts accepted snapshots rather than renders or ticks", () => {
  const { fetch, diagnostic, body } = fixture();
  diagnostic.observe(["private-session-one"], catalog("initial"), "csrf");
  vi.advanceTimersByTime(4000);
  diagnostic.observe(
    ["private-session-one", "private-session-two"],
    catalog("initial"),
    "csrf",
  );
  expect(fetch).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(body()).toMatchObject({
    read: "snapshot",
    reason: "catalog_missing",
    phase: "live",
    outcome: "ongoing",
    missing_conversations: 1,
    read_duration_ms: 5000,
    attempts: 0,
  });
  for (let i = 0; i < 50; i++)
    diagnostic.observe(
      ["private-session-one", "private-session-two"],
      catalog("initial"),
      "csrf",
    );
  diagnostic.observe(
    ["private-session-one", "private-session-two"],
    catalog("new"),
    "csrf",
  );
  vi.advanceTimersByTime(30000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(body()).toMatchObject({ missing_conversations: 2, attempts: 1 });
  diagnostic.observe(
    [],
    catalog("recovered", ["private-session-one", "private-session-two"]),
    "csrf",
  );
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(body()).toMatchObject({ outcome: "recovered", attempts: 2 });
  expect(JSON.stringify(fetch.mock.calls)).not.toContain("private-session");
  vi.advanceTimersByTime(60000);
  expect(fetch).toHaveBeenCalledTimes(3);
  diagnostic.dispose();
});

it("does not call replacement or dismissal recovery without catalog confirmation", () => {
  const { fetch, diagnostic } = fixture();
  diagnostic.observe(["one"], catalog("initial"), "csrf");
  vi.advanceTimersByTime(5000);
  expect(fetch).toHaveBeenCalledTimes(1);
  diagnostic.observe(["two"], catalog("still-missing"), "csrf");
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(5000);
  expect(fetch).toHaveBeenCalledTimes(2);
  diagnostic.observe([], catalog("also-missing"), "csrf");
  expect(fetch).toHaveBeenCalledTimes(2);
  diagnostic.dispose();
});

it("counts snapshots accepted before the age threshold and drops identity-crossing placeholders", () => {
  const { fetch, diagnostic, body } = fixture();
  diagnostic.observe(["one"], catalog("initial"), "old-csrf");
  vi.advanceTimersByTime(4000);
  diagnostic.observe(["one"], catalog("second"), "old-csrf");
  expect(fetch).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(body().attempts).toBe(1);
  diagnostic.dispose();
  vi.advanceTimersByTime(60000);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("does not report ordinary short creations", () => {
  const { fetch, diagnostic } = fixture();
  diagnostic.observe(["one"], catalog("initial"), "csrf");
  vi.advanceTimersByTime(4000);
  diagnostic.observe([], catalog("listed", ["one"]), "csrf");
  vi.advanceTimersByTime(60000);
  expect(fetch).not.toHaveBeenCalled();
  diagnostic.dispose();
});
