import type { Locator, Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { expect, test } from "./lab-host";
import { rewrite, type World } from "./rail-worlds";

// The phone drawer is for its lists: under the places, the workspaces and
// the conversations get the drawer's height and scroll together. The
// desktop rail's two regions left a phone's workspaces a strip of a few
// rows scrolling under their filter, and squeezed the conversations until
// an edge chip covered Sinun vuorosi's own heading.

const WORLD: World = { yours: 2, running: 1, quiet: 3, workspaces: 6 };
const PLACES = [
  "home-link",
  "rail-shares",
  "rail-schedules",
  "browser-rail-row",
  "rail-resources",
];

async function open(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("navigation-open")).toBeVisible();
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: rewrite(await response.json(), WORLD),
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

test("@phone-rail the drawer gives its lists the room under compact places", async ({
  page,
}) => {
  await open(page);
  const nav = rail(page);
  const workspaces = nav.locator(".ah-workspace-row");
  const conversations = nav.locator('li[data-testid^="agent-item-"]');
  await expect(workspaces).toHaveCount(WORLD.workspaces);
  await expect(conversations.first()).toBeVisible();
  // These conversations would push Työtilat past the drawer: Hiljaiset
  // folds itself, as the drawer's crowding rule has it.
  await expect(nav.getByTestId("rail-quiet-fold")).toHaveAttribute(
    "aria-expanded",
    "false",
  );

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

  // The places stay touch targets but do not take more than one.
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

  // Under them, the lists scroll as one area: neither list keeps a scroller
  // of its own, and nothing covers a section's heading.
  const content = nav.locator(".ah-rail-content");
  const own = await nav
    .locator(
      '[data-testid="rail-workspace-scroll"], [data-testid="rail-conversations"]',
    )
    .evaluateAll((els) =>
      els.map((el) => el.scrollHeight > el.clientHeight + 1),
    );
  expect(own).toEqual([false, false]);
  await expect(nav.getByTestId("rail-beyond-above")).toHaveCount(0);
  await expect(nav.getByTestId("rail-beyond-below")).toHaveCount(0);
  await expect(
    nav.getByTestId("rail-yours").getByRole("heading"),
  ).toBeInViewport({ ratio: 1 });

  // The lists fill the drawer under its places: the rows in sight reach
  // its foot, the workspaces' first row among them, and no list is cut
  // to a strip of its own. Five places leave a 390x844 drawer five rows.
  const rows = nav.locator('.ah-workspace-row, li[data-testid^="agent-item-"]');
  let seen = 0;
  for (const row of await rows.all()) if (await within(row, content)) seen++;
  expect(seen).toBeGreaterThanOrEqual(5);
  expect(await within(workspaces.first(), content)).toBe(true);
  const box = await content.boundingBox();
  if (!box) throw new Error("Missing rail content");
  const foot = box.y + box.height;
  const lastSeen = await rows.evaluateAll(
    (els, bottom) =>
      Math.max(
        ...els
          .map((el) => el.getBoundingClientRect().bottom)
          .filter((b) => b <= bottom + 1),
      ),
    foot,
  );
  expect(foot - lastSeen).toBeLessThan(45);

  // The rest is one scroll away, with the places still in place.
  const last = workspaces.last();
  await last.scrollIntoViewIfNeeded();
  expect(await within(last, content)).toBe(true);
  await expect(nav.getByTestId("home-link")).toBeInViewport({ ratio: 1 });

  // A phone browser's own bars leave the drawer shorter still; there the
  // conversations' region had shrunk to its heading and an edge chip.
  await page.setViewportSize({ width: 390, height: 640 });
  await content.evaluate((el) => el.scrollTo(0, 0));
  await expect(nav.getByTestId("rail-beyond-below")).toHaveCount(0);
  await expect
    .poll(() => within(conversations.nth(WORLD.yours - 1), content))
    .toBe(true);

  // The drawer opens where the open workspace is, though it lies below
  // the fold of the one scroll.
  const lastWorkspace = workspaces.last();
  const href = await lastWorkspace
    .getByRole("link")
    .first()
    .getAttribute("href");
  await page.goto(`${href}`);
  await page.getByTestId("navigation-open").click();
  await expect(lastWorkspace).toHaveAttribute("data-selected");
  await expect.poll(() => within(lastWorkspace, content)).toBe(true);
});
