import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

async function start(page: Page) {
  const nav = page.getByTestId("workspace-navigation");
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  return new URL(page.url()).searchParams.get("conversation") ?? "";
}

test("@rail-groups @a11y Read replies with parked workers stay in Sinun vuorosi, one line with the host's last-change time", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  // Wire seam: age chosen conversations' changed_at, as if they had been
  // quiet for two and a half hours, without waiting or touching the
  // host's files. The rail's clock moves once a minute, so not exactly two.
  // Parked workers are native host fixtures, not snapshot-only overrides:
  // later host updates must agree that these parents still need the person.
  const aged = new Set<string>();
  const park = async (id: string) => {
    expect(
      (
        await page.request.get(`/fixture/parked-worker?parent=${id.slice(3)}`)
      ).status(),
    ).toBe(204);
  };
  await page.route("**/api/v1/snapshot", async (route) => {
    try {
      const response = await route.fetch();
      const body = await response.json();
      for (const a of body.agents) {
        if (aged.has(a.agent_id) && a.changed_at)
          a.changed_at = new Date(
            Date.parse(a.changed_at) - 2.5 * 3600000,
          ).toISOString();
      }
      await route.fulfill({ response, json: body });
    } catch {
      await route.abort().catch(() => {});
    }
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const nav = page.getByTestId("workspace-navigation");
  const yours = nav.getByTestId("rail-yours");

  const first = await start(page);
  await park(first);
  await page.getByTestId("message-input").fill("Ensimmäinen viesti");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  // Worker-waiting alone does not prove the parent's turn has settled.
  // Stay on its reply until sending is available again; leaving during the
  // turn can correctly put a later unread reply in Sinun vuorosi instead.
  await expect(page.getByTestId("send")).toHaveAttribute("data-mode", "send", {
    timeout: 25000,
  });
  const row = yours.getByTestId(`agent-item-${first}`);
  // Reading the reply does not yield the person's turn to the parked worker;
  // the session file was just written, so the time is now.
  await expect(row).toHaveAttribute("data-ball", "you", { timeout: 25000 });
  await expect(row.locator("time")).toHaveText("nyt");
  // With workspace icons standard, the row's own icon names its workspace
  // instead of a group heading.
  await expect(row.getByTestId("workspace-icon-button")).toHaveAccessibleName(
    /ordinary-dir/,
  );
  await expect(yours.getByTestId(/^rail-group-/)).toHaveCount(0);
  const box = await row.getByRole("link").boundingBox();
  expect(box?.height).toBeLessThanOrEqual(26);
  // The line keeps only the title and the time; the rest is said.
  await expect(row.locator(".ah-nav-detail")).toHaveCount(0);
  await expect(row).toHaveAttribute(
    "title",
    /ordinary-dir · Luettu · odottaa vastaustasi · Worker pysähtyi · odottaa agenttia/,
  );

  // Two hours quiet: the open conversation never folds away.
  aged.add(first);
  await nav.getByTestId("snapshot-refresh").click();
  await expect(row.locator("time")).toHaveText("2 t");
  await expect(row).toBeVisible();

  // Opening another conversation never hides the older row.
  const second = await start(page);
  await park(second);
  // A native worker belongs to a readable parent history, not an empty draft.
  await page.getByTestId("message-input").fill("Toinen viesti");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(yours.getByTestId(`agent-item-${second}`)).toHaveAttribute(
    "data-ball",
    "you",
    { timeout: 25000 },
  );
  await nav.getByTestId("snapshot-refresh").click();
  await expect(yours.getByTestId(`agent-item-${second}`)).toBeVisible();
  await expect(row).toBeVisible();
  // APIRequestContext bypasses page routes: the host itself must retain both
  // workers, rather than this spec merely repainting them in a snapshot.
  const native = await (await page.request.get("/api/v1/snapshot")).json();
  for (const id of [first, second]) {
    expect(
      native.agents.find((a: { agent_id: string }) => a.agent_id === id),
    ).toMatchObject({ spinoffs_idle: 1 });
  }
  await expect(yours.getByTestId(/^rail-fold-/)).toHaveCount(0);
  await expect(row.locator("time")).toHaveText("2 t");
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-testid="workspace-navigation"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  await nav.screenshot({
    path: "test-results/evidence/rail-groups-desktop-fold.png",
  });

  // The time follows the host: a fresh snapshot brings the row back.
  aged.delete(first);
  await nav.getByTestId("snapshot-refresh").click();
  await expect(row).toBeVisible();
  await expect(row.locator("time")).toHaveText("nyt");

  // On the phone the one-line row is a thumb's height.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("navigation-open").click();
  await expect(row).toBeVisible();
  const phone = await row.getByRole("link").boundingBox();
  expect(phone?.height).toBeGreaterThanOrEqual(40);
  await expect(row.getByTestId("rail-mark")).toBeVisible();
  await nav.screenshot({
    path: "test-results/evidence/rail-groups-phone.png",
  });
});

test("@rail-groups A turn that ended in an error is a failed row until the person writes again", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const nav = page.getByTestId("workspace-navigation");
  const running = nav.getByTestId("rail-running");
  const id = await start(page);
  const send = async (text: string) => {
    await page.getByTestId("message-input").fill(text);
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
  };
  await send("Tee virhevuoro");
  const row = nav.getByTestId(`agent-item-${id}`);
  await expect(row).toHaveAttribute("data-ball", "fail", { timeout: 25000 });
  await expect(running.getByTestId(`agent-item-${id}`)).toHaveCount(0);
  // Writing again starts a new turn; its answer is not failed, and the
  // finished conversation leaves Käynnissä.
  await send("Yritä uudestaan");
  await expect(row).not.toHaveAttribute("data-ball", "fail", {
    timeout: 25000,
  });
  await expect(running.getByTestId(`agent-item-${id}`)).toHaveCount(0, {
    timeout: 25000,
  });
});

test("@rail-groups A service the agent left running does not keep the person's turn in Käynnissä", async ({
  page,
}) => {
  await page.request.get("/fixture/conversations-reset");
  await page.request.get("/fixture/scenario?value=ready");
  // Wire seam: the daemon's waiting_on, as for a live waking file server
  // the agent started in an earlier turn (before_turn) or in this one.
  let waits: Record<string, unknown>[] = [];
  let id = "";
  await page.route("**/api/v1/snapshot", async (route) => {
    try {
      const response = await route.fetch();
      const body = await response.json();
      for (const a of body.agents)
        if (a.agent_id === id && waits.length && !a.run_active)
          a.waiting_on = waits;
      await route.fulfill({ response, json: body });
    } catch {
      await route.abort().catch(() => {});
    }
  });
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  const nav = page.getByTestId("workspace-navigation");
  id = await start(page);
  await page.getByTestId("message-input").fill("Käynnistä palvelin");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page.getByTestId("send")).toHaveAttribute("data-mode", "send", {
    timeout: 25000,
  });
  const service = {
    process_id: "proc_6b7c",
    name: "script-review",
    kind: "process",
    run_ids: [],
  };
  waits = [{ ...service, before_turn: true }];
  await nav.getByTestId("snapshot-refresh").click();
  const yours = nav.getByTestId("rail-yours").getByTestId(`agent-item-${id}`);
  await expect(yours).toBeVisible({ timeout: 25000 });
  await expect(yours).toHaveAttribute("data-ball", "you");
  // The process is an arc of the mark's spindle, not a dot at the row's end.
  await expect(yours.getByTestId("rail-mark")).toHaveAttribute(
    "data-processes",
    "1",
  );
  await expect(yours).toHaveAttribute(
    "title",
    /Taustalla käynnissä: script-review/,
  );
  await expect(
    nav.getByTestId("rail-running").getByTestId(`agent-item-${id}`),
  ).toHaveCount(0);

  // A current-turn wait does not take back the reply just read.
  waits = [service];
  await nav.getByTestId("snapshot-refresh").click();
  const running = nav
    .getByTestId("rail-running")
    .getByTestId(`agent-item-${id}`);
  await expect(running).toHaveCount(0);
  await expect(yours).toBeVisible({ timeout: 25000 });
  await expect(yours.getByTestId("rail-mark")).toHaveAttribute(
    "data-state",
    "read",
  );
  await expect(yours.getByTestId("rail-mark")).toHaveAttribute(
    "data-processes",
    "1",
  );
});
