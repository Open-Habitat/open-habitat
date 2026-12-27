import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { rewrite } from "./rail-worlds";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

async function login(
  page: import("@playwright/test").Page,
  name: "Alice" | "Bob",
) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page
    .getByRole("link")
    .and(
      page.locator(
        `a[href*="code=${name === "Alice" ? "42" : name === "Bob" ? "43" : "99"}"]`,
      ),
    )
    .click();
  await expect(
    page
      .getByTestId("account-menu-trigger")
      .or(page.getByTestId("navigation-open"))
      .filter({ visible: true }),
  ).toBeVisible();
}

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", "en-US"]) {
    test.describe(`feedback card ${width} ${locale}`, () => {
      test.use({
        viewport: { width, height: 900 },
        locale,
        hasTouch: width === 390,
        isMobile: width === 390,
      });
      test("@lab feedback entry explains and opens the shared panel", async ({
        page,
      }) => {
        await login(page, "Alice");
        if (width === 390) await page.getByTestId("navigation-open").tap();
        await page.getByTestId("account-menu-trigger").click();
        await page.getByTestId("menu-explain").click();
        const trigger = page.getByTestId("account-menu-trigger");
        if (width === 390) {
          await trigger.tap();
          await trigger.tap();
          await page.getByTestId("menu-feedback").tap();
        } else {
          await trigger.click();
          await page.getByTestId("menu-feedback").hover();
        }
        await expect(page.getByTestId("explain-card")).toHaveAttribute(
          "data-card",
          "S42",
        );
        if (process.env.OH_ACCOUNT_MENU_CAPTURE)
          await snapshot(
            page,
            `${process.env.OH_ACCOUNT_MENU_CAPTURE}/card-${locale}-${width}`,
          );
        if (width === 390) await page.getByTestId("menu-feedback").tap();
        else await page.getByTestId("menu-feedback").click();
        await expect(page.getByTestId("general-text")).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(
          width === 390 ? page.getByTestId("menu-feedback") : trigger,
        ).toBeFocused();
        await expect(page.getByTestId("general-feedback")).toHaveCount(0);
      });
    });
  }
}

test("@lab admin and non-admin account menus reflect host role", async ({
  page,
}) => {
  // Role fixtures alter only the host's server-info response; no browser inference.
  let administrator = true;
  await page.route("**/api/v1/server", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), administrator },
    });
  });
  await login(page, "Alice");
  const account = page
    .getByRole("button")
    .and(page.getByTestId("account-menu-trigger"));
  await account.click();
  await expect(
    page.getByRole("menuitem").and(page.getByTestId("menu-administration")),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation").getByTestId("menu-administration"),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("menu-settings")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("menu-administration")).toBeFocused();
  expect(
    (await new AxeBuilder({ page }).include(".ah-account-menu").analyze())
      .violations,
  ).toEqual([]);
  await page.keyboard.press("End");
  await expect(page.getByTestId("menu-feedback")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("general-text")).toBeFocused();
  await expect(page.locator(".ah-account-menu")).toHaveCount(0);
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="general-feedback"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  if (process.env.OH_ACCOUNT_MENU_CAPTURE)
    await snapshot(
      page,
      `${process.env.OH_ACCOUNT_MENU_CAPTURE}/feedback-desktop`,
    );
  const panel = await page.getByTestId("general-feedback").boundingBox();
  if (!panel) throw new Error("Feedback panel missing");
  expect(panel.y).toBeGreaterThanOrEqual(0);
  expect(panel.y + panel.height).toBeLessThanOrEqual(
    await page.evaluate(() => innerHeight),
  );
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();
  administrator = false;
  await page.reload();
  await expect(account).toBeVisible();
  await account.click();
  await expect(
    page.getByRole("menuitem").and(page.getByTestId("menu-administration")),
  ).toHaveCount(0);
});

test("@lab long rail, workspace actions, drawer and four visual states", async ({
  page,
}) => {
  await page.route("**/api/v1/server", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), administrator: true },
    });
  });
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: rewrite(await response.json(), {
        yours: 45,
        running: 0,
        quiet: 0,
        workspaces: 8,
      }),
    });
  });
  await login(page, "Alice");
  const account = page
    .getByRole("button")
    .and(page.getByTestId("account-menu-trigger"));
  const list = page.getByTestId("rail-conversations");
  await expect(list.getByTestId(/^agent-item-/)).toHaveCount(45);
  await list.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect
    .poll(() => list.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  const positions = await page.evaluate(() => {
    const rail = document.querySelector(".ah-rail")?.getBoundingClientRect();
    const button = document
      .querySelector("[data-account-controls] button")
      ?.getBoundingClientRect();
    if (!rail || !button) throw new Error("Account rail missing");
    return {
      railBottom: rail.bottom,
      buttonBottom: button.bottom,
      buttonTop: button.top,
    };
  });
  expect(positions.buttonBottom).toBeLessThanOrEqual(positions.railBottom);
  expect(positions.railBottom - positions.buttonBottom).toBeLessThan(30);
  expect(positions.buttonTop).toBeGreaterThan(0);
  await list.evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(page.getByTestId("new-conversation-plus")).toBeVisible();
  await expect(
    page.getByRole("button").and(page.getByTestId("workspace-menu")),
  ).toHaveCount(0);
  await page
    .getByRole("button")
    .and(page.getByTestId("workspace-create"))
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goBack();
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate((choice) => {
      localStorage.setItem("nah:theme", choice);
      document.documentElement.dataset.theme = choice;
    }, theme);
    await account.click();
    await page.locator("main").evaluate((element) => {
      element.scrollTop += 150;
      element.dispatchEvent(new Event("scroll"));
    });
    await expect(
      page.getByRole("menuitem").and(page.getByTestId("menu-settings")),
    ).toBeVisible();
    await page.locator("main").evaluate((element) => {
      element.scrollTop = 0;
    });
    if (process.env.OH_ACCOUNT_MENU_CAPTURE)
      await snapshot(
        page,
        `${process.env.OH_ACCOUNT_MENU_CAPTURE}/desktop-${theme}`,
      );
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .getByRole("button")
      .and(page.getByTestId("navigation-open"))
      .click();
    await expect(account).toBeVisible();
    await account.click();
    if (process.env.OH_ACCOUNT_MENU_CAPTURE)
      await snapshot(
        page,
        `${process.env.OH_ACCOUNT_MENU_CAPTURE}/phone-${theme}`,
      );
    await page.getByTestId("menu-feedback").click();
    await expect(page.getByTestId("general-text")).toBeFocused();
    if (process.env.OH_ACCOUNT_MENU_CAPTURE)
      await snapshot(
        page,
        `${process.env.OH_ACCOUNT_MENU_CAPTURE}/feedback-phone-${theme}`,
      );
    await page.getByTestId("general-text").fill("Synthetic feedback draft");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("general-nudge")).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId("menu-feedback")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(account).toBeFocused();
    await page
      .getByRole("button")
      .and(page.getByTestId("close-navigation"))
      .click();
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  await page.getByTestId("new-conversation-plus").click();
  await expect(page).toHaveURL(/\/workspaces\/ws_.*\?conversation=new$/);
});

test("@lab the account bar spans the places strip and the sidebar", async ({
  page,
}) => {
  await login(page, "Alice");
  const nav = page.getByTestId("workspace-navigation");
  const geometry = () =>
    page.evaluate(() => {
      const rail = document.querySelector(
        '[data-testid="workspace-navigation"]',
      );
      const foot = rail?.querySelector(".ah-rail-foot");
      const strip = rail?.querySelector(".ah-nsp-strip");
      const trigger = rail?.querySelector(
        '[data-testid="account-menu-trigger"]',
      );
      if (!rail || !foot || !strip || !trigger)
        throw new Error("Missing rail geometry");
      const railBox = rail.getBoundingClientRect();
      const footBox = foot.getBoundingClientRect();
      const stripBox = strip.getBoundingClientRect();
      const triggerBox = trigger.getBoundingClientRect();
      return {
        railLeft: railBox.left,
        railRight: railBox.right,
        footLeft: footBox.left,
        footRight: footBox.right,
        footTop: footBox.top,
        footBottom: footBox.bottom,
        stripBottom: stripBox.bottom,
        stripScrolls: strip.scrollHeight > strip.clientHeight + 1,
        triggerLeft: triggerBox.left,
        triggerRight: triggerBox.right,
        triggerTop: triggerBox.top,
        triggerBottom: triggerBox.bottom,
        viewportHeight: innerHeight,
      };
    });

  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const g = await geometry();
    expect(g.railLeft).toBeLessThanOrEqual(1);
    expect(Math.abs(g.footLeft - g.railLeft)).toBeLessThanOrEqual(1);
    expect(Math.abs(g.footRight - g.railRight)).toBeLessThanOrEqual(1);
    expect(g.stripBottom).toBeLessThanOrEqual(g.footTop + 1);
    // The button spans the bar too, with the same margin at both ends.
    expect(g.triggerLeft - g.railLeft).toBeLessThanOrEqual(12);
    expect(g.railRight - g.triggerRight).toBeLessThanOrEqual(12);
    expect(g.triggerRight).toBeLessThanOrEqual(g.footRight);
    expect(g.triggerTop).toBeGreaterThanOrEqual(g.footTop);
    expect(g.triggerBottom).toBeLessThanOrEqual(g.footBottom + 1);
    expect(g.triggerBottom).toBeLessThanOrEqual(g.viewportHeight);
  }

  // The account menu still fits whole in a 500 px high window.
  await page.setViewportSize({ width: 1280, height: 500 });
  const account = page
    .getByRole("button")
    .and(page.getByTestId("account-menu-trigger"));
  await account.click();
  await expect(page.locator(".ah-account-menu")).toBeVisible();
  const menu = await page.locator(".ah-account-menu").boundingBox();
  if (!menu) throw new Error("Account menu missing");
  expect(menu.y).toBeGreaterThanOrEqual(0);
  expect(menu.y + menu.height).toBeLessThanOrEqual(500);
  await page.keyboard.press("Escape");

  // In a low window the strip ends at the line and scrolls above it.
  await page.setViewportSize({ width: 1280, height: 280 });
  const strip = nav.locator(".ah-nsp-strip");
  const low = await geometry();
  expect(low.stripScrolls).toBe(true);
  await strip.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect
    .poll(() => strip.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  const end = await page.evaluate(() => {
    const strip = document.querySelector(".ah-nsp-strip");
    const foot = document.querySelector(".ah-rail-foot");
    const places = strip?.querySelectorAll(".ah-nsp-place");
    const last = places?.[places.length - 1];
    if (!strip || !foot || !last) throw new Error("Missing strip geometry");
    return {
      lastBottom: last.getBoundingClientRect().bottom,
      stripBottom: strip.getBoundingClientRect().bottom,
      footTop: foot.getBoundingClientRect().top,
    };
  });
  expect(end.lastBottom).toBeLessThanOrEqual(end.stripBottom + 1);
  expect(end.stripBottom).toBeLessThanOrEqual(end.footTop + 1);

  // Folded, the account control stays reachable and the bar still spans
  // the rail.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page
    .getByRole("button")
    .and(page.getByTestId("close-navigation"))
    .click();
  await expect(nav.getByTestId("navigation-open")).toBeVisible();
  const folded = await page.evaluate(() => {
    const rail = document.querySelector('[data-testid="workspace-navigation"]');
    const foot = rail?.querySelector(".ah-rail-foot");
    const trigger = rail?.querySelector('[data-testid="account-menu-trigger"]');
    if (!rail || !foot || !trigger) throw new Error("Missing folded geometry");
    const railBox = rail.getBoundingClientRect();
    const footBox = foot.getBoundingClientRect();
    const triggerBox = trigger.getBoundingClientRect();
    return {
      railLeft: railBox.left,
      railRight: railBox.right,
      footLeft: footBox.left,
      footRight: footBox.right,
      footTop: footBox.top,
      footBottom: footBox.bottom,
      triggerLeft: triggerBox.left,
      triggerRight: triggerBox.right,
      triggerTop: triggerBox.top,
      triggerBottom: triggerBox.bottom,
      viewportHeight: innerHeight,
    };
  });
  expect(Math.abs(folded.footLeft - folded.railLeft)).toBeLessThanOrEqual(1);
  expect(Math.abs(folded.footRight - folded.railRight)).toBeLessThanOrEqual(1);
  expect(folded.triggerLeft).toBeGreaterThanOrEqual(folded.railLeft);
  expect(folded.triggerRight).toBeLessThanOrEqual(folded.footRight);
  expect(folded.triggerTop).toBeGreaterThanOrEqual(folded.footTop);
  expect(folded.triggerBottom).toBeLessThanOrEqual(folded.footBottom + 1);
  expect(folded.triggerBottom).toBeLessThanOrEqual(folded.viewportHeight);
  await account.click();
  await expect(page.locator(".ah-account-menu")).toBeVisible();
  const foldedMenu = await page.locator(".ah-account-menu").boundingBox();
  if (!foldedMenu) throw new Error("Account menu missing");
  expect(foldedMenu.y).toBeGreaterThanOrEqual(0);
  expect(foldedMenu.y + foldedMenu.height).toBeLessThanOrEqual(
    await page.evaluate(() => innerHeight),
  );
});
