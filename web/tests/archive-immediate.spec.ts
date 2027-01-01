import type { Page, Request, Route } from "@playwright/test";
import type { Spinoff } from "../src/app/spinoffs";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { expect, test } from "./worker-host";
import { openWorkspacePage } from "./workspaces";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 720 },
});
answeringTaskfleet(test);

const ids = [1, 2, 3].map(
  (n) => `pi:33333333-3333-4333-8333-${String(n).padStart(12, "0")}`,
);

const reviewer: Spinoff = {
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

const isArchiveWrite = (request: Request) =>
  request.method() === "POST" &&
  new URL(request.url()).pathname === "/api/v1/workspaces" &&
  request.postDataJSON()?.action === "conversation_archive";

/** What the host's helper read says, and what it waits for before saying it. */
function helperRead(page: Page, runs: Spinoff[] = [], wait?: Promise<void>) {
  return page.route("**/api/v1/agents/pi:*/spinoffs**", async (route) => {
    await wait;
    await route.fulfill({
      json: {
        schema_version: 1,
        parent_id: new URL(route.request().url()).pathname
          .split("/agents/")[1]
          .split("/spinoffs")[0],
        availability: "available",
        runs,
        transcripts: [],
      },
    });
  });
}

/** Three quiet conversations in the rail of an opened workspace. */
async function openRail(page: Page) {
  expect(
    (await page.request.get("/fixture/history?mode=several")).status(),
  ).toBe(204);
  // At 720 px a crowded rail folds Hiljaiset by itself until the person
  // chooses on this device; these rows are archived from the open list.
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
  const rows = ids.map((id) =>
    page.getByRole("navigation").getByTestId(`agent-item-${id}`),
  );
  for (const row of rows) await expect(row).toBeVisible();
  return rows;
}

async function press(page: Page, row: ReturnType<Page["locator"]>) {
  await row.hover();
  const archive = row
    .getByRole("button")
    .and(page.getByTestId("rail-archive-conversation"));
  await expect(archive).toBeEnabled();
  await archive.click();
}

const notice = (page: Page) => page.getByTestId("archive-notice");
const detail = (page: Page) =>
  notice(page).getByTestId("archive-notice-detail");

test("the row leaves under 100 ms however slowly the helper read answers, and the notice closes on its clock once the read found nothing", async ({
  page,
  browser,
}) => {
  const rows = await openRail(page);
  let answer!: () => void;
  await helperRead(
    page,
    [],
    new Promise<void>((resolve) => {
      answer = resolve;
    }),
  );
  // Time from the click to the row's removal, and a mark in the browser's
  // trace where the row went. Both use the real performance clock, kept
  // before the test clock replaces it.
  await page.evaluate((id) => {
    const real = performance;
    const state: { click?: number; gone?: number } = {};
    const row = () =>
      document.querySelector(`nav [data-testid="agent-item-${id}"]`);
    document.addEventListener(
      "click",
      (event) => {
        if (
          (event.target as Element).closest(
            '[data-testid="rail-archive-conversation"]',
          )
        )
          state.click = real.now();
      },
      true,
    );
    new MutationObserver(() => {
      if (state.click !== undefined && state.gone === undefined && !row()) {
        state.gone = real.now();
        real.mark("archive-row-gone");
      }
    }).observe(document.body, { subtree: true, childList: true });
    (window as unknown as { leave: typeof state }).leave = state;
  }, ids[0]);
  await page.clock.install();
  let writes = 0;
  page.on("request", (request) => {
    if (isArchiveWrite(request)) writes++;
  });

  await browser.startTracing(page, {
    categories: ["devtools.timeline", "blink.user_timing"],
  });
  await press(page, rows[0]);
  await expect(rows[0]).toBeHidden();
  const { traceEvents } = JSON.parse(
    (await browser.stopTracing()).toString(),
  ) as {
    traceEvents: {
      name: string;
      ts: number;
      dur?: number;
      tdur?: number;
      args?: { data?: { type?: string } };
    }[];
  };
  const clicks = traceEvents.filter(
    (e) => e.name === "EventDispatch" && e.args?.data?.type === "click",
  );
  const gone = traceEvents.filter((e) => e.name === "archive-row-gone");
  expect(clicks).toHaveLength(1);
  expect(gone).toHaveLength(1);
  const click = clicks[0];
  const leave = await page.evaluate(
    () =>
      (window as unknown as { leave: { click: number; gone: number } }).leave,
  );
  // Evidence for a slow run: how much of the wall time was this page's work.
  console.log(
    `archive row gone ${(leave.gone - leave.click).toFixed(1)} ms after the click; its dispatch ${((click.tdur ?? 0) / 1000).toFixed(1)} ms CPU, ${((click.dur ?? 0) / 1000).toFixed(1)} ms wall`,
  );
  // The row leaves inside the click's own dispatch: nothing the host or the
  // helper read answers comes between, however the test host is loaded.
  expect(gone[0].ts).toBeGreaterThanOrEqual(click.ts);
  expect(gone[0].ts).toBeLessThanOrEqual(click.ts + (click.dur ?? 0));
  // So that dispatch is the whole cost, and it stays under 100 ms of the
  // page's main-thread CPU (about 35 ms on a current desktop core). Wall time
  // is the same on an idle host, but a loaded test host also counts there
  // the time it gives the CPU to other browsers, which is not this work.
  expect(click.tdur).toBeDefined();
  expect((click.tdur ?? Number.POSITIVE_INFINITY) / 1000).toBeLessThan(100);
  // The host already has the archive although the read has not answered;
  // the notice says it still reads, and waits.
  await expect.poll(() => writes).toBe(1);
  await expect(notice(page)).toBeVisible();
  await expect(detail(page)).toHaveCount(1);
  // Past the notice's 8 s but inside the read's 10 s limit.
  await page.clock.runFor(9_500);
  await expect(notice(page)).toBeVisible();
  // The read answers: no helpers and no wakes leave nothing to tell, so the
  // notice is an ordinary one and closes on its clock.
  answer();
  await expect(detail(page)).toHaveCount(0);
  await page.clock.runFor(9_000);
  await expect(notice(page)).toHaveCount(0);
});

test("named helpers are reported in the notice, which then waits for ×", async ({
  page,
}) => {
  const rows = await openRail(page);
  await helperRead(page, [reviewer]);
  await page.clock.install();
  await press(page, rows[0]);
  await expect(rows[0]).toBeHidden();
  await expect(detail(page)).toContainText("reviewer");
  await page.mouse.move(0, 0);
  await page.clock.runFor(60_000);
  await expect(notice(page)).toBeVisible();
  await expect(notice(page).getByTestId("restore-notice")).toBeEnabled();
  await notice(page).getByTestId("notice-close").click();
  await expect(notice(page)).toHaveCount(0);
});

test("a refusal brings the row back and a helper read answering later does not hide the reason", async ({
  page,
}) => {
  const rows = await openRail(page);
  let answer!: () => void;
  await helperRead(
    page,
    [reviewer],
    new Promise<void>((resolve) => {
      answer = resolve;
    }),
  );
  await page.route("**/api/v1/workspaces", async (route) => {
    if (route.request().postDataJSON()?.action !== "conversation_archive")
      return route.continue();
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ error: { code: "control_uncertain" } }),
    });
  });
  const read = page.waitForResponse((r) => r.url().includes("/spinoffs"));
  await press(page, rows[0]);
  await expect(page.getByTestId("archive-error")).toHaveCount(1);
  await expect(rows[0]).toBeVisible();
  await expect(notice(page).getByTestId("restore-notice")).toHaveCount(0);
  answer();
  await read;
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(resolve)),
  );
  await expect(page.getByTestId("archive-error")).toHaveCount(1);
  await expect(detail(page)).toHaveCount(0);
});

test("a lost reply keeps the row away and the notice says it checks until the host's state is read", async ({
  page,
}) => {
  const rows = await openRail(page);
  // The host archives; the reply never reaches the page.
  await page.route("**/api/v1/workspaces", async (route) => {
    if (route.request().postDataJSON()?.action !== "conversation_archive")
      return route.continue();
    await route.fetch();
    await route.abort();
  });
  expect(
    (await page.request.get("/fixture/snapshot-hold?action=arm")).status(),
  ).toBe(204);
  await press(page, rows[0]);
  await expect(rows[0]).toBeHidden();
  await expect
    .poll(async () => {
      const reply = await page.request.get("/fixture/snapshot-hold");
      return (await reply.json()).held;
    })
    .toBe(true);
  await expect(detail(page)).toHaveCount(1);
  await expect(notice(page).getByTestId("restore-notice")).toBeEnabled();
  await page.request.get("/fixture/snapshot-hold?action=release");
  await expect(detail(page)).toHaveCount(0);
  await expect(rows[0]).toBeHidden();
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
});

test("Palauta before the host has answered returns the row at once and queues the restore behind the archive", async ({
  page,
}) => {
  const rows = await openRail(page);
  const writes: { archived: boolean; wakes: boolean }[] = [];
  let answer!: () => void;
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/v1/workspaces", async (route: Route) => {
    const body = route.request().postDataJSON();
    if (body?.action !== "conversation_archive") return route.continue();
    writes.push({ archived: body.archived, wakes: !!body.restore_wakes });
    if (body.archived) await held;
    await route.continue();
  });
  await press(page, rows[0]);
  await expect(rows[0]).toBeHidden();
  await expect.poll(() => writes.length).toBe(1);
  // The archive has not been answered, and the undo already works.
  const restore = notice(page).getByTestId("restore-notice");
  await expect(restore).toBeEnabled();
  await restore.click();
  await expect(rows[0]).toBeVisible();
  await expect(restore).toBeDisabled();
  // Only the archive has reached the host: one write at a time.
  expect(writes).toEqual([{ archived: true, wakes: false }]);
  answer();
  await expect(notice(page)).toHaveCount(0);
  await expect(rows[0]).toBeVisible();
  expect(writes).toEqual([
    { archived: true, wakes: false },
    { archived: false, wakes: true },
  ]);
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  expect(
    snapshot.agents.find((a: { agent_id: string }) => a.agent_id === ids[0])
      ?.archive,
  ).toBe("active");
});

test("three archives in a row all leave at once; the notice follows the newest and its Palauta returns only that one", async ({
  page,
}) => {
  const rows = await openRail(page);
  const title = rows[2].getByTestId("agent-link");
  await expect(title).toHaveAttribute("data-agent-title", /\S/);
  const newest = (await title.getAttribute("data-agent-title")) ?? "";
  await helperRead(page, []);
  let writes = 0;
  page.on("request", (request) => {
    if (isArchiveWrite(request)) writes++;
  });
  for (const row of rows) await press(page, row);
  for (const row of rows) await expect(row).toBeHidden();
  await expect.poll(() => writes).toBe(3);
  await expect(notice(page)).toHaveCount(1);
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
  await expect(notice(page)).toContainText(newest);
  await notice(page).getByTestId("restore-notice").click();
  await expect(rows[2]).toBeVisible();
  await expect(rows[0]).toBeHidden();
  await expect(rows[1]).toBeHidden();
  await expect(notice(page)).toHaveCount(0);
});

test("a Palauta whose reply is lost leaves the notice saying it checks, and the notice goes once the host's state is read", async ({
  page,
}) => {
  const rows = await openRail(page);
  await press(page, rows[0]);
  await expect(rows[0]).toBeHidden();
  await expect(notice(page).getByTestId("restore-notice")).toBeEnabled();
  // The host restores; the reply never reaches the page.
  await page.route("**/api/v1/workspaces", async (route) => {
    if (route.request().postDataJSON()?.action !== "conversation_archive")
      return route.continue();
    await route.fetch();
    await route.abort();
  });
  // The snapshot reads that would settle it wait until released.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reads = 0;
  await page.route("**/api/v1/snapshot", async (route) => {
    reads++;
    await gate;
    await route.fallback();
  });
  await notice(page).getByTestId("restore-notice").click();
  await expect.poll(() => reads).toBeGreaterThan(0);
  // Not confirmed, so the notice stays, and does not claim another tab did it.
  await expect(notice(page)).toBeVisible();
  await expect(detail(page)).toHaveCount(1);
  release();
  await expect(notice(page)).toHaveCount(0);
  // The row waits for the host's own word about the restore.
  await expect(rows[0]).toBeVisible();
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
});
