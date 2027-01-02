import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { answeringTaskfleet } from "./answering-taskfleet";
import { archiveFromHeader } from "./archive-proof";
import { openedConversation } from "./conversation-view";
import { expect, test } from "./lab-host";
import { openWorkspacePage } from "./workspaces";

answeringTaskfleet(test);

// The page of workspaces and its shared archive.
// The snapshot is rewritten on the wire with synthetic waiting and archived
// conversations; the lab's own archived conversation is kept for restoring.

const uuid = (n: number) =>
  `pi:10000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;

type Body = {
  agents: Record<string, unknown>[];
  workspaces: Record<string, unknown>[];
  sources: Record<string, unknown>[];
};

function addWorkspaces(body: Body) {
  const base = body.workspaces.find(
    (w) => w.presence === "present" && w.visibility === "visible",
  );
  if (!base) throw new Error("no visible workspace in the snapshot");
  const workspaces = [...body.workspaces];
  const have = workspaces.filter(
    (w) => w.presence === "present" && w.visibility === "visible",
  );
  for (let i = have.length; i < 15; i++) {
    workspaces.push({
      ...base,
      workspace_id: `ws_pagews_${String(i).padStart(4, "0")}`,
      name: `tyotila-${String(i).padStart(2, "0")}`,
      display_name: `tyotila-${String(i).padStart(2, "0")}`,
      path: `/nonexistent/workspaces-page/tyotila-${i}`,
    });
  }
  // One hidden workspace for the Piilotetut section.
  workspaces.push({
    ...base,
    workspace_id: "ws_pagews_hidden",
    name: "piilotettu-tyotila",
    display_name: "piilotettu-tyotila",
    path: "/nonexistent/workspaces-page/hidden",
    visibility: "hidden",
  });
  return workspaces;
}

/** A synthetic snapshot: 10 waiting conversations, 15 workspaces and 400
 * archived ones, plus the lab's own archived conversation. */
async function rewrite(
  route: Route,
  opts: {
    partial?: boolean;
    withArchive?: boolean;
    withFixtureArchive?: boolean;
    broken?: boolean;
    keep?: string[];
  } = {},
) {
  expect(route.request().headers()["x-open-habitat-reply-line"]).toBe("1");
  const response = await route.fetch();
  const body = (await response.json()) as Body;
  const workspaces = addWorkspaces(body);
  const visible = workspaces.filter(
    (w) => w.presence === "present" && w.visibility === "visible",
  );
  const realArchived = body.agents.filter(
    (a) => a.archive === "archived" && a.history === "readable",
  );
  const realOpen = body.agents.find((a) => a.archive !== "archived");
  const template = realOpen ?? realArchived[0] ?? body.agents[0];
  const now = Date.now();
  const agents: Record<string, unknown>[] =
    opts.withFixtureArchive === false ? [] : [...realArchived];
  const wsOf = (n: number) =>
    visible[n % visible.length].workspace_id as string;

  // Ten waiting: three with a question, seven with a recap next step.
  for (let i = 0; i < 10; i++) {
    const base = i === 0 && realOpen ? realOpen : template;
    const id =
      i === 0 && realOpen ? (realOpen.agent_id as string) : uuid(i + 1);
    const a: Record<string, unknown> = {
      ...base,
      agent_id: id,
      workspace_id: wsOf(i),
      title: {
        display: `Odottaa ${i + 1}`,
        source: "first_message_fallback",
      },
      archive: "active",
      process: i === 0 && realOpen ? base.process : "not_observed",
      control: i === 0 && realOpen ? base.control : "owned",
      run_active: false,
      history: "readable",
      changed_at: new Date(now - (i + 1) * 60_000).toISOString(),
      turn_mark: { state: "raised", at: new Date(now).toISOString() },
      open_questions:
        i < 3
          ? [
              {
                entry_key: `q-${i}`,
                opened_at: new Date(now - 60_000).toISOString(),
                text: `Kumpi vaihtoehto ${i + 1}?`,
              },
            ]
          : [],
    };
    delete a.pending_question;
    delete a.last_reply;
    delete a.agent_section;
    delete a.failure;
    delete a.rest;
    delete a.interrupted_turn;
    delete a.waiting_on;
    delete a.non_waking_processes;
    delete a.spinoffs_working;
    delete a.spinoffs_idle;
    delete a.archived_at;
    delete a.turn_mark;
    a.turn_mark = { state: "raised", at: new Date(now).toISOString() };
    if (i === 9)
      a.last_reply = {
        id: "reply-10",
        at: new Date(now - 60_000).toISOString(),
        first_line: "Vastauksen ensimmäinen rivi odottaa.",
      };
    agents.push(a);
  }

  // Four hundred archived, newest first; last week's finding is near the top.
  if (opts.withArchive !== false) {
    const archivedTemplate = realArchived[0] ?? template;
    for (let i = 0; i < 400; i++) {
      const days = i < 4 ? 0 : i < 10 ? 1 : i < 25 ? 7 : i < 60 ? 30 : 120;
      const archivedAt = new Date(
        now - days * 86_400_000 - i * 60_000,
      ).toISOString();
      const title =
        i === 12
          ? "Viime viikon pakettihintojen vertailu"
          : `Arkistoitu keskustelu ${i + 1}`;
      const a: Record<string, unknown> = {
        ...archivedTemplate,
        agent_id: uuid(1000 + i),
        workspace_id: wsOf(i),
        title: { display: title, source: "native_session" },
        archive: "archived",
        archived_at: archivedAt,
        changed_at: archivedAt,
        history: "readable",
        process: "confirmed_exited",
        control: "read_only",
        run_active: false,
        open_questions: [],
      };
      delete a.turn_mark;
      delete a.last_reply;
      delete a.pending_question;
      delete a.agent_section;
      delete a.failure;
      delete a.rest;
      delete a.interrupted_turn;
      delete a.waiting_on;
      delete a.non_waking_processes;
      delete a.spinoffs_working;
      delete a.spinoffs_idle;
      agents.push(a);
    }
  }

  if (opts.broken) {
    const a: Record<string, unknown> = {
      ...template,
      agent_id: uuid(9001),
      workspace_id: wsOf(0),
      title: { display: "Kotisivun varmuuskopio", source: "native_session" },
      archive: "active",
      process: "confirmed_exited",
      control: "read_only",
      history: "readable",
      failure: "turn_error",
      changed_at: new Date(now - 30_000).toISOString(),
    };
    delete a.turn_mark;
    delete a.last_reply;
    delete a.pending_question;
    delete a.agent_section;
    delete a.rest;
    delete a.interrupted_turn;
    delete a.waiting_on;
    delete a.non_waking_processes;
    delete a.spinoffs_working;
    delete a.spinoffs_idle;
    delete a.archived_at;
    agents.push(a);
  }

  // A conversation the person restored is active in the host snapshot; keep
  // it so the returning page marks its row and keeps its place.
  for (const id of opts.keep ?? []) {
    const agent = body.agents.find((a) => a.agent_id === id);
    if (agent && !agents.some((a) => a.agent_id === id)) agents.push(agent);
  }
  const sources = opts.partial
    ? body.sources.map((source) =>
        source.source === "pi_history"
          ? { ...source, state: "unavailable" }
          : source,
      )
    : body.sources;
  await route.fulfill({
    response,
    json: { ...body, workspaces, agents, sources },
  });
}

async function openNewShell(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
}

test.describe("@new-shell", () => {
  const fold = (page: Page, id: string) => page.getByTestId(`fold-${id}`);
  const openFold = async (page: Page, id: string) => {
    const button = fold(page, id);
    await expect(button).toBeVisible();
    if ((await button.getAttribute("aria-expanded")) !== "true")
      await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
  };

  test("the page opens as a few counts and opens each part in place", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openNewShell(page);
    const recapRequests: string[] = [];
    await page.route("**/api/v1/snapshot", (route) =>
      rewrite(route, { withFixtureArchive: false }),
    );
    await page.route("**/api/v1/agents/*/recap", async (route) => {
      const url = new URL(route.request().url());
      const id = decodeURIComponent(url.pathname.split("/").at(-2) ?? "");
      recapRequests.push(id);
      const synthetic =
        /^pi:10000000-/.test(id) && !id.endsWith("00000000000a");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "latest",
          latest_message_at: new Date().toISOString(),
          recap: synthetic
            ? {
                recap: "Katsaus kertoo tilanteen.",
                next: "Tarkista seuraava askel.",
                through: "latest",
                generated_at: 1700000000000,
              }
            : null,
        }),
      });
    });

    await page.goto("/workspaces");
    const pageRoot = page.getByTestId("workspaces-page");
    await expect(pageRoot).toBeVisible();
    const nav = page.getByRole("navigation");
    await expect(nav.getByTestId("place-spaces")).toBeVisible();
    await expect(nav.getByTestId("place-shares")).toBeVisible();
    await expect(nav.getByTestId("place-schedules")).toBeVisible();
    await expect(nav.getByTestId("place-search")).toBeVisible();

    // On opening, only headings and counts are there, and nothing is open.
    for (const id of ["waits", "spaces", "archive"]) {
      await expect(fold(page, id)).toHaveAttribute("aria-expanded", "false");
    }
    await expect(
      page.locator('[data-testid^="workspace-waiting-"]'),
    ).toHaveCount(0);
    await expect(page.locator('[data-testid^="workspace-row-"]')).toHaveCount(
      0,
    );
    await expect(page.getByTestId("workspaces-archive")).toHaveCount(0);
    await expect(fold(page, "waits")).toContainText("10");
    await expect(fold(page, "spaces")).toContainText("15");
    await expect(fold(page, "archive")).toContainText("400");

    // Odottaa sinua opens in place with the waiting rows.
    await openFold(page, "waits");
    const waiting = page.locator('[data-testid^="workspace-waiting-"]');
    await expect(waiting).toHaveCount(10);
    const waitingRow = page.getByTestId(
      "workspace-waiting-pi:10000000-0000-4000-8000-000000000004",
    );
    await expect(waitingRow).toContainText("Odottaa 4");
    await expect(waitingRow.locator(".cw-ws")).toBeVisible();
    await expect(
      page.getByTestId(
        "workspace-waiting-pi:10000000-0000-4000-8000-000000000004",
      ),
    ).not.toContainText("Tarkista seuraava askel.");
    for (const width of [1280, 900]) {
      await page.setViewportSize({ width, height: 800 });
      for (let i = 0; i < 3; i++) await expect(waiting.nth(i)).toBeInViewport();
    }

    // Kaikki työtilat opens as names, each with its plus, and Piilotetut
    // opens inside it.
    await openFold(page, "spaces");
    await expect(
      page.locator('[data-testid^="workspace-row-ws_"]'),
    ).toHaveCount(15);
    await expect(page.getByTestId("workspace-create")).toBeVisible();
    await expect(
      page.locator('[data-testid^="workspace-start-"]').first(),
    ).toBeEnabled();
    await fullHidden(page);

    // Arkisto opens into today's archive list, with its search, filter and
    // sixty rows at a time.
    const archiveIds = Array.from({ length: 400 }, (_, i) => uuid(1000 + i));
    const drawn = page.locator('[data-testid^="workspace-archive-pi:"]');
    const expectArchivePage = async (count: number) => {
      await expect
        .poll(() =>
          drawn.evaluateAll((rows) =>
            rows.map((row) => row.getAttribute("data-testid")),
          ),
        )
        .toEqual(
          archiveIds.slice(0, count).map((id) => `workspace-archive-${id}`),
        );
      const unseen = new Set(archiveIds.slice(count));
      expect(recapRequests.filter((id) => unseen.has(id))).toEqual([]);
    };
    const archiveIdSet = new Set(archiveIds);
    const archivedRecaps = () =>
      recapRequests.filter((id) => archiveIdSet.has(id));

    await openFold(page, "archive");
    await expect(page.getByTestId("workspaces-archive")).toBeVisible();
    await expect(
      page.getByTestId("workspaces-archive").getByRole("heading", {
        level: 2,
      }),
    ).toHaveCount(0);
    const archiveSearch = page.getByTestId("workspaces-search");
    await expect(archiveSearch).toBeVisible();
    const archiveRows = page.locator(
      '[data-testid="workspaces-archive"] .ws-line-open',
    );
    await archiveSearch.focus();
    await page.keyboard.press("ArrowDown");
    await expect(archiveRows.first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(archiveRows.nth(1)).toBeFocused();
    await expectArchivePage(60);
    expect(archivedRecaps().length).toBeLessThan(40);

    const older = page.getByTestId("workspaces-show-older");
    await older.evaluate((button) =>
      button.scrollIntoView({ block: "center" }),
    );
    await expectArchivePage(120);

    // The same button has moved below the new rows. Activate it without
    // Playwright scrolling it back into the observer's range.
    await expect(older).not.toBeInViewport();
    await older.evaluate((button) => button.focus({ preventScroll: true }));
    await expect(older).toBeFocused();
    await page.keyboard.press("Enter");
    await expectArchivePage(180);

    // The archive filter narrows to one workspace.
    const select = page.getByTestId("workspaces-archive-workspace");
    const options = await select.locator("option").allTextContents();
    expect(options.length).toBeGreaterThan(1);
    const value = await select.locator("option").nth(1).getAttribute("value");
    await select.selectOption(value ?? "");
    await expect(page.getByTestId("workspaces-archive")).toHaveAttribute(
      "data-weekly",
      value ?? "",
    );

    await page.emulateMedia({ colorScheme: "dark" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("navigation-open").click();
    const drawer = page.locator(".ah-shell-body.ah-mobile-open");
    await expect(drawer.getByTestId("place-spaces")).toBeVisible();
    await expect(drawer.getByTestId("place-search")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.emulateMedia({ colorScheme: "light" });
    await page.setViewportSize({ width: 1440, height: 900 });
    const axe = await new AxeBuilder({ page })
      .include('[data-testid="workspaces-page"]')
      .analyze();
    expect(
      axe.violations.filter((v) =>
        ["serious", "critical"].includes(v.impact ?? ""),
      ),
    ).toEqual([]);
  });

  test("the opened and closed parts stay as the person left them in this browser", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    await page.route("**/api/v1/snapshot", (route) => rewrite(route));
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "x",
          latest_message_at: null,
          recap: null,
        }),
      }),
    );
    await page.goto("/workspaces");
    for (const id of ["waits", "spaces", "archive"])
      await expect(fold(page, id)).toHaveAttribute("aria-expanded", "false");

    await openFold(page, "waits");
    await openFold(page, "spaces");
    await page.reload();
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await expect(fold(page, "waits")).toHaveAttribute("aria-expanded", "true");
    await expect(fold(page, "spaces")).toHaveAttribute("aria-expanded", "true");
    await expect(fold(page, "archive")).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    // Closing a part stays closed too.
    await fold(page, "waits").click();
    await openFold(page, "archive");
    await page.reload();
    await expect(fold(page, "waits")).toHaveAttribute("aria-expanded", "false");
    await expect(fold(page, "spaces")).toHaveAttribute("aria-expanded", "true");
    await expect(fold(page, "archive")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  test("a broken conversation is named above the parts while everything is closed", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    await page.route("**/api/v1/snapshot", (route) =>
      rewrite(route, { broken: true }),
    );
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "x",
          latest_message_at: null,
          recap: null,
        }),
      }),
    );
    await page.goto("/workspaces");
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    for (const id of ["waits", "spaces", "archive"])
      await expect(fold(page, id)).toHaveAttribute("aria-expanded", "false");
    const broken = page.getByTestId("workspaces-broken");
    await expect(broken).toBeVisible();
    await expect(broken).toContainText("Kotisivun varmuuskopio");
    const real = (await (
      await page.request.get("/api/v1/snapshot")
    ).json()) as Body;
    const wsId = (
      real.workspaces.find(
        (w) => w.presence === "present" && w.visibility === "visible",
      ) as { workspace_id: string }
    ).workspace_id;
    await page.goto(`/workspaces/${wsId}`);
    await expect(page.getByTestId("own-page")).toBeVisible();
    const ownFolds = page.locator('[data-testid^="fold-own:"]');
    await expect(ownFolds).not.toHaveCount(0);
    for (const button of await ownFolds.all())
      await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("own-broken")).toContainText(
      "Kotisivun varmuuskopio",
    );
  });

  test("the top search finds workspaces, open conversations and the archive, and Esc returns the page", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    await page.route("**/api/v1/snapshot", (route) => rewrite(route));
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "x",
          latest_message_at: null,
          recap: null,
        }),
      }),
    );
    await page.goto("/workspaces");
    const opener = page.getByTestId("find-open");
    await opener.click();
    const field = page.getByTestId("find-field");
    await expect(field).toBeFocused();
    await field.fill("tyotila");
    await expect(
      page
        .getByTestId("workspaces-found")
        .locator('[data-testid^="find-space-"]'),
    ).not.toHaveCount(0);
    await field.fill("Odottaa 1");
    await expect(page.getByTestId("workspaces-found")).toContainText(
      "Odottaa 1",
    );
    await field.fill("paketti");
    await expect(page.getByTestId("workspaces-found")).toContainText(
      "Viime viikon pakettihintojen vertailu",
    );
    await field.press("Escape");
    await expect(page.getByTestId("find-field")).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(fold(page, "spaces")).toBeVisible();
  });

  test("the top search reports a failed search instead of no results", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    await page.route("**/api/v1/snapshot", (route) =>
      rewrite(route, { withArchive: false, withFixtureArchive: false }),
    );
    await page.route("**/api/v1/search*", (route) =>
      route.fulfill({ status: 503, body: "unavailable" }),
    );
    await page.goto("/workspaces");
    await page.getByTestId("find-open").click();
    await page.getByTestId("find-field").fill("Sana");
    await expect(page.getByTestId("workspaces-search-failed")).toBeVisible();
    await expect(page.getByTestId("workspaces-search-empty")).toHaveCount(0);
  });

  test("finds last week's archive by browsing and by a word", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    await page.route("**/api/v1/snapshot", (route) => rewrite(route));
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "latest",
          latest_message_at: new Date().toISOString(),
          recap: null,
        }),
      }),
    );
    await page.route("**/api/v1/search*", async (route) => {
      const q =
        new URL(route.request().url()).searchParams.get("q") ?? "paketti";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          terms: ["paket"],
          index: { state: "ready", indexed: 410, total: 410 },
          conversations: [
            {
              agent_id: uuid(1012),
              hit_count: 1,
              hits: [
                {
                  entry_key: "hit-1",
                  role: "assistant",
                  at: new Date().toISOString(),
                  snippet: `Pakettihintarivien vertailu: ${q}`,
                },
              ],
            },
          ],
        }),
      });
    });
    await page.goto("/workspaces");
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await openFold(page, "archive");
    const target = page.getByTestId(`workspace-archive-${uuid(1012)}`);
    await expect(target).toHaveCount(1);
    await expect(page.locator('[data-stretch="lastWeek"]')).toHaveCount(1);
    await expect(target).toContainText("Viime viikon pakettihintojen vertailu");

    // By a word, without remembering its workspace.
    const search = page.getByTestId("workspaces-search");
    await search.fill("paketti");
    await expect(
      page.getByTestId(`workspace-archive-${uuid(1012)}`),
    ).toBeVisible();
    await expect(
      page.getByTestId(`workspace-archive-${uuid(1012)}`),
    ).toContainText("Pakettihintarivien vertailu");
    await search.press("Enter");
    await expect(page).toHaveURL(new RegExp(uuid(1012)));
  });

  test("an unreadable archive says so on its closed heading and in the archive, and the rest still works", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    let partial = true;
    let withArchive = false;
    await page.route("**/api/v1/snapshot", (route) =>
      rewrite(route, { partial, withArchive, withFixtureArchive: false }),
    );
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "x",
          latest_message_at: null,
          recap: null,
        }),
      }),
    );
    await page.goto("/workspaces");
    await expect(fold(page, "archive")).toContainText("Osa puuttuu");
    await openFold(page, "waits");
    await expect(
      page
        .getByTestId("workspaces-waiting")
        .locator('[data-testid^="workspace-waiting-"]'),
    ).toHaveCount(10);
    await openFold(page, "archive");
    const notice = page.getByTestId("workspaces-archive-partial");
    await expect(notice).toBeVisible();
    await expect(notice.getByTestId("workspaces-archive-retry")).toBeVisible();
    const rows = page.locator('[data-testid^="workspace-archive-pi:"]');
    await expect(rows).toHaveCount(0);
    await expect(page.getByTestId("workspaces-archive-empty")).toHaveCount(0);
    await expect(page.getByTestId("workspaces-search")).toBeVisible();
    partial = false;
    await notice.getByTestId("workspaces-archive-retry").click();
    await expect(notice).toHaveCount(0);
    await expect(fold(page, "archive")).toHaveCount(0);

    partial = true;
    withArchive = true;
    await page.reload();
    await expect(fold(page, "archive")).toContainText("Osa puuttuu");
    await openFold(page, "archive");
    await expect(page.getByTestId("workspaces-archive-partial")).toBeVisible();
    await expect(rows.first()).toBeVisible();
  });

  test("opens an archived conversation, restores it, and returns to the same row and place", async ({
    page,
  }) => {
    test.setTimeout(150000);
    // A browser conversation, so restoring it lands in a writable field.
    await page.request.get("/fixture/scenario?value=ready");
    await page.goto("/workspaces");
    await page.getByTestId("github-sign-in").click();
    await page
      .getByRole("link")
      .and(page.locator('a[href*="code=42"]'))
      .click();
    const initial = (await (
      await page.request.get("/api/v1/snapshot")
    ).json()) as Body & {
      workspaces: Record<string, unknown>[];
    };
    const ws = initial.workspaces.find(
      (w) => w.name === "aurinkokello" && w.presence === "present",
    ) as { workspace_id: string; display_name?: string };
    await openWorkspacePage(page, "aurinkokello");
    await page.getByTestId("conversation-start").click();
    await expect(page).toHaveURL(/conversation=new$/);
    const field = page.getByTestId("message-input");
    await expect(field).toBeEnabled();
    await field.fill("Synthetic restore");
    await page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'))
      .click();
    await openedConversation(page);
    const archivedId =
      new URL(page.url()).searchParams.get("conversation") ?? "";
    expect(archivedId).toMatch(/^pi:/);
    await expect(
      page.getByTestId("rail-yours").getByTestId(`agent-item-${archivedId}`),
    ).toBeVisible({ timeout: 30000 });
    await archiveFromHeader(page);
    await page.route("**/api/v1/snapshot", (route) => rewrite(route));
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "x",
          latest_message_at: null,
          recap: null,
        }),
      }),
    );
    await page.goto("/workspaces");
    await openFold(page, "archive");
    const select = page.getByTestId("workspaces-archive-workspace");
    await select.selectOption(ws.workspace_id);
    const row = page.locator(`[data-matter="${archivedId}"] .ws-line-open`);
    await expect(row).toBeVisible();
    const main = page.locator("#main");
    await main.evaluate((el, selector) => {
      const target = document.querySelector(selector);
      if (!target) return;
      el.scrollTop +=
        target.getBoundingClientRect().top -
        el.getBoundingClientRect().top -
        120;
    }, `[data-matter="${archivedId}"] .ws-line-open`);
    const before = await main.evaluate((el) => el.scrollTop);
    expect(before).toBeGreaterThan(50);
    await row.click();
    await expect(page).not.toHaveURL(/\/workspaces$/);
    const restore = page.getByTestId("archived-foot-restore");
    await expect(restore).toBeEnabled();
    await restore.click();
    const input = page.getByTestId("message-input");
    await expect(input).toBeVisible();
    await expect(input).toBeEnabled();
    // The host snapshot reflects the restore; the page keeps its own view.
    const host = (await (
      await page.request.get("/api/v1/snapshot")
    ).json()) as Body;
    expect(host.agents.find((a) => a.agent_id === archivedId)?.archive).toBe(
      "active",
    );
    await page.unroute("**/api/v1/snapshot");
    await page.route("**/api/v1/snapshot", (route) =>
      rewrite(route, { keep: [archivedId] }),
    );
    await page.goBack();
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await expect(fold(page, "archive")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(page.getByTestId("workspaces-archive-workspace")).toHaveValue(
      ws.workspace_id,
    );
    const restoredRow = page.locator(`[data-matter="${archivedId}"]`);
    await expect(restoredRow).toHaveCount(1);
    await expect(restoredRow).toHaveAttribute("data-off", "");
    await expect(row).toBeFocused();
    const after = await main.evaluate((el) => el.scrollTop);
    expect(Math.abs(after - before)).toBeLessThan(80);

    // The retained restored row keeps the archive fold visible even when no
    // archived conversations remain in the new snapshot.
    await page.unroute("**/api/v1/snapshot");
    await page.route("**/api/v1/snapshot", (route) =>
      rewrite(route, {
        keep: [archivedId],
        withArchive: false,
        withFixtureArchive: false,
      }),
    );
    await row.click();
    await expect(page).not.toHaveURL(/\/workspaces$/);
    await page.goBack();
    await expect(fold(page, "archive")).toBeVisible();
    await expect(restoredRow).toBeVisible();
    await expect(row).toBeFocused();
  });

  test("the workspace's own page has its own archive and Settings, and keeps its parts", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await openNewShell(page);
    const real = (await (
      await page.request.get("/api/v1/snapshot")
    ).json()) as Body;
    const ws = real.workspaces.find(
      (w) => w.name === "aurinkokello" && w.presence === "present",
    ) as { workspace_id: string };
    await page.route("**/api/v1/snapshot", (route) => rewrite(route));
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "x",
          latest_message_at: null,
          recap: null,
        }),
      }),
    );
    await page.goto(`/workspaces/${ws.workspace_id}`);
    await expect(page.getByTestId("own-page")).toBeVisible();
    await expect(page.getByTestId("conversation-start")).toBeVisible();
    const settings = page.getByTestId(`fold-own:${ws.workspace_id}:settings`);
    await expect(settings).toHaveAttribute("aria-expanded", "false");
    await openFold(page, `own:${ws.workspace_id}:settings`);
    await expect(page.getByTestId("workspace-path")).toBeVisible();
    await expect(page.getByTestId("copy-path")).toBeVisible();
    for (const id of [
      "strip-name",
      "strip-icon",
      "strip-sound",
      "strip-model",
      "workspace-archive",
      "delete-workspace",
    ])
      await expect(page.getByTestId(id)).toBeVisible();
    await expect(page.getByTestId("new-worktree")).toBeVisible();

    const ownArchive = page.getByTestId(`fold-own:${ws.workspace_id}:archive`);
    await expect(ownArchive).toHaveAttribute("aria-expanded", "false");
    await ownArchive.click();
    await expect(page.getByTestId("workspaces-archive")).toBeVisible();
    await expect(page.getByTestId("workspaces-archive-workspace")).toHaveValue(
      ws.workspace_id,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.setViewportSize({ width: 1280, height: 900 });
    const archivedRow = page.locator("[data-matter] .ws-line-open").first();
    await archivedRow.click();
    await expect(page).not.toHaveURL(
      new RegExp(`/workspaces/${ws.workspace_id}$`),
    );
    await page.goBack();
    await expect(page.getByTestId("own-page")).toBeVisible();
    await expect(
      page.getByTestId(`fold-own:${ws.workspace_id}:archive`),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(archivedRow).toBeFocused();

    // Both parts stay open after a reload; a closed one stays closed.
    await page.reload();
    await expect(
      page.getByTestId(`fold-own:${ws.workspace_id}:settings`),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByTestId(`fold-own:${ws.workspace_id}:archive`),
    ).toHaveAttribute("aria-expanded", "true");
    await page.getByTestId(`fold-own:${ws.workspace_id}:settings`).click();
    await page.reload();
    await expect(
      page.getByTestId(`fold-own:${ws.workspace_id}:settings`),
    ).toHaveAttribute("aria-expanded", "false");
    await expect(
      page.getByTestId(`fold-own:${ws.workspace_id}:archive`),
    ).toHaveAttribute("aria-expanded", "true");

    // The strip stays with the sidebar collapsed, and expands again.
    const nav = page.getByRole("navigation");
    await nav.getByTestId("close-navigation").click();
    await expect(nav.getByTestId("place-spaces")).toBeVisible();
    await expect(nav.getByTestId("place-search")).toBeVisible();
    await nav.getByTestId("navigation-open").click();
    await expect(nav.getByTestId("place-spaces")).toBeVisible();
  });

  test("/ is arrival and /workspaces the page; the old front page and rail are gone", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await openNewShell(page);
    await page.route("**/api/v1/snapshot", (route) => rewrite(route));
    // / is arrival to an empty new conversation, /workspaces the page.
    await page.goto("/");
    await expect(page.getByTestId("workspaces-page")).toHaveCount(0);
    await expect(page).toHaveURL(/\/workspaces\/[^?]+\?conversation=new$/);
    await expect(page.getByTestId("message-input")).toBeVisible();
    await expect(page.locator(".ah-home")).toHaveCount(0);
    await page.goto("/workspaces");
    await expect(page.getByTestId("workspaces-page")).toBeVisible();
    await expect(page.locator(".ah-home")).toHaveCount(0);
    await expect(page.getByTestId("place-spaces")).toBeVisible();
    await expect(
      page.getByRole("navigation").getByTestId("home-link"),
    ).toHaveCount(0);
  });

  test("on a phone the page's texts stay whole in every shipped language", async ({
    page,
  }) => {
    test.setTimeout(240000);
    await openNewShell(page);
    const session = await (await page.request.get("/auth/session")).json();
    const headers = {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    };
    await page.route("**/api/v1/snapshot", (route) =>
      rewrite(route, { withArchive: false }),
    );
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "latest",
          latest_message_at: new Date().toISOString(),
          recap: null,
        }),
      }),
    );
    const languages = ["fi", "en-US", "en-GB", "zh-CN", "zh-TW", "ja"] as const;
    for (const language of languages) {
      expect(
        (
          await page.request.put("/api/v1/account/preferences", {
            headers,
            data: { language },
          })
        ).ok(),
        language,
      ).toBe(true);
      for (const width of [320, 390, 430]) {
        await page.setViewportSize({ width, height: 844 });
        await page.emulateMedia({
          colorScheme: "light",
          reducedMotion: "reduce",
        });
        await page.goto("/workspaces");
        await expect(page.getByTestId("workspaces-page")).toBeVisible({
          timeout: 30000,
        });
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await openFold(page, "spaces");
        const measured = await page.evaluate(() => {
          const root = document.querySelector(
            '[data-testid="workspaces-page"]',
          );
          if (!root) throw new Error("workspaces page missing");
          const visible = (el: Element) =>
            (el as HTMLElement).offsetParent !== null &&
            el.getClientRects().length > 0;
          const broken = [...root.querySelectorAll("h1, h2, h3, h4")]
            .filter(visible)
            .flatMap((heading) => {
              const words: string[] = [];
              const walker = document.createTreeWalker(
                heading,
                NodeFilter.SHOW_TEXT,
              );
              let node = walker.nextNode();
              while (node) {
                const text = node.textContent ?? "";
                for (const match of text.matchAll(/\S+/g)) {
                  const at = match.index ?? 0;
                  const range = document.createRange();
                  range.setStart(node, at);
                  range.setEnd(node, at + match[0].length);
                  const lines = new Set(
                    [...range.getClientRects()].map((box) =>
                      Math.round(box.top),
                    ),
                  );
                  if (lines.size > 1) words.push(match[0]);
                }
                node = walker.nextNode();
              }
              return words;
            });
          return {
            broken,
            fits:
              document.documentElement.scrollWidth <=
              document.documentElement.clientWidth,
          };
        });
        expect(measured.broken, `${language} ${width}`).toEqual([]);
        expect(measured.fits, `${language} ${width}`).toBe(true);
        await page.getByTestId("find-open").click();
        const search = page.getByTestId("find-field");
        await expect(search).toBeVisible();
        const searchFits = await search.evaluate((input: HTMLInputElement) => {
          const style = getComputedStyle(input);
          const probe = document.createElement("span");
          probe.style.position = "absolute";
          probe.style.visibility = "hidden";
          probe.style.whiteSpace = "pre";
          probe.style.font = style.font;
          probe.style.letterSpacing = style.letterSpacing;
          probe.style.wordSpacing = style.wordSpacing;
          probe.textContent = input.placeholder;
          document.body.append(probe);
          const width = probe.getBoundingClientRect().width;
          probe.remove();
          const content =
            input.getBoundingClientRect().width -
            parseFloat(style.borderLeftWidth) -
            parseFloat(style.borderRightWidth) -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight);
          return {
            width,
            content,
            label: input.getAttribute("aria-label") ?? "",
          };
        });
        expect(searchFits.width, `${language} ${width}`).toBeLessThanOrEqual(
          searchFits.content + 0.5,
        );
        expect(searchFits.label, `${language} ${width}`).not.toBe("");
        await page.getByTestId("find-close").click();
      }
    }
  });

  test("screenshots every shipped language at phone widths, light and dark", async ({
    page,
  }) => {
    test.skip(
      !process.env.OH_SHOTS_DIR,
      "set OH_SHOTS_DIR to capture screenshots",
    );
    test.setTimeout(300000);
    const dir = process.env.OH_SHOTS_DIR ?? "";
    await openNewShell(page);
    const session = await (await page.request.get("/auth/session")).json();
    const headers = {
      Origin: new URL(page.url()).origin,
      "X-Agent-Host-CSRF": session.csrf,
    };
    await page.route("**/api/v1/snapshot", (route) => rewrite(route));
    await page.route("**/api/v1/agents/*/recap", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          schema_version: 1,
          latest_message: "latest",
          latest_message_at: new Date().toISOString(),
          recap: {
            recap: "Katsaus kertoo tilanteen.",
            next: "Tarkista seuraava askel.",
            through: "latest",
            generated_at: 1700000000000,
          },
        }),
      }),
    );
    const languages = ["fi", "en-US", "en-GB", "zh-CN", "zh-TW", "ja"] as const;
    for (const language of languages) {
      expect(
        (
          await page.request.put("/api/v1/account/preferences", {
            headers,
            data: { language },
          })
        ).ok(),
        language,
      ).toBe(true);
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({
          colorScheme: theme,
          reducedMotion: "reduce",
        });
        for (const width of [320, 390, 430]) {
          await page.setViewportSize({ width, height: 844 });
          await page.goto("/workspaces");
          await expect(page.getByTestId("workspaces-page")).toBeVisible({
            timeout: 30000,
          });
          await expect(page.locator("html")).toHaveAttribute("lang", language);
          await page.evaluate(() => document.fonts.ready);
          await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              ),
          );
          await page.screenshot({
            path: `${dir}/workspaces-page-${language}-${theme}-${width}.png`,
            fullPage: false,
          });
        }
      }
    }
  });
});

async function fullHidden(page: Page) {
  const toggle = page.getByTestId("hidden-workspaces-toggle");
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(
    page.getByTestId("hidden-workspace-ws_pagews_hidden"),
  ).toBeVisible();
}
