import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

const capture = process.env.OH_VISUAL_CAPTURE === "1";

test.use({
  baseURL: labOrigin,
  deviceScaleFactor: capture ? 2 : 1,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

test("@a11y new conversation picker fits and applies on dismissal without changing the Pi default", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const models = [
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5" },
    { id: "claude-opus-5-6", name: "Claude Opus 5.6" },
    { id: "claude-fable-5-1", name: "Claude Fable 5.1 1M" },
    { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6" },
    { id: "claude-opus-5-5", name: "Claude Opus 5.5", older: true },
  ].map((m) => ({
    ...m,
    provider: "claude-bridge",
    thinking_levels: ["off", "low", "medium", "high"],
  }));
  let writes = 0;
  await page.route("**/api/v1/pi/models", (route) => {
    if (route.request().method() !== "GET") writes++;
    return route.fulfill({
      json: {
        schema_version: 1,
        default_provider: "claude-bridge",
        default_model: "claude-opus-5-6",
        default_thinking: "medium",
        models,
      },
    });
  });
  await page.route("**/api/v1/pi/claude-login", (route) =>
    route.fulfill({ json: { schema_version: 1, state: "completed" } }),
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-aurinkokello")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const trigger = page.getByTestId("composer-model-picker");
  const menu = page.getByTestId("composer-model-menu");
  // A new native session may not report its model yet. Make a local choice
  // so the comparison exercises formatted model and thinking names too.
  await trigger.click();
  await menu.getByTestId("model-claude-bridge-claude-opus-5-6").click();
  await menu.getByTestId("segment-low").click();
  await menu.getByTestId("model-commit").click();
  await expect(trigger).toHaveAttribute(
    "data-model",
    "claude-bridge/claude-opus-5-6",
  );
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 768 });
    for (const theme of ["light", "dark", "contrast"]) {
      await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
      );
      // Both locations read the same native setting. The composer's picker,
      // where the level is chosen, shows the model and the level; the
      // header's quiet chip only the model, with the level in its tooltip
      // and name (proto-conversation-header round 2).
      const headerChip = page.locator(".ah-agent-header .ah-set-chip");
      await expect(headerChip).toHaveAttribute(
        "data-model",
        (await trigger.getAttribute("data-model")) ?? "",
      );
      await expect(headerChip).toHaveAttribute(
        "data-thinking",
        (await trigger.getAttribute("data-thinking")) ?? "",
      );
      const model = await trigger.locator(".ah-set-model").innerText();
      const level = await trigger.locator(".ah-set-thinking").innerText();
      expect(await headerChip.locator(".ah-set-model").innerText()).toBe(model);
      await expect(headerChip).toHaveAttribute(
        "title",
        `${model} · ajattelutaso ${level}`,
      );
      await expect(headerChip.locator(".ah-set-thinking")).toHaveCount(0);
      // Phone facts replace the header chip with a text summary. The
      // composer still shows the provider logo at phone width.
      if (width === 390) await expect(headerChip).toBeHidden();
      for (const chip of width === 390 ? [trigger] : [headerChip, trigger]) {
        const mark = chip.locator('.provider-mark[data-provider="anthropic"]');
        await expect(mark).toBeVisible();
        if (theme === "contrast") {
          await expect(mark).toHaveCSS("mask-image", /url\(/);
        } else {
          await expect(mark).toHaveCSS("background-image", /url\(/);
        }
        await expect(chip.locator(".mg")).toHaveCount(0);
      }
      if (capture) {
        await snapshot(page, info.outputPath(`chips-${width}-${theme}`), {
          labOrigin: new URL(page.url()).origin,
        });
      }
      await trigger.click();
      await expect(menu).toBeVisible();
      const opus = menu.getByTestId("model-claude-bridge-claude-opus-5-6");
      await expect(opus).toBeEnabled();
      const row = opus.locator("..");
      await expect(
        row.locator('.provider-mark[data-provider="anthropic"]'),
      ).toBeVisible();
      await expect(row.locator(".mg")).toHaveCount(0);
      await expect(
        menu.getByTestId("segment-high").locator(".mg-level"),
      ).toBeVisible();
      const route = menu
        .getByTestId("model-route-claude-bridge")
        .getByRole("heading");
      await expect(
        route.locator('.provider-mark[data-provider="anthropic"]'),
      ).toHaveCSS("height", "22px");
      await expect(route.locator(".mg")).toHaveCount(0);
      expect(
        await menu
          .getByRole("radio")
          .evaluateAll((nodes) =>
            nodes.map((n) => n.getAttribute("data-testid")),
          ),
      ).toEqual([
        "model-claude-bridge-claude-fable-5-1",
        "model-claude-bridge-claude-opus-5-6",
        "model-claude-bridge-claude-sonnet-5-6",
        "model-claude-bridge-claude-haiku-4-5",
      ]);
      const geometry = await menu.evaluate((element) => {
        const r = element.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          scroll: element.scrollHeight > element.clientHeight,
          horizontalScroll: element.scrollWidth > element.clientWidth,
        };
      });
      expect(geometry.left).toBeGreaterThanOrEqual(0);
      expect(geometry.right).toBeLessThanOrEqual(width);
      expect(geometry.top).toBeGreaterThanOrEqual(0);
      expect(geometry.bottom).toBeLessThanOrEqual(768);
      expect(geometry.scroll).toBe(false);
      expect(geometry.horizontalScroll).toBe(false);
      const commit = menu.getByTestId("model-commit");
      await expect(commit).toBeEnabled();
      // A merely nontransparent secondary surface also passed the old
      // regression. Require the actual primary tokens, before any hover.
      await page.mouse.move(2, 2);
      expect(
        await commit.evaluate((button) => {
          const probe = document.createElement("span");
          probe.style.background = "var(--ah-accent)";
          probe.style.color = "var(--ah-on-accent)";
          button.append(probe);
          const expected = getComputedStyle(probe);
          const actual = getComputedStyle(button);
          const primary =
            actual.backgroundColor === expected.backgroundColor &&
            actual.color === expected.color;
          probe.remove();
          return primary;
        }),
      ).toBe(true);
      expect(
        (await new AxeBuilder({ page }).include(".ml-pick").analyze())
          .violations,
      ).toEqual([]);
      if (capture) {
        await snapshot(page, info.outputPath(`picker-${width}-${theme}`), {
          labOrigin: new URL(page.url()).origin,
        });
      }
      // On phones the sheet covers the input; the top viewport corner is
      // outside the panel in both layouts. Use a real pointer, not force-click.
      await page.mouse.click(2, 2);
      await expect(menu).not.toBeVisible();
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(menu).toBeVisible();
      await menu.getByTestId("model-claude-bridge-claude-fable-5-1").click();
      await expect(menu).toBeVisible();
      await menu.getByTestId("segment-high").click();
      await page.keyboard.press("Escape");
      await expect(menu).not.toBeVisible();
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveAttribute(
        "data-model",
        "claude-bridge/claude-fable-5-1",
      );
      await expect(trigger).toHaveAttribute("data-thinking", "high");
    }
  }
  expect(writes).toBe(0);
  await trigger.click();
  await menu.getByTestId("older-models-toggle").click();
  await expect(
    menu.getByTestId("model-claude-bridge-claude-opus-5-5"),
  ).toBeVisible();
  await menu.getByTestId("model-claude-bridge-claude-opus-5-5").click();
  await menu.getByTestId("model-commit").click();
  await expect(menu).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute(
    "data-model",
    "claude-bridge/claude-opus-5-5",
  );
  expect(writes).toBe(0);
  await trigger.click();
  await menu.getByTestId("model-default-settings").click();
  await expect(page).toHaveURL(/\/settings\/ai#default-model$/);
});
