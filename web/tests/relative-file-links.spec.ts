import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Locator } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

const test = createHostTest(false);
test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1366, height: 844 },
});

const path = "reports/example.md";

async function replyWithLinks(page: Page, workspace: string) {
  await page
    .getByRole("navigation")
    .getByTestId(`workspace-${workspace}`)
    .click();
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await page
    .getByTestId("message-input")
    .fill(
      `\`${path}:3\` \`${path}\` [at line](${path}:3) [file](${path}) [**unsupported**](./${path}#summary) [**parent**](../${path}#summary)`,
    );
  await page.getByTestId("send").click();
  const reply = page.locator('li[data-kind="assistant"]').last();
  await expect(reply.getByText("unsupported", { exact: true })).toBeVisible();
  return reply;
}

async function expectInertDestinations(page: Page, reply: Locator) {
  const url = page.url();
  for (const name of ["unsupported", "parent"]) {
    await expect(reply.getByRole("link", { name, exact: true })).toHaveCount(0);
    await reply.getByText(name, { exact: true }).click();
  }
  await expect(page).toHaveURL(url);
  expect(page.context().pages()).toHaveLength(1);
}

test("relative file links use the conversation workspace and do not navigate", async ({
  page,
}) => {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(
    page.getByRole("navigation").getByTestId("workspace-git-project"),
  ).toBeVisible();
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const root = snapshot.workspaces.find(
    (workspace: { name: string }) => workspace.name === "git-project",
  ).path;
  await mkdir(join(root, dirname(path)), { recursive: true });
  await writeFile(join(root, path), "# Example\n\nSynthetic target line\n");

  const first = await replyWithLinks(page, "git-project");
  const opener = page.getByTestId("editor-document");
  const links = [
    [`${path}:3`, "Synthetic target line"],
    [path, "# Example"],
    ["at line", "Synthetic target line"],
    ["file", "# Example"],
  ] as const;
  for (const [label, activeLine] of links) {
    await first.getByRole("link", { name: label, exact: true }).click();
    await expect(opener.locator(".cm-activeLine")).toHaveText(activeLine);
  }
  await expectInertDestinations(page, first);
  await page.getByTestId("close-editor").click();

  const second = await replyWithLinks(page, "ordinary-dir");
  const problem = page.getByTestId("editor-problem");
  for (const [label] of links) {
    const response = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/workspaces/editor/file" &&
        url.searchParams.get("path") === path
      );
    });
    await second.getByRole("link", { name: label, exact: true }).click();
    expect((await response).status()).toBe(404);
    await expect(problem).toHaveCount(1);
    await expect(problem).toContainText(path);
    await expect(problem.getByTestId("editor-reload")).toHaveCount(0);
    await expect(opener).toBeHidden();
  }
  await expectInertDestinations(page, second);
});
