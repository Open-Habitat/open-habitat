import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { expect, test } from "./lab-host";
import { openWorkspaceSettings } from "./workspaces";

// A workspace's own page: the name and new conversation stay in the head,
// and its settings, changes and introduction open as calm parts.
for (const width of [1600, 1280, 390]) {
  for (const locale of ["fi-FI", "en-US"]) {
    test.describe(`${width} ${locale}`, () => {
      test.use({
        viewport: { width, height: 900 },
        locale,
        reducedMotion: "reduce",
      });
      test("@workspace-header-c2a the workspace page keeps its head and opens its parts", async ({
        page,
      }) => {
        test.setTimeout(60000);
        await page.goto("/workspaces");
        await page.getByTestId("github-sign-in").click();
        await page
          .getByRole("link")
          .and(page.locator('a[href*="code=42"]'))
          .click();
        const session = await (await page.request.get("/auth/session")).json();
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers: {
                Origin: new URL(page.url()).origin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data: { sound: { default: "tuulikello" } },
            })
          ).ok(),
        ).toBe(true);
        const model = await (await page.request.get("/api/v1/snapshot")).json();
        const ws = model.workspaces.find(
          (w: { name: string }) => w.name === "aurinkokello",
        );
        let route = `/workspaces/${ws.workspace_id}`;
        const capture = async (state: string) => {
          if (!process.env.OH_HEADER_CAPTURE) return;
          await snapshot(
            page,
            `${process.env.OH_HEADER_CAPTURE}/${locale}-${width}-${state}`,
            { labOrigin: new URL(page.url()).origin },
          );
        };
        await page.goto(route);
        await expect(page.getByTestId("workspace-title")).toBeVisible();
        await expect(page.getByTestId("workspace-title")).toHaveText(
          "aurinkokello",
        );
        await expect(page.getByTestId("conversation-start")).toBeEnabled();
        await expect(page.locator(".ah-workspace-page-head")).toHaveCount(0);
        await capture("closed");
        await openWorkspaceSettings(page, "aurinkokello");
        for (const id of [
          "strip-name",
          "strip-icon",
          "strip-sound",
          "strip-model",
          "new-worktree",
          "workspace-archive",
          "delete-workspace",
          "workspace-path",
          "copy-path",
        ])
          await expect(page.getByTestId(id)).toBeVisible();
        await expect(page.getByTestId("start-multiplayer")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        ).toBe(true);
        const audit = await new AxeBuilder({ page })
          .include('[data-testid="own-page"]')
          .analyze();
        expect(
          audit.violations.filter((v) =>
            ["serious", "critical"].includes(v.impact ?? ""),
          ),
        ).toEqual([]);
        await capture("settings");

        await page.getByTestId("strip-name").click();
        await expect(page.getByTestId("strip-name-input")).toBeFocused();
        await page.getByTestId("strip-name-input").press("Escape");
        await expect(page.getByTestId("strip-name")).toBeFocused();
        await page.getByTestId("strip-name").click();
        await page
          .getByTestId("strip-name-input")
          .fill("Header layout example");
        const renamed = page.waitForResponse(
          (r) =>
            new URL(r.url()).pathname === "/api/v1/workspaces" &&
            !!r.request().postData()?.includes('"settings"'),
        );
        await page.getByTestId("strip-name-input").press("Enter");
        const confirmed = (await (await renamed).json()) as {
          workspace_id: string;
        };
        route = `/workspaces/${confirmed.workspace_id}`;
        await expect(page).toHaveURL(new RegExp(`${route}$`));
        await expect(page.getByTestId("workspace-title")).toHaveText(
          "Header layout example",
        );
        await expect(
          page.getByTestId(`fold-own:${confirmed.workspace_id}:settings`),
        ).toHaveAttribute("aria-expanded", "true");
        await page.getByTestId("delete-workspace").click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByTestId("delete-workspace")).toBeFocused();
        await page.getByTestId("new-worktree").click();
        await expect(page).toHaveURL(/conversation=new-worktree/);
        await expect(page.getByTestId("message-input")).toBeVisible();
        await page.goto(route);
        await openWorkspaceSettings(page);
        await page.getByTestId("conversation-start").click();
        await expect(page.getByTestId("message-input")).toBeVisible();
      });
    });
  }
}
