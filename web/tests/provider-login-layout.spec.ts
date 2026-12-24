import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { confirmGitIdentity } from "./git-identity-helper";
import { createHostTest, expect } from "./worker-host";

// Preserve the real helper's code through every option's layout/axe checks.
const test = createHostTest(false, { BROWSER_HOST_HOLD_PI_DEVICE: "1" });

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
type Page = import("@playwright/test").Page;

const option = (page: Page, id: string) => page.getByTestId(`ai-option-${id}`);
const choose = (page: Page, id: string) =>
  page.getByRole("button").and(page.getByTestId(`ai-option-${id}-choose`));

async function aiStep(page: Page, offer = "all") {
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        state: "code",
        attempt_id: "20261020T120000.000000000",
        verification_uri: "https://claude.com/cai/oauth/authorize?synthetic=1",
      },
    }),
  );
  expect(
    (await page.request.get(`/fixture/onboarding?offer=${offer}`)).status(),
  ).toBe(204);
  await page.request.get("/fixture/scenario?value=pi-onboarding");
  await page.request.get("/fixture/pi-state?value=missing");
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(0).click();
  await confirmGitIdentity(page);
  await page
    .getByRole("button")
    .and(page.getByTestId("repository-proceed"))
    .click();
  await expect(
    page.getByRole("heading").and(page.getByTestId("pi-sign-in-title")),
  ).toBeVisible();
}

for (const width of [1440, 390]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`every AI option opens in place and stays reachable at ${width}px ${colorScheme} @a11y`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      // Audit settled colors, not the selection transition.
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await aiStep(page);
      const checkLayout = async () => {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        const violations = (await new AxeBuilder({ page }).analyze())
          .violations;
        expect(violations).toEqual([]);
      };
      // One heading for the step; the sign-ins bring none of their own.
      await expect(
        page.getByTestId("onboarding-card").getByRole("heading"),
      ).toHaveCount(1);
      // ChatGPT is open first; the rest are closed rows.
      await expect(choose(page, "chatgpt")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      for (const id of [
        "claude",
        "openai_key",
        "anthropic_key",
        "deepseek_key",
      ])
        await expect(choose(page, id)).toHaveAttribute(
          "aria-expanded",
          "false",
        );
      // A closed key row is one line: its billing note shows once it opens.
      await expect(
        option(page, "deepseek_key").getByText("DeepSeek laskuttaa käytöstä."),
      ).toBeHidden();
      await expect(page.getByTestId("claude-code-input")).toBeHidden();
      const start = page
        .getByRole("button")
        .and(page.getByTestId("pi-attempt-start"));
      await start.click();
      await expect(page.getByTestId("pi-device-code")).toHaveText("ABCD-1234");
      await expect(page.getByTestId("pi-device-code")).toBeVisible();
      await checkLayout();

      await choose(page, "claude").click();
      await expect(choose(page, "claude")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      await expect(choose(page, "chatgpt")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await expect(page.getByTestId("pi-device-code")).toBeHidden();
      await expect(
        page.getByRole("link").and(page.getByTestId("claude-sign-in-link")),
      ).toBeVisible();
      const code = page.getByTestId("claude-code-input");
      await code.fill("synthetic-code");
      await code.focus();
      await expect(code).toBeFocused();
      const confirm = page
        .getByRole("button")
        .and(page.getByTestId("claude-code-confirm"));
      await expect(confirm).toBeEnabled();
      await confirm.scrollIntoViewIfNeeded();
      const box = await confirm.boundingBox();
      if (!box) throw Error("Confirmation button has no layout box");
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      // Everything in the open row starts at the row text's left edge, rather
      // than floating right as the Settings row layout did in the card.
      const text = await option(page, "claude")
        .locator(".ah-ai-option-text")
        .boundingBox();
      const signIn = await page.getByTestId("claude-sign-in").boundingBox();
      if (!text || !signIn) throw Error("Claude row has no layout box");
      if (width > 600) expect(Math.abs(signIn.x - text.x)).toBeLessThan(2);
      expect(signIn.x).toBeLessThan(width / 2);
      await checkLayout();

      for (const [provider, wrong] of [
        ["openai", "sk-ant-abcdefghijklmnopqrstuvwx"],
        ["anthropic", "sk-proj-abcdefghijklmnopqrstuvwx"],
        ["deepseek", "sk-ant-abcdefghijklmnopqrstuvwx"],
      ] as const) {
        await choose(page, `${provider}_key`).click();
        const row = option(page, `${provider}_key`);
        // Only the open key row has a field.
        await expect(page.getByTestId("api-key-input")).toHaveCount(1);
        const input = row.getByTestId("api-key-input");
        const save = row
          .getByRole("button")
          .and(row.getByTestId("api-key-save"));
        await expect(input).toBeVisible();
        await expect(save).toBeDisabled();
        await input.fill(wrong);
        await expect(row.getByRole("alert")).toBeVisible();
        await expect(save).toBeDisabled();
        await input.fill(
          provider === "anthropic"
            ? "sk-ant-abcdefghijklmnopqrstuvwx"
            : "sk-abcdefghijklmnopqrstuvwx",
        );
        await expect(row.getByRole("alert")).toHaveCount(0);
        await expect(save).toBeEnabled();
        const inputBox = await input.boundingBox();
        const saveBox = await save.boundingBox();
        if (!inputBox || !saveBox) throw Error("Key field has no layout box");
        // Tallenna sits on the field's line.
        expect(Math.abs(saveBox.y - inputBox.y)).toBeLessThan(inputBox.height);
      }
      await checkLayout();

      // Back to ChatGPT: the attempt and its code are still there.
      await choose(page, "chatgpt").click();
      await expect(page.getByTestId("pi-device-code")).toHaveText("ABCD-1234");
      await expect(page.getByTestId("pi-device-code")).toBeVisible();
    });
  }
}

test("a credential read failure fills its onboarding row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route("**/api/v1/pi/credentials", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "internal", message: "failed" } }),
    }),
  );
  await aiStep(page);
  await choose(page, "anthropic_key").click();
  const row = option(page, "anthropic_key");
  await expect(row.getByTestId("api-key-input")).toBeVisible();
  const failure = row.locator(".ah-service-failure");
  await expect(failure).toBeVisible();
  expect(
    await failure.evaluate((el) => {
      const parent = el.parentElement;
      return (
        !!parent &&
        Math.abs(
          el.getBoundingClientRect().width -
            parent.getBoundingClientRect().width,
        ) <= 1
      );
    }),
  ).toBe(true);
});

test("an API key saved in its onboarding row is stored and shown by its suffix", async ({
  page,
}) => {
  await aiStep(page);
  const initial = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/v1/pi/credentials" &&
      r.request().method() === "GET",
  );
  await choose(page, "deepseek_key").click();
  // Diagnose an unavailable native fixture separately from a failed save.
  expect((await initial).status()).toBe(200);
  const row = option(page, "deepseek_key");
  const key = "sk-deepseekdeepseekdeepseekabcd";
  const receipt = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/v1/pi/credentials" &&
      r.request().method() === "POST",
  );
  await row.getByTestId("api-key-input").fill(key);
  await row.getByRole("button").and(row.getByTestId("api-key-save")).click();
  expect((await receipt).status()).toBe(200);
  const readback = await page.request.get("/api/v1/pi/credentials");
  expect(readback.status()).toBe(200);
  expect(await readback.json()).toMatchObject({
    keys: { deepseek: { present: true, suffix: "abcd" } },
  });
  const status = row.getByTestId("api-key-state");
  await expect(status).toHaveAttribute("data-present", "true");
  await expect(status).toContainText("abcd");
  await expect(status).not.toContainText(key);
  await expect(row.getByTestId("api-key-input")).toHaveValue("");
});

test("the site's default is offered alone and the person can switch to another service @a11y", async ({
  page,
}) => {
  // The site suggests the Anthropic key; root set it as the CLI does.
  await aiStep(page, "anthropic_key");
  const options = page.getByTestId("ai-options");
  const rows = options.getByRole("listitem");
  await expect(rows.filter({ visible: true })).toHaveCount(1);
  await expect(choose(page, "anthropic_key")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(
    option(page, "anthropic_key").getByTestId("ai-suggestion"),
  ).toBeVisible();
  await expect(
    option(page, "anthropic_key").getByTestId("api-key-input"),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const others = page
    .getByRole("button")
    .and(page.getByTestId("ai-others-toggle"));
  await others.click();
  await expect(others).toHaveAttribute("aria-expanded", "true");
  await expect(choose(page, "chatgpt")).toBeVisible();
  // Also exercise a registry-only choice, not just the old fixed catalog.
  const glm = choose(page, "zai");
  await expect(glm).toBeVisible();
  await glm.click();
  await expect(option(page, "zai").getByTestId("api-key-input")).toBeVisible();
  // ChatGPT's real device sign-in opens in place and gives its code.
  await choose(page, "chatgpt").click();
  await expect(choose(page, "anthropic_key")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await option(page, "chatgpt")
    .getByRole("button")
    .and(page.getByTestId("pi-attempt-start"))
    .click();
  await expect(page.getByTestId("pi-device-code")).toHaveText("ABCD-1234");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // Folding the others away returns to the suggestion; the attempt stays.
  await others.click();
  await expect(rows.filter({ visible: true })).toHaveCount(1);
  await expect(choose(page, "anthropic_key")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await others.click();
  await choose(page, "chatgpt").click();
  await expect(page.getByTestId("pi-device-code")).toHaveText("ABCD-1234");
});
