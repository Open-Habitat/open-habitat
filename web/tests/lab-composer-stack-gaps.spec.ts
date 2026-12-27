import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { startEmptyConversation } from "./workspaces";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true, deviceScaleFactor: 2 });

async function signIn(page: Page) {
  await page.goto(`${labOrigin}/workspaces`);
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
}
async function create(page: Page, whileCreating?: () => Promise<void>) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const workspace = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "aurinkokello",
  );
  await page.goto(`${labOrigin}/workspaces/${workspace.workspace_id}`);
  if (!whileCreating) {
    await startEmptyConversation(page);
  } else {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/v1/conversations", async (route) => {
      if (route.request().method() === "POST") await held;
      await route.continue();
    });
    const creating = page.waitForRequest(
      (request) =>
        request.method() === "POST" &&
        request.url().endsWith("/api/v1/conversations"),
    );
    try {
      await page.getByTestId("conversation-start").click();
      await send(page, "Open the conversation with the draft on screen.");
      await creating;
      await whileCreating();
    } finally {
      release();
    }
  }
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await expect(page.getByTestId("message-input")).toBeEnabled();
}
async function send(page: Page, text: string) {
  await page.getByTestId("message-input").fill(text);
  await page.getByTestId("send").click();
}
function afterInputFrame(page: Page) {
  return page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}

for (const width of [1440, 1024, 800, 390]) {
  test(`composer stack gaps and edges at ${width}`, async ({
    page,
    browser,
  }, info) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.request.get("/fixture/conversations-reset");
    await page.request.get("/fixture/scenario?value=ready");
    await signIn(page);
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    const writer = await context.newPage();
    try {
      await signIn(writer);
      await create(writer);
      // A title longer than the column: the waiting strip must truncate it.
      await send(
        writer,
        "A reply on the other machine that names a long piece of work, so the waiting strip has more title than room at every width",
      );
      await expect(
        page.getByTestId("rail-yours").getByTestId("agent-link"),
      ).toHaveCount(1, { timeout: 25000 });
      const measure = async (name: string) => {
        const selectors = [
          ".ah-turn-working",
          '[data-testid="notice-stack"] > :not([hidden])',
          '[data-testid="composer-queue"]',
          ".ah-bg-badges",
          ".ah-next-open",
          ".ah-composer > .ah-attachment-chips",
          ".ah-cbox",
        ];
        const gaps = () =>
          page.evaluate((selectors) => {
            const boxes = selectors.flatMap((selector) => {
              const elements = Array.from(document.querySelectorAll(selector));
              return elements
                .filter((e) => e.getClientRects().length > 0)
                .map((e) => ({ selector, box: e.getBoundingClientRect() }));
            });
            return boxes.slice(1).map((part, i) => ({
              pair: `${boxes[i].selector} → ${part.selector}`,
              gap: part.box.top - boxes[i].box.bottom,
            }));
          }, selectors);
        // Every visible part shares the field's edges, inside the viewport.
        const edges = () =>
          page.evaluate((selectors) => {
            const field = document.querySelector(".ah-cbox");
            if (!field) throw new Error("missing composer field");
            const { left, right } = field.getBoundingClientRect();
            return selectors.slice(1).flatMap((selector) =>
              Array.from(document.querySelectorAll(selector))
                .filter((e) => e.getClientRects().length > 0)
                .map((e) => e.getBoundingClientRect())
                .filter(
                  (box) =>
                    Math.abs(box.left - left) > 0.5 ||
                    Math.abs(box.right - right) > 0.5 ||
                    box.left < 0 ||
                    box.right > window.innerWidth,
                )
                .map((box) => ({
                  selector,
                  left: box.left,
                  right: box.right,
                  field: [left, right],
                  viewport: window.innerWidth,
                })),
            );
          }, selectors);
        for (const theme of ["light", "dark"]) {
          await page.evaluate((value) => {
            document.documentElement.dataset.theme = value;
          }, theme);
          const capture = process.env.OH_STACK_CAPTURE;
          if (capture && ["waiting", "queued"].includes(name)) {
            const { snapshot } = await import("../lab/session.mjs");
            await snapshot(
              page,
              `${process.env.OH_STACK_CAPTURE_DIR}/${capture}-${width}-${name}-${theme}`,
              { html: false, labOrigin },
            );
          }
          if (capture !== "before")
            expect(await edges(), `${name} ${theme}`).toEqual([]);
        }
        if (process.env.OH_STACK_CAPTURE !== "before") {
          const token = await page
            .locator(".ah-composer")
            .evaluate((e) =>
              Number.parseFloat(
                getComputedStyle(e).getPropertyValue("--ah-s3"),
              ),
            );
          // The transcript follows the resized footer on the next layout frame.
          await expect
            .poll(
              async () =>
                (await gaps()).filter(({ gap }) => Math.abs(gap - token) > 0.5),
              { message: name },
            )
            .toEqual([]);
        }
      };
      await create(page, async () => {
        await expect(page.getByTestId("message-input")).toBeEnabled();
        const chooser = page.waitForEvent("filechooser");
        await page.getByTestId("attach-file").click();
        await (await chooser).setFiles({
          name: "draft.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Synthetic draft"),
        });
        await expect(
          page.locator(".ah-composer > .ah-attachment-chips"),
        ).toBeVisible();
        await expect(page.locator(".ah-bg-badges")).toHaveCount(0);
        await measure("without-chips");
        await page.getByTestId("attachment-remove").click();
      });
      await measure("idle");
      // The transcript's last row meets the stack only in a conversation that
      // sits on the composer. One started in this view grows down from its
      // first message instead (first-message-flicker), so reopen it.
      await page.reload();
      await expect(page.getByTestId("message-input")).toBeEnabled();
      await page.request.get("/fixture/scenario?value=pi-visual-hold");
      await send(page, "Hold the turn");
      if (width <= 800) {
        await expect(page.getByTestId("phone-waiting")).toBeVisible();
        await expect(page.getByTestId("next-waiting")).toBeHidden();
      } else await expect(page.getByTestId("next-waiting")).toBeVisible();
      await measure("waiting");
      await send(page, "A queued steer");
      await expect(page.getByTestId("composer-queue")).toBeVisible();
      await measure("queued");
      const attachmentFrame = () =>
        page.locator(".ah-conversation-stream").evaluate((feed) => {
          const box = (selector: string) => {
            const el = document.querySelector(selector);
            return el?.getClientRects().length
              ? el.getBoundingClientRect().toJSON()
              : null;
          };
          return {
            stream: feed.getBoundingClientRect().toJSON(),
            work: box(".ah-turn-working"),
            queue: box('[data-testid="composer-queue"]'),
            offer: box('[data-testid="next-waiting"]'),
            chips: box(".ah-attachment-chips"),
            retained: (feed as HTMLElement).style.getPropertyValue(
              "--ah-reading-space",
            ),
          };
        });
      const before = await attachmentFrame();
      let releaseUpload = () => {};
      const uploadHeld = new Promise<void>((resolve) => {
        releaseUpload = resolve;
      });
      await page.route("**/api/v1/attachments", async (route) => {
        await uploadHeld;
        await route.continue();
      });
      const chooser = page.waitForEvent("filechooser");
      await page.getByTestId("attach-file").click();
      await (await chooser).setFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("Synthetic attachment"),
      });
      let pending: Awaited<ReturnType<typeof attachmentFrame>>;
      try {
        await expect(page.getByTestId("attachment-cancel")).toBeVisible();
        // Observe the pending chip after the picker input has had its frame.
        await afterInputFrame(page);
        pending = await attachmentFrame();
      } finally {
        releaseUpload();
      }
      await expect(page.getByTestId("attachment-remove")).toBeVisible();
      await expect(page.getByTestId("next-waiting")).toHaveCount(0);
      const path = info.outputPath("attachment-frames.json");
      await writeFile(
        path,
        JSON.stringify({ before, pending, saved: await attachmentFrame() }),
      );
      await info.attach("attachment-frames", {
        path,
        contentType: "application/json",
      });
      await measure("attachment");
      await page.getByTestId("attachment-remove").click();
      // Let the host act, but deliver the receipt after the click's frame.
      // A queue update can already reach the page while the receipt waits.
      await page.route("**/clear_queue", async (route) => {
        const response = await route.fetch();
        await afterInputFrame(page);
        await route.fulfill({ response });
      });
      await page.getByTestId("composer-restore-queue").click();
      await expect(page.getByTestId("composer-queue")).toHaveCount(0);
      await expect(page.getByTestId("message-input")).toHaveValue(
        "A queued steer",
      );
      await measure("draft");
    } finally {
      await context.close();
    }
  });
}
