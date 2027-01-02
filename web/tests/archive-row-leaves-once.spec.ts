import type { APIResponse, Page, Request, Response } from "@playwright/test";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { expectHeaderRow, pressHeaderRow } from "./conversation-view";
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

const isArchive = (response: Response) => {
  const request = response.request();
  return (
    request.method() === "POST" &&
    new URL(response.url()).pathname === "/api/v1/workspaces" &&
    request.postDataJSON()?.action === "conversation_archive"
  );
};

async function trackSnapshotReads(page: Page) {
  const fixture = "/fixture/snapshot-hold";
  const inFlight = new Set<Request>();
  let hold:
    | {
        armed: Promise<void>;
        read?: Promise<{ response: APIResponse; delivered: Promise<void> }>;
      }
    | undefined;
  const finished = (request: Request) => inFlight.delete(request);
  page.on("requestfinished", finished);
  page.on("requestfailed", finished);
  await page.route("**/api/v1/snapshot", async (route) => {
    const current = hold;
    if (current && !current.read) {
      // Only this request can enter the host's read gate. Keep its real
      // response in the API context, where header archive navigation cannot
      // invalidate the body, and forward that same response to the page.
      const delivered = new Promise<void>((done) => {
        const terminal = (request: Request) => {
          if (request !== route.request()) return;
          page.off("requestfinished", terminal);
          page.off("requestfailed", terminal);
          done();
        };
        page.on("requestfinished", terminal);
        page.on("requestfailed", terminal);
      });
      current.read = (async () => {
        await current.armed;
        const response = await route.fetch({ maxRedirects: 0 });
        await route.fulfill({ response });
        return { response, delivered };
      })();
      await current.read;
      return;
    }
    // Competing reads cannot take the selected read's place in the gate.
    await current?.read;
    inFlight.add(route.request());
    await route.fallback();
  });

  return async () => {
    const current: NonNullable<typeof hold> = {
      armed: (async () => {
        await expect.poll(() => inFlight.size).toBe(0);
        const reply = await page.request.get(
          `${fixture}?action=arm&mode=multi-write`,
        );
        expect(reply.status()).toBe(204);
      })(),
    };
    hold = current;
    await current.armed;
    await expect
      .poll(async () => {
        const reply = await page.request.get(fixture);
        return (await reply.json()).state;
      })
      .toBe("held");
    const read = current.read;
    if (!read) throw new Error("Snapshot hold did not capture a page request");

    return async (archived: string[]) => {
      const release = await page.request.get(`${fixture}?action=release`);
      expect(release.status(), await release.text()).toBe(204);
      const { response, delivered } = await read;
      hold = undefined;
      expect(response.status(), "held snapshot response").toBe(200);
      const body = (await response.json()) as {
        agents: { agent_id: string; archive: string }[];
      };
      const states = new Map(body.agents.map((a) => [a.agent_id, a.archive]));
      for (const id of archived) {
        expect(states.get(id), `archive state in held snapshot for ${id}`).toBe(
          "archived",
        );
      }
      // Let the browser settle the original request and render; its body is
      // not the evidence above, and navigation may cancel its delivery.
      await delivered;
      await page.evaluate(() => new Promise(requestAnimationFrame));
    };
  };
}

// A conversation archived while a snapshot read was under way leaves the
// rail once. Such a read used to come back showing the conversation still
// active although its journal position already covered the archive, so the
// row returned until the next read put it away again.
test("@archive an archived conversation leaves the rail once while a snapshot read is under way", async ({
  page,
}) => {
  test.setTimeout(60000);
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
  const holdSnapshot = await trackSnapshotReads(page);
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await openWorkspacePage(page, "ordinary-dir");
  const rows = ids.map((id) =>
    page.getByRole("navigation").getByTestId(`agent-item-${id}`),
  );
  for (const row of rows) await expect(row).toBeVisible();
  // The third is archived from its own view's archive action.
  await rows[2].getByTestId("agent-link").click();
  await expect(page).toHaveURL(/\/agents\//);
  await expectHeaderRow(page, "archive", "enabled");

  // Every DOM change is sampled, so a row back for a single render counts.
  await page.evaluate((watched) => {
    const log: Record<string, boolean[]> = {};
    for (const id of watched) log[id] = [];
    const sample = () => {
      for (const id of watched) {
        const present = !!document.querySelector(
          `nav [data-testid="agent-item-${id}"], [role="navigation"] [data-testid="agent-item-${id}"]`,
        );
        const seen = log[id];
        if (seen[seen.length - 1] !== present) seen.push(present);
      }
    };
    sample();
    new MutationObserver(sample).observe(document.body, {
      subtree: true,
      childList: true,
    });
    (window as unknown as { railLog: typeof log }).railLog = log;
  }, ids);

  // Two archived from their rows, one after the other, inside one read.
  const releaseRailRead = await holdSnapshot();
  for (const row of rows.slice(0, 2)) {
    await row.hover();
    const archive = row
      .getByRole("button")
      .and(page.getByTestId("rail-archive-conversation"));
    await expect(archive).toBeEnabled();
    const reply = page.waitForResponse(isArchive);
    await archive.click();
    expect((await reply).status()).toBe(200);
  }
  await releaseRailRead(ids.slice(0, 2));

  // The open conversation from its own archive action, inside another read.
  const releaseHeaderRead = await holdSnapshot();
  const reply = page.waitForResponse(isArchive);
  await pressHeaderRow(page, "archive");
  expect((await reply).status()).toBe(200);
  await releaseHeaderRead(ids);
  await expect(page).toHaveURL(/\/workspaces\/[^/?]+\?conversation=new$/);

  for (const row of rows) await expect(row).toBeHidden();
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
  const log = await page.evaluate(
    () => (window as unknown as { railLog: Record<string, boolean[]> }).railLog,
  );
  // Present, then gone: never back in between.
  expect(log).toEqual(Object.fromEntries(ids.map((id) => [id, [true, false]])));
});
