import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { openHeaderPanel } from "./conversation-view";
import { expect, test } from "./worker-host";

// Opening and closing a panel (the file browser, the terminal) changes the
// conversation's width or height, or hides it while the panel covers it.
// None of that is the reader moving: the row they were reading stays where it was, and a
// conversation that followed its end keeps following it.
const long = "pi:11111111-1111-4111-8111-111111111111";
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

const stream = (page: Page) => page.locator(".ah-conversation-stream");
const gap = (page: Page) =>
  stream(page).evaluate(
    (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
  );

/** The first native row in view, by its own content. Its height in the view
 * may change with the column's width, so only the row is compared. */
const place = (page: Page) =>
  stream(page).evaluate((el) => {
    const top = el.getBoundingClientRect().top;
    for (const row of el.querySelectorAll<HTMLElement>(".ah-feed > li")) {
      const box = row.getBoundingClientRect();
      if (box.bottom > top + 8)
        return (row.textContent ?? "").replace(/\s+/g, " ").slice(0, 80);
    }
    return undefined;
  });

async function openLong(page: Page) {
  expect(
    (await page.request.get("/fixture/history?mode=search")).status(),
  ).toBe(204);
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(
    page.getByTestId("workspace-git-project").filter({ visible: true }).first(),
  ).toBeAttached();
  await page.goto(`/agents/${long}`);
  await expect(page.locator(".ah-feed")).toContainText(
    "Synteettinen vastaus 159.",
  );
  await expect.poll(() => gap(page)).toBeLessThan(2);
}

/** Reader input, so following stops as it does for a person. */
async function readBack(page: Page, distance: number) {
  await stream(page).hover();
  await page.mouse.wheel(0, -distance);
  await expect.poll(() => gap(page)).toBeGreaterThan(distance / 2);
  let before: string | undefined;
  await expect
    .poll(
      async () => {
        const now = `${await place(page)}:${await gap(page)}`;
        const same = now === before;
        before = now;
        return same;
      },
      { intervals: [250] },
    )
    .toBe(true);
  const left = await place(page);
  if (!left) throw new Error("no row in view");
  return left;
}

const editorOpen = (page: Page) =>
  page
    .getByRole("region")
    .filter({ has: page.getByTestId("editor-header") })
    .and(page.locator(".ah-editor-pane"));
const terminal = (page: Page) => page.getByTestId("terminal-panel");
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 800;

async function closeEditor(page: Page) {
  await page.getByTestId("close-editor").filter({ visible: true }).click();
  await expect(editorOpen(page)).toBeHidden();
}

/** The view is given time to do the wrong thing before it is read. */
async function settled(page: Page) {
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done(null))),
      ),
  );
  await page.waitForTimeout(400);
}

/** Opens a panel and closes it again, in each way that changes or hides
 * the conversation's column. */
const journeys: Record<string, (page: Page) => Promise<void>> = {
  "the file browser beside the conversation": async (page) => {
    await openHeaderPanel(page, "toggle-editor");
    await expect(editorOpen(page)).toBeVisible();
    await settled(page);
    await closeEditor(page);
  },
  "the file browser over the conversation and back": async (page) => {
    await openHeaderPanel(page, "toggle-editor");
    if (!isPhone(page)) await page.getByTestId("hide-conversation").click();
    await expect(stream(page)).toBeHidden();
    await settled(page);
    await page
      .getByTestId(
        isPhone(page) ? "slot-conversation" : "view-show-conversation",
      )
      .click();
    await expect(stream(page)).toBeVisible();
    await settled(page);
    if (isPhone(page)) await openHeaderPanel(page, "toggle-editor");
    await closeEditor(page);
  },
  "the file browser closed while it covers the conversation": async (page) => {
    await openHeaderPanel(page, "toggle-editor");
    if (!isPhone(page)) await page.getByTestId("hide-conversation").click();
    await expect(stream(page)).toBeHidden();
    await settled(page);
    await closeEditor(page);
  },
  // The terminal covers the conversation on a phone, and when maximized.
  "the terminal over the conversation": async (page) => {
    await openHeaderPanel(page, "toggle-terminal");
    await expect(terminal(page)).toBeVisible();
    if (!isPhone(page)) {
      await settled(page);
      await page.getByTestId("maximize-terminal").click();
    }
    await expect(stream(page)).toBeHidden();
    await settled(page);
    if (isPhone(page)) await page.getByTestId("terminal-back").click();
    else {
      await page.getByTestId("maximize-terminal").click();
      await expect(stream(page)).toBeVisible();
      await settled(page);
      await page.getByTestId("toggle-terminal").click();
    }
    await expect(terminal(page)).toHaveCount(0);
  },
};

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
]) {
  for (const [name, journey] of Object.entries(journeys)) {
    test(`@side-panel-reading-place a reader's place survives ${name} (${viewport.name})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openLong(page);
      const left = await readBack(page, 2400);
      for (let round = 0; round < 2; round++) {
        await journey(page);
        await settled(page);
        await expect.poll(() => place(page)).toBe(left);
        expect(await gap(page)).toBeGreaterThan(600);
      }
      // Still a reader's view, not one that follows from where it happens to
      // be: a later layout change does not take it to the end either.
      await page.setViewportSize({
        ...viewport,
        height: viewport.height - 200,
      });
      await settled(page);
      expect(await place(page)).toBe(left);
      expect(await gap(page)).toBeGreaterThan(600);
    });

    test(`@side-panel-reading-place a following conversation still follows after ${name} (${viewport.name})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openLong(page);
      for (let round = 0; round < 2; round++) {
        await journey(page);
        await settled(page);
        await expect.poll(() => gap(page)).toBeLessThan(2);
      }
      // Still following, not merely left at the end: a shorter window would
      // otherwise leave the last rows below the view.
      await page.setViewportSize({
        ...viewport,
        height: viewport.height - 200,
      });
      await expect.poll(() => gap(page)).toBeLessThan(2);
    });
  }
}
