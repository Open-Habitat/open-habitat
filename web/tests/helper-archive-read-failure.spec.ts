import type { Spinoff } from "../src/app/spinoffs";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { createHostTest, expect } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

const test = createHostTest(false);
answeringTaskfleet(test);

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

// Archiving touches no Taskfleet run and no longer waits for the helper read,
// so a read that fails never stands in the row's way: the conversation
// archives at once, and the notice says the list may be incomplete only
// beside helpers the read did name, or a snapshot that counts runs.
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
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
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
  const writes: ("archive" | "restore")[] = [];
  page.on("request", (request) => {
    if (
      request.method() !== "POST" ||
      !request.url().endsWith("/api/v1/workspaces")
    )
      return;
    const body = request.postDataJSON();
    if (body?.action === "conversation_archive")
      writes.push(body.archived ? "archive" : "restore");
  });

  // The fake Pi's history is still being written for a moment after the turn
  // ends, and the archive is sent with the click now (no helper question
  // before it), so a click inside that moment is refused as changed.
  await page.waitForTimeout(500);
  const notice = page.getByTestId("archive-notice");
  const detail = notice.getByTestId("archive-notice-detail");
  const sent: typeof writes = [];
  const archiveOnce = async () => {
    const read = page.waitForResponse((r) => r.url().includes("/spinoffs"));
    await archive.click();
    await expect(rail).toHaveCount(0);
    await expect(notice).toBeVisible();
    // The page has left the archived conversation for an empty field.
    await expect(page).toHaveURL(/\?conversation=new$/);
    await expect(page.getByTestId("message-input")).toBeVisible();
    await read;
    sent.push("archive");
    await expect.poll(() => writes).toEqual(sent);
  };
  // The row is back with the click, but the restore is sent only once the
  // archive before it is answered, and the page returns to the conversation
  // only once the restore is. A next round begun before either would count
  // one write too few, or be carried into the archived conversation, where
  // the notice is not shown.
  const restoreOnce = async () => {
    await page.getByTestId("restore-notice").click();
    await expect(archive).toBeEnabled({ timeout: 25000 });
    sent.push("restore");
    await expect.poll(() => writes).toEqual(sent);
    await expect(page.getByTestId("message-input")).toBeVisible();
  };

  // Helpers, and a read that could not reach every record: they are named,
  // and the notice waits for × rather than closing.
  await archiveOnce();
  await expect(detail).toHaveCount(1);
  await expect(detail).toContainText("reviewer");
  await restoreOnce();

  // No helpers, and the read fails outright or reads only part: the
  // conversation archives the ordinary way and the notice has nothing to add.
  for (const failed of [
    "error",
    { availability: "partial", runs: [] },
  ] as Reply[]) {
    reply = failed;
    await archiveOnce();
    await expect(detail).toHaveCount(0);
    await restoreOnce();
  }
  // Three archives and three restores, each sent once.
  expect(writes).toEqual([
    "archive",
    "restore",
    "archive",
    "restore",
    "archive",
    "restore",
  ]);
});
