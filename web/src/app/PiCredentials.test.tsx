import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AIConnections } from "./AIConnections";
import { PiCredentials } from "./PiCredentials";

afterEach(() => vi.restoreAllMocks());
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
const credentials = (suffix: string) => ({
  schema_version: 1,
  openai: { present: false, suffix: null },
  anthropic: { present: true, suffix },
  deepseek: { present: false, suffix: null },
  google: { present: false, suffix: null },
  subscription: { present: false },
});
const site = (copy?: object) => ({
  schema_version: 1,
  repositories: { mode: "preselected" },
  integrations: [],
  ai_account: { offer: "all" },
  instructions: { text: "", hidden: [] },
  ...(copy ? { site_key_copy: copy } : {}),
});
function host(suffix: string, copy?: object) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url === "/api/v1/pi/credentials") return json(credentials(suffix));
    if (url === "/api/v1/onboarding/site") return json(site(copy));
    if (url === "/api/v1/server/ai-settings")
      return json({
        schema_version: 1,
        region: "global",
        world: "both",
        routes: [
          {
            provider: "anthropic",
            service: "anthropic",
            payment: "api_key",
            region: "world",
            key_shape: "sk",
            us_service: true,
          },
        ],
      });
    return new Response("", { status: 503 });
  });
}
const given = (current: boolean) => ({
  provider: "anthropic",
  suffix: "7Q2x",
  at: "2026-10-24T09:00:00Z",
  current,
});

it("marks the person's key row as the site's while it is the given copy", async () => {
  host("7Q2x", given(true));
  render(<AIConnections csrf="csrf" />);
  const row = await screen.findByTestId("api-key-row-anthropic");
  await waitFor(() => expect(row.dataset.site).toBe("current"));
  expect(within(row).getByTestId("api-key-site")).toBeTruthy();
});

it("says an earlier site copy may stop working", async () => {
  host("7Q2x", given(false));
  render(<AIConnections csrf="csrf" />);
  const row = await screen.findByTestId("api-key-row-anthropic");
  await waitFor(() => expect(row.dataset.site).toBe("earlier"));
});

it("enables saving a literal Gemini key, not another provider's key or a native reference", async () => {
  host("7Q2x");
  render(<PiCredentials csrf="csrf" providers={["google"]} />);
  const input = screen.getByTestId("api-key-input");
  const save = screen.getByTestId<HTMLButtonElement>("api-key-save");
  for (const value of [`sk-${"x".repeat(32)}`, "$GEMINI_API_KEY", "AQ.short"]) {
    fireEvent.change(input, { target: { value } });
    expect(save.disabled).toBe(true);
  }
  for (const value of [`AQ.${"a".repeat(40)}`, `AIza${"z".repeat(35)}`]) {
    fireEvent.change(input, { target: { value } });
    expect(save.disabled).toBe(false);
  }
});

it("keeps a save receipt when the older inline credential read arrives last", async () => {
  let releaseRead!: (value: Response) => void;
  const stale = new Promise<Response>((resolve) => {
    releaseRead = resolve;
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, options) =>
    options?.method === "POST" ? json(credentials("abcd")) : stale,
  );
  render(<PiCredentials csrf="csrf" providers={["anthropic"]} />);
  fireEvent.change(screen.getByTestId("api-key-input"), {
    target: { value: `sk-ant-${"x".repeat(24)}abcd` },
  });
  fireEvent.click(screen.getByTestId("api-key-save"));
  const state = screen.getByTestId("api-key-state");
  await waitFor(() => expect(state.textContent).toContain("abcd"));
  await act(async () => releaseRead(json(credentials("old1"))));
  expect(state.textContent).toContain("abcd");
});

it("keeps an ended Claude sign-in visible when a site rule pauses renewal", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    switch (String(input)) {
      case "/api/v1/pi/credentials":
        return json(credentials("abcd"));
      case "/api/v1/onboarding/site":
        return json(site());
      case "/api/v1/server/ai-settings":
        return json({
          schema_version: 1,
          region: "global",
          world: "both",
          routes: [
            {
              provider: "claude-bridge",
              service: "claude",
              payment: "subscription",
              region: "world",
              us_service: true,
              rule_off: "provider",
            },
          ],
        });
      case "/api/v1/pi/claude-login":
        return json({
          schema_version: 1,
          state: "missing",
          reason: "login_ended",
        });
      default:
        return new Response("", { status: 503 });
    }
  });
  render(<AIConnections csrf="csrf" />);
  const row = await screen.findByTestId("claude-sign-in");
  expect(within(row).getByTestId("claude-refused").textContent).toContain(
    "Claude-kirjautuminen on päättynyt.",
  );
  expect(within(row).getByTestId("claude-paused").textContent).toBe("Tauolla");
  expect(
    within(row).getByTestId<HTMLButtonElement>("claude-sign-in-start").disabled,
  ).toBe(true);
});

it("a key the person changed to their own is theirs", async () => {
  host("k9Lw", given(true));
  render(<AIConnections csrf="csrf" />);
  const row = await screen.findByTestId("api-key-row-anthropic");
  await waitFor(() =>
    expect(within(row).getByTestId("api-key-suffix").textContent).toBe(
      "sk-ant-…k9Lw",
    ),
  );
  expect(row.dataset.site).toBeUndefined();
  expect(within(row).queryByTestId("api-key-site")).toBeNull();
});
