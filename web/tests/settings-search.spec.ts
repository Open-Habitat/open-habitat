import AxeBuilder from "@axe-core/playwright";
import { settingsSections } from "../src/app/settingsIndex";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// Search in Settings (proto-settings-search, Sivupalkissa): results replace
// the section list, the selected one opens beside them, and every row the
// index names is a row the page draws.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1600, height: 800 },
});

/** The first identity administers the synthetic server; the second does not. */
async function signIn(page: Page, who: 0 | 1 = 0) {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(who).click();
  await expect(
    page.getByRole("button").and(page.getByTestId("account-menu-trigger")),
  ).toBeAttached();
}

const field = (page: Page) =>
  page.getByRole("combobox").and(page.getByTestId("settings-search"));
const results = (page: Page) =>
  page.getByRole("listbox").and(page.getByTestId("settings-search-results"));
const option = (page: Page, key: string) =>
  results(page)
    .getByRole("option")
    .and(page.getByTestId(`settings-result-${key}`));
const row = (page: Page, id: string) =>
  page.locator(`.s-main [data-settings-row="${id}"]`);

test("@settings-search every index row is on its section's page and every page row is in the index", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings");
  for (const section of settingsSections) {
    // An experimental feature's section is listed only while it is on;
    // attention-sound.spec.ts checks Äänet's rows against this index.
    if ("experimental" in section) continue;
    if (section.id === "keskustelut") {
      // Listed only in the server area; its route still opens.
      await page.goto("/settings/conversations");
      await expect(row(page, "live-limit-people")).toBeAttached();
      continue;
    }
    const link = page
      .getByRole("navigation")
      .and(page.getByTestId("settings-navigation"))
      .getByRole("link")
      .and(page.getByTestId(`settings-${section.id}`));
    const href = (await link.getAttribute("href")) ?? "";
    await link.click();
    await expect(page).toHaveURL(href);
    if (section.id === "tilannekatsaus") {
      // Oma opens the folded number rows.
      await page.getByTestId("recap-level").click();
      await page.getByTestId("choice-custom").click();
    }
    const ids: string[] = section.rows.map((r) => r.id);
    for (const r of section.rows) {
      if ("requiresExperiment" in r)
        await expect(row(page, r.id)).toHaveCount(0);
      else if (!("when" in r)) await expect(row(page, r.id)).toBeAttached();
    }
    const drawn = await page
      .locator(".s-main [data-settings-row]")
      .evaluateAll((rows) =>
        rows.map((r) => (r as HTMLElement).dataset.settingsRow ?? ""),
      );
    expect(drawn.filter((id) => !ids.includes(id))).toEqual([]);
  }
});

test("@settings-search / finds a setting, arrows preview results beside the list, Enter lands and Esc steps back", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1030, height: 900 });
  await signIn(page);
  await page.goto("/settings");
  await expect(
    page.getByRole("heading").and(page.getByTestId("settings-title")),
  ).toBeFocused();
  const entries = await page.evaluate(() => history.length);
  await page.keyboard.press("/");
  await expect(field(page)).toBeFocused();

  await page.keyboard.type("avain");
  await expect(results(page)).toBeVisible();
  // The section list gives way to the results.
  await expect(
    page.getByRole("link").and(page.getByTestId("settings-tili")),
  ).toHaveCount(0);
  const options = results(page).getByRole("option");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  // Even an administrator searches only their own settings here.
  await expect(option(page, "row-api-keys")).toBeVisible();
  await expect(option(page, "row-site-key")).toHaveCount(0);

  // The selected result is open beside the list; focus stays in the field.
  await page.keyboard.press("Control+a");
  await page.keyboard.type("tumma");
  await expect(option(page, "row-theme")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page).toHaveURL("/settings/appearance#theme");
  await expect(row(page, "theme")).toHaveAttribute("data-hit", "");
  await expect(field(page)).toBeFocused();
  await page.screenshot({
    path: testInfo.outputPath("evidence/settings-search-desktop-light.png"),
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(600);
  await page.screenshot({
    path: testInfo.outputPath("evidence/settings-search-desktop-dark.png"),
  });
  await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze()
    .then((r) => expect(r.violations).toEqual([]));

  // IPRally now lands directly on its integration, not an experiment.
  await field(page).fill("iprally");
  await expect(option(page, "row-iprally")).toBeVisible();
  await expect(option(page, "row-iprally-connect")).toHaveCount(0);
  await expect(row(page, "iprally")).toBeVisible();

  // One input event, so the list changes once: once the previous search's
  // result is gone the list is the final one, and its second result is the
  // one the arrows reach (typing letter by letter let a loaded run read the
  // second result of a partial query).
  await field(page).fill("malli");
  await expect(option(page, "row-theme")).toHaveCount(0);
  const second = options.nth(1);
  await expect(second).toBeVisible();
  const secondKey = (await second.getAttribute("data-testid"))?.replace(
    "settings-result-",
    "",
  );
  await page.keyboard.press("ArrowDown");
  await expect(second).toHaveAttribute("aria-selected", "true");
  await expect(field(page)).toHaveAttribute(
    "aria-activedescendant",
    `settings-search-results-${secondKey}`,
  );
  await expect(field(page)).toBeFocused();
  // ArrowUp from the first wraps to the last, ArrowDown from it to the first.
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(second).toHaveAttribute("aria-selected", "true");

  // Enter takes focus to the row; previews never stacked history entries.
  const secondRow = secondKey?.replace(/^row-/, "") ?? "";
  await expect(page).toHaveURL(new RegExp(`#${secondRow}$`));
  await page.keyboard.press("Enter");
  await expect(row(page, secondRow)).toBeFocused();
  expect(await page.evaluate(() => history.length)).toBe(entries);

  // Esc first empties the search, which brings the section list back, and
  // only then closes Settings.
  await page.keyboard.press("Escape");
  await expect(results(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue("");
  await expect(
    page
      .getByRole("navigation")
      .and(page.getByTestId("settings-navigation"))
      .getByRole("link")
      .and(page.locator("[aria-current='page']")),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".ah-account-settings")).toHaveCount(0);
});

for (const administrator of [true, false]) {
  test(`@settings-search handoff remains searchable (administrator: ${administrator})`, async ({
    page,
  }) => {
    await signIn(page, administrator ? 0 : 1);
    // Use the signed-in cookies without borrowing a response from an app
    // bootstrap fetch, which can be aborted even after its headers arrive.
    const server = await page.request.get("/api/v1/server");
    await expect(server).toBeOK();
    expect(await server.json()).toMatchObject({ administrator });

    await page.goto("/settings");
    // Settings renders the version from the same read that sets its role.
    await expect(page.getByTestId("version-value")).toHaveText(
      "0.0.0-lab (0000000)",
    );

    await field(page).fill("handoff");
    await expect(option(page, "row-conversation-handoff")).toBeVisible();
    await expect(page).toHaveURL("/settings/experimental#conversation-handoff");
    await field(page).press("Enter");
    await expect(row(page, "conversation-handoff")).toBeFocused();
  });
}

for (const width of [1440, 390]) {
  test(`@settings-search finds the enabled site API key settings in the server area at ${width}px`, async ({
    page,
  }) => {
    await signIn(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/settings/server");
    await expect(page.getByTestId("server-name-input")).toBeVisible();
    await field(page).fill("palveluavaimet");
    await expect(page.getByTestId("settings-search-none")).toBeVisible();
    await expect(row(page, "server-site-api-keys")).toHaveCount(0);

    await page.goto("/settings");
    await field(page).fill("palveluavaimet");
    await expect(option(page, "row-site-api-keys")).toBeVisible();
    await option(page, "row-site-api-keys").click();
    await expect(page).toHaveURL("/settings/experimental#site-api-keys");
    await expect(row(page, "site-api-keys")).toBeFocused();
    const on = page
      .getByTestId("experimental-site-api-keys-choice")
      .getByTestId("segment-on");
    await on.click();
    await expect(on).toHaveAttribute("aria-pressed", "true");

    await page.goto("/settings/server");
    await expect(row(page, "server-site-api-keys")).toBeVisible();
    await page.keyboard.press("/");
    await expect(field(page)).toBeFocused();
    await field(page).fill("site api keys");
    await expect(option(page, "row-server-site-api-keys")).toBeVisible();
    await expect(option(page, "row-site-api-keys")).toHaveCount(0);
    await field(page).press("Enter");
    await expect(page).toHaveURL("/settings/server#server-site-api-keys");
    await expect(row(page, "server-site-api-keys")).toBeFocused();

    if (width > 800) {
      const a11y = await new AxeBuilder({ page })
        .include('[data-testid="settings-navigation"]')
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      expect(a11y.violations).toEqual([]);
    }
  });
}

test("@settings-search finds the paused site API keys row while the administrator still sees it", async ({
  page,
}) => {
  await signIn(page);
  await page.route("**/api/v1/account/preferences", async (route) => {
    const response = await route.fetch();
    const preferences = await response.json();
    await route.fulfill({
      response,
      json: {
        ...preferences,
        experimental_paused: {
          ...preferences.experimental_paused,
          "site-api-keys": true,
        },
      },
    });
  });
  await page.goto("/settings/server");
  await expect(page.getByTestId("site-api-keys-paused")).toBeVisible();
  await field(page).fill("palveluavaimet");
  await expect(option(page, "row-server-site-api-keys")).toBeVisible();
  await field(page).press("Enter");
  await expect(page).toHaveURL("/settings/server#server-site-api-keys");
  await expect(row(page, "server-site-api-keys")).toBeFocused();
});

test("@settings-search enabling the site API keys experiment does not give a non-admin a server result", async ({
  page,
}) => {
  await signIn(page, 1);
  await page.goto("/settings/experimental");
  const on = page
    .getByTestId("experimental-site-api-keys-choice")
    .getByTestId("segment-on");
  await on.click();
  await expect(on).toHaveAttribute("aria-pressed", "true");
  await field(page).fill("palveluavaimet");
  await expect(option(page, "row-site-api-keys")).toBeVisible();
  await expect(option(page, "row-server-site-api-keys")).toHaveCount(0);

  await page.goto("/settings/server#server-site-api-keys");
  await expect(page.getByTestId("administration-denied")).toBeVisible();
  await expect(row(page, "server-site-api-keys")).toHaveCount(0);
});

test("@settings-search Esc in the field clears then closes; a folded row lands on the row that holds it; no match says so", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings/recap");
  await field(page).fill("lomake");
  await expect(page.getByTestId("settings-search-none")).toBeVisible();
  await expect(field(page)).toHaveAttribute("aria-expanded", "false");

  // Oma's numbers are folded away at the standard level.
  await field(page).fill("vastauksen yläraja");
  await expect(option(page, "row-recap-response")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page).toHaveURL("/settings/recap#recap-response");
  await field(page).press("Enter");
  await expect(row(page, "recap-level")).toBeFocused();

  await field(page).focus();
  await field(page).press("Escape");
  await expect(field(page)).toHaveValue("");
  await expect(field(page)).toBeFocused();
  await field(page).press("Escape");
  await expect(page.locator(".ah-account-settings")).toHaveCount(0);
});

for (const width of [390, 800])
  test(`@settings-search at ${width}px results replace the list, a result opens its row and the back row returns to the results`, async ({
    page,
  }, testInfo) => {
    await signIn(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/settings");
    await field(page).fill("gmail");
    // No preview: folded Settings shows the list or a section, not both.
    await expect(page).toHaveURL("/settings");
    await page.screenshot({
      path: testInfo.outputPath("evidence/settings-search-phone.png"),
    });
    await option(page, "row-google").click();
    await expect(page).toHaveURL("/settings/agent-data#google");
    await expect(row(page, "google")).toBeFocused();
    await expect(field(page)).toBeHidden();
    await page
      .getByRole("button")
      .and(page.getByTestId("settings-list-back"))
      .click();
    await expect(page).toHaveURL("/settings");
    await expect(field(page)).toHaveValue("gmail");
    await expect(option(page, "row-google")).toBeVisible();
  });
