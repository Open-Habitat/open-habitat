import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

// The table is tested against a narrow transport fixture that keeps the
// limits the way the host would; enforcement and the gateway's own checks
// are tested where they live.
for (const [width, language] of [
  [1440, "fi"],
  [390, "en-US"],
] as const) {
  test(`@site-api-limits shows and changes daily limits at ${width}px (${language})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const path = "/api/v1/server/site-api-keys";
    const first = "a".repeat(24);
    const second = "c".repeat(24);
    const service = (id: string, name: string) => ({
      id,
      revision: "b".repeat(24),
      name,
      purpose: "Generate examples",
      header: "X-Api-Key",
      prefix: "",
      hosts: [`${name.toLowerCase()}.example.test`],
      test_path: "/check",
    });
    const defaults: Record<string, number | null> = {
      [first]: 50,
      [second]: null,
    };
    const own: Record<string, number | null> = { [`43/${first}`]: 0 };
    const used: Record<string, number> = { [`42/${first}`]: 50 };
    const people = [
      { id: "42", name: "alice" },
      { id: "43", name: "bob" },
      { id: "44", name: "carol" },
    ];
    const writes: unknown[] = [];
    await page.route(new RegExp(`${path}(?:/[^?]+)?$`), async (route) => {
      const request = route.request();
      const endpoint = new URL(request.url()).pathname;
      if (request.method() === "GET" && endpoint === path) {
        await route.fulfill({
          json: {
            schema_version: 1,
            services: [service(first, "Imagen"), service(second, "Speech")],
          },
        });
      } else if (request.method() === "GET" && endpoint === `${path}/limits`) {
        await route.fulfill({
          json: {
            schema_version: 1,
            today: "2026-12-23",
            renews: "2026-12-24T00:00:00+02:00",
            counts: "available",
            services: [
              { id: first, name: "Imagen", limit: defaults[first] },
              { id: second, name: "Speech", limit: defaults[second] },
            ],
            people: people.map((p) => ({
              ...p,
              cells: [first, second].map((id) => {
                const key = `${p.id}/${id}`;
                return {
                  service: id,
                  used: used[key] ?? 0,
                  refused: key === `42/${first}` ? 3 : 0,
                  limit: key in own ? own[key] : defaults[id],
                  own: key in own,
                };
              }),
            })),
          },
        });
      } else if (endpoint === `${path}/limits/set`) {
        const body = request.postDataJSON();
        writes.push(body);
        const key = `${body.person}/${body.service}`;
        if (!body.person) defaults[body.service] = body.limit;
        else if (body.reset) delete own[key];
        else own[key] = body.limit;
        await route.fulfill({ json: { schema_version: 1 } });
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
    const answer = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: { language },
    });
    expect(answer.status()).toBe(200);
    await page.goto("/settings/experimental");
    const on = page
      .getByTestId("experimental-site-api-keys-choice")
      .getByTestId("segment-on");
    await on.click();
    await expect(on).toHaveAttribute("aria-pressed", "true");
    await page.goto("/settings/server");
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    const scope = page.getByTestId("site-api-keys");

    // The list says what needs attention before the table is opened.
    const summary = scope.getByTestId("site-api-limits-summary");
    await expect(summary).toContainText(
      language === "fi" ? "Oletusraja 1 avaimella" : "Default limit on 1 key",
    );
    await expect(summary).toContainText("alice (Imagen)");
    await scope.getByTestId("site-api-limits-open").click();
    const limits = scope.getByTestId("site-api-limits");
    const cell = (person: string, id: string) =>
      limits.locator(
        `[data-testid="site-api-limit-cell"][data-person="${person}"][data-service="${id}"]`,
      );
    if (width < 600) {
      // One key at a time, chosen above the list.
      await expect(limits.getByRole("table")).toHaveCount(0);
      await expect(limits.getByTestId("site-api-limit-key")).toHaveCount(2);
      await expect(cell("42", second)).toHaveCount(0);
    } else {
      await expect(limits.getByRole("table")).toBeVisible();
      await expect(cell("42", second)).toBeVisible();
    }
    await expect(cell("42", first)).toHaveAttribute("data-full", "true");
    await expect(cell("43", first)).toHaveAttribute("data-off", "true");
    await expect(cell("43", first)).toHaveAttribute("data-own", "true");
    await expect(cell("44", first)).not.toHaveAttribute("data-own");

    // Exceptions: the person at the limit and the one with their own.
    const rows = limits.getByTestId("site-api-limits-rows");
    await rows.getByTestId("segment-own").click();
    await expect(cell("44", first)).toHaveCount(0);
    await expect(cell("42", first)).toBeVisible();
    await rows.getByTestId("segment-all").click();

    // A person's own limit, written when saved and shown from the host.
    await cell("44", first).click();
    const editor = limits.getByTestId("site-api-limit-editor");
    const value = editor.getByTestId("site-api-limit-value-input");
    await expect(value).toHaveValue("50");
    await value.fill("5");
    await value.press("Enter");
    expect(writes).toHaveLength(0);
    const a11y = await new AxeBuilder({ page })
      .include('[data-testid="site-api-keys"]')
      .analyze();
    expect(a11y.violations).toEqual([]);
    await editor.getByTestId("site-api-limit-save").click();
    await expect(cell("44", first)).toHaveAttribute("data-own", "true");
    await expect(cell("44", first)).toContainText("/ 5");
    expect(writes).toEqual([{ service: first, person: "44", limit: 5 }]);

    await editor.getByTestId("site-api-limit-off").click();
    await expect(cell("44", first)).toHaveAttribute("data-off", "true");
    await editor.getByTestId("site-api-limit-reset").click();
    await expect(cell("44", first)).not.toHaveAttribute("data-own");
    await expect(cell("44", first)).toContainText("/ 50");
    expect(writes.slice(1)).toEqual([
      { service: first, person: "44", limit: 0 },
      { service: first, person: "44", reset: true },
    ]);

    // The key's default: no limit at all.
    await editor.getByTestId("site-api-limit-done").click();
    await expect(editor).toHaveCount(0);
    await limits
      .locator(
        `[data-testid="site-api-limit-default"][data-service="${first}"]`,
      )
      .click();
    await editor
      .getByTestId("site-api-limit-kind")
      .getByTestId("segment-none")
      .click();
    await editor.getByTestId("site-api-limit-save").click();
    await expect(cell("42", first)).not.toHaveAttribute("data-full");
    expect(writes[3]).toEqual({ service: first, limit: null });
    if (process.env.OH_SITE_API_KEY_EVIDENCE) {
      await page.screenshot({
        path: `${process.env.OH_SITE_API_KEY_EVIDENCE}/limits-${language}-${width}.png`,
        fullPage: true,
      });
    }
    await scope.getByTestId("site-api-limits-back").click();
    await expect(scope.getByTestId("site-api-key-row")).toHaveCount(2);
  });
}
