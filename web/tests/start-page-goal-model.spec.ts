import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_LAB: "1" });
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

for (const language of ["fi", "en-US"]) {
  for (const available of [true, false]) {
    test(`goal model available=${available} ${language}`, async ({ page }) => {
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();
      const session = await (await page.request.get("/auth/session")).json();
      const { workspaces } = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      const workspace = workspaces.find(
        (w: { name: string }) => w.name === "aurinkokello",
      );
      const workspaceChoice = {
        provider: "openai-codex",
        model: "gpt-6-astra",
        thinking: "medium",
      };
      for (const data of [
        { language },
        { workspace_model: { [workspace.workspace_id]: workspaceChoice } },
      ]) {
        const response = await page.request.put("/api/v1/account/preferences", {
          headers: {
            Origin: new URL(page.url()).origin,
            "X-Agent-Host-CSRF": session.csrf,
          },
          data,
        });
        expect(response.ok(), await response.text()).toBe(true);
      }
      const model = available
        ? "openai-codex/gpt-6-luna"
        : "not-a-provider/example";
      const directory = join(workspace.path, ".agents");
      await mkdir(directory, { recursive: true });
      await writeFile(
        join(directory, "start-page.md"),
        `---\ntitle: Workspace\ngoals:\n  - title: Plan work\n    guide: none\n    prompt: Make a plan.\n    model: ${model}\n    thinking: low\n---\n`,
      );
      await page.goto(`/workspaces/${workspace.workspace_id}`);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await page
        .getByTestId(`fold-own:${workspace.workspace_id}:goals`)
        .click();
      const created = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/v1/conversations" &&
          response.request().method() === "POST",
      );
      await page.getByTestId("starting-goal").first().click();
      expect(await (await created).json()).toMatchObject({
        startup_choice: available
          ? {
              provider: "openai-codex",
              model: "gpt-6-luna",
              thinking: "low",
              source: "goal",
            }
          : { ...workspaceChoice, source: "workspace" },
        goal_model_unavailable: !available,
      });
      await expect(page).toHaveURL(/\?conversation=pi:/);
      const picker = page.getByTestId("composer-model-picker");
      await expect(picker).toHaveAttribute(
        "data-model",
        available ? model : `openai-codex/${workspaceChoice.model}`,
      );
      await expect(picker).toHaveAttribute(
        "data-thinking",
        available ? "low" : "medium",
      );
      await picker.click();
      await expect(page.getByTestId("quick-model-panel")).toBeVisible();
      const notice = page.getByTestId("goal-model-unavailable");
      if (available) await expect(notice).toHaveCount(0);
      else {
        await expect(notice).toBeVisible();
        await page.reload();
        await expect(notice).toBeVisible();
        await expect(notice).toHaveCount(1);
      }
    });
  }
}
