import AxeBuilder from "@axe-core/playwright";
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

test("IPRally stays hidden until turned on, then connects one search-only account with a visible sign-in expiry", async ({
  page,
  context,
}) => {
  await context.route("https://login.iprally.com/**", (route) =>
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
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { experimental: { "iprally-connect": true } },
      })
    ).ok(),
  ).toBe(true);
  await page.reload();
  await page
    .getByTestId("integration-tile-iprally")
    .getByTestId("integration-connect-open")
    .click();
  const dialog = page.getByRole("dialog");
  // No level to choose: IPRally only searches.
  await expect(dialog.getByRole("radiogroup")).toHaveCount(0);
  await expect(dialog.getByTestId("iprally-scope")).toBeVisible();
  await expect(dialog.getByTestId("iprally-approval-request")).toBeVisible();
  const intro = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(intro.violations).toEqual([]);
  await dialog.getByTestId("integration-continue").click();
  const link = dialog.getByTestId("integration-provider-link");
  const authorization = new URL((await link.getAttribute("href")) ?? "");
  expect(authorization.host).toBe("login.iprally.com");
  expect(authorization.searchParams.get("scope")).toBe("offline_access");
  await link.click();
  await dialog
    .getByTestId("integration-redirect-input")
    .fill(
      "http://127.0.0.1:45678/callback?code=fixture-code&state=fixture-state",
    );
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
