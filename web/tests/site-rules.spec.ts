import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

const test = createHostTest(true);
const path = "/api/v1/server/site-rules";
const rules = (page: Page) => page.getByTestId("site-rules-page");
const nav = (page: Page) => page.getByTestId("settings-saannot");

async function login(page: Page, name: "Alice" | "Bob" = "Alice") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function csrfHeaders(page: Page) {
  const session = await (await page.request.get("/auth/session")).json();
  return {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
}

async function selectExperiment(page: Page) {
  await page.goto("/settings/experimental");
  const control = page
    .getByTestId("experimental-site-rules-choice")
    .getByTestId("segment-on");
  await control.click();
  await expect(control).toHaveAttribute("aria-pressed", "true");
}

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", width === 1440 ? "en-US" : "en-GB"]) {
    test.describe(`${locale} · ${width}px`, () => {
      test.use({
        baseURL: labOrigin,
        ignoreHTTPSErrors: true,
        viewport: { width, height: 900 },
        locale,
        reducedMotion: "reduce",
      });
      test("rules navigation, lock, inline preview, cancel, save and reset", async ({
        page,
      }) => {
        await login(page);
        await page.goto("/settings/server");
        await expect(page.getByTestId("server-section-links")).toBeVisible();
        await expect(nav(page)).toHaveCount(0);
        await selectExperiment(page);
        await page.goto("/settings/users");
        await expect(nav(page)).toBeVisible();
        await nav(page).focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/settings\/rules$/);
        await expect(page.getByTestId("settings-section-saannot")).toHaveText(
          locale === "fi-FI" ? "Säännöt" : "Rules",
        );
        const editor = page.getByTestId("rule-editor");
        const offers = page.getByTestId("rule-files");
        await expect(editor).toContainText("site.json");
        await expect(editor.getByRole("button")).toHaveCount(0);
        await expect(page.getByTestId("rule-schedules")).toBeVisible();
        await expect(page.getByTestId("rule-links")).toBeVisible();
        await expect(
          rules(page).getByRole("heading", { level: 3 }),
        ).toHaveCount(4);
        await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await offers.getByTestId("segment-1073741824").click();
        const preview = offers.getByTestId("rule-preview");
        await expect(preview).toContainText("512 MiB → 1 GiB");
        await preview.getByTestId("rule-cancel").click();
        await expect(preview).toHaveCount(0);
        await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await offers.getByTestId("segment-1073741824").click();
        await preview.getByTestId("rule-save").click();
        await expect(offers.getByTestId("rule-reset")).toBeVisible();
        await page.reload();
        await expect(offers.getByTestId("segment-1073741824")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await offers.getByTestId("rule-reset").click();
        await expect(preview).toContainText(
          locale === "fi-FI"
            ? "Ei tiedetä, kuinka moneen muutos vaikuttaa."
            : "We don't know how many will be affected.",
        );
        await expect(preview).toContainText(
          locale === "fi-FI"
            ? "Raja koskee uusia tiedostotarjouksia."
            : "The limit applies to new file offers.",
        );
        await page.emulateMedia({ colorScheme: "dark" });
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          "dark",
        );
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-testid="site-rules-page"]')
              .analyze()
          ).violations,
        ).toEqual([]);
        await preview.getByTestId("rule-save").click();
        await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        if (width === 390) {
          await page.getByTestId("settings-own-back").click();
          await expect(page).toHaveURL(/\/settings$/);
        } else {
          await page.goBack();
          await expect(page).toHaveURL(/\/settings\/users$/);
          await page.goForward();
          await expect(rules(page)).toBeVisible();
        }
      });

      test("Explain describes the rules route and holds back Save", async ({
        page,
      }, info) => {
        await login(page);
        await selectExperiment(page);
        await page.getByTestId("settings-close").click();
        const menu = page.getByTestId("account-menu-trigger");
        const openMenu = async () => {
          if (width === 390 && !(await menu.isVisible()))
            await page.locator("#main").getByTestId("navigation-open").click();
          await menu.click();
        };
        await openMenu();
        await page.getByTestId("menu-explain").click();
        await expect(page.getByTestId("explain-bar")).toBeVisible();
        await openMenu();
        await page.getByTestId("menu-administration").click();
        await nav(page).hover();
        await expect(page.getByTestId("explain-card")).toHaveAttribute(
          "data-card",
          "RU01",
        );
        await nav(page).click();
        const offers = page.getByTestId("rule-files");
        await offers.getByTestId("segment-1073741824").click();
        const save = offers.getByTestId("rule-save");
        await expect(save).toBeEnabled();
        await save.hover();
        await expect(page.getByTestId("explain-card")).toHaveAttribute(
          "data-card",
          "RU04",
        );
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("rules-explain.png") });
        await save.press("Enter");
        await expect(save).toBeVisible();
        const state = await (await page.request.get(path)).json();
        expect(
          state.rows.find(
            (row: { id: string }) => row.id === "file_offers.max_bytes",
          ).value,
        ).toBe(536870912);
        await page.getByTestId("explain-stop").click();
        await save.click();
        await expect(offers.getByTestId("rule-reset")).toBeVisible();
      });
    });
  }
}

test.describe("rules conflicts and access", () => {
  test.use({
    baseURL: labOrigin,
    ignoreHTTPSErrors: true,
    locale: "en-US",
    reducedMotion: "reduce",
  });
  test("a competing change discards stale confirmation and reloads the applied value", async ({
    page,
  }) => {
    await login(page);
    await selectExperiment(page);
    await page.goto("/settings/rules");
    const offers = page.getByTestId("rule-files");
    await offers.getByTestId("segment-1073741824").click();
    const save = offers.getByTestId("rule-save");
    await expect(save).toBeEnabled();
    const state = await (await page.request.get(path)).json();
    const headers = await csrfHeaders(page);
    expect(
      (
        await page.request.put(path, {
          headers,
          data: {
            revision: state.revision,
            for: "everyone",
            id: "file_offers.max_bytes",
            value: 2147483648,
          },
        })
      ).ok(),
    ).toBe(true);
    await save.click();
    await expect(page.getByTestId("site-rules-notice")).toContainText(
      "The rules changed.",
    );
    await expect(offers.getByTestId("segment-2147483648")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(save).toHaveCount(0);
    await offers.getByTestId("rule-reset").click();
    await offers.getByTestId("rule-save").click();
    await expect(offers.getByTestId("segment-536870912")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
  test("a transient rules read failure offers a retry without showing editable defaults", async ({
    page,
  }) => {
    await login(page);
    await selectExperiment(page);
    await page.route(`**${path}`, (route) => route.fulfill({ status: 503 }), {
      times: 1,
    });
    await page.goto("/settings/rules");
    await expect(rules(page).getByRole("alert")).toContainText(
      "Couldn't read the rules.",
    );
    await expect(page.getByTestId("rule-files")).toHaveCount(0);
    await page.getByTestId("rules-reload").click();
    await expect(page.getByTestId("rule-files")).toBeVisible();
  });

  test("a non-administrator has no rules experiment, page or API", async ({
    page,
  }) => {
    await login(page, "Bob");
    await page.goto("/settings/experimental");
    await expect(page.getByTestId("experimental-features")).toBeVisible();
    await expect(page.getByTestId("experimental-site-rules")).toHaveCount(0);
    await page.goto("/settings/rules");
    await expect(page).toHaveURL(/\/settings$/);
    await expect(rules(page)).toHaveCount(0);
    expect((await page.request.get(path)).status()).toBe(403);
  });
});
