import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { snapshot } from "../lab/session.mjs";
import { labOrigin } from "../test-ports.mjs";
import { openHeaderPanel, pressHeaderRow } from "./conversation-view";
import { editorEntry } from "./editor-path";
import { expect, test } from "./lab-host";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });
for (const width of [1440, 390]) {
  for (const language of ["fi", "en-US"]) {
    test(`@lab YAML explanation ${width} ${language}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();
      const session = await (await page.request.get("/auth/session")).json();
      const headers = { Origin: labOrigin, "X-Agent-Host-CSRF": session.csrf };
      for (const data of [
        { language },
        { experimental: { "explain-mode": true } },
      ]) {
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers,
              data,
            })
          ).ok(),
        ).toBe(true);
      }
      const state = await (await page.request.get("/api/v1/snapshot")).json();
      const root = state.workspaces.find(
        (w: { name: string }) => w.name === "aurinkokello",
      ).path;
      await writeFile(
        join(root, "preview.yml"),
        "name: Example\nsteps:\n  - name: Test\n    run: |\n      npm ci\n      npm test\nempty: []\n",
      );
      await page.goto("/agents/pi:a1a1a1a1-0000-4000-8000-000000000001");
      // Enable while the conversation controls are visible; opening a panel
      // remains a safe action in Explain mode, also at phone width.
      await pressHeaderRow(page, "explain");
      await openHeaderPanel(page, "toggle-editor");
      if (width === 390) await page.getByTestId("hide-conversation").click();
      const path = page.getByTestId("editor-picker");
      const card = page.getByTestId("explain-card");
      const explain = async (target: typeof path, id: string) => {
        await target.hover();
        await expect(card).toHaveAttribute("data-card", id);
        await expect(card).toBeInViewport();
        if (process.env.OH_POLKU_EVIDENCE) {
          await snapshot(
            page,
            join(process.env.OH_POLKU_EVIDENCE, `${id}-${width}-${language}`),
            { labOrigin },
          );
        }
      };
      await explain(path, "D02");
      await path.click();
      const entry = editorEntry(page, "preview.yml");
      await explain(entry, "D06");
      const newFile = page.getByTestId("editor-path-new");
      await explain(newFile, "D07");
      await newFile.click();
      const name = page.getByTestId("editor-path-name");
      await name.fill("explain-must-not-create.txt");
      const create = page.getByTestId("editor-path-create");
      let writes = 0;
      page.on("request", (request) => {
        if (
          request.method() === "POST" &&
          request.url().endsWith("/workspaces/editor/file")
        )
          writes++;
      });
      await explain(create, "D16");
      await create.click();
      await expect(name).toBeVisible();
      await name.press("Enter");
      await expect(name).toBeVisible();
      await page.getByTestId("editor-path-cancel").click();
      expect(writes).toBe(0);
      await entry.click();
      const preview = page.getByTestId("yaml-preview");
      await expect(preview).toBeVisible();
      await preview.getByText("Example", { exact: true }).hover();
      await expect(card).toHaveAttribute("data-card", "D09");
      // The card is read in the chosen language; its wording is not tested.
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(card).not.toBeEmpty();
      await expect(card).toBeInViewport();
      if (process.env.OH_VISUAL_CAPTURE === "1") {
        await snapshot(
          page,
          `../issues/frontmatter-nested-preview/evidence/explain-${width}-${language}`,
          { labOrigin },
        );
      }
    });
  }
}
