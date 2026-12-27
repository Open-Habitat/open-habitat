import { join } from "node:path";
import type { Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { startEmptyConversation } from "./workspaces";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

async function signIn(page: Page) {
  await page.request.get("/fixture/conversations-reset");
  expect(
    (await page.request.get("/fixture/scenario?value=pi-reload")).ok(),
  ).toBe(true);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
}

async function start(page: Page, text = "Read the synthetic build log.") {
  await startEmptyConversation(page, "aurinkokello");
  const field = page.getByTestId("message-input");
  await field.fill(text);
  await page.getByTestId("send").click();
  await expect(page.getByText(`Selvä. Kysyit: "${text}".`).last()).toBeVisible({
    timeout: 20_000,
  });
  return field;
}

test("reload refuses a running turn, confirms jobs, and refreshes the same conversation's commands", async ({
  page,
}) => {
  const headers = await signIn(page);
  const field = await start(page);
  const before = page.url();
  await field.fill("/skill:written-mid-conversation");
  const newSkill = page.getByTestId(
    "composer-command-skill:written-mid-conversation",
  );
  await expect(newSkill).toHaveCount(0);
  const send = page.waitForRequest((req) =>
    /\/api\/v1\/conversations\/[^/]+\/send$/.test(req.url()),
  );
  await field.fill("hidas synthetic turn");
  await page.getByTestId("send").click();
  const reloadURL = (await send).url().replace(/\/send$/, "/reload");
  await field.fill("/reload");
  const option = page.getByTestId("composer-command-reload");
  await expect(option).toHaveAttribute("aria-disabled", "true");
  const busy = await page.request.post(reloadURL, { headers, data: {} });
  expect(busy.status()).toBe(409);
  expect(await busy.json()).toMatchObject({ error: { code: "turn_running" } });
  await expect(option).not.toHaveAttribute("aria-disabled", "true", {
    timeout: 20_000,
  });
  const requests: unknown[] = [];
  page.on("request", (req) => {
    if (req.url() === reloadURL && req.method() === "POST")
      requests.push(req.postDataJSON());
  });
  await option.click();
  const dialog = page.getByTestId("reload-dialog");
  await expect(dialog).toBeVisible();
  await page.getByTestId("reload-cancel").click();
  await expect(dialog).toHaveCount(0);
  await field.fill("/skill:written-mid-conversation");
  await expect(newSkill).toHaveCount(0);
  expect(requests).toEqual([{}]);
  await field.fill("/reload");
  await option.click();
  await expect(dialog).toBeVisible();
  const done = page.waitForResponse(
    (response) => response.url() === reloadURL && response.ok(),
  );
  await page.getByTestId("reload-confirm").click();
  await done;
  await expect(page.getByTestId("reload-notice")).toHaveCount(0);
  expect(requests).toEqual([{}, {}, { confirm_jobs: true }]);
  await expect(page).toHaveURL(before);
  await field.fill("/skill:written-mid-conversation");
  await expect(newSkill).toBeVisible();
});

for (const width of [1440, 390]) {
  for (const language of ["fi", "en-US"]) {
    test(`Explain maps reload to its own card and does not reload (${width} ${language})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const headers = await signIn(page);
      for (const data of [
        { experimental: { "explain-mode": true } },
        { language },
      ]) {
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers,
              data,
            })
          ).ok(),
        ).toBe(true);
      }
      await page.reload();
      if (width === 390) await page.getByTestId("navigation-open").click();
      await start(page);
      if (width === 390) await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-explain").click();
      if (width === 390)
        await page.locator('[data-testid="close-navigation"]:visible').click();
      await page.getByTestId("command-palette").click();
      await page.getByTestId("command-search").fill("reload");
      const option = page.getByTestId("composer-command-reload");
      await option.hover();
      await expect(page.getByTestId("explain-card")).toHaveAttribute(
        "data-card",
        "L17",
      );
      const out = process.env.OH_RELOAD_CAPTURE;
      if (out)
        await snapshot(page, join(out, `explain-${width}-${language}`), {
          labOrigin: new URL(page.url()).origin,
        });
      let writes = 0;
      page.on("request", (request) => {
        if (request.url().endsWith("/reload") && request.method() === "POST")
          writes++;
      });
      await option.click();
      await expect(page.getByTestId("reload-dialog")).toHaveCount(0);
      expect(writes).toBe(0);
    });
  }
}
