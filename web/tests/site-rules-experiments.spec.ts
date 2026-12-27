import AxeBuilder from "@axe-core/playwright";
import { labOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

// The experiments rule with two people: Alice administers, Bob has made his own
// choices. The rule pauses them, keeps them and never makes one for him.
const test = createHostTest(true);

async function login(page: Page, name: "Alice" | "Bob") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function choose(page: Page, id: string, on: boolean) {
  const session = await (await page.request.get("/auth/session")).json();
  return page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { experimental: { [id]: on } },
  });
}

async function audit(page: Page, selector: string) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (await new AxeBuilder({ page }).include(selector).analyze()).violations,
  ).toEqual([]);
}

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", width === 1440 ? "en-US" : "en-GB"]) {
    test.describe(`${locale} · ${width}px`, () => {
      const options = {
        baseURL: labOrigin,
        ignoreHTTPSErrors: true,
        viewport: { width, height: 900 },
        locale,
        reducedMotion: "reduce" as const,
      };
      test.use(options);

      test("experiments left out are paused with their choices kept, and nobody is opted in afterwards", async ({
        page,
        browser,
      }, info) => {
        test.setTimeout(120_000);
        await login(page, "Alice");
        expect((await choose(page, "site-rules", true)).ok()).toBe(true);
        const context = await browser.newContext(options);
        const bob = await context.newPage();
        await login(bob, "Bob");
        expect((await choose(bob, "line-review", true)).ok()).toBe(true);
        expect((await choose(bob, "subscription-usage", true)).ok()).toBe(true);

        await page.goto("/settings/rules");
        const rule = page.getByTestId("rule-experiments");
        await rule.getByTestId("segment-chosen").click();
        for (const id of ["line-review", "microsoft-folder-pin"]) {
          const chip = rule.getByTestId(`rule-route-${id}`);
          await expect(chip).toHaveAttribute("aria-pressed", "true");
          await chip.click();
          await expect(chip).toHaveAttribute("aria-pressed", "false");
        }
        // The page where the rule is lifted is not one of the choices.
        await expect(rule.getByTestId("rule-route-site-rules")).toHaveCount(0);
        await expect(rule.getByTestId("rule-save")).toBeEnabled();
        await audit(page, '[data-testid="rule-experiments"]');
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("rule.png") });
        await rule.getByTestId("rule-save").click();
        await expect(page.getByTestId("site-rules-notice")).toBeVisible();

        const card = (id: string) => bob.getByTestId(`experimental-${id}`);
        const on = (id: string) =>
          bob
            .getByTestId(`experimental-${id}-choice`)
            .getByTestId("segment-on");
        await bob.goto("/settings/experimental");
        await expect(
          bob.getByTestId("experimental-line-review-paused"),
        ).toBeVisible();
        await expect(on("line-review")).toHaveAttribute("aria-pressed", "true");
        await expect(card("microsoft-folder-pin")).toHaveCount(0);
        await expect(on("subscription-usage")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await audit(bob, '[data-testid="experimental-line-review"]');
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await bob.screenshot({ path: info.outputPath("paused.png") });

        // A tab from before the rule decides nothing.
        const refused = await choose(bob, "microsoft-folder-pin", true);
        expect(refused.status()).toBe(409);
        expect((await refused.json()).error.code).toBe("capability_off");
        const now = await (
          await bob.request.get("/api/v1/account/preferences")
        ).json();
        expect(now.experimental["line-review"]).toBeUndefined();
        expect(now.experimental["subscription-usage"]).toBe(true);
        expect(now.experimental_paused).toEqual({
          "line-review": true,
          "microsoft-folder-pin": false,
        });

        await page.reload();
        await rule.getByTestId("rule-reset").click();
        await rule.getByTestId("rule-save").click();
        await expect(rule.getByTestId("rule-reset")).toHaveCount(0);
        await bob.reload();
        await expect(on("line-review")).toHaveAttribute("aria-pressed", "true");
        await expect(
          bob.getByTestId("experimental-line-review-paused"),
        ).toHaveCount(0);
        await expect(on("microsoft-folder-pin")).toHaveAttribute(
          "aria-pressed",
          "false",
        );
        await context.close();
      });
    });
  }
}
