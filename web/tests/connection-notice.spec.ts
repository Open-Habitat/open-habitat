import type { BrowserContext } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// One problem, one notice. A flaky network on the person's side drops the
// connection for a second or two, many times in a row. Every read and the
// event stream fail together then, and each part of the view used to say so
// in its own words at once: the connection, the conversation's state, its
// history, the send. The frame's connection banner owns an outage: a brief
// drop shows nothing, a long one shows exactly that one notice, and the view
// recovers quietly when the network returns.
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

const banner = '[data-testid^="connection-"][data-state]';

async function openConversation(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const editor = page.getByTestId("message-input");
  await expect(editor).toBeEnabled();
  await editor.fill("ensimmäinen viesti");
  await editor.press("Enter");
  const history = page.locator('.ah-feed > li[data-kind="user"]');
  await expect(history).toHaveCount(1);
  await expect(
    page.locator(".ah-feed > li[data-kind='assistant']"),
  ).not.toHaveCount(0);
  await expect(page.getByTestId("message-input")).toBeEnabled();
  return history;
}

/** Records every notice the page shows, sampled often enough to catch a
 * flash: each notice's appearances, and the most shown at once. */
async function watchNotices(page: Page) {
  await page.evaluate(() => {
    const seen: Record<string, number> = {};
    let visible = new Set<string>();
    let most = 0;
    const sample = () => {
      const now = new Set<string>();
      for (const el of document.querySelectorAll<HTMLElement>(
        ".ah-warning, [data-testid='history-read-error'], [data-testid='history-stale']",
      )) {
        if (!el.checkVisibility()) continue;
        now.add(
          el.dataset.testid ??
            el.querySelector("strong")?.textContent ??
            el.className,
        );
      }
      for (const key of now)
        if (!visible.has(key)) seen[key] = (seen[key] ?? 0) + 1;
      visible = now;
      most = Math.max(most, now.size);
    };
    const timer = window.setInterval(sample, 25);
    Object.assign(window, {
      noticeWatch: () => ({ seen: { ...seen }, most }),
      noticeWatchStop: () => window.clearInterval(timer),
    });
  });
  return () =>
    page.evaluate(() =>
      (
        window as unknown as {
          noticeWatch: () => { seen: Record<string, number>; most: number };
        }
      ).noticeWatch(),
    );
}

async function drop(context: BrowserContext, page: Page, ms: number) {
  await context.setOffline(true);
  await page.waitForTimeout(ms);
  await context.setOffline(false);
}

for (const language of ["fi", "en"] as const) {
  test.describe(`${language}`, () => {
    test.use({ locale: language === "fi" ? "fi-FI" : "en-US" });

    test(`@connection-notice repeated short drops show at most one steady notice (${language})`, async ({
      page,
      context,
    }) => {
      const history = await openConversation(page);
      const watch = await watchNotices(page);
      // Flaky Wi-Fi: short drops with short returns between them.
      for (let i = 0; i < 4; i++) {
        await drop(context, page, 1200);
        await page.waitForTimeout(1200);
      }
      // Recovery clears the notice and shows the history again; nothing
      // follows it in a burst.
      await expect(page.locator(banner)).toHaveCount(0, { timeout: 15000 });
      await page.waitForTimeout(3000);
      const { seen, most } = await watch();
      const notices = Object.keys(seen);
      expect(
        notices.every((key) => key.startsWith("connection-")),
        JSON.stringify(seen),
      ).toBe(true);
      // Either nothing, or the one banner that appeared once and stayed.
      expect(
        Object.values(seen).every((n) => n <= 1),
        JSON.stringify(seen),
      ).toBe(true);
      expect(most).toBeLessThanOrEqual(1);
      await expect(history).toHaveCount(1);
      await expect(page.getByTestId("message-input")).toBeEnabled();
    });

    test(`@connection-notice a brief drop shows nothing (${language})`, async ({
      page,
      context,
    }) => {
      await openConversation(page);
      const watch = await watchNotices(page);
      await drop(context, page, 1000);
      await expect(page.getByTestId("message-input")).toBeEnabled({
        timeout: 15000,
      });
      await page.waitForTimeout(4000);
      expect((await watch()).seen).toEqual({});
    });

    for (const width of [1440, 390]) {
      test(`@connection-notice a long outage shows exactly one notice and recovery shows the history (${language}, ${width})`, async ({
        page,
        context,
      }) => {
        const history = await openConversation(page);
        await page.setViewportSize({ width, height: width > 600 ? 900 : 844 });
        await expect(history).toBeVisible();
        const watch = await watchNotices(page);
        await context.setOffline(true);
        await expect(page.locator(banner)).toHaveCount(1);
        // Long enough for every dependent read to fail and settle.
        await page.waitForTimeout(6000);
        await expect(page.locator(banner)).toHaveCount(1);
        expect(
          await page.locator(".ah-warning").filter({ visible: true }).count(),
        ).toBe(1);
        await expect(history).toHaveCount(1);
        await page.screenshot({
          path: `test-results/evidence/connection-notice-${language}-${width}.png`,
        });
        await context.setOffline(false);
        await expect(page.locator(banner)).toHaveCount(0, { timeout: 15000 });
        await expect(page.getByTestId("message-input")).toBeEnabled();
        await expect(
          page.locator('[aria-live="polite"]').filter({
            hasText: /Yhteys palautui\.|Connection restored\./,
          }),
        ).toHaveCount(1);
        await page.waitForTimeout(3000);
        const { seen, most } = await watch();
        expect(Object.keys(seen), JSON.stringify(seen)).toHaveLength(1);
        expect(Object.values(seen)).toEqual([1]);
        expect(most).toBe(1);
        await expect(history).toHaveCount(1);
      });
    }
  });
}
