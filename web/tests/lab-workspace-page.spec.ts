import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { answeringTaskfleet } from "./answering-taskfleet";
import { archiveFromConfirmedView } from "./archive-proof";
import { expect, test } from "./lab-host";
import {
  openFold,
  openWorkspaceChanges,
  openWorkspaceConversations,
  openWorkspacePage,
  openWorkspaceSettings,
} from "./workspaces";

answeringTaskfleet(test);

async function openWorkspace(page: Page, name = "aurinkokello") {
  await page.goto("/workspaces");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, name);
}

for (const width of [1440, 900, 390]) {
  test(`@workspace-page @a11y Git layer, icons and direct creation at ${width}px`, async ({
    page,
  }) => {
    await openWorkspace(page);
    await page.setViewportSize({ width, height: 900 });
    await openWorkspaceChanges(page, "aurinkokello");
    const pill = page
      .getByRole("button")
      .and(page.getByTestId("workspace-git"));
    await expect(pill).toBeVisible();
    const workspaceId = new URL(page.url()).pathname.split("/").at(-1);
    const facts = await page.request.get(
      `/api/v1/workspaces/git?workspace_id=${workspaceId}`,
      { headers: { "X-Agent-Host-Identity": "wid_forged" } },
    );
    expect(facts.status()).toBe(200);
    const originalGit = await facts.json();
    expect(originalGit.workspace_id).toBe(workspaceId);
    expect(
      (
        await page.request.get(
          `/api/v1/workspaces/git?workspace_id=${workspaceId}&workspace_id=${workspaceId}`,
        )
      ).status(),
    ).toBe(400);
    expect(
      (
        await page.request.get(
          "/api/v1/workspaces/git?workspace_id=ws_missing123",
        )
      ).status(),
    ).toBe(404);
    await pill.click();
    const git = page
      .getByRole("dialog")
      .and(page.getByTestId("workspace-git-dialog"));
    // The same details as the conversation's top bar, inside this layer.
    await expect(git).toContainText("origin/status-rivit");
    await expect(git).toContainText("origin/main");
    await expect(git).toContainText("tests/test_status_rows.py");
    await expect(git).toContainText("+52");
    await git.getByTestId("git-commits-out").first().locator("summary").click();
    await expect(git).toContainText("Statusrivit: --since-suodatus");
    const fetch = git.getByRole("button").and(page.getByTestId("fetch-git"));
    await expect(git.getByRole("button")).toHaveCount(2);
    const close = git.getByRole("button").and(page.getByTestId("dialog-close"));
    const fetchWrites: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/v1/workspaces/git/fetch"))
        fetchWrites.push(request.method());
    });
    const fetched = page.waitForResponse((response) =>
      response.url().endsWith("/api/v1/workspaces/git/fetch"),
    );
    await fetch.click();
    await fetched;
    expect(fetchWrites).toEqual(["POST"]);
    await expect(git.getByRole("status")).toBeVisible();
    // Reobserve native state via the API: Chromium may discard a completed
    // no-store fetch response body before Playwright can retrieve it.
    const afterGit = await (
      await page.request.get(
        `/api/v1/workspaces/git?workspace_id=${workspaceId}`,
      )
    ).json();
    expect(afterGit.branch).toBe(originalGit.branch);
    expect(afterGit.files).toEqual(originalGit.files);
    const controls = await Promise.all(
      [fetch, close].map((button) =>
        button.evaluate((node) => ({
          color: getComputedStyle(node).color,
          height: node.getBoundingClientRect().height,
          top: node.getBoundingClientRect().top,
          bottom: node.getBoundingClientRect().bottom,
          left: node.getBoundingClientRect().left,
          right: node.getBoundingClientRect().right,
        })),
      ),
    );
    // Compact, neutral actions and a separate close row; wrapping must leave
    // breathing room rather than recreate the reported touching controls.
    expect(new Set(controls.map((c) => c.color)).size).toBe(1);
    expect(controls[1].height).toBeLessThanOrEqual(controls[0].height);
    for (let i = 0; i < controls.length; i++) {
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i];
        const b = controls[j];
        expect(
          b.left > a.right ||
            a.left > b.right ||
            b.top > a.bottom ||
            a.top > b.bottom,
        ).toBe(true);
      }
    }
    const result = await new AxeBuilder({ page }).analyze();
    expect(
      result.violations.filter((v) =>
        ["serious", "critical"].includes(v.impact ?? ""),
      ),
    ).toEqual([]);
    await close.click();
    await expect(pill).toBeFocused();
    await pill.click();
    await page.keyboard.press("Escape");
    await expect(pill).toBeFocused();

    await openWorkspaceSettings(page, "aurinkokello");
    const renameButton = page.getByTestId("strip-name");
    const deletion = page
      .locator("main")
      .getByRole("button")
      .and(page.getByTestId("delete-workspace"));
    await expect(deletion).toBeEnabled();
    await renameButton.click();
    await expect(page.getByTestId("strip-name-input")).toHaveValue(
      "aurinkokello",
    );
    await page.keyboard.press("Escape");
    await expect(renameButton).toBeFocused();

    let creates = 0;
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/api/v1/conversations"
      )
        creates++;
    });
    await page
      .locator("main")
      .getByRole("button")
      .and(page.getByTestId("conversation-start"))
      .click();
    await expect(
      page.getByRole("textbox").and(page.getByTestId("message-input")),
    ).toBeVisible();
    expect(creates).toBe(0);
    await page.getByTestId("message-input").fill("Synthetic first message");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await expect.poll(() => creates).toBe(1);
    await expect(page.getByRole("menu")).toHaveCount(0);
  });
}

test("@workspace-page sidebar plus creates directly; rename and hide use current native observations", async ({
  page,
}) => {
  await openWorkspace(page);
  await openWorkspaceConversations(page, "aurinkokello");
  const rowIds = () =>
    page
      .locator("main [data-matter]")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-matter")).sort(),
      );
  let originalIds: (string | null)[] = [];
  await expect
    .poll(async () => {
      originalIds = await rowIds();
      return originalIds.length;
    })
    .toBeGreaterThan(0);
  await page.getByTestId("conversation-start").click();
  await expect(page).toHaveURL(/\?conversation=new$/);
  await expect(
    page.getByRole("textbox").and(page.getByTestId("message-input")),
  ).toBeVisible();
  const created = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/v1/conversations",
  );
  await page.getByTestId("message-input").fill("Synthetic first message");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  const creation = await (await created).json();
  await openWorkspacePage(page, "aurinkokello");
  await openWorkspaceConversations(page, "aurinkokello");
  await openWorkspaceSettings(page, "aurinkokello");
  await page.getByTestId("strip-name").click();
  await page.getByTestId("strip-name-input").fill("Uusi nimi");
  const renamed = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/v1/workspaces" &&
      !!r.request().postData()?.includes('"settings"'),
  );
  await page.getByTestId("strip-name-input").press("Enter");
  // The new name shows at once (ADR 0023); the observations below are taken
  // after the host confirmed it and the page followed the workspace's ID.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uusi nimi");
  const renameResponse = await renamed;
  expect(renameResponse.ok()).toBe(true);
  const { workspace_id } = await renameResponse.json();
  await expect(page).toHaveURL(new RegExp(`/workspaces/${workspace_id}$`));
  const workspaceURL = page.url();
  const expectedIds = [...originalIds, creation.agent_id].sort();
  const expectSameRows = () => expect.poll(rowIds).toEqual(expectedIds);
  await expect(
    page.locator(`main [data-matter="${creation.agent_id}"]`),
  ).toBeVisible();
  await expectSameRows();
  const visibilityWrite = (hidden: boolean) =>
    page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/v1/workspaces" &&
        !!r.request().postData()?.includes(`"hidden":${hidden}`),
    );
  const firstHide = visibilityWrite(true);
  await page
    .locator("main")
    .getByRole("button")
    .and(page.getByTestId(/^workspace-(archive|restore)$/))
    .click();
  expect((await firstHide).ok()).toBe(true);
  await expect(page).toHaveURL(workspaceURL);
  // Hidden, the same button offers to restore it.
  await expect(
    page
      .locator("main")
      .getByRole("button")
      .and(page.getByTestId("workspace-restore")),
  ).toBeVisible();
  await expect(page.locator(".ah-workspace-hidden")).toBeVisible();
  await expectSameRows();
  const undoHide = visibilityWrite(false);
  await page
    .getByRole("button")
    .and(page.getByTestId("restore-notice"))
    .click();
  expect((await undoHide).ok()).toBe(true);
  await expect(
    page
      .locator("main")
      .getByRole("button")
      .and(page.getByTestId("workspace-archive")),
  ).toBeVisible();
  await expectSameRows();
  const hidden = visibilityWrite(true);
  await page
    .getByRole("button")
    .and(page.getByTestId(/^workspace-(archive|restore)$/))
    .click();
  // Optimistic visibility is not evidence that a queued write reached disk.
  expect((await hidden).ok()).toBe(true);
  await page.reload();
  await expect(page.locator(".ah-workspace-hidden")).toBeVisible();
  await expectSameRows();
  await page.goto("/workspaces");
  await openFold(page, "spaces");
  await expect(
    page.locator('[data-testid^="workspace-row-"]').filter({
      hasText: "Uusi nimi",
    }),
  ).toHaveCount(0);
  await page.getByTestId("hidden-workspaces-toggle").click();
  await expect(
    page.locator('[data-testid^="hidden-workspace-"]').filter({
      hasText: "Uusi nimi",
    }),
  ).toBeVisible();
  await page.goto(workspaceURL);
  await openWorkspaceConversations(page);
  await openWorkspaceSettings(page);
  await expectSameRows();
  const restored = visibilityWrite(false);
  await page
    .locator("main")
    .getByRole("button")
    .and(page.getByTestId(/^workspace-(archive|restore)$/))
    .click();
  expect((await restored).ok()).toBe(true);
  await expect(
    page
      .locator("main")
      .getByRole("button")
      .and(page.getByTestId("workspace-archive")),
  ).toBeVisible();
  await expectSameRows();
  await page.reload();
  await expect(page.locator(".ah-workspace-hidden")).toHaveCount(0);
  await expectSameRows();
});

test("@workspace-page archive stays at the row's end on narrow views", async ({
  page,
}) => {
  await openWorkspace(page);
  const workspaceURL = page.url();
  await page.goto(workspaceURL);
  await openWorkspaceConversations(page);
  const row = page
    .locator("main [data-matter] .cw-row")
    .filter({ has: page.getByTestId("archive-conversation") })
    .first();
  await expect(row).toBeVisible();
  for (const width of [1440, 640, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    const boxes = await row.evaluate((node) => {
      const title = node.querySelector(".cw-open");
      const archive = node.querySelector(
        'button[data-testid="archive-conversation"]',
      );
      if (!title || !archive) throw new Error("row geometry fixture missing");
      const rect = (el: Element) => {
        const r = el.getBoundingClientRect();
        return {
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
          width: r.width,
        };
      };
      return {
        row: rect(node),
        title: rect(title),
        archive: rect(archive),
      };
    });
    expect(boxes.archive.top).toBeLessThanOrEqual(boxes.title.top + 4);
    expect(boxes.archive.left).toBeGreaterThanOrEqual(boxes.title.right + 4);
    expect(boxes.archive.right).toBeLessThanOrEqual(boxes.row.right + 1);
    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(widths.scroll).toBeLessThanOrEqual(widths.client + 1);
  }
});

test("@workspace-page copy uses the full native path and GitHub opens the observed remote", async ({
  page,
  context,
}) => {
  // aurinkokello's origin is a local bare repository (Hae etärepo); kotisivu
  // keeps a GitHub origin.
  await openWorkspace(page, "kotisivu");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const response = await page.request.get("/api/v1/snapshot");
  const body = await response.json();
  const workspace = body.workspaces.find((w: { workspace_id: string }) =>
    page.url().endsWith(w.workspace_id),
  );
  await openWorkspaceSettings(page, "kotisivu");
  await page.getByRole("button").and(page.getByTestId("copy-path")).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(workspace.path);
  await openWorkspaceChanges(page, "kotisivu");
  await context.route("https://github.com/**", (route) =>
    route.fulfill({ body: "Synthetic GitHub destination" }),
  );
  const popup = context.waitForEvent("page");
  await page.getByRole("button").and(page.getByTestId("open-github")).click();
  const destination = await popup;
  await expect(destination).toHaveURL(
    `https://github.com/${workspace.git_summary.github_repo}`,
  );
  expect(await destination.evaluate(() => window.opener === null)).toBe(true);
  await destination.close();
});

test("@workspace-page archive blocks an active turn; a waiting process leaves the row enabled", async ({
  page,
}) => {
  // Wire-level activity seams: native histories/recaps remain lab-backed.
  let phase: "working" | "process" | "spinoff" | "idle" = "working";
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const agent of body.agents) {
      agent.process = "daemon_managed_live";
      agent.activity = phase === "working" ? "running" : "idle";
      agent.run_active = phase === "working";
      agent.pending_question = null;
      agent.waiting_on =
        phase === "process" || phase === "spinoff"
          ? [
              {
                process_id: "synthetic-process",
                name: "Vertailuajo",
                kind: phase === "spinoff" ? "taskfleet_wait" : "process",
                run_ids: [],
              },
            ]
          : [];
    }
    await route.fulfill({ response, json: body });
  });
  await openWorkspace(page);
  await openWorkspaceConversations(page, "aurinkokello");
  let writes = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/archive"))
      writes++;
  });
  for (const next of ["working", "process", "spinoff", "idle"] as const) {
    phase = next;
    await page.reload();
    const archive = page
      .locator("main [data-matter] .cw-row")
      .filter({ has: page.getByTestId("archive-conversation") })
      .first()
      .getByTestId("archive-conversation");
    if (next === "working") {
      // Only an active turn keeps the row's archive control disabled.
      await expect(archive).toBeDisabled();
      await archive.press("Enter");
    } else {
      // Commit fa5b8283b lets the row ask the daemon about waiting
      // processes or workers instead of disabling the control.
      await expect(archive).toBeEnabled();
    }
  }
  expect(writes).toBe(0);
  await page.unrouteAll({ behavior: "wait" });
});

test("@workspace-page archive offers undo on the same page without starting Pi", async ({
  page,
}) => {
  await openWorkspace(page);
  await openWorkspaceConversations(page, "aurinkokello");
  await openWorkspaceSettings(page, "aurinkokello");
  const original = page.url();
  const row = page
    .locator("main [data-matter] .cw-row")
    .filter({ has: page.getByTestId("archive-conversation") })
    .first();
  const id = await row.locator("..").getAttribute("data-matter");
  if (!id) throw new Error("missing row identity");
  let starts = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      /\/conversations(?:$|\/[^/]+\/continue)/.test(
        new URL(request.url()).pathname,
      )
    )
      starts++;
  });
  await archiveFromConfirmedView(page, () =>
    row.getByTestId("archive-conversation"),
  );
  const notice = page.getByTestId("archive-notice");
  await expect(notice).toBeVisible();
  await expect(page.locator(`main [data-matter="${id}"]`)).toHaveCount(0);
  // Another kind stacks: the newest shows, +N opens the rest.
  await page
    .getByRole("button")
    .and(page.getByTestId("workspace-archive"))
    .click();
  const area = page.getByTestId("notice-area").filter({ has: notice });
  const more = area.getByRole("button").and(page.getByTestId("notice-more"));
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(
    area.getByTestId("archive-notice").filter({ visible: true }),
  ).toHaveCount(1);
  await more.click();
  await expect(
    area.getByTestId("archive-notice").filter({ visible: true }),
  ).toHaveCount(2);
  // Esc closes only the notice that holds focus, and focus goes back to
  // the page rather than being lost with the row.
  await more.press("Escape");
  await expect(notice).toHaveCount(1);
  await expect(page.locator("main")).toBeFocused();
  await notice
    .getByRole("button")
    .and(page.getByTestId("restore-notice"))
    .click();
  await expect(page.locator(`main [data-matter="${id}"]`)).toBeVisible();
  await expect(page).toHaveURL(original);
  expect(starts).toBe(0);
});
