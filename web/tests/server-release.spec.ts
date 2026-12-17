import AxeBuilder from "@axe-core/playwright";
import { hostOrigin } from "../test-ports.mjs";
import { expect, type Page, test } from "./worker-host";

const path = "**/api/v1/server/release";
const bell = (page: Page) =>
  page.locator('[data-testid="status-bell"]:visible');
const notice = (page: Page) => page.locator('[data-notice="server-release"]');
const row = (page: Page) => page.getByTestId("server-release-row");
const switchChoice = (page: Page, on: boolean) =>
  page
    .getByTestId("experimental-server-update-bell-choice")
    .getByTestId(on ? "segment-on" : "segment-off");

const published = "2026-12-13T10:00:00Z";
const checked = "2026-12-14T14:00:00Z";
function newer(tag: string) {
  return {
    schema_version: 1,
    status: "newer",
    checked_at: checked,
    release: { tag, published_at: published, prerelease: true },
  };
}

test.use({
  baseURL: hostOrigin,
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
  timezoneId: "Europe/Helsinki",
  reducedMotion: "reduce",
});

async function signIn(page: Page, admin = { value: true }) {
  await page.route("**/api/v1/server", (route) =>
    route.fulfill({
      json: {
        schema_version: 1,
        administrator: admin.value,
        name: "Example",
        version: "9.8.3",
      },
    }),
  );
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page.locator('a[href*="code=42"]').click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function preferences(page: Page, data: object) {
  const { csrf } = await (await page.request.get("/auth/session")).json();
  expect(
    (
      await page.request.put("/api/v1/account/preferences", {
        data,
        headers: {
          Origin: new URL(page.url()).origin,
          "X-Agent-Host-CSRF": csrf,
        },
      })
    ).ok(),
  ).toBe(true);
}

async function checkFits(page: Page, id: string) {
  const box = await page.getByTestId(id).boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .include(`[data-testid="${id}"]`)
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
}

test("@server-release the opt-in bell preserves a draft, wakes tomorrow, and hides one release", async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date(checked));
  let releaseReads = 0;
  let tag = "v9.8.4-rc.2";
  await page.route(path, (route) => {
    ++releaseReads;
    return route.fulfill({ json: newer(tag) });
  });
  await signIn(page);
  await preferences(page, { language: "fi" });
  await page.goto("/settings/experimental");
  await expect(switchChoice(page, false)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(releaseReads).toBe(0);
  await switchChoice(page, true).click();
  await expect(switchChoice(page, true)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect.poll(() => releaseReads).toBe(1);

  await page.goto("/workspaces");
  await page
    .getByRole("navigation")
    .getByTestId("workspace-ordinary-dir")
    .click();
  await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
  const draft = page.getByTestId("message-input");
  await draft.fill("Työn alla oleva luonnos.");
  const before = page.url();
  await bell(page).click();
  await expect(notice(page)).toContainText(tag);
  await expect(notice(page)).toContainText("Esijulkaisu");
  await checkFits(page, "status-panel");
  await page.screenshot({ path: testInfo.outputPath("kello-fi-desktop.png") });
  await page.getByTestId("server-release-details").click();
  const dialog = page.getByTestId("server-release-dialog");
  await expect(dialog).toContainText("lähtöversiota ei ole varmistettu");
  await expect(dialog.getByRole("link").first()).toHaveAttribute(
    "href",
    `https://github.com/Open-Habitat/open-habitat/releases/tag/${tag}`,
  );
  await page.getByTestId("server-release-prepare").click();
  await expect(dialog).toContainText("erillisellä ylläpitoyhteydellä");
  await expect(dialog.getByRole("link")).toHaveAttribute(
    "href",
    `https://github.com/Open-Habitat/open-habitat/blob/${tag}/docs/operations.md#named-release-upgrade`,
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(before);
  await expect(draft).toHaveValue("Työn alla oleva luonnos.");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(bell(page)).toHaveCount(1);
  await bell(page).click();
  await checkFits(page, "status-panel");
  await page.screenshot({ path: testInfo.outputPath("kello-fi-phone.png") });
  await page.getByTestId("server-release-snooze").click();
  await expect(notice(page)).toHaveCount(0);
  await page.reload();
  await expect(draft).toHaveValue("Työn alla oleva luonnos.");
  await page.goto("/settings/server");
  await expect(row(page)).toContainText("Muistutus tässä selaimessa");
  const afterReload = releaseReads;
  await page.clock.setFixedTime(new Date("2026-12-14T22:01:00Z")); // tomorrow in the browser's timezone
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(() => releaseReads).toBe(afterReload + 1);
  await expect(row(page)).not.toContainText("Muistutus tässä selaimessa");
  await page.getByTestId("server-release-admin-details").click();
  await checkFits(page, "server-release-dialog");
  await page.screenshot({
    path: testInfo.outputPath("release-details-fi-phone.png"),
  });
  const hide = dialog.getByTestId("server-release-dismiss");
  await hide.click();
  await expect(dialog.getByRole("status")).toContainText("piilotettu");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(row(page)).toContainText("piilotettu");
  await page.getByTestId("server-release-restore").click();
  await expect(row(page)).not.toContainText("piilotettu");
  await page.getByTestId("server-release-admin-details").click();
  await hide.focus();
  await expect(hide).toBeFocused();
  // Capture the removal itself, before the focus trap can recover on the next
  // frame. Escape can arrive while focus is temporarily outside the dialog.
  const removal = await dialog.evaluateHandle((element) => ({
    focus: new Promise<{ inside: boolean; active?: string }>((resolve) => {
      const hideButton = element.querySelector(
        '[data-testid="server-release-dismiss"]',
      );
      const observer = new MutationObserver(() => {
        if (hideButton?.isConnected) return;
        observer.disconnect();
        const active = element.ownerDocument.activeElement;
        resolve({ inside: element.contains(active), active: active?.tagName });
      });
      observer.observe(element, { childList: true, subtree: true });
    }),
  }));
  await page.keyboard.press("Enter");
  await expect(hide).toHaveCount(0);
  await expect(dialog.getByRole("status")).toContainText("piilotettu");
  const focusAtRemoval = await removal.evaluate(({ focus }) => focus);
  await removal.dispose();
  expect(
    focusAtRemoval.inside,
    `Focus when Hide was removed: ${focusAtRemoval.active}`,
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  tag = "v9.9.0";
  await page.getByTestId("server-release-retry").click();
  await expect(row(page)).toContainText(tag);
  await expect(row(page)).not.toContainText("piilotettu");
  await page.goto("/settings/experimental");
  await switchChoice(page, false).click();
  await expect(switchChoice(page, false)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const afterOff = releaseReads;
  const administration = page.waitForResponse(
    "**/api/v1/server/administration",
  );
  await page.goto("/settings/server");
  await administration;
  await expect(row(page)).toHaveCount(0);
  expect(releaseReads).toBe(afterOff);
});

test("@server-release a non-administrator with a saved switch makes no check", async ({
  page,
}) => {
  let reads = 0;
  await page.route(path, (route) => {
    ++reads;
    return route.fulfill({ json: newer("v9.8.4") });
  });
  await signIn(page, { value: false });
  await preferences(page, { experimental: { "server-update-bell": true } });
  await page.goto("/settings/experimental");
  await expect(
    page.getByTestId("experimental-conversation-handoff"),
  ).toBeVisible();
  await expect(page.getByTestId("experimental-server-update-bell")).toHaveCount(
    0,
  );
  expect(reads).toBe(0);
});

test("@server-release the English administration row handles unknown, offline, current, bad schema, and removal", async ({
  page,
}, testInfo) => {
  const admin = { value: true };
  let reply: object = { schema_version: 1, status: "unknown_version" };
  let offline = false;
  await page.route(path, (route) =>
    offline
      ? route.abort("internetdisconnected")
      : route.fulfill({ json: reply }),
  );
  await signIn(page, admin);
  await preferences(page, { experimental: { "server-update-bell": true } });
  await preferences(page, { language: "en" });
  await page.goto("/settings/server");
  const retry = page.getByTestId("server-release-retry");
  const failure = row(page).locator('[data-service-status="info"]');
  await expect(failure).toContainText("could not be compared");
  offline = true;
  await retry.click();
  await expect(failure).toContainText("Could not check releases");
  await expect(retry).toBeEnabled();
  offline = false;
  reply = { schema_version: 1, status: "no_newer", checked_at: checked };
  await retry.click();
  await expect(row(page)).toContainText("found no release newer");
  await expect(failure).toHaveCount(0);
  await expect(row(page)).toContainText("Checked");
  reply = { ...newer("v9.9.0"), notes_url: "https://example.invalid/" };
  await retry.click();
  await expect(row(page)).toContainText("Could not check releases");
  await expect(page.getByTestId("server-release-admin-details")).toHaveCount(0);
  reply = newer("v9.9.0");
  await retry.click();
  await expect(row(page)).toContainText("v9.9.0");
  await page.getByTestId("server-release-admin-details").click();
  await checkFits(page, "server-release-dialog");
  await page.screenshot({
    path: testInfo.outputPath("release-details-en-desktop.png"),
  });
  const dialog = page.getByTestId("server-release-dialog");
  const prepare = dialog.getByTestId("server-release-prepare");
  const askNotice = dialog.getByTestId("server-release-ask-notice");
  const askUnreachable = dialog.getByTestId("server-release-ask-unreachable");
  const noticeAnswer = dialog.getByTestId("server-release-answer-notice");
  const unreachableAnswer = dialog.getByTestId(
    "server-release-answer-unreachable",
  );
  await prepare.click();
  await expect(noticeAnswer).toHaveCount(0);
  await expect(unreachableAnswer).toHaveCount(0);
  await askNotice.focus();
  await page.keyboard.press("Enter");
  await expect(askNotice).toBeFocused();
  await expect(askNotice).toHaveAttribute("aria-pressed", "true");
  await expect(noticeAnswer).toBeVisible();
  await askUnreachable.click();
  await expect(askNotice).toHaveAttribute("aria-pressed", "false");
  await expect(askUnreachable).toHaveAttribute("aria-pressed", "true");
  await expect(unreachableAnswer).toBeVisible();
  await expect(noticeAnswer).toHaveCount(0);
  await dialog.getByTestId("server-release-advice-back").click();
  await expect(dialog.getByRole("link")).toHaveAttribute(
    "href",
    "https://github.com/Open-Habitat/open-habitat/releases/tag/v9.9.0",
  );
  await prepare.click();
  await expect(unreachableAnswer).toHaveCount(0);
  await page.keyboard.press("Escape");
  admin.value = false;
  await page.goto("/workspaces");
  await page.goto("/settings/experimental");
  await expect(
    page.getByTestId("experimental-conversation-handoff"),
  ).toBeVisible();
  await expect(page.getByTestId("experimental-server-update-bell")).toHaveCount(
    0,
  );
});

for (const { width, language, title } of [
  { width: 1440, language: "en", title: "Notifications" },
  { width: 390, language: "fi", title: "Ilmoitukset" },
]) {
  test(`@server-release the bell explains its notice at ${width} in ${language}`, async ({
    page,
  }, testInfo) => {
    await page.route(path, (route) =>
      route.fulfill({ json: newer("v9.8.4-rc.2") }),
    );
    await signIn(page);
    await preferences(page, { experimental: { "server-update-bell": true } });
    await preferences(page, { experimental: { "explain-mode": true } });
    await preferences(page, { language });
    await page.reload();
    await page.setViewportSize({ width, height: 900 });
    if (width === 390) await page.getByTestId("navigation-open").click();
    await page.getByTestId("account-menu-trigger").click();
    await page.getByTestId("menu-explain").click();
    await expect(page.getByTestId("explain-bar")).toBeVisible();
    const closeNavigation = page.locator(".ah-mobile-close");
    if (width === 390 && (await closeNavigation.isVisible()))
      await closeNavigation.click();
    const card = page.getByTestId("explain-card");
    await bell(page).hover();
    await expect(card).toHaveAttribute("data-card", "Y26");
    await expect(card).toContainText(title);
    await page.screenshot({
      path: testInfo.outputPath(`explain-${language}-${width}.png`),
    });
    await bell(page).click();
    await page.getByTestId("server-release-snooze").click();
    await expect(card).toHaveAttribute("data-card", "Y28");
    await expect(notice(page)).toBeVisible();
    await page.getByTestId("server-release-details").click();
    await page.getByTestId("server-release-prepare").click();
    const askNotice = page.getByTestId("server-release-ask-notice");
    await askNotice.hover();
    await expect(card).toHaveAttribute("data-card", "Y32");
    await askNotice.click();
    await expect(
      page.getByTestId("server-release-answer-notice"),
    ).toBeVisible();
    const askUnreachable = page.getByTestId("server-release-ask-unreachable");
    await askUnreachable.hover();
    await expect(card).toHaveAttribute("data-card", "Y33");
    await askUnreachable.click();
    await expect(
      page.getByTestId("server-release-answer-unreachable"),
    ).toBeVisible();
    await checkFits(page, "server-release-dialog");
    await page.screenshot({
      path: testInfo.outputPath(`explain-advice-${language}-${width}.png`),
    });
  });
}
