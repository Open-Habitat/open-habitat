import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

// A stand-in secrets companion sits behind the gateway's Microsoft
// companion routes, and Alice has a legacy Microsoft connection named in an
// organisation (test/browser-host/microsoft_companion.go).
const test = createHostTest(false, { BROWSER_HOST_MICROSOFT_COMPANION: "1" });
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const name = "person@work.example.test~e04c61f9-3b8d-4a27-9f5e-7d1a2c48b903";
const row = (page: Page) =>
  page
    .getByTestId("microsoft-protected")
    .locator(`[data-connection="${name}"]`);
const isolation = (page: Page) => row(page).getByTestId("microsoft-isolation");

async function signIn(page: Page) {
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto("/settings/agent-data");
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
  const session = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf as string,
  };
}

async function enable(page: Page, headers: Record<string, string>) {
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers,
        data: { experimental: { "microsoft-protected": true } },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
}

const held = async (page: Page) =>
  ((await (await page.request.get("/api/v1/integrations")).json())
    .microsoft_held ?? []) as string[];

const step = async (page: Page, s: "approve" | "decline" | "uncertain") =>
  expect(
    (
      await page.request.post("/fixture/microsoft-companion", {
        params: { step: s },
      })
    ).status(),
  ).toBe(204);

test("a legacy connection is labelled not isolated and moves with a fresh sign-in, then can be removed", async ({
  page,
}) => {
  const headers = await signIn(page);
  // Off by default: nothing of protected storage shows.
  await expect(page.getByTestId("microsoft-protected")).toHaveCount(0);
  await enable(page, headers);
  await expect(isolation(page)).toHaveAttribute("data-state", "not-isolated");

  await row(page).getByTestId("microsoft-protect").click();
  const dialog = page.getByTestId("microsoft-protected-dialog");
  await expect(dialog).toBeVisible();
  const intro = await new AxeBuilder({ page })
    .include('[data-testid="microsoft-protected-dialog"]')
    .analyze();
  expect(intro.violations).toEqual([]);

  const signin = page.waitForRequest(
    (r) =>
      r.url().endsWith("/api/v1/account/microsoft/companion/signin") &&
      r.method() === "POST",
  );
  await dialog.getByTestId("microsoft-protected-start").click();
  expect((await signin).postDataJSON()).toEqual({
    connection: name,
    level: "full",
  });
  // The code is the companion's, shown unchanged.
  await expect(dialog.getByTestId("microsoft-protected-code")).toHaveText(
    "FIXT-CODE",
  );
  await expect(dialog.getByTestId("microsoft-protected-uri")).toHaveAttribute(
    "href",
    "https://microsoft.com/devicelogin",
  );
  // Nothing is cut over while the code waits.
  expect(await held(page)).toEqual([]);

  // The root step comes before the daemon's.
  const order: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/v1/account/microsoft/companion/activate"))
      order.push("activate");
    if (
      r.url().endsWith("/api/v1/integrations/accounts") &&
      r.method() === "POST"
    )
      order.push(r.postDataJSON().action);
  });
  await step(page, "approve");
  await expect(dialog.getByTestId("microsoft-protected-done")).toBeVisible({
    timeout: 15_000,
  });
  expect(order).toEqual(["activate", "hold"]);
  expect(await held(page)).toEqual([name]);
  await dialog.getByTestId("microsoft-protected-close").click();
  await expect(isolation(page)).toHaveAttribute("data-state", "isolated");
  // The legacy connection is gone from the daemon's accounts.
  const list = await (await page.request.get("/api/v1/integrations")).json();
  expect(
    list.accounts.some(
      (a: { address: string; tenant_id?: string }) =>
        `${a.address}~${a.tenant_id}` === name,
    ),
  ).toBe(false);

  await row(page).getByTestId("microsoft-unprotect").click();
  await dialog.getByTestId("microsoft-protected-confirm").click();
  await expect(dialog.getByTestId("microsoft-protected-removed")).toBeVisible();
  expect(await held(page)).toEqual([]);
  await dialog.getByTestId("microsoft-protected-close").click();
  await expect(row(page)).toHaveCount(0);
});

test("a declined sign-in cuts nothing over and leaves the legacy connection working", async ({
  page,
}) => {
  const headers = await signIn(page);
  await enable(page, headers);
  let cutover = 0;
  page.on("request", (r) => {
    if (
      r.url().endsWith("/companion/activate") ||
      (r.url().endsWith("/api/v1/integrations/accounts") &&
        r.method() === "POST")
    )
      cutover++;
  });
  await row(page).getByTestId("microsoft-protect").click();
  const dialog = page.getByTestId("microsoft-protected-dialog");
  await dialog.getByTestId("microsoft-protected-start").click();
  await expect(dialog.getByTestId("microsoft-protected-code")).toBeVisible();
  await step(page, "decline");
  await expect(dialog.getByTestId("microsoft-protected-error")).toHaveAttribute(
    "data-reason",
    "declined",
  );
  await dialog.getByTestId("microsoft-protected-close").click();
  await expect(isolation(page)).toHaveAttribute("data-state", "not-isolated");
  expect(cutover).toBe(0);
  expect(await held(page)).toEqual([]);
});

test("the daemon refuses to cut over a connection the companion does not hold", async ({
  page,
}) => {
  const headers = await signIn(page);
  const [address, tenant] = name.split("~");
  const r = await page.request.post("/api/v1/integrations/accounts", {
    headers,
    data: {
      action: "hold",
      provider: "microsoft",
      address,
      tenant_id: tenant,
    },
  });
  expect(r.status()).toBe(409);
  expect((await r.json()).error.code).toBe("not_held");
  expect(await held(page)).toEqual([]);
});

test("a held connection whose rotation is uncertain asks for a fresh sign-in and works again", async ({
  page,
}) => {
  const headers = await signIn(page);
  await enable(page, headers);
  await row(page).getByTestId("microsoft-protect").click();
  const dialog = page.getByTestId("microsoft-protected-dialog");
  await dialog.getByTestId("microsoft-protected-start").click();
  await expect(dialog.getByTestId("microsoft-protected-code")).toBeVisible();
  await step(page, "approve");
  await expect(dialog.getByTestId("microsoft-protected-done")).toBeVisible({
    timeout: 15_000,
  });
  await dialog.getByTestId("microsoft-protected-close").click();
  await expect(isolation(page)).toHaveAttribute("data-state", "isolated");

  // The host went down while the native server may have rotated tokens.
  await step(page, "uncertain");
  await page.reload();
  await expect(isolation(page)).toHaveAttribute(
    "data-state",
    "signin-required",
  );
  await expect(row(page).getByTestId("microsoft-finish")).toHaveCount(0);
  await row(page).getByTestId("microsoft-signin-again").click();
  await expect(dialog).toBeVisible();
  const intro = await new AxeBuilder({ page })
    .include('[data-testid="microsoft-protected-dialog"]')
    .analyze();
  expect(intro.violations).toEqual([]);
  const signin = page.waitForRequest(
    (r) =>
      r.url().endsWith("/api/v1/account/microsoft/companion/signin") &&
      r.method() === "POST",
  );
  await dialog.getByTestId("microsoft-protected-start").click();
  expect((await signin).postDataJSON()).toEqual({
    connection: name,
    level: "full",
  });
  await expect(dialog.getByTestId("microsoft-protected-code")).toHaveText(
    "FIXT-CODE",
  );
  await step(page, "approve");
  await expect(dialog.getByTestId("microsoft-protected-done")).toBeVisible({
    timeout: 15_000,
  });
  await dialog.getByTestId("microsoft-protected-close").click();
  await expect(isolation(page)).toHaveAttribute("data-state", "isolated");
  expect(await held(page)).toEqual([name]);
});
