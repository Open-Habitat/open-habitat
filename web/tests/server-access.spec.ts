import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { spacing } from "./control-spacing";
import { expect, type Page, test } from "./worker-host";

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1280, height: 900 },
});

// The synthetic broker: Alice (42) is site.json's administrator, Bob (43) a
// runtime entry who has joined, Carol (44) a GitHub account with no
// admission. /fixture/access delays broker writes so the wait shows.

async function signIn(page: Page, who: 0 | 1) {
  await page.goto("/settings");
  await page
    .getByRole("button")
    .and(page.getByTestId("github-sign-in"))
    .click();
  await page.getByRole("link").nth(who).click();
  await expect(page).not.toHaveURL(/fixture\/provider/);
}

/** Opens a person's row in place; its details and actions show under it. */
async function openRow(page: Page, id: string) {
  const head = page
    .getByRole("button")
    .and(page.getByTestId(`access-open-${id}`));
  if ((await head.getAttribute("aria-expanded")) !== "true") await head.click();
  await expect(head).toHaveAttribute("aria-expanded", "true");
}

/** Presses a row's action, opening the row first. */
async function press(page: Page, id: string, action: string) {
  await openRow(page, id);
  await page
    .getByRole("button")
    .and(page.getByTestId(`access-${action}-${id}`))
    .click();
}

test("@server-access an administrator adds, removes and restores a person; removal ends their session", async ({
  page,
  browser,
}) => {
  const bobContext = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  const bob = await bobContext.newPage();
  await signIn(bob, 1);
  expect((await bob.request.get("/api/v1/server")).status()).toBe(200);

  await signIn(page, 0);
  await page.goto("/settings/users");
  const row = (id: string) => page.getByTestId(`access-row-${id}`);
  await expect(row("43")).toHaveAttribute("data-state", "joined");
  // Root's administrator has no remove action and no role control here;
  // the opened row says where their access comes from.
  await openRow(page, "42");
  await expect(page.getByTestId("access-actions-42")).toHaveCount(0);
  await expect(page.getByTestId("access-note-42")).toBeVisible();
  // The broker keeps no login for root's entry; the gateway names it from
  // GitHub, so the label is the login and not the numeric id.
  await expect(page.getByTestId("access-login-42")).toContainText("alice");
  await expect(page.getByTestId("access-login-42")).not.toHaveAttribute(
    "data-unnamed",
  );
  await expect(page.getByTestId("account-role-toggle")).toHaveCount(0);

  expect((await page.request.get("/fixture/access?delay=600")).status()).toBe(
    204,
  );

  // Add several at once: each login is checked on GitHub on its own, and
  // only Carol, a person with no admission yet, goes to the broker by
  // numeric id.
  await page
    .getByTestId("access-login-input")
    .fill("@Carol, bob\nexample-org nobody-here");
  await page.getByRole("button").and(page.getByTestId("access-add")).click();
  const item = (login: string) =>
    page.locator(`[data-testid=access-batch-item][data-login="${login}"]`);
  await expect(item("Carol")).toHaveAttribute("data-kind", "found");
  await expect(item("bob")).toHaveAttribute("data-kind", "duplicate");
  await expect(item("example-org")).toHaveAttribute("data-kind", "problem");
  await expect(item("example-org")).toContainText("henkilön GitHub-tili");
  await expect(item("nobody-here")).toHaveAttribute("data-kind", "problem");
  await expect(page.getByTestId("access-add")).toHaveText("Salli 1");
  await page.getByRole("button").and(page.getByTestId("access-add")).click();
  await expect(row("44")).toHaveAttribute("data-pending", "add");
  await expect(row("44")).not.toHaveAttribute("data-pending", /./);
  await expect(row("44")).toHaveAttribute("data-state", "allowed");
  await expect(item("Carol")).toHaveAttribute("data-kind", "added");

  // A duplicate is reported under the field.
  await page.getByTestId("access-login-input").fill("bob");
  await page.getByRole("button").and(page.getByTestId("access-add")).click();
  await expect(page.getByTestId("access-check")).toHaveAttribute(
    "data-kind",
    "duplicate",
  );

  // Remove Bob's access, the dialog's default: the row waits, then stays
  // as withdrawn, and his browser session is gone.
  await press(page, "43", "remove");
  await expect(
    page.getByTestId("access-remove-dialog").locator('input[value="access"]'),
  ).toBeChecked();
  await page
    .getByRole("dialog")
    .getByRole("button")
    .and(page.getByTestId("access-remove-confirm"))
    .click();
  await expect(row("43")).toHaveAttribute("data-pending", "remove");
  await expect(row("43")).toHaveAttribute("data-state", "withdrawn");
  await expect(row("43")).not.toHaveAttribute("data-pending", /./);
  expect((await bob.request.get("/api/v1/server")).status()).toBe(401);

  // Restore Bob: he signs in to the same account again.
  await press(page, "43", "restore");
  await expect(row("43")).toHaveAttribute("data-pending", "restore");
  await expect(row("43")).toHaveAttribute("data-state", "joined");
  await signIn(bob, 1);
  expect((await bob.request.get("/api/v1/server")).status()).toBe(200);

  // The list after a reload agrees with what the replies showed.
  await page.reload();
  await expect(row("43")).toHaveAttribute("data-state", "joined");
  await expect(row("44")).toHaveAttribute("data-state", "allowed");
  await bobContext.close();
});

test("@server-access @a11y a lost broker reply leaves the row uncertain until refreshed; open mode locks the list", async ({
  page,
}) => {
  await signIn(page, 0);
  await page.goto("/settings/users");
  const row = page.getByTestId("access-row-43");
  await expect(row).toHaveAttribute("data-state", "joined");
  expect(
    (
      await new AxeBuilder({ page })
        .include("[data-testid=server-access]")
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(row).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 900 });
  expect((await page.request.get("/fixture/access?lose=1")).status()).toBe(204);
  await press(page, "43", "remove");
  await page
    .getByRole("dialog")
    .getByRole("button")
    .and(page.getByTestId("access-remove-confirm"))
    .click();
  await expect(row).toHaveAttribute("data-pending", "uncertain");
  await page
    .getByRole("button")
    .and(page.getByTestId("access-refresh-43"))
    .click();
  // The broker committed it; the reply was only lost.
  await expect(row).toHaveAttribute("data-state", "withdrawn");
  await expect(row).not.toHaveAttribute("data-pending", /./);

  expect((await page.request.get("/fixture/access?mode=any")).status()).toBe(
    204,
  );
  await page.reload();
  await expect(page.getByTestId("access-open")).toBeVisible();
  await expect(page.getByTestId("access-login-input")).toHaveCount(0);
  await openRow(page, "43");
  await expect(page.getByTestId("access-restore-43")).toBeDisabled();
});

test("@server-access an administrator names a person before their first sign-in; the role binds then and is revocable", async ({
  page,
  browser,
}) => {
  // Bob is admitted but has never signed in: no binding exists yet.
  expect((await page.request.get("/fixture/access?unbound=43")).status()).toBe(
    204,
  );
  await signIn(page, 0);
  await page.goto("/settings/users");
  const row = page.getByTestId("access-row-43");
  const role = {
    click: () => press(page, "43", "role"),
  };
  const name = async () => {
    await role.click();
    await page
      .getByRole("dialog")
      .getByRole("button")
      .and(page.getByTestId("access-grant-confirm"))
      .click();
  };
  await expect(row).toHaveAttribute("data-state", "allowed");
  await name();
  await expect(row).toHaveAttribute("data-admin", "pending");
  await page.reload();
  await expect(row).toHaveAttribute("data-admin", "pending");
  // Revocable while it waits.
  await role.click();
  await expect(row).not.toHaveAttribute("data-admin", /./);
  await page.reload();
  await expect(row).not.toHaveAttribute("data-admin", /./);
  await name();
  await expect(row).toHaveAttribute("data-admin", "pending");

  // Bob's first sign-in creates his binding and he is administrator from
  // its first request.
  const bobContext = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  const bob = await bobContext.newPage();
  await signIn(bob, 1);
  const server = async () =>
    (await (await bob.request.get("/api/v1/server")).json()).administrator;
  expect(await server()).toBe(true);
  expect(
    (await bob.request.get("/api/v1/server/administration")).status(),
  ).toBe(200);
  await page.reload();
  await expect(row).toHaveAttribute("data-state", "joined");
  await expect(row).toHaveAttribute("data-admin", "granted");

  // Revoking a granted designation ends the role at once.
  await role.click();
  await expect(row).not.toHaveAttribute("data-admin", /./);
  expect(await server()).toBe(false);
  expect(
    (await bob.request.get("/api/v1/server/administration")).status(),
  ).toBe(403);
  await bobContext.close();
});

test("@declared-team a declared team is visible but cannot be detached or supplemented with runtime admission off", async ({
  page,
}) => {
  await signIn(page, 0);
  await page.route("**/api/v1/server/access", async (route) => {
    const response = await route.fetch();
    const access = await response.json();
    await route.fulfill({
      response,
      json: {
        ...access,
        runtime_admission: false,
        teams: [
          {
            org_id: "700",
            org: "example-org",
            slug: "operators",
            pinned: true,
            operator_owned: true,
          },
        ],
      },
    });
  });
  await page.goto("/settings/users");
  const team = page.getByTestId("access-team-700-operators");
  await expect(team).toContainText("example-org/operators");
  await expect(team).toContainText("palvelimen asetukset");
  await expect(team.getByRole("button")).toHaveCount(0);
  await expect(page.getByTestId("access-login-input")).toBeDisabled();
});

test("@server-access @a11y a team is added in the same field, rows show their reasons, and a leaver is raised as a notice", async ({
  page,
}) => {
  expect((await page.request.get("/fixture/access?leaver=44")).status()).toBe(
    204,
  );
  await signIn(page, 0);
  await page.goto("/settings/users");
  // Carol's latest sign-in found her gone from the team: a notice above the
  // list, and her row's chip says so; Bob's says he is allowed one by one.
  const notice = page.getByTestId("access-leaver-44");
  await expect(notice).toContainText("@carol");
  await expect(notice).toContainText("example-org/habitat");
  await openRow(page, "43");
  await expect(page.getByTestId("access-reasons-43")).toContainText(
    "henkilönä",
  );
  await openRow(page, "44");
  await expect(page.getByTestId("access-reasons-44")).toContainText(
    "example-org/habitat – lähti",
  );
  await expect(page.getByTestId("access-row-44")).toHaveAttribute(
    "data-state",
    "withdrawn",
  );
  expect(
    (
      await new AxeBuilder({ page })
        .include("[data-testid=server-access]")
        .analyze()
    ).violations,
  ).toEqual([]);

  // A team goes in the same field: checked first, then added on its own.
  await page.getByTestId("access-login-input").fill("example-org/Ops");
  await page.getByRole("button").and(page.getByTestId("access-add")).click();
  await expect(page.getByTestId("access-team-found")).toContainText(
    "example-org/ops",
  );
  await expect(page.getByTestId("access-add")).toHaveText("Lisää tiimi");
  await page.getByRole("button").and(page.getByTestId("access-add")).click();
  const ops = page.getByTestId("access-team-61230001-ops");
  await expect(ops).toContainText("Kukaan tiimin jäsen ei ole vielä");
  await expect(page.getByTestId("access-login-input")).toHaveValue("");

  // Dismissing the notice forgets the leaver; the account is not touched.
  await page
    .getByRole("button")
    .and(page.getByTestId("access-leaver-dismiss-44"))
    .click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByTestId("access-row-44")).toHaveCount(0);

  // Detaching asks first and says what ends.
  await page
    .getByRole("button")
    .and(page.getByTestId("access-detach-61230001-ops"))
    .click();
  await expect(page.getByTestId("access-detach-dialog")).toContainText(
    "seuraavalla kirjautumisellaan",
  );
  await page
    .getByRole("dialog")
    .getByRole("button")
    .and(page.getByTestId("access-detach-confirm"))
    .click();
  await expect(ops).toHaveCount(0);
});

test("@server-access an administrator removes a person: grace period, undo, then removal now; Levytila counts them by use", async ({
  page,
  browser,
}) => {
  const bobContext = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
  });
  const bob = await bobContext.newPage();
  await signIn(bob, 1);
  expect((await bob.request.get("/api/v1/server")).status()).toBe(200);

  await signIn(page, 0);
  await page.goto("/settings/users");
  const row = (id: string) => page.getByTestId(`access-row-${id}`);
  await expect(row("43")).toHaveAttribute("data-state", "joined");
  // Root's administrator, and so the signed-in one here, has no removal.
  await openRow(page, "42");
  await expect(page.getByTestId("access-remove-42")).toHaveCount(0);

  // One Poista… asks what goes; the whole person needs the typed login.
  await press(page, "43", "remove");
  const dialog = page.getByTestId("access-remove-dialog");
  const confirm = dialog
    .getByRole("button")
    .and(page.getByTestId("access-remove-confirm"));
  await expect(confirm).toBeEnabled();
  await dialog.locator('input[value="person"]').check({ force: true });
  await expect(dialog).toHaveAttribute("data-what", "person");
  await expect(confirm).toBeDisabled();
  await dialog.getByTestId("access-remove-person-login").fill("@BOB");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(row("43")).toHaveAttribute("data-state", "withdrawn");
  await expect(page.getByTestId("access-state-43")).toContainText("Poistetaan");
  await expect(page.getByTestId("access-cancel-removal-43")).toBeVisible();
  expect((await bob.request.get("/api/v1/server")).status()).toBe(401);

  // Levytila: the row says when, and its limit no longer counts.
  await page.goto("/settings/disk");
  await expect(page.getByTestId("storage-removal-bob")).toContainText(
    "Poistetaan",
  );
  await expect(page.getByTestId("storage-limit-bob-input")).toHaveCount(0);

  // Undo leaves access withdrawn and offers removal again.
  await page.goto("/settings/users");
  await press(page, "43", "cancel-removal");
  await expect(page.getByTestId("access-restore-43")).toBeVisible();
  await expect(page.getByTestId("access-state-43")).not.toContainText(
    "Poistetaan",
  );

  // Removal now; with access already gone only the person is left to
  // remove, so nothing is asked. When the broker has deleted the data, the
  // row is gone.
  await press(page, "43", "remove");
  await expect(dialog).toHaveAttribute("data-what", "person");
  await expect(dialog.getByTestId("access-remove-what")).toHaveCount(0);
  await dialog.locator('input[value="now"]').check({ force: true });
  await dialog.getByTestId("access-remove-person-login").fill("bob");
  await confirm.click();
  await expect(page.getByTestId("access-state-43")).toContainText("Poistetaan");
  expect((await page.request.get("/fixture/access?complete=43")).status()).toBe(
    204,
  );
  await page.reload();
  await expect(row("42")).toBeVisible();
  await expect(row("43")).toHaveCount(0);
  await bobContext.close();
});

test("@server-access a batch lookup outage fills its row", async ({ page }) => {
  await signIn(page, 0);
  await page.goto("/settings/users");
  await page.route("**/api/v1/server/access/lookup", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "github_lookup_unavailable", message: "failed" },
      }),
    }),
  );
  await page.getByTestId("access-login-input").fill("@nobody-one, @nobody-two");
  await page.getByRole("button").and(page.getByTestId("access-add")).click();
  const item = page.locator(
    '[data-testid=access-batch-item][data-login="nobody-one"]',
  );
  await expect(item).toHaveAttribute("data-kind", "problem");
  const failure = item.locator(".ah-service-failure");
  await expect(failure).toBeVisible();
  expect(
    await failure.evaluate((el) => {
      const parent = el.parentElement;
      return (
        !!parent &&
        Math.abs(
          el.getBoundingClientRect().width -
            parent.getBoundingClientRect().width,
        ) <= 1
      );
    }),
  ).toBe(true);
});

/** The closed list on a page: every row equally low, the operator's own row
 * with its login above its state line and nothing overlapping, no sideways
 * scroll; then one opened row's actions spaced and the page accessible. */
async function checkList(page: Page, what: string) {
  await expect(page.getByTestId("access-row-43")).toBeVisible();
  const heights = await page
    .locator('[data-testid^="access-open-"]')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(heights.length, what).toBeGreaterThan(1);
  expect(Math.max(...heights) - Math.min(...heights), what).toBeLessThan(1);
  const login = await page.getByTestId("access-login-42").boundingBox();
  const state = await page.getByTestId("access-state-42").boundingBox();
  const own = await page.getByTestId("access-row-42").boundingBox();
  if (!login || !state || !own)
    throw new Error(`${what}: own row not laid out`);
  expect(login.y + login.height, what).toBeLessThanOrEqual(state.y + 0.5);
  expect(state.x + state.width, what).toBeLessThanOrEqual(own.x + own.width);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
    what,
  ).toBeLessThanOrEqual(0);
  // The own row opens to its details and the note instead of actions.
  await openRow(page, "42");
  await expect(page.getByTestId("access-details-42")).toBeVisible();
  await expect(page.getByTestId("access-note-42")).toBeVisible();
  await openRow(page, "43");
  await expect(page.getByTestId("access-body-42")).toHaveCount(0);
  await expect(page.getByTestId("access-details-43")).toBeVisible();
  await spacing(page.getByTestId("access-actions-43"), what);
  expect(
    (
      await new AxeBuilder({ page })
        .include("[data-testid=server-access]")
        .analyze()
    ).violations,
    what,
  ).toEqual([]);
  // The removal dialog fits the page.
  await page
    .getByRole("button")
    .and(page.getByTestId("access-remove-43"))
    .click();
  const dialog = page
    .getByRole("dialog")
    .and(page.getByTestId("access-remove-dialog"));
  await expect(dialog.locator('input[value="access"]')).toBeChecked();
  const box = await dialog.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  if (!box) throw new Error(`${what}: dialog not laid out`);
  expect(box.x, what).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, what).toBeLessThanOrEqual(width);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
}

test("@server-access @a11y the list is one low row per person on a desktop and a phone, light and dark, in Finnish and English", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await signIn(page, 0);
  await page.goto("/settings/users");
  await checkList(page, "desktop, light, Finnish");

  const context = await browser.newContext({
    baseURL: hostOrigin,
    ignoreHTTPSErrors: true,
    locale: "en-US",
    colorScheme: "dark",
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const phone = await context.newPage();
  await signIn(phone, 0);
  await phone.goto("/settings/users");
  await expect(phone.locator("html")).toHaveAttribute("lang", /^en/);
  await checkList(phone, "phone, dark, English");
  await context.close();
});
