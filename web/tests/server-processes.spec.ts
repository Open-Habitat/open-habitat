import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
  viewport: { width: 1280, height: 900 },
});

async function state(page: Page, name: string) {
  expect(
    (
      await page.request.get(`/fixture/server-processes?state=${name}`)
    ).status(),
  ).toBe(204);
}

async function enter(page: Page, code: "42" | "43") {
  await page.getByTestId("github-sign-in").click();
  await page.locator(`a[href*="code=${code}"]`).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function pictures(page: Page, name: string, anchor: string) {
  if (process.env.OH_CENSUS_PICTURES !== "1") return;
  const out = join(homedir(), ".local/state/oh-conductor/proto/server-all");
  await mkdir(out, { recursive: true });
  for (const width of [1280, 390]) {
    await page.setViewportSize({
      width,
      height:
        name === "accounts" && width === 390 ? 1120 : width === 390 ? 844 : 960,
    });
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.getByTestId(anchor).scrollIntoViewIfNeeded();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: join(out, `${name}-${width}-${theme}.png`),
      });
    }
  }
}

test("@census administrator can compare and filter three accounts without foreign controls", async ({
  page,
}) => {
  await state(page, "accounts");
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.goto("/server");
  const panel = page.getByTestId("server-process-census");
  const accounts = panel.getByTestId("server-process-account");
  await expect(accounts).toHaveCount(4); // Three people and one system group.
  await expect(panel.getByRole("button")).toHaveCount(0);
  await expect(
    panel.getByRole("rowheader", { name: "chromium", exact: true }),
  ).toBeVisible();
  await panel
    .getByRole("combobox", { name: "Lajittele tilit" })
    .selectOption("memory");
  await expect(accounts.first()).toContainText("chromium");
  await panel.getByRole("searchbox").fill("rustc");
  await expect(accounts).toHaveCount(1);
  await expect(accounts.first()).toContainText("rustc");
  await panel.getByRole("searchbox").fill("");
  await panel.getByRole("searchbox").blur();
  await expect(accounts).toHaveCount(4);
  await panel
    .getByRole("combobox", { name: "Lajittele tilit" })
    .selectOption("account");
  await panel.getByRole("combobox", { name: "Näytä" }).selectOption("groups");
  await expect(panel.getByText(/Työntekijä \d+/)).toBeVisible();
  await panel.getByRole("combobox", { name: "Näytä" }).selectOption("programs");
  await pictures(page, "accounts", "server-process-census");
  await state(page, "off");
  await page.reload();
  await expect(panel).toContainText("Muiden töitä ei lueta täällä");
  await expect(accounts).toHaveCount(0);
  await expect(page.getByTestId("own-work")).toBeVisible();
  await pictures(page, "off", "server-process-census");
});

test("@census an ordinary account sees the disclosure but never reads the table", async ({
  page,
}) => {
  let reads = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/v1/server/processes") reads++;
  });
  await state(page, "accounts");
  await page.goto("/workspaces");
  const notice = page.getByTestId("server-process-disclosure");
  await expect(notice).toContainText("montako työtä on käynnissä");
  await pictures(page, "sign-in-disclosure", "server-process-disclosure");
  await enter(page, "43");
  await page.goto("/settings/tili");
  await expect(notice).toContainText(
    "ei näe otsikoita, komentoja, tiedostoja tai viestejä",
  );
  await pictures(page, "account-disclosure", "server-process-disclosure");
  await page.goto("/server");
  await expect(page.getByTestId("server-resources-page")).toHaveCount(0);
  expect(reads).toBe(0);
  expect((await page.request.get("/api/v1/server/processes")).status()).toBe(
    403,
  );
});

test("@census reader outage does not hide own work or gauges", async ({
  page,
}) => {
  await state(page, "unavailable");
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.goto("/server");
  await expect(page.getByTestId("server-process-census")).toContainText(
    "Muiden ohjelmia ei voida juuri nyt lukea",
  );
  await expect(page.getByTestId("server-process-account")).toHaveCount(0);
  await expect(page.getByTestId("own-work")).toBeVisible();
  await expect(page.getByTestId("server-memory")).toBeVisible();
});

test("@census role loss clears visible rows and stops polls", async ({
  page,
}) => {
  let lost = false;
  let requests = 0;
  await state(page, "accounts");
  await page.clock.install();
  await page.route("**/api/v1/server", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), administrator: !lost },
    });
  });
  await page.route("**/api/v1/server/processes", async (route) => {
    requests++;
    if (!lost) await route.continue();
    else
      await route.fulfill({
        status: 403,
        json: { schema_version: 1, error: { code: "admin_required" } },
      });
  });
  await page.goto("/workspaces");
  await enter(page, "42");
  await page.goto("/server");
  await expect(page.getByTestId("server-process-account")).toHaveCount(4);
  lost = true;
  await page.clock.runFor(6000);
  await expect(page.getByTestId("server-process-account")).toHaveCount(0);
  await expect(page.getByTestId("place-server")).toHaveCount(0);
  const settled = requests;
  await page.clock.runFor(15000);
  expect(requests).toBe(settled);
});
