import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

// Browser behavior with a synthetic Settings endpoint. The Go boundary tests
// separately use synthetic Slack and the pinned iron binary.
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`Slack verifies and confirms a read-only workspace at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const good = "xoxp-SYNTHETIC-READ";
    const excess = "xoxp-SYNTHETIC-EXCESS";
    const identity = { team_id: "TDEMO", user_id: "UDEMO" };
    let connected = false;
    let saves = 0;
    const state = () => ({
      schema_version: 1,
      available: true,
      workspaces: connected ? [{ ...identity, disconnect_pending: false }] : [],
    });
    await page.route("**/api/v1/slack", async (route) => {
      const req = route.request();
      if (req.method() === "GET") return route.fulfill({ json: state() });
      expect(req.headers()["x-agent-host-csrf"]).toBeTruthy();
      const body = req.postDataJSON();
      if (req.method() === "DELETE") {
        expect(body).toEqual({ team_id: identity.team_id });
        connected = false;
        return route.fulfill({ json: state() });
      }
      if (body.token === excess)
        return route.fulfill({
          status: 422,
          json: {
            schema_version: 1,
            error: {
              code: "slack_excess_scopes",
              details: {
                excess_scopes: [
                  "chat:write",
                  "files:write",
                  excess,
                  "<hidden>",
                ],
              },
            },
          },
        });
      if (body.action === "verify") {
        expect(body).toEqual({ action: "verify", token: good });
        return route.fulfill({
          json: { schema_version: 1, verified: identity },
        });
      }
      expect(body).toEqual({ action: "save", token: good, ...identity });
      saves++;
      connected = true;
      return route.fulfill({ json: state() });
    });
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
    await page.goto("/settings/agent-data");
    const card = page.getByTestId("slack-settings");
    const token = card.getByTestId("slack-token");
    await expect(token).toHaveAttribute("type", "password");
    if (viewport.width === 1440) {
      const download = page.waitForEvent("download");
      await card.locator('a[download="slack-app-manifest.json"]').click();
      expect((await download).suggestedFilename()).toBe(
        "slack-app-manifest.json",
      );
    }
    await token.scrollIntoViewIfNeeded();
    const bounds = await token.boundingBox();
    expect(bounds?.x).toBeGreaterThanOrEqual(0);
    expect(bounds && bounds.x + bounds.width).toBeLessThanOrEqual(
      viewport.width,
    );
    await token.fill(excess);
    await card.getByTestId("slack-verify").click();
    await expect(card.getByRole("alert")).toContainText(
      /extra scopes|ylimääräiset oikeudet/,
    );
    await expect(card.getByRole("alert")).toContainText(
      /(?:Extra scopes include|Havaittuja ylimääräisiä oikeuksia): chat:write, files:write/,
    );
    await expect(card.getByRole("alert")).not.toContainText(/xoxp-|hidden/);
    await expect(token).toHaveValue("");
    await expect(card.getByTestId("slack-save")).toHaveCount(0);
    await token.fill(good);
    await card.getByTestId("slack-verify").click();
    await expect(card.getByTestId("slack-verified")).toContainText("TDEMO");
    await expect(card.getByTestId("slack-verified")).toContainText("UDEMO");
    expect(saves).toBe(0);
    await card.getByTestId("slack-save").click();
    await expect(card.getByTestId("slack-workspace")).toContainText("UDEMO");
    await expect(token).toHaveValue("");
    await expect(card).not.toContainText(good);
    await card.getByTestId("slack-remove").click();
    await expect(card.getByTestId("slack-workspace")).toHaveCount(0);
    await expect(card.getByRole("status")).toContainText(
      /Disconnected from Habitat|Yhteys katkesi Habitatissa/,
    );
    await expect(
      card.getByRole("link", { name: "OAuth & Permissions" }).first(),
    ).toHaveAttribute("href", "https://api.slack.com/apps");
  });

  for (const language of ["fi", "en-US"]) {
    test(`Slack Explain protects disconnect at ${viewport.width}px (${language})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      let writes = 0;
      await page.route("**/api/v1/slack", async (route) => {
        if (route.request().method() !== "GET") writes++;
        await route.fulfill({
          json: {
            schema_version: 1,
            available: true,
            workspaces: [
              { team_id: "TDEMO", user_id: "UDEMO", disconnect_pending: false },
            ],
          },
        });
      });
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();
      const session = await (await page.request.get("/auth/session")).json();
      for (const data of [
        { experimental: { "explain-mode": true } },
        { language },
      ]) {
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers: {
                Origin: new URL(page.url()).origin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data,
            })
          ).ok(),
        ).toBe(true);
      }
      await page.reload();
      if (viewport.width === 390)
        await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-explain").click();
      await expect(page.getByTestId("explain-bar")).toBeVisible();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-settings").click();
      await page.getByTestId("settings-tiedot").click();
      const card = page.getByTestId("slack-settings");
      const explanation = page.getByTestId("explain-card");
      // Scroll before moving the pointer so the compact Settings panel has
      // settled; the settings-navigation click can leave it on this heading.
      await card.getByRole("heading").scrollIntoViewIfNeeded();
      await page.mouse.move(1, 150);
      await card.getByRole("heading").hover();
      await expect(explanation).toHaveAttribute("data-card", "SL01");
      await card.getByTestId("slack-remove").click();
      await expect(explanation).toHaveAttribute("data-card", "SL04");
      await expect(explanation).toContainText(
        language === "fi" ? "Katkaise yhteys" : "Disconnect",
      );
      expect(writes).toBe(0);
      if (process.env.OH_SLACK_CAPTURE_DIR) {
        await page.screenshot({
          path: `${process.env.OH_SLACK_CAPTURE_DIR}/slack-explain-${viewport.width}-${language}.png`,
        });
      }
    });
  }
}
