import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { expect, test } from "./lab-host";
import { rewrite } from "./rail-worlds";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
});

test("phone navigation, section filters and conversation panels remain usable", async ({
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
        yours: 6,
        running: 2,
        quiet: 9,
        workspaces: 8,
      }),
    });
  });
  await page.reload();
  const nav = page.getByTestId("workspace-navigation");
  for (let round = 0; round < 4; round++) {
    await page.getByTestId("navigation-open").click();
    await expect(nav).toBeVisible();
    await nav.getByTestId("rail-yours-menu").click();
    await page
      .getByTestId("rail-yours-dialog")
      .getByTestId(/^rail-yours-tile-ws_/)
      .first()
      .click();
    await page.getByTestId("rail-yours-tile-all").click();
    await page.getByTestId("rail-yours-done").click();
    await nav.getByTestId("workspace-filter").fill("aurinko");
    await nav.getByTestId("workspace-filter").fill("");
    await nav.getByTestId("rail-conversations").evaluate((el) => {
      el.scrollTop = 0;
    });
    await expect(nav.getByTestId("rail-beyond-above")).toBeHidden();
    await nav
      .getByTestId("rail-yours")
      .getByRole("link")
      .nth(round % 2)
      .click();
    await expect(nav).toBeHidden();
    await page.getByTestId("conversation-menu").click();
    await page.getByTestId("menu-toggle-terminal").click();
    await expect(page.getByTestId("terminal-panel")).toBeVisible();
    await page.getByTestId("terminal-back").click();
    await page.getByTestId("phone-header-facts").click();
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: round % 2 ? 844 : 650 });
    await page.getByTestId("navigation-open").click();
    await page
      .getByTestId("close-navigation")
      .and(page.locator(":visible"))
      .click();
    await expect(nav).toBeHidden();
    expect(errors).toEqual([]);
    await expect(page.getByTestId("app-error")).toHaveCount(0);
  }
});

test("@a11y a failed phone render offers a working reload without exposing the error", async ({
  page,
}) => {
  const diagnostic = "synthetic-render-failure";
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("navigation-open")).toBeVisible();
  // Fail one actual layout effect, without a shipped test seam. The next
  // document gets normal geometry, so the reload must really recover.
  await page.addInitScript((diagnostic) => {
    if (sessionStorage.getItem("synthetic-render-failed")) return;
    const descriptor = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "clientHeight",
    );
    const getHeight = descriptor?.get;
    if (!getHeight) throw new Error("Missing native clientHeight getter");
    Object.defineProperty(Element.prototype, "clientHeight", {
      ...descriptor,
      get() {
        if (this.classList.contains("ah-rail-convs")) {
          sessionStorage.setItem("synthetic-render-failed", "1");
          throw new Error(diagnostic);
        }
        return getHeight.call(this);
      },
    });
  }, diagnostic);
  await page.reload();
  await expect(page.getByTestId("app-error-reload")).toBeInViewport({
    ratio: 1,
  });
  await expect(page.locator("body")).not.toContainText(diagnostic);
  expect(errors.some((error) => error.includes(diagnostic))).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  if (process.env.OH_ERROR_CAPTURE)
    await snapshot(page, `${process.env.OH_ERROR_CAPTURE}/phone-error`, {
      labOrigin: new URL(page.url()).origin,
    });
  await page.getByTestId("app-error-reload").click();
  await expect(page.getByTestId("navigation-open")).toBeVisible();
  await expect(page.getByTestId("app-error")).toHaveCount(0);
});
