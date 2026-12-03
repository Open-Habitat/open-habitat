import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

// A broker refusal reaches the person as its own notice, through the real
// gateway callback: only a denial is about access. A taken account name and
// an outage say something else, in Finnish and in English, and the notice
// never names the account in the way. Wording itself is not asserted.
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function refusedSignIn(page: Page, refusal: string, code: string) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.request.get(`/fixture/broker-refusal?value=${refusal}`);
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page).toHaveURL(new RegExp(`auth_error=${code}$`));
  const notice = page.getByTestId("login-error");
  await expect(notice).toHaveAttribute("data-state", code);
  expect((await page.request.get("/api/v1/snapshot")).status()).toBe(401);
  return (await notice.textContent()) ?? "";
}

async function deniedNotice(page: Page) {
  await page.goto("/workspaces?auth_error=identity_mapping_denied");
  const notice = page.getByTestId("login-error");
  await expect(notice).toHaveAttribute("data-state", "identity_mapping_denied");
  return (await notice.textContent()) ?? "";
}

for (const [locale, lang] of [
  ["fi-FI", "fi"],
  ["en-GB", "en-GB"],
] as const) {
  test.describe(locale, () => {
    test.use({ locale });
    test(`@sign-in-refusal a taken account name and an outage are not called a denial (${locale})`, async ({
      page,
    }) => {
      const taken = await refusedSignIn(
        page,
        "name_collision",
        "account_name_unavailable",
      );
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      const outage = await refusedSignIn(
        page,
        "state_unavailable",
        "temporarily_unavailable",
      );
      const full = await refusedSignIn(
        page,
        "uids_exhausted",
        "account_unavailable",
      );
      const denied = await deniedNotice(page);
      expect(new Set([taken, outage, full, denied]).size).toBe(4);
      // The fixture's colliding account is the person's own login; neither
      // reaches the browser.
      for (const text of [taken, full]) expect(text).not.toContain("alice");
      // Answering normally again signs the person in.
      await page.request.get("/fixture/broker-refusal?value=");
      await page.goto("/workspaces");
      await page
        .getByRole("button")
        .and(page.getByTestId("github-sign-in"))
        .click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await expect(page.getByTestId("login-error")).toHaveCount(0);
      expect((await page.request.get("/api/v1/snapshot")).status()).toBe(200);
    });
  });
}
