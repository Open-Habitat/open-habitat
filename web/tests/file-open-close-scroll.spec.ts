import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

const conversation = "/agents/pi:11111111-1111-4111-8111-111111111111";
const stream = (page: Page) => page.locator(".ah-conversation-stream");
const gap = (page: Page) =>
  stream(page).evaluate(
    (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
  );
const offset = (link: Locator) =>
  link.evaluate((el) => {
    const viewport = el.closest(".ah-conversation-stream");
    if (!viewport) throw new Error("File link is not in the conversation");
    return (
      el.getBoundingClientRect().top - viewport.getBoundingClientRect().top
    );
  });

async function openLongConversation(page: Page) {
  expect(
    (await page.request.get("/fixture/history?mode=file-scroll")).status(),
  ).toBe(204);
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(
    page.getByTestId("workspace-ordinary-dir").first(),
  ).toBeAttached();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const root = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "ordinary-dir",
  ).path;
  await writeFile(
    join(root, "README.md"),
    `# Field guide\n\n${"Pack water and a map.\n\n".repeat(60)}`,
  );
  await page.goto(conversation);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await expect.poll(() => gap(page)).toBeLessThan(2);
}

for (const width of [1440, 390]) {
  test.describe(`file link at ${width}px`, () => {
    test.use({
      baseURL: hostOrigin,
      ignoreHTTPSErrors: true,
      viewport: { width, height: 844 },
    });

    for (const following of [false, true]) {
      test(
        following
          ? "keeps following the latest reply"
          : "keeps the linked reply in place",
        async ({ page }) => {
          await openLongConversation(page);
          const link = page
            .locator('li[data-kind="assistant"]')
            .filter({
              hasText: `Synteettinen vastaus ${following ? 159 : 146}.`,
            })
            .getByRole("link", { name: "README.md" });
          if (!following) {
            const distance = await offset(link);
            await stream(page).hover();
            await page.mouse.wheel(0, Math.round(distance - 160));
            await expect
              .poll(async () => Math.abs((await offset(link)) - 160))
              .toBeLessThan(3);
            expect(await gap(page)).toBeGreaterThan(600);
          }
          const before = await offset(link);
          const expectPlace = async () => {
            if (following) await expect.poll(() => gap(page)).toBeLessThan(2);
            else
              await expect
                .poll(async () => Math.abs((await offset(link)) - before))
                .toBeLessThan(4);
          };

          await link.click();
          const preview = page.getByTestId("editor-preview");
          await expect(preview).toContainText("Field guide");
          // On the phone the preview covers the conversation; check its
          // reading position when it becomes visible again.
          if (width === 390) await expect(stream(page)).toBeHidden();
          else await expectPlace();
          await preview.hover();
          await page.mouse.wheel(0, 400);
          await expect
            .poll(() => preview.evaluate((el) => el.scrollTop))
            .toBeGreaterThan(0);
          await page.getByTestId("close-editor").click();
          await expect(stream(page)).toBeVisible();
          await expectPlace();
          if (following) {
            // Reaching the bottom once isn't enough: a smaller viewport must
            // still keep the last reply in view without reader input.
            await page.setViewportSize({ width, height: 644 });
            await expectPlace();
          } else {
            expect(await gap(page)).toBeGreaterThan(600);
          }
        },
      );
    }
  });
}
