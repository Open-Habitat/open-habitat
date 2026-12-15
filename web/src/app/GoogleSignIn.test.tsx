import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GoogleSignIn } from "./GoogleSignIn";

afterEach(() => vi.restoreAllMocks());
const attempt = "20261210T120000.000000001";
const address =
  "http://127.0.0.1:41000/oauth2callback?code=synthetic.nonce&state=synthetic";
const reply = (state: string) =>
  new Response(
    JSON.stringify({
      schema_version: 1,
      state,
      attempt_id: attempt,
      ...(state === "code"
        ? {
            verification_uri:
              "https://accounts.google.com/o/oauth2/v2/auth?response_type=code&state=synthetic",
          }
        : {}),
    }),
    { headers: { "Content-Type": "application/json" } },
  );

it("sends the pasted address once, erases it, and reports only its own completion", async () => {
  let state = "missing";
  const bodies: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    if (init?.method === "POST") state = "code";
    if (init?.method === "PUT") {
      bodies.push(String(init.body));
      state = "completed";
    }
    return reply(state);
  });
  const first = vi.fn();
  const second = vi.fn();
  const view = render(<GoogleSignIn csrf="csrf" onSignedIn={first} />);
  const start = await screen.findByTestId("google-sign-in-start");
  await waitFor(() => expect(start).not.toHaveProperty("disabled", true));
  fireEvent.click(start);
  const input = await screen.findByTestId("google-address-input");
  // Only Google's own redirect to the server's loopback is accepted.
  fireEvent.change(input, {
    target: { value: "https://evil.invalid/x?code=1" },
  });
  expect(screen.getByTestId("google-address-confirm")).toHaveProperty(
    "disabled",
    true,
  );
  fireEvent.change(input, { target: { value: address } });
  fireEvent.click(screen.getByTestId("google-address-confirm"));
  await waitFor(() => expect(first).toHaveBeenCalledTimes(1));
  expect(JSON.parse(bodies[0])).toEqual({
    attempt_id: attempt,
    callback_url: address,
  });
  view.rerender(<GoogleSignIn csrf="csrf" onSignedIn={second} />);
  expect(second).not.toHaveBeenCalled();
  expect(screen.queryByTestId("google-address-input")).toBeNull();
});

it("does not report a plan sign-in that was already stored as a new one", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    reply("completed"),
  );
  const onSignedIn = vi.fn();
  render(<GoogleSignIn csrf="csrf" onSignedIn={onSignedIn} />);
  await screen.findByTestId("google-login-state");
  await waitFor(() =>
    expect(screen.getByTestId("google-sign-in-start")).not.toHaveProperty(
      "disabled",
      true,
    ),
  );
  expect(onSignedIn).not.toHaveBeenCalled();
});

it("starts at once in the sign-in window", async () => {
  let state = "completed";
  const methods: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    methods.push(init?.method ?? "GET");
    if (init?.method === "POST") state = "code";
    if (init?.method === "PUT") state = "completed";
    return reply(state);
  });
  const onSignedIn = vi.fn();
  render(
    <GoogleSignIn
      csrf="csrf"
      window={{ onCancel: vi.fn() }}
      onSignedIn={onSignedIn}
    />,
  );
  fireEvent.change(await screen.findByTestId("google-address-input"), {
    target: { value: address },
  });
  expect(methods.filter((m) => m === "POST")).toHaveLength(1);
  fireEvent.click(screen.getByTestId("google-address-confirm"));
  await waitFor(() => expect(onSignedIn).toHaveBeenCalledTimes(1));
});

it("does not call a refused stored sign-in signed in", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    reply("completed"),
  );
  render(<GoogleSignIn csrf="csrf" refused />);
  const row = await screen.findByTestId("google-refused");
  expect(row.getAttribute("data-service-status")).toBe("waiting");
  expect(screen.queryByText("Kirjautunut")).toBeNull();
});

it("distinguishes an unreadable stored sign-in from a refusal or a lost write", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => reply("unknown"));
  render(<GoogleSignIn csrf="csrf" existingOnly />);
  const message = await screen.findByText(
    "Google-kirjautumisen tilaa ei saatu varmistettua.",
  );
  expect(
    message
      .closest("[data-service-status]")
      ?.getAttribute("data-service-status"),
  ).toBe("info");
  expect(screen.queryByTestId("google-refused")).toBeNull();
  expect(screen.getByTestId("google-sign-in-start")).not.toHaveProperty(
    "disabled",
    true,
  );
  expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
});

it("brings the field back when the host says the address is not this attempt's", async () => {
  let state = "missing";
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    if (init?.method === "POST") state = "code";
    if (init?.method === "PUT")
      return new Response(JSON.stringify({ error: "invalid_request" }), {
        status: 400,
      });
    return reply(state);
  });
  render(<GoogleSignIn csrf="csrf" />);
  const start = await screen.findByTestId("google-sign-in-start");
  await waitFor(() => expect(start).not.toHaveProperty("disabled", true));
  fireEvent.click(start);
  fireEvent.change(await screen.findByTestId("google-address-input"), {
    target: { value: address },
  });
  fireEvent.click(screen.getByTestId("google-address-confirm"));
  expect(await screen.findAllByRole("alert")).toHaveLength(1);
  // The address was not consumed: the person can paste the right one.
  expect(screen.getByTestId("google-address-input")).toBeTruthy();
});
