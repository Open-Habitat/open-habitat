import AxeBuilder from "@axe-core/playwright";
import { workerHostPort } from "../test-ports.mjs";
import { createHostTest, expect, type Page } from "./worker-host";

// Two people on the real gateway of the disposable TLS host: Alice shares,
// Bob has signed in but has no AI account. The fixture's daemons share one
// UID, so this proves sessions and routes, not accounts.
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

/** Signs in from the page's own address and stays where that leads. */
async function signIn(page: Page, id: "42" | "43") {
  await page.getByTestId("github-sign-in").click();
  await page
    .getByRole("link")
    .and(page.locator(`a[href*="code=${id}"]`))
    .click();
}

const texts = {
  "fi-FI": {
    shared: "Alice Example jakoi sinulle: Example price list",
    purpose: "Käyttöönottoa tarvitset, kun haluat keskustella agentin kanssa.",
    download: "Lataa",
  },
  "en-US": {
    shared: "Alice Example shared this with you: Example price list",
    purpose: "You need setup to talk with an agent.",
    download: "Download",
  },
} as const;

for (const locale of ["fi-FI", "en-US"] as const)
  for (const width of [1440, 390])
    test(`@a11y what was shared opens without an AI account, ${locale} at ${width}px`, async ({
      browser,
    }) => {
      test.setTimeout(150_000);
      const text = texts[locale];
      const options = {
        baseURL: app,
        ignoreHTTPSErrors: true,
        viewport: { width, height: 844 },
        locale,
      };
      const owners = await browser.newContext(options);
      const readers = await browser.newContext(options);
      const later = await browser.newContext(options);
      const fits = async (page: Page) =>
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(0);
      const accessible = async (page: Page, part: string) =>
        expect(
          (
            await new AxeBuilder({ page })
              .include(part)
              .exclude("iframe")
              .analyze()
          ).violations,
        ).toEqual([]);
      try {
        const alice = await owners.newPage();
        await alice.request.get("/fixture/scenario?value=ready");
        await alice.request.get("/fixture/ai-missing?user=bob");
        await alice.goto("/workspaces");
        await signIn(alice, "42");
        await expect(alice.getByTestId("account-menu-trigger")).toBeAttached();
        const session = await (await alice.request.get("/auth/session")).json();
        const headers = { Origin: app, "X-Agent-Host-CSRF": session.csrf };
        expect(
          (
            await alice.request.put("/api/v1/account/preferences", {
              headers,
              data: {
                experimental: {
                  "internal-sharing": true,
                  "following-shares": true,
                  "site-text": true,
                },
              },
            })
          ).status(),
        ).toBe(200);
        // The site asks new people to acknowledge a text.
        const rules = await (
          await alice.request.get("/api/v1/site/text")
        ).json();
        expect(
          (
            await alice.request.put("/api/v1/server/site-text", {
              headers,
              data: { revision: rules.revision, text: "Use sample data only." },
            })
          ).status(),
        ).toBe(200);

        // Bob gets onboarding, with a way past it and nothing shared yet.
        const bob = await readers.newPage();
        await bob.goto("/workspaces");
        await signIn(bob, "43");
        const offer = bob.getByTestId("shared-before-onboarding");
        await expect(offer).toHaveAttribute("data-state", "none");
        await expect(bob.getByTestId("onboarding-abort")).toBeVisible();

        await alice.goto("/workspaces");
        await alice
          .getByRole(width === 390 ? "region" : "navigation")
          .getByTestId("workspace-ordinary-dir")
          .click();
        await alice
          .getByTestId(/^(new-conversation|conversation-start)$/)
          .click();
        await expect(alice).toHaveURL(/conversation=pi:/);
        const target =
          new URL(alice.url()).searchParams.get("conversation") ?? "";
        const version = async (query: Record<string, string>) => {
          const reply = await alice.request.get(
            `/fixture/output?${new URLSearchParams({ target, ...query })}`,
          );
          expect(reply.status()).toBe(200);
          return (await reply.json()).view_id as string;
        };
        const shareWithBob = async (card: string) => {
          await alice.locator(card).hover();
          await alice.locator(card).getByTestId("view-sharing-level").click();
          const menu = alice.getByTestId("view-sharing-menu");
          await menu.locator(".ah-share-levels > button").nth(1).click();
          await menu.getByRole("checkbox", { name: /Bob Example/ }).check();
          await menu.getByTestId("view-sharing-save").click();
          await expect(menu).toHaveCount(0);
        };
        const one = await version({ version: "one" });
        await shareWithBob(`[data-testid="view-offer"][data-view-id="${one}"]`);

        // The share appears while he sits in onboarding, one press away.
        await expect(offer).toHaveAttribute("data-state", "shared", {
          timeout: 30_000,
        });
        await expect(offer).toContainText(text.shared);
        await accessible(bob, '[data-testid="shared-before-onboarding"]');
        await fits(bob);
        await offer.getByTestId("open-shared").click();

        // The site's text comes before anything shared, also after a reload.
        const rule = bob.getByTestId("site-text-step");
        await expect(rule).toBeVisible();
        await expect(bob.getByTestId("shares-page")).toHaveCount(0);
        await bob.reload();
        await expect(rule).toBeVisible();
        await rule.getByRole("checkbox").check();
        await rule.getByTestId("site-text-continue").click();
        const shown = bob
          .frameLocator('[data-testid="view-frame"]')
          .locator("#version");
        await expect(shown).toHaveText("one");
        await fits(bob);
        const address = new URL(bob.url());
        expect(address.pathname + address.search).toMatch(
          /^\/shares\?received=a[a-z2-7]{26}$/,
        );
        await bob.reload();
        await expect(shown).toHaveText("one");
        await expect(rule).toHaveCount(0);

        // A following share brings its new version here too.
        await version({ version: "two", change: "Bag price corrected" });
        await expect(bob.getByTestId("share-update-bar")).toContainText(
          "Bag price corrected",
          { timeout: 30_000 },
        );
        await bob.getByTestId("share-show-current").click();
        await expect(shown).toHaveText("two");

        // Shared files, and their download.
        const files = await alice.request.get(
          `/fixture/files?target=${encodeURIComponent(target)}&set=single`,
        );
        expect(files.status()).toBe(200);
        await shareWithBob(
          `[data-testid="file-offer"][data-offer-id="${(await files.json()).offer_ids[0]}"]`,
        );
        // The notice of a new version, in the list.
        await version({ version: "three" });
        await bob.goto("/shares");
        const rows = bob.getByTestId("received-share-row");
        await expect(rows).toHaveCount(2);
        await expect(
          rows.filter({ hasText: "Example price list" }),
        ).toHaveAttribute("data-new", "true", { timeout: 30_000 });
        const setup = bob.getByTestId("onboarding-offer");
        await expect(setup).toContainText(text.purpose);
        await accessible(bob, '[data-testid="onboarding-offer"]');
        await fits(bob);
        await rows.filter({ hasText: "kaavio.png" }).click();
        const downloaded = bob.waitForEvent("download");
        await bob
          .frameLocator('[data-testid="received-file-frame"]')
          .getByRole("link", { name: text.download, exact: true })
          .click();
        expect((await downloaded).suggestedFilename()).toBe("kaavio.png");

        // Onboarding is there when he wants it, and leads back.
        await bob.goto("/shares");
        await setup.getByTestId("start-onboarding").click();
        await expect(bob).toHaveURL(/\/workspaces$/);
        await expect(bob.getByTestId("onboarding-abort")).toBeVisible();
        await expect(bob.getByTestId("shares-page")).toHaveCount(0);
        await offer.getByTestId("open-shared").click();
        await expect(rows).toHaveCount(2);
        await bob.goBack();
        await expect(offer).toBeVisible();
        // Everything that needs an AI account is still onboarding.
        for (const path of ["/schedules", "/workspaces/new", "/resources"]) {
          await bob.goto(path);
          await expect(offer).toBeVisible();
          await expect(bob.getByTestId("pi-sign-in-title")).toBeVisible();
        }

        // From the shared address, signing in leads straight into it.
        const link = await later.newPage();
        await link.goto(address.pathname + address.search);
        await signIn(link, "43");
        await expect(
          link.frameLocator('[data-testid="view-frame"]').locator("#version"),
        ).toHaveText("three");
        await expect(link.getByTestId("site-text-step")).toHaveCount(0);
        expect(new URL(link.url()).search).toBe(address.search);

        // With an AI account the offer to set one up is gone.
        await bob.request.get("/fixture/ai-missing?user=bob&value=0");
        await bob.goto("/shares");
        await expect(rows).toHaveCount(2);
        await expect(setup).toHaveCount(0);
      } finally {
        await owners.close();
        await readers.close();
        await later.close();
      }
    });
