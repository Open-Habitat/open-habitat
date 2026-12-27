import { join } from "node:path";
import { snapshot } from "../lab/session.mjs";
import { labWorkerHostPort } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { createHostTest, expect } from "./worker-host";
import { startEmptyConversation } from "./workspaces";

const test = createHostTest(true, {
  BROWSER_HOST_VIEWS: "1",
  BROWSER_HOST_VIEW_LINKS: "1",
});
const port = labWorkerHostPort(Number(process.env.TEST_PARALLEL_INDEX ?? 0));
test.use({
  reducedMotion: "reduce",
  baseURL: `https://app.oh.localhost:${port}`,
  launchOptions: {
    args: [`--host-resolver-rules=MAP *.oh.localhost:443 127.0.0.1:${port}`],
  },
});

for (const hasTouch of [false, true]) {
  test.describe(hasTouch ? "touch" : "pointer", () => {
    test.use({ hasTouch });

    test("view and file rows align in every theme at desktop and 390px", async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page
        .getByRole("link")
        .and(page.locator('a[href*="code=42"]'))
        .click();
      const state = await (await page.request.get("/api/v1/snapshot")).json();
      const workspace = state.workspaces.find(
        (w: { name: string }) => w.name === "aurinkokello",
      );
      await page.goto(`/workspaces/${workspace.workspace_id}`);
      await startEmptyConversation(page);
      await openedConversation(page);
      const id = new URL(page.url()).searchParams.get("conversation") ?? "";
      for (const set of ["types", "folder"]) {
        const response = await page.request.get(
          `/fixture/files?target=${encodeURIComponent(id)}&set=${set}`,
        );
        expect(response.status()).toBe(200);
        const { offer_ids: ids } = await response.json();
        for (const fileId of ids) {
          await expect(
            page.locator(`[data-offer-id="${fileId}"]`),
          ).toHaveAttribute("data-state", "ready");
        }
      }
      // Offer the view last so it remains visible beside the file rows in narrow captures.
      const response = await page.request.get(
        `/fixture/view?target=${encodeURIComponent(id)}`,
      );
      expect(response.status()).toBe(200);
      await expect(page.getByTestId("assets-chip")).toHaveAttribute(
        "data-views",
        "1",
      );
      await page.getByTestId("assets-chip").click();
      const rows = page.getByTestId("assets-list").getByTestId("asset-open");
      await expect(rows).toHaveCount(9);
      const viewRow = page.getByTestId("asset-entry").filter({
        has: page.locator(".ah-view-offer-mark"),
      });
      await viewRow.getByTestId("asset-open").focus();
      await viewRow.getByTestId("view-public").click();
      await expect(viewRow.getByTestId("view-copy-link")).toBeVisible();
      // Exercise the full date and time without advancing past the public link's expiry.
      await page.clock.setFixedTime(new Date("2000-01-02T12:00:00Z"));
      await page.getByTestId("assets-close").focus();
      await page.getByTestId("assets-close").blur();
      for (const width of [1366, 390]) {
        await page.setViewportSize({ width, height: 900 });
        for (const theme of ["light", "dark", "contrast"]) {
          await page.locator("html").evaluate((html, value) => {
            html.setAttribute("data-theme", value);
          }, theme);
          const positions = await rows.evaluateAll((elements) =>
            elements.map((row) => {
              const mark = row.querySelector(".ah-offer-mark-s");
              const title = row.querySelector(".ah-asset-title");
              if (!mark || !title)
                throw new Error("Asset row lacks mark or title");
              return {
                icon: mark.getBoundingClientRect().x,
                width: mark.getBoundingClientRect().width,
                title: title.getBoundingClientRect().x,
              };
            }),
          );
          for (const position of positions) {
            expect(position.width).toBe(24);
            expect(position.icon).toBeCloseTo(positions[0].icon, 1);
            expect(position.title).toBeCloseTo(positions[0].title, 1);
          }
          await expect(rows.locator(".ah-view-offer-mark")).toHaveCSS(
            "font-size",
            "10px",
          );
          const times = rows.locator("time:visible");
          await expect(times).toHaveCount(9);
          for (const time of await times.all()) {
            const fits = await time.evaluate((element) => {
              const rect = element.getBoundingClientRect();
              const row = element.closest("a");
              const parent = element.parentElement;
              if (!row || !parent) return false;
              const bounds = row.getBoundingClientRect();
              return (
                rect.x >= bounds.x &&
                rect.right <= bounds.right + 1 &&
                rect.bottom <= bounds.bottom + 1 &&
                parent.scrollWidth <= parent.clientWidth + 1
              );
            });
            expect(fits).toBe(true);
          }
          let downloadX: number | undefined;
          for (const row of await rows.all()) {
            await row.scrollIntoViewIfNeeded();
            const before = await row.boundingBox();
            if (!hasTouch)
              await row.locator(".ah-asset-mark").hover({ timeout: 5000 });
            const line = row.locator("..");
            const download = line.getByTestId("offer-download");
            await expect(download).toBeVisible();
            if (await row.locator(".ah-view-offer-mark").count()) {
              await expect(line.getByTestId("view-copy-link")).toBeVisible();
            }
            const box = await download.boundingBox();
            if (!box || !before) throw new Error("Asset row lacks layout");
            expect(downloadX ?? box.x).toBeCloseTo(box.x, 1);
            downloadX = box.x;
            expect(await row.boundingBox()).toEqual(before);
            const time = row.locator("time:visible");
            const label = await time.boundingBox();
            const title = await row.locator(".ah-asset-title").boundingBox();
            if (!label || !title) throw new Error("Asset row lacks timestamp");
            expect(Math.abs(label.y - title.y)).toBeLessThan(6);
            expect(label.y + label.height).toBeLessThanOrEqual(box.y + 1);
            const size = row.locator(".ah-asset-size");
            await expect(size).not.toBeEmpty();
            const sizeBox = await size.boundingBox();
            const actions = await line.locator(".ah-asset-acts").boundingBox();
            if (!sizeBox || !actions)
              throw new Error("Asset row lacks facts or actions");
            expect(
              sizeBox.x + sizeBox.width <= actions.x + 1 ||
                sizeBox.y + sizeBox.height <= actions.y + 1,
            ).toBe(true);
          }
          const evidence = process.env.OH_ASSET_ALIGNMENT_EVIDENCE;
          if (evidence) {
            await page
              .locator(".ah-assets-pop .ah-bg-pop-body")
              .evaluate((body) => {
                body.scrollTop = 0;
              });
            if (!hasTouch) await viewRow.locator(".ah-asset-mark").hover();
            // The types fixture includes unsupported thumbnails outside this list.
            // Do not ask the offline capture to fetch those already-broken images.
            await page.locator("img").evaluateAll(async (images) => {
              await Promise.all(
                images.map(async (image) => {
                  if (!(image instanceof HTMLImageElement)) return;
                  image.loading = "eager";
                  try {
                    await image.decode();
                  } catch {
                    image.removeAttribute("src");
                  }
                }),
              );
            });
            await snapshot(
              page,
              join(
                evidence,
                `asset-rows-${hasTouch ? "touch" : "pointer"}-${width}-${theme}`,
              ),
              {
                labOrigin: new URL(page.url()).origin,
              },
            );
          }
        }
      }
    });
  });
}
