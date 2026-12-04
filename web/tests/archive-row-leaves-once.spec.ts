import type { Page, Response } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { expect, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 720 },
});
answeringTaskfleet(test);

const ids = [1, 2, 3].map(
  (n) => `pi:33333333-3333-4333-8333-${String(n).padStart(12, "0")}`,
);

const isArchive = (response: Response) => {
  const request = response.request();
  return (
    request.method() === "POST" &&
    new URL(response.url()).pathname === "/api/v1/workspaces" &&
    request.postDataJSON()?.action === "conversation_archive"
  );
};

// Holds the page's next snapshot read open in the middle of its
// construction, where a slow host spends seconds, and waits until it is held.
async function holdSnapshot(page: Page) {
  expect(
    (await page.request.get("/fixture/snapshot-hold?action=arm")).status(),
  ).toBe(204);
  await expect
    .poll(async () => {
      const reply = await page.request.get("/fixture/snapshot-hold");
      return (await reply.json()).held;
    })
    .toBe(true);
}

// A conversation archived while a snapshot read was under way leaves the
// rail once. Such a read used to come back showing the conversation still
// active although its journal position already covered the archive, so the
// row returned until the next read put it away again.
test("@archive an archived conversation leaves the rail once while a snapshot read is under way", async ({
  page,
}) => {
  test.setTimeout(60000);
  expect(
    (await page.request.get("/fixture/history?mode=several")).status(),
  ).toBe(204);
  // At 720 px a crowded rail folds Hiljaiset by itself until the person
  // chooses on this device; these rows are archived from the open list.
  await page.context().addInitScript(() => {
    try {
      if (localStorage.getItem("nah:rail-quiet-folded") === null)
        localStorage.setItem("nah:rail-quiet-folded", "0");
    } catch {
      // An opaque origin (about:blank) has no storage and no rail.
    }
  });
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  const rows = ids.map((id) =>
    page.getByRole("navigation").getByTestId(`agent-item-${id}`),
  );
  for (const row of rows) await expect(row).toBeVisible();
  // The third is archived from its own view's archive action.
  await rows[2].getByTestId("agent-link").click();
  await expect(page).toHaveURL(/\/agents\//);
  const ownArchive = page
    .locator(".ah-agent-header")
    .getByTestId("archive-conversation");
  await expect(ownArchive).toBeEnabled();

  // Every DOM change is sampled, so a row back for a single render counts.
  await page.evaluate((watched) => {
    const log: Record<string, boolean[]> = {};
    for (const id of watched) log[id] = [];
    const sample = () => {
      for (const id of watched) {
        const present = !!document.querySelector(
          `nav [data-testid="agent-item-${id}"], [role="navigation"] [data-testid="agent-item-${id}"]`,
        );
        const seen = log[id];
        if (seen[seen.length - 1] !== present) seen.push(present);
      }
    };
    sample();
    new MutationObserver(sample).observe(document.body, {
      subtree: true,
      childList: true,
    });
    (window as unknown as { railLog: typeof log }).railLog = log;
  }, ids);

  // The archive reaches the host a moment late, as over a slow route, so it
  // lands after the held read has begun observing.
  await page.route("**/api/v1/workspaces", async (route) => {
    if (route.request().postDataJSON()?.action === "conversation_archive")
      await new Promise((resolve) => setTimeout(resolve, 150));
    await route.fallback();
  });
  const snapshots: { at: number; archive: Record<string, string> }[] = [];
  page.on("response", async (response) => {
    if (new URL(response.url()).pathname !== "/api/v1/snapshot") return;
    try {
      const body = await response.json();
      snapshots.push({
        at: Date.now(),
        archive: Object.fromEntries(
          (body.agents as { agent_id: string; archive: string }[])
            .filter((a) => ids.includes(a.agent_id))
            .map((a) => [a.agent_id, a.archive]),
        ),
      });
    } catch {
      // A read the closing page abandoned has no body.
    }
  });
  // Waits until a read that finished after the release shows them archived.
  const settled = async (archived: string[], since: number) => {
    await expect
      .poll(() =>
        snapshots.some(
          (s) =>
            s.at >= since &&
            archived.every((id) => s.archive[id] === "archived"),
        ),
      )
      .toBe(true);
    // One more frame lets the page render the read it received.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(resolve)),
    );
  };

  // Two archived from their rows, one after the other, inside one read.
  await holdSnapshot(page);
  for (const row of rows.slice(0, 2)) {
    await row.hover();
    const archive = row
      .getByRole("button")
      .and(page.getByTestId("rail-archive-conversation"));
    await expect(archive).toBeEnabled();
    const reply = page.waitForResponse(isArchive);
    await archive.click();
    expect((await reply).status()).toBe(200);
  }
  let since = Date.now();
  await page.request.get("/fixture/snapshot-hold?action=release");
  await settled(ids.slice(0, 2), since);

  // The open conversation from its own archive action, inside another read.
  await holdSnapshot(page);
  const reply = page.waitForResponse(isArchive);
  await ownArchive.click();
  expect((await reply).status()).toBe(200);
  await expect(page).toHaveURL(/\/workspaces\/[^/?]+$/);
  since = Date.now();
  await page.request.get("/fixture/snapshot-hold?action=release");
  await settled(ids, since);

  for (const row of rows) await expect(row).toBeHidden();
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
  const log = await page.evaluate(
    () => (window as unknown as { railLog: Record<string, boolean[]> }).railLog,
  );
  // Present, then gone: never back in between.
  expect(log).toEqual(Object.fromEntries(ids.map((id) => [id, [true, false]])));
});
