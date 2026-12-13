import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import {
  headerMenuButton,
  openedConversation,
  pressHeaderRow,
} from "./conversation-view";
import { expect, test } from "./worker-host";

async function openConversation(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await openedConversation(page);
}

for (const phone of [false, true]) {
  test.describe(phone ? "phone" : "desktop", () => {
    test.use({
      baseURL: hostOrigin,
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
      hasTouch: phone,
    });

    test("Details stays open for copy, closes with Escape and an outside press, and returns focus", async ({
      page,
    }) => {
      await openConversation(page);
      if (phone) {
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(headerMenuButton(page)).toBeVisible();
      }

      const details = page
        .getByTestId("conversation-details")
        .and(page.getByRole("region"));
      const detailsButton = page
        .getByTestId("header-details")
        .and(page.getByRole("button"));
      const direct = await detailsButton.isVisible();
      const opener = direct ? detailsButton : headerMenuButton(page);
      async function openDetails() {
        if (direct) await detailsButton.click();
        else await pressHeaderRow(page, "details");
        await expect(details).toBeVisible();
      }

      await openDetails();
      const copy = details.getByRole("button", { name: /^Kopioi/ }).last();
      if (phone) await copy.tap();
      else await copy.click();
      await expect(details).toBeVisible();
      await copy.focus();
      await page.keyboard.press("Escape");
      await expect(details).toHaveCount(0);
      await expect(opener).toBeFocused();

      await openDetails();
      const outside = page.getByTestId("message-input");
      if (phone) await outside.tap();
      else {
        await outside.hover();
        await page.mouse.down();
        // Observe dismissal before mouseup, not merely by the eventual click.
        try {
          await expect(details).toHaveCount(0);
        } finally {
          await page.mouse.up();
        }
      }
      await expect(details).toHaveCount(0);
      await expect(opener).toBeFocused();
    });

    test("opening, checking and closing Details preserves following, reading position and draft", async ({
      page,
    }) => {
      await openConversation(page);
      if (phone) await page.setViewportSize({ width: 390, height: 844 });

      const draft = page.getByTestId("message-input");
      const timeline = page.getByTestId("conversation-timeline");
      // Fake Pi echoes the paragraphs, leaving enough real history to scroll.
      await draft.fill(
        Array.from({ length: 60 }, (_, i) => `Test paragraph ${i + 1}.`).join(
          "\n\n",
        ),
      );
      await page
        .getByTestId("send")
        .and(page.locator('[data-mode="send"]'))
        .click();
      await expect(
        timeline
          .getByTestId("stage-reply")
          .and(page.locator('[data-reply-kind="final"]')),
      ).toContainText("Test paragraph 60.");
      await draft.fill("Unsaved Details test draft");

      const stream = page.locator(".ah-conversation-stream");
      const details = page.locator(".ah-details-popover");
      const check = details.getByTestId("details-recheck");
      const jumpLatest = page.getByTestId("jump-latest");
      const geometry = () =>
        stream.evaluate(async (node) => {
          await new Promise<void>((ready) =>
            requestAnimationFrame(() => requestAnimationFrame(() => ready())),
          );
          const box = node.getBoundingClientRect();
          const message = node.querySelector(".ah-feed > li:last-child");
          return {
            top: box.top,
            bottom: box.bottom,
            messageTop: message?.getBoundingClientRect().top,
            scrollTop: node.scrollTop,
            tailGap: node.scrollHeight - node.clientHeight - node.scrollTop,
          };
        });
      await expect.poll(async () => (await geometry()).tailGap).toBeLessThan(2);

      for (const following of [true, false]) {
        if (!following) {
          await stream.evaluate((node) => {
            node.dispatchEvent(
              new WheelEvent("wheel", { deltaY: -350, bubbles: true }),
            );
            node.scrollTop -= 350;
          });
          await expect(jumpLatest).toBeVisible();
        }
        await expect(page.getByTestId("conversation-recheck")).toHaveCount(0);
        const before = await geometry();
        expect(before.messageTop).toBeDefined();
        if (!following) expect(before.tailGap).toBeGreaterThan(300);
        const composerBefore = await draft.boundingBox();
        const expectUnmoved = async () => {
          expect(await geometry()).toEqual(before);
          expect(await draft.boundingBox()).toEqual(composerBefore);
          await expect(draft).toHaveValue("Unsaved Details test draft");
          await expect(jumpLatest).toHaveCount(following ? 0 : 1);
        };

        await pressHeaderRow(page, "details", "keyboard");
        await expect(check).toBeVisible();
        await expectUnmoved();
        if (following) {
          // Tab from the opener without assigning focus in JS.
          for (let i = 0; i < 20; i++) {
            if (await check.evaluate((el) => el === document.activeElement))
              break;
            await page.keyboard.press("Tab");
          }
          await expect(check).toBeFocused();
        }
        const status = page.waitForResponse((response) =>
          /\/api\/v1\/conversations\/[^/]+\/status$/.test(
            new URL(response.url()).pathname,
          ),
        );
        if (following) await page.keyboard.press("Enter");
        else if (phone) await check.tap();
        else await check.click();
        expect((await status).ok()).toBe(true);
        await expect(check).not.toHaveAttribute("data-pending");
        await expect(details).toBeVisible();
        if (following) await expect(check).toBeFocused();
        await expectUnmoved();
        await page.keyboard.press("Escape");
        await expect(details).toHaveCount(0);
        await expectUnmoved();
      }
    });
  });
}
