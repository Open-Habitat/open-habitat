import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

// Browser state is tested against a narrow transport fixture. The real
// gateway's independently tested receipt check must not rely on this UI.
for (const [width, language] of [
  [1440, "fi"],
  [390, "en-US"],
] as const) {
  test(`@site-api-keys requires a test for the displayed settings at ${width}px (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const path = "/api/v1/server/site-api-keys";
    const id = "a".repeat(24);
    const revision = "b".repeat(24);
    const receipt = `1961200000.${"a".repeat(43)}`;
    const key = "SYNTHETIC-DEMO-KEY-012345";
    const scope = page.getByTestId("site-api-keys");
    let listed: Record<string, unknown>[] = [];
    let reads = 0;
    let releaseFirstTest = () => {};
    const firstTest = new Promise<void>((resolve) => {
      releaseFirstTest = resolve;
    });
    let tests = 0;
    const saves: unknown[] = [];
    await page.route(new RegExp(`${path}(?:/[^?]+)?$`), async (route) => {
      const request = route.request();
      const endpoint = new URL(request.url()).pathname;
      if (request.method() === "GET") {
        reads++;
        await route.fulfill({ json: { schema_version: 1, services: listed } });
      } else if (endpoint.endsWith("/test")) {
        if (++tests === 1) await firstTest;
        await route.fulfill({ json: { schema_version: 1, receipt } });
      } else if (endpoint.endsWith("/save")) {
        const body = request.postDataJSON();
        saves.push(body);
        const { secret: _secret, ...metadata } = body.draft;
        const service = { ...metadata, id, revision };
        listed = [service];
        await route.fulfill({ json: { schema_version: 1, service } });
      } else await route.fulfill({ status: 404 });
    });
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
    const session = await (await page.request.get("/auth/session")).json();
    for (const data of [
      { language },
      { experimental: { "explain-mode": true } },
    ]) {
      const answer = await page.request.put("/api/v1/account/preferences", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data,
      });
      expect(answer.status()).toBe(200);
    }
    await page.goto("/settings/server");
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(page.getByTestId("server-name-input")).toBeVisible();
    await expect(scope).toHaveCount(0);
    expect(reads).toBe(0);
    await page.goto("/settings/experimental");
    const on = page
      .getByTestId("experimental-site-api-keys-choice")
      .getByTestId("segment-on");
    await on.click();
    await expect(on).toHaveAttribute("aria-pressed", "true");
    await page.goto("/settings/server");
    await scope
      .getByRole("button")
      .and(page.getByTestId("site-api-key-add"))
      .click();
    for (const [field, value] of Object.entries({
      name: "Demo",
      purpose: "Generate examples",
      secret: key,
      header: "Authorization",
      prefix: "Bearer",
      hosts: "api.example.test",
      path: "/check",
    })) {
      await scope.getByTestId(`site-api-key-${field}`).fill(value);
    }
    const testButton = scope.getByTestId("site-api-key-test");
    const saveButton = scope.getByTestId("site-api-key-save");
    await expect(saveButton).toBeDisabled();
    await testButton.click();
    await expect(testButton).toBeDisabled();
    await scope
      .getByTestId("site-api-key-hosts")
      .fill("api.example.test\nother.example.test");
    releaseFirstTest();
    await expect(testButton).toBeEnabled();
    await expect(saveButton).toBeDisabled();
    await testButton.click();
    await expect(saveButton).toBeEnabled();
    const a11y = await new AxeBuilder({ page })
      .include('[data-testid="site-api-keys"]')
      .analyze();
    expect(a11y.violations).toEqual([]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    await expect(page.getByTestId("explain-bar")).toBeVisible();
    await page.setViewportSize({ width, height: 900 });
    await saveButton.hover();
    const explain = page.getByTestId("explain-card");
    await expect(explain).toHaveAttribute("data-card", "SA04");
    await expect(explain).toBeInViewport({ ratio: 1 });
    if (process.env.OH_SITE_API_KEY_EVIDENCE) {
      await page.screenshot({
        path: `${process.env.OH_SITE_API_KEY_EVIDENCE}/explain-${language}-${width}.png`,
      });
    }
    await saveButton.click();
    expect(saves).toHaveLength(0);
    await page.getByTestId("explain-stop").click();
    await saveButton.click();
    await expect(scope.getByTestId("site-api-key-row")).toHaveCount(1);
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({
      receipt,
      draft: { hosts: ["api.example.test", "other.example.test"], secret: key },
    });
    await scope.getByTestId("site-api-key-edit").click();
    const secret = scope.getByTestId("site-api-key-secret");
    await expect(secret).toHaveValue("");
    await expect(saveButton).toBeDisabled();
    await expect(testButton).toBeEnabled();
    await scope.getByTestId("site-api-key-hosts").fill("new.example.test");
    await expect(testButton).toBeDisabled();
    await secret.fill(key);
    await expect(testButton).toBeEnabled();
  });
}
