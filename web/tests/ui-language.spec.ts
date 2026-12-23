import AxeBuilder from "@axe-core/playwright";
import type { Browser } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

async function signIn(page: Page, who: "Alice" | "Bob" = "Alice") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link", { name: who, exact: true }).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

const freshContext = (browser: Browser, locale: string) =>
  browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 900 },
    locale,
  });
async function choose(page: Page, group: string, id: string) {
  await page.getByTestId(group).click();
  await page.getByTestId(`choice-${id}`).click();
}

const autonyms: Record<string, string | undefined> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};
for (const language of ["en-US", "en-GB", "zh-CN", "zh-TW"]) {
  test(`@ui-language ${language} switches immediately, persists and follows the person`, async ({
    page,
    browser,
  }) => {
    await signIn(page);
    await page.goto("/settings/appearance");
    await expect(page.getByTestId("language-choice")).toHaveAttribute(
      "data-value",
      "system",
    );
    const write = page.waitForRequest(
      (r) =>
        r.url().endsWith("/api/v1/account/preferences") && r.method() === "PUT",
    );
    const autonym = autonyms[language];
    if (autonym) {
      await page.getByTestId("language-choice").click();
      const chinese = page.getByTestId(`choice-${language}`);
      await expect(chinese).toContainText(autonym);
      await expect(chinese).toContainText("Beta");
      await chinese.click();
    } else await choose(page, "language-choice", language);
    expect((await write).postDataJSON()).toEqual({ language });
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await page.getByTestId("language-choice").hover();
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-settings-row="language"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await page.reload();
    await expect(page.getByTestId("language-choice")).toHaveAttribute(
      "data-value",
      language,
    );
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    const other = await freshContext(browser, "fi-FI");
    try {
      const second = await other.newPage();
      await signIn(second);
      await expect(second.locator("html")).toHaveAttribute("lang", language);
      await second.goto("/settings/appearance");
      await expect(second.getByTestId("language-choice")).toHaveAttribute(
        "data-value",
        language,
      );
      await choose(second, "language-choice", "system");
      await expect(second.locator("html")).toHaveAttribute("lang", "fi");
    } finally {
      await other.close();
    }
  });

  test(`@ui-language administrator default ${language} reaches sign-in and people without a choice`, async ({
    page,
    browser,
  }) => {
    await signIn(page);
    await page.goto("/settings/server");
    const write = page.waitForRequest(
      (r) =>
        r.url().endsWith("/api/v1/server/administration") &&
        r.method() === "PUT",
    );
    await choose(page, "server-language-choice", language);
    expect((await write).postDataJSON()).toEqual({
      default_language: language,
    });
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await page.getByTestId("server-language-choice").hover();
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-settings-row="server-language"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    await expect(page.getByTestId("server-language-choice")).toHaveAttribute(
      "data-value",
      language,
    );
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    const other = await freshContext(browser, "fi-FI");
    try {
      const bob = await other.newPage();
      await bob.goto("/workspaces");
      await expect(bob.getByTestId("github-sign-in")).toBeVisible();
      await expect(bob.locator("html")).toHaveAttribute("lang", language);
      await bob.getByTestId("github-sign-in").click();
      await bob.getByRole("link", { name: "Bob", exact: true }).click();
      await bob.goto("/settings/appearance");
      await expect(bob.locator("html")).toHaveAttribute("lang", language);
      await choose(bob, "language-choice", "fi");
      await expect(bob.locator("html")).toHaveAttribute("lang", "fi");
    } finally {
      await other.close();
    }
  });
}

for (const [locale, language] of [
  ["en-GB", "en-GB"],
  ["en-US", "en-US"],
  ["en-AU", "en-US"],
  ["sv-SE", "en-US"],
  ["fi-FI", "fi"],
  ["zh-CN", "zh-CN"],
  ["zh-TW", "zh-TW"],
  ["zh-HK", "zh-TW"],
]) {
  test(`@ui-language System resolves browser ${locale} before and after sign-in`, async ({
    browser,
  }) => {
    const context = await freshContext(browser, locale);
    try {
      const page = await context.newPage();
      await page.goto("/workspaces");
      await expect(page.getByTestId("github-sign-in")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await signIn(page);
      await page.goto("/settings/appearance");
      await expect(page.getByTestId("language-choice")).toHaveAttribute(
        "data-value",
        "system",
      );
      await expect(page.locator("html")).toHaveAttribute("lang", language);
    } finally {
      await context.close();
    }
  });
}

test("@ui-language the pseudo-locale loads its own chunk, is local and never offered", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("nah:language-override", "en-XA"),
  );
  const writes: unknown[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/v1/account/preferences") && r.method() === "PUT")
      writes.push(r.postDataJSON());
  });
  await signIn(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "en-XA");
  await page.goto("/settings/appearance");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-XA");
  // The language row offers the selectable languages only, and the
  // person's stored choice is untouched by the override.
  await expect(page.getByTestId("language-choice")).toHaveAttribute(
    "data-value",
    "system",
  );
  await page.getByTestId("language-choice").click();
  await expect(page.getByTestId("choice-en-GB")).toBeVisible();
  await expect(page.getByTestId("choice-en-XA")).toHaveCount(0);
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});
