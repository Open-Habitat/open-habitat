import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

// Real gateway handoffs and real daemon exports in the disposable TLS host.
// This proves two Habitat sessions; the fixture doesn't use separate UIDs.
const test = createHostTest(false, {
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_VIEW_SHARES: "1",
});
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const app = `https://app.oh.localhost:${port}`;
test.use({
  baseURL: app,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
  locale: "fi-FI",
});

async function signIn(page: Page, id: "42" | "43") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${id}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

for (const width of [1440, 390]) {
  test(`@a11y named read-only sharing on ${width}px`, async ({
    page,
    browser,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const other = await browser.newContext({
      baseURL: app,
      ignoreHTTPSErrors: true,
      viewport: { width, height: 844 },
      locale: "fi-FI",
    });
    try {
      await page.request.get("/fixture/scenario?value=ready");
      await signIn(page, "42");
      const reader = await other.newPage();
      await signIn(reader, "43");
      await reader.goto("/shares");
      await expect(reader.getByTestId("received-shares")).toHaveCount(0);
      await page.goto("/settings/experimental");
      const choice = page.getByTestId("experimental-internal-sharing-choice");
      await expect(choice.getByTestId("segment-off")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await choice.getByTestId("segment-on").click();
      await expect(choice.getByTestId("segment-on")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.goto("/workspaces");
      await page
        .getByRole(width === 390 ? "region" : "navigation")
        .getByTestId("workspace-ordinary-dir")
        .click();
      await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
      await expect(page).toHaveURL(/conversation=pi:/);
      const target = new URL(page.url()).searchParams.get("conversation") ?? "";
      const offered = await page.request.get(
        `/fixture/view?target=${encodeURIComponent(target)}`,
      );
      expect(offered.status()).toBe(200);
      const card = page.locator(
        `[data-testid="view-offer"][data-view-id="${(await offered.json()).view_id}"]`,
      );
      const level = card.getByTestId("view-sharing-level");
      const menu = page.getByTestId("view-sharing-menu");
      await expect(card).toBeVisible();
      await card.hover();
      await level.click();
      const levels = await menu.boundingBox();
      await menu.getByRole("button", { name: /Valitut henkilöt/ }).click();
      const search = menu.getByRole("textbox", {
        name: "Hae nimellä tai tunnuksella",
      });
      await expect(search).toBeFocused();
      const people = await menu.boundingBox();
      expect(people?.y).toBeCloseTo(levels?.y ?? -1, 0);
      expect(people?.height).toBeCloseTo(levels?.height ?? -1, 0);
      await search.fill("böb");
      await expect(
        menu.getByRole("checkbox", { name: /Bob Example/ }),
      ).toBeVisible();
      await search.press("Escape");
      await expect(search).toHaveValue("");
      await search.press("Escape");
      await expect(
        menu.getByRole("button", { name: /Valitut henkilöt/ }),
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(level).toBeFocused();
      await level.click();
      await menu.getByRole("button", { name: /Valitut henkilöt/ }).click();
      const save = menu.getByTestId("view-sharing-save");
      await expect(save).toBeDisabled();
      await menu.getByRole("checkbox", { name: /Bob Example/ }).check();
      await expect(
        menu.getByRole("button", { name: "Poista: Bob Example" }),
      ).toBeVisible();
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-testid="view-sharing-menu"]')
            .analyze()
        ).violations,
      ).toEqual([]);
      await reader.reload();
      await expect(reader.getByTestId("received-share-row")).toHaveCount(0);
      await save.click();
      await expect(card.getByTestId("view-shared-with")).toContainText(
        "Bob Example",
      );
      await reader.reload();
      await expect(reader.getByTestId("received-shares")).toContainText(
        "Jaettu sinulle",
      );
      await reader.getByTestId("received-share-row").click();
      await expect(reader.getByTestId("received-share-detail")).toContainText(
        "Alice Example",
      );
      const frame = reader.frameLocator('[data-testid="view-frame"]');
      await expect(frame.locator("body")).toHaveAttribute("data-script", "yes");
      await card.hover();
      await level.click();
      await menu.getByTestId("view-sharing-private").click();
      await expect(card.getByTestId("view-shared-with")).toHaveCount(0);
      await reader.reload();
      await expect(reader.getByTestId("received-share-detail")).toContainText(
        "Tätä jakoa ei voi nyt avata",
      );
      await expect(reader.getByTestId("view-frame")).toHaveCount(0);

      const file = await page.request.get(
        `/fixture/files?target=${encodeURIComponent(target)}&set=single`,
      );
      expect(file.status()).toBe(200);
      const files = page.locator(
        `[data-testid="file-offer"][data-offer-id="${(await file.json()).offer_ids[0]}"]`,
      );
      await files.hover();
      await files.getByTestId("view-sharing-level").click();
      await menu.getByRole("button", { name: /Valitut henkilöt/ }).click();
      await menu.getByRole("checkbox", { name: /Bob Example/ }).check();
      await menu.getByTestId("view-sharing-save").click();
      await expect(files.getByTestId("view-shared-with")).toContainText(
        "Bob Example",
      );
      await reader.goto("/shares");
      await reader
        .getByTestId("received-share-row")
        .filter({ hasText: "kaavio.png" })
        .click();
      const fileFrame = reader.frameLocator(
        '[data-testid="received-file-frame"]',
      );
      await expect(
        fileFrame.getByRole("heading", { name: "kaavio.png" }),
      ).toBeVisible();
      const downloaded = reader.waitForEvent("download");
      await fileFrame.getByRole("link", { name: "Lataa", exact: true }).click();
      expect((await downloaded).suggestedFilename()).toBe("kaavio.png");
    } finally {
      await other.close();
    }
  });
}
