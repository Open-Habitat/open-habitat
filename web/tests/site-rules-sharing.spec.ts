import AxeBuilder from "@axe-core/playwright";
import type { Browser } from "@playwright/test";
import { workerHostPort } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { createHostTest, expect, type Page } from "./worker-host";
import { openWorkspaceSettings, startEmptyConversation } from "./workspaces";

// The sharing rules on both sides: Alice administers the server and owns what
// is shared, an anonymous browser has the link she sent, and Bob is in her
// conversation. Same-UID synthetic evidence.
const test = createHostTest(false, {
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_VIEW_LINKS: "1",
});
const port = workerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
const app = `https://app.oh.localhost:${port}`;
test.use({
  baseURL: app,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
  ignoreHTTPSErrors: true,
});

async function signIn(page: Page, code: "42" | "43") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${code}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function write(
  page: Page,
  method: "PUT" | "DELETE",
  path: string,
  data: unknown,
) {
  const session = await (await page.request.get("/auth/session")).json();
  const response = await page.request.fetch(path, {
    method,
    headers: { Origin: app, "X-Agent-Host-CSRF": session.csrf },
    data,
  });
  expect(response.ok(), await response.text()).toBe(true);
}

async function setRule(page: Page, id: string, value?: unknown) {
  const path = "/api/v1/server/site-rules";
  const { revision } = await (await page.request.get(path)).json();
  await write(page, value === undefined ? "DELETE" : "PUT", path, {
    revision,
    for: "everyone",
    id,
    value,
  });
}

async function audit(page: Page, testId: string) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const result = await new AxeBuilder({ page })
    .include(`[data-testid="${testId}"]`)
    .analyze();
  expect(result.violations).toEqual([]);
}

async function second(browser: Browser, width: number, locale: string) {
  const context = await browser.newContext({
    baseURL: app,
    ignoreHTTPSErrors: true,
    viewport: { width, height: 900 },
    locale,
    reducedMotion: "reduce",
  });
  return context.newPage();
}

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", width === 1440 ? "en-US" : "en-GB"]) {
    test.describe(`${locale} · ${width}px`, () => {
      test.use({
        viewport: { width, height: 900 },
        locale,
        reducedMotion: "reduce",
      });

      test("turning public links off pauses a sent link, which its owner can still withdraw", async ({
        page,
        browser,
      }, info) => {
        test.setTimeout(120_000);
        await page.request.get("/fixture/scenario?value=ready");
        await signIn(page, "42");
        await setRule(page, "public_links", 30);
        const { workspaces } = await (
          await page.request.get("/api/v1/snapshot")
        ).json();
        const { workspace_id } = workspaces.find(
          (w: { name: string }) => w.name === "ordinary-dir",
        );
        await page.goto(`/workspaces/${workspace_id}`);
        await startEmptyConversation(page);
        await openedConversation(page);
        const id = new URL(page.url()).searchParams.get("conversation") ?? "";
        const offered = await page.request.get(
          `/fixture/view?target=${encodeURIComponent(id)}`,
        );
        const { view_id } = await offered.json();
        const card = page.locator(
          `[data-testid="view-offer"][data-view-id="${view_id}"]`,
        );
        await card.hover();
        await card.getByTestId("view-public").click();
        await expect(card).toHaveAttribute("data-public", "true");
        const mine = async () =>
          (
            await (await page.request.get("/api/v1/view-addresses")).json()
          ).addresses.find((a: { view_id: string }) => a.view_id === view_id);
        const sent = await mine();

        const customer = await second(browser, width, locale);
        const open = async (address = sent.share_url) => {
          const response = await customer.goto(address);
          return response?.status();
        };
        expect(await open()).toBe(200);

        // The synthetic offer is live only, so her conversation stays open.
        const admin = await page.context().newPage();
        await admin.goto("/settings/rules");
        const rule = admin.getByTestId("rule-links");
        await rule.getByTestId("rule-off").click();
        await expect(rule.getByTestId("rule-save")).toBeEnabled();
        await audit(admin, "rule-links");
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await admin.screenshot({ path: info.outputPath("rule-links.png") });
        await rule.getByTestId("rule-save").click();
        await expect(admin.getByTestId("site-rules-notice")).toBeVisible();

        expect(await open()).toBe(403);
        await expect(customer.locator("body")).toContainText(
          locale === "fi-FI" ? "julkiset linkit tauolle" : "paused public",
        );
        await admin.close();
        await page.bringToFront();
        await page.evaluate(() => window.dispatchEvent(new Event("focus")));
        await expect(card.getByTestId("link-paused")).toBeVisible();
        await expect(card.getByTestId("view-copy-link")).toHaveCount(0);
        await audit(page, "view-offer");
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("paused-card.png") });
        // Her own open of the same address still works.
        expect((await page.request.get(sent.url)).status()).toBe(200);

        await setRule(page, "public_links", 30);
        expect(await open()).toBe(200);
        expect((await mine()).public_until).toBe(sent.public_until);

        await setRule(page, "public_links", 0);
        await page.goto(`/shares?share=${view_id}`);
        await expect(page.getByTestId("shares-state").last()).toHaveAttribute(
          "data-paused",
          "true",
        );
        await page.getByTestId("view-address-private").click();
        await expect.poll(async () => (await mine()).state).toBe("private");
        await expect(page.getByTestId("view-address-private")).toHaveCount(0);
        await setRule(page, "public_links", 30);
        // The app's own address answers with the sign-in page, as for any
        // address that is not public; the content is gone.
        expect(await open(sent.content_url)).toBe(404);
        await customer.context().close();
      });

      test("shared conversations: off cuts an open guest off, talk keeps them talking, and the membership stays", async ({
        page,
        browser,
      }, info) => {
        test.setTimeout(120_000);
        await page.request.get("/fixture/conversations-reset");
        await signIn(page, "42");
        const bob = await second(browser, width, locale);
        await signIn(bob, "43");
        const snapshot = await (
          await page.request.get("/api/v1/snapshot")
        ).json();
        const workspace = snapshot.workspaces.find(
          (w: { name: string }) => w.name === "ordinary-dir",
        );
        await page.goto(`/workspaces/${workspace.workspace_id}`);
        await openWorkspaceSettings(page);
        await page.getByTestId("start-multiplayer").click();
        const dialog = page.getByTestId("invite-dialog");
        await dialog
          .getByTestId("invite-person")
          .filter({ hasText: "Bob Example" })
          .getByTestId("invite-person-add")
          .click();
        await expect(dialog.getByTestId("invite-person-add")).toHaveCount(0);
        await dialog.getByTestId("invite-dialog-close").click();
        await expect(page.getByTestId("people-band")).toBeVisible();
        const { shares } = await (
          await bob.request.get("/api/v1/shared")
        ).json();
        await bob.goto(`/shared/${shares[0].share_id}`);
        await bob.getByTestId("shared-join").click();
        await expect(bob.getByTestId("shared-conversation")).toBeVisible();

        await setRule(page, "shared_conversations", "off");
        await expect(bob.getByTestId("shared-paused")).toBeVisible({
          timeout: 20_000,
        });
        await expect(bob.getByTestId("shared-conversation")).toHaveCount(0);
        await audit(bob, "shared-paused");
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await bob.screenshot({ path: info.outputPath("guest-paused.png") });

        // The owner goes on alone, and sees who is kept.
        await expect(page.getByTestId("people-invite")).toHaveCount(0, {
          timeout: 15_000,
        });
        await page.getByTestId("message-input").fill("Synthetic owner message");
        await page.getByTestId("send").click();
        await expect(page.locator(".ah-turn-reply").last()).toBeVisible({
          timeout: 20_000,
        });
        await page.getByTestId("people-band-open").click();
        const panel = page.getByTestId("people-panel");
        await expect(panel.getByTestId("people-site-rule")).toBeVisible();
        await expect(panel.getByTestId("people-member")).toHaveCount(1);
        await expect(panel.getByTestId("people-remove")).toBeEnabled();
        await audit(page, "people-panel");
        if (process.env.OH_VISUAL_CAPTURE === "1")
          await page.screenshot({ path: info.outputPath("owner-paused.png") });

        const workspacePage = await page.context().newPage();
        await workspacePage.goto(`/workspaces/${workspace.workspace_id}`);
        await openWorkspaceSettings(workspacePage);
        await expect(
          workspacePage.getByTestId("start-multiplayer-unavailable"),
        ).toBeVisible();
        await expect(
          workspacePage.getByTestId("start-multiplayer"),
        ).toHaveCount(0);
        await workspacePage.close();
        await setRule(page, "shared_conversations", "talk");
        // The paused page also returns by itself, which can take the button
        // away while it is being pressed.
        await expect(async () => {
          const retry = bob.getByTestId("shared-paused-retry");
          if (await retry.isVisible()) await retry.click({ timeout: 1_000 });
          await expect(bob.getByTestId("shared-conversation")).toBeVisible();
        }).toPass({ timeout: 20_000 });
        await expect(bob.getByTestId("shared-feed")).toContainText(
          "Synthetic owner message",
        );
        await expect(panel.getByTestId("people-full-rights")).toHaveCount(0);
        await setRule(page, "shared_conversations");
        await expect(panel.getByTestId("people-full-rights")).toBeVisible({
          timeout: 15_000,
        });
        await bob.context().close();
      });
    });
  }
}
