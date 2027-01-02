import { execFileSync } from "node:child_process";
import { mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

const row = (page: Page, name: string) =>
  page.getByTestId(/^workspace-row-/).filter({ hasText: name });

async function openWorkspaces(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await page.getByTestId("fold-spaces").click();
  await expect(row(page, "ordinary-dir")).toBeVisible();
}

test("quiet pages discover a terminal clone, rename and removal without reloading", async ({
  page,
  hostProcess,
}) => {
  await openWorkspaces(page);

  const composer = await page.context().newPage();
  await composer.goto("/");
  await expect(composer.getByTestId("message-input")).toBeVisible();
  const place = (name: string) =>
    composer.getByRole("option").filter({ hasText: name });

  const documentRequests: string[] = [];
  for (const tab of [page, composer]) {
    tab.on("request", (request) => {
      if (request.resourceType() === "document")
        documentRequests.push(request.url());
    });
  }
  const home = join(await hostProcess.nativeRoot(), "alice");
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      env: { PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: "1" },
    });
  const source = join(home, "origin");
  const cloned = join(home, "src", "terminal-clone");
  const moved = join(home, "src", "terminal-moved");
  await mkdir(source);
  git("init", "-q", "-b", "main", source);
  git(
    "-C",
    source,
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.test",
    "commit",
    "-qm",
    "Initial",
    "--allow-empty",
  );
  git("clone", "-q", source, cloned);
  await expect(row(page, "terminal-clone")).toBeVisible();
  // The already-open composer keeps its quick buttons in place. The complete
  // workspace list in More still reflects the new snapshot.
  await composer.getByTestId("place-more").click();
  await expect(place("terminal-clone")).toBeVisible();

  await rename(cloned, moved);
  await expect(row(page, "terminal-moved")).toBeVisible();
  await expect(row(page, "terminal-clone")).toHaveCount(0);
  await expect(place("terminal-moved")).toBeVisible();
  await expect(place("terminal-clone")).toHaveCount(0);

  await rm(moved, { recursive: true });
  await expect(row(page, "terminal-moved")).toHaveCount(0);
  await expect(place("terminal-moved")).toHaveCount(0);
  expect(documentRequests).toEqual([]);
});
