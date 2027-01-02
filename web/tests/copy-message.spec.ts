import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
});

const link =
  "https://login.microsoftonline.com/11111111-2222-4333-8444-555555555555/v2.0/adminconsent?client_id=aaaaaaaa-0001-4000-8000-000000000001&scope=openid%20profile%20offline_access%20User.Read";
const message = {
  head: "Hello Mirva,\n\nplease approve Habitat's Microsoft 365 application for our organisation, Savipaja Oy.\n\n",
  url: link,
  tail: "\n\nThe level is Read only. Agents can read mail, Teams messages, calendar, contacts and files, but cannot change or send anything.\n\nBest regards,\nAlex",
};
const whole = `${message.head}${message.url}${message.tail}`;

test("a message fence wraps, shortens its link on screen and copies either text whole in every theme and at phone width", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/v1/agents/*/history?*", async (route) => {
    const response = await route.fetch();
    if (response.status() === 304) return route.fulfill({ response });
    const json = await response.json();
    if (json.entries)
      json.entries = [
        {
          entry_key: "copy-message-reply",
          kind: "assistant",
          content: {
            media_type: "text/plain",
            text: `Here is the message.\n\n\`\`\`message\n${whole}\n\`\`\`\n\nI have not sent it.`,
            complete: true,
          },
        },
      ];
    await route.fulfill({ response, json });
  });
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();

  for (const theme of ["light", "dark", "contrast"]) {
    await page.addInitScript((choice) => {
      localStorage.setItem("nah:theme", choice);
    }, theme);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/agents/pi:a1a1a1a1-0000-4000-8000-000000000001");
      const box = page.getByTestId("copy-message");
      await expect(box).toBeVisible();
      await expect(box).not.toHaveAttribute("role", "note");
      await expect(box.locator(".ah-agent-notice")).toHaveCount(0);
      await expect(page.getByTestId("copy-message-url")).toHaveText(link);
      await expect(page.getByTestId("copy-message-text")).toContainText(
        message.tail.trim(),
      );
      // The link is one shortened line on screen, not wrapped or overflowing
      // the box or the page.
      const layout = await box.evaluate((node) => {
        const url = node.querySelector<HTMLElement>(
          '[data-testid="copy-message-url"]',
        );
        const text = node.querySelector<HTMLElement>(
          '[data-testid="copy-message-text"]',
        );
        const column = node.parentElement?.getBoundingClientRect();
        const bounds = node.getBoundingClientRect();
        const buttons = [...node.querySelectorAll<HTMLElement>("button")].map(
          (b) => b.getBoundingClientRect(),
        );
        return {
          urlTruncated:
            !!url &&
            url.scrollWidth > url.clientWidth + 1 &&
            getComputedStyle(url).whiteSpace === "nowrap",
          boxInside:
            !!column &&
            bounds.left >= column.left - 1 &&
            bounds.right <= column.right + 1,
          buttonsInside: buttons.every(
            (b) => b.left >= bounds.left - 1 && b.right <= bounds.right + 1,
          ),
          proseWraps:
            !!text && getComputedStyle(text).overflowWrap === "anywhere",
          pageFits:
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        };
      });
      expect(layout).toEqual({
        urlTruncated: true,
        boxInside: true,
        buttonsInside: true,
        proseWraps: true,
        pageFits: true,
      });
      await page.getByTestId("copy-message-copy").click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(whole);
      await page.getByTestId("copy-message-link").click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(link);
      expect(
        (await new AxeBuilder({ page }).include(".ah-copy-message").analyze())
          .violations,
      ).toEqual([]);
    }
  }
});
