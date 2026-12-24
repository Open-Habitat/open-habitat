import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  hostConfirmations,
  settleWaiting,
  waitingWrite,
} from "./adminConfirmation";
import { SiteAPIKeys } from "./SiteAPIKeys";

afterEach(() => vi.restoreAllMocks());

const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const refusal = (code: string, status: number, details?: object) =>
  json(
    {
      schema_version: 1,
      error: {
        code,
        message: "Request could not be completed",
        retryable: false,
        correlation_id: "req_00000000",
        ...(details ? { details } : {}),
      },
    },
    status,
  );

async function sendTest(reply: () => Response) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) =>
    init?.method === "POST"
      ? reply()
      : json({ schema_version: 1, services: [] }),
  );
  render(<SiteAPIKeys csrf="csrf" />);
  fireEvent.click(await screen.findByTestId("site-api-key-add"));
  for (const [field, value] of Object.entries({
    name: "Demo",
    purpose: "Generate examples",
    secret: "SYNTHETIC-DEMO-KEY-012345",
    header: "Authorization",
    prefix: "Basic",
    hosts: "api.example.test",
    path: "/check",
  }))
    fireEvent.change(screen.getByTestId(`site-api-key-${field}`), {
      target: { value },
    });
  fireEvent.click(screen.getByTestId("site-api-key-test"));
}

it.each([
  ["site_api_prefix_basic", 400],
  ["site_api_test_key_refused", 422],
  ["site_api_test_path_missing", 422],
])("says what %s asks to correct", async (code, status) => {
  await sendTest(() => refusal(code, status));
  expect((await screen.findByTestId("site-api-key-error")).dataset.reason).toBe(
    code,
  );
});

it("reports nothing when the person goes back from the sign-in", async () => {
  const release = hostConfirmations();
  try {
    await sendTest(() =>
      refusal("reauthentication_required", 403, {
        sign_in: "passkey",
        purpose: "/api/v1/server/site-api-keys/test",
      }),
    );
    await waitFor(() => expect(waitingWrite()).toBeDefined());
    settleWaiting("declined");
    const again = screen.getByTestId("site-api-key-test");
    await waitFor(() => expect(again).toHaveProperty("disabled", false));
    expect(screen.queryByTestId("site-api-key-error")).toBeNull();
  } finally {
    release();
  }
});
