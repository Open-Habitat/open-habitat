import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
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
    return Boolean((await r.json()).pairing);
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
  await page.clock.install();
  await page.clock.fastForward(121_000);
  await expect(page.getByTestId("device-qr")).toHaveCount(0);
  // Re-align the browser clock with the fixture before requesting a fresh code.
  await page.clock.setSystemTime(new Date());
  const current = await code(page, "refresh");
  expect(current).not.toBe(old);
  await scan(page, old);
  expect(
    (await (await page.request.post(`${api}status`, { headers })).json()).state,
  ).toBe("linking");
  await scan(page, current);
  const dialog = page.getByRole("dialog");
  const checkboxes = dialog.getByRole("checkbox");
  await expect(checkboxes).toHaveCount(2);
  const direct = checkboxes.nth(0);
  const group = checkboxes.nth(1);
  await expect(direct).not.toBeChecked();
  await expect(group).toBeDisabled();
  await id(page, "save").click();
  await id(page, "edit-signal").click();
  await direct.focus();
  await page.keyboard.press("Space");
  await expect(direct).toBeChecked();
  await id(page, "save").click();
  await id(page, "edit-signal").click();
  await expect(direct).toBeChecked();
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
