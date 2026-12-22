import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./lab-host";

for (const [width, locale] of [
  [1440, "fi-FI"],
  [390, "en-US"],
] as const) {
  test.describe(`cleanup rule ${width} ${locale}`, () => {
    test.use({
      viewport: { width, height: 900 },
      locale,
      reducedMotion: "reduce",
    });
    test("opts in, shows row dates, keeps and restores from a completed receipt", async ({
      page,
    }, info) => {
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
      const session = await (await page.request.get("/auth/session")).json();
      expect(
        (
          await page.request.put("/api/v1/account/preferences", {
            headers: {
              Origin: new URL(page.url()).origin,
              "X-Agent-Host-CSRF": session.csrf,
            },
            data: { language: locale === "fi-FI" ? "fi" : "en" },
          })
        ).ok(),
      ).toBe(true);
      expect((await page.request.get("/fixture/worktrees")).status()).toBe(204);
      const snapshot = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      const workspace = snapshot.workspaces.find(
        (w: { name: string }) => w.name === "aurinkokello",
      );

      await page.goto("/settings/storage");
      await expect(page.getByTestId("cleanup-worktrees")).toBeVisible();
      await expect(page.getByTestId("worktree-rule-panel")).toHaveCount(0);
      await page.goto("/settings/experimental");
      const switches = page.getByTestId(
        "experimental-worktree-cleanup-rule-choice",
      );
      await expect(switches.getByTestId("segment-off")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await switches.getByTestId("segment-on").click();
      await expect(switches.getByTestId("segment-on")).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      await page.goto("/settings/storage");
      const preview = page.getByTestId("worktree-rule-preview");
      await expect(preview).toBeVisible();
      await expect(page.getByTestId("worktree-rule-date")).toHaveCount(0);
      const row = page.getByTestId("worktree-row-valmis");
      const ruleRow = row.getByTestId("worktree-rule-row");
      const reviewDate = row.getByTestId("worktree-rule-date");
      for (let attempt = 0; attempt < 3; attempt++) {
        await preview.click();
        await expect(
          page.getByTestId("worktree-rule-preview-result"),
        ).toContainText("valmis");
        await page.getByTestId("worktree-rule-enable").click();
        await expect(ruleRow).toBeVisible();
        // The lab host shares a real /proc with other same-UID commands.
        // If a process couldn't be read, the rule correctly withholds a
        // date. Retry the observation, never fake a successful check.
        if (
          (await ruleRow.getAttribute("data-reason")) !== "check_incomplete" ||
          attempt === 2
        )
          break;
        await page.getByTestId("worktree-rule-stop").click();
      }
      await expect(reviewDate).toBeVisible();
      const time = await reviewDate.locator("time").getAttribute("datetime");
      expect(time).toBeTruthy();
      await page.goto(`/workspaces/${workspace.workspace_id}`);
      await expect(reviewDate.locator("time")).toHaveAttribute(
        "datetime",
        time ?? "",
      );
      if (width === 390) await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-explain").click();
      await expect(page.getByTestId("explain-bar")).toBeVisible();
      if (width === 390)
        await page
          .getByRole("button")
          .and(page.getByTestId("close-navigation"))
          .click();
      const keep = row.getByTestId("worktree-rule-keep");
      await keep.hover();
      await expect(page.getByTestId("explain-card")).toHaveAttribute(
        "data-card",
        "T49",
      );
      await page.screenshot({ path: info.outputPath("workspace-explain.png") });
      await keep.click();
      await expect(reviewDate).toBeVisible(); // Explain mode does not change policy.
      await page.getByTestId("explain-stop").click();
      await keep.click();
      await expect(row.getByTestId("worktree-rule-undo")).toBeVisible();
      await expect(reviewDate).toHaveCount(0);
      await page.goto("/settings/storage");
      await expect(row.getByTestId("worktree-rule-undo")).toBeVisible();
      await row.getByTestId("worktree-rule-undo").click();
      await expect(row.getByTestId("worktree-rule-undo")).toHaveCount(0);
      await page.getByTestId("worktree-rule-stop").click();
      await expect(preview).toBeVisible();
      await expect(page.getByTestId("cleanup-worktrees")).toBeVisible();

      // The advisory build intentionally cannot produce a removal. Supply
      // a contract-valid receipt at the browser boundary; real Git restore
      // and its no-overwrite behavior are tested in the daemon.
      let restored = false;
      const id = "wr_AAAAAAAAAAAAAAAAAAAAAAAA";
      await page.route("**/api/v1/workspaces", async (route) => {
        const body = route.request().postDataJSON();
        if (
          body?.action !== "worktree_rule_status" &&
          body?.action !== "worktree_rule_restore"
        )
          return route.continue();
        if (body.action === "worktree_rule_restore") {
          expect(body.entry).toBe(id);
          expect(body).not.toHaveProperty("path");
          expect(body).not.toHaveProperty("branch");
          restored = true;
        }
        await route.fulfill({
          json: {
            schema_version: 1,
            state: "rule",
            enabled: true,
            automatic: false,
            preview: false,
            complete: true,
            checked_at: "2026-12-29T12:00:00Z",
            rows: [
              {
                id,
                workspace_id: workspace.workspace_id,
                entry: "finished",
                name: "Finished work",
                branch: "finished",
                outcome: restored ? "restored" : "removed",
                reason: restored ? "restored" : "removed",
                size_bytes: 4096,
              },
              {
                id: "wr_BBBBBBBBBBBBBBBBBBBBBBBB",
                workspace_id: workspace.workspace_id,
                entry: "ignored",
                name: "Build output",
                outcome: "kept",
                reason: "ignored",
              },
            ],
          },
        });
      });
      await page.goto("/workspaces");
      const notice = page.getByTestId("worktree-rule-notice");
      await expect(notice).toBeVisible();
      await notice
        .getByTestId("worktree-rule-details")
        .locator("summary")
        .click();
      await expect(
        notice.getByTestId("worktree-rule-result-removed"),
      ).toContainText("Finished work");
      await expect(
        notice.getByTestId("worktree-rule-result-kept"),
      ).toContainText("Build output");
      await notice.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath("start-result.png") });
      const audit = await new AxeBuilder({ page })
        .include('[data-testid="worktree-rule-notice"]')
        .analyze();
      expect(
        audit.violations.filter((v) =>
          ["serious", "critical"].includes(v.impact ?? ""),
        ),
      ).toEqual([]);
      await notice.getByTestId("worktree-rule-restore").click();
      const dialog = page.getByTestId("worktree-rule-restore-dialog");
      await expect(dialog).toContainText("finished");
      await dialog.getByTestId("worktree-rule-confirm-restore").click();
      await expect(dialog).toHaveCount(0);
      await expect(
        notice.getByTestId("worktree-rule-result-restored"),
      ).toBeVisible();
      expect(restored).toBe(true);
    });
  });
}
