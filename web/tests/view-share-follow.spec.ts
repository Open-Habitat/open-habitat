import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

// Two people on the real gateway and the real export route of the disposable
// TLS host: one shares an output that follows new versions, the other reads.
// The fixture's daemons share one UID, so this proves sessions, not accounts.
const test = createHostTest(false, {
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_VIEW_LINKS: "1",
  BROWSER_HOST_VIEW_SHARES: "1",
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

async function signIn(page: Page, id: "42" | "43") {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${id}"]`))
    .click();
  await expect(page.getByTestId("account-menu-trigger")).toBeAttached();
}

async function turnOn(page: Page, id: string) {
  const choice = page.getByTestId(`experimental-${id}-choice`);
  await choice.getByTestId("segment-on").click();
  await expect(choice.getByTestId("segment-on")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

async function violations(page: Page, part: string) {
  // The frame holds the owner's document, not the app's.
  const result = await new AxeBuilder({ page })
    .include(part)
    .exclude("iframe")
    .analyze();
  return result.violations;
}

for (const locale of ["fi-FI", "en-US"])
  for (const width of [1440, 390])
    test(`@a11y a share follows its output, ${locale} at ${width}px`, async ({
      browser,
    }) => {
      test.setTimeout(120_000);
      const options = {
        baseURL: app,
        ignoreHTTPSErrors: true,
        viewport: { width, height: 844 },
        locale,
      };
      const owners = await browser.newContext(options);
      const readers = await browser.newContext(options);
      try {
        const page = await owners.newPage();
        await page.request.get("/fixture/scenario?value=ready");
        await signIn(page, "42");
        const reader = await readers.newPage();
        await signIn(reader, "43");
        await page.goto("/settings/experimental");
        await turnOn(page, "internal-sharing");
        await turnOn(page, "following-shares");
        await page.goto("/workspaces");
        await page
          .getByRole(width === 390 ? "region" : "navigation")
          .getByTestId("workspace-ordinary-dir")
          .click();
        await page
          .getByTestId(/^(new-conversation|conversation-start)$/)
          .click();
        await expect(page).toHaveURL(/conversation=pi:/);
        const target =
          new URL(page.url()).searchParams.get("conversation") ?? "";
        const agent = async (query: Record<string, string>) => {
          const reply = await page.request.get(
            `/fixture/output?${new URLSearchParams({ target, ...query })}`,
          );
          expect(reply.status()).toBe(200);
          return (await reply.json()) as {
            view_id: string;
            reply?: { share?: { state: string; people?: number } };
          };
        };
        const card = (id: string) =>
          page.locator(`[data-testid="view-offer"][data-view-id="${id}"]`);
        const share = (id: string) => card(id).getByTestId("share-follow");
        const fits = async (p: Page) =>
          expect(
            await p.evaluate(
              () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            ),
          ).toBeLessThanOrEqual(0);

        // Nobody follows yet: the agent hears nothing of a share.
        const first = await agent({ version: "one" });
        expect(first.reply?.share).toBeUndefined();
        const one = first.view_id;
        await card(one).hover();
        await card(one).getByTestId("view-sharing-level").click();
        const menu = page.getByTestId("view-sharing-menu");
        await menu.locator(".ah-share-levels > button").nth(1).click();
        await menu.getByRole("checkbox", { name: /Bob Example/ }).check();
        await menu.getByTestId("view-sharing-save").click();
        await expect(share(one)).toHaveAttribute("data-share-state", "current");
        await expect(share(one)).toHaveAttribute(
          "data-share-updates",
          "following",
        );

        await reader.goto("/shares");
        const row = reader.getByTestId("received-share-row");
        await expect(row).toHaveAttribute("data-new", "true");
        await row.click();
        const shown = reader
          .frameLocator('[data-testid="view-frame"]')
          .locator("#version");
        await expect(shown).toHaveText("one");

        // The agent's new version goes out by itself. The reader keeps what
        // is on screen until they ask for the current one.
        const second = await agent({
          version: "two",
          change: "Bag price corrected",
        });
        expect(second.reply?.share).toEqual({ state: "updated", people: 1 });
        const two = second.view_id;
        await expect(share(two)).toHaveAttribute("data-share-state", "current");
        await expect(share(one)).toHaveAttribute("data-share-state", "earlier");
        await expect(card(one).getByTestId("view-shared-with")).toHaveCount(0);
        const bar = reader.getByTestId("share-update-bar");
        await expect(bar).toContainText("Bag price corrected", {
          timeout: 30_000,
        });
        await expect(shown).toHaveText("one");
        expect(
          await violations(reader, '[data-testid="received-share-detail"]'),
        ).toEqual([]);
        await fits(reader);
        await reader.getByTestId("share-show-current").click();
        await expect(shown).toHaveText("two");
        await expect(bar).toHaveCount(0);

        // One press goes back, and holds what the agent makes next.
        expect(await violations(page, `[data-view-id="${two}"]`)).toEqual([]);
        await share(two).getByTestId("share-go-back").click();
        await expect(share(one)).toHaveAttribute("data-share-state", "current");
        await expect(share(one)).toHaveAttribute(
          "data-share-updates",
          "paused",
        );
        await expect(bar).toBeVisible({ timeout: 30_000 });
        await expect(shown).toHaveText("two");
        const third = await agent({ version: "three" });
        expect(third.reply?.share).toEqual({
          state: "held_by_owner",
          people: 1,
        });
        const three = third.view_id;
        await expect(share(three)).toHaveAttribute(
          "data-share-state",
          "unshared",
        );
        await reader.getByTestId("share-show-current").click();
        await expect(shown).toHaveText("one");

        // The versions are listed above the opened output, and the newest
        // one resumes.
        await card(three).getByTestId("offer-open").click();
        const versions = page.getByTestId("share-versions");
        await expect(versions.getByRole("listitem")).toHaveCount(3);
        expect(await violations(page, '[data-testid="view-panel"]')).toEqual(
          [],
        );
        await fits(page);
        await versions.getByTestId("share-show-version").first().click();
        await expect(versions.getByRole("listitem").first()).toHaveAttribute(
          "data-share-state",
          "current",
        );
        await page.getByTestId("close-view").click();
        await reader.reload();
        await expect(shown).toHaveText("three");

        // Removing what they see ends the share, and says so.
        await agent({ remove: three });
        await expect(reader.getByTestId("received-share-ended")).toBeVisible({
          timeout: 30_000,
        });
        await reader.goto("/shares");
        const ended = reader.getByTestId("ended-share-row");
        await expect(ended).toHaveAttribute("data-reason", "deleted");
        expect(
          await violations(reader, '[data-testid="received-shares"]'),
        ).toEqual([]);
        await fits(reader);
        await ended.getByTestId("dismiss-ended-share").click();
        await expect(ended).toHaveCount(0);
        await reader.reload();
        await expect(reader.getByTestId("shares-page")).toBeVisible();
        await expect(ended).toHaveCount(0);
      } finally {
        await owners.close();
        await readers.close();
      }
    });

test("a frozen share is switched by its owner, and a public link moves on a press", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    baseURL: app,
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 844 },
    locale: "fi-FI",
  });
  // The people to choose from are those who have signed in.
  const other = await browser.newContext({
    baseURL: app,
    ignoreHTTPSErrors: true,
    locale: "fi-FI",
  });
  try {
    const page = await context.newPage();
    await page.request.get("/fixture/scenario?value=ready");
    await signIn(await other.newPage(), "43");
    await signIn(page, "42");
    await page.goto("/settings/experimental");
    await turnOn(page, "internal-sharing");
    await page.goto("/workspaces");
    await page
      .getByRole("navigation")
      .getByTestId("workspace-ordinary-dir")
      .click();
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    await expect(page).toHaveURL(/conversation=pi:/);
    const target = new URL(page.url()).searchParams.get("conversation") ?? "";
    const offer = async (version: string) =>
      (
        await (
          await page.request.get(
            `/fixture/output?${new URLSearchParams({ target, version, native: "1" })}`,
          )
        ).json()
      ).view_id as string;
    const card = (id: string) =>
      page.locator(`[data-testid="view-offer"][data-view-id="${id}"]`);
    const one = await offer("one");
    const menu = page.getByTestId("view-sharing-menu");
    await card(one).hover();
    await card(one).getByTestId("view-sharing-level").click();
    await menu.locator(".ah-share-levels > button").nth(1).click();
    await menu.getByRole("checkbox", { name: /Bob Example/ }).check();
    await menu.getByTestId("view-sharing-save").click();
    await expect(card(one).getByTestId("view-shared-with")).toBeVisible();
    await expect(card(one).getByTestId("share-follow")).toHaveCount(0);
    const conversation = page.url();
    await page.goto("/settings/experimental");
    await turnOn(page, "following-shares");
    await page.goto(conversation);
    // The experiment alone changes nothing about a share already made.
    const line = card(one).getByTestId("share-follow");
    await expect(line).toHaveAttribute("data-share-state", "frozen");
    await line.getByTestId("share-follow-start").click();
    await expect(line).toHaveAttribute("data-share-state", "current");
    await card(one).hover();
    await card(one).getByTestId("view-sharing-level").click();
    await menu.getByTestId("view-sharing-public").click();
    await expect(card(one)).toHaveAttribute("data-public", "true");
    const two = await offer("two");
    const moved = card(two).getByTestId("share-move-link");
    await expect(moved).toBeVisible();
    await expect(card(one)).toHaveAttribute("data-public", "true");
    await moved.click();
    await expect(card(two)).toHaveAttribute("data-public", "true");
    await expect(card(one)).toHaveAttribute("data-public", "false");

    // Going back takes the new version from the people, not from the link:
    // its card says so, and offers both ways out.
    await card(two).getByTestId("share-go-back").click();
    const shared = card(two).getByTestId("share-follow");
    await expect(shared).toHaveAttribute("data-share-state", "taken_back");
    await expect(shared).toHaveAttribute("data-share-link", "open");
    await card(two).getByTestId("share-withdrawn-move-link").click();
    await expect(card(one)).toHaveAttribute("data-public", "true");
    await expect(card(two)).toHaveAttribute("data-public", "false");
    await expect(shared).not.toHaveAttribute("data-share-link", "open");
    await card(two).getByTestId("share-move-link").click();
    await expect(card(two)).toHaveAttribute("data-public", "true");
    await card(two).getByTestId("share-withdraw-link").click();
    await expect(card(two)).toHaveAttribute("data-public", "false");
    await expect(card(one)).toHaveAttribute("data-public", "false");
    await expect(shared).toHaveAttribute("data-share-state", "taken_back");
  } finally {
    await context.close();
    await other.close();
  }
});
