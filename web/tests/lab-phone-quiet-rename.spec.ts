import { expect, test } from "./lab-host";
import { rewrite } from "./rail-worlds";

test.use({
  viewport: { width: 390, height: 1100 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
});

test("renaming the selected quiet conversation does not oscillate auto-folding", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /185|depth|React|Application error/.test(message.text())
    )
      errors.push(message.text());
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("navigation-open")).toBeVisible();
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: rewrite(await response.json(), {
        yours: 0,
        running: 0,
        quiet: 6,
        workspaces: 8,
      }),
    });
  });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const menu = page.getByTestId("navigation-open");
  await menu.click();
  const quiet = page.getByTestId("rail-quiet");
  const rows = quiet.locator('li[data-testid^="agent-item-"]');
  await expect(rows).toHaveCount(6);
  // Folding keeps the selected row. Renaming a row other than the first
  // makes it shorter than the expanded list's first (measured) row.
  const link = rows.nth(1).getByRole("link");
  const id = await rows.nth(1).getAttribute("data-testid");
  const href = await link.getAttribute("href");
  if (!id || !href) throw new Error("Missing quiet conversation");
  await link.click();
  // Choosing a conversation closes the drawer: reopen it only after that,
  // and find the conversation by its own id, not by its place in the list.
  await expect(page).toHaveURL(new URL(href, page.url()).href);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await quiet.getByTestId(id).getByTestId("rail-rename-conversation").click();
  const name = quiet.getByTestId("conversation-name-field");
  await name.fill("A draft kept through folding");
  // Cross the threshold in both directions. The original implementation
  // alternated its 40px row sample with the 34px editor and threw #185, or
  // froze the page, in a band about a dozen pixels high. Steps smaller than
  // the band find it wherever the rail's layout has moved it.
  // With no workspace list above the conversations, the drawer only
  // becomes crowded at a shorter height than the old rail did.
  const down = Array.from({ length: 76 }, (_, i) => 1100 - i * 8);
  for (const height of [...down, 1100, 500]) {
    await page.setViewportSize({ width: 390, height });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    expect(errors).toEqual([]);
    await expect(name).toHaveValue("A draft kept through folding");
    // A resize, or the page arriving late, leaves the drawer open.
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(name).toBeVisible();
  }
  await expect(quiet).toHaveAttribute("data-folded", "true");
  await expect(rows).toHaveCount(1);
  // The estimate must remain stable through later commits, not just paint.
  await name.fill("Still editing");
  await expect(name).toHaveValue("Still editing");
  expect(errors).toEqual([]);
  await expect(page.getByTestId("app-error")).toHaveCount(0);
});
