import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

for (const enabled of [false, true]) {
  test(`a private idle send with display hints ${enabled ? "on" : "off"}`, async ({
    page,
  }) => {
    expect(
      (await page.request.get("/fixture/scenario?value=ready")).status(),
    ).toBe(204);
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
    await page.goto("/settings/experimental");
    const choice = page.getByTestId("experimental-reply-display-hint-choice");
    await expect(choice.getByTestId("segment-off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    if (enabled) {
      await choice.getByTestId("segment-on").click();
      await expect(choice.getByTestId("segment-on")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    await page.goto("/workspaces");
    await page
      .getByRole("navigation")
      .getByTestId("workspace-ordinary-dir")
      .click();
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const field = page.getByTestId("message-input");
    const send = page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'));
    const sendText = async (text: string) => {
      await field.fill(text);
      await send.click();
    };
    await sendText("A reply already present at the baseline");
    await expect(
      page.getByText(
        'Selvä. Kysyit: "A reply already present at the baseline".',
        { exact: true },
      ),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByText(
        'Selvä. Kysyit: "A reply already present at the baseline".',
        { exact: true },
      ),
    ).toBeVisible();
    await sendText("A reply ending to show");
    const ending = page
      .locator(".ah-feed > li[data-away-entry]")
      .filter({ hasText: 'Selvä. Kysyit: "A reply ending to show".' });
    await expect(ending).toBeVisible();
    const writes: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().includes("/api/v1/conversations/")
      )
        writes.push(request.url());
    });
    await ending.scrollIntoViewIfNeeded();
    // The feature promises an actual second of display, not just scrolling.
    await page.waitForTimeout(1400);
    expect(writes).toEqual([]);
    await sendText("fixture display check");
    await expect(
      page.getByText(
        enabled
          ? "Synthetic model received a display window of 1, with 0 not shown."
          : "Synthetic model received no display hint.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page
        .locator('.ah-feed > li[data-kind="user"] article:not([data-delivery])')
        .getByText("fixture display check", { exact: true }),
    ).toBeVisible();
    await field.press("ArrowUp");
    await expect(field).toHaveValue("fixture display check");
  });
}
