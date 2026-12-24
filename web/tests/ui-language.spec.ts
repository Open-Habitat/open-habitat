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
  ja: "日本語",
};
for (const language of ["en-US", "en-GB", "zh-CN", "zh-TW", "ja"]) {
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
      const drafted = page.getByTestId(`choice-${language}`);
      await expect(drafted).toContainText(autonym);
      await expect(drafted).toContainText("Beta");
      await drafted.click();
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
  ["ja-JP", "ja"],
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

/** Notes every language the page shows from its first paint on: the tag, the
 * landing's line, and the tag at the moment the account's own frame appears. */
async function watchLanguages(page: Page) {
  await page.addInitScript(() => {
    const seen = { lines: [] as string[], frame: "" };
    Object.assign(window, { ohLanguages: seen });
    new MutationObserver(() => {
      const say = document.querySelector(".ah-landing-say");
      const line = say?.textContent?.trim();
      if (line && seen.lines.at(-1) !== line) seen.lines.push(line);
      if (!seen.frame && document.querySelector(".ah-rail"))
        seen.frame = document.documentElement.lang;
    }).observe(document, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
  });
  return () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            ohLanguages: { lines: string[]; frame: string };
          }
        ).ohLanguages,
    );
}

test("@ui-language a load shows only the language this device remembers", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings/appearance");
  await choose(page, "language-choice", "zh-TW");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  // Its messages are a file of their own, here slower than the rest.
  await page.route("**/assets/zh-TW-*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  const seen = await watchLanguages(page);
  await page.reload();
  await expect(page.getByTestId("language-choice")).toBeVisible();
  const { lines, frame } = await seen();
  expect(frame).toBe("zh-TW");
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) expect(line).toMatch(/\p{Script=Han}/u);
});

test("@ui-language a language chosen on another device shows with the first account data", async ({
  page,
}) => {
  await signIn(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "fi");
  const session = await (await page.request.get("/auth/session")).json();
  // Not through this page, whose own reads would notice the change.
  await page.goto("about:blank");
  const reply = await page.request.put("/api/v1/account/preferences", {
    headers: { Origin: hostOrigin, "X-Agent-Host-CSRF": session.csrf },
    data: { language: "zh-TW" },
  });
  expect(reply.ok()).toBe(true);
  await page.route("**/api/v1/account/preferences", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  const seen = await watchLanguages(page);
  await page.goto("/workspaces");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await expect.poll(async () => (await seen()).frame).toBe("zh-TW");
});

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
