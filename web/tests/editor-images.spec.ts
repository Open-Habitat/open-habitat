import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { snapshot as captureSnapshot } from "../lab/session.mjs";
import { hostOrigin } from "../test-ports.mjs";
import { openHeaderPanel } from "./conversation-view";
import { createHostTest, expect } from "./worker-host";

const test = createHostTest(false, { BROWSER_HOST_LAB: "1" });
test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });
// Synthetic blue 64×32 AVIF, generated from a colour source (no captured data).
const avif =
  "AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cmVIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAdAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAABAAAAAIAAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAlbWRhdAoGGBU/+2AQMhMYAAAAUAAAAAs89Ktl/7uCOwuA";

for (const width of [1366, 390])
  for (const theme of ["light", "dark"] as const) {
    test(`workspace images fit and reveal full detail ${width} ${theme}`, async ({
      page,
    }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page.locator('a[href*="code=42"]').click();
      const session = await (await page.request.get("/auth/session")).json();
      for (const data of [
        { experimental: { "explain-mode": true } },
        { language: theme === "light" ? "fi" : "en-US" },
      ]) {
        expect(
          (
            await page.request.put("/api/v1/account/preferences", {
              headers: {
                Origin: new URL(page.url()).origin,
                "X-Agent-Host-CSRF": session.csrf,
              },
              data,
            })
          ).ok(),
        ).toBe(true);
      }
      await page.goto("/agents/pi:a1a1a1a1-0000-4000-8000-000000000001");
      if (width === 390) await page.getByTestId("navigation-open").click();
      await page.getByTestId("account-menu-trigger").click();
      await page.getByTestId("menu-explain").click();
      if (width === 390)
        await page.locator('[data-testid="close-navigation"]:visible').click();
      await openHeaderPanel(page, "toggle-editor");
      await expect(page.getByTestId("editor-file-picker")).toBeVisible();
      await page.locator("html").evaluate((el, theme) => {
        el.dataset.theme = theme;
      }, theme);
      const state = await (await page.request.get("/api/v1/snapshot")).json();
      const root = state.workspaces.find(
        (w: { name: string }) => w.name === "aurinkokello",
      ).path;
      const samples = [
        { name: "photo.png", type: "image/png", w: 2400, h: 1600 },
        { name: "photo.jpg", type: "image/jpeg", w: 2400, h: 1600 },
        { name: "photo.webp", type: "image/webp", w: 2400, h: 1600 },
        { name: "tall.png", type: "image/png", w: 200, h: 4000 },
        { name: "icon.png", type: "image/png", w: 8, h: 8 },
        { name: "sample.avif", type: "image/avif", w: 64, h: 32 },
        { name: "tall.svg", type: "image/svg+xml", w: 200, h: 4000 },
      ];
      for (const sample of samples) {
        let bytes: Buffer;
        if (sample.name.endsWith("avif")) bytes = Buffer.from(avif, "base64");
        else if (sample.name.endsWith("svg"))
          bytes = Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="4000"><rect width="200" height="4000" fill="royalblue"/><script>window.imageExecuted=true</script></svg>',
          );
        else {
          const encoded = await page.evaluate(({ type, w, h }) => {
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("canvas unavailable");
            ctx.fillStyle = "royalblue";
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = "gold";
            ctx.fillRect(0, h - 4, w, 4);
            return canvas.toDataURL(type).split(",")[1];
          }, sample);
          bytes = Buffer.from(encoded, "base64");
        }
        // Trailing JPEG padding crosses the text relay's old 8 MiB cap.
        if (sample.name === "photo.jpg")
          bytes = Buffer.concat([bytes, Buffer.alloc(9 * 1024 * 1024)]);
        await writeFile(join(root, sample.name), bytes);
      }
      for (const sample of samples) {
        if (!(await page.getByTestId("editor-file-picker").isVisible()))
          await page.getByTestId("editor-picker").click();
        const entry = page.getByTestId("editor-file-entry").filter({
          has: page.locator(`code`, {
            hasText: new RegExp(`^${sample.name.replaceAll(".", "\\.")}$`),
          }),
        });
        await expect(entry).toBeVisible({ timeout: 10000 });
        const response = sample.name.endsWith("svg")
          ? undefined
          : page.waitForResponse(
              (response) =>
                response.url().includes("/editor/image?") &&
                new URL(response.url()).searchParams.get("path") ===
                  sample.name,
            );
        await entry.click();
        if (response) {
          const result = await response;
          expect(result.status()).toBe(200);
          expect(result.headers()["content-type"]).toBe(sample.type);
          expect(result.headers()["content-security-policy"]).toContain(
            "sandbox",
          );
        }
        await expect(page.locator(".ah-browser-filename")).toHaveText(
          sample.name,
        );
        const image = page.getByTestId("editor-preview-image");
        await expect(image).toBeVisible();
        await expect
          .poll(() =>
            image.evaluate((img: HTMLImageElement) => [
              img.naturalWidth,
              img.naturalHeight,
            ]),
          )
          .toEqual([sample.w, sample.h]);
        const viewport = page.getByTestId("image-viewport");
        const fit = await viewport.evaluate((el) => {
          const img = el.querySelector("img")?.getBoundingClientRect();
          if (!img) return false;
          const box = el.getBoundingClientRect();
          return (
            img.width <= el.clientWidth + 1 &&
            img.height <= el.clientHeight + 1 &&
            img.left >= box.left &&
            img.top >= box.top &&
            img.bottom <= box.bottom + 1
          );
        });
        expect(fit).toBe(true);
        if (
          sample.name === "tall.png" &&
          process.env.OH_VISUAL_CAPTURE === "1"
        ) {
          await captureSnapshot(
            page,
            `/var/tmp/agent-keep/file-browser-image-open/${width}-${theme}-fit`,
            { labOrigin: new URL(page.url()).origin },
          );
        }
        await page.getByTestId("image-size-toggle").click();
        await expect
          .poll(() =>
            image.evaluate((img) => [
              img.getBoundingClientRect().width,
              img.getBoundingClientRect().height,
            ]),
          )
          .toEqual([sample.w, sample.h]);
        if (sample.h > 1000) {
          await viewport.focus();
          await viewport.press("End");
          await expect
            .poll(() => viewport.evaluate((el) => el.scrollTop))
            .toBeGreaterThan(0);
        }
        await page.getByTestId("image-size-toggle").click();
      }
      expect(
        await page.evaluate(
          () =>
            (window as unknown as { imageExecuted?: boolean }).imageExecuted,
        ),
      ).toBeUndefined();
      await page.getByTestId("image-size-toggle").hover();
      await expect(page.getByTestId("explain-card")).toHaveAttribute(
        "data-card",
        "D14",
      );
      if (process.env.OH_VISUAL_CAPTURE === "1")
        await captureSnapshot(
          page,
          `/var/tmp/agent-keep/file-browser-image-open/${width}-${theme}-explain`,
          { labOrigin: new URL(page.url()).origin },
        );
      await page.getByTestId("explain-stop").click();
      const audit = await new AxeBuilder({ page })
        .include('[data-testid="image-viewer"]')
        .analyze();
      expect(audit.violations).toEqual([]);
    });
  }
