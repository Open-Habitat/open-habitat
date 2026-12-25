import { hostOrigin } from "../test-ports.mjs";
import { rewrite, type World } from "./rail-worlds";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_LAB: "1" });
const LITTLE: World = { yours: 3, running: 0, quiet: 5, workspaces: 6 };

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
  reducedMotion: "reduce",
});

test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function fixture(page: Page, query: string) {
  const res = await page.request.get(`/fixture/browser?${query}`);
  expect(res.status()).toBeLessThan(300);
}

const button = (page: Page, id: string) =>
  page.getByRole("button").and(page.getByTestId(id));

test.describe("desktop rail", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("@server-browser-rail the collapsed rail keeps the browser among its icons with its state mark", async ({
    page,
  }) => {
    await signIn(page);
    const row = button(page, "browser-rail-row");
    await expect(row).toBeVisible();
    await row.click();
    await expect(page.getByTestId("browser-view")).toBeVisible();
    await button(page, "browser-close").click();
    await expect(page.getByTestId("browser-view")).toHaveCount(0);
    await fixture(
      page,
      `request=${encodeURIComponent("Vahvista kirjautuminen")}&window=0`,
    );
    await expect(row).toHaveAttribute("data-state", "ask");

    await button(page, "close-navigation").click();
    const rail = page.getByTestId("workspace-navigation");
    await expect(rail).toHaveClass(/ah-rail-collapsed/);
    const collapsed = rail
      .getByRole("button")
      .and(page.getByTestId("browser-rail-row"));
    await expect(collapsed).toBeVisible();
    await expect(collapsed.locator("svg").first()).toBeVisible();
    await expect(collapsed.locator(".ah-place-dot")).toHaveAttribute(
      "data-state",
      "ask",
    );
  });

  test("@server-browser-rail the icon and tile steps give the browser the same surface as its neighbours", async ({
    page,
  }) => {
    await page.route("**/api/v1/snapshot", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: rewrite(await response.json(), LITTLE),
      });
    });
    await signIn(page);
    const rail = page.getByTestId("workspace-navigation");
    for (const [height, step] of [
      [720, "0"],
      [1000, "1"],
    ] as const) {
      await page.setViewportSize({ width: 1280, height });
      await expect(rail).toHaveAttribute("data-step", step);
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const browser = rail
          .getByRole("button")
          .and(page.getByTestId("browser-rail-row"));
        const shares = rail
          .getByRole("link")
          .and(page.getByTestId("rail-shares"));
        const style = (locator: typeof browser) =>
          locator.evaluate((el) => {
            const s = getComputedStyle(el);
            return {
              background: s.backgroundColor,
              border: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
            };
          });
        const b = await style(browser);
        const o = await style(shares);
        expect(b.background).toBe(o.background);
        expect(b.background).not.toBe("rgba(0, 0, 0, 0)");
        expect(b.border).toBe(o.border);
      }
    }
  });
});

test.describe("phone drawer", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("@server-browser-rail the browser row closes the drawer, and Back or close returns to the page", async ({
    page,
  }) => {
    await signIn(page);
    const original = page.url();
    const home = page.locator(".ah-home");
    await expect(home).toBeVisible();
    const openDrawer = () =>
      page.locator("#main").getByTestId("navigation-open").tap();
    const drawer = page.locator(".ah-shell-body");

    await openDrawer();
    await expect(drawer).toHaveClass(/ah-mobile-open/);
    await button(page, "browser-rail-row").tap();
    await expect(drawer).not.toHaveClass(/ah-mobile-open/);
    await expect(page.getByTestId("browser-view")).toBeVisible();

    await button(page, "browser-close").click();
    await expect(page.getByTestId("browser-view")).toHaveCount(0);
    await expect(home).toBeVisible();
    await expect(page).toHaveURL(original);

    await openDrawer();
    await button(page, "browser-rail-row").tap();
    await expect(page.getByTestId("browser-view")).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId("browser-view")).toHaveCount(0);
    await expect(home).toBeVisible();
    await expect(page).toHaveURL(original);
  });
});
