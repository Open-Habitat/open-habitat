import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});
const textA = "Use synthetic material.\n- Review shared output. <plain text>";
const textB = "Use only generated fixtures.";
const textC = "Review exports before publishing.";

async function login(page: Page, person: 0 | 1) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").nth(person).click();
}

const siteRoute = (page: Page) =>
  page.getByTestId("onboarding-route-site-text");
const status = (page: Page) => page.getByTestId("site-text-status");
const editor = (page: Page) => page.getByTestId("site-text-field");
const noteEditor = (page: Page) => page.getByTestId("instructions-editor");
const accountText = (page: Page) => page.getByTestId("account-site-text");
const view = async (page: Page) =>
  (await page.request.get("/api/v1/site/text")).json();

async function publish(page: Page, text: string) {
  await editor(page).fill(text);
  await page.getByTestId("site-text-save").click();
  await expect(status(page)).toHaveAttribute("data-state", "saved");
}

test("@site-text an administrator publishes; onboarding acknowledges the observed text once", async ({
  page,
  browser,
}) => {
  await page.request.get("/fixture/scenario?value=pi-onboarding");
  await page.request.get("/fixture/pi-state?value=usable");
  await login(page, 0);
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
  // Settings search opens the editor, and opens it again after another
  // onboarding step was selected.
  await page.goto("/settings/onboarding");
  const adminSearch = page
    .getByRole("combobox")
    .and(page.getByTestId("settings-search"));
  await adminSearch.fill("onboarding");
  await page.getByTestId("settings-result-row-onboarding-site-text").click();
  await expect(editor(page)).toBeEditable();
  await page.getByTestId("onboarding-route-repositories").click();
  await expect(editor(page)).toHaveCount(0);
  await adminSearch.fill("onboarding");
  await page.getByTestId("settings-result-row-onboarding-site-text").click();
  await expect(editor(page)).toBeEditable();
  await page.goto("/settings/onboarding");
  await expect(page.getByTestId("onboarding-settings")).toBeVisible();
  await expect(siteRoute(page)).toHaveCount(1);
  await expect(siteRoute(page)).toHaveAttribute("data-shown", "false");
  const adminSession = await (await page.request.get("/auth/session")).json();
  const adminPath = "/api/v1/server/site-text";
  const sitePath = "/api/v1/site/text";
  const origin = new URL(page.url()).origin;
  const writeHeaders = {
    Origin: origin,
    "X-Agent-Host-CSRF": adminSession.csrf,
  };
  await siteRoute(page).click();
  await expect(editor(page)).toBeEditable();
  await editor(page).fill(textA);
  await expect(
    page.getByTestId("site-text-person-preview").getByTestId("site-text-body"),
  ).toHaveText(textA, { useInnerText: true });
  expect((await view(page)).text).toBe("");
  await publish(page, textA);
  await expect(siteRoute(page)).toHaveAttribute("data-shown", "true");
  await expect(
    page
      .getByTestId("onboarding-route-ai")
      .locator("xpath=../following-sibling::li[1]/button"),
  ).toHaveAttribute("data-testid", "onboarding-route-site-text");
  await expect(
    siteRoute(page).locator("xpath=../following-sibling::li[1]/button"),
  ).toHaveAttribute("data-testid", "onboarding-route-instructions");
  const adminAxe = await new AxeBuilder({ page })
    .include('[data-testid="site-text-editor"]')
    .analyze();
  expect(adminAxe.violations).toEqual([]);

  // Alice had already joined before publication. She reads it above her
  // note, but no acknowledgement has been inferred from that read.
  const readOnly = await page.context().newPage();
  await readOnly.goto("/settings/tili");
  await expect(noteEditor(readOnly)).toBeVisible();
  await expect(accountText(readOnly).getByTestId("site-text-body")).toHaveText(
    textA,
    { useInnerText: true },
  );
  expect((await view(readOnly)).acknowledged_at).toBeUndefined();

  await page.request.get("/fixture/pi-state?value=missing");
  const other = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    reducedMotion: "reduce",
  });
  try {
    const bob = await other.newPage();
    await login(bob, 1);
    await bob
      .getByTestId("git-identity-confirm")
      .or(bob.getByTestId("git-identity-continue"))
      .click();
    await bob.getByTestId("repository-proceed").click();
    await expect(bob.getByTestId("pi-sign-in-title")).toBeVisible();
    await page.request.get("/fixture/pi-state?value=usable");
    // Reload with usable Pi but no site-text acknowledgement must not jump past it.
    await bob.reload();
    const block = bob.getByTestId("site-text-step");
    await expect(block).toBeVisible();
    await expect(bob.getByTestId("onboarding-step-site-text")).toHaveAttribute(
      "data-state",
      "current",
    );
    await expect(
      bob.getByTestId("onboarding-step-instructions"),
    ).toHaveAttribute("data-state", "next");
    await expect(block.getByTestId("site-text-body")).toHaveText(textA, {
      useInnerText: true,
    });
    const continueButton = block.getByTestId("site-text-continue");
    await expect(continueButton).toBeDisabled();
    const personAxe = await new AxeBuilder({ page: bob })
      .include('[data-testid="site-text-step"]')
      .analyze();
    expect(personAxe.violations).toEqual([]);
    const bobSession = await (await bob.request.get("/auth/session")).json();
    const observed = await view(bob);
    const bobHeaders = { Origin: origin, "X-Agent-Host-CSRF": bobSession.csrf };
    expect(
      (
        await bob.request.put(adminPath, {
          headers: bobHeaders,
          data: { revision: observed.revision, text: textB },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await bob.request.post(sitePath, {
          headers: writeHeaders,
          data: { revision: observed.revision },
        })
      ).status(),
    ).toBe(403);

    await publish(page, textB);
    await block.getByTestId("site-text-read").click();
    await continueButton.click();
    await expect(block.getByTestId("site-text-body")).toHaveText(textB);
    await expect(continueButton).toBeDisabled();
    expect((await view(bob)).acknowledged_at).toBeUndefined();
    await block.getByTestId("site-text-read").click();
    await continueButton.click();
    await expect(
      bob.getByTestId("onboarding-step-instructions"),
    ).toHaveAttribute("data-state", "current");
    const ack = await view(bob);
    expect(ack.acknowledged_at).toBeTruthy();
    expect((await view(page)).acknowledged_at).toBeUndefined();

    await publish(page, textC);
    const latest = await view(bob);
    expect(latest.acknowledged_at).toBe(ack.acknowledged_at);
    await bob.goto("/workspaces");
    await expect(bob.getByTestId("account-menu-trigger")).toBeAttached();
    await expect(block).toHaveCount(0);
    await bob.goto("/settings/tili");
    await expect(accountText(bob).getByTestId("site-text-body")).toHaveText(
      textC,
    );
    await expect(
      accountText(bob).getByTestId("site-text-acknowledged"),
    ).toBeVisible();
    await publish(page, "");
    await bob.reload();
    await expect(noteEditor(bob)).toBeVisible();
    await expect(accountText(bob)).toHaveCount(0);
    await bob.goto("/settings/onboarding");
    await expect(bob.getByTestId("administration-denied")).toBeVisible();
    await expect(bob.getByTestId("site-text-editor")).toHaveCount(0);
    await bob.goto("/settings");
    const bobSearch = bob
      .getByRole("combobox")
      .and(bob.getByTestId("settings-search"));
    await bobSearch.fill("onboarding");
    await expect(
      bob.getByTestId("settings-result-row-onboarding-site-text"),
    ).toHaveCount(0);
    expect((await bob.request.get(adminPath)).status()).toBe(403);
  } finally {
    await other.close();
    await page.request.get("/fixture/pi-state?value=missing");
    await page.request.get("/fixture/scenario?value=ready");
  }
});
