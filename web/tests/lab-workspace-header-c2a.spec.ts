import { mkdir } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { snapshot } from "../lab/session.mjs";
import { expectTileValueFits } from "./header-geometry";
import { expect, test } from "./lab-host";

for (const width of [1600, 1280, 390]) {
  for (const locale of ["fi-FI", "en-US"]) {
    test.describe(`${width} ${locale}`, () => {
      test.use({
        viewport: { width, height: 900 },
        locale,
        reducedMotion: "reduce",
      });
      test("@workspace-header-c2a default header supports tile editing, action layout and Explain", async ({
        page,
      }) => {
        test.setTimeout(60000);
        await page.goto("/workspaces");
        await page.getByTestId("github-sign-in").click();
        await page
          .getByRole("link")
          .and(page.locator('a[href*="code=42"]'))
          .click();
        const session = await (await page.request.get("/auth/session")).json();
        // A longer default sound must not spill into the neighbouring actions.
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers: {
                Origin: new URL(page.url()).origin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data: { sound: { default: "tuulikello" } },
            })
          ).ok(),
        ).toBe(true);
        // Use a branded model on desktop as well as on the phone.
        const defaultModel = await page.request.post("/api/v1/pi/models", {
          headers: {
            Origin: new URL(page.url()).origin,
            "X-Agent-Host-CSRF": session.csrf,
          },
          data: {
            provider: "openai-codex",
            model: "gpt-5.6-terra",
            thinking: "medium",
          },
        });
        expect(defaultModel.ok()).toBe(true);
        // A saved opt-out must not restore the retired header.
        if (locale === "en-US") {
          const response = await page.request.put(
            "/api/v1/account/preferences",
            {
              headers: {
                Origin: new URL(page.url()).origin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data: { experimental: { "workspace-header-c2a": false } },
            },
          );
          expect(response.ok()).toBe(true);
        }
        const model = await (await page.request.get("/api/v1/snapshot")).json();
        const ws = model.workspaces.find(
          (w: { name: string }) => w.name === "aurinkokello",
        );
        let route = `/workspaces/${ws.workspace_id}`;
        const header = page.getByTestId("workspace-strip");
        const capture = async (state: string) => {
          if (!process.env.OH_HEADER_CAPTURE) return;
          await mkdir(process.env.OH_HEADER_CAPTURE, { recursive: true });
          await snapshot(
            page,
            `${process.env.OH_HEADER_CAPTURE}/${locale}-${width}-${state}`,
            { labOrigin: new URL(page.url()).origin },
          );
        };
        await page.goto(route);
        await expect(header.getByTestId("workspace-title")).toBeVisible();
        await expect(page.locator(".ah-workspace-page-head")).toHaveCount(0);
        await expect(page.getByTestId("workspace-title")).toHaveCount(1);
        await expect(header.getByTestId("copy-path")).toBeVisible();
        const modelTile = header.getByTestId("strip-model");
        const providerLogo = '.provider-mark[data-provider="openai"]';
        const tileMark = modelTile.locator(providerLogo);
        await expect(tileMark).toBeVisible();
        await expect(modelTile.locator(".mg")).toHaveCount(0);
        const mark = await tileMark.boundingBox();
        const tile = await modelTile.boundingBox();
        if (!mark || !tile) throw Error("Missing model tile logo");
        expect(mark.x).toBeGreaterThan(tile.x);
        expect(mark.x + mark.width).toBeLessThan(tile.x + tile.width);
        if (width === 390) {
          // On phones the logo and label share the first row; the model
          // name uses the full row underneath.
          const label = await modelTile.locator(".ws-label").boundingBox();
          const value = await modelTile.locator(".ws-value").boundingBox();
          if (!label || !value) throw Error("Missing model tile text");
          expect(mark.x + mark.width).toBeLessThan(label.x);
          expect(mark.y + mark.height).toBeLessThanOrEqual(value.y);
        }
        const start = header.getByTestId("conversation-start");
        const startMark = start.locator(providerLogo);
        await expect(start.locator(".mg")).toHaveCount(0);
        if (width === 390) {
          await expect(startMark).toBeHidden();
        } else {
          await expect(startMark).toBeVisible();
          await expect(startMark).toHaveCSS("mask-image", /url\(/);
          const label = start.locator(":scope > span:not([aria-hidden])");
          expect(
            await label.evaluate((node) => {
              const range = document.createRange();
              range.selectNodeContents(node);
              return range.getClientRects().length;
            }),
          ).toBe(1);
        }
        await expect(
          header.getByTestId("workspace-archive"),
        ).not.toHaveAttribute("aria-pressed");
        await capture("on");
        if (process.env.OH_HEADER_CAPTURE) {
          for (const theme of ["dark", "contrast"]) {
            await page.evaluate(
              (value) =>
                document.documentElement.setAttribute("data-theme", value),
              theme,
            );
            await capture(`on-${theme}`);
          }
          await page.evaluate(() =>
            document.documentElement.setAttribute("data-theme", "light"),
          );
        }
        const tiles = await header.boundingBox();
        const name = await header.getByTestId("workspace-title").boundingBox();
        const icon = await header.getByTestId("strip-icon").boundingBox();
        const sound = await header.getByTestId("strip-sound").boundingBox();
        const actions = await header
          .getByTestId("workspace-actions")
          .boundingBox();
        expect(tiles && name && icon && sound && actions).toBeTruthy();
        if (!(tiles && name && icon && sound && actions))
          throw new Error("missing header layout");
        const soundValue = await header
          .getByTestId("strip-sound-value")
          .boundingBox();
        expect(soundValue).toBeTruthy();
        if (soundValue)
          expect(soundValue.x + soundValue.width).toBeLessThanOrEqual(
            sound.x + sound.width,
          );
        expect(tiles.x).toBeGreaterThanOrEqual(0);
        expect(tiles.x + tiles.width).toBeLessThanOrEqual(width);
        // The Places strip takes room from the workspace column. At 1280px
        // the actions use the compact row, not the wide side column.
        if (width === 1600) {
          expect(actions.x).toBeGreaterThan(sound.x + sound.width);
          expect(actions.y).toBeCloseTo(icon.y, 0);
        } else {
          expect(name.y).toBeLessThan(icon.y);
          expect(actions.y).toBeGreaterThan(icon.y + icon.height);
          expect(sound.y).toBeCloseTo(icon.y, 0);
          const model = header.getByTestId("strip-model");
          await expect(model.locator(".ws-value-name")).toBeVisible();
          for (const id of ["strip-model", "strip-icon", "strip-sound"]) {
            await expectTileValueFits(header.getByTestId(id));
          }
        }
        const ids = [
          "new-worktree",
          "open-github",
          "workspace-archive",
          "delete-workspace",
        ];
        const boxes = [];
        for (const id of ids) {
          const button = header.getByTestId(id);
          await expect(button).toHaveAccessibleName(/.+/);
          const box = await button.boundingBox();
          if (!box) throw new Error(`missing ${id}`);
          boxes.push(box);
          if (id !== "new-worktree" || width === 390) {
            expect(box.width).toBe(width === 390 ? 40 : 32);
            expect(box.height).toBe(width === 390 ? 40 : 32);
          }
          if (width === 390) {
            // The agreed 44px touch target is real hit testing, not a CSS assertion.
            expect(
              await button.evaluate((node) => {
                const b = node.getBoundingClientRect();
                return [
                  [b.x - 1, b.y + b.height / 2],
                  [b.right + 1, b.y + b.height / 2],
                  [b.x + b.width / 2, b.y - 1],
                  [b.x + b.width / 2, b.bottom + 1],
                ].every(([x, y]) =>
                  node.contains(document.elementFromPoint(x, y)),
                );
              }),
            ).toBe(true);
          }
          await page.keyboard.press("Tab");
          const trigger = (await button.isDisabled())
            ? button.locator("..")
            : button;
          await trigger.focus();
          await expect(trigger).toBeFocused();
          const tip = page.getByRole("tooltip");
          await expect(tip).toBeVisible();
          const tipId = await tip.getAttribute("id");
          expect(tipId).toBeTruthy();
          expect(
            (await trigger.getAttribute("aria-describedby"))?.split(/\s+/),
          ).toContain(tipId);
          await page.keyboard.press("Escape");
        }
        const archiveBox = boxes[2],
          deleteBox = boxes[3];
        // Sarake: the small buttons are a column on the desktop, and Poista
        // is set apart from the others in the phone row.
        if (width === 1600)
          expect(deleteBox.y).toBeGreaterThan(archiveBox.y + archiveBox.height);
        else
          expect(
            deleteBox.x - archiveBox.x - archiveBox.width,
          ).toBeGreaterThanOrEqual(12);
        const violations = await new AxeBuilder({ page })
          .include('[data-testid="workspace-strip"]')
          .analyze();
        expect(violations.violations).toEqual([]);
        const path = await header
          .getByTestId("workspace-path")
          .locator("code")
          .textContent();
        await header.getByTestId("strip-name").click();
        await page.getByTestId("strip-name-input").press("Escape");
        await expect(header.getByTestId("strip-name")).toBeFocused();
        await header.getByTestId("strip-name").click();
        await page
          .getByTestId("strip-name-input")
          .fill("Header layout example");
        const renamed = page.waitForResponse(
          (r) =>
            new URL(r.url()).pathname === "/api/v1/workspaces" &&
            !!r.request().postData()?.includes('"settings"'),
        );
        await page.getByTestId("strip-name-input").press("Enter");
        const confirmed = await (await renamed).json();
        route = `/workspaces/${confirmed.workspace_id}`;
        await expect(page).toHaveURL(new RegExp(`${route}$`));
        await expect(header.getByTestId("workspace-title")).toHaveText(
          "Header layout example",
        );
        await expect(
          header.getByTestId("workspace-path").locator("code"),
        ).toHaveText(path ?? "");
        if (width === 390) await page.getByTestId("navigation-open").click();
        await page.getByTestId("account-menu-trigger").click();
        await page.getByTestId("menu-explain").click();
        const closeNavigation = page.locator(
          '[data-testid="close-navigation"]:visible',
        );
        if (await closeNavigation.isVisible()) await closeNavigation.click();
        for (const [id, card] of [
          ["new-worktree", "T07"],
          ["open-github", "T03"],
          ["workspace-archive", "T05"],
          ["delete-workspace", "T06"],
          ["copy-path", "T02"],
          ["strip-name", "AS05"],
          ["strip-sound", "AS06"],
        ]) {
          const control = header.getByTestId(id);
          await ((await control.isDisabled())
            ? control.locator("..")
            : control
          ).hover();
          await expect(page.getByTestId("explain-card")).toHaveAttribute(
            "data-card",
            card,
          );
        }
        await header.getByTestId("new-worktree").hover();
        await expect(page.getByTestId("explain-card")).toHaveAttribute(
          "data-card",
          "T07",
        );
        await capture("explain");
        if (process.env.OH_HEADER_CAPTURE && width === 1280) {
          await page.setViewportSize({ width: 1440, height: 900 });
          await header.getByTestId("new-worktree").hover();
          await capture("explain-1440");
          await page.setViewportSize({ width, height: 900 });
        }
        await page.getByTestId("explain-stop").click();
        await header.getByTestId("delete-workspace").click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(header.getByTestId("delete-workspace")).toBeFocused();
        await header.getByTestId("new-worktree").click();
        await expect(page.getByTestId("message-input")).toBeVisible();
        await page.goto(route);
        await expect(page.getByTestId("workspace-title")).toHaveText(
          "Header layout example",
        );
        await header.getByTestId("conversation-start").click();
        await expect(page.getByTestId("message-input")).toBeVisible();
      });
    });
  }
}
