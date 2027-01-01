import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

// The browser uses production Settings and validates their wire replies.
// The TLS stand-in in the Go Zoom test exercises the real daemon and API.
test("Zoom is hidden without a site app and uses the shared connection card and paste dialog", async ({
  page,
}) => {
  const redirect = "http://127.0.0.1/callback";
  const attempt = "20270101T120000.000000000";
  const auth = {
    schema_version: 1,
    provider: "zoom",
    attempt_id: attempt,
    relogin: false,
  };
  const tile = page.getByTestId("integration-tile-zoom");
  const card = page.getByTestId("integration-account-zoom");
  let configured = false;
  let state = "none";
  let connected = false;
  let checks = 0;
  const account = {
    provider: "zoom",
    address: "open_habitat_zoom",
    email: "host@example.test",
    checked_at: new Date().toISOString(),
    services: [{ id: "meetings", state: "ok" }],
    sign_in: {
      expires_at: new Date(Date.now() + 1800_000).toISOString(),
      renews: true,
    },
  };
  await page
    .context()
    .route("https://zoom.us/oauth/authorize*", (route) =>
      route.fulfill({ body: "Synthetic Zoom consent" }),
    );
  await page.route("**/api/v1/integrations", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    if (configured)
      json.providers.push({
        id: "zoom",
        available: true,
        login: "pasted_redirect",
        services: ["meetings"],
      });
    if (connected) {
      json.accounts.push(account);
      json.skill = "current";
    }
    await route.fulfill({ response, json });
  });
  await page.route("**/api/v1/integrations/login*", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({
        action: "start",
        provider: "zoom",
      });
      state = "open_url";
    }
    if (request.method() === "PUT") {
      expect(request.postDataJSON()).toEqual({
        action: "redirect",
        attempt_id: attempt,
        redirect_url: `${redirect}?code=synthetic-code&state=synthetic-state`,
      });
      connected = true;
      state = "completed";
    }
    const json =
      state === "none"
        ? { schema_version: 1, state }
        : state === "open_url"
          ? {
              ...auth,
              state,
              authorization_url:
                "https://zoom.us/oauth/authorize?state=synthetic-state",
              redirect_prefix: redirect,
              expires_at: new Date(Date.now() + 60_000).toISOString(),
            }
          : { ...auth, state, address: account.address };
    await route.fulfill({ json });
  });
  await page.route("**/api/v1/integrations/accounts", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({
        action: "check",
        provider: "zoom",
        address: account.address,
      });
      checks++;
      await route.fulfill({
        json: { schema_version: 1, account, skill: "current" },
      });
    } else {
      expect(request.postDataJSON()).toEqual({
        action: "remove",
        provider: "zoom",
        address: account.address,
        delete_directories: false,
      });
      connected = false;
      await route.fulfill({
        json: {
          schema_version: 1,
          removed: { provider: "zoom", address: account.address },
          skill: "none",
          revoke_failed: true,
        },
      });
    }
  });
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto("/settings/agent-data");
  await expect(page.getByTestId("integration-tile-google")).toBeVisible();
  await expect(tile).toHaveCount(0);
  configured = true;
  await page.reload();
  await tile.getByTestId("integration-connect-open").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radiogroup")).toHaveCount(0);
  await dialog.getByTestId("integration-continue").click();
  const popupPromise = page.waitForEvent("popup");
  await dialog.getByTestId("integration-provider-link").click();
  const popup = await popupPromise;
  await expect(popup.getByText("Synthetic Zoom consent")).toBeVisible();
  await popup.close();
  await dialog
    .getByTestId("integration-redirect-input")
    .fill(`${redirect}?code=synthetic-code&state=synthetic-state`);
  await dialog.getByTestId("integration-connect").click();
  await expect(dialog.getByTestId("integration-connected")).toBeVisible();
  await dialog.getByTestId("dialog-close").click();
  await expect(card).toContainText(account.email);
  await expect(card.getByTestId("integration-sign-in")).toHaveAttribute(
    "data-renews",
    "true",
  );
  await expect(page.getByTestId("integration-add-zoom")).toHaveCount(0);
  expect(checks).toBe(0);
  await card.getByTestId("integration-recheck").click();
  await expect.poll(() => checks).toBe(1);
  await expect(card.getByTestId("integration-recheck")).toBeEnabled();
  for (const width of [390, 900, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const signInLeft = await card
      .getByTestId("integration-sign-in")
      .evaluate((el) => el.getBoundingClientRect().left);
    const addressLeft = await card
      .getByText(account.email, { exact: true })
      .evaluate((el) => el.getBoundingClientRect().left);
    expect(Math.abs(signInLeft - addressLeft)).toBeLessThanOrEqual(1);
    for (const theme of ["light", "dark"]) {
      await page
        .locator("html")
        .evaluate((root, t) => root.setAttribute("data-theme", t), theme);
      expect(
        await card.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            el.getBoundingClientRect().right <= innerWidth,
        ),
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-testid="integration-account-zoom"]')
            .analyze()
        ).violations,
      ).toEqual([]);
      if (process.env.OH_ZOOM_CAPTURE_DIR) {
        await card.screenshot({
          path: join(
            process.env.OH_ZOOM_CAPTURE_DIR,
            `after-card-${width}-${theme}.png`,
          ),
        });
      }
    }
  }
  await card.getByTestId("integration-remove-open").click();
  await page.getByTestId("integration-remove-confirm").click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText(/Zoom ei vahvistanut/)).toBeVisible();
});
