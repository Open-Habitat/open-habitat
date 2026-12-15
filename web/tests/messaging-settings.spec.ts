import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_MESSAGING: "1" });
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});
const api = "/api/v1/account/messaging/signal/";
const id = (page: Page, name: string) => page.getByTestId(`messaging-${name}`);

async function login(page: Page) {
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto("/settings/agent-data");
  await expect(id(page, "connect-signal")).toBeVisible();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": (
      await (await page.request.get("/auth/session")).json()
    ).csrf,
  };
}

async function code(page: Page, button: "start" | "refresh") {
  const response = page.waitForResponse(async (r) => {
    if (
      !r.ok() ||
      !(r.url().endsWith(`${api}pairing`) || r.url().endsWith(`${api}link`))
    )
      return false;
    // The dialog aborts a pairing poll still in flight when it changes
    // page; such a response has no body, and the page never showed it.
    const body = await r.json().catch(() => undefined);
    return Boolean(body?.pairing);
  });
  await id(page, button).click();
  const r = await response;
  expect(r.headers()["cache-control"]).toBe("no-store");
  await expect(page.getByTestId("device-qr")).toBeVisible();
  const stage = new URL((await r.json()).pairing.uri).searchParams.get(
    "fixture",
  );
  if (!stage) throw new Error("Missing fixture stage");
  return stage;
}

async function scan(page: Page, stage: string) {
  expect(
    (
      await page.request.post("/fixture/messaging-scan", { params: { stage } })
    ).status(),
  ).toBe(204);
}

test("refresh replaces the code; linking starts with no chat permissions", async ({
  page,
}) => {
  const headers = await login(page);
  await expect(id(page, "connect-whatsapp")).toHaveCount(0);
  await id(page, "connect-signal").click();
  await expect(id(page, "close")).toBeFocused();
  const old = await code(page, "start");
  expect(
    (await (await page.request.post(`${api}status`, { headers })).json())
      .pairing,
  ).toBeUndefined();
  // The companion answering that the attempt ended shows the expired code.
  await page.route(`**${api}pairing`, async (route) => {
    const response = await route.fetch();
    const { pairing: _pairing, ...view } = await response.json();
    await route.fulfill({ response, json: { ...view, state: "unlinked" } });
  });
  await expect(page.getByTestId("device-qr")).toHaveCount(0);
  await expect(id(page, "refresh")).toBeVisible();
  await page.unroute(`**${api}pairing`);
  const current = await code(page, "refresh");
  expect(current).not.toBe(old);
  await scan(page, old);
  expect(
    (await (await page.request.post(`${api}status`, { headers })).json()).state,
  ).toBe("linking");
  await scan(page, current);
  const dialog = page.getByRole("dialog");
  const checkboxes = dialog.getByRole("checkbox");
  await expect(checkboxes).toHaveCount(4);
  for (const [index, name] of [
    "Zoë Example",
    "Ada Example",
    "+15550109",
    /Fixture group/,
  ].entries()) {
    await expect(checkboxes.nth(index)).toHaveAccessibleName(name);
  }
  const direct = dialog.getByRole("checkbox", { name: "Zoë Example" });
  const group = dialog.getByRole("checkbox", { name: /Fixture group/ });
  await expect(direct).not.toBeChecked();
  await expect(group).toBeDisabled();
  const response = await page.request.post(`${api}status`, { headers });
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(
    (await response.json()).chats.map(
      (chat: { last_activity?: number }) => chat.last_activity,
    ),
  ).toEqual([1767268800000, 1767268799000, undefined, undefined]);
  await id(page, "save").click();
  await id(page, "edit-signal").click();
  await expect(direct).toBeEnabled();
  await direct.focus();
  await page.keyboard.press("Space");
  await expect(direct).toBeChecked();
  const search = dialog.getByRole("searchbox", {
    name: /Search chats|Hae keskusteluja/,
  });
  await search.fill("ZOE\u0308");
  await expect(checkboxes).toHaveCount(1);
  await expect(direct).toBeChecked();
  await search.fill("ADA");
  await expect(checkboxes).toHaveCount(1);
  await expect(checkboxes.first()).toHaveAccessibleName("Ada Example");
  // While the picker is open, a sync can update a name without replacing
  // the generation or losing the checked row hidden by search.
  const synced = async (route: Route) => {
    const response = await route.fetch();
    const view = await response.json();
    await route.fulfill({
      response,
      json: {
        ...view,
        chats: view.chats.map((chat: { label: string }) =>
          chat.label === "Ada Example"
            ? { ...chat, label: "Ada Synced" }
            : chat,
        ),
      },
    });
  };
  await page.route(`**${api}status`, synced);
  await expect(checkboxes.first()).toHaveAccessibleName("Ada Synced");
  await page.unroute(`**${api}status`, synced);
  await search.press("Escape");
  await expect(search).toHaveValue("");
  await expect(direct).toBeChecked();
  await search.fill("ADA");
  await expect(direct).toHaveCount(0);
  await id(page, "save").click();
  await id(page, "edit-signal").click();
  await expect(direct).toBeChecked();
  await expect(direct).toBeEnabled();
  await direct.focus();
  await page.keyboard.press("Space");
  await expect(direct).not.toBeChecked();
  await id(page, "save").click();
  await id(page, "disconnect-signal").click();
  await id(page, "close").click();
  await expect(id(page, "edit-signal")).toBeVisible();
  await id(page, "disconnect-signal").click();
  await id(page, "confirm-disconnect").click();
  await expect(id(page, "connect-signal")).toBeVisible();
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`Signal bulk selection and same-name chips at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const headers = await login(page);
    let synced = false;
    await page.route(
      /\/messaging\/signal\/(status|pairing|select)$/,
      async (route) => {
        const response = await route.fetch();
        const view = await response.json();
        await route.fulfill({
          response,
          json: {
            ...view,
            chats: view.chats.map((chat: { label: string }) => {
              switch (chat.label) {
                case "Zoë Example":
                  return {
                    ...chat,
                    label: "Aino Example",
                    number: "+15550122",
                    profile_name: "Zed",
                  };
                case "Ada Example":
                  return {
                    ...chat,
                    label: "Aino Example",
                    number: "+15550123",
                    shared_group: "Fixture group",
                  };
                case "+15550109":
                  return synced
                    ? { ...chat, label: "Aino Synced", number: chat.label }
                    : chat;
                default:
                  return { ...chat, label: "Aino group" };
              }
            }),
          },
        });
      },
    );
    await id(page, "connect-signal").click();
    await scan(page, await code(page, "start"));
    const dialog = page.getByRole("dialog");
    const checkbox = (name: string) =>
      dialog.getByRole("checkbox", { name, exact: true });
    const search = dialog.getByRole("searchbox");
    const bulk = id(page, "select-matches");
    const chip = (tail: string) =>
      dialog.getByRole("button", { name: new RegExp(tail) });
    await expect(bulk).toHaveCount(0);
    await checkbox("+15550109").focus();
    await page.keyboard.press("Space");
    await expect(checkbox("+15550109")).toBeChecked();
    await search.fill("aino");
    await bulk.click();
    await expect(chip("·0122")).toBeVisible();
    await expect(chip("·0123")).toBeVisible();
    await expect(checkbox("Aino Example ·0122")).toHaveAccessibleDescription(
      /\+15550122.*Zed/,
    );
    await expect(checkbox("Aino Example ·0123")).toHaveAccessibleDescription(
      /\+15550123.*Fixture group/,
    );
    await expect(checkbox("Aino group")).toBeDisabled();
    await expect(checkbox("Aino group")).not.toBeChecked();
    await chip("·0123").click();
    await expect(checkbox("Aino Example ·0123")).not.toBeChecked();
    synced = true;
    await expect(checkbox("Aino Synced")).toBeChecked();
    await expect(dialog.getByText(/\+15550109.*Aino Synced/)).toBeVisible();
    await id(page, "undo-matches").click();
    await expect(checkbox("Aino Example ·0122")).not.toBeChecked();
    await expect(checkbox("Aino Example ·0123")).not.toBeChecked();
    await expect(checkbox("Aino Synced")).toBeChecked();
    await search.fill("zed");
    await expect(dialog.getByRole("checkbox")).toHaveCount(1);
    await bulk.click();
    await expect(chip("·0122")).toBeVisible();
    const policy = async () =>
      (
        await (await page.request.post(`${api}status`, { headers })).json()
      ).chats
        .filter((chat: { selected: boolean }) => chat.selected)
        .map((chat: { label: string }) => chat.label);
    expect(await policy()).toEqual([]);
    const a11y = await new AxeBuilder({ page })
      .include('[data-testid="messaging-dialog"]')
      .analyze();
    expect(a11y.violations).toEqual([]);
    await id(page, "save").click();
    await expect(id(page, "saved-signal")).toHaveText(/Aino Example ·0122/);
    expect(await policy()).toEqual(["Zoë Example", "+15550109"]);
  });
}

test("narrow dialog traps focus and cancelling discards a late scan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const headers = await login(page);
  const opener = id(page, "connect-signal");
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(id(page, "close")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(id(page, "start")).toBeFocused();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="messaging-dialog"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  const stale = await code(page, "start");
  await expect(id(page, "close")).toBeFocused();
  const cancelled = page.waitForResponse(
    (response) => response.url().endsWith(`${api}cancel`) && response.ok(),
  );
  await page.keyboard.press("Escape");
  await cancelled;
  await expect(page.getByTestId("device-qr")).toHaveCount(0);
  await scan(page, stale);
  expect(
    (await (await page.request.post(`${api}status`, { headers })).json()).state,
  ).toBe("unlinked");
  await id(page, "close").click();
  await expect(opener).toBeFocused();
});

test("ending the initiating session discards its pending link", async ({
  page,
  browser,
}) => {
  const headers = await login(page);
  await id(page, "connect-signal").click();
  const stale = await code(page, "start");
  const context = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  try {
    const other = await context.newPage();
    const otherHeaders = await login(other);
    const pairing = await other.request.post(`${api}pairing`, {
      headers: otherHeaders,
    });
    expect(pairing.ok()).toBe(true);
    expect((await pairing.json()).pairing).toBeUndefined();
    expect(
      (await page.request.post("/auth/logout", { headers })).status(),
    ).toBe(204);
    await expect
      .poll(
        async () =>
          (
            await (
              await other.request.post(`${api}status`, {
                headers: otherHeaders,
              })
            ).json()
          ).state,
      )
      .toBe("unlinked");
    await scan(other, stale);
    expect(
      (
        await (
          await other.request.post(`${api}status`, { headers: otherHeaders })
        ).json()
      ).state,
    ).toBe("unlinked");
  } finally {
    await context.close();
  }
});

test("the QR countdown follows the server's lifetime, not the browser clock", async ({
  page,
}) => {
  await login(page);
  // A browser clock an hour ahead would expire an absolute deadline at once.
  await page.clock.install({ time: Date.now() + 3_600_000 });
  await id(page, "connect-signal").click();
  await code(page, "start");
  await expect(id(page, "expiry")).toHaveText(/1[01]\d s/);
  await page.clock.fastForward(5_000);
  await expect(page.getByTestId("device-qr")).toBeVisible();
  await id(page, "close").click();
});

test("chat choices are read fresh and a stale tab cannot undo a revocation", async ({
  page,
  context,
}) => {
  await login(page);
  await id(page, "connect-signal").click();
  await scan(page, await code(page, "start"));
  const direct = page.getByRole("dialog").getByRole("checkbox").nth(0);
  await expect(direct).toBeEnabled();
  await direct.focus();
  await page.keyboard.press("Space");
  await id(page, "save").click();
  await expect(id(page, "edit-signal")).toBeVisible();

  const other = await context.newPage();
  await other.goto("/settings/agent-data");
  await id(other, "edit-signal").click();
  const otherDirect = other.getByRole("dialog").getByRole("checkbox").nth(0);
  await expect(otherDirect).toBeChecked();
  // Revoke in the first tab while the second still shows the old choice.
  await id(page, "edit-signal").click();
  await expect(direct).toBeChecked();
  await expect(direct).toBeEnabled();
  await direct.focus();
  await page.keyboard.press("Space");
  await id(page, "save").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const refused = other.waitForResponse((r) =>
    r.url().endsWith(`${api}select`),
  );
  await id(other, "save").click();
  expect((await refused).status()).toBe(409);
  await expect(other.getByRole("alert")).toBeVisible();
  await expect(otherDirect).not.toBeChecked();
  await id(other, "close").click();
  // Opening the dialog again reads the saved, revoked choice.
  await id(page, "edit-signal").click();
  await expect(direct).not.toBeChecked();
  await id(page, "close").click();
  await id(page, "disconnect-signal").click();
  await id(page, "confirm-disconnect").click();
  await expect(id(page, "connect-signal")).toBeVisible();
});

test("disconnect stays reachable when status cannot be read; unseen and disabled apps stay hidden", async ({
  page,
}) => {
  await login(page);
  await id(page, "connect-signal").click();
  await scan(page, await code(page, "start"));
  await id(page, "save").click();
  await expect(id(page, "edit-signal")).toBeVisible();
  // The fixture does not offer WhatsApp; a failed read must not reveal it.
  const fail = (route: Route) =>
    route.fulfill({
      status: 503,
      json: {
        schema_version: 1,
        error: { code: "companion_unavailable", message: "", retryable: true },
      },
    });
  await page.route("**/api/v1/account/messaging/*/status", fail);
  await page.reload();
  await expect(id(page, "state-signal")).toContainText(
    /luettua|read the Signal connection status/,
  );
  await expect(id(page, "state-signal")).toHaveAttribute(
    "data-service-status",
    "info",
  );
  await expect(
    id(page, "state-signal").getByTestId("messaging-retry-signal"),
  ).toBeEnabled();
  await expect(id(page, "edit-signal")).toHaveCount(0);
  await expect(id(page, "tile-whatsapp")).toHaveCount(0);
  await id(page, "disconnect-signal").click();
  await id(page, "confirm-disconnect").click();
  await expect(id(page, "close")).toBeVisible();
  await id(page, "close").click();
  // The disconnect answer is a status, so the tile is readable again.
  await expect(id(page, "connect-signal")).toBeVisible();
  await expect(id(page, "retry-signal")).toHaveCount(0);
  await page.unroute("**/api/v1/account/messaging/*/status", fail);
});

test("an offered app whose runtime is unusable asks for the operator", async ({
  page,
}) => {
  await page.route(`**${api}status`, (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        app: "signal",
        state: "runtime_unavailable",
        chats: [],
      },
    }),
  );
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto("/settings/agent-data");
  await expect(id(page, "state-signal")).toContainText(/ylläpitäjän|Operator/);
  await expect(id(page, "state-signal")).toHaveAttribute(
    "data-service-status",
    "info",
  );
  await expect(id(page, "connect-signal")).toHaveCount(0);
  await expect(id(page, "tile-whatsapp")).toHaveCount(0);
});

test("a device still restoring keeps Disconnect and a refused disconnect is not shown as done", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const restoring = {
    schema_version: 1,
    app: "signal",
    state: "unavailable",
    chats: [],
  };
  await page.route(`**${api}status`, (route) =>
    route.fulfill({ json: restoring }),
  );
  let disconnects = 0;
  await page.route(`**${api}disconnect`, (route) => {
    disconnects++;
    return route.fulfill({
      status: 503,
      json: {
        schema_version: 1,
        error: { code: "companion_unavailable", message: "", retryable: true },
      },
    });
  });
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto("/settings/agent-data");
  await expect(id(page, "edit-signal")).toHaveCount(0);
  await id(page, "disconnect-signal").click();
  await id(page, "confirm-disconnect").click();
  const failure = id(page, "dialog-failure");
  await expect(failure).toHaveAttribute("data-service-status", "uncertain");
  await expect(failure.getByRole("alert")).toBeVisible();
  await expect(failure.getByRole("button")).toHaveCount(0);
  await expect(id(page, "confirm-disconnect")).toBeVisible();
  expect(disconnects).toBe(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
