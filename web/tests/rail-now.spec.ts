import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, test } from "./worker-host";
import {
  openFold,
  openWorkspaceConversations,
  openWorkspacePage,
  startEmptyConversation,
} from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

test("@rail-now @a11y workspaces stay alphabetical, hidden ones restore from the page, and the narrow rail keeps live work", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  // Wire seam: one workspace hidden and one renamed so that catalog order
  // is not alphabetical, without a host write.
  await page.route("**/api/v1/snapshot", async (route) => {
    // A page load can dispose a read that is still in flight.
    try {
      const response = await route.fetch();
      const body = await response.json();
      for (const w of body.workspaces)
        if (w.name === "without-metadata") w.visibility = "hidden";
        else if (w.name === "git-project") w.display_name = "zeta-project";
      await route.fulfill({ response, json: body });
    } catch {
      await route.abort().catch(() => {});
    }
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const nav = page
    .getByRole("navigation")
    .and(page.getByTestId("workspace-navigation"));
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
  await page.getByTestId("fold-spaces").click();
  const rows = page.locator('[data-testid^="workspace-row-"]');
  await expect(rows.first()).toBeVisible();
  const names = await rows.evaluateAll((links) =>
    links.map((a) => a.querySelector("span")?.textContent?.trim() ?? ""),
  );
  expect(names).toEqual(["ordinary-dir", "zeta-project"]);
  // Hidden workspaces live at the end of the page, not in the rail.
  await page.getByTestId("hidden-workspaces-toggle").click();
  await expect(page.locator('[data-testid^="hidden-workspace-"]')).toHaveCount(
    1,
  );
  await page.getByTestId("hidden-workspaces-toggle").click();
  // On the phone the drawer carries the places, not a workspace list.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("navigation-open").click();
  await expect(nav.getByTestId("place-spaces")).toBeVisible();
  await expect(nav.locator(".ah-workspace-row")).toHaveCount(0);
  await page.getByTestId("close-navigation").filter({ visible: true }).click();
  await page.setViewportSize({ width: 1280, height: 900 });

  // A conversation at work is live work: it shows in Käynnissä and stays
  // reachable from the narrow rail. The slow turn lasts long enough for
  // these checks.
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  await page.getByTestId("message-input").fill("hidas työ");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const url = new URL(page.url());
  const href = url.pathname + url.search;
  await expect(
    nav.getByTestId("rail-running").locator(`a[href="${href}"]`),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="workspace-navigation"]')
        .analyze()
    ).violations,
  ).toEqual([]);

  await nav.getByTestId("close-navigation").focus();
  await page.keyboard.press("Enter");
  await expect(nav.getByTestId("navigation-open")).toBeFocused();
  const dot = nav.getByTestId("rail-running").locator(`a[href="${href}"]`);
  await expect(dot).toBeVisible();
  await expect(nav.getByTestId("place-spaces")).toBeVisible();
  await expect(nav.locator(".ah-workspace-row")).toHaveCount(0);
});

test("@rail-now a new conversation appears only after its first message and waits in Sinun vuorosi", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const nav = page
    .getByRole("navigation")
    .and(page.getByTestId("workspace-navigation"));
  await openWorkspacePage(page, "ordinary-dir");
  await page.getByTestId("conversation-start").click();
  await expect(page).toHaveURL(/conversation=new$/);
  await expect(page.getByTestId("message-input")).toBeEnabled();
  // The empty field is not a conversation yet.
  await expect(nav.locator('[data-testid^="agent-item-new:"]')).toHaveCount(0);
  await expect(
    nav.getByTestId("rail-yours").locator('[data-testid^="agent-item-"]'),
  ).toHaveCount(0);
  await page.getByTestId("message-input").fill("ensimmäinen");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const id = new URL(page.url()).searchParams.get("conversation") ?? "";
  const row = nav.getByTestId("rail-yours").getByTestId(`agent-item-${id}`);
  await expect(row).toBeVisible({ timeout: 30000 });
  await expect(row.getByTestId("rail-mark")).toHaveAttribute(
    "data-state",
    "read",
    { timeout: 30000 },
  );
  await expect(
    nav.getByTestId("rail-quiet").getByTestId(`agent-item-${id}`),
  ).toHaveCount(0);
  await row.hover();
  await row.getByTestId("rail-not-now-conversation").click();
  const quietRow = nav
    .getByTestId("rail-quiet")
    .getByTestId(`agent-item-${id}`);
  await expect(quietRow).toBeVisible();
  await expect(row).toHaveCount(0);
  await expect(quietRow.getByTestId("rail-archive-conversation")).toBeEnabled();
  await expect(quietRow.getByTestId("rail-close-conversation")).toHaveCount(0);
});

for (const width of [1440, 390]) {
  test(`@state-agreement a resting reply after restart has one state at ${width}px`, async ({
    page,
  }) => {
    await page.request.get("/fixture/conversations-reset");
    await page.request.get("/fixture/scenario?value=ready");
    await page.request.get("/fixture/keep-workspaces?names=ordinary-dir");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page.locator('a[href*="code=42"]').click();
    const nav = page.getByTestId("workspace-navigation");
    await page.getByTestId("workspaces-page").waitFor();
    await openWorkspacePage(page, "ordinary-dir");
    const workspace = page.url();
    await page.getByTestId("conversation-start").click();
    await page.getByTestId("message-input").fill("Sample checklist");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
    const id = new URL(page.url()).searchParams.get("conversation");
    const row = nav.getByTestId("rail-yours").getByTestId(`agent-item-${id}`);
    await expect(row.getByTestId("rail-mark")).toHaveAttribute(
      "data-state",
      "read",
      { timeout: 30000 },
    );

    // The restarted daemon knows the last reply and its read receipt, but
    // no longer has the previous process's command observation.
    await page.route("**/api/v1/snapshot", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      const agent = body.agents.find(
        (a: { agent_id: string }) => a.agent_id === id,
      );
      if (agent) {
        agent.process = "unknown";
        agent.activity = "unknown";
      }
      await route.fulfill({ response, json: body });
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(workspace);
    await openWorkspaceConversations(page, "ordinary-dir");
    if (width === 390) {
      await page.getByTestId("navigation-open").click();
      await expect(nav.getByTestId("rail-yours")).toBeInViewport();
    }
    await expect(row).toBeVisible();
    const waiting = await nav
      .getByTestId("rail-yours")
      .locator('[data-testid^="agent-item-"]')
      .count();
    const card = page.locator(`main [data-matter="${id}"]`);
    const readLabel = /odottaa vastaustasi|waiting for your reply/i;
    await expect(card).toContainText(readLabel);
    const wsId = new URL(workspace).pathname.split("/").pop() ?? "";
    await expect(page.getByTestId(`fold-own:${wsId}:waits`)).toContainText(
      String(waiting),
    );
    await nav.getByTestId("place-spaces").click();
    await openFold(page, "waits");
    const waitingRow = page.getByTestId(`workspace-waiting-${id}`);
    await expect(waitingRow).toBeVisible();
    await expect(waitingRow).toContainText(readLabel);
  });
}
