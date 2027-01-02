import { join } from "node:path";
import type { Page } from "@playwright/test";
import { snapshot } from "../lab/session.mjs";
import { expect, test } from "./lab-host";
import { noticeSnapshotChange, workspaceId } from "./workspaces";

async function signIn(page: Page) {
  await page.goto("/workspaces");
  await page.getByTestId("github-sign-in").click();
  const live = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/events" && response.ok(),
  );
  await page.locator('a[href*="code=42"]').click();
  await live;
  await expect(page.getByTestId("workspace-navigation")).toBeAttached();
}

const snapshots = "**/api/v1/snapshot";
const events = "**/api/v1/events*";
const captureDir = process.env.OH_RAIL_HEAD_CAPTURE_DIR;

for (const locale of ["fi-FI", "en-US"]) {
  test.describe(locale, () => {
    test.use({ locale });
    for (const width of [1440, 1280, 900, 390]) {
      test(`rail actions and one connection notice at ${width}px`, async ({
        page,
      }) => {
        const phone = width === 390;
        await page.setViewportSize({ width, height: phone ? 844 : 900 });
        await signIn(page);
        const rail = page.getByTestId("workspace-navigation");
        const head = rail.locator(".ah-rail-head");
        const plus = head.getByTestId("new-conversation-plus");
        const banner = page.getByTestId("connection-interrupted");
        const open = page
          .getByTestId("navigation-open")
          .filter({ visible: true });
        const close = page
          .getByTestId("close-navigation")
          .filter({ visible: true });
        const title =
          locale === "fi-FI" ? "Uusi keskustelu" : "New conversation";
        const align = async (target: typeof close) => {
          await expect(plus).toHaveAccessibleName(title);
          const first = await plus.boundingBox();
          const second = await target.boundingBox();
          if (!first || !second)
            throw new Error("Missing visible sidebar actions");
          expect(first.y).toBeCloseTo(second.y, 0);
          expect(first.height).toBeCloseTo(second.height, 0);
          expect(first.x + first.width).toBeLessThan(second.x);
          expect(
            await plus.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          ).toBe(true);
        };
        const save = async (state: string, layout: string) => {
          if (!captureDir) return;
          await page.mouse.move(
            width - 1,
            (page.viewportSize()?.height ?? 844) - 1,
          );
          for (const colorScheme of ["light", "dark"] as const) {
            await page.emulateMedia({ colorScheme });
            await expect(page.locator("html")).toHaveAttribute(
              "data-theme",
              colorScheme,
            );
            await snapshot(
              page,
              join(
                captureDir,
                `${width}-${locale}-${colorScheme}-${layout}-${state}`,
              ),
              {
                labOrigin: new URL(page.url()).origin,
              },
            );
          }
        };
        const checkHead = async (state: string) => {
          if (phone) await open.click();
          await align(close);
          if (state === "connected") {
            await expect(plus).toBeEnabled();
            if (!phone) {
              await expect(head.getByRole("button")).toHaveCount(2);
              await expect(head.locator("kbd")).toBeVisible();
              await expect(
                rail.getByTestId("rail-conversations"),
              ).toBeVisible();
            }
          } else {
            await expect(banner).toHaveCount(1);
            await expect(banner).toHaveAttribute("role", "status");
            await expect(banner.locator(".ah-callout-title")).toBeInViewport({
              ratio: 1,
            });
            await expect(banner.locator(".ah-callout-text")).toBeInViewport({
              ratio: 1,
            });
            if (phone) {
              const warning = await banner.boundingBox();
              const drawer = await rail.boundingBox();
              if (!warning || !drawer)
                throw new Error("Missing visible warning or drawer");
              expect(drawer.y).toBeGreaterThanOrEqual(
                warning.y + warning.height - 1,
              );
            }
            await expect(
              head.locator('[data-testid^="connection-"]'),
            ).toHaveCount(0);
            const retry = banner.getByTestId("connection-retry");
            await expect(retry).toBeInViewport({ ratio: 1 });
            if (state === "broken") await retry.click({ trial: true });
          }
          await save(state, "open");
          await close.click();
          if (phone) {
            await expect(rail).toBeHidden();
            await expect(open).toBeVisible();
            if (state === "connected") {
              await expect(
                page.getByTestId("new-conversation-plus-phone"),
              ).toBeEnabled();
            }
          } else {
            await expect(rail).toHaveClass(/ah-rail-collapsed/);
            await align(open);
          }
          await save(state, "folded");
          if (!phone) await open.click();
        };

        await expect(banner).toHaveCount(0);
        await checkHead("connected");

        // Drop the event stream and fail a snapshot, but keep the fixture's
        // own assets reachable for the static twins of the outage screenshots.
        await page.route(events, (route) => route.abort());
        let answer!: () => void;
        const heldRead = new Promise<void>((resolve) => {
          answer = resolve;
        });
        await page.route(snapshots, async (route) => {
          await heldRead;
          await route.abort();
        });
        const read = page.waitForRequest(snapshots);
        await noticeSnapshotChange(page);
        await read;
        await page.evaluate(() => window.dispatchEvent(new Event("online")));
        answer();
        await expect(banner).toHaveAttribute("data-state", "stale");
        await expect(plus).toBeDisabled();
        await checkHead("broken");

        // Keep the new stream pending so the same warning can be inspected
        // while reconnecting, before the (unchanged) retry timer expires.
        let resume!: () => void;
        const heldEvent = new Promise<void>((resolve) => {
          resume = resolve;
        });
        await page.route(events, async (route) => {
          await heldEvent;
          await route.continue().catch(() => {});
        });
        try {
          await page.getByTestId("connection-retry").click();
          await expect(banner).toHaveAttribute("data-state", "connecting");
          await checkHead("reconnecting");
          await expect(banner).toHaveAttribute("data-state", "connecting");
        } finally {
          await page.unroute(snapshots);
          await page.unroute(events);
          resume();
        }
        await expect(banner).toHaveCount(0, { timeout: 20_000 });
        await expect(
          page.locator('[aria-live="polite"]').filter({
            hasText: /Yhteys palautui\.|Connection restored\./,
          }),
        ).toHaveCount(1);
      });
    }
  });
}

for (const width of [1440, 390]) {
  for (const locale of ["fi-FI", "en-US"]) {
    test.describe(`Home explanation ${width}px ${locale}`, () => {
      test.use({
        locale,
        viewport: { width, height: 844 },
        hasTouch: width === 390,
      });
      test("Home explains its destination and still navigates", async ({
        page,
      }) => {
        await signIn(page);
        const session = await (await page.request.get("/auth/session")).json();
        await expect(
          await page.request.put("/api/v1/account/preferences", {
            headers: {
              Origin: new URL(page.url()).origin,
              "X-Agent-Host-CSRF": session.csrf,
            },
            data: { experimental: { "explain-mode": true } },
          }),
        ).toBeOK();
        await page.reload();
        const account = page.getByTestId("account-menu-trigger");
        const entry = page.getByTestId("menu-explain");
        const home = page.getByTestId("menu-home");
        if (width === 390) {
          await page.getByTestId("navigation-open").tap();
          await account.tap();
          await entry.tap();
          // The drawer starts below the mode bar; it doesn't add a second inset.
          const modeBar = page.getByTestId("explain-bar");
          await expect(modeBar).toBeVisible();
          const bar = await modeBar.boundingBox();
          const drawer = await page
            .getByTestId("workspace-navigation")
            .boundingBox();
          if (!bar || !drawer) throw new Error("Missing mode bar or drawer");
          expect(drawer.y).toBeCloseTo(bar.y + bar.height, 0);
          await account.tap();
          await account.tap();
          await home.tap();
        } else {
          await account.click();
          await entry.click();
          await account.click();
          await home.hover();
        }
        const card = page.getByTestId("explain-card");
        await expect(card).toHaveAttribute("data-card", "S01");
        await expect(card).toContainText(
          locale === "fi-FI" ? "Etusivu" : "Home",
        );
        await expect(card).toBeInViewport({ ratio: 1 });
        if (captureDir)
          await snapshot(
            page,
            join(captureDir, `home-explain-${width}-${locale}`),
            {
              labOrigin: new URL(page.url()).origin,
            },
          );
        if (width === 390) await home.tap();
        else await home.click();
        await expect(page).toHaveURL(
          /\/workspaces\/(?:first|[^?]+\?conversation=new)$/,
        );
      });
    });
  }
}

test("an incomplete catalogue still offers its own retry with the sidebar folded", async ({
  page,
}) => {
  await signIn(page);
  const id = await workspaceId(page, "aurinkokello");
  await page.getByTestId("fold-spaces").click();
  const row = page.getByTestId(`workspace-row-${id}`);
  await expect(row).toBeVisible();
  const rail = page.getByTestId("workspace-navigation");
  await rail.getByTestId("close-navigation").click();
  await expect(rail).toHaveClass(/ah-rail-collapsed/);
  const observed = page.waitForResponse(snapshots);
  await expect(
    await page.request.get("/fixture/scenario?value=partial"),
  ).toBeOK();
  await noticeSnapshotChange(page);
  await observed;
  const bell = rail.getByTestId("status-bell");
  await bell.click();
  const data = page
    .getByTestId("status-panel")
    .locator('[data-key="workspaces-partial"]');
  await expect(data).toBeVisible();
  await expect(page.getByTestId("connection-interrupted")).toHaveCount(0);
  await expect(
    await page.request.get("/fixture/scenario?value=ready"),
  ).toBeOK();
  const retryRead = page.waitForResponse(snapshots);
  await data.getByRole("button").click();
  await retryRead;
  await expect(data).toHaveCount(0);
  await expect(row).toBeVisible();
  await expect(rail).toHaveClass(/ah-rail-collapsed/);
});
