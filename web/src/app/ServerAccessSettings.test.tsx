import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ServerAccessSettings } from "./ServerAccessSettings";
import { type AccessEntry, changeAccess } from "./serverAccess";

afterEach(() => vi.restoreAllMocks());

const bob: AccessEntry = {
  id: "43",
  source: "site_admin",
  state: "joined",
  username: "bob",
  login_hint: "bob",
  administrator: false,
  denied: false,
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const list = (entries: unknown[]) =>
  json({
    schema_version: 1,
    mode: "allowlist",
    runtime_admission: true,
    teams: [],
    entries,
  });

it("keeps valid people and invitation controls usable when one entry is invalid", async () => {
  let corrupt = true;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    switch (String(input)) {
      case "/api/v1/server/access":
        return list(
          corrupt ? [bob, { ...bob, id: "44", actor: "not-a-subject" }] : [bob],
        );
      case "/api/v1/server/access/invites":
        return json({ schema_version: 1, enabled: true, invites: [] });
      default:
        return json({}, 404);
    }
  });
  render(<ServerAccessSettings githubSignIn={false} csrf="csrf" />);
  expect(await screen.findByTestId("access-row-43")).toBeTruthy();
  expect(screen.queryByTestId("access-row-44")).toBeNull();
  expect(await screen.findByTestId("invite-open")).toBeTruthy();
  const warning = screen.getByTestId("access-list-warning");
  corrupt = false;
  fireEvent.click(within(warning).getByRole("button"));
  await waitFor(() =>
    expect(screen.queryByTestId("access-list-warning")).toBeNull(),
  );
});

it("settles a lost change reply when a partial read includes the affected person, without resending the change", async () => {
  const writes: string[] = [];
  let withdrawn = false;
  let corruptTarget = true;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (init?.method === "POST") {
      writes.push(url);
      withdrawn = true;
      return json(
        {
          schema_version: 1,
          error: { code: "outcome_uncertain", message: "x", retryable: false },
        },
        503,
      );
    }
    const target = !withdrawn
      ? bob
      : {
          ...bob,
          state: "withdrawn",
          denied: true,
          actor: corruptTarget ? "not-a-subject" : "42",
        };
    return list([target, { ...bob, id: "44", actor: "not-a-subject" }]);
  });
  render(<ServerAccessSettings csrf="csrf" />);
  fireEvent.click(await screen.findByTestId("access-open-43"));
  fireEvent.click(screen.getByTestId("access-remove-43"));
  fireEvent.click(screen.getByTestId("access-remove-confirm"));
  const row = () => screen.getByTestId("access-row-43");
  await waitFor(() => expect(row().dataset.pending).toBe("uncertain"));
  expect(row().dataset.state).toBe("joined");
  fireEvent.click(screen.getByTestId("access-refresh-43"));
  // The pending placeholder replaces the bad row rather than treating
  // its absence from the decoded list as a confirmed outcome.
  await waitFor(() => expect(row().dataset.state).toBe("allowed"));
  expect(row().dataset.pending).toBe("uncertain");
  corruptTarget = false;
  fireEvent.click(screen.getByTestId("access-refresh-43"));
  await waitFor(() => expect(row().dataset.state).toBe("withdrawn"));
  expect(row().dataset.pending).toBeUndefined();
  expect(writes).toEqual(["/api/v1/server/access/remove"]);
});

it("accepts a confirmed local removal with local provenance but rejects a malformed actor", async () => {
  const actor = "local:aaaaaaaaaaaaaaaaaaaaaaaaaa";
  const entry: AccessEntry = {
    ...bob,
    id: "local:bbbbbbbbbbbbbbbbbbbbbbbbbb",
    actor,
    state: "withdrawn",
    denied: true,
    removal: {
      stage: "scheduled",
      actor,
      at: "2026-12-01T10:00:00Z",
      due: "2026-12-15T10:00:00Z",
    },
  };
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(json({ schema_version: 1, entry }))
    .mockResolvedValueOnce(
      json({ schema_version: 1, entry: { ...entry, actor: "not-a-subject" } }),
    );
  const remove = () =>
    changeAccess(
      "csrf",
      { removePerson: { login: "bob", when: "grace" } },
      entry.id,
    );
  expect(await remove()).toEqual({ kind: "changed", entry });
  expect(await remove()).toEqual({ kind: "uncertain" });
});

it("settles a confirmed restore from the reply and shows a refusal on the row", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (url.endsWith("/add")) return json({ schema_version: 1, entry: bob });
    if (url.endsWith("/remove"))
      return json(
        {
          schema_version: 1,
          error: { code: "operator_owned", message: "x", retryable: false },
        },
        409,
      );
    expect(init?.method ?? "GET").toBe("GET");
    return list([{ ...bob, state: "withdrawn", denied: true }]);
  });
  render(<ServerAccessSettings githubSignIn csrf="csrf" />);
  fireEvent.click(await screen.findByTestId("access-open-43"));
  fireEvent.click(screen.getByTestId("access-restore-43"));
  const row = () => screen.getByTestId("access-row-43");
  await waitFor(() => expect(row().dataset.state).toBe("joined"));
  expect(row().dataset.pending).toBeUndefined();
  fireEvent.click(screen.getByTestId("access-remove-43"));
  fireEvent.click(screen.getByTestId("access-remove-confirm"));
  await waitFor(() => expect(row().querySelector("[role=alert]")).toBeTruthy());
  expect(row().dataset.state).toBe("joined");
});

it("does not let a list read that a change overtook undo the change", async () => {
  const carol: AccessEntry = { ...bob, id: "44", username: "carol" };
  let lost = false;
  let carolWithdrawn = false;
  let holdRead: (() => void) | undefined;
  let reads = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (init?.method === "POST") {
      const id = JSON.parse(String(init.body)).id;
      if (id === "43") {
        lost = true;
        return json(
          { schema_version: 1, error: { code: "outcome_uncertain" } },
          503,
        );
      }
      carolWithdrawn = true;
      return json({
        schema_version: 1,
        entry: { ...carol, state: "withdrawn", denied: true },
      });
    }
    expect(url).toBe("/api/v1/server/access");
    reads++;
    // Snapshot the broker as the read starts, then hold the reply.
    const snapshot = [
      lost ? { ...bob, state: "withdrawn" as const, denied: true } : bob,
      carolWithdrawn
        ? { ...carol, state: "withdrawn" as const, denied: true }
        : carol,
    ];
    if (reads === 2) await new Promise<void>((done) => (holdRead = done));
    return list(snapshot);
  });
  render(<ServerAccessSettings csrf="csrf" />);
  const row = (id: string) => screen.getByTestId(`access-row-${id}`);
  fireEvent.click(await screen.findByTestId("access-open-43"));
  fireEvent.click(screen.getByTestId("access-remove-43"));
  fireEvent.click(screen.getByTestId("access-remove-confirm"));
  await waitFor(() => expect(row("43").dataset.pending).toBe("uncertain"));
  fireEvent.click(screen.getByTestId("access-refresh-43"));
  await waitFor(() => expect(holdRead).toBeDefined());
  fireEvent.click(screen.getByTestId("access-open-44"));
  fireEvent.click(screen.getByTestId("access-remove-44"));
  fireEvent.click(screen.getByTestId("access-remove-confirm"));
  await waitFor(() => expect(row("44").dataset.state).toBe("withdrawn"));
  holdRead?.();
  await waitFor(() => expect(row("43").dataset.state).toBe("withdrawn"));
  expect(row("44").dataset.state).toBe("withdrawn");
  expect(reads).toBe(3);
});

it("sends keep_account with a withdrawal only when the administrator keeps the account", async () => {
  const bodies: unknown[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (init?.method === "POST") {
      bodies.push([String(input), JSON.parse(String(init.body))]);
      return json({
        schema_version: 1,
        entry: { ...bob, state: "withdrawn", denied: true, actor: "42" },
      });
    }
    return list([bob]);
  });
  render(<ServerAccessSettings csrf="csrf" />);
  fireEvent.click(await screen.findByTestId("access-open-43"));
  fireEvent.click(screen.getByTestId("access-remove-43"));
  fireEvent.click(screen.getByTestId("access-remove-confirm"));
  await waitFor(() => expect(bodies.length).toBe(1));
  expect(bodies[0]).toEqual(["/api/v1/server/access/remove", { id: "43" }]);
});
