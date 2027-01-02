import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { answeringTaskfleet } from "./answering-taskfleet";
import { archiveFromHeader } from "./archive-proof";
import { expectHeaderRow, pressHeaderRow } from "./conversation-view";
import { expect, test } from "./worker-host";
import { noticeSnapshotChange, openWorkspaceConversations } from "./workspaces";

const host = hostOrigin;
const agent = "pi:11111111-1111-4111-8111-111111111111";
test.use({
  baseURL: host,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 720 },
});
answeringTaskfleet(test);
async function fixture(page: import("@playwright/test").Page, mode: string) {
  expect(
    (await page.request.get(`/fixture/history?mode=${mode}`)).status(),
  ).toBe(204);
}
async function login(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  if ((page.viewportSize()?.width ?? 1280) <= 800) {
    await expect(page.getByTestId("navigation-open")).toBeVisible();
  } else {
    await expect(page.getByTestId("workspace-navigation")).toContainText(
      "Alice",
    );
  }
}
test("@native-history native page, continuation, unknown, reopen and no writes", async ({
  page,
}) => {
  await fixture(page, "short");
  const writes: string[] = [];
  // Reading a native history writes nothing to it. The page saying which
  // device the person is on (sound only on the active device) and the
  // person's shared read position (@read-position-across-devices) are
  // account facts, not writes to the conversation. Worktree cleanup status
  // is a read carried by the workspace command endpoint.
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (
      r.method() !== "GET" &&
      path !== "/api/v1/account/active-device" &&
      !path.startsWith("/api/v1/account/read-positions") &&
      !(
        path === "/api/v1/workspaces" &&
        r.method() === "POST" &&
        r.postDataJSON()?.action === "worktree_rule_status"
      )
    )
      writes.push(r.url());
  });
  await login(page);
  await page.goto(`/agents/${agent}`);
  await expect(page).toHaveURL(`/agents/${agent}`);
  await expect(page.locator(".ah-feed li")).toHaveCount(101);
  await expectNativeContent(
    page.locator(".ah-feed"),
    "Synteettinen viesti 151",
    { exact: true },
  );
  await expect(page.locator(".ah-read-only-footer")).toBeVisible();
  for (let i = 0; i < 2; i++) await page.getByTestId("older-history").click();
  await expect(page.locator(".ah-feed li")).toHaveCount(251);
  const older = page.getByTestId("older-history");
  await expect(older).toHaveCount(0);
  const refresh = page.waitForResponse((response) =>
    response.url().includes("/history?"),
  );
  await noticeSnapshotChange(page);
  await refresh;
  await expect(page.locator(".ah-feed li")).toHaveCount(251);
  await expect(older).toHaveCount(0);
  await expect(page.getByTestId("unknown-event")).toBeVisible();
  await page.getByTestId("history-block-load").click();
  await expect(page.locator(".ah-feed li").nth(248)).not.toContainText(
    "<script>alert('bad')</script>",
  );
  expect(await page.locator(".ah-feed script").count()).toBe(0);
  expect(writes).toHaveLength(0);
  await page.reload();
  await expect(page.locator(".ah-feed li")).toHaveCount(101);
  await expectNativeContent(
    page.locator(".ah-feed"),
    "Synteettinen viesti 151",
    { exact: true },
  );
});
test("@native-history unwritten terminal session can archive and restore", async ({
  page,
}) => {
  // This journey includes a forced refusal, fresh-page rediscovery and native
  // eligibility re-probes; their bounded waits can exceed the default 30 s.
  test.setTimeout(60000);
  await fixture(page, "ready");
  // Force the same definite refusal that a changed native revision produces
  // under load. Rediscovery must reopen this view, not the optimistic workspace.
  let stale = true;
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const snapshot = await response.json();
    if (stale) {
      const entry = snapshot.agents.find(
        (entry: { agent_id: string }) => entry.agent_id === agent,
      );
      entry.observation_token = "obs_stale_archive";
    }
    await route.fulfill({ response, json: snapshot });
  });
  const isArchive = (request: import("@playwright/test").Request) =>
    request.method() === "POST" &&
    new URL(request.url()).pathname === "/api/v1/workspaces" &&
    request.postDataJSON()?.action === "conversation_archive";
  page.on("request", (request) => {
    if (isArchive(request)) stale = false;
  });
  await login(page);
  await page.goto(`/agents/${agent}`);
  const refused = page.waitForResponse((response) =>
    isArchive(response.request()),
  );
  await archiveFromHeader(page);
  expect((await refused).status()).toBe(409);
  await page.unrouteAll({ behavior: "wait" });
  await page.goto(`/agents/${agent}`);
  await expectHeaderRow(page, "restore", "enabled");
  await page.getByTestId("archived-foot-restore").click();
  await expect(page.getByTestId("archived-foot")).toHaveCount(0);
  await expect(page.getByTestId("archive-error")).toHaveCount(0);
  // Eligibility is re-probed every 5 s. A transient unknown after restore
  // must get another observation before the assertion's deadline.
  await expect(async () => {
    await expectHeaderRow(page, "archive", "enabled");
  }).toPass({ timeout: 15000 });
});
test("@native-history empty native session is read-only", async ({ page }) => {
  await fixture(page, "empty");
  await login(page);
  await page.goto(`/agents/${agent}`);
  await expect(page.getByTestId("conversation-empty")).toBeVisible();
  await expect(page.locator(".ah-feed li")).toHaveCount(0);
  await fixture(page, "ready");
});
test("@native-history mapped identity isolates native content", async ({
  page,
}) => {
  await fixture(page, "ready");
  await page.goto("/");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=43"]')).click();
  await page.goto(`/agents/${agent}`);
  await expect(page.locator(".ah-feed li").first()).toContainText(
    "Bobin synteettinen viesti 150",
  );
  const spoofed = await page.request.get(
    `/api/v1/agents/${agent}/history?limit=1&after=`,
    {
      headers: {
        "X-Agent-Host-Identity": "wid_forged",
        "X-Agent-Host-Display-Name": "GitHub user 42",
      },
    },
  );
  expect(spoofed.status()).toBe(200);
  expect((await spoofed.json()).entries[0].content.text).toBe(
    "Bobin synteettinen viesti 0",
  );
  await expect(page.locator(".ah-feed")).not.toContainText(
    "Synteettinen viesti 0",
  );
});
test("@native-history missing, corrupt and read-only states", async ({
  page,
}) => {
  await fixture(page, "ready");
  await login(page);
  await page.goto(`/agents/${agent}`);
  await expectNativeContent(
    page.locator(".ah-feed"),
    "Synteettinen viesti 151",
    { exact: true },
  );
  await fixture(page, "corrupt");
  await noticeSnapshotChange(page);
  await expect(page.getByTestId("history-stale")).toBeVisible();
  await page.goto(`/agents/${agent}`);
  await page.screenshot({
    path: "test-results/evidence/history-corrupt.png",
    fullPage: true,
  });
  await fixture(page, "missing");
  await noticeSnapshotChange(page);
  await expect(page.getByTestId("conversation-observation")).toBeVisible();
  await page.screenshot({
    path: "test-results/evidence/history-missing.png",
    fullPage: true,
  });
  await fixture(page, "ready");
});

test("@native-history narrow history keeps actions visible without page overflow", async ({
  page,
}) => {
  await fixture(page, "ready");
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto(`/agents/${agent}`);
  await expect(page.locator(".ah-feed li").first()).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await expect(
    page.locator(".ah-feed").getByTestId("message-copy").first(),
  ).toBeVisible();
});
test("@native-history older page keeps the visible native row anchored", async ({
  page,
}) => {
  await fixture(page, "ready");
  await login(page);
  await page.goto(`/agents/${agent}`);
  await expect(page.locator(".ah-feed li")).toHaveCount(101);
  await page.locator(".ah-conversation-stream").evaluate((el) => {
    el.scrollTop = 0;
  });
  const pager = page.getByTestId("older-history");
  const pagerBox = await pager.boundingBox();
  const firstBox = await page.locator(".ah-feed li").first().boundingBox();
  if (!pagerBox || !firstBox) throw new Error("missing history layout");
  // Older history belongs above the loaded entries, inside their column.
  // A direct bare button after the timeline (the live report) fails both.
  expect(pagerBox.y + pagerBox.height).toBeLessThanOrEqual(firstBox.y);
  expect(Math.abs(pagerBox.x - firstBox.x)).toBeLessThan(2);
  expect(Math.abs(pagerBox.width - firstBox.width)).toBeLessThan(2);
  const before = await page
    .locator(".ah-feed li")
    .first()
    .evaluate((el) => el.getBoundingClientRect().top);
  // Avoid scrolling the viewport to the footer button while measuring the first row.
  await page
    .getByTestId("older-history")
    .evaluate((button: HTMLElement) => button.click());
  await expect(page.locator(".ah-feed li")).toHaveCount(201);
  const anchoredRow = page.locator(".ah-feed li").nth(100);
  const after = await anchoredRow.evaluate(
    (el) => el.getBoundingClientRect().top,
  );
  expect(Math.abs(after - before)).toBeLessThan(3);

  // Simulate a renderer expanding a row above the reader without new entries.
  // The synchronous displacement proves this exercises the browser observer.
  const displacement = await anchoredRow.evaluate((el) => {
    const top = el.getBoundingClientRect().top;
    const first = el.parentElement?.querySelector("li");
    if (!first) throw new Error("missing first history row");
    first.style.paddingBottom = "60px";
    return el.getBoundingClientRect().top - top;
  });
  expect(displacement).toBeGreaterThan(30);
  await expect
    .poll(() =>
      anchoredRow.evaluate(
        (el, y) => Math.abs(el.getBoundingClientRect().top - y),
        after,
      ),
    )
    .toBeLessThan(3);
});
test("@native-history warm return paints from cache while revalidating history", async ({
  page,
}) => {
  await fixture(page, "ready");
  await login(page);
  await page.goto(`/agents/${agent}`);
  await expect(page.locator(".ah-feed li")).toHaveCount(101);
  await page.locator("#main").getByTestId("new-conversation-link").click();
  await openWorkspaceConversations(page);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/")) requests.push(request.url());
  });
  const start = await page.evaluate(() => performance.now());
  await (
    await nativeConversationLink(
      page,
      page.locator("main"),
      /Synteettinen viesti 0/,
    )
  ).click();
  await expect(page.locator(".ah-feed li")).toHaveCount(101);
  const paint = await page.evaluate(
    () =>
      new Promise<number>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve(performance.now())),
        ),
      ),
  );
  // A warm read-only view paints immediately but checks the native source on
  // open if inotify has failed while the user was away.
  await expect
    .poll(
      () =>
        requests.filter((url) => url.includes(`/agents/${agent}/history`))
          .length,
    )
    .toBe(1);
  // Synthetic lab only: two animation frames, not a WAN latency promise.
  console.log(
    `warm read-only return: ${Math.round(paint - start)} ms, ${requests.length} API requests`,
  );
  expect(paint - start).toBeLessThan(2000);
});

test("@native-history read-only control retains safe history actions on desktop and phone", async ({
  page,
}) => {
  await fixture(page, "ready");
  await login(page);
  await page.goto(`/agents/${agent}`);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const bar = page.locator(".ah-agent-header");
    await expect(bar).toHaveAttribute("data-control", "read-only");
    await expectHeaderRow(page, "archive", "enabled");
    if (await page.locator(".ah-details-popover").count())
      await pressHeaderRow(page, "details");
    await pressHeaderRow(page, "details");
    await expect(page.locator(".ah-details-popover")).toBeVisible();
    await expect(page.locator(".ah-read-only-footer")).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).include(".ah-agent-header").analyze())
        .violations,
    ).toEqual([]);
  }
});

test("@native-history cut-off tail preserves readable pages and offers a new conversation", async ({
  page,
}) => {
  await fixture(page, "cut-off");
  await login(page);
  await page.goto(`/agents/${agent}`);
  await expect(page.getByTestId("history-cut-off")).toBeVisible();
  await expect(page.locator(".ah-feed li")).toHaveCount(101);
  await expect(page.getByTestId("new-conversation-link")).toBeVisible();
  await page.getByTestId("older-history").click();
  await expect(page.getByTestId("history-cut-off")).toBeVisible();
  // Audit the added notice; the older native unknown-event row is unrelated.
  const results = await new AxeBuilder({ page })
    .include(".ah-notice")
    .analyze();
  expect(results.violations).toEqual([]);
});

// Resolve native conversation identity from the host, not translated link copy.
async function nativeConversationLink(
  page: import("@playwright/test").Page,
  scope: import("@playwright/test").Page | import("@playwright/test").Locator,
  title: string | RegExp,
) {
  const snapshot = await (await page.request.get("/api/v1/snapshot")).json();
  const agent = snapshot.agents.find((entry: { title: { display: string } }) =>
    typeof title === "string"
      ? entry.title.display.includes(title)
      : title.test(entry.title.display),
  );
  if (!agent) throw new Error("Missing native conversation identity");
  return scope
    .getByTestId(/^(agent-link|home-conversation-.*)$/)
    .and(
      page.locator(
        `a[href*="conversation=${encodeURIComponent(agent.agent_id)}"], a[href*="conversation=${agent.agent_id}"], a[href="/agents/${agent.agent_id}"]`,
      ),
    );
}

// Native content is asserted independently of translated controls. This helper
// only reads rendered content; it never finds an element for an interaction.
async function expectNativeContent(
  scope: import("@playwright/test").Page | import("@playwright/test").Locator,
  expected: string | RegExp,
  options: {
    count?: number;
    visible?: boolean;
    exact?: boolean;
    timeout?: number;
  } = {},
) {
  const { count, visible = true, exact = false, timeout } = options;
  const read = () =>
    scope.locator("*").evaluateAll(
      (nodes, args) => {
        const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
        const matches = (node: Element) => {
          if (["SCRIPT", "STYLE", "HEAD"].includes(node.tagName)) return false;
          const text = normalize(node.textContent ?? "");
          return args.regex
            ? new RegExp(args.regex, args.flags).test(text)
            : args.exact
              ? text === normalize(args.text)
              : text.includes(normalize(args.text));
        };
        return nodes.filter(
          (node) =>
            matches(node) &&
            ![...node.children].some(matches) &&
            (!args.visible ||
              (node.getClientRects().length > 0 &&
                getComputedStyle(node).visibility !== "hidden")),
        ).length;
      },
      {
        text: typeof expected === "string" ? expected : "",
        regex: expected instanceof RegExp ? expected.source : "",
        flags: expected instanceof RegExp ? expected.flags : "",
        exact,
        visible,
      },
    );
  if (count === undefined)
    await expect.poll(read, { timeout }).toBeGreaterThan(0);
  else await expect.poll(read, { timeout }).toBe(count);
}
