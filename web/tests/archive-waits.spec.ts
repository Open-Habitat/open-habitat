import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import {
  expectHeaderRow,
  prepareHeaderAction,
  pressHeaderRow,
} from "./conversation-view";
import { expect, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  reducedMotion: "reduce",
});
answeringTaskfleet(test);

const input = (page: import("@playwright/test").Page) =>
  page.getByTestId("message-input");

async function openWith(page: import("@playwright/test").Page, prompt: string) {
  expect(
    (await page.request.get("/fixture/scenario?value=ready")).status(),
  ).toBe(204);
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await input(page).fill(prompt);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(
    page.locator('[data-testid="stage-reply"][data-reply-role="final"]').last(),
  ).toContainText("Käynnistin esikatselun ja testit.");
  const id = new URL(page.url()).searchParams.get("conversation");
  if (!id) throw new Error("Missing conversation id");
  await expect
    .poll(async () => {
      const snapshot = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      return snapshot.agents.find(
        (agent: { agent_id: string }) => agent.agent_id === id,
      )?.history;
    })
    .toBe("readable");
  await page.reload();
  await expectHeaderRow(page, "archive", "enabled");
  return id;
}

async function archiveState(page: import("@playwright/test").Page, id: string) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  return snapshot.agents.find(
    (agent: { agent_id: string }) => agent.agent_id === id,
  )?.archive;
}

test("@archive a pure wait is not asked about and a wait with work asks only about the work", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const { id } = { id: await openWith(page, "fixture archive wait and work") };
  await prepareHeaderAction(page);
  await pressHeaderRow(page, "archive");
  const dialog = page.getByTestId("archive-confirmation");
  await expect(dialog).toBeVisible();
  const rows = dialog.getByTestId("archive-process-row");
  await expect(rows).toHaveCount(1);
  await expect(rows.nth(0)).toContainText("preview");
  await expect(rows.nth(0)).not.toContainText("npm run dev");
  await expect(dialog).not.toContainText("odotus");
  await rows.nth(0).getByTestId("archive-process-command").click();
  await expect(rows.nth(0)).toContainText("npm run dev");
  await dialog.getByTestId("archive-process-confirm").click();
  await expect(page.getByTestId("archive-notice")).toBeVisible();
  await expect(page.getByTestId("archive-notice-detail")).toContainText(
    "preview (npm run dev)",
  );
  await expect(page.getByTestId("archive-notice-detail")).not.toContainText(
    "odotus",
  );
  expect(await archiveState(page, id)).toBe("archived");
});

for (const kind of ["other", "unknown"] as const) {
  test(`@archive a ${kind} wait still asks before it is stopped`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const id = await openWith(page, `fixture archive ${kind} wait`);
    await prepareHeaderAction(page);
    await pressHeaderRow(page, "archive");
    const dialog = page.getByTestId("archive-confirmation");
    await expect(dialog).toBeVisible();
    const row = dialog.getByTestId("archive-process-row");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(
      kind === "other" ? "toisen odotus" : "ehkä odotus",
    );
    const command =
      kind === "other"
        ? "taskfleet run wait 01m53wnktnxb4w2xgdd79a66df"
        : "/tmp/wait-loop.sh";
    await expect(row).not.toContainText(command);
    await row.getByTestId("archive-process-command").click();
    await expect(row).toContainText(command);
    await expect(row).toContainText("keskeneräinen työ ja lokit voivat kadota");
    await dialog.getByTestId("archive-process-confirm").click();
    await expect.poll(() => archiveState(page, id)).toBe("archived");
  });
}

for (const kind of ["pure", "wrapped"] as const) {
  test(`@handoff a ${kind} wait ${kind === "pure" ? "needs no confirmation" : "asks before stopping"}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
    const session = await (await page.request.get("/auth/session")).json();
    const headers = {
      Origin: hostOrigin,
      "X-Agent-Host-CSRF": session.csrf as string,
    };
    const model = await page.request.post("/api/v1/pi/models", {
      headers,
      data: {
        provider: "openai-codex",
        model: "gpt-6.1-sol",
        thinking: "high",
      },
    });
    expect(model.ok()).toBe(true);
    await page.goto("/workspaces");
    await openWorkspacePage(page, "ordinary-dir");
    await startEmptyConversation(page);
    await input(page).fill(`fixture archive ${kind} wait`);
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(
      page
        .locator('[data-testid="stage-reply"][data-reply-role="final"]')
        .last(),
    ).toContainText("Käynnistin esikatselun ja testit.");
    await input(page).fill("fixture jatkumo prosessin aikana");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page.getByTestId("handoff-start")).toBeEnabled();
    await page.getByTestId("handoff-start").click();
    const dialog = page.getByTestId("archive-confirmation");
    if (kind === "wrapped") {
      await expect(dialog).toBeVisible();
      const row = dialog.getByTestId("archive-process-row");
      await expect(row).toHaveCount(1);
      await expect(row).toContainText("silmukka");
      await expect(row).toContainText(
        "keskeneräinen työ ja lokit voivat kadota",
      );
      await expect(row).not.toContainText("taskfleet run wait");
      await row.getByTestId("archive-process-command").click();
      await expect(row).toContainText("--ignore-context-notices");
      await dialog.getByTestId("archive-process-confirm").click();
    } else {
      await expect(dialog).toHaveCount(0);
    }
    await expect(page.getByTestId("handoff-opening")).toBeVisible();
  });
}
