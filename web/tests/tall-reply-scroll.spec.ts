import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1100, height: 720 },
});

const stream = (page: Page) => page.locator(".ah-conversation-stream");
const top = (page: Page) => stream(page).evaluate((el) => el.scrollTop);

async function open(page: Page) {
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page.getByTestId("message-input").fill("pitkä vastaus: koodilohkot");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const reply = page
    .getByTestId("stage-reply")
    .filter({ hasText: "Yhteenveto" });
  await expect(reply).toHaveCount(1, { timeout: 25_000 });
  await expect
    .poll(() =>
      reply.evaluate(
        (el) =>
          el.clientHeight /
          (el.closest(".ah-conversation-stream")?.clientHeight ?? 1),
      ),
    )
    .toBeGreaterThan(2);
}

for (const timing of ["settled", "turn-end"]) {
  test(`wheel-down stays in one tall reply (${timing})`, async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    if (timing === "settled") {
      await page.reload();
      await expect(
        page.getByTestId("stage-reply").filter({ hasText: "Yhteenveto" }),
      ).toHaveCount(1);
    }
    const feed = stream(page);
    await expect
      .poll(() =>
        feed.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight),
      )
      .toBeLessThan(2);
    await feed.hover();
    await page.mouse.wheel(0, -100000);
    await expect.poll(() => top(page)).toBe(0);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => top(page)).toBeGreaterThan(300);
    // A reply whose end had not settled before reload can still be unread.
    // Either floating action confirms that the view is held above the end.
    await expect(
      page.getByTestId(/^(jump-latest|jump-new-since-away)$/),
    ).toBeVisible();

    for (let step = 0; step < 4; step++) {
      const before = await top(page);
      // Model a frame in which layout catches up to the compositor before the
      // scroll handler: delay delivery of the scroll notification until after
      // a code block's pending measurement changes the feed height.
      await feed.evaluate((el, step) => {
        delete el.dataset.scrollProbe;
        el.addEventListener(
          "scroll",
          (event) => {
            event.stopImmediatePropagation();
            const moved = el.scrollTop;
            const code = el.querySelector<HTMLElement>(
              '[data-testid="stage-reply"] pre',
            );
            if (!code) throw new Error("missing code block");
            code.style.minHeight = `${200 + step * 70}px`;
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                el.dispatchEvent(new Event("scroll"));
                el.dataset.scrollProbe = String(moved);
              }),
            );
          },
          { capture: true, once: true },
        );
      }, step);
      await page.mouse.wheel(0, 120);
      await expect(feed).toHaveAttribute("data-scroll-probe", /\d/);
      const moved = Number(await feed.getAttribute("data-scroll-probe"));
      expect(moved).toBeGreaterThan(before + 60);
      expect(await top(page)).toBeGreaterThanOrEqual(moved - 1);
    }
  });
}
