import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";

test.use({
  baseURL: labOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});

test("@a11y model metadata names and capability order agree with the header at desktop and phone sizes", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const provider = "claude-bridge";
  const model = "claude-opus-5-5";
  const modelKey = `${provider}/${model}`;
  const models = [
    { id: model, name: "Claude Opus 5.5" },
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5" },
    { id: "claude-fable-5-1", name: "Claude Fable 5.1 1M" },
    { id: "claude-sonnet-5", name: "Claude Sonnet 5" },
  ].map((m) => ({
    ...m,
    provider,
    thinking_levels: ["off", "low", "medium", "high"],
  }));
  // Presentation seams only: the isolated lab still supplies native histories,
  // routing and authentication. No claim about live provider availability.
  await page.route("**/api/v1/pi/models", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        default_provider: provider,
        default_model: model,
        models,
      },
    }),
  );
  await page.route("**/api/v1/agents/*/history?*", async (route) => {
    const response = await route.fetch();
    // A revalidation the daemon answers 304 has no body: the app keeps the
    // page it holds, which this route already rewrote.
    if (response.status() !== 200) return route.fulfill({ response });
    const history = await response.json();
    for (const entry of history.entries) {
      if (entry.kind === "model_change") entry.content.text = modelKey;
      if (entry.kind === "assistant") {
        // Unlike a model-change marker, an assistant reply carries two fields.
        entry.model = model;
        entry.model_provider = provider;
      }
    }
    await route.fulfill({ response, json: history });
  });
  // A quiet Git chip is shorter, leaving the model near the pane's left edge.
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const body = await response.json();
    const git = body.workspaces.find(
      (w: { name: string }) => w.name === "aurinkokello",
    )?.git_summary;
    if (git) Object.assign(git, { ahead: 0, behind: 0, dirty_count: 0 });
    await route.fulfill({ response, json: body });
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-aurinkokello")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await page
    .getByTestId("message-input")
    .fill("Synthetic model presentation check");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(
    page.getByTestId("agent-turn").last().getByTestId("history-stage-toggle"),
  ).toBeVisible({ timeout: 20000 });
  await page.reload();
  const chip = page.getByTestId("conversation-model");
  await expect(chip).toHaveAttribute("data-model", modelKey);
  // Model display names are the feature's contract, not translated UI copy.
  await expect(chip).toContainText("Opus 5.5");
  await chip.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByTestId("conversation-model-info");
  const popup = page.locator(".md-info-pop");
  await expect(menu).toBeVisible();
  // The card is facts, not a picker: the conversation's model first, the
  // same sign-in's other models after it in capability order, each known
  // model with its description.
  await expect(menu.locator("button, input, select")).toHaveCount(0);
  await expect(menu.getByTestId("model-current")).toHaveAttribute(
    "data-model",
    model,
  );
  await expect(
    menu.getByTestId("model-current").getByTestId("model-description"),
  ).toHaveCount(1);
  const rows = menu.getByTestId("model-options").locator("li");
  await expect(rows).toHaveText([/^Fable 5\.1/, /^Sonnet 5/, /^Haiku 4\.5/]);
  await expect(rows.getByTestId("model-description")).toHaveCount(3);
  await expect(menu.getByTestId("thinking-options")).toHaveAttribute(
    "data-levels",
    "off low medium high",
  );
  const check = async (width: number, anchor: Locator) => {
    await page.setViewportSize({ width, height: 900 });
    await expectInsidePane(page, popup, anchor);
    for (const theme of ["light", "dark"]) {
      await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
      );
      const bounds = await rows.evaluateAll((nodes) =>
        nodes.map((n) => {
          const r = n.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right };
        }),
      );
      expect(
        bounds.every(
          (r, i) =>
            r.x >= 0 && r.right <= width && (i === 0 || r.y > bounds[i - 1].y),
        ),
      ).toBe(true);
      expect(
        (await new AxeBuilder({ page }).include(".md-chip-picker").analyze())
          .violations,
      ).toEqual([]);
      await snapshot(page, info.outputPath(`menu-${width}-${theme}`), {
        labOrigin: new URL(page.url()).origin,
      });
    }
  };
  await expect(page.getByTestId("close-navigation")).toBeVisible();
  await expect(page.getByTestId("git-chip")).toHaveAttribute(
    "data-changes",
    "0",
  );
  await check(1440, chip);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(chip).toBeFocused();
  const git = page.getByTestId("git-chip");
  await git.click();
  await expectInsidePane(page, page.locator(".ah-gs-layer"), git);
  await page.keyboard.press("Escape");
  await expect(git).toBeFocused();

  await page.getByTestId("close-navigation").click();
  await expect(
    page.getByTestId("workspace-navigation").getByTestId("navigation-open"),
  ).toBeVisible();
  await chip.click();
  await expectInsidePane(page, popup, chip);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  // On a phone the model is on the facts line (Alarivi, Jari 6.11.2026); its
  // row in the facts menu opens the same card, and Esc returns to the line.
  const facts = page.getByTestId("phone-header-facts");
  for (const width of [780, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(facts.locator(".ah-phone-model")).toContainText("Opus 5.5");
    await facts.click();
    await page
      .getByRole("menuitem")
      .and(page.getByTestId("menu-fact-model"))
      .click();
    await expect(menu).toBeVisible();
    await check(width, facts);
    // The card itself scrolls when the viewport is too short for its facts.
    await page.setViewportSize({ width, height: 480 });
    await expectInsidePane(page, popup, facts);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(facts).toBeFocused();

    await facts.click();
    await page
      .getByRole("menuitem")
      .and(page.getByTestId("menu-fact-git"))
      .click();
    const gitSheet = page.locator(".ah-gs-sheet .ah-modal");
    await expectInsidePane(page, gitSheet);
    await page.keyboard.press("Escape");
    await expect(gitSheet).toHaveCount(0);
    await expect(facts).toBeFocused();
  }
});

async function expectInsidePane(page: Page, popup: Locator, anchor?: Locator) {
  await expect(popup).toBeVisible();
  await expect(async () => {
    const pane = await page.locator(".ah-conversation-frame").boundingBox();
    const box = await popup.boundingBox();
    if (!pane || !box) throw new Error("Missing pane or popup bounds");
    expect(box.x, "popup left edge").toBeGreaterThanOrEqual(pane.x);
    expect(box.y, "popup top edge").toBeGreaterThanOrEqual(pane.y);
    expect(box.x + box.width, "popup right edge").toBeLessThanOrEqual(
      pane.x + pane.width,
    );
    expect(box.y + box.height, "popup bottom edge").toBeLessThanOrEqual(
      pane.y + pane.height,
    );
    if (anchor) {
      const chip = await anchor.boundingBox();
      if (!chip) throw new Error("Missing anchor bounds");
      expect(box.x, "popup overlaps anchor horizontally").toBeLessThan(
        chip.x + chip.width,
      );
      expect(
        box.x + box.width,
        "popup overlaps anchor horizontally",
      ).toBeGreaterThan(chip.x);
    }
  }).toPass({ timeout: 5000 });
  await expect(popup).toBeInViewport({ ratio: 1 });
}
