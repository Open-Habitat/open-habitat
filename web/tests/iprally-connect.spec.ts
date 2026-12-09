import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

type Native = {
  accounts: {
    provider: string;
    address: string;
    level?: string;
    services: { id: string; state: string; access?: string }[];
    sign_in?: { expires_at: string; renews: boolean };
  }[];
};

const loginPath = "/api/v1/integrations/login";
const callback = "http://127.0.0.1:45678/callback";

async function enableIPRally(page: Page) {
  await page
    .context()
    .route("https://login.iprally.com/**", (route) =>
      route.fulfill({ body: "Synthetic consent" }),
    );
  await page.goto("/settings");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto("/settings/agent-data");
  await expect(page.getByTestId("integrations-loading")).toHaveCount(0);
  await expect(page.getByTestId("integration-tile-google")).toBeVisible();
  // Experimental: nothing of IPRally shows until the person turns it on.
  await expect(page.getByTestId("integration-tile-iprally")).toHaveCount(0);
  const session = await (await page.request.get("/auth/session")).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-Agent-Host-CSRF": session.csrf,
  };
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers,
        data: { experimental: { "iprally-connect": true } },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  return headers;
}

const opener = (page: Page, provider = "iprally") =>
  page
    .getByTestId(`integration-tile-${provider}`)
    .getByTestId("integration-connect-open");

async function openProvider(page: Page) {
  const popupPromise = page.waitForEvent("popup");
  await page.getByTestId("integration-provider-link").click();
  const popup = await popupPromise;
  await expect(popup.getByText("Synthetic consent")).toBeVisible();
  await popup.close();
}

test("IPRally stays hidden until turned on, then connects one search-only account with a visible sign-in expiry", async ({
  page,
}) => {
  await enableIPRally(page);
  await opener(page).click();
  const dialog = page.getByRole("dialog");
  // No level to choose: IPRally only searches.
  await expect(dialog.getByRole("radiogroup")).toHaveCount(0);
  await expect(dialog.getByTestId("iprally-scope")).toBeVisible();
  await expect(dialog.getByTestId("iprally-approval-request")).toHaveCount(0);
  await expect(dialog.getByTestId("iprally-trouble")).toHaveCount(0);
  await expect(dialog.getByRole("note")).toHaveCount(0);
  const intro = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(intro.violations).toEqual([]);
  await dialog.getByTestId("integration-continue").click();
  const link = dialog.getByTestId("integration-provider-link");
  const authorization = new URL((await link.getAttribute("href")) ?? "");
  expect(authorization.host).toBe("login.iprally.com");
  expect(authorization.searchParams.get("scope")).toBe("offline_access");
  const expected = dialog.getByTestId("integration-redirect-expected");
  await expect(expected).toBeVisible();
  await expect(expected).not.toContainText(callback);
  await openProvider(page);
  await expect(expected).toHaveCount(0);
  const input = dialog.getByTestId("integration-redirect-input");
  await expect(input).toBeFocused();
  await expect(input).toHaveAccessibleDescription(/osoite kokonaan/);
  await dialog.getByTestId("integration-connect").click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("https://login.iprally.com/authorize");
  await input.press("Enter");
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByRole("alert")).not.toContainText(callback);
  await expect(dialog.getByTestId("iprally-approval-request")).toHaveCount(0);
  await input.fill(`${callback}?code=fixture-code&state=fixture-state`);
  await dialog.getByTestId("integration-connect").click();
  await expect(dialog.getByTestId("integration-connected")).toBeVisible();
  await dialog.getByTestId("dialog-close").click();
  const card = page.getByTestId("integration-account-iprally");
  await expect(card).toHaveCount(1);
  await expect(
    card
      .getByTestId("integration-service-patents")
      .getByTestId("integration-service-state"),
  ).toHaveAttribute("data-state", "ok");
  await expect(card.getByTestId("integration-sign-in")).toHaveAttribute(
    "data-renews",
    "true",
  );
  // One licensed account per person: no second connection is offered.
  await expect(page.getByTestId("integration-add-iprally")).toHaveCount(0);
  const cardCheck = await new AxeBuilder({ page })
    .include('[data-testid="integration-account-iprally"]')
    .analyze();
  expect(cardCheck.violations).toEqual([]);
  const listed = (await (
    await page.request.get("/api/v1/integrations")
  ).json()) as Native;
  const account = listed.accounts.find((a) => a.provider === "iprally");
  expect(account?.address).toBe("open_habitat_iprally");
  expect(account?.services).toEqual([
    expect.objectContaining({ id: "patents", state: "ok", access: "read" }),
  ]);
  expect(account?.sign_in?.renews).toBe(true);
  // No credential reaches the browser.
  expect(JSON.stringify(listed)).not.toContain("never-real");
  await card.getByTestId("integration-remove-open").click();
  await page.getByTestId("integration-remove-confirm").click();
  await expect(page.getByTestId("integration-account-iprally")).toHaveCount(0);
  await expect(page.getByTestId("integration-tile-iprally")).toBeVisible();
});

test("IPRally recovers from a missing attempt and offers help after a provider decline", async ({
  page,
  context,
}) => {
  await enableIPRally(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const dialog = page.getByRole("dialog");
  const link = dialog.getByTestId("integration-provider-link");
  const submit = async (query: string) => {
    await dialog
      .getByTestId("integration-redirect-input")
      .fill(`${callback}?${query}`);
    // Compare the attempts the UI actually submits. A browser response body
    // is not durable test data: Chromium can discard it across navigation.
    const request = page.waitForRequest(
      (request) =>
        request.url().endsWith(loginPath) &&
        request.method() === "PUT" &&
        request.postDataJSON()?.action === "redirect",
    );
    await dialog.getByTestId("integration-connect").click();
    const { attempt_id: id } = (await request).postDataJSON();
    expect(id).toBeTruthy();
    return id;
  };
  await opener(page).click();
  await dialog.getByTestId("integration-continue").click();
  await openProvider(page);
  // Simulate the host having discarded an expired attempt before paste-back.
  await page.route(`**${loginPath}`, async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    await route.fulfill({
      status: 404,
      json: { error: { code: "attempt_not_found" } },
    });
  });
  const oldId = await submit("code=fixture-code&state=fixture-state");
  await expect(dialog.getByRole("alert")).toHaveText(
    "IPRally-kirjautuminen ei ole enää voimassa.",
  );
  await page.unroute(`**${loginPath}`);
  await dialog.getByTestId("iprally-restart").press("Enter");
  await expect(link).toBeVisible();
  await openProvider(page);
  expect(await submit("error=access_denied&state=fixture-state")).not.toBe(
    oldId,
  );
  const failure = dialog.getByRole("alert");
  await expect(failure).toHaveText(
    "IPRally-kirjautumista ei voitu viimeistellä.",
  );
  await expect(dialog.getByTestId("iprally-approval-request")).toHaveCount(0);
  await expect(dialog.getByTestId("iprally-restart")).toBeEnabled();
  await dialog.getByTestId("iprally-trouble").press("Enter");
  await dialog.getByTestId("iprally-cancelled-help").press("Space");
  await expect(dialog.getByTestId("iprally-approval-request")).toHaveCount(0);
  await dialog.getByTestId("iprally-access-help").press("Enter");
  await expect(dialog.getByTestId("iprally-approval-text")).toHaveCount(0);
  await dialog.getByTestId("iprally-show-request").press("Enter");
  const request = dialog.getByTestId("iprally-approval-text");
  await expect(request).toContainText("https://mcp.iprally.com/mcp");
  const writes: string[] = [];
  page.on("request", (req) => {
    if (!["GET", "HEAD"].includes(req.method())) writes.push(req.url());
  });
  await dialog.getByTestId("iprally-copy-request").press("Enter");
  await expect(dialog.getByRole("status")).toHaveText("Pyyntö kopioitu.");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(await request.innerText());
  expect(copied).not.toMatch(/access_denied|fixture-state|fixture-code|45678/);
  expect(writes).toEqual([]);
  await dialog.getByTestId("iprally-restart").click();
  await expect(link).toBeVisible();
});

test("IPRally opening fits the Trello shell in both languages and themes", async ({
  page,
}) => {
  const headers = await enableIPRally(page);
  const dialog = page.getByRole("dialog");
  for (const language of ["fi", "en-US"]) {
    expect(
      (
        await page.request.put("/api/v1/account/preferences", {
          headers,
          data: { language },
        })
      ).ok(),
    ).toBe(true);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ["light", "dark"]) {
        await page
          .locator("html")
          .evaluate((root, t) => root.setAttribute("data-theme", t), theme);
        const shell = () =>
          dialog.evaluate((el) => {
            const modal = el.closest<HTMLElement>(".ah-modal.ig-dlg");
            const action = el.querySelector<HTMLElement>(
              '[data-testid="integration-continue"]',
            );
            const title = el.querySelector<HTMLElement>("h2");
            if (!modal || !action || !title)
              throw new Error("Missing shared dialog shell");
            return {
              width: modal.offsetWidth,
              padding: getComputedStyle(modal).padding,
              titleFont: getComputedStyle(title).font,
              actionClass: action.className,
            };
          });
        await opener(page, "trello").click();
        const reference = await shell();
        await page.keyboard.press("Escape");
        await opener(page).click();
        expect(await shell()).toEqual(reference);
        await expect(dialog.getByTestId("integration-continue")).toHaveText(
          language === "fi" ? "Kirjaudu IPRallyyn" : "Sign in to IPRally",
        );
        await expect(dialog.getByTestId("iprally-scope")).toBeVisible();
        expect(
          await dialog.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              el.getBoundingClientRect().right <= innerWidth,
          ),
        ).toBe(true);
        if (width === 390) await dialog.getByTestId("cancel").click();
        else await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await expect(opener(page)).toBeFocused();
      }
    }
  }
});
