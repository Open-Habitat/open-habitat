import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });

for (const width of [1440, 360]) {
  test(`@a11y integration failures keep their meaning at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/settings");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    let recovered = false;
    await page.route("**/api/v1/integrations", (route) =>
      route.fulfill({
        json: {
          schema_version: 1,
          providers: [
            {
              id: "microsoft",
              available: true,
              accounts_unreadable: true,
              login: "device_code",
              services: ["onedrive", "mail", "calendar"],
            },
            {
              id: "google",
              available: false,
              unavailable_reason: "app_credentials_required",
              login: "pasted_redirect",
              services: ["drive"],
            },
          ],
          skill: "current",
          accounts: [
            {
              provider: "microsoft",
              address: "person@example.test",
              checked_at: "2026-11-12T12:00:00Z",
              services: [
                {
                  id: "onedrive",
                  state: recovered ? "ok" : "sync_failed",
                  directory: "~/cloud/onedrive/person@example.test",
                  ...(recovered ? {} : { failure: "remote_unreachable" }),
                },
                { id: "mail", state: "login_expired" },
                { id: "calendar", state: "unreachable" },
              ],
            },
          ],
        },
      }),
    );
    await page.route("**/api/v1/integrations/login*", (route) =>
      route.fulfill({ json: { schema_version: 1, state: "none" } }),
    );
    let removals = 0;
    await page.route("**/api/v1/integrations/accounts", (route) => {
      expect(route.request().method()).toBe("DELETE");
      removals++;
      return route.abort();
    });
    await page.goto("/settings/agent-data");
    const card = page.getByTestId("integration-account-microsoft");
    const state = (service: string) =>
      card
        .getByTestId(`integration-service-${service}`)
        .getByTestId("integration-service-state");
    await expect(state("onedrive")).toHaveAttribute(
      "data-service-status",
      "handling",
    );
    await expect(state("mail")).toHaveAttribute(
      "data-service-status",
      "waiting",
    );
    await expect(card.getByTestId("integration-reauth")).toBeEnabled();
    await expect(state("calendar")).toHaveAttribute(
      "data-service-status",
      "info",
    );
    const partial = page.getByTestId("integration-unreadable-microsoft");
    await expect(partial).toHaveAttribute("data-service-status", "info");
    await expect(partial.getByRole("button")).toHaveCount(0);
    const tile = page.getByTestId("integration-tile-google");
    await expect(
      tile.getByTestId("integration-provider-unavailable"),
    ).toHaveAttribute("data-service-status", "info");
    await expect(tile.getByTestId("integration-connect-open")).toBeDisabled();
    await card.getByTestId("integration-remove-open").click();
    await page.getByTestId("integration-remove-confirm").click();
    const uncertain = page.getByTestId("integration-removal-result");
    await expect(uncertain).toHaveAttribute("data-service-status", "uncertain");
    await expect(uncertain.getByRole("button")).toHaveCount(0);
    await expect(card).toBeVisible();
    recovered = true;
    await card.getByTestId("integration-recheck").click();
    await expect(state("onedrive")).toHaveAttribute("data-state", "ok");
    await expect(state("onedrive")).not.toHaveAttribute(
      "data-service-status",
      /.+/,
    );
    await expect(uncertain).toBeVisible();
    expect(removals).toBe(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      (await new AxeBuilder({ page }).include(".ah-service-failure").analyze())
        .violations,
    ).toEqual([]);
  });
}
