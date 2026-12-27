import type { Page, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import {
  headerAction,
  openedConversation,
  prepareHeaderAction,
} from "./conversation-view";
import { expect, test } from "./worker-host";

answeringTaskfleet(test);

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

type Agent = Record<string, unknown> & {
  agent_id: string;
  workspace_id: string;
  archive?: string;
};
type Body = {
  agents: Agent[];
  workspaces: { workspace_id: string; name: string; visibility?: string }[];
};

async function signIn(page: Page) {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function openNewShell(page: Page) {
  await signIn(page);
  const session = (await (await page.request.get("/auth/session")).json()) as {
    csrf: string;
  };
  const put = await page.request.put("/api/v1/account/preferences", {
    headers: {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    },
    data: { experimental: { "new-shell": true } },
  });
  expect(put.ok()).toBe(true);
  await page.goto("/workspaces");
  await expect(page.getByTestId("workspaces-page")).toBeVisible();
}

async function snapshot(page: Page) {
  const response = await page.request.get("/api/v1/snapshot");
  expect(response.ok()).toBe(true);
  return (await response.json()) as Body;
}

async function workspaceId(page: Page, name = "ordinary-dir") {
  const body = await snapshot(page);
  const workspace = body.workspaces.find(
    (w) => w.name === name && w.visibility !== "hidden",
  );
  expect(workspace).toBeTruthy();
  if (!workspace) throw new Error(`workspace ${name} missing`);
  return workspace.workspace_id;
}

async function markWaiting(route: Route, agentId: string, text: string) {
  const response = await route.fetch();
  const body = (await response.json()) as Body;
  for (const a of body.agents) {
    if (a.agent_id !== agentId || a.archive === "archived") continue;
    const now = new Date().toISOString();
    a.archive = "active";
    a.run_active = false;
    a.open_questions = [{ entry_key: "q-test", opened_at: now, text }];
    a.turn_mark = { state: "raised", at: now };
    for (const key of [
      "pending_question",
      "last_reply",
      "waiting_on",
      "non_waking_processes",
      "spinoffs_working",
      "spinoffs_idle",
      "archived_at",
      "agent_section",
      "failure",
      "rest",
      "interrupted_turn",
    ])
      delete a[key];
  }
  try {
    await route.fulfill({ response, json: body });
  } catch {
    // The page may have navigated or aborted this read meanwhile.
  }
}

async function createConversation(
  page: Page,
  ws: string,
  text: string,
  waitForReply = true,
) {
  await page.goto(`/workspaces/${ws}`);
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  await expect(page).toHaveURL(/conversation=new$/);
  await expect(page.getByTestId("message-input")).toBeEnabled();
  await page.getByTestId("message-input").fill(text);
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page).toHaveURL(/conversation=(pi|%3Api)/);
  const id = decodeURIComponent(
    new URL(page.url()).searchParams.get("conversation") ?? "",
  );
  await openedConversation(page);
  if (waitForReply)
    await expect(
      page.getByTestId("rail-yours").getByTestId(`agent-item-${id}`),
    ).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("message-input")).toBeVisible();
  return id;
}

async function archiveAndWait(page: Page) {
  const view = page.url();
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) {
      if (page.url() === view) await page.reload();
      else await page.goto(view);
    }
    await prepareHeaderAction(page);
    const action = headerAction(page, "archive");
    await expect(action).toBeEnabled();
    const response = page.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        new URL(r.url()).pathname === "/api/v1/workspaces" &&
        r.request().postDataJSON()?.action === "conversation_archive",
    );
    await action.click();
    const reply = await response;
    if (reply.status() === 200) return;
    if (attempt === 2)
      throw new Error(
        `conversation_archive refused ${reply.status()}: ${await reply.text()}`,
      );
    expect(reply.status()).toBe(409);
  }
}

test.describe("@new-shell", () => {
  test("@arrival-default arrival opens the saved default workspace after quick choices load", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openNewShell(page);
    const body = await snapshot(page);
    const visible = body.workspaces.filter(
      (w) => w.visibility === "visible" && !w.name.startsWith("."),
    );
    expect(visible.length).toBeGreaterThanOrEqual(2);
    const [first, saved] = visible;
    expect(saved.workspace_id).not.toBe(first.workspace_id);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let requested = false;
    await page.route(
      "**/api/v1/account/workspace-quick-choices",
      async (route) => {
        requested = true;
        await gate;
        await route.fulfill({
          json: {
            schema_version: 1,
            list: [saved.workspace_id],
            answered: [],
            quick: [saved.workspace_id],
            default: saved.workspace_id,
            offer: null,
            usage: {},
          },
        });
      },
    );
    const snapshotted = page.waitForResponse(
      (r) =>
        r.request().method() === "GET" &&
        new URL(r.url()).pathname === "/api/v1/snapshot",
    );
    await page.goto("/");
    await snapshotted;
    await expect.poll(() => requested).toBe(true);
    // The snapshot is ready while the quick-choice read is still open.
    await page.waitForTimeout(300);
    release();
    await expect(page).toHaveURL(
      new RegExp(`/workspaces/${saved.workspace_id}\\?conversation=new$`),
    );
  });

  test("@arrival-default arrival opens a new conversation when quick choices never answer", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    let requested = false;
    await page.route("**/api/v1/account/workspace-quick-choices", async () => {
      requested = true;
      await new Promise<void>(() => {});
    });
    await page.goto("/");
    await expect.poll(() => requested).toBe(true);
    await expect(page).toHaveURL(/\/workspaces\/ws_[^?]+\?conversation=new$/, {
      timeout: 10000,
    });
    await expect(page.getByTestId("message-input")).toBeVisible();
  });

  test("arrival opens the last conversation, a new tab finds it, another computer starts new", async ({
    page,
    browser,
  }) => {
    test.setTimeout(180000);
    await openNewShell(page);
    const ws = await workspaceId(page);
    let creates = 0;
    page.on("request", (r) => {
      if (
        r.method() === "POST" &&
        new URL(r.url()).pathname === "/api/v1/conversations"
      )
        creates += 1;
    });
    const agentId = await createConversation(
      page,
      ws,
      "Muista tämä keskustelu",
    );
    expect(agentId).toMatch(/^pi:/);
    const nav = page.getByRole("navigation");
    await expect(nav.getByTestId("workspace-ordinary-dir")).toHaveCount(0);
    await expect(
      page.locator('[data-testid^="place-"][aria-current="page"]'),
    ).toHaveCount(0);
    await expect(
      nav
        .getByTestId("rail-yours")
        .getByTestId(`agent-item-${agentId}`)
        .getByTestId("rail-row-workspace"),
    ).toContainText("ordinary-dir");
    const opened = new URL(page.url());
    const openedRoute = opened.pathname + opened.search;
    await page.goto("/");
    await expect
      .poll(() => {
        const now = new URL(page.url());
        return now.pathname + now.search;
      })
      .toBe(openedRoute);
    expect(creates).toBe(1);

    const second = await page.context().newPage();
    await second.goto("/");
    await expect
      .poll(() => {
        const now = new URL(second.url());
        return now.pathname + now.search;
      })
      .toBe(openedRoute);
    await second.close();

    const other = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      ignoreHTTPSErrors: true,
      viewport: { width: 1440, height: 900 },
    });
    try {
      const otherPage = await other.newPage();
      await signIn(otherPage);
      let otherCreates = 0;
      otherPage.on("request", (r) => {
        if (
          r.method() === "POST" &&
          new URL(r.url()).pathname === "/api/v1/conversations"
        )
          otherCreates += 1;
      });
      await otherPage.goto("/");
      await expect(otherPage).toHaveURL(
        /\/workspaces\/[^?]+\?conversation=new$/,
      );
      await expect(otherPage.getByTestId("message-input")).toBeVisible();
      await expect(
        otherPage.locator('[data-testid^="place-"][aria-current="page"]'),
      ).toHaveCount(0);
      expect(otherCreates).toBe(0);
    } finally {
      await other.close();
    }
  });

  test("archiving the open conversation opens the next waiting one, otherwise an empty field", async ({
    page,
  }) => {
    test.setTimeout(180000);
    await openNewShell(page);
    const ws = await workspaceId(page);
    const firstId = await createConversation(
      page,
      ws,
      "Ensimmäinen arkistoitava",
    );
    const secondId = await createConversation(page, ws, "Toinen odottava");
    await page.route("**/api/v1/snapshot", (route) =>
      markWaiting(route, secondId, "Merkitse tarkistus odottavaksi."),
    );
    await page.goto(
      `/workspaces/${ws}?conversation=${encodeURIComponent(firstId)}`,
    );
    await expect(page.getByTestId("message-input")).toBeVisible();
    await archiveAndWait(page);
    await expect
      .poll(() => {
        const url = new URL(page.url());
        const inQuery = decodeURIComponent(
          url.searchParams.get("conversation") ?? "",
        );
        return inQuery === secondId || url.pathname === `/agents/${secondId}`;
      })
      .toBe(true);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.goto(
      `/workspaces/${ws}?conversation=${encodeURIComponent(secondId)}`,
    );
    await expect(page.getByTestId("message-input")).toBeVisible();
    await archiveAndWait(page);
    await expect(page).toHaveURL(
      new RegExp(`/workspaces/${ws}\\?conversation=new$`),
    );
    await expect(page.getByTestId("message-input")).toHaveValue("");
  });

  test("on a phone the top row says how many wait and opens their list", async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 390, height: 844 });
    await openNewShell(page);
    const ws = await workspaceId(page);
    const firstId = await createConversation(
      page,
      ws,
      "Ensimmäinen puhelimessa",
      false,
    );
    const secondId = await createConversation(
      page,
      ws,
      "Toinen puhelimessa",
      false,
    );
    await page.route("**/api/v1/snapshot", (route) =>
      markWaiting(route, secondId, "Odottava kysymys puhelimessa."),
    );
    await page.goto(
      `/workspaces/${ws}?conversation=${encodeURIComponent(firstId)}`,
    );
    await expect(page.getByTestId("message-input")).toBeVisible();
    const toggle = page.getByTestId("phone-waiting-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toContainText(/\d+ odottaa sinua/);
    const stream = page.getByTestId("conversation-stream");
    const rowBounds = await toggle.boundingBox();
    const streamBounds = await stream.boundingBox();
    if (!rowBounds || !streamBounds)
      throw new Error("Waiting row or timeline missing");
    expect(rowBounds.y + rowBounds.height).toBeLessThanOrEqual(streamBounds.y);
    await toggle.click();
    const list = page.getByTestId("phone-waiting-list");
    await expect(list).toBeVisible();
    const link = list.locator(
      `a[href*="${encodeURIComponent(secondId)}"], a[href*="${secondId}"]`,
    );
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(
      new RegExp(`conversation=${encodeURIComponent(secondId)}|${secondId}`),
    );
  });

  test("a first message with no workspace creates muistiinpanot, and stays in the field when that fails", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openNewShell(page);
    let createdName: string | undefined;
    let failCreate = true;
    await page.route("**/api/v1/snapshot", async (route) => {
      if (createdName) return route.continue();
      const response = await route.fetch();
      const body = (await response.json()) as Body;
      body.workspaces = [];
      body.agents = [];
      try {
        await route.fulfill({ response, json: body });
      } catch {
        // The page may have navigated meanwhile.
      }
    });
    await page.route("**/api/v1/workspaces", async (route) => {
      const input = route.request().postDataJSON?.();
      if (route.request().method() !== "POST" || input?.action !== "create")
        return route.continue();
      if (failCreate) {
        failCreate = false;
        await route.fulfill({
          status: 500,
          json: {
            schema_version: 1,
            error: {
              code: "unavailable",
              message: "The request could not be completed",
              retryable: true,
              correlation_id: "req_00000000",
            },
          },
        });
        return;
      }
      createdName = String(input.name);
      await route.continue();
    });
    await page.goto("/");
    const first = page.getByTestId("first-conversation");
    await expect(first).toBeVisible();
    await expect(first).toContainText("muistiinpanot");
    const field = page.getByTestId("message-input");
    const message = "Kirjaa ensimmäinen asia";
    await field.fill(message);
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(field).toHaveValue(message);
    await expect(page.getByTestId("creation-uncertain")).toContainText(
      "Viesti jäi kenttään",
    );
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect(page).toHaveURL(/conversation=(pi|%3Api)/);
    expect(createdName).toBe("muistiinpanot");
    await expect(page.getByTestId("user-content")).toContainText(message);
  });

  test("the server notices fit the bell and only the new rail shows", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openNewShell(page);
    await page.route("**/api/v1/snapshot", async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as Body & {
        sources: { source: string; state: string }[];
      };
      body.sources = body.sources.map((source) =>
        source.source === "pi_history"
          ? { ...source, state: "unavailable" }
          : source,
      );
      try {
        await route.fulfill({ response, json: body });
      } catch {
        // The page may have navigated meanwhile.
      }
    });
    await page.reload();
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    const bell = page.locator('[data-testid="status-bell"]:visible').first();
    await expect(bell).toBeVisible();
    await bell.click();
    const panel = page.locator('[data-testid="status-panel"]:visible').first();
    await expect(panel).toContainText("Arkistoa ei voitu kokonaan tarkistaa");
    await expect(page.getByTestId("archive-incomplete")).toHaveCount(0);
    const nav = page.getByRole("navigation");
    await expect(nav.getByTestId("workspace-ordinary-dir")).toHaveCount(0);
    await expect(nav.getByTestId("rail-shares")).not.toBeVisible();
    await expect(nav.getByTestId("rail-resources")).not.toBeVisible();
    await expect(nav.getByTestId("place-spaces")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.goto("/");
    await expect(page).toHaveURL(/\/workspaces\/[^?]+\?conversation=new$/);
    await expect(nav.getByTestId("place-spaces")).not.toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("the worktree rule notice and its controls live in the bell", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openNewShell(page);
    const session = (await (
      await page.request.get("/auth/session")
    ).json()) as {
      csrf: string;
    };
    const put = await page.request.put("/api/v1/account/preferences", {
      headers: {
        Origin: new URL(page.url()).origin,
        "X-Agent-Host-CSRF": session.csrf,
      },
      data: { experimental: { "worktree-cleanup-rule": true } },
    });
    expect(put.ok()).toBe(true);
    const ws = await workspaceId(page);
    const entry = "wr_BBBBBBBBBBBBBBBBBBBBBBBB";
    await page.route("**/api/v1/workspaces", async (route) => {
      const body = route.request().postDataJSON?.();
      if (
        route.request().method() !== "POST" ||
        (body?.action !== "worktree_rule_status" &&
          body?.action !== "worktree_rule_restore")
      )
        return route.continue();
      await route.fulfill({
        json: {
          schema_version: 1,
          state: "rule",
          enabled: true,
          automatic: false,
          preview: false,
          complete: true,
          checked_at: "2026-12-29T12:00:00Z",
          rows: [
            {
              id: entry,
              workspace_id: ws,
              entry: "finished",
              name: "Finished work",
              branch: "finished",
              outcome: "removed",
              reason: "removed",
              size_bytes: 4096,
            },
            {
              id: "wr_CCCCCCCCCCCCCCCCCCCCCCCC",
              workspace_id: ws,
              entry: "ignored",
              name: "Build output",
              outcome: "kept",
              reason: "ignored",
            },
          ],
        },
      });
    });
    await page.goto("/workspaces");
    const bell = page.locator('[data-testid="status-bell"]:visible').first();
    await expect(bell).toBeVisible();
    await bell.click();
    const panel = page.locator('[data-testid="status-panel"]:visible').first();
    const notice = panel.getByTestId("worktree-rule-notice");
    await expect(notice).toBeVisible();
    await notice
      .getByTestId("worktree-rule-details")
      .locator("summary")
      .click();
    await expect(notice.getByText("Finished work")).toBeVisible();
    await expect(notice.getByText("Build output")).toBeVisible();
    await notice.getByTestId("worktree-rule-restore").click();
    const dialog = page.getByTestId("worktree-rule-restore-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("finished");
  });

  test("a conversation opened by arrival is not marked read by the click that arrived", async ({
    page,
  }) => {
    test.setTimeout(120000);
    const long = "pi:11111111-1111-4111-8111-111111111111";
    const conversationId = long.slice(3);
    await openNewShell(page);
    expect(
      (await page.request.get("/fixture/history?mode=search")).status(),
    ).toBe(204);
    const positions = async () => {
      const response = await page.request.get("/api/v1/account/read-positions");
      expect(response.ok()).toBe(true);
      return (
        (await response.json()) as {
          positions: {
            conversation_id: string;
            read_position: { checkpoint?: string; seen?: unknown };
          }[];
        }
      ).positions.find((p) => p.conversation_id === conversationId)
        ?.read_position;
    };
    await page.goto(`/agents/${long}`);
    await expect(page.locator(".ah-feed")).toContainText(
      "Synteettinen vastaus 159.",
    );
    await page.keyboard.press("Shift");
    await expect
      .poll(async () => (await positions())?.checkpoint)
      .toBe("search159-reply");
    expect(
      (await page.request.get("/fixture/history?mode=search-return")).status(),
    ).toBe(204);
    await page.reload();
    await expect(page.locator(".ah-feed")).toContainText(
      "New synthetic reply 5.",
    );
    await expect(page.locator("[data-away-unread]").first()).toBeAttached();
    // The server name leads to arrival, which opens the remembered
    // conversation again; the click was before arrival, not a use of it.
    // Let the new rows' one-second dwell elapse first, so a press that
    // arrived before the arrival rule would mark them read.
    await page.waitForTimeout(1100);
    await page.getByTestId("server-home").click();
    await expect(page).toHaveURL(new RegExp(`/agents/${long}`));
    await expect(page.locator(".ah-feed")).toContainText(
      "New synthetic reply 5.",
    );
    await page.waitForTimeout(1800);
    const position = await positions();
    expect(position?.checkpoint).toBe("search159-reply");
    expect(position?.seen).toBeUndefined();
    await expect(page.locator("[data-away-unread]").first()).toBeAttached();
  });

  test("a guest with no AI goes straight to what was shared", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openNewShell(page);
    await page.request.get("/fixture/ai-missing?user=alice");
    const outputId = `a${"b".repeat(26)}`;
    const shareId = `s${"c".repeat(26)}`;
    const emptyViewShares = {
      schema_version: 1,
      named: false,
      owned: [],
      received: [],
      ended: [],
    };
    await page.route("**/api/v1/view-shares", (route) =>
      route.fulfill({
        json: {
          ...emptyViewShares,
          received: [
            { id: outputId, owner: "Alice", title: "One", kind: "view" },
          ],
        },
      }),
    );
    await page.route("**/api/v1/shared", (route) =>
      route.fulfill({ json: { schema_version: 1, shares: [] } }),
    );
    await page.goto("/");
    await expect(page).toHaveURL(new RegExp(`/shares\\?received=${outputId}$`));

    await page.unroute("**/api/v1/view-shares");
    await page.route("**/api/v1/view-shares", (route) =>
      route.fulfill({ json: emptyViewShares }),
    );
    await page.unroute("**/api/v1/shared");
    await page.route("**/api/v1/shared", (route) =>
      route.fulfill({
        json: {
          schema_version: 1,
          shares: [
            {
              share_id: shareId,
              owner: { display_name: "Venla", avatar_url: "" },
              state: "invited",
              invited_at: "2026-12-26T00:00:00Z",
            },
          ],
        },
      }),
    );
    await page.goto("/");
    await expect(page).toHaveURL(new RegExp(`/shared/${shareId}$`));
  });
});
