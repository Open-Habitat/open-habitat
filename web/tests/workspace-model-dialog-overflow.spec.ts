import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import { openWorkspacePage, openWorkspaceSettings } from "./workspaces";

// The workspace model pop-up holds the whole model list. When the list is
// taller than the window it must scroll inside the pop-up, so that the last
// rows, the thinking levels and the buttons can be reached by hand.
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

const levels = ["off", "low", "medium", "high", "xhigh", "max"];
const models = Array.from({ length: 24 }, (_, i) => ({
  provider: i % 2 ? "openai" : "openai-codex",
  id: `model-${i}`,
  name: `Model ${i}`,
  thinking_levels: levels,
}));

const sizes = [
  [1600, 1000],
  [1280, 900],
  [1000, 800],
  [390, 844],
] as const;

for (const [width, height] of sizes) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the workspace model pop-up scrolls inside the window at ${width}x${height} ${colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.route("**/api/v1/pi/models", (route) =>
        route.fulfill({
          json: {
            schema_version: 1,
            default_provider: "openai-codex",
            default_model: "model-0",
            default_thinking: "medium",
            models,
          },
        }),
      );
      await page.route("**/api/v1/pi/claude-login", (route) =>
        route.fulfill({ json: { schema_version: 1, state: "idle" } }),
      );
      await page.route("**/api/v1/pi/model-list", (route) =>
        route.fulfill({
          json: {
            schema_version: 1,
            chosen: false,
            revision: "0".repeat(64),
            entries: models.map((m) => ({
              provider: m.provider,
              model: m.id,
              thinking: "medium",
              used_by: { schedules: [], workspaces: [] },
            })),
            kept_old: [],
            has_unrepresented_patterns: false,
          },
        }),
      );
      await page.setViewportSize({ width, height });
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await expect(page.getByTestId("workspace-navigation")).toBeAttached();
      if (width < 760) await page.getByTestId("navigation-open").click();
      await openWorkspacePage(page, "ordinary-dir");
      await openWorkspaceSettings(page, "ordinary-dir");
      await page.getByTestId("strip-model").click();
      const dialog = page.getByTestId("workspace-model-dialog");
      await expect(dialog).toBeVisible();
      const popover = page.locator(".ws-model-popover");
      // The pop-up stays in the window, and what does not fit scrolls in it.
      const box = await popover.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, vh: innerHeight };
      });
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(box.vh);
      const scroller = popover.locator(".qm-scroll");
      const scrolls = await scroller.evaluate(
        (el) =>
          el.scrollHeight > el.clientHeight &&
          getComputedStyle(el).overflowY !== "visible",
      );
      expect(scrolls).toBe(true);
      // A mouse wheel over the list brings the last element into view.
      const r = await scroller.boundingBox();
      if (!r) throw new Error("pop-up has no box");
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await page.mouse.wheel(0, 5000);
      const last = dialog.locator("button:visible").last();
      await expect
        .poll(async () => {
          const b = await last.boundingBox();
          return !!b && b.y >= 0 && b.y + b.height <= height;
        })
        .toBe(true);
    });
  }
}
