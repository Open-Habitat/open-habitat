import type { Page, Request, Route } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { headerAction, prepareHeaderAction } from "./conversation-view";
import { expect, test } from "./worker-host";
import {
  openWorkspaceConversations,
  openWorkspacePage,
  workspaceId,
} from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 720 },
});
answeringTaskfleet(test);

const quietIds = [1, 2, 3].map(
  (n) => `pi:33333333-3333-4333-8333-${String(n).padStart(12, "0")}`,
);
const openAgent = "pi:11111111-1111-4111-8111-111111111111";

const isArchiveWrite = (request: Request) =>
  request.method() === "POST" &&
  new URL(request.url()).pathname === "/api/v1/workspaces" &&
  request.postDataJSON()?.action === "conversation_archive";

const notice = (page: Page) => page.getByTestId("archive-notice");

async function openRail(page: Page) {
  expect(
    (await page.request.get("/fixture/history?mode=several")).status(),
  ).toBe(204);
  await page.context().addInitScript(() => {
    try {
      if (localStorage.getItem("nah:rail-quiet-folded") === null)
        localStorage.setItem("nah:rail-quiet-folded", "0");
    } catch {
      // An opaque origin (about:blank) has no storage and no rail.
    }
  });
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  const rows = quietIds.map((id) =>
    page.getByRole("navigation").getByTestId(`agent-item-${id}`),
  );
  for (const row of rows) await expect(row).toBeVisible();
  return rows;
}

async function pressRow(page: Page, row: ReturnType<Page["locator"]>) {
  await row.hover();
  const archive = row
    .getByRole("button")
    .and(page.getByTestId("rail-archive-conversation"));
  await expect(archive).toBeEnabled();
  await archive.click();
}

async function openConversation(page: Page) {
  expect((await page.request.get("/fixture/history?mode=ready")).status()).toBe(
    204,
  );
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await page.goto(`/agents/${openAgent}`);
  for (let attempt = 0; ; attempt++) {
    try {
      await prepareHeaderAction(page);
      await expect(headerAction(page, "archive")).toBeEnabled({
        timeout: 10000,
      });
      break;
    } catch (error) {
      if (attempt === 2) throw error;
      await page.reload();
    }
  }
  const workspacePath = `/workspaces/${await workspaceId(page, "ordinary-dir")}`;
  return new URL(workspacePath, hostOrigin).href;
}

test("Archive, Restore and Archive before the first reply leaves the conversation archived and sends each direction once", async ({
  page,
}) => {
  const rows = await openRail(page);
  const writes: { archived: boolean; wakes: boolean }[] = [];
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/workspaces", async (route: Route) => {
    const body = route.request().postDataJSON();
    if (body?.action !== "conversation_archive") return route.continue();
    writes.push({ archived: body.archived, wakes: !!body.restore_wakes });
    if (writes.length === 1) await held;
    await route.continue();
  });
  await pressRow(page, rows[0]);
  await expect(rows[0]).toBeHidden();
  await expect.poll(() => writes.length).toBe(1);
  // The first archive has no reply yet: the undo and a second archive both
  // queue behind it, and the newest press is what the row shows.
  await notice(page).getByTestId("restore-notice").click();
  await expect(rows[0]).toBeVisible();
  await pressRow(page, rows[0]);
  await expect(rows[0]).toBeHidden();
  expect(writes).toEqual([{ archived: true, wakes: false }]);
  release();
  await expect.poll(() => writes.length).toBe(3);
  await expect(rows[0]).toBeHidden();
  expect(writes).toEqual([
    { archived: true, wakes: false },
    { archived: false, wakes: true },
    { archived: true, wakes: false },
  ]);
  await expect(notice(page)).toBeVisible();
  await expect(notice(page).getByTestId("restore-notice")).toBeEnabled();
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
  await expect
    .poll(async () => {
      const snapshot = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      return snapshot.agents.find(
        (a: { agent_id: string }) => a.agent_id === quietIds[0],
      )?.archive;
    })
    .toBe("archived");
});

test("Archive again while a confirmed restore is returning cancels the return and keeps the notice", async ({
  page,
}) => {
  const workspaceURL = await openConversation(page);
  const confirmed = page.waitForResponse(
    (response) =>
      isArchiveWrite(response.request()) &&
      response.request().postDataJSON()?.archived === true,
  );
  await headerAction(page, "archive").click();
  expect((await confirmed).status()).toBe(200);
  await expect(page).toHaveURL(`${workspaceURL}?conversation=new`);
  await expect(notice(page)).toBeVisible();
  // Move to the workspace page within the app so the undo notice stays.
  await page.getByTestId("conversation-workspace").click();
  await expect(page).toHaveURL(workspaceURL);
  await expect(notice(page)).toBeVisible();
  await openWorkspaceConversations(page);
  const restoredWorkspace =
    new URL(workspaceURL).pathname.split("/").pop() ?? "";
  await page.evaluate(
    ({ wsId, agentId }: { wsId: string; agentId: string }) => {
      const push = history.pushState.bind(history);
      let fired = false;
      // The optimistic restore brings back the conversation's part; open it as
      // a person who had it open would see the card during the route change.
      const openParts = () => {
        for (const key of ["waits", "open"]) {
          const fold = document.querySelector<HTMLButtonElement>(
            `[data-testid="fold-own:${wsId}:${key}"]`,
          );
          if (fold?.getAttribute("aria-expanded") === "false") fold.click();
        }
        const done = document.querySelector<HTMLDetailsElement>(
          "details.ah-workspace-done",
        );
        if (done && !done.open) done.querySelector("summary")?.click();
      };
      new MutationObserver(openParts).observe(document.body, {
        childList: true,
        subtree: true,
      });
      history.pushState = (...args: Parameters<History["pushState"]>) => {
        push(...args);
        if (!fired) {
          fired = true;
          // A click already aimed at the list card arrives while the restored
          // conversation's route is still changing.
          queueMicrotask(() => {
            openParts();
            requestAnimationFrame(() => {
              const archive = document.querySelector<HTMLButtonElement>(
                `[data-matter="${agentId}"] [data-testid="archive-conversation"]`,
              );
              if (!archive) throw new Error("missing conversation card");
              archive.click();
            });
          });
        }
      };
    },
    { wsId: restoredWorkspace, agentId: openAgent },
  );
  const again = page.waitForResponse((response) => {
    if (!isArchiveWrite(response.request())) return false;
    const body = response.request().postDataJSON();
    return body?.archived === true && body?.agent_id === openAgent;
  });
  await notice(page).getByTestId("restore-notice").click();
  expect((await again).status()).toBe(200);
  await expect(page).toHaveURL(new RegExp(`^${workspaceURL}$`));
  await expect(notice(page)).toBeVisible();
  await expect(notice(page).getByTestId("restore-notice")).toBeEnabled();
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
  await expect
    .poll(async () => {
      const snapshot = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      return snapshot.agents.find(
        (a: { agent_id: string }) => a.agent_id === openAgent,
      )?.archive;
    })
    .toBe("archived");
});

test("a repeated Archive press before the reply sends one request", async ({
  page,
}) => {
  const rows = await openRail(page);
  const writes: boolean[] = [];
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/workspaces", async (route: Route) => {
    const body = route.request().postDataJSON();
    if (body?.action !== "conversation_archive") return route.continue();
    writes.push(body.archived);
    await held;
    await route.continue();
  });
  const archive = rows[0]
    .getByRole("button")
    .and(page.getByTestId("rail-archive-conversation"));
  await rows[0].hover();
  await expect(archive).toBeEnabled();
  await archive.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect.poll(() => writes.length).toBe(1);
  release();
  await expect(rows[0]).toBeHidden();
  await expect(notice(page)).toBeVisible();
  expect(writes).toEqual([true]);
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
});
