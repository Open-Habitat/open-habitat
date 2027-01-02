import type { Locator, Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { expect, test } from "./lab-host";
import { rewrite, type World } from "./rail-worlds";

// The phone drawer keeps the places as touch rows and gives the
// conversations the room below them as one scroll.

const WORLD: World = { yours: 2, running: 1, quiet: 3, workspaces: 6 };
const PLACES = [
  "place-spaces",
  "place-shares",
  "place-schedules",
  "place-browser",
  "place-resources",
];

async function open(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("navigation-open")).toBeVisible();
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const world = rewrite(await response.json(), WORLD);
    await route.fulfill({
      response,
      json: {
        ...world,
        // This layout has only established workspaces. Fresh lab folders
        // would add a New section above Quiet and change its available room.
        workspaces: world.workspaces.map((workspace) => ({
          ...workspace,
          directory_created_at: undefined,
        })),
      },
    });
  });
  await page.reload();
  await page.getByTestId("navigation-open").click();
}

const rail = (page: Page) =>
  page.getByRole("navigation").and(page.getByTestId("workspace-navigation"));

/** The box lies wholly inside the other's visible box. */
async function within(el: Locator, box: Locator) {
  const [r, b] = await Promise.all([el.boundingBox(), box.boundingBox()]);
  if (!r || !b) return false;
  return r.y >= b.y - 1 && r.y + r.height <= b.y + b.height + 1;
}

const capture = process.env.OH_VISUAL_CAPTURE === "1";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
});

test("@phone-rail the drawer gives its conversations the room under compact places", async ({
  page,
}) => {
  await open(page);
  const nav = rail(page);
  const conversations = nav.locator('li[data-testid^="agent-item-"]');
  await expect(conversations.first()).toBeVisible();
  // The workspaces are the page's, not the drawer's.
  await expect(nav.locator(".ah-workspace-row")).toHaveCount(0);
  await expect(nav.getByTestId("rail-new")).toHaveCount(0);
  // This inventory leaves enough room to open Hiljaiset automatically.
  const quiet = nav.getByTestId("rail-quiet-fold");
  await expect(quiet).toHaveAttribute("aria-expanded", "true");

  if (capture) {
    for (const height of [640, 844]) {
      await page.setViewportSize({ width: 390, height });
      await snapshot(
        page,
        `/var/tmp/agent-keep/phone-rail-nav-crowds-lists/${process.env.OH_RAIL_CAPTURE_PREFIX ?? "after"}-390x${height}`,
        { labOrigin: new URL(page.url()).origin },
      );
    }
  }

  // The places stay touch targets but do not take more than one row each.
  const boxes = [];
  for (const id of PLACES) {
    const box = await nav.getByTestId(id).boundingBox();
    if (!box) throw new Error(`Missing place ${id}`);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeLessThanOrEqual(48);
    boxes.push(box);
  }
  for (let i = 1; i < boxes.length; i++)
    expect.soft(boxes[i].y - boxes[i - 1].y).toBeLessThanOrEqual(48);

  // Under them, the conversation list scrolls as one area and nothing
  // covers a section's heading.
  const content = nav.locator(".ah-rail-content");
  const own = await nav
    .locator('[data-testid="rail-conversations"]')
    .evaluateAll((els) =>
      els.map((el) => el.scrollHeight > el.clientHeight + 1),
    );
  expect(own).toEqual([false]);
  await expect(nav.getByTestId("rail-beyond-above")).toHaveCount(0);
  await expect(nav.getByTestId("rail-beyond-below")).toHaveCount(0);
  await expect(
    nav.getByTestId("rail-yours").getByRole("heading"),
  ).toBeInViewport({ ratio: 1 });

  // The shorter head can leave room below the last row at 844 px. Test
  // the footer gap with real overflow: keep Quiet open by choice in a
  // drawer shortened by the phone browser's bars.
  await quiet.click();
  await expect(quiet).toHaveAttribute("aria-expanded", "false");
  await quiet.click();
  await expect(quiet).toHaveAttribute("aria-expanded", "true");
  await page.setViewportSize({ width: 390, height: 640 });
  await content.evaluate((el) => el.scrollTo(0, 0));
  await expect
    .poll(() => content.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);
  await expect
    .poll(() =>
      nav
        .getByTestId("rail-conversations")
        .evaluate((el) => el.scrollHeight > el.clientHeight + 1),
    )
    .toBe(false);
  await expect(nav.getByTestId("rail-beyond-below")).toHaveCount(0);
  await expect
    .poll(() => within(conversations.nth(WORLD.yours - 1), content))
    .toBe(true);
  let seen = 0;
  for (const row of await conversations.all())
    if (await within(row, content)) seen++;
  expect(seen).toBeGreaterThanOrEqual(3);
  const box = await content.boundingBox();
  if (!box) throw new Error("Missing rail content");
  const foot = box.y + box.height;
  const lastSeen = await conversations.evaluateAll(
    (els, bottom) =>
      Math.max(
        ...els
          .map((el) => el.getBoundingClientRect().bottom)
          .filter((b) => b <= bottom + 1),
      ),
    foot,
  );
  expect(foot - lastSeen).toBeLessThan(70);

  // The rest is one scroll away, with the places still in place.
  const last = conversations.last();
  expect(await within(last, content)).toBe(false);
  await last.scrollIntoViewIfNeeded();
  expect(await within(last, content)).toBe(true);
  await expect(nav.getByTestId("place-spaces")).toBeInViewport({ ratio: 1 });
});
