import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

const day = 86_400_000;
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

for (const days of [-1, 13]) {
  test(`one filled account dot and an exact Settings card when expiry is ${days} days away`, async ({
    page,
  }) => {
    await page.request.get("/fixture/scenario?value=ready");
    await page.request.get("/fixture/pi-state?value=usable");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    const trigger = page.getByTestId("account-menu-trigger");
    await expect(trigger).toBeVisible();

    let renewed = false;
    await page.route("**/api/v1/integrations", async (route) => {
      const response = await route.fetch();
      const list = await response.json();
      const account = (address: string, daysLeft: number) => ({
        provider: "trello",
        address,
        level: "read",
        checked_at: new Date().toISOString(),
        services: [{ id: "trello", state: "ok", access: "read" }],
        sign_in: {
          expires_at: new Date(Date.now() + daysLeft * day).toISOString(),
          renews: false,
        },
      });
      await route.fulfill({
        response,
        json: {
          ...list,
          accounts: [
            account("open_habitat_trello", 90),
            account("open_habitat_trello_2", renewed ? 90 : days),
            {
              provider: "imap",
              address: "p+work@example.test",
              checked_at: new Date().toISOString(),
              services: [{ id: "mail", state: "ok" }],
            },
          ],
        },
      });
    });
    // Reload on the ordinary signed-in surface, where Settings is not open.
    await page.reload();
    const dot = trigger.getByTestId("integration-attention-dot");
    await expect(dot).toBeVisible();
    await expect(dot).toHaveCount(1);
    await expect(dot).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(trigger).toHaveAccessibleName(/kirjautuminen.*vanhentunut/i);

    // The path an agent gives in a reply targets the second account, not the
    // Trello provider section or its first account.
    const row = "connection/trello/open_habitat_trello_2";
    await page.goto(`/settings/agent-data#${row}`);
    const card = page.getByTestId("integration-account-trello").filter({
      has: page.getByText("open_habitat_trello_2", { exact: true }),
    });
    await expect(card).toHaveAttribute("data-settings-row", row);
    await expect(card).toBeFocused();
    await expect(card).toBeInViewport();
    if (days < 0) {
      await page.goto(
        "/settings/agent-data#connection/imap/p%2Bwork%40example.test",
      );
      await expect(page.getByTestId("integration-account-imap")).toBeFocused();
    }

    renewed = true;
    // The only follow-on is the badge clearing on the next catalog read.
    const read = page.waitForResponse("**/api/v1/integrations");
    await page.getByTestId("settings-close").click();
    await read;
    await expect(trigger).toBeVisible();
    await expect(dot).toHaveCount(0);
  });
}
