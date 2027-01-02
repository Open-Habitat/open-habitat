import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";
import { openWorkspacePage, startEmptyConversation } from "./workspaces";

// The person's own GitHub connection in the common warning
// (proto-github-connection-warning round 2, direction 2): above the composer
// in a conversation, the status bell everywhere, and the repair that
// returns to the same conversation. The synthetic host reports "unknown";
// these cases rewrite the snapshot's native_github, the one fact the
// browser reads. Same-UID synthetic evidence, not UID isolation.

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
});
test.beforeEach(async ({ page }) => {
  expect((await page.request.get("/fixture/reset-clock")).status()).toBe(204);
  expect(
    (await page.request.get("/fixture/conversations-reset")).status(),
  ).toBe(204);
});

// The snapshot is rewritten in flight; a read still on its way when a case
// ends must not fail it.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

type NativeGitHub = {
  state: string;
  login?: string;
  more: Record<string, unknown>;
  repo?: { workspace: string; github_repo: string };
};
const nativeGitHubs = new WeakMap<Page, NativeGitHub>();
/** One snapshot route per page, reading the latest state when a reply comes:
 * re-routing could unroute a handler still waiting for its fetch, and that
 * handler's fulfill then failed the case. */
async function nativeGitHub(
  page: Page,
  state: string,
  login?: string,
  more: Record<string, unknown> = {},
  repo?: { workspace: string; github_repo: string },
) {
  const routed = nativeGitHubs.has(page);
  nativeGitHubs.set(page, { state, login, more, repo });
  if (routed) return;
  await page.route("**/api/v1/snapshot", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const current = nativeGitHubs.get(page);
    if (!body.auth || !current) {
      await route.fulfill({ response });
      return;
    }
    const { state, login, more, repo } = current;
    body.auth.native_github = { state, ...(login ? { login } : {}), ...more };
    for (const w of body.workspaces ?? [])
      if (repo && w.name === repo.workspace)
        w.git_summary = {
          ...(w.git_summary ?? { branch: "main", dirty_count: 0 }),
          github_repo: repo.github_repo,
        };
    await route.fulfill({ response, json: body });
  });
}
/** The daemon's own retry of an outage, at its nth check of four. */
const retry = (attempt: number) => ({
  retry: {
    attempt,
    attempts: 4,
    since: "2026-10-28T10:00:00Z",
    next_at: "2026-10-28T10:02:00Z",
  },
});
/** The one status bell on screen, and its GitHub item once opened. */
const bell = (page: Page) =>
  page.locator('[data-testid="status-bell"]:visible');
const bellGitHub = (page: Page) =>
  page.locator('[data-testid="status-item"][data-key="github"]');
async function openConversation(page: Page) {
  await openWorkspacePage(page, "ordinary-dir");
  await startEmptyConversation(page);
  await page.getByTestId("message-input").fill("Pushaa haara");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
}
async function signIn(page: Page) {
  await page.request.get("/fixture/scenario?value=ready");
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.getByRole("link").and(page.locator('a[href*="code=42"]')).click();
  await expect(
    page.getByRole("button").and(page.getByTestId("account-menu-trigger")),
  ).toBeVisible();
}
/** The warning above the composer lines up with the composer's field. */
async function alignedWithComposer(page: Page) {
  const warning = page
    .getByTestId("notice-stack")
    .getByTestId(/^github-connection-(warning|progress)$/);
  const field = page.locator(".ah-conversation-frame .ah-composer .ah-cbox");
  const edges = (el: Element) => {
    const box = el.getBoundingClientRect();
    return [Math.round(box.left), Math.round(box.right)];
  };
  expect(await warning.evaluate(edges)).toEqual(await field.evaluate(edges));
}
// The repair leaves for GitHub; the case stops it there. A 204 cancels that
// navigation, where an aborted one commits an error page that can interrupt
// the case's next navigation.
async function holdGitHubStart(page: Page) {
  await page.route("**/auth/github/start?*", (route) =>
    route.fulfill({ status: 204 }),
  );
}
async function evidence(page: Page, name: string, selector: string) {
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const results = await new AxeBuilder({ page })
      .include(selector)
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(results.violations).toEqual([]);
    await page.screenshot({
      path: `test-results/evidence/github-connection-${name}-${theme}.png`,
    });
  }
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
}

test("@github-connection an expired login is said above the composer and app-wide, and the repair returns to the conversation", async ({
  page,
}) => {
  await nativeGitHub(page, "expired");
  await signIn(page);
  await openWorkspacePage(page, "ordinary-dir");
  const workspacePath = new URL(page.url()).pathname;
  // Without a conversation open, the bell says it in words; no strip.
  await expect(bell(page)).toHaveAttribute("data-tone", "danger");
  await expect(page.locator(".ah-warning-page")).toHaveCount(0);
  await bell(page).click();
  await expect(bellGitHub(page)).toHaveAttribute("data-state", "expired");
  await expect(
    bellGitHub(page).locator("[data-service-status]"),
  ).toHaveAttribute("data-service-status", "waiting");
  await expect(bellGitHub(page).getByTestId("status-github-fix")).toBeVisible();
  await evidence(page, "workspace", "[data-testid=status-panel]");
  await page.keyboard.press("Escape");

  await startEmptyConversation(page);
  await page.getByTestId("message-input").fill("Pushaa haara");
  await page
    .getByTestId("send")
    .and(page.locator('[data-mode="send"]'))
    .click();
  await expect(page).toHaveURL(/conversation=pi(?:%3A|:)/);
  const conversation = new URL(page.url()).searchParams.get("conversation");
  // In the conversation the same warning is above the composer, once.
  const notice = page
    .getByTestId("notice-stack")
    .getByTestId("github-connection-warning");
  await expect(notice).toHaveAttribute("data-state", "expired");
  await expect(notice).toHaveAttribute("data-service-status", "waiting");
  await expect(page.getByTestId("github-connection-warning")).toHaveCount(1);
  await alignedWithComposer(page);
  await evidence(page, "conversation", ".ah-notice-stack");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(notice.getByTestId("github-connection-fix")).toBeInViewport();
  // The composer stays on screen under the warning.
  await expect(page.getByTestId("message-input")).toBeInViewport();
  await alignedWithComposer(page);
  await evidence(page, "conversation-phone", ".ah-notice-stack");
  await page.setViewportSize({ width: 1280, height: 800 });

  // The repair is the gateway's explicit reconnect, back to this page.
  await holdGitHubStart(page);
  const started = page.waitForRequest(/\/auth\/github\/start\?/);
  await notice.getByTestId("github-connection-fix").click();
  const url = new URL((await started).url());
  expect(url.searchParams.get("return_to")).toBe(workspacePath);
  expect(url.searchParams.get("reconnect")).toBe("1");

  // GitHub sends the person back to the path; the connection works again.
  await nativeGitHub(page, "connected", "alice-gh");
  await page.goto(workspacePath);
  await expect
    .poll(() => new URL(page.url()).searchParams.get("conversation"))
    .toBe(conversation);
  const ok = page
    .getByTestId("notice-stack")
    .getByTestId("github-connection-ok");
  await expect(ok).toHaveAttribute("data-state", "reconnected");
  await expect(ok).toContainText("alice-gh");
  await expect(page.getByTestId("github-connection-warning")).toHaveCount(0);
  await evidence(page, "reconnected", ".ah-notice-stack");
});

test("@github-connection @workspace-source Uusi työtila says why the list is missing, without a second strip", async ({
  page,
}) => {
  await nativeGitHub(page, "disconnected");
  await page.route("**/api/v1/onboarding/github/repos", (route) =>
    route.fulfill({
      status: 409,
      json: {
        schema_version: 1,
        error: {
          code: "github_auth_unavailable",
          message: "Request could not be completed",
          retryable: false,
          correlation_id: "req_00000000",
        },
      },
    }),
  );
  await signIn(page);
  // Elsewhere the bell has it…
  await bell(page).click();
  await expect(bellGitHub(page)).toHaveAttribute("data-state", "disconnected");
  await page.keyboard.press("Escape");
  await page.goto("/workspaces/new");
  await expect(page.getByTestId("directory-name")).toBeVisible();
  await page.getByText("Kloonaa GitHubista", { exact: true }).click();
  // …and on the page that needs GitHub the finder says it instead.
  const place = page.getByTestId("github-place-warning");
  await expect(place).toHaveAttribute("data-state", "disconnected");
  await expect(place.getByTestId("github-place-fix")).toBeVisible();
  await expect(page.locator(".ah-warning-page")).toHaveCount(0);
  await evidence(page, "new-workspace", "[data-testid=github-place-warning]");

  // The gateway returns only to known paths; the page comes back anyway.
  await holdGitHubStart(page);
  const started = page.waitForRequest(/\/auth\/github\/start\?/);
  await place.getByTestId("github-place-fix").click();
  const returnTo = new URL((await started).url()).searchParams.get("return_to");
  expect(returnTo).toBe("/workspaces");
  await page.goto(returnTo as string);
  await expect(page).toHaveURL(/\/workspaces\/new\?source=github$/);
});

test("@github-connection a default repository typed by name is added unchecked while GitHub cannot be asked", async ({
  page,
}) => {
  await nativeGitHub(page, "expired");
  const refused = {
    status: 409,
    json: {
      schema_version: 1,
      error: {
        code: "github_auth_unavailable",
        message: "Request could not be completed",
        retryable: false,
        correlation_id: "req_00000000",
      },
    },
  };
  await page.route("**/api/v1/onboarding/github/repos", (route) =>
    route.fulfill(refused),
  );
  await page.route("**/api/v1/onboarding/github/repository?*", (route) =>
    route.fulfill(refused),
  );
  await signIn(page);
  await page.goto("/settings/onboarding");
  await page
    .getByRole("button")
    .and(page.getByTestId("onboarding-add-repository"))
    .click();
  const finder = page
    .getByRole("dialog")
    .and(page.getByTestId("onboarding-repository-finder"));
  await expect(finder.getByTestId("github-place-warning")).toHaveAttribute(
    "data-state",
    "expired",
  );
  await finder.getByTestId("repository-search").fill("example-org/handbook");
  const row = finder
    .getByRole("link")
    .and(finder.getByTestId("repository-unchecked-example-org/handbook"));
  await expect(row).toBeVisible();
  await evidence(page, "default-repository", "[role=dialog]");
  await row.click();
  // The gateway saves the name as typed; access is each newcomer's own.
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/v1/server/onboarding")).json())
          .repositories.defaults,
    )
    .toEqual(["example-org/handbook"]);
  await expect(row).toHaveAttribute("aria-current", "page");
});

test("@github-connection an outage is the host's own retry, then a warning with nothing to press", async ({
  page,
}) => {
  await nativeGitHub(page, "unreachable", undefined, retry(2));
  await signIn(page);
  // While the host is still trying, nothing holds yet: no bell.
  await expect(bell(page)).toHaveCount(0);
  await openConversation(page);
  // In the conversation the same line is above the composer, once.
  const notices = page.getByTestId("notice-stack");
  await expect(
    notices.getByTestId("github-connection-progress"),
  ).toHaveAttribute("data-state", "retrying");
  await expect(page.getByTestId("github-connection-progress")).toHaveCount(1);
  await alignedWithComposer(page);
  await evidence(page, "outage-retrying", ".ah-notice-stack");

  // The retry is over: a warning, with no repair, because the host does it.
  await nativeGitHub(page, "unreachable", undefined, retry(4));
  await page.reload();
  const warning = notices.getByTestId("github-connection-warning");
  await expect(warning).toHaveAttribute("data-state", "unreachable");
  await expect(warning).toHaveAttribute("data-service-status", "handling");
  await expect(page.getByTestId("github-connection-progress")).toHaveCount(0);
  await expect(page.getByTestId("github-connection-fix")).toHaveCount(0);
  // The bell has it too, quiet and with nothing to press.
  await bell(page).click();
  await expect(bellGitHub(page)).toHaveAttribute("data-state", "unreachable");
  await expect(
    bellGitHub(page).locator("[data-service-status]"),
  ).toHaveAttribute("data-service-status", "handling");
  await expect(bellGitHub(page).getByRole("button")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await alignedWithComposer(page);
  await evidence(page, "outage-warning", ".ah-notice-stack");

  // A first rejection is being verified: a line, not yet a repair.
  await nativeGitHub(page, "verifying");
  await page.reload();
  await expect(
    notices.getByTestId("github-connection-progress"),
  ).toHaveAttribute("data-state", "verifying");
  await expect(page.getByTestId("github-connection-warning")).toHaveCount(0);
});

test("@github-connection an organisation's restriction is said in its own repository's conversation, with where to ask", async ({
  page,
}) => {
  await nativeGitHub(
    page,
    "connected",
    "alice-gh",
    { restricted_orgs: [{ owner: "example-org", restriction: "oauth_app" }] },
    { workspace: "ordinary-dir", github_repo: "Example-Org/app" },
  );
  await signIn(page);
  // Other repositories still work: nothing app-wide.
  await expect(bell(page)).toHaveCount(0);
  await openConversation(page);
  const warning = page
    .getByTestId("notice-stack")
    .getByTestId("github-connection-warning");
  await expect(warning).toHaveAttribute("data-state", "org_oauth_app");
  // The approval is asked on GitHub, in a new tab, without a referrer.
  const fix = warning.getByTestId("github-connection-fix");
  await expect(fix).toHaveAttribute("href", /^https:\/\/github\.com\//);
  await expect(fix).toHaveAttribute("target", "_blank");
  await expect(fix).toHaveAttribute("rel", /noopener/);
  await alignedWithComposer(page);
  await evidence(page, "org-restricted", ".ah-notice-stack");

  // SAML needs a browser session and renewal of the app GitHub refused.
  await nativeGitHub(
    page,
    "connected",
    "alice-gh",
    { restricted_orgs: [{ owner: "example-org", restriction: "saml" }] },
    { workspace: "ordinary-dir", github_repo: "example-org/app" },
  );
  await page.reload();
  await expect(warning).toHaveAttribute("data-state", "org_saml");
  const conversation = page.url();
  await expect(warning.getByTestId("github-connection-fix")).toHaveCount(0);
  await expect(warning.getByTestId("github-renew")).toHaveCount(0);

  // Another organisation's repository is not told about it.
  await nativeGitHub(
    page,
    "connected",
    "alice-gh",
    { restricted_orgs: [{ owner: "example-org", restriction: "saml" }] },
    { workspace: "ordinary-dir", github_repo: "other-org/app" },
  );
  await page.goto(conversation);
  await expect(page.getByTestId("message-input")).toBeVisible();
  await expect(page.getByTestId("github-connection-warning")).toHaveCount(0);
});

for (const outcome of ["restricted", "found"] as const)
  test(`@github-connection site reconnect checks the exact repository (${outcome})`, async ({
    page,
    context,
  }) => {
    const repository = "example-org/handbook";
    const asked: (string | null)[] = [];
    let afterReconnect = false;
    await nativeGitHub(
      page,
      "connected",
      "fixture-user",
      {
        restricted_orgs: [
          {
            owner: "example-org",
            restriction: "saml",
            reconnect_repository: repository,
          },
        ],
      },
      { workspace: "ordinary-dir", github_repo: repository },
    );
    await page.route("**/api/v1/onboarding/github/repository?*", (route) => {
      asked.push(new URL(route.request().url()).searchParams.get("full_name"));
      return route.fulfill({
        json: {
          schema_version: 1,
          full_name: repository,
          ...(afterReconnect && outcome === "found"
            ? {
                state: "found",
                repository: {
                  full_name: repository,
                  private: true,
                  description: "Synthetic handbook",
                  html_url: `https://github.com/${repository}`,
                  pushed_at: "2026-10-01T10:00:00Z",
                  size_kib: 8,
                  default_branch: "main",
                  owner_type: "Organization",
                },
              }
            : {
                state: "restricted",
                restriction: "saml",
                site_reconnect: true,
              }),
        },
      });
    });
    await context.route("https://github.com/**", (route) =>
      route.fulfill({ body: "Synthetic organisation sign-in" }),
    );
    await signIn(page);
    await openConversation(page);
    const conversation = page.getByTestId("notice-stack");
    await expect(conversation.getByTestId("github-renew")).toBeVisible();
    await page.goto("/settings/code-hosts");
    await expect(page.getByTestId("github-renew")).toBeVisible();
    await page.goto("/workspaces/new?source=github");
    await page.getByTestId("repository-search").fill(repository);
    const lookup = page.getByTestId("repository-lookup");
    const renew = lookup.getByTestId("github-renew");
    await expect(renew).toBeVisible();
    await renew.click();
    const dialog = page
      .getByRole("dialog")
      .and(page.getByTestId("github-renew-dialog"));
    const signInLink = dialog.getByTestId("github-renew-sign-in");
    const next = dialog.getByTestId("github-renew-continue");
    await expect(next).toBeDisabled();
    await expect(signInLink).toHaveAttribute(
      "href",
      "https://github.com/orgs/example-org/sso",
    );
    for (const width of [390, 900]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(signInLink).toBeInViewport();
      await expect(next).toBeInViewport();
      if (process.env.OH_VISUAL_CAPTURE === "1" && outcome === "restricted") {
        await page.screenshot({
          path: `test-results/evidence/github-sso-${width}.png`,
        });
      }
    }
    const popup = context.waitForEvent("page");
    await signInLink.click();
    await (await popup).close();
    await expect(next).toBeEnabled();
    await holdGitHubStart(page);
    const started = page.waitForRequest(/\/auth\/github\/start\?/);
    await next.click();
    const request = new URL((await started).url());
    expect(request.searchParams.get("reconnect")).toBe("1");
    expect(request.searchParams.get("return_to")).toBe("/workspaces");
    afterReconnect = true;
    const before = asked.length;
    await page.goto("/workspaces");
    await expect(page).toHaveURL(/\/workspaces\/new\?source=github$/);
    await expect(dialog.getByTestId("github-renew-result")).toHaveAttribute(
      "data-state",
      outcome,
    );
    expect(
      asked.length > before && asked.every((name) => name === repository),
    ).toBe(true);
    await expect(page.getByTestId("repository-search")).toHaveValue(repository);
    await expect(page.getByTestId("github-connection-ok")).toHaveCount(0);
  });

for (const outcome of [
  "found",
  "restricted",
  "expired",
  "abandoned",
  "restart",
] as const)
  test(`@github-cli-renew keeps the device code and checks the exact repository (${outcome})`, async ({
    page,
    context,
  }) => {
    const repository = "example-org/handbook";
    const attempt_id = "20270101T100000.000000001";
    const attempt = {
      schema_version: 1,
      provider: "github",
      relogin: true,
      attempt_id,
      repository,
    };
    const code = "ABCD-1234";
    let state: "device_code" | "completed" | "failed" | "none" = "none";
    let lookedUp = 0;
    let started = 0;
    let cancelled = 0;
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await nativeGitHub(page, "connected", "fixture-user");
    await page.route("**/api/v1/onboarding/github/repository?*", (route) => {
      expect(new URL(route.request().url()).searchParams.get("full_name")).toBe(
        repository,
      );
      lookedUp++;
      return route.fulfill({
        json: {
          schema_version: 1,
          full_name: repository,
          ...(state === "completed" && outcome === "found"
            ? {
                state: "found",
                repository: {
                  full_name: repository,
                  private: true,
                  description: "Synthetic handbook",
                  html_url: `https://github.com/${repository}`,
                  pushed_at: null,
                  size_kib: 8,
                  default_branch: "main",
                  owner_type: "Organization",
                },
              }
            : { state: "restricted", restriction: "saml", cli_renew: true }),
        },
      });
    });
    await page.route(
      /\/api\/v1\/integrations\/login(?:\?provider=github)?$/,
      (route) => {
        const request = route.request();
        if (request.method() === "POST") {
          expect(request.postDataJSON()).toEqual({
            action: "start",
            provider: "github",
            repository,
          });
          started++;
          state = "device_code";
        } else if (request.method() === "DELETE") {
          expect(request.postDataJSON()).toEqual({
            action: "cancel",
            attempt_id,
          });
          cancelled++;
          return route.fulfill({
            json: { ...attempt, state: "failed", failure: "cancelled" },
          });
        }
        return route.fulfill({
          json:
            state === "none"
              ? { schema_version: 1, state }
              : {
                  ...attempt,
                  state,
                  ...(state === "device_code"
                    ? {
                        user_code: code,
                        verification_uri: "https://github.com/login/device",
                        expires_at: "2027-01-01T10:15:00Z",
                      }
                    : {}),
                  ...(state === "failed" ? { failure: "expired" } : {}),
                },
        });
      },
    );
    await context.route("https://github.com/**", (route) =>
      route.fulfill({ body: "Synthetic GitHub sign-in" }),
    );
    await signIn(page);
    await page.goto("/workspaces/new?source=github");
    const search = page.getByTestId("repository-search");
    await search.fill(repository);
    const renew = page
      .getByTestId("repository-lookup")
      .getByTestId("github-renew");
    await expect(renew).toHaveText("Palauta pääsy GitHubiin");
    await renew.click();
    const dialog = page.getByTestId("github-renew-dialog");
    await expect(dialog.getByRole("heading")).toHaveText(
      "Palauta pääsy GitHubiin",
    );
    const next = dialog.getByTestId("github-renew-continue");
    await expect(next).toBeDisabled();
    expect(started).toBe(0);
    const org = context.waitForEvent("page");
    await dialog.getByTestId("github-renew-sign-in").click();
    await (await org).close();
    await next.click();
    await expect(dialog.getByTestId("github-renew-code")).toHaveText(code);
    expect(started).toBe(1);
    const open = dialog.getByTestId("github-renew-device");
    await expect(open).toHaveAttribute(
      "href",
      "https://github.com/login/device",
    );
    if (outcome === "found") {
      for (const width of [900, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await expect(open).toBeInViewport();
        await expect(dialog.getByTestId("github-renew-copy")).toBeInViewport();
        if (process.env.OH_VISUAL_CAPTURE === "1") {
          await page.screenshot({
            path: `test-results/evidence/github-cli-${width}.png`,
          });
        }
      }
      await dialog.getByTestId("github-renew-copy").click();
      await expect(dialog.getByText("Koodi kopioitu.")).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        code,
      );
    }
    const device = context.waitForEvent("page");
    await open.click();
    await (await device).close();
    await expect(dialog.getByTestId("github-renew-code")).toHaveText(code);
    const before = lookedUp;
    if (outcome === "abandoned") {
      await dialog.getByRole("button", { name: "Peruuta" }).click();
      await expect(dialog).toHaveCount(0);
      await expect.poll(() => cancelled).toBe(1);
    } else if (outcome === "expired" || outcome === "restart") {
      state = outcome === "expired" ? "failed" : "none";
      await expect(dialog.getByTestId("github-renew-failure")).toHaveAttribute(
        "data-reason",
        outcome === "expired" ? "expired" : "unknown",
      );
      expect(lookedUp).toBe(before);
    } else {
      state = "completed";
      await expect(dialog.getByTestId("github-renew-result")).toHaveAttribute(
        "data-state",
        outcome,
      );
      expect(lookedUp).toBeGreaterThan(before);
      await expect(search).toHaveValue(repository);
      if (outcome === "found") await expect(renew).toHaveCount(0);
    }
  });

test("@github-connection a repository its organisation keeps out says why instead of not found", async ({
  page,
}) => {
  await page.route("**/api/v1/onboarding/github/repository?*", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        full_name: "example-org/handbook",
        state: "restricted",
        restriction: "oauth_app",
      },
    }),
  );
  await signIn(page);
  await page.goto("/workspaces/new");
  await page.getByTestId("repository-search").fill("example-org/handbook");
  await expect(page.getByTestId("repo-lookup")).toHaveAttribute(
    "data-state",
    "restricted",
  );
});
