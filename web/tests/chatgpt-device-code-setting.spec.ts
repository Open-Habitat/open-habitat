import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

// OpenAI refuses a device code while the person's ChatGPT security setting is
// off. The daemon reports a fixed reason (never the provider's text); the
// sign-in window explains the setting and the same window tries again.

const synthetic = "SYNTHETIC-PROVIDER-REFUSAL-TEXT";

async function openWindow(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page.getByTestId("message-input")).toBeVisible();
  await page.request.get("/fixture/scenario?value=pi-auth-failure");
  await page.getByTestId("message-input").fill("kokeilu");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  // The first start is refused, the second hands out a code.
  let starts = 0;
  await page.route("**/api/v1/onboarding/pi/attempt", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    starts++;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        schema_version: 1,
        attempt:
          starts === 1
            ? {
                state: "unknown",
                pi_state: "missing",
                reason: "device_code_disabled",
              }
            : {
                state: "device_code",
                pi_state: "missing",
                verification_uri: "https://auth.openai.com/codex/device",
                user_code: "TEST-ONLY-42",
              },
      }),
    });
  });
  await page.getByTestId("ai-sign-in-warning").getByRole("button").click();
  await expect(page.getByTestId("sign-in-window")).toHaveAttribute(
    "data-state",
    "openai-codex",
  );
}

async function refusedThenRetried(page: Page) {
  await openWindow(page);
  const window = page.getByTestId("sign-in-window");
  const steps = window.getByTestId("pi-device-disabled");
  await expect(steps).toBeVisible();
  await expect(steps.getByRole("listitem")).toHaveCount(3);
  await expect(window.getByTestId("pi-device-disabled-shot")).toBeVisible();
  await expect(window).not.toContainText(synthetic);
  await expect(window).not.toContainText("codex login");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(steps.getByRole("link")).toHaveAttribute(
    "href",
    "https://chatgpt.com/settings/security",
  );
  await window.getByTestId("pi-attempt-start").click();
  await expect(window.getByTestId("pi-device-code")).toHaveText("TEST-ONLY-42");
  await expect(steps).toHaveCount(0);
}

test("@chatgpt-device-code a refused device code explains the setting and retries in Finnish", async ({
  page,
}) => {
  await refusedThenRetried(page);
});

test.describe("English", () => {
  test.use({ locale: "en-GB" });
  test("@chatgpt-device-code a refused device code explains the setting and retries in English", async ({
    page,
  }) => {
    await refusedThenRetried(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  });
});
