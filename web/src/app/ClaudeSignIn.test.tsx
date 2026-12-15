import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ClaudeSignIn } from "./ClaudeSignIn";

afterEach(() => vi.restoreAllMocks());
const attempt = "20261016T120000.000000001";
const reply = (state: string) =>
  new Response(
    JSON.stringify({
      schema_version: 1,
      state,
      attempt_id: attempt,
      ...(state === "code"
        ? {
            verification_uri:
              "https://claude.com/cai/oauth/authorize?code=true&state=synthetic",
          }
        : {}),
    }),
    { headers: { "Content-Type": "application/json" } },
  );
it("notifies only its own completed attempt once across callback identity changes", async () => {
  let state = "missing";
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    if (init?.method === "POST") state = "code";
    if (init?.method === "PUT") state = "completed";
    return reply(state);
  });
  const first = vi.fn(),
    second = vi.fn();
  const view = render(<ClaudeSignIn csrf="csrf" onSignedIn={first} />);
  const start = await screen.findByRole("button");
  await waitFor(() => expect(start).not.toHaveProperty("disabled", true));
  fireEvent.click(start);
  fireEvent.change(await screen.findByTestId("claude-code-input"), {
    target: { value: "synthetic-code#state" },
  });
  fireEvent.click(screen.getByTestId("claude-code-confirm"));
  await waitFor(() => expect(first).toHaveBeenCalledTimes(1));
  view.rerender(<ClaudeSignIn csrf="csrf" onSignedIn={second} />);
  expect(second).not.toHaveBeenCalled();
  expect(screen.queryByTestId("claude-code-input")).toBeNull();
});
it("does not escape forced onboarding because an existing native login is present", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    reply("completed"),
  );
  const onSignedIn = vi.fn();
  render(<ClaudeSignIn csrf="csrf" onSignedIn={onSignedIn} />);
  await waitFor(() =>
    expect(screen.getByRole("button")).not.toHaveProperty("disabled", true),
  );
  expect(onSignedIn).not.toHaveBeenCalled();
});
it("starts at once in the sign-in window and reports its own completion", async () => {
  let state = "completed";
  const methods: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    methods.push(init?.method ?? "GET");
    if (init?.method === "POST") state = "code";
    if (init?.method === "PUT") state = "completed";
    if (init?.method === "DELETE") state = "completed";
    return reply(state);
  });
  const onSignedIn = vi.fn();
  const onCancel = vi.fn();
  render(
    <ClaudeSignIn csrf="csrf" window={{ onCancel }} onSignedIn={onSignedIn} />,
  );
  // A stored login that Claude refused is no reason to skip the sign-in.
  fireEvent.change(await screen.findByTestId("claude-code-input"), {
    target: { value: "synthetic-code#state" },
  });
  expect(methods.filter((m) => m === "POST")).toHaveLength(1);
  fireEvent.click(screen.getByTestId("claude-code-confirm"));
  await waitFor(() => expect(onSignedIn).toHaveBeenCalledTimes(1));
  expect(onCancel).not.toHaveBeenCalled();
});
it("does not call a refused stored sign-in signed in", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    reply("completed"),
  );
  render(<ClaudeSignIn csrf="csrf" refused />);
  const row = await screen.findByTestId("claude-refused");
  expect(row.getAttribute("data-service-status")).toBe("waiting");
  expect(row.textContent).toContain("Claude hylkäsi tallennetun kirjautumisen");
  expect(row.contains(screen.getByTestId("claude-sign-in-start"))).toBe(true);
  expect(screen.queryByText("Kirjautunut")).toBeNull();
});
