import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { answeringTaskfleet } from "./answering-taskfleet";
import { archiveFromConfirmedView } from "./archive-proof";
import { expect, test } from "./lab-host";
import {
  openWorkspaceChanges,
  openWorkspaceConversations,
  openWorkspacePage,
  openWorkspaceSettings,
} from "./workspaces";

answeringTaskfleet(test);

// A worktree agent (ADR 0025) through the real gateway, daemon and native
// Git on the lab's synthetic home: the first message makes the branch and
// the worktree, the fake Pi commits and merges as an agent asked to would,
// and the top bar, rail and workspace page show what Git says afterwards.

async function accessible(page: Page, include?: string) {
  const builder = new AxeBuilder({ page }).exclude("[data-live-announcer]");
  if (include) builder.include(include);
  const result = await builder.analyze();
  expect(
    result.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    ),
  ).toEqual([]);
}

test("@draft-model-choice a worktree draft keeps its model until the first message creates it", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "aurinkokello");
  await openWorkspaceSettings(page, "aurinkokello");
  const newWorktree = page.locator("main").getByTestId("new-worktree");
  await newWorktree.click();
  await expect(page).toHaveURL(/conversation=new-worktree/);
  const picker = page.getByTestId("composer-model-picker");
  await picker.click();
  await page.getByTestId("quick-pick-openai-codex-gpt-6-luna").click();
  await picker.click();
  await page
    .getByTestId("quick-level-openai-codex-gpt-6-luna")
    .getByTestId("segment-high")
    .click();
  const draftURL = page.url();
  const draft = page.getByTestId("message-input");
  await expect(draft).toHaveValue("");
  await openWorkspacePage(page, "aurinkokello");
  await page.goBack();
  await expect(page).toHaveURL(draftURL);
  await expect(draft).toHaveValue("");
  await expect(picker).toHaveAttribute("data-model", "openai-codex/gpt-6-luna");
  await expect(picker).toHaveAttribute("data-thinking", "high");

  const created = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/v1/conversations",
  );
  await draft.fill("Use the worktree draft model");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const response = await created;
  const choice = {
    provider: "openai-codex",
    model: "gpt-6-luna",
    thinking: "high",
  };
  expect(response.request().postDataJSON()).toMatchObject({
    ...choice,
    new_worktree: { name: "use-the-worktree-draft" },
  });
  expect(await response.json()).toMatchObject({ startup_choice: choice });
  await expect(page).toHaveURL(/conversation=pi:/);
  await expect(page.locator(".ah-agent-header .ah-set-chip")).toHaveAttribute(
    "data-model",
    /(?:^|\/)gpt-6-luna$/,
  );

  await openWorkspacePage(page, "aurinkokello");
  await openWorkspaceSettings(page, "aurinkokello");
  await newWorktree.click();
  await expect(page).toHaveURL(draftURL);
  await expect(picker).toBeVisible();
  await expect(picker).not.toHaveAttribute(
    "data-model",
    "openai-codex/gpt-6-luna",
  );
});

test("@worktree-agent @a11y create, converse, ask to merge and see it merged", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const session = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.post("/api/v1/pi/models", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": session.csrf,
        },
        data: { model: "gpt-6-astra", thinking: "medium" },
      })
    ).ok(),
  ).toBeTruthy();
  await page.reload();
  await openWorkspacePage(page, "aurinkokello");
  await openWorkspaceSettings(page, "aurinkokello");
  await page
    .locator("main")
    .getByRole("button")
    .and(page.getByTestId("new-worktree"))
    .click();

  // Nothing exists yet: the empty conversation says what sending will do.
  const main = page.locator("main");
  await expect(main.getByTestId("worktree-intro")).toHaveAttribute(
    "data-base",
    "status-rivit",
  );
  await expect(main.getByTestId("worktree-intro")).toHaveAttribute(
    "data-dirty",
    "4",
  );
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const picker = main.getByTestId("composer-model-picker");
  await expect(picker).toHaveAttribute(
    "data-model",
    "openai-codex/gpt-6-astra",
  );
  await expect(picker).toHaveAttribute("data-thinking", "medium");
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    for (const width of [1920, 1000, 390]) {
      await page.setViewportSize({ width, height: 900 });
      // The page lays itself out for the new width partly in script, after
      // the resize: on a loaded host one read can see the intro in the new
      // column and the composer still in the old. Wait for them to agree; a
      // column that stays off still fails.
      const offset = async () => {
        const intro = await main.locator(".ah-worktree-intro").boundingBox();
        const composer = await main.locator(".ah-composer").boundingBox();
        if (!intro || !composer) throw new Error("Missing conversation column");
        return Math.abs(
          intro.x + intro.width / 2 - (composer.x + composer.width / 2),
        );
      };
      await expect.poll(offset).toBeLessThan(2);
      const intro = await main.locator(".ah-worktree-intro").boundingBox();
      if (!intro) throw new Error("Missing conversation column");
      expect(intro.x).toBeGreaterThanOrEqual(0);
      expect(intro.x + intro.width).toBeLessThanOrEqual(width);
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await accessible(page, "main");

  const editor = page
    .getByRole("textbox")
    .and(page.getByTestId("message-input"));
  const firstMessage = "Kirjoita muistiinpano ja commitoi se";
  let createRequests = 0;
  let conflict = "workspace_busy";
  await page.route("**/api/v1/conversations", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    createRequests++;
    if (!conflict) return route.continue();
    await route.fulfill({
      status: 409,
      json: { schema_version: 1, error: { code: conflict } },
    });
  });
  // The old refusal and the new named conflict both leave the exact first
  // message available. Retry clears the refusal; only Send posts again.
  for (const phase of ["before", "after"] as const) {
    await editor.fill(firstMessage);
    await page.getByRole("button").and(page.getByTestId("send")).click();

    await expect(editor).toHaveValue(firstMessage);
    await expect(main.getByTestId("creation-problem")).toBeVisible();
    await accessible(page, "main");
    if (process.env.OH_WORKTREE_CONFLICT_CAPTURE === "1") {
      const { snapshot } = await import("../lab/session.mjs");
      await snapshot(
        page,
        resolve(`../issues/worktree-agent-create-409/${phase}`),
        { labOrigin: new URL(page.url()).origin },
      );
    }
    expect(createRequests).toBe(phase === "before" ? 1 : 2);
    await page.getByRole("button").and(page.getByTestId("retry")).click();
    await expect(editor).toBeEnabled();
    await expect(editor).toHaveValue(firstMessage);
    conflict = phase === "before" ? "workspace_clone_running" : "";
  }
  expect(createRequests).toBe(2);
  await page.getByRole("button").and(page.getByTestId("send")).click();
  await expect(page).toHaveURL(/conversation=pi%3A|conversation=pi:/, {
    timeout: 30000,
  });
  await expect(main).toContainText("Commitoin muutoksen.", {
    timeout: 30000,
  });

  expect(createRequests).toBe(3);
  // The top bar reads the worktree's own Git: one commit ahead of its base.
  const chip = main.getByRole("button").and(page.getByTestId("git-chip"));
  await expect(chip).toHaveAttribute(
    "data-branch",
    "wt/kirjoita-muistiinpano-ja-commitoi",
    { timeout: 20000 },
  );
  await expect(chip).toHaveAttribute("data-base-ahead", "1", {
    timeout: 20000,
  });
  const rail = page.getByRole("navigation");
  // A finished worktree conversation whose reply was read here waits in
  // Sinun vuorosi until answered or Ei nyt (raise-to-your-turn), with its
  // worktree mark; its Git state is also available here and on the card.
  await expect(
    rail.getByTestId("rail-yours").locator(".ah-nav-worktree"),
  ).toHaveCount(1);
  await chip.click();
  const details = page.getByRole("dialog").and(page.getByTestId("git-dialog"));
  await expect(details).toContainText(
    "~/src/aurinkokello__worktrees/kirjoita-muistiinpano-ja-commitoi",
  );
  await accessible(page, ".ah-gs-dialog");
  await page.keyboard.press("Escape");
  await expect(chip).toBeFocused();
  await page.screenshot({
    path: "test-results-lab/evidence/worktree-agent-desktop-2-working.png",
  });

  // Merging is asked of the agent; the browser only reads Git again.
  await editor.fill("yhdistä haara status-rivit-haaraan");
  await page.getByRole("button").and(page.getByTestId("send")).click();
  await expect(main).toContainText(
    "Yhdistin haaran wt/kirjoita-muistiinpano-ja-commitoi haaraan status-rivit.",
    { timeout: 30000 },
  );
  await expect(chip).toHaveAttribute("data-merged", "true", { timeout: 20000 });
  await expect(
    rail.getByTestId("rail-yours").locator(".ah-nav-worktree.merged"),
  ).toHaveCount(1);
  await page.screenshot({
    path: "test-results-lab/evidence/worktree-agent-desktop-3-merged.png",
  });

  // The workspace page names the same merged worktree in its changes.
  await openWorkspacePage(page, "aurinkokello");
  await openWorkspaceChanges(page, "aurinkokello");
  await expect(
    page.getByTestId("worktrees").locator('[data-state="merged"]'),
  ).not.toHaveCount(0);
  await page.screenshot({
    path: "test-results-lab/evidence/worktree-agent-desktop-4-page.png",
    fullPage: true,
  });
  await accessible(page, "main");

  // A second worktree agent starts empty, not in the one just made.
  await openWorkspaceSettings(page, "aurinkokello");
  await main.getByRole("button").and(page.getByTestId("new-worktree")).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/conversation=new-worktree/);
  await page.goBack();

  // Archiving names the conversation's place, whose directory the daemon
  // checks against the native history.
  await openWorkspaceConversations(page, "aurinkokello");
  const row = main
    .locator("[data-matter]")
    .filter({
      has: page.getByTestId("archive-conversation"),
    })
    .first();
  await archiveFromConfirmedView(page, () =>
    row.getByRole("button").and(page.getByTestId("archive-conversation")),
  );
  await expect(row).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goBack();
  await page.getByTestId("phone-header-facts").click();
  await expect(page.getByTestId("menu-fact-git")).toBeVisible();
  await page.getByTestId("menu-fact-git").click();
  await expect(page.getByTestId("git-dialog")).toBeVisible();
  await page.screenshot({
    path: "test-results-lab/evidence/worktree-agent-phone-merged.png",
  });
});
