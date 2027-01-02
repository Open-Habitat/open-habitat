import { expect, test } from "./lab-host";

test("@worktree-containers containers and sibling worktrees never become workspace links", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByRole("navigation").first()).toBeVisible();
  expect((await page.request.get("/fixture/worktrees?beside=1")).status()).toBe(
    204,
  );
  await page.goto("/workspaces");
  await expect(page.getByTestId("workspaces-title")).toBeVisible();
  await page.getByTestId("fold-spaces").click();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  expect(
    snapshot.workspaces.some(
      (w: { name: string }) =>
        w.name.endsWith("__worktrees") || w.name === "aurinkokello__feature",
    ),
  ).toBe(false);
  const repository = snapshot.workspaces.find(
    (w: { name: string }) => w.name === "aurinkokello",
  );
  expect(
    repository.worktrees.some(
      (w: { name: string }) => w.name === "aurinkokello__feature",
    ),
  ).toBe(true);
  // The Workspaces page lists exactly the host's visible workspaces, so
  // ordinary projects stay and no worktree container becomes a workspace row.
  const visible = snapshot.workspaces.filter(
    (w: { visibility?: string; name: string }) =>
      w.visibility === "visible" && !w.name.startsWith("."),
  );
  for (const w of visible) {
    await expect(
      page.locator("main").getByTestId(`workspace-row-${w.workspace_id}`),
    ).toBeVisible();
  }
  const rowIds = await page
    .locator('main [data-testid^="workspace-row-"]')
    .evaluateAll((rows) =>
      rows
        .map((row) =>
          row.getAttribute("data-testid")?.slice("workspace-row-".length),
        )
        .sort(),
    );
  expect(rowIds).toEqual(
    visible.map((w: { workspace_id: string }) => w.workspace_id).sort(),
  );
  await expect(
    page.locator('[data-testid^="workspace-aurinkokello__"]'),
  ).toHaveCount(0);
  await page.goto(`/workspaces/${repository.workspace_id}`);
  await page.getByTestId(`fold-own:${repository.workspace_id}:git`).click();
  await expect(
    page
      .getByRole("region")
      .and(page.getByTestId("worktrees"))
      .getByRole("listitem")
      .and(page.getByTestId("worktree-row-aurinkokello__feature")),
  ).toBeVisible();
});
