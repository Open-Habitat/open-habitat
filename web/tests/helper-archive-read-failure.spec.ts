import type { Spinoff } from "../src/app/spinoffs";
import { hostOrigin } from "../test-ports.mjs";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false);

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

const helper: Spinoff = {
  run_id: "01m6r1q934veb852ke10x2r3ac",
  title: "Accessibility review",
  created_at: "2026-11-08T12:00:00Z",
  state: "working",
  preserved: false,
  branch: "",
  worktree: "",
  source_branch: "main",
  summary: "",
  resident: { name: "reviewer", round_state: "working", rounds: 1 },
};

// Archiving touches no Taskfleet run, so a helper read that fails is no
// question for a conversation it names no helper of; one it named a helper
// of says the list may be incomplete beside the rows it could read.
test("a failed helper read asks only when helpers may exist", async ({
  page,
}) => {
  type Reply = { availability: string; runs: Spinoff[] } | "error";
  let reply: Reply = {
    availability: "partial",
    runs: [helper],
  };
  await page.route("**/api/v1/agents/pi:*/spinoffs**", (route) =>
    reply === "error"
      ? route.fulfill({ status: 503, json: { error: "unavailable" } })
      : route.fulfill({
          json: {
            schema_version: 1,
            parent_id: new URL(route.request().url()).pathname
              .split("/agents/")[1]
              .split("/spinoffs")[0],
            ...reply,
            transcripts: [],
          },
        }),
  );
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  await page.getByTestId("message-input").fill("Review this page");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByTestId("message-input")).toBeEnabled();
  const rail = page.getByRole("navigation").getByTestId(`agent-item-${id}`);
  const archive = rail.getByTestId("rail-archive-conversation");
  await expect(archive).toBeEnabled({ timeout: 25000 });
  let writes = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().endsWith("/api/v1/workspaces") &&
      request.postDataJSON()?.action === "conversation_archive"
    )
      writes++;
  });

  // Helpers, and a read that could not reach every record.
  await archive.click();
  const confirm = page.getByTestId("helper-archive-confirm");
  await expect(confirm.getByTestId("helper-archive-row")).toHaveCount(1);
  await expect(confirm.getByTestId("helper-archive-incomplete")).toHaveCount(1);
  await confirm.getByTestId("helper-archive-cancel").click();
  await expect(confirm).toHaveCount(0);
  expect(writes).toBe(0);

  // No helpers, and the read fails outright or reads only part: the
  // conversation archives the ordinary way.
  for (const failed of [
    "error",
    { availability: "partial", runs: [] },
  ] as Reply[]) {
    reply = failed;
    const read = page.waitForResponse((r) => r.url().includes("/spinoffs"));
    await archive.click();
    await read;
    await expect(rail).toHaveCount(0);
    await expect(confirm).toHaveCount(0);
    await expect(page.getByTestId("archive-notice")).toBeVisible();
    if (failed !== "error") break;
    expect(writes).toBe(1);
    // Restore it from the notice to try the second failure.
    await page.getByTestId("restore-notice").click();
    await expect(archive).toBeEnabled({ timeout: 25000 });
  }
  expect(writes).toBe(3);
});
