import { hostOrigin } from "../test-ports.mjs";
import { confirmGitIdentity } from "./git-identity-helper";
import { expect, test } from "./worker-host";
import { openWorkspaceConversations, openWorkspacePage } from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

test("@workspace-slice home labels history honestly and route focus keeps keyboard ring", async ({
  page,
}) => {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page.goto("/workspaces");
  const heading = page.getByTestId("workspaces-title");
  await expect(heading).toBeFocused();
  await expect(heading).toBeVisible();
  // Mouse navigation moves screen-reader focus, but does not draw the UA's black frame.
  await expect
    .poll(() => heading.evaluate((el) => getComputedStyle(el).outlineStyle))
    .toBe("none");
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toBeVisible();
  expect(
    await focused.evaluate((el) => getComputedStyle(el).outlineStyle),
  ).toBe("solid");
  expect(
    await focused.evaluate((el) => getComputedStyle(el).outlineWidth),
  ).toBe("2px");
  await openWorkspacePage(page, "ordinary-dir");
  await openWorkspaceConversations(page, "ordinary-dir");
  const links = page.locator("main [data-matter] .cw-open");
  await expect(links.first()).toBeVisible();
  for (const link of await links.all()) {
    if ((await link.getAttribute("href"))?.startsWith("/agents/"))
      await expect(
        link.locator('[data-testid="card-read-only"]'),
      ).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // Stress the real list CSS with a synthetic long title; the host fixture's
  // short title cannot expose clipping.
  const longTitle = links.first().locator(".cw-title");
  await longTitle.evaluate((el) => {
    el.textContent = `Pitkä keskustelun otsikko ${"sisältö ".repeat(24)}`;
  });
  expect(
    await longTitle.evaluate(
      (el) => getComputedStyle(el).textOverflow === "ellipsis",
    ),
  ).toBe(true);
  const readOnly = page
    .locator("main [data-matter]")
    .filter({ has: page.locator('[data-testid="card-read-only"]') })
    .locator(".cw-open")
    .first();
  if (await readOnly.count()) {
    await readOnly.click();
    await expect(page).toHaveURL(/\/agents\//);
    await expect(page.getByTestId("workspaces-title")).toHaveCount(0);
  }
});

test("@first-use pending code keeps attempt cancellation separate from sign-out", async ({
  page,
}) => {
  try {
    await page.request.get("/fixture/scenario?value=pi-onboarding");
    await page.request.get("/fixture/pi-state?value=missing");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    await confirmGitIdentity(page);
    await expect(page.getByTestId("repository-chooser-title")).toBeVisible();
    await page.getByTestId("repository-proceed").click();
    await page.getByTestId("pi-attempt-start").click();
    await expect(page.getByTestId("pi-attempt-cancel")).toHaveClass(
      /ah-button-quiet/,
    );
    await expect(page.getByTestId("onboarding-abort")).toHaveClass(
      /ah-button-quiet/,
    );
    await page.getByTestId("pi-attempt-cancel").click();
  } finally {
    await page.request.get("/fixture/pi-state?value=missing");
    await page.request.get("/fixture/scenario?value=ready");
  }
});
