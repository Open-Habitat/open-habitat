import { labOrigin } from "../test-ports.mjs";
import { expect, test } from "./lab-host";
import { openWorkspacePage } from "./workspaces";

test.use({ baseURL: labOrigin, ignoreHTTPSErrors: true });

test("@lab first send shows the work that ran before the journal connected", async ({
  page,
}) => {
  const journal = "**/api/v1/events?*";
  let join!: () => void;
  const held = new Promise<void>((resolve) => {
    join = resolve;
  });
  let heldStreams = 0;
  await page.route(journal, async (route) => {
    if (route.request().resourceType() === "eventsource") heldStreams++;
    await held;
    await route.continue().catch(() => {
      // A newer snapshot can replace this connection before we release it.
    });
  });
  try {
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    await openWorkspacePage(page, "aurinkokello");
    expect(
      (
        await page.request.get("/fixture/scenario?value=pi-visual-hold")
      ).status(),
    ).toBe(204);
    await page.getByTestId("conversation-start").click();
    await expect(page).toHaveURL(/\?conversation=new$/);
    await page.getByTestId("message-input").fill("synthetic live output");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page).toHaveURL(/\?conversation=pi:/);
    const id = new URL(page.url()).searchParams.get("conversation");
    // Observe the actual host's retained start and update, not a timer or a
    // mocked journal: the browser has not received any SSE bytes yet.
    await expect
      .poll(async () => {
        const snapshot = await (
          await page.request.get("/api/v1/snapshot")
        ).json();
        const agent = snapshot.agents.find(
          (entry: { agent_id: string }) => entry.agent_id === id,
        );
        return agent?.live_tail.map(
          (event: { kind: string; payload: { text?: string } }) =>
            event.kind === "tool.updated"
              ? event.payload.text?.trim()
              : event.kind,
        );
      })
      .toEqual(
        expect.arrayContaining(["tool.started", "Synthetic build started"]),
      );
    expect(heldStreams).toBeGreaterThan(0);
    const connected = page.waitForResponse(
      (response) =>
        response.request().resourceType() === "eventsource" &&
        response.url().includes("/api/v1/events?") &&
        response.headers()["content-type"]?.includes("text/event-stream") ===
          true,
    );
    join();
    await connected;

    const turn = page.getByTestId("agent-turn");
    await expect(turn).toHaveCount(1);
    await expect(turn.getByTestId("stage-reply")).toHaveText(
      /Katson ensin, mitä työtilassa on\./,
    );
    await expect(turn.getByTestId("live-work-line")).toHaveText(
      "Synthetic build started",
    );
    await turn.getByTestId("turn-work-toggle").click();
    const running = turn
      .getByTestId("tool-row")
      .and(page.locator('[data-tool-name="bash"][data-state="running"]'));
    await expect(running).toHaveCount(1);
    await running.getByTestId("history-tool-toggle").click();
    await expect(running.locator(".ah-output-box")).toContainText(
      "Synthetic build started",
    );
  } finally {
    join();
    await page.request.get("/fixture/scenario?value=ready");
  }
});
